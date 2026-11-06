/**
 * Contas em Dia: grava os dados da página nesta planilha do Google.
 *
 * Instalação: siga o README do repositório.
 * A chave de acesso fica nas propriedades do script, nunca neste código.
 */

const ABAS = {
  MESES: {
    nome: 'Meses',
    colunas: ['Mês', 'Renda', 'Distribuição definida'],
    texto: [1],
    dinheiro: [2],
  },
  CONTAS: {
    nome: 'Contas',
    colunas: ['Mês', 'ID', 'Nome', 'Tópico', 'Valor', 'Paga'],
    texto: [1, 2, 3, 4],
    dinheiro: [5],
  },
  DISTRIBUICAO: {
    nome: 'Distribuição',
    colunas: ['Mês', 'ID', 'Nome', 'Tópico', 'Valor', 'Cor'],
    texto: [1, 2, 3, 4],
    dinheiro: [5],
  },
};

/** Execute uma vez no editor: cria as abas e mostra a chave no registro de execução. */
function configurar() {
  Object.keys(ABAS).forEach((nome) => obterAba_(ABAS[nome]));
  const propriedades = PropertiesService.getScriptProperties();
  let chave = propriedades.getProperty('CHAVE');
  if (!chave) {
    chave = novaChave_();
    propriedades.setProperty('CHAVE', chave);
  }
  Logger.log('Chave para colar na página: ' + chave);
}

/** Execute se a chave vazar. Depois, conecte a página de novo em cada aparelho. */
function trocarChave() {
  const chave = novaChave_();
  PropertiesService.getScriptProperties().setProperty('CHAVE', chave);
  Logger.log('Nova chave para colar na página: ' + chave);
}

/** Abrir o endereço no navegador confirma que o script está no ar. Não entrega dados. */
function doGet() {
  return responder_({ ok: true, app: 'contas-em-dia' });
}

function doPost(e) {
  try {
    const pedido = JSON.parse(e.postData.contents);
    const chave = PropertiesService.getScriptProperties().getProperty('CHAVE');
    if (!chave || pedido.chave !== chave) return responder_({ ok: false, erro: 'chave' });
    if (pedido.acao === 'ler') return responder_({ ok: true, meses: lerMeses_() });
    if (pedido.acao === 'salvar') {
      salvarMes_(pedido.mes, pedido.dados);
      return responder_({ ok: true });
    }
    return responder_({ ok: false, erro: 'acao' });
  } catch (erro) {
    console.error(erro);
    return responder_({ ok: false, erro: 'interno' });
  }
}

function lerMeses_() {
  const meses = {};
  const obterMes = (id) => meses[id] || (meses[id] = { renda: 0, contas: [] });

  linhas_(ABAS.MESES).forEach((linha) => {
    const id = mesDe_(linha[0]);
    if (!mesValido_(id)) return;
    const mes = obterMes(id);
    mes.renda = linha[1];
    if (verdadeiro_(linha[2]) && !mes.distribuicao) mes.distribuicao = [];
  });
  linhas_(ABAS.CONTAS).forEach((linha, i) => {
    const id = mesDe_(linha[0]);
    if (!mesValido_(id)) return;
    obterMes(id).contas.push({
      id: String(linha[1] || 'planilha-' + i),
      nome: String(linha[2]),
      topico: linha[3],
      valor: linha[4],
      pago: verdadeiro_(linha[5]),
    });
  });
  linhas_(ABAS.DISTRIBUICAO).forEach((linha, i) => {
    const id = mesDe_(linha[0]);
    if (!mesValido_(id)) return;
    const mes = obterMes(id);
    if (!mes.distribuicao) mes.distribuicao = [];
    mes.distribuicao.push({
      id: String(linha[1] || 'planilha-' + i),
      nome: String(linha[2]),
      topico: linha[3],
      valor: linha[4],
      cor: linha[5],
    });
  });
  return meses;
}

