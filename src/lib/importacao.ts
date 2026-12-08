/** Planeja e grava a importação de NFs na conta de quem está logada. */
import { supabase } from './supabase'
import type { Banco } from './types'
import { lerNotasSaoPaulo, nomeCliente, normalizar, tipoCliente, tipoSugerido, tituloProjeto, type NotaFiscal } from './nfse'
import { somaDias, hoje } from './util'

export type SituacaoNota = 'nova' | 'cancelada' | 'ja_existe' | 'repetida' | 'teste'
export interface NotaLida { nota: NotaFiscal; situacao: SituacaoNota; arquivo: string }
export interface ProjetoPlano { chave: string; titulo: string; notas: NotaFiscal[]; tipoId: string | null; incluir: boolean }
export interface ClientePlano {
  documento: string; nome: string; tipo: 'pessoa' | 'instituicao' | 'empresa'
  cidade: string | null; email: string | null; existenteId: string | null; projetos: ProjetoPlano[]
}

/** Extrai o texto de um PDF no próprio navegador (o arquivo não sai do aparelho). */
export async function textoDoPdf(arquivo: File): Promise<string> {
  const pdfjs = await import('pdfjs-dist')
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await arquivo.arrayBuffer()) }).promise
  let out = ''
  for (let i = 1; i <= doc.numPages; i++) {
    const c = await (await doc.getPage(i)).getTextContent()
    out += c.items.map(it => ('str' in it ? it.str + (it.hasEOL ? '\n' : '') : '')).join('') + '\n'
  }
  return out
}

export function lerArquivo(texto: string, arquivo: string): NotaLida[] {
  return lerNotasSaoPaulo(texto).map(nota => ({ nota, arquivo, situacao: 'nova' as SituacaoNota }))
}

/** Marca canceladas, notas de teste, repetidas no envio e as que já estão no Ateliê. */
export function classificar(lidas: NotaLida[], db: Banco): NotaLida[] {
  const existentes = new Set(db.parcelas.filter(p => p.nf_numero).map(p => `${p.nf_numero}|${p.nf_emitida_em}`))
  const vistas = new Set<string>()
  return lidas.map(l => {
    const k = `${l.nota.prestador.documento}|${l.nota.numero}`
    const situacao: SituacaoNota = l.nota.cancelada ? 'cancelada' : l.nota.valor < 1 ? 'teste'
      : vistas.has(k) ? 'repetida' : existentes.has(`${l.nota.numero}|${l.nota.emissao}`) ? 'ja_existe' : 'nova'
    vistas.add(k)
    return { ...l, situacao }
  })
}

/** Agrupa as notas novas: um cliente por CPF/CNPJ, um projeto por trabalho (mesmo cliente e mesma descrição). */
export function montarPlano(lidas: NotaLida[], db: Banco): ClientePlano[] {
  const tipoPorNome = new Map(db.tipos_entrega.map(t => [normalizar(t.nome), t.id]))
  const clientes = new Map<string, ClientePlano>()
  for (const { nota: n } of lidas.filter(l => l.situacao === 'nova').sort((a, b) => a.nota.emissao.localeCompare(b.nota.emissao))) {
    const doc = n.tomador.documento
    let c = clientes.get(doc)
    if (!c) {
      const nome = nomeCliente(n)
      const ex = db.clientes.find(x => x.documento === doc) ?? db.clientes.find(x => normalizar(x.nome) === normalizar(nome))
      c = { documento: doc, nome, tipo: tipoCliente(n), cidade: n.tomador.cidade, email: n.tomador.email, existenteId: ex?.id ?? null, projetos: [] }
      clientes.set(doc, c)
    }
    const titulo = tituloProjeto(n.discriminacao)
    const chave = normalizar(titulo).slice(0, 70)
    let p = c.projetos.find(x => x.chave === chave)
    if (!p) {
      const sug = tipoSugerido(n.discriminacao)
      p = { chave, titulo, notas: [], tipoId: sug ? tipoPorNome.get(normalizar(sug)) ?? null : null, incluir: true }
      c.projetos.push(p)
    }
    p.notas.push(n)
  }
  return [...clientes.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}

/** Grava tudo de uma vez. recebidas = considerar o pagamento na data de emissão da NF. */
export async function gravarPlano(plano: ClientePlano[], recebidas: boolean): Promise<{ notas: number; projetos: number; clientes: number }> {
  const id = () => crypto.randomUUID()
  const umAnoAtras = somaDias(hoje(), -365)
  const clientes: Record<string, unknown>[] = [], projetos: Record<string, unknown>[] = []
  const etapas: Record<string, unknown>[] = [], parcelas: Record<string, unknown>[] = []
  for (const c of plano) {
    const ps = c.projetos.filter(p => p.incluir)
    if (!ps.length) continue
    let cid = c.existenteId
    if (!cid) {
      cid = id()
      const ultima = ps.flatMap(p => p.notas).reduce((m, n) => n.emissao > m ? n.emissao : m, '')
      clientes.push({ id: cid, nome: c.nome, tipo: c.tipo, documento: c.documento, cidade: c.cidade, email: c.email,
        status: ultima < umAnoAtras ? 'arquivado' : 'ativo' })
    }
    for (const p of ps) {
      const ns = [...p.notas].sort((a, b) => a.emissao.localeCompare(b.emissao) || Number(a.numero) - Number(b.numero))
      const ini = ns[0].emissao, fim = ns[ns.length - 1].emissao, pid = id()
      projetos.push({ id: pid, cliente_id: cid, tipo_entrega_id: p.tipoId, titulo: p.titulo,
        descricao: `NFs: ${ns.map(n => n.numero).join(', ')}\n\n${ns[0].discriminacao}`,
        status: 'concluido', prioridade: 'media', inicio: ini, fim_previsto: fim, fim_real: fim,
        valor_total: Math.round(ns.reduce((s, n) => s + n.valor, 0) * 100) / 100 })
      etapas.push({ projeto_id: pid, nome: 'Execução', ordem: 0, status: 'feita', prazo: fim })
      ns.forEach((n, i) => parcelas.push({ projeto_id: pid, valor: n.valor,
        descricao: `NF ${n.numero}${ns.length > 1 ? ` (parte ${i + 1}/${ns.length})` : ''}`,
        nf_emitida_em: n.emissao, nf_numero: n.numero, recebimento_previsto: n.emissao,
        recebido_em: recebidas ? n.emissao : null, valor_recebido: recebidas ? n.valor : null }))
    }
  }
  for (const [tabela, linhas] of [['clientes', clientes], ['projetos', projetos], ['etapas', etapas], ['parcelas', parcelas]] as const) {
    for (let i = 0; i < linhas.length; i += 200) {
      const { error } = await supabase.from(tabela).insert(linhas.slice(i, i + 200))
      if (error) {
        // desfaz o que entrou para não deixar a importação pela metade
        if (projetos.length) await supabase.from('projetos').delete().in('id', projetos.map(p => p.id as string))
        if (clientes.length) await supabase.from('clientes').delete().in('id', clientes.map(c => c.id as string))
        throw new Error(error.message)
      }
    }
  }
  return { notas: parcelas.length, projetos: projetos.length, clientes: clientes.length }
}
