import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useData } from '../lib/data'
import { STATUS_PROJETO, TIPO_CLIENTE, dataCurta, reais } from '../lib/util'
import { Modal, Ponto, Selo, Vazio, Voltar } from '../components/ui'
import { FormCliente, FormContato, FormProjeto } from '../components/forms'
import type { Contato } from '../lib/types'

export default function ClientePage() {
  const { id } = useParams(); const nav = useNavigate()
  const { db } = useData()
  const [modal, setModal] = useState<{ k: 'editar' | 'projeto' | 'contato'; contato?: Contato } | null>(null)
  const c = db.clientes.find(x => x.id === id)
  if (!c) return <div className="pagina"><p>Cliente não encontrado.</p></div>
  const projetos = db.projetos.filter(p => p.cliente_id === c.id)
  const contatos = db.contatos.filter(x => x.cliente_id === c.id)
  const total = db.parcelas.filter(x => projetos.some(p => p.id === x.projeto_id) && x.recebido_em).reduce((s, x) => s + Number(x.valor_recebido ?? x.valor), 0)
  return (
    <div className="pagina">
      <Voltar para="/clientes" rotulo="Clientes" />
      <div className="topo">
        <div><span className="sobre">{TIPO_CLIENTE[c.tipo]}</span><h1>{c.nome}</h1></div>
        <div className="acoes"><button className="btn leve" onClick={() => setModal({ k: 'editar' })}>Editar</button>
          <button className="btn" onClick={() => setModal({ k: 'projeto' })}>+ Projeto</button></div>
      </div>
      <div className="fatos">
        {c.documento && <span><small>CPF/CNPJ</small>{c.documento}</span>}
        {c.email && <span><small>E-mail</small>{c.email}</span>}
        {c.telefone && <span><small>Telefone</small>{c.telefone}</span>}
        {c.cidade && <span><small>Cidade</small>{c.cidade}</span>}
        {c.site && <span><small>Site</small><a href={c.site} target="_blank" rel="noreferrer">{c.site.replace(/^https?:\/\//, '')}</a></span>}
        <span><small>Total recebido</small>{reais(total)}</span>
      </div>
      {c.notas && <p className="nota-bloco">{c.notas}</p>}
      <div className="colunas">
        <section className="painel">
          <h2>Projetos</h2>
          {projetos.length === 0 ? <Vazio>Nenhum projeto ainda.</Vazio> :
            <ul className="lista-simples">{projetos.map(p => {
              const t = db.tipos_entrega.find(x => x.id === p.tipo_entrega_id)
              return <li key={p.id}><Link to={`/projetos/${p.id}`}><Ponto cor={t?.cor ?? 'var(--muted)'} />{p.titulo}</Link>
                <small>{t?.nome ?? 'sem tipo'} · {dataCurta(p.inicio)} → {dataCurta(p.fim_previsto)}</small>
                <Selo tom={p.status === 'andamento' ? 'info' : p.status === 'concluido' ? 'ok' : p.status === 'cancelado' ? 'crit' : 'neutro'}>{STATUS_PROJETO[p.status]}</Selo></li>
            })}</ul>}
        </section>
        <section className="painel">
          <div className="topo-sec"><h2>Contatos</h2><button className="btn leve" onClick={() => setModal({ k: 'contato' })}>+ Contato</button></div>
          {contatos.length === 0 ? <Vazio>Nenhum contato.</Vazio> :
            <ul className="lista-simples">{contatos.map(x => <li key={x.id}>
              <button className="link" onClick={() => setModal({ k: 'contato', contato: x })}>{x.nome}</button>
              <small>{[x.papel, x.email, x.telefone].filter(Boolean).join(' · ')}</small></li>)}</ul>}
        </section>
      </div>
      {modal?.k === 'editar' && <Modal titulo="Editar cliente" onClose={() => setModal(null)}>
        <FormCliente cliente={c} onFim={() => { setModal(null); if (!db.clientes.some(x => x.id === c.id)) nav('/clientes') }} /></Modal>}
      {modal?.k === 'projeto' && <Modal titulo="Novo projeto" onClose={() => setModal(null)}><FormProjeto clienteId={c.id} onFim={() => setModal(null)} /></Modal>}
      {modal?.k === 'contato' && <Modal titulo={modal.contato ? 'Editar contato' : 'Novo contato'} onClose={() => setModal(null)}>
        <FormContato contato={modal.contato} clienteId={c.id} onFim={() => setModal(null)} /></Modal>}
    </div>
  )
}
