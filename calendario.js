const calendarioProducao = (() => {
  "use strict";

  const DIA = 86400;
  const PARADA = Date.UTC(2026, 11, 24) / 1000;
  const SO_PRIMEIRO = Date.UTC(2026, 11, 28) / 1000;
  const PARADA_ANO_NOVO = Date.UTC(2026, 11, 31) / 1000;
  const RETORNO = Date.UTC(2027, 0, 4) / 1000;

  // Minutos desde a meia-noite. A troca entre 14:30 e 14:34 não duplica a capacidade.
  const INICIO = 5 * 60 + 30;
  const FIM_PRIMEIRO = 14 * 60 + 34;
  const FIM_SEGUNDO = 23 * 60 + 22;
  const SOPRO = [[INICIO, FIM_SEGUNDO]];
  const INJETORAS = [[INICIO, 600], [640, 1020], [1060, FIM_SEGUNDO]];

  function formatarOP(valor) {
    const texto = String(valor ?? "").trim();
    const numero = texto.match(/^(?:OP-)?(\d{1,5}|0\d{5})$/i)?.[1];
    return numero ? "OP-" + numero.padStart(6, "0") : texto;
  }

  function janela(instante, janelas) {
    let base = Math.floor(instante / DIA) * DIA;
    while (true) {
      if (base >= PARADA && base < SO_PRIMEIRO) base = SO_PRIMEIRO;
      if (base >= PARADA_ANO_NOVO && base < RETORNO) base = RETORNO;
      if (new Date(base * 1000).getUTCDay() !== 0) {
        const limite = base >= SO_PRIMEIRO && base < PARADA_ANO_NOVO ? FIM_PRIMEIRO : FIM_SEGUNDO;
        for (const [inicio, fim] of janelas) {
          if (inicio >= limite) break;
          const termino = base + Math.min(fim, limite) * 60;
          if (instante < termino) {
            return [Math.max(instante, base + inicio * 60), termino];
          }
        }
      }
      base += DIA;
    }
  }

  function somarTrabalho(instante, segundos, janelas, segundosSemana) {
    while (true) {
      const [inicio, fim] = janela(instante, janelas);
      const disponivel = fim - inicio;
      if (segundos <= disponivel) return inicio + segundos;

      segundos -= disponivel;
      instante = fim;

      // Pule apenas semanas inteiras com seis dias normais de produção.
      if (fim % DIA === FIM_SEGUNDO * 60 && segundos > segundosSemana) {
        let semanas = Math.ceil(segundos / segundosSemana) - 1;
        if (fim < RETORNO) {
          semanas = Math.min(semanas, Math.max(0, Math.floor((PARADA - fim) / (7 * DIA))));
        }
        instante += semanas * 7 * DIA;
        segundos -= semanas * segundosSemana;
      }
    }
  }

  function programar(fila, sopro) {
    const janelas = sopro ? SOPRO : INJETORAS;
    const segundosSemana = 6 * janelas.reduce((total, [a, b]) => total + b - a, 0) * 60;
    let cursor = Date.parse((fila.inicio || "") + "Z") / 1000;
    let opAnterior = "";

    return fila.itens.map((item, i) => {
      if (Number.isFinite(item.inicioManual)) {
        cursor = i > 0 && Number.isFinite(cursor)
          ? Math.max(cursor, item.inicioManual)
          : item.inicioManual;
      }

      if (!Number.isFinite(cursor)) return {};

      const inicio = janela(cursor, janelas)[0];
      const op = formatarOP(item.op);
      const setup = op && op === opAnterior ? 0 : (sopro ? 3600 : 1800);
      const producao = item.qtd / item.taxa * 3600 * 1.15;
      if (!Number.isFinite(producao) || producao < 0) return {};
      const fim = somarTrabalho(inicio, setup + producao, janelas, segundosSemana);

      cursor = fim;
      opAnterior = op;
      return {inicio, fim, setup, producao};
    });
  }

  // Reutiliza os turnos do mapa. O setup pode atravessar uma pausa ou uma parada.
  function* trechosProducao(agenda, sopro, limite) {
    let {inicio: cursor, fim, setup} = agenda;
    const janelas = sopro ? SOPRO : INJETORAS;
    const ate = Math.min(fim, limite);
    while (cursor < ate) {
      const [inicio, fechamento] = janela(cursor, janelas);
      if (inicio >= ate) break;
      const termino = Math.min(fechamento, ate);
      const preparo = Math.min(setup, termino - inicio);
      setup -= preparo;
      if (inicio + preparo < termino) yield [inicio + preparo, termino];
      cursor = termino;
    }
  }

  function entregasSopro(ordens, cortesFixos = false) {
    const dia21 = Date.UTC(2026, 11, 21) / 1000 + FIM_SEGUNDO * 60;
    const meioDia = Date.UTC(2026, 11, 22, 12) / 1000;
    const cortes = [dia21, meioDia];
    if (cortesFixos) {
      cortes.push(
        Date.UTC(2026, 11, 28, 8, 37) / 1000,
        Date.UTC(2026, 11, 30, 14) / 1000,
        Date.UTC(2027, 0, 7, 8, 4, 10) / 1000
      );
    }
    const grupos = cortes.map(() => new Map());
    const saldo = new Map();
    const semData = new Map();
    let ultimoFim = 0;

    function somar(grupo, item, quantidade) {
      if (quantidade <= 0) return;
      const sku = String(item.codigo).trim();
      const registro = grupo.get(sku) || {sku, descricao: item.descricao, quantidade: 0};
      registro.quantidade += quantidade;
      grupo.set(sku, registro);
    }

    for (const {item, agenda} of ordens) {
      const qtd = Number(item.qtd);
      if (!(qtd > 0)) continue;
      if (!Number.isFinite(agenda.fim)) {
        somar(semData, item, qtd);
        continue;
      }
      ultimoFim = Math.max(ultimoFim, agenda.fim);

      // Conte só peças completas no corte. A fração em andamento continua na mesma OP.
      function prontasAte(corte) {
        if (agenda.fim <= corte) return qtd;
        if (agenda.inicio >= corte) return 0;
        let segundos = 0;
        for (const [inicio, fim] of trechosProducao(agenda, true, corte)) segundos += fim - inicio;
        const pecas = qtd * segundos / agenda.producao;
        return Math.min(qtd, Math.floor(pecas + 1e-7));
      }

      let anterior = 0;
      for (let i = 0; i < cortes.length && anterior < qtd; i++) {
        const prontas = prontasAte(cortes[i]);
        somar(grupos[i], item, prontas - anterior);
        anterior = prontas;
      }
      somar(saldo, item, qtd - anterior);
    }

    function listar(grupo, corte) {
      return Array.from(grupo.values())
        .sort((a, b) => a.sku.localeCompare(b.sku, "pt-BR"))
        .map(registro => ({...registro, corte}));
    }

    const linhas = grupos.flatMap((grupo, i) => {
      if (cortesFixos && !grupo.size) {
        return [{corte: cortes[i], sku: "", descricao: "Sem entregas neste corte", quantidade: 0}];
      }
      return listar(grupo, cortes[i]);
    });
    // Na aba original, o saldo vence no fim da fila. Na nova, fica fora dos cortes fixos.
    return linhas.concat(listar(saldo, cortesFixos ? "Após 07/01 às 08:04:10" : ultimoFim), listar(semData, null));
  }

  return {formatarOP, programar, entregasSopro};
})();
