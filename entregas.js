"use strict";

function adicionarEntregas(livro, ordens, area, simulacao = false) {
  const setor = area === "injetoras" ? "INJEÇÃO" : "SOPRO";
  const prefixo = (simulacao ? "SIMULAÇÃO  |  " : "") + setor + "  •  ";
  criarAbaEntregas(livro, "ENTREGAS", prefixo + "Entregas por corte", calendarioProducao.entregasPorCorte(ordens, area));
  criarAbaEntregas(livro, "ENTREGAS 5 CORTES", prefixo + "Cinco cortes de entrega", calendarioProducao.entregasPorCorte(ordens, area, true), "dd/mm/yyyy hh:mm:ss");
}

function criarAbaEntregas(livro, nome, titulo, entregas, formatoData = "dd/mm/yyyy hh:mm") {
  const XLSX = window.XLSX;
  const linhas = [
    [titulo],
    ["DATA DE ENTREGA", "SKU", "DESCRIÇÃO", "QTD. (UN)"],
    ...entregas.map(({corte, sku, descricao, quantidade}) => [
      Number.isFinite(corte) ? Math.round(corte) / 86400 + 25569 : corte ?? "Sem data",
      sku, descricao, quantidade
    ])
  ];
  const folha = XLSX.utils.aoa_to_sheet(linhas);
  folha["!merges"] = [XLSX.utils.decode_range("A1:D1")];
  folha["!cols"] = [26, 17, 65, 17].map(wch => ({wch}));
  folha["!rows"] = [{hpt: 29}, {hpt: 22}];
  folha["!autofilter"] = {ref: "A2:D" + linhas.length};
  let faixa = 0;
  for (let r = 0; r < linhas.length; r++) {
    const cabecalho = r < 2;
    const semData = !Number.isFinite(linhas[r][0]);
    if (r > 2 && linhas[r][0] !== linhas[r - 1][0]) faixa++;
    const fundo = r === 0 ? "AB1426" : r === 1 ? "24262D"
      : semData ? "FFF1CE" : faixa % 2 ? "FDEDEF" : "F7F8FA";
    if (!cabecalho) folha["!rows"][r] = {hpt: String(linhas[r][2]).length > 57 ? 34 : 20};
    for (let c = 0; c < 4; c++) {
      const pos = XLSX.utils.encode_cell({r, c});
      const celula = folha[pos] ||= {t: "s", v: ""};
      celula.s = {
        font: {name: "Aptos", sz: r === 0 ? 14 : 11, bold: cabecalho || c === 3,
          color: {rgb: cabecalho ? "FFFFFF" : "24262D"}},
        fill: {fgColor: {rgb: fundo}},
        alignment: {vertical: "center", horizontal: r === 0 || c === 2 ? "left"
          : c === 3 && !cabecalho ? "right" : "center", wrapText: c === 2}
      };
      if (!cabecalho && c === 0 && !semData) celula.z = formatoData;
      if (!cabecalho && c === 3) celula.z = Number.isInteger(celula.v) ? "#,##0" : "General";
    }
  }
  XLSX.utils.book_append_sheet(livro, folha, nome);
}
