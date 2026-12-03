import { useData } from '../lib/data'
import type { Anexo, Cliente, Contato, Entrega, Etapa, Evento, Parcela, Projeto, RegistroHoras, TipoEntrega } from '../lib/types'
import { opcoes, PRIORIDADE, STATUS_ENTREGA, STATUS_ETAPA, STATUS_PROJETO, TIPO_ANEXO, TIPO_CLIENTE, TIPO_EVENTO, hoje } from '../lib/util'
import { Formulario } from './ui'

type Fechar = { onFim: () => void }

export function FormCliente({ cliente, onFim }: Fechar & { cliente?: Cliente }) {
  const { salvar, remover } = useData()
  return <Formulario inicial={cliente as never} campos={[
    { nome: 'nome', rotulo: 'Nome', obrigatorio: true, largo: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'select', obrigatorio: true, opcoes: opcoes(TIPO_CLIENTE) },
    { nome: 'status', rotulo: 'Situação', tipo: 'select', obrigatorio: true, opcoes: [{ value: 'ativo', label: 'Ativo' }, { value: 'arquivado', label: 'Arquivado' }] },
    { nome: 'documento', rotulo: 'CPF / CNPJ', dica: 'Para emitir a nota fiscal' },
    { nome: 'cidade', rotulo: 'Cidade' },
    { nome: 'email', rotulo: 'E-mail', tipo: 'email' },
    { nome: 'telefone', rotulo: 'Telefone', tipo: 'tel' },
    { nome: 'site', rotulo: 'Site ou rede', tipo: 'url', largo: true },
    { nome: 'notas', rotulo: 'Notas', tipo: 'textarea' },
  ]} onSalvar={async v => { if (await salvar('clientes', { tipo: 'instituicao', status: 'ativo', ...v }, cliente?.id)) onFim() }}
    onExcluir={cliente ? async () => { await remover('clientes', cliente.id); onFim() } : undefined} />
}

export function FormContato({ contato, clienteId, onFim }: Fechar & { contato?: Contato; clienteId: string }) {
  const { salvar, remover } = useData()
  return <Formulario inicial={contato as never} campos={[
    { nome: 'nome', rotulo: 'Nome', obrigatorio: true },
    { nome: 'papel', rotulo: 'Papel', dica: 'Ex.: produtora, editor' },
    { nome: 'email', rotulo: 'E-mail', tipo: 'email' },
    { nome: 'telefone', rotulo: 'Telefone', tipo: 'tel' },
  ]} onSalvar={async v => { if (await salvar('contatos', { ...v, cliente_id: clienteId }, contato?.id)) onFim() }}
    onExcluir={contato ? async () => { await remover('contatos', contato.id); onFim() } : undefined} />
}

export function FormProjeto({ projeto, clienteId, onFim }: Fechar & { projeto?: Projeto; clienteId?: string }) {
  const { db, salvar, salvarVarios, remover } = useData()
  const novo = !projeto
  return <Formulario inicial={{ cliente_id: clienteId, status: 'ideia', prioridade: 'media', ...projeto } as never} campos={[
    { nome: 'titulo', rotulo: 'Título', obrigatorio: true, largo: true },
    { nome: 'cliente_id', rotulo: 'Cliente', tipo: 'select', obrigatorio: true, opcoes: db.clientes.map(c => ({ value: c.id, label: c.nome })) },
    { nome: 'tipo_entrega_id', rotulo: 'Tipo principal', tipo: 'select', opcoes: db.tipos_entrega.map(t => ({ value: t.id, label: t.nome })),
      dica: novo ? 'Cria as etapas sugeridas desse tipo' : undefined },
    { nome: 'status', rotulo: 'Status', tipo: 'select', obrigatorio: true, opcoes: opcoes(STATUS_PROJETO) },
    { nome: 'prioridade', rotulo: 'Prioridade', tipo: 'select', obrigatorio: true, opcoes: opcoes(PRIORIDADE) },
    { nome: 'inicio', rotulo: 'Início', tipo: 'date' },
    { nome: 'fim_previsto', rotulo: 'Fim previsto', tipo: 'date' },
    { nome: 'fim_real', rotulo: 'Fim real', tipo: 'date' },
    { nome: 'valor_total', rotulo: 'Valor total (R$)', tipo: 'number' },
    { nome: 'tags', rotulo: 'Tags', tipo: 'lista', dica: 'Uma por linha (ex.: edital)' },
    { nome: 'descricao', rotulo: 'Descrição', tipo: 'textarea' },
  ]} onSalvar={async v => {
    const p = await salvar<Projeto>('projetos', v, projeto?.id)
    if (!p) return
    if (novo) {
      const tipo = db.tipos_entrega.find(t => t.id === p.tipo_entrega_id)
      const nomes = tipo?.etapas_sugeridas.length ? tipo.etapas_sugeridas : ['Execução']
      await salvarVarios('etapas', nomes.map((nome, ordem) => ({ projeto_id: p.id, nome, ordem })))
    }
    onFim()
  }} onExcluir={projeto ? async () => { await remover('projetos', projeto.id); onFim() } : undefined} />
}

