/**
 * Leitura de NFS-e a partir do texto extraído dos PDFs.
 * Hoje entende o modelo da Prefeitura de São Paulo (NFS-e / Talão Fiscal Eletrônico).
 * Funções puras: recebem texto e devolvem notas, sem acessar o banco.
 */

export interface NotaFiscal {
  numero: string            // sem zeros à esquerda
  emissao: string           // AAAA-MM-DD
  valor: number
  cancelada: boolean
  prestador: { nome: string; documento: string }
  tomador: { nome: string; documento: string; cidade: string | null; uf: string | null; email: string | null }
  discriminacao: string
  codigoServico: string | null
  modelo: 'sao-paulo' | 'nacional'
}

const DOC = /(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}|\d{3}\.\d{3}\.\d{3}-\d{2})/

/** Lê as notas de um PDF em qualquer modelo conhecido. */
export function lerNotas(texto: string): NotaFiscal[] {
  return /DANFSe|Documento Auxiliar da NFS-e/i.test(texto) ? lerNotasNacional(texto) : lerNotasSaoPaulo(texto)
}

/** Separa o texto de um PDF em notas e lê cada uma. Ignora capas e páginas sem nota. */
export function lerNotasSaoPaulo(texto: string): NotaFiscal[] {
  const blocos = texto.split(/NOTA FISCAL ELETR[ÔO]NICA DE SERVI[ÇC]OS\s*-\s*NFS-e/i).slice(1)
  return blocos.map(lerBloco).filter((n): n is NotaFiscal => n !== null)
}

function linhas(s: string) { return s.split('\n').map(l => l.trim()).filter(Boolean) }
function entre(s: string, ini: RegExp, fim: RegExp) {
  const a = s.search(ini); if (a < 0) return ''
  const resto = s.slice(a).replace(ini, '')
  const b = resto.search(fim)
  return b < 0 ? resto : resto.slice(0, b)
}
const ehRotulo = (l: string) => /:\s*$/.test(l) || /^(Nome\/Razão Social|CPF\/CNPJ|Endereço|Município|Inscrição Municipal|UF|E-mail):/.test(l) && !DOC.test(l)

/** Lê a parte (prestador ou tomador) ancorando na linha do CPF/CNPJ: o nome vem antes, o endereço e a cidade depois. */
function lerParte(sec: string) {
  const ls = linhas(sec)
  const i = ls.findIndex(l => DOC.test(l) && !/^CPF\/CNPJ:/.test(l))
  if (i < 0) return null
  const documento = ls[i].match(DOC)![1]
  const nome: string[] = []
  for (let j = i - 1; j >= 0 && !ehRotulo(ls[j]); j--) nome.unshift(ls[j])
  // No prestador o nome vem depois do documento; no tomador, antes
  const depois = nome.length === 0
  if (depois) nome.push(ls[i + 1] ?? '')
  const local = (ls[i + (depois ? 3 : 2)] ?? '').replace(/-{2,}/g, ' ').trim()
  const email = local.match(/\S+@\S+/)?.[0]?.toLowerCase() ?? null
  const semEmail = local.replace(/\S+@\S+/, '').trim()
  const uf = semEmail.match(/\b([A-Z]{2})$/)?.[1] ?? null
  const cidade = uf ? semEmail.slice(0, -2).trim() || null : semEmail || null
  return { nome: nome.join(' ').replace(/\s+/g, ' ').trim(), documento, cidade, uf, email }
}

function lerBloco(b: string): NotaFiscal | null {
  const numero = b.match(/^\s*(\d{8})\s*$/m)?.[1]
  const data = b.match(/(\d{2})\/(\d{2})\/(\d{4})\s+\d{2}:\d{2}:\d{2}/)
  const valor = b.match(/VALOR TOTAL DO SERVI[ÇC]O\s*=\s*R\$\s*([\d.,]+)/i)?.[1]
  if (!numero || !data || !valor) return null
  const prest = lerParte(entre(b, /PRESTADOR DE SERVI[ÇC]OS/, /TOMADOR DE SERVI[ÇC]OS/))
  const tom = lerParte(entre(b, /TOMADOR DE SERVI[ÇC]OS/, /INTERMEDI[ÁA]RIO DE SERVI[ÇC]OS|DISCRIMINA[ÇC][ÃA]O/))
  if (!tom) return null
  const disc = entre(b, /DISCRIMINA[ÇC][ÃA]O DE SERVI[ÇC]OS/, /VALOR TOTAL DO SERVI[ÇC]O/).replace(/\s+/g, ' ').trim()
  const cod = linhas(entre(b, /C[óo]digo do Servi[çc]o/, /Valor Total das Dedu/))[0] ?? null
  return {
    numero: String(Number(numero)),
    emissao: `${data[3]}-${data[2]}-${data[1]}`,
    valor: Number(valor.replace(/\./g, '').replace(',', '.')),
    cancelada: /foi CANCELADA em/i.test(b) || /NOTA CANCELADA/.test(b),
    prestador: { nome: prest?.nome ?? '', documento: prest?.documento ?? '' },
    tomador: tom,
    discriminacao: disc,
    codigoServico: cod,
    modelo: 'sao-paulo',
  }
}

