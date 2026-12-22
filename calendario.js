const calendarioProducao = (() => {
  "use strict";

  const DIA = 86400;
  const DOMINGO_EXTRA = Date.UTC(2026, 11, 20) / 1000;
  const EXPEDIENTE_REDUZIDO = Date.UTC(2026, 11, 23) / 1000;
  const PARADA = Date.UTC(2026, 11, 24) / 1000;
  const SO_PRIMEIRO = Date.UTC(2026, 11, 28) / 1000;
  const PARADA_ANO_NOVO = Date.UTC(2026, 11, 31) / 1000;
  const RETORNO = Date.UTC(2027, 0, 4) / 1000;

  // Minutos desde a meia-noite. A troca entre 14:30 e 14:34 não duplica a capacidade.
  const INICIO = 5 * 60 + 30;
  const INICIO_SOPRO_3 = SO_PRIMEIRO + INICIO * 60;
  const FIM_SOPRO_3 = PARADA_ANO_NOVO;
  const FIM_PRIMEIRO = 14 * 60 + 34;
  const FIM_SEGUNDO = 23 * 60 + 22;
  const TURNOS_CONTINUOS = [[INICIO, FIM_SEGUNDO]];
  const INJETORAS = [[INICIO, 600], [640, 1020], [1060, FIM_SEGUNDO]];

  const MONTAGEM = [[INICIO, 11 * 60 + 30], [12 * 60 + 10, 14 * 60 + 30]];
  const MONTAGEM_CONTINUA = [[INICIO, 14 * 60 + 30]];

  function janelasDoSetor(area, revezamento) {
    if (area === "montagem") return revezamento ? MONTAGEM_CONTINUA : MONTAGEM;
    return revezamento || area === "sopro" || area === true ? TURNOS_CONTINUOS : INJETORAS;
  }

  const setores = [
    {id: "injetoras", nome: "Injetoras", aba: "INJETORA", campo: "filas", linhas: 5, chave: "mapa-producao-html-v2"},
    {id: "sopro", nome: "Sopro", aba: "SOPRO", campo: "filas_sopro", linhas: 4, chave: "mapa-producao-sopro-v1"},
    {id: "montagem", nome: "Montagem", aba: "MONTAGEM", campo: "filas_montagem", linhas: 1, chave: "mapa-producao-montagem-v1"}
  ];

  const kits = [
    ["Special", 5, 90], ["Special", 6, 70], ["Soft", 5, 100],
    ["Quadra", 5, 45], ["Quadra", 6, 35], ["Slim", 5, 45], ["Slim", 6, 35]
  ].map(([modelo, pecas, taxa]) => ({modelo, pecas, taxa, nome: `Kit ${modelo} ${pecas} pçs`}));

  // Primeiro os modelos específicos, para que "com braço" e "almofadado"
  // não caiam na regra genérica da mesma família.
  const produtosMontagem = [
    ...kits,
    {nome: "Caixa de descarga Economic 10 L", taxa: 90, padrao: /^(CAIXA|CX)\b.*\bDESC\w*.*\b(?:ECONOMIC|10\s*(?:L|LT|LTS|LITROS?)\b)/},
    {nome: "Caixa de descarga 8 L", taxa: 100, padrao: /^(CAIXA|CX)\b.*\bDESC\w*.*\b0?8\s*(L|LT|LTS|LITROS?)\b/},
    {nome: "Barras", taxa: 80, padrao: /^BARRAS?\b/},
    {nome: "Sifão", taxa: 200, padrao: /^SIF(AO|OES)\b/},
    {nome: "Engate", taxa: 200, padrao: /^ENGATES?\b/},
    {nome: "Banqueta", taxa: 30, padrao: /^BANQUETAS?\b/},
    {nome: "Cadeira com encosto e braço", taxa: 8, padrao: /^(CAD|CADEIRA)\b(?!.*\b(S|SEM) BRACOS?\b).*\bBRACOS?\b/},
    {nome: "Cadeira com encosto", taxa: 12, padrao: /^(CAD|CADEIRA)\b.*\bENCOSTO\b/},
    {nome: "Cantoneira Slim", taxa: 100, padrao: /^CANTONEIRA\b.*\bSLIM\b/},
    {nome: "Cadeira de banho almofadada aberta ou fechada", taxa: 70, padrao: /\b(CAD|CADEIRA)\b.*\bBANHO\b(?=.*\bALMOF\w*).*\b(ABERT|FECH)\w*/},
    {nome: "Cadeira de banho aberta ou fechada", taxa: 180, padrao: /\b(CAD|CADEIRA)\b.*\bBANHO\b.*\b(ABERT|FECH)\w*/}
  ];

  // Exceções confirmadas para descrições incompletas do cadastro.
  const porCodigo = new Map([
    ["10400081", "Caixa de descarga Economic 10 L"],
    ["10400084", "Caixa de descarga 8 L"],
    ["10400460", "Cadeira de banho aberta ou fechada"],
    ["10400459", "Cadeira com encosto e braço"]
  ]);

  function identificarMontagem(descricao, codigo) {
    const tipo = porCodigo.get(String(codigo || "").trim());
    if (tipo) return produtosMontagem.find(produto => produto.nome === tipo);
    const texto = String(descricao || "").normalize("NFD").replace(/\p{Diacritic}/gu, "")
      .toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
    if (/^KIT\b/.test(texto)) {
      const modelo = texto.match(/\b(SPECIAL|SOFT|QUADRA|SLIM)\b/)?.[1];
      const pecas = texto.match(/\b0?(\d+)\s*(?:PCS?|PECAS?|UNIDADES?)\b/)?.[1]
        ?? texto.match(/\b0?([56])\b/)?.[1];
      return kits.find(kit => kit.modelo.toUpperCase() === modelo && kit.pecas === Number(pecas));
    }
    return produtosMontagem.find(produto => produto.padrao?.test(texto));
  }

  function formatarOP(valor) {
    const texto = String(valor ?? "").trim();
    const numero = texto.match(/^(?:OP-)?(\d{1,5}|0\d{5})$/i)?.[1];
    return numero ? "OP-" + numero.padStart(6, "0") : texto;
  }

  function janela(instante, janelas, sopro3) {
    let base = Math.floor(instante / DIA) * DIA;
    while (true) {
      if (base >= PARADA && base < SO_PRIMEIRO) base = SO_PRIMEIRO;
      // Três turnos contínuos só no Sopro 3, antes da parada de Ano-Novo.
      if (sopro3 && base >= SO_PRIMEIRO && instante < FIM_SOPRO_3 && base < FIM_SOPRO_3) {
        return [Math.max(instante, INICIO_SOPRO_3), FIM_SOPRO_3];
      }
      if (base >= PARADA_ANO_NOVO && base < RETORNO) base = RETORNO;
      const dia = new Date(base * 1000).getUTCDay();
      const domingoExtra = base === DOMINGO_EXTRA && (janelas === INJETORAS || janelas === TURNOS_CONTINUOS);
      if (domingoExtra || (dia >= 1 && dia <= 5)) {
        // Os horários especiais limitam as janelas de cada setor e preservam o revezamento da simulação.
        let abertura = INICIO;
        let limite = FIM_SEGUNDO;
        if (domingoExtra) {
          abertura = 7 * 60;
          limite = 15 * 60;
        } else if (base === EXPEDIENTE_REDUZIDO) {
          abertura = 6 * 60;
          limite = 14 * 60 + 30;
        } else if (base >= SO_PRIMEIRO && base < PARADA_ANO_NOVO) {
          limite = FIM_PRIMEIRO;
        }
        for (const [inicio, fim] of janelas) {
          if (inicio >= limite) break;
          if (fim <= abertura) continue;
          const termino = base + Math.min(fim, limite) * 60;
          if (instante < termino) {
            return [Math.max(instante, base + Math.max(abertura, inicio) * 60), termino];
          }
        }
      }
      base += DIA;
    }
  }

  function somarTrabalho(instante, segundos, janelas, segundosSemana, sopro3) {
    while (true) {
      const [inicio, fim] = janela(instante, janelas, sopro3);
      const disponivel = fim - inicio;
      if (segundos <= disponivel) return inicio + segundos;

      segundos -= disponivel;
      instante = fim;

      // Pule apenas semanas inteiras sem alterações no calendário.
      if (fim % DIA === janelas[janelas.length - 1][1] * 60 && segundos > segundosSemana) {
        let semanas = Math.ceil(segundos / segundosSemana) - 1;
        if (fim < RETORNO) {
          semanas = Math.min(semanas, Math.max(0, Math.floor((DOMINGO_EXTRA - fim) / (7 * DIA))));
        }
        instante += semanas * 7 * DIA;
        segundos -= semanas * segundosSemana;
      }
    }
  }

  function programar(fila, area, numeroMaquina, simulacao = false) {
    const sopro = area === "sopro" || area === true;
    const sopro3 = sopro && numeroMaquina === 3;
    const montagem = area === "montagem";
    const janelas = janelasDoSetor(area, simulacao);
    const segundosSemana = 5 * janelas.reduce((total, [a, b]) => total + b - a, 0) * 60;
    let cursor = Date.parse((fila.inicio || "") + "Z") / 1000;
    let opAnterior = "";

    return fila.itens.map((item, i) => {
      if (Number.isFinite(item.inicioManual)) {
        cursor = i > 0 && Number.isFinite(cursor)
          ? Math.max(cursor, item.inicioManual)
          : item.inicioManual;
      }

      if (!Number.isFinite(cursor)) return {};

      const inicio = janela(cursor, janelas, sopro3)[0];
      const op = formatarOP(item.op);
      const setup = montagem || (op && op === opAnterior) ? 0 : (sopro ? 3600 : 1800);
      const taxa = item.taxa || (montagem && identificarMontagem(item.descricao, item.codigo)?.taxa);
      const producao = item.qtd / taxa * 3600 * 1.15;
      if (!Number.isFinite(producao) || producao < 0) return {};
      const fim = somarTrabalho(inicio, setup + producao, janelas, segundosSemana, sopro3);

      cursor = fim;
      opAnterior = op;
      const agenda = {inicio, fim, setup, producao, sopro3};
      // O revezamento pertence ao cálculo, nunca à fila salva ou publicada.
      if (simulacao) agenda.revezamento = true;
      return agenda;
    });
  }

  // Reutiliza os turnos do mapa. O setup pode atravessar uma pausa ou uma parada.
  function* trechosProducao(agenda, area, limite) {
    let {inicio: cursor, fim, setup} = agenda;
    const janelas = janelasDoSetor(area, agenda.revezamento);
    const ate = Math.min(fim, limite);
    while (cursor < ate) {
      const [inicio, fechamento] = janela(cursor, janelas, agenda.sopro3);
      if (inicio >= ate) break;
      const termino = Math.min(fechamento, ate);
      const preparo = Math.min(setup, termino - inicio);
      setup -= preparo;
      if (inicio + preparo < termino) yield [inicio + preparo, termino];
      cursor = termino;
    }
  }

  function entregasPorCorte(ordens, area, cortesFixos = false) {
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
        for (const [inicio, fim] of trechosProducao(agenda, area, corte)) segundos += fim - inicio;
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

  return {formatarOP, programar, entregasPorCorte, setores, produtosMontagem, identificarMontagem};
})();