export function FormEtapa({ etapa, projetoId, onFim }: Fechar & { etapa?: Etapa; projetoId: string }) {
  const { db, salvar, remover } = useData()
  const ordem = db.etapas.filter(e => e.projeto_id === projetoId).length
  return <Formulario inicial={{ status: 'a_fazer', ordem, ...etapa } as never} campos={[
    { nome: 'nome', rotulo: 'Nome', obrigatorio: true, largo: true },
    { nome: 'status', rotulo: 'Status', tipo: 'select', obrigatorio: true, opcoes: opcoes(STATUS_ETAPA) },
    { nome: 'ordem', rotulo: 'Ordem', tipo: 'number', obrigatorio: true },
    { nome: 'inicio', rotulo: 'Início', tipo: 'date' },
    { nome: 'prazo', rotulo: 'Prazo', tipo: 'date' },
  ]} onSalvar={async v => { if (await salvar('etapas', { ...v, projeto_id: projetoId }, etapa?.id)) onFim() }}
    onExcluir={etapa ? async () => { await remover('etapas', etapa.id); onFim() } : undefined} />
}

export function FormEntrega({ entrega, projetoId, etapaId, onFim }: Fechar & { entrega?: Entrega; projetoId: string; etapaId?: string }) {
  const { db, salvar, remover } = useData()
  const proj = db.projetos.find(p => p.id === projetoId)
  return <Formulario inicial={{ status: 'a_fazer', etapa_id: etapaId, tipo_entrega_id: proj?.tipo_entrega_id, ...entrega } as never} campos={[
    { nome: 'titulo', rotulo: 'O que vai ser entregue', obrigatorio: true, largo: true },
    { nome: 'etapa_id', rotulo: 'Etapa', tipo: 'select', obrigatorio: true,
      opcoes: db.etapas.filter(e => e.projeto_id === projetoId).map(e => ({ value: e.id, label: e.nome })) },
    { nome: 'tipo_entrega_id', rotulo: 'Tipo', tipo: 'select', opcoes: db.tipos_entrega.map(t => ({ value: t.id, label: t.nome })) },
    { nome: 'status', rotulo: 'Status', tipo: 'select', obrigatorio: true, opcoes: opcoes(STATUS_ENTREGA) },
    { nome: 'prazo', rotulo: 'Prazo', tipo: 'date' },
    { nome: 'entregue_em', rotulo: 'Entregue em', tipo: 'date' },
    { nome: 'valor', rotulo: 'Valor à parte (R$)', tipo: 'number' },
    { nome: 'link', rotulo: 'Link da versão atual', tipo: 'url', largo: true },
  ]} onSalvar={async v => {
    if (v.status === 'entregue' && !v.entregue_em) v.entregue_em = hoje()
    if (await salvar('entregas', { ...v, projeto_id: projetoId }, entrega?.id)) onFim()
  }} onExcluir={entrega ? async () => { await remover('entregas', entrega.id); onFim() } : undefined} />
}

export function FormParcela({ parcela, projetoId, onFim }: Fechar & { parcela?: Parcela; projetoId?: string }) {
  const { db, salvar, remover } = useData()
  const pid = parcela?.projeto_id ?? projetoId
  return <Formulario inicial={{ projeto_id: pid, ...parcela } as never} campos={[
    { nome: 'descricao', rotulo: 'Descrição', obrigatorio: true, dica: 'Ex.: 1ª parcela, sinal, cachê' },
    { nome: 'valor', rotulo: 'Valor (R$)', tipo: 'number', obrigatorio: true },
    ...(pid ? [] : [{ nome: 'projeto_id', rotulo: 'Projeto', tipo: 'select' as const, obrigatorio: true, opcoes: db.projetos.map(p => ({ value: p.id, label: p.titulo })) }]),
    { nome: 'emitir_nf_ate', rotulo: 'Emitir NF até', tipo: 'date' },
    { nome: 'nf_emitida_em', rotulo: 'NF emitida em', tipo: 'date' },
    { nome: 'nf_numero', rotulo: 'Número da NF' },
    { nome: 'nf_link', rotulo: 'Link da NF (PDF/XML)', tipo: 'url' },
    { nome: 'recebimento_previsto', rotulo: 'Recebimento previsto', tipo: 'date' },
    { nome: 'recebido_em', rotulo: 'Recebido em', tipo: 'date' },
    { nome: 'valor_recebido', rotulo: 'Valor recebido (R$)', tipo: 'number', dica: 'Se veio diferente (ex.: retenção)' },
  ]} onSalvar={async v => { if (await salvar('parcelas', { ...v, projeto_id: v.projeto_id ?? pid }, parcela?.id)) onFim() }}
    onExcluir={parcela ? async () => { await remover('parcelas', parcela.id); onFim() } : undefined} />
}

