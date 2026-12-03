import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useData } from '../lib/data'
import { STATUS_ENTREGA, dataCurta, hoje } from '../lib/util'
import { Modal, Ponto, Voltar } from '../components/ui'
import { FormEntrega } from '../components/forms'
import type { Entrega } from '../lib/types'

export default function Entregas() {
  const { db, salvar } = useData()
  const [tipo, setTipo] = useState('')
  const [edit, setEdit] = useState<Entrega | null>(null)
  const h = hoje()
  const ativos = new Set(db.projetos.filter(p => p.status !== 'cancelado').map(p => p.id))
  const lista = db.entregas.filter(e => ativos.has(e.projeto_id) && (!tipo || e.tipo_entrega_id === tipo))
    .sort((a, b) => (a.prazo ?? '9999').localeCompare(b.prazo ?? '9999'))
  return (
    <div className="pagina">
      <Voltar />
      <div className="topo"><h1>Entregas</h1>
        <select aria-label="Filtrar por tipo" value={tipo} onChange={e => setTipo(e.target.value)}>
          <option value="">Todos os tipos</option>{db.tipos_entrega.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}</select></div>
      <div className="quadro">
        {(Object.keys(STATUS_ENTREGA) as Entrega['status'][]).map(st => {
          const col = lista.filter(e => e.status === st)
          return <section key={st} className="coluna">
            <h2>{STATUS_ENTREGA[st]} <small>{col.length}</small></h2>
            {col.map(e => {
              const p = db.projetos.find(x => x.id === e.projeto_id); const t = db.tipos_entrega.find(x => x.id === e.tipo_entrega_id)
              const late = e.prazo && e.prazo < h && !['entregue', 'aprovada'].includes(e.status)
              return <article key={e.id} className="card-entrega">
                <button className="link forte" onClick={() => setEdit(e)}>{e.titulo}</button>
                <small><Ponto cor={t?.cor ?? 'var(--muted)'} />{t?.nome ?? 'sem tipo'}</small>
                <small><Link to={`/projetos/${p?.id}`}>{p?.titulo}</Link></small>
                <div className="linha"><span className={late ? 'atrasada' : 'muted'}>{e.prazo ? dataCurta(e.prazo) : 'sem prazo'}</span>
                  <select aria-label="Mudar status" value={e.status} onChange={ev => salvar('entregas', { status: ev.target.value, ...(ev.target.value === 'entregue' && !e.entregue_em ? { entregue_em: h } : {}) }, e.id)}>
                    {Object.entries(STATUS_ENTREGA).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
              </article>
            })}
          </section>
        })}
      </div>
      {edit && <Modal titulo="Editar entrega" onClose={() => setEdit(null)}><FormEntrega entrega={edit} projetoId={edit.projeto_id} onFim={() => setEdit(null)} /></Modal>}
    </div>
  )
}
