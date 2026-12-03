export type Id = string

export interface TipoEntrega { id: Id; nome: string; cor: string; etapas_sugeridas: string[]; ordem: number }
export interface Cliente {
  id: Id; nome: string; tipo: 'pessoa' | 'instituicao' | 'empresa' | 'interno'
  documento: string | null; email: string | null; telefone: string | null; cidade: string | null
  site: string | null; status: 'ativo' | 'arquivado'; notas: string | null
}
export interface Contato { id: Id; cliente_id: Id; nome: string; papel: string | null; email: string | null; telefone: string | null }
export type StatusProjeto = 'ideia' | 'proposta' | 'aprovado' | 'andamento' | 'pausado' | 'concluido' | 'cancelado'
export interface Projeto {
  id: Id; cliente_id: Id; tipo_entrega_id: Id | null; titulo: string; descricao: string | null
  status: StatusProjeto; prioridade: 'alta' | 'media' | 'baixa'
  inicio: string | null; fim_previsto: string | null; fim_real: string | null
  valor_total: number | null; tags: string[]
}
export interface Etapa { id: Id; projeto_id: Id; nome: string; ordem: number; inicio: string | null; prazo: string | null; status: 'a_fazer' | 'fazendo' | 'feita' }
export interface Entrega {
  id: Id; projeto_id: Id; etapa_id: Id; tipo_entrega_id: Id | null; titulo: string
  prazo: string | null; entregue_em: string | null; status: 'a_fazer' | 'revisao' | 'aprovada' | 'entregue'
  link: string | null; valor: number | null
}
export interface Parcela {
  id: Id; projeto_id: Id; entrega_id: Id | null; descricao: string; valor: number
  emitir_nf_ate: string | null; nf_emitida_em: string | null; nf_numero: string | null; nf_link: string | null
  recebimento_previsto: string | null; recebido_em: string | null; valor_recebido: number | null
}
export interface Evento { id: Id; projeto_id: Id | null; titulo: string; data: string; hora: string | null; tipo: 'reuniao' | 'lembrete' | 'prazo' | 'outro'; notas: string | null }
export interface RegistroHoras { id: Id; projeto_id: Id; etapa_id: Id | null; entrega_id: Id | null; data: string; horas: number; descricao: string | null }
export interface Anexo { id: Id; projeto_id: Id; entrega_id: Id | null; nome: string; url: string; tipo: 'contrato' | 'briefing' | 'referencia' | 'final' | 'outro' }
export interface Nota { id: Id; projeto_id: Id; texto: string; created_at: string }

export interface Banco {
  tipos_entrega: TipoEntrega[]; clientes: Cliente[]; contatos: Contato[]; projetos: Projeto[]
  etapas: Etapa[]; entregas: Entrega[]; parcelas: Parcela[]; eventos: Evento[]
  registros_horas: RegistroHoras[]; anexos: Anexo[]; notas: Nota[]
}
export type Tabela = keyof Banco