function salvarMes_(mes, dados) {
  if (!mesValido_(mes)) throw new Error('Mês inválido');
  const trava = LockService.getScriptLock();
  trava.waitLock(20000);
  try {
    const distribuicao = Array.isArray(dados.distribuicao) ? dados.distribuicao : null;
    substituirLinhas_(ABAS.MESES, mes, [[mes, numero_(dados.renda), Boolean(distribuicao)]]);
    substituirLinhas_(ABAS.CONTAS, mes, (dados.contas || []).map((c) => [
      mes, texto_(c.id), texto_(c.nome), texto_(c.topico), numero_(c.valor), c.pago === true,
    ]));
    substituirLinhas_(ABAS.DISTRIBUICAO, mes, (distribuicao || []).map((c) => [
      mes, texto_(c.id), texto_(c.nome), texto_(c.topico), numero_(c.valor), numero_(c.cor),
    ]));
    SpreadsheetApp.flush();
  } finally {
    trava.releaseLock();
  }
}

/** Troca as linhas de um mês e mantém as outras, em ordem de mês. */
function substituirLinhas_(definicao, mes, novas) {
  const aba = obterAba_(definicao);
  const colunas = definicao.colunas.length;
  const ultima = aba.getLastRow();
  const atuais = ultima > 1 ? aba.getRange(2, 1, ultima - 1, colunas).getValues() : [];
  const outras = atuais
    .filter((linha) => mesDe_(linha[0]) !== mes)
    .map((linha) => sanearLinha_(definicao, linha));
  const todas = outras.concat(novas).sort((a, b) => {
    const mesA = String(a[0]);
    const mesB = String(b[0]);
    return mesA < mesB ? -1 : mesA > mesB ? 1 : 0;
  });
  if (todas.length + 1 > aba.getMaxRows()) {
    aba.insertRowsAfter(aba.getMaxRows(), todas.length + 100);
  }
  if (ultima > 1) aba.getRange(2, 1, ultima - 1, colunas).clearContent();
  if (todas.length) aba.getRange(2, 1, todas.length, colunas).setValues(todas);
}

function obterAba_(definicao) {
  const planilha = SpreadsheetApp.getActiveSpreadsheet();
  const existente = planilha.getSheetByName(definicao.nome);
  if (existente) return existente;

  const aba = planilha.insertSheet(definicao.nome);
  aba.getRange(1, 1, 1, definicao.colunas.length)
    .setValues([definicao.colunas])
    .setFontWeight('bold')
    .setBackground('#07090f')
    .setFontColor('#ffffff');
  aba.setFrozenRows(1);
  const linhas = aba.getMaxRows() - 1;
  definicao.texto.forEach((coluna) => aba.getRange(2, coluna, linhas, 1).setNumberFormat('@'));
  definicao.dinheiro.forEach((coluna) => aba.getRange(2, coluna, linhas, 1).setNumberFormat('"R$" #,##0.00'));
  return aba;
}

function linhas_(definicao) {
  const aba = obterAba_(definicao);
  const ultima = aba.getLastRow();
  return ultima > 1 ? aba.getRange(2, 1, ultima - 1, definicao.colunas.length).getValues() : [];
}

function sanearLinha_(definicao, linha) {
  return linha.map((valor, i) => {
    if (i === 0) return mesDe_(valor);
    return definicao.texto.indexOf(i + 1) >= 0 ? texto_(valor) : valor;
  });
}

function mesDe_(valor) {
  if (valor instanceof Date) {
    return Utilities.formatDate(valor, Session.getScriptTimeZone(), 'yyyy-MM');
  }
  return String(valor).trim();
}

function mesValido_(valor) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(valor));
}

/** Impede que um nome digitado na página vire fórmula na planilha. */
function texto_(valor) {
  const texto = String(valor === null || valor === undefined ? '' : valor).slice(0, 200);
  return /^[=+\-@]/.test(texto) ? "'" + texto : texto;
}

function numero_(valor) {
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : 0;
}

function verdadeiro_(valor) {
  return valor === true || /^(true|sim|verdadeiro|x)$/i.test(String(valor).trim());
}

function novaChave_() {
  return Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
}

function responder_(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto)).setMimeType(ContentService.MimeType.JSON);
}
