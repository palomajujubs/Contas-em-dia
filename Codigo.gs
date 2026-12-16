/**
 * Contas em Dia: grava os dados da página nesta planilha do Google.
 *
 * Instalação: siga o README do repositório.
 * A chave de acesso fica nas propriedades do script, nunca neste código.
 */

/** Versão lida pela página. 2: guarda o que já foi gasto. 3: guarda também as categorias e o 13º. */
const VERSAO = 3;

const ABAS = {
  MESES: {
    nome: 'Meses',
    colunas: ['Mês', 'Renda', 'Distribuição definida', '13º'],
    texto: [1],
    dinheiro: [2, 4],
  },
  CONTAS: {
    nome: 'Contas',
    colunas: ['Mês', 'ID', 'Nome', 'Tópico', 'Valor', 'Paga'],
    texto: [1, 2, 3, 4],
    dinheiro: [5],
  },
  DISTRIBUICAO: {
    nome: 'Distribuição',
    colunas: ['Mês', 'ID', 'Nome', 'Tópico', 'Valor', 'Cor', 'Gasta'],
    texto: [1, 2, 3, 4],
    dinheiro: [5],
  },
  CATEGORIAS: {
    nome: 'Categorias',
    colunas: ['ID', 'Nome', 'Parte da regra', 'Meta (% da renda)'],
    texto: [1, 2, 3],
    dinheiro: [],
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
  return responder_({ ok: true, app: 'contas-em-dia', versao: VERSAO });
}

function doPost(e) {
  try {
    const pedido = JSON.parse(e.postData.contents);
    const chave = PropertiesService.getScriptProperties().getProperty('CHAVE');
    if (!chave || pedido.chave !== chave) return responder_({ ok: false, erro: 'chave' });
    if (pedido.acao === 'ler') return responder_({ ok: true, versao: VERSAO, categorias: lerCategorias_(), meses: lerMeses_() });
    if (pedido.acao === 'salvar') {
      salvarMes_(pedido.mes, pedido.dados);
      return responder_({ ok: true, versao: VERSAO });
    }
    if (pedido.acao === 'salvarCategorias') {
      salvarCategorias_(pedido.categorias);
      return responder_({ ok: true, versao: VERSAO });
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
    /* Célula vazia significa que o 13º deste mês nunca foi gravado aqui. */
    if (linha[3] !== '') mes.decimoTerceiro = linha[3];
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
      gasto: verdadeiro_(linha[6]),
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
    substituirLinhas_(ABAS.MESES, mes, [[mes, numero_(dados.renda), Boolean(distribuicao), numero_(dados.decimoTerceiro)]]);
    substituirLinhas_(ABAS.CONTAS, mes, (dados.contas || []).map((c) => [
      mes, texto_(c.id), texto_(c.nome), texto_(c.topico), numero_(c.valor), c.pago === true,
    ]));
    substituirLinhas_(ABAS.DISTRIBUICAO, mes, (distribuicao || []).map((c) => [
      mes, texto_(c.id), texto_(c.nome), texto_(c.topico), numero_(c.valor), numero_(c.cor), c.gasto === true,
    ]));
    SpreadsheetApp.flush();
  } finally {
    trava.releaseLock();
  }
}

function lerCategorias_() {
  return linhas_(ABAS.CATEGORIAS)
    .filter((linha) => String(linha[1]).trim())
    .map((linha) => ({ id: String(linha[0]), nome: String(linha[1]), parte: String(linha[2]), meta: linha[3] }));
}

function salvarCategorias_(categorias) {
  if (!Array.isArray(categorias) || !categorias.length || categorias.length > 60) throw new Error('Categorias inválidas');
  const trava = LockService.getScriptLock();
  trava.waitLock(20000);
  try {
    const aba = obterAba_(ABAS.CATEGORIAS);
    const colunas = ABAS.CATEGORIAS.colunas.length;
    const ultima = aba.getLastRow();
    if (ultima > 1) aba.getRange(2, 1, ultima - 1, colunas).clearContent();
    aba.getRange(2, 1, categorias.length, colunas).setValues(categorias.map((c) => [
      texto_(c.id), texto_(c.nome), texto_(c.parte), numero_(c.meta),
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
  if (existente) {
    garantirCabecalho_(existente, definicao);
    return existente;
  }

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

/** Atualiza o cabeçalho de abas criadas por uma versão anterior do script. */
function garantirCabecalho_(aba, definicao) {
  const colunas = definicao.colunas.length;
  const atual = aba.getRange(1, 1, 1, colunas).getValues()[0];
  if (atual.every((valor, i) => valor === definicao.colunas[i])) return;
  aba.getRange(1, 1, 1, colunas)
    .setValues([definicao.colunas])
    .setFontWeight('bold')
    .setBackground('#07090f')
    .setFontColor('#ffffff');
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