/* ---------- Modelo nacional (DANFSe, usado por Florianópolis e outras cidades) ---------- */

export function lerNotasNacional(texto: string): NotaFiscal[] {
  return texto.split(/(?<!(?:CANCELADA|SUBSTITU[ÍI]DA)\n)(?=^(?:(?:CANCELADA|SUBSTITU[ÍI]DA)\n)?DANFSe v\d)/m).filter(b => /Documento Auxiliar da NFS-e/i.test(b)).map(lerBlocoNacional).filter((n): n is NotaFiscal => n !== null)
}

/** Valor da linha logo abaixo de um rótulo. */
function abaixo(ls: string[], rotulo: RegExp): string | null {
  const i = ls.findIndex(l => rotulo.test(l))
  const v = i >= 0 ? ls[i + 1] : undefined
  return v && v !== '-' ? v : null
}

function lerParteNacional(sec: string) {
  const ls = linhas(sec)
  if (/N[ÃA]O IDENTIFICADO/i.test(ls[0] ?? '')) return null
  const documento = sec.match(DOC)?.[1]
  if (!documento) return null
  // v2: "Florianópolis / SC"; v1: "Florianópolis - SC"
  const mun = abaixo(ls, /^Munic[íi]pio( \/ Sigla UF)?$/i)?.split(/\s[/-]\s/).map(x => x.trim()) ?? []
  return { nome: abaixo(ls, /^Nome \/ Nome Empresarial/i) ?? '', documento, cidade: mun[0] || null, uf: mun[1] || null,
    email: abaixo(ls, /^E-mail/i)?.toLowerCase() ?? null }
}

function lerBlocoNacional(b: string): NotaFiscal | null {
  const ls = linhas(b)
  const numero = abaixo(ls, /^N[ÚU]MERO DA NFS-e/i)
  const data = abaixo(ls, /^DATA E HORA DA EMISS[ÃA]O DA NFS-e/i)?.match(/(\d{2})\/(\d{2})\/(\d{4})/)
  const valor = entre(b, /VALOR TOTAL DA NFS-e/i, /VALOR L[ÍI]QUIDO/i).match(/R\$\s*([\d.,]+)/)?.[1]
  if (!numero || !data || !valor) return null
  // Partes: o modelo v2 usa "PRESTADOR / FORNECEDOR" e "TOMADOR / ADQUIRENTE"; o v1, "EMITENTE" e "TOMADOR DO SERVIÇO"
  const prest = lerParteNacional(entre(b, /PRESTADOR \/ FORNECEDOR|EMITENTE DA NFS-e/i, /TOMADOR/i))
  const fimTomador = /DESTINAT[ÁA]RIO|INTERMEDI[ÁA]RIO|SERVI[ÇC]O PRESTADO/i
  // Quando o tomador não foi identificado, quem contratou aparece como intermediário
  const tom = lerParteNacional('TOMADOR' + entre(b, /TOMADOR/i, fimTomador))
    ?? lerParteNacional(entre(b, /INTERMEDI[ÁA]RIO D[OA] (SERVI[ÇC]O|OPERA[ÇC][ÃA]O)/i, /SERVI[ÇC]O PRESTADO|DESTINAT[ÁA]RIO/i))
  if (!tom) return null
  const situacao = abaixo(ls, /^SITUA[ÇC][ÃA]O DA NFS-e/i) ?? ''
  const cod = entre(b, /SERVI[ÇC]O PRESTADO/i, /Descri[çc][ãa]o do Servi[çc]o/i)
  return {
    numero: String(Number(numero.replace(/\D/g, ''))),
    emissao: `${data[3]}-${data[2]}-${data[1]}`,
    valor: Number(valor.replace(/\./g, '').replace(',', '.')),
    cancelada: /cancelad|substitu/i.test(situacao) || ls.some(l => /^(NFS-e )?(CANCELADA|SUBSTITU[ÍI]DA)$/i.test(l)),
    prestador: { nome: prest?.nome ?? '', documento: prest?.documento ?? '' },
    tomador: tom,
    discriminacao: entre(b, /Descri[çc][ãa]o do Servi[çc]o/i, /TRIBUTA[ÇC][ÃA]O MUNICIPAL/i).replace(/\s+/g, ' ').trim(),
    codigoServico: linhas(cod).find(l => /\d{2}\.\d{2}\.\d{2}/.test(l)) ?? null,
    modelo: 'nacional',
  }
}

