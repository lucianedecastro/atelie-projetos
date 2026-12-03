import { useState } from 'react'
import { useData } from '../lib/data'
import { Modal, Voltar } from '../components/ui'
import { FormTipo } from '../components/forms'
import type { TipoEntrega } from '../lib/types'

export default function Portfolio() {
  const { db } = useData()
  const [m, setM] = useState<{ x?: TipoEntrega } | null>(null)
  return (
    <div className="pagina">
      <Voltar />
      <div className="topo"><div><h1>Portfólio</h1><span className="muted">Tipos de entrega e as etapas que cada um sugere ao criar um projeto.</span></div>
        <button className="btn" onClick={() => setM({})}>+ Tipo</button></div>
      <div className="cartoes">
        {db.tipos_entrega.map(t => {
          const n = db.projetos.filter(p => p.tipo_entrega_id === t.id).length
          return <button key={t.id} className="cartao tipo" style={{ borderTopColor: t.cor }} onClick={() => setM({ x: t })}>
            <h3>{t.nome}</h3><span className="muted">{n} projeto(s)</span>
            <ol>{t.etapas_sugeridas.map(e => <li key={e}>{e}</li>)}</ol>
          </button>
        })}
      </div>
      {m && <Modal titulo={m.x ? 'Editar tipo' : 'Novo tipo'} onClose={() => setM(null)}><FormTipo tipo={m.x} onFim={() => setM(null)} /></Modal>}
    </div>
  )
}