export function FormEvento({ evento, projetoId, data, onFim }: Fechar & { evento?: Evento; projetoId?: string; data?: string }) {
  const { db, salvar, remover } = useData()
  return <Formulario inicial={{ tipo: 'reuniao', data: data ?? hoje(), projeto_id: projetoId, ...evento } as never} campos={[
    { nome: 'titulo', rotulo: 'Título', obrigatorio: true, largo: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'select', obrigatorio: true, opcoes: opcoes(TIPO_EVENTO) },
    { nome: 'projeto_id', rotulo: 'Projeto', tipo: 'select', opcoes: db.projetos.map(p => ({ value: p.id, label: p.titulo })) },
    { nome: 'data', rotulo: 'Data', tipo: 'date', obrigatorio: true },
    { nome: 'hora', rotulo: 'Hora', tipo: 'time' },
    { nome: 'notas', rotulo: 'Notas', tipo: 'textarea' },
  ]} onSalvar={async v => { if (await salvar('eventos', v, evento?.id)) onFim() }}
    onExcluir={evento ? async () => { await remover('eventos', evento.id); onFim() } : undefined} />
}

export function FormHoras({ registro, projetoId, onFim }: Fechar & { registro?: RegistroHoras; projetoId?: string }) {
  const { db, salvar, remover } = useData()
  const pid = registro?.projeto_id ?? projetoId
  const ativos = db.projetos.filter(p => p.status !== 'cancelado')
  return <Formulario inicial={{ data: hoje(), projeto_id: pid, ...registro } as never} campos={[
    { nome: 'projeto_id', rotulo: 'Projeto', tipo: 'select', obrigatorio: true, opcoes: ativos.map(p => ({ value: p.id, label: p.titulo })) },
    { nome: 'etapa_id', rotulo: 'Etapa (opcional)', tipo: 'select',
      opcoes: db.etapas.filter(e => !pid || e.projeto_id === pid).map(e => ({ value: e.id, label: pid ? e.nome : `${e.nome} · ${db.projetos.find(p => p.id === e.projeto_id)?.titulo}` })) },
    { nome: 'data', rotulo: 'Data', tipo: 'date', obrigatorio: true },
    { nome: 'horas', rotulo: 'Horas', tipo: 'number', obrigatorio: true, dica: 'Ex.: 1,5 para uma hora e meia' },
    { nome: 'descricao', rotulo: 'O que foi feito', tipo: 'textarea' },
  ]} onSalvar={async v => { if (await salvar('registros_horas', v, registro?.id)) onFim() }}
    onExcluir={registro ? async () => { await remover('registros_horas', registro.id); onFim() } : undefined} />
}

export function FormAnexo({ anexo, projetoId, onFim }: Fechar & { anexo?: Anexo; projetoId: string }) {
  const { salvar, remover } = useData()
  return <Formulario inicial={{ tipo: 'outro', ...anexo } as never} campos={[
    { nome: 'nome', rotulo: 'Nome', obrigatorio: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'select', obrigatorio: true, opcoes: opcoes(TIPO_ANEXO) },
    { nome: 'url', rotulo: 'Link (Drive, Dropbox…)', tipo: 'url', obrigatorio: true, largo: true },
  ]} onSalvar={async v => { if (await salvar('anexos', { ...v, projeto_id: projetoId }, anexo?.id)) onFim() }}
    onExcluir={anexo ? async () => { await remover('anexos', anexo.id); onFim() } : undefined} />
}

export function FormTipo({ tipo, onFim }: Fechar & { tipo?: TipoEntrega }) {
  const { db, salvar, remover } = useData()
  return <Formulario inicial={{ cor: '#1f6f78', ordem: db.tipos_entrega.length, ...tipo } as never} campos={[
    { nome: 'nome', rotulo: 'Nome', obrigatorio: true, largo: true },
    { nome: 'cor', rotulo: 'Cor', obrigatorio: true, dica: 'Código, ex.: #6c4bb6' },
    { nome: 'ordem', rotulo: 'Ordem', tipo: 'number', obrigatorio: true },
    { nome: 'etapas_sugeridas', rotulo: 'Etapas sugeridas', tipo: 'lista', dica: 'Uma por linha, na ordem' },
  ]} onSalvar={async v => { if (await salvar('tipos_entrega', v, tipo?.id)) onFim() }}
    onExcluir={tipo ? async () => { await remover('tipos_entrega', tipo.id); onFim() } : undefined} />
}
