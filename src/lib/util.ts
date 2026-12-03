import type { Banco, Parcela, Projeto, StatusProjeto } from './types'

export const hoje = () => isoLocal(new Date())
export function isoLocal(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
export function somaDias(iso: string, n: number) {
  const [y, m, d] = iso.split('-').map(Number)
  return isoLocal(new Date(y, m - 1, d + n))
}
export function dataCurta(iso: string | null) {
  if (!iso) return '—'
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '')
}
export function dataLonga(iso: string | null) {
  if (!iso) return '—'
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).replace('.', '')
}
export const reais = (v: number | null | undefined) =>
  (v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const horasFmt = (h: number) => `${h.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h`

export const STATUS_PROJETO: Record<StatusProjeto, string> = {
  ideia: 'Ideia', proposta: 'Proposta', aprovado: 'Aprovado', andamento: 'Em andamento',
  pausado: 'Pausado', concluido: 'Concluído', cancelado: 'Cancelado',
}
export const STATUS_ETAPA = { a_fazer: 'A fazer', fazendo: 'Fazendo', feita: 'Feita' }
export const STATUS_ENTREGA = { a_fazer: 'A fazer', revisao: 'Em revisão', aprovada: 'Aprovada', entregue: 'Entregue' }
export const PRIORIDADE = { alta: 'Alta', media: 'Média', baixa: 'Baixa' }
export const TIPO_CLIENTE = { pessoa: 'Pessoa', instituicao: 'Instituição', empresa: 'Empresa', interno: 'Interno (projetos meus)' }
export const TIPO_EVENTO = { reuniao: 'Reunião', lembrete: 'Lembrete', prazo: 'Prazo', outro: 'Outro' }
export const TIPO_ANEXO = { contrato: 'Contrato', briefing: 'Briefing', referencia: 'Referência', final: 'Arquivo final', outro: 'Outro' }

export const opcoes = (o: Record<string, string>) => Object.entries(o).map(([value, label]) => ({ value, label }))

export const ATIVOS: StatusProjeto[] = ['aprovado', 'andamento']

/** Situação da parcela, derivada das datas de NF e recebimento. */
export function situacaoParcela(p: Parcela): { chave: string; rotulo: string; tom: 'ok' | 'warn' | 'crit' | 'info' } {
  const h = hoje()
  if (p.recebido_em) return { chave: 'recebido', rotulo: 'Recebido', tom: 'ok' }
  if (!p.nf_emitida_em) {
    if (p.emitir_nf_ate && p.emitir_nf_ate < h) return { chave: 'nf', rotulo: 'NF atrasada', tom: 'crit' }
    return { chave: 'nf', rotulo: 'NF a emitir', tom: 'warn' }
  }
  if (p.recebimento_previsto && p.recebimento_previsto < h) return { chave: 'atrasado', rotulo: 'Pagamento atrasado', tom: 'crit' }
  return { chave: 'aguardando', rotulo: 'Aguardando pagamento', tom: 'info' }
}

export function progressoProjeto(db: Banco, projetoId: string) {
  const es = db.entregas.filter(e => e.projeto_id === projetoId)
  if (es.length) return es.filter(e => e.status === 'aprovada' || e.status === 'entregue').length / es.length
  const et = db.etapas.filter(e => e.projeto_id === projetoId)
  if (et.length) return et.filter(e => e.status === 'feita').length / et.length
  return 0
}

export function resumoProjeto(db: Banco, p: Projeto) {
  const horas = db.registros_horas.filter(r => r.projeto_id === p.id).reduce((s, r) => s + Number(r.horas), 0)
  const parcelas = db.parcelas.filter(x => x.projeto_id === p.id)
  const recebido = parcelas.reduce((s, x) => s + (x.recebido_em ? Number(x.valor_recebido ?? x.valor) : 0), 0)
  const previsto = parcelas.reduce((s, x) => s + Number(x.valor), 0)
  const base = recebido || Number(p.valor_total ?? 0) || previsto
  return { horas, recebido, previsto, valorHora: horas > 0 && base > 0 ? base / horas : null }
}

/** Itens da agenda: prazos automáticos + eventos manuais. */
export interface ItemAgenda {
  data: string; hora?: string | null; titulo: string; sub: string
  tipo: 'etapa' | 'entrega' | 'nf' | 'recebimento' | 'evento'; feito: boolean; cor: string; projetoId: string | null
}
export function montarAgenda(db: Banco): ItemAgenda[] {
  const proj = new Map(db.projetos.map(p => [p.id, p]))
  const cli = new Map(db.clientes.map(c => [c.id, c]))
  const tipo = new Map(db.tipos_entrega.map(t => [t.id, t]))
  const sub = (pid: string | null) => {
    const p = pid ? proj.get(pid) : undefined
    return p ? `${p.titulo} · ${cli.get(p.cliente_id)?.nome ?? ''}` : ''
  }
  const corProj = (pid: string | null) => {
    const p = pid ? proj.get(pid) : undefined
    return (p?.tipo_entrega_id && tipo.get(p.tipo_entrega_id)?.cor) || 'var(--accent)'
  }
  const ativo = (pid: string) => { const s = proj.get(pid)?.status; return s !== 'cancelado' }
  const itens: ItemAgenda[] = []
  for (const e of db.etapas) if (e.prazo && ativo(e.projeto_id))
    itens.push({ data: e.prazo, titulo: `Etapa: ${e.nome}`, sub: sub(e.projeto_id), tipo: 'etapa', feito: e.status === 'feita', cor: corProj(e.projeto_id), projetoId: e.projeto_id })
  for (const e of db.entregas) if (e.prazo && ativo(e.projeto_id))
    itens.push({ data: e.prazo, titulo: e.titulo, sub: sub(e.projeto_id), tipo: 'entrega', feito: e.status === 'entregue' || e.status === 'aprovada',
      cor: (e.tipo_entrega_id && tipo.get(e.tipo_entrega_id)?.cor) || corProj(e.projeto_id), projetoId: e.projeto_id })
  for (const p of db.parcelas) {
    if (p.emitir_nf_ate && ativo(p.projeto_id))
      itens.push({ data: p.emitir_nf_ate, titulo: `Emitir NF: ${p.descricao}`, sub: sub(p.projeto_id), tipo: 'nf', feito: !!p.nf_emitida_em, cor: 'var(--warn)', projetoId: p.projeto_id })
    if (p.recebimento_previsto && ativo(p.projeto_id))
      itens.push({ data: p.recebimento_previsto, titulo: `Receber ${reais(p.valor)}`, sub: sub(p.projeto_id), tipo: 'recebimento', feito: !!p.recebido_em, cor: 'var(--ok)', projetoId: p.projeto_id })
  }
  for (const ev of db.eventos)
    itens.push({ data: ev.data, hora: ev.hora, titulo: ev.titulo, sub: sub(ev.projeto_id) || TIPO_EVENTO[ev.tipo], tipo: 'evento', feito: ev.data < hoje(), cor: 'var(--muted)', projetoId: ev.projeto_id })
  return itens.sort((a, b) => (a.data + (a.hora ?? '')).localeCompare(b.data + (b.hora ?? '')))
}

export const TIPOS_PADRAO = [
  { nome: 'Pesquisa', cor: '#b5651d', etapas_sugeridas: ['Levantamento', 'Análise', 'Relatório'] },
  { nome: 'Curadoria', cor: '#6c4bb6', etapas_sugeridas: ['Pesquisa', 'Seleção', 'Produção', 'Montagem'] },
  { nome: 'Produção de conteúdo para publicações', cor: '#1f6f78', etapas_sugeridas: ['Pauta e pesquisa', 'Redação', 'Revisão', 'Entrega final'] },
  { nome: 'Desenvolvimento de sites', cor: '#2e7d4f', etapas_sugeridas: ['Briefing', 'Arquitetura e design', 'Desenvolvimento', 'Publicação'] },
  { nome: 'Palestras e bate-papos', cor: '#a1447a', etapas_sugeridas: ['Participação'] },
  { nome: 'Formação, cursos e oficinas', cor: '#3d5fa8', etapas_sugeridas: ['Construção do material e conteúdo', 'Aplicação'] },
]

/** Lê números no formato brasileiro: "32.750,00", "32750,5", "1.500", "R$ 2.000" e também "32750.50". */
export function lerNumero(texto: string): number {
  let s = texto.replace(/R\$|\s/g, '')
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
  else if ((s.match(/\./g) ?? []).length > 1 || /^\d{1,3}\.\d{3}$/.test(s)) s = s.replace(/\./g, '')
  return s === '' ? NaN : Number(s)
}
