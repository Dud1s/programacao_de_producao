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
      return {inicio, fim};
    });
  }

  return {formatarOP, programar};
})();