/* ---------- Organização em clientes e projetos ---------- */

export function normalizar(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
}

/** Unidades do Sesc SP pelo final do CNPJ (cada unidade vira um cliente). */
const SESC: Record<string, string> = {
  '0001-20': 'Administração Central', '0005-54': 'São José dos Campos', '0011-00': 'Interlagos', '0012-83': 'Consolação',
  '0013-64': 'São Bento', '0014-45': 'Pinheiros', '0015-26': 'Pompeia', '0016-07': 'Itaquera', '0018-79': 'Vila Mariana',
  '0019-50': 'Belenzinho', '0024-17': 'Bauru', '0044-60': 'Jundiaí', '0047-03': '24 de Maio',
}
const MINUSCULAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'no', 'na', 'para', 'a', 'o'])
const MAIUSCULAS = new Set(['ltda', 'me', 'epp', 'eireli', 's.a.', 's/a', 'sa', 'cbf', 'sesc', 'sp', 'rj', 'uol', 'mei'])

export function nomeCliente(n: NotaFiscal): string {
  const d = n.tomador.documento
  if (d.startsWith('03.667.884/')) {
    const unidade = SESC[d.slice(-7)] ?? n.tomador.email?.match(/@([a-z0-9]+)\.sescsp/)?.[1]
    return unidade ? `Sesc ${unidade.charAt(0).toUpperCase()}${unidade.slice(1)}` : `Sesc (${d})`
  }
  const nome = n.tomador.nome.replace(/\s+\d{11}$/, '').replace(/^[\d./-]+\s+/, '') // MEI: tira CPF/CNPJ colado no nome
  return nome.toLowerCase().split(' ').map((p, i) =>
    MAIUSCULAS.has(p) ? p.toUpperCase() : i > 0 && MINUSCULAS.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)).join(' ')
}

export function tipoCliente(n: NotaFiscal): 'pessoa' | 'instituicao' | 'empresa' {
  if (n.tomador.documento.replace(/\D/g, '').length === 11) return 'pessoa'
  return /sesc|servi[cç]o social|instituto|associa|funda[cç]|universidade|museu|prefeitura|secretaria|confedera|clube|hebraica|idbrasil/i
    .test(n.tomador.nome) ? 'instituicao' : 'empresa'
}

/** Tipo de trabalho sugerido a partir da descrição (nome igual ao catálogo padrão). */
export function tipoSugerido(desc: string): string | null {
  const t = normalizar(desc)
  if (/curador|exposic/.test(t)) return 'Curadoria'
  if (/oficina|\baula|workshop|\bcurso|formacao/.test(t)) return 'Formação, cursos e oficinas'
  if (/livreto|texto|conteudo|blog|reportagem|roteiro|transcri|revisao|assessoria|catalogo|laudas|licenciamento|artigo|publicac|revista|livro/.test(t)) return 'Produção de conteúdo para publicações'
  if (/pesquis|consultoria|gerenciamento de projetos/.test(t)) return 'Pesquisa'
  if (/\bsites?\b|website/.test(t)) return 'Desenvolvimento de sites'
  if (/palestra|bate.?papo|mediacao de|mestra de cerimonia|comentarista|juri|cineclube|debate|mesa redonda|conversa/.test(t)) return 'Palestras e bate-papos'
  if (/apresentacao esportiva|socaite|futsal|servico em evento/.test(t)) return 'Apresentações esportivas'
  return null
}

/** Título curto do projeto: a descrição sem dados bancários, parcelas e contrato. */
export function tituloProjeto(desc: string): string {
  let t = (desc || '').split(/\s*(Dados Banc|Banco:|Banco do Brasil|Ag[eê]ncia|Inscri[cç][aã]o Municipal|Contrato:? ?n?[ºo]?|Conforme contrato|Chave pix|PIX:|Empresa Optante)/i)[0]
  t = t.replace(/\s*-?\s*\d*ª?\s*PARCELA\b.*$/i, '').replace(/^[\s.\-–"]+|[\s.\-–]+$/g, '')
  if (!t) return 'Serviço'
  if (t === t.toUpperCase()) t = t.toLowerCase()
  t = t.charAt(0).toUpperCase() + t.slice(1)
  return t.length > 118 ? t.slice(0, 117) + '…' : t
}
