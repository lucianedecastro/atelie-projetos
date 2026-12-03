import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useData } from '../lib/data'
import { dataLonga, hoje, isoLocal, montarAgenda } from '../lib/util'
import { Modal, Vazio, Voltar } from '../components/ui'
import { FormEvento } from '../components/forms'
import type { Evento } from '../lib/types'

const ROTULO = { etapa: 'Etapa', entrega: 'Entrega', nf: 'Nota fiscal', recebimento: 'Recebimento', evento: 'Evento' }

export default function Agenda() {
  const { db } = useData()
  const [ref, setRef] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const [filtro, setFiltro] = useState('')
  const [modal, setModal] = useState<{ evento?: Evento; data?: string } | null>(null)
  const h = hoje()
  const itens = montarAgenda(db).filter(i => !filtro || i.projetoId && db.projetos.find(p => p.id === i.projetoId)?.cliente_id === filtro)
  const ano = ref.getFullYear(), mes = ref.getMonth()
  const inicio = new Date(ano, mes, 1 - ((new Date(ano, mes, 1).getDay() + 6) % 7))
  const dias = Array.from({ length: 42 }, (_, i) => isoLocal(new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + i)))
  const prefixo = isoLocal(ref).slice(0, 7)
  const doMes = itens.filter(i => i.data.startsWith(prefixo))
  const mudar = (n: number) => setRef(new Date(ano, mes + n, 1))
  const abrirEvento = (data: string, titulo: string) => {
    const ev = db.eventos.find(e => e.data === data && e.titulo === titulo); if (ev) setModal({ evento: ev })
  }

  return (
    <div className="pagina">
      <Voltar />
      <div className="topo">
        <h1>Agenda</h1>
        <div className="acoes">
          <select aria-label="Filtrar por cliente" value={filtro} onChange={e => setFiltro(e.target.value)}>
            <option value="">Todos os clientes</option>
            {db.clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
          <button className="btn" onClick={() => setModal({})}>+ Evento</button>
        </div>
      </div>
      <div className="mes-nav">
        <button className="btn leve" onClick={() => mudar(-1)} aria-label="Mês anterior">‹</button>
        <h2>{ref.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</h2>
        <button className="btn leve" onClick={() => mudar(1)} aria-label="Próximo mês">›</button>
        <button className="btn leve" onClick={() => { const d = new Date(); setRef(new Date(d.getFullYear(), d.getMonth(), 1)) }}>Hoje</button>
      </div>
      <div className="calendario">
        {['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map(d => <span key={d} className="cab">{d}</span>)}
        {dias.map(d => (
          <div key={d} className={`cel ${d.slice(0, 7) !== prefixo ? 'fora' : ''} ${d === h ? 'hoje' : ''}`} onDoubleClick={() => setModal({ data: d })}>
            <b>{Number(d.slice(8))}</b>
            {itens.filter(i => i.data === d).map((i, k) => (
              <span key={k} className={`ev ${i.feito ? 'feito' : ''}`} style={{ background: i.cor }} title={`${ROTULO[i.tipo]}: ${i.titulo} — ${i.sub}`}
                onClick={() => i.tipo === 'evento' && abrirEvento(i.data, i.titulo)}>{i.titulo}</span>))}
          </div>))}
      </div>
      <p className="muted pequeno">Prazos de etapas, entregas, notas fiscais e recebimentos aparecem sozinhos. Dê dois cliques num dia para criar um evento.</p>

      <section className="painel">
        <h2>Lista do mês</h2>
        {doMes.length === 0 ? <Vazio>Nada marcado neste mês.</Vazio> :
          <ul className="lista-prazos">
            {doMes.map((i, k) => (
              <li key={k} className={i.feito ? 'feito' : ''}>
                <span className={`data ${!i.feito && i.data < h && i.tipo !== 'evento' ? 'atrasada' : ''}`}>{dataLonga(i.data).slice(0, 6)}{i.hora ? ` ${i.hora.slice(0, 5)}` : ''}</span>
                <span className="txt">
                  {i.tipo === 'evento' ? <button className="link" onClick={() => abrirEvento(i.data, i.titulo)}>{i.titulo}</button>
                    : i.projetoId ? <Link to={`/projetos/${i.projetoId}`}>{i.titulo}</Link> : i.titulo}
                  <small>{ROTULO[i.tipo]} · {i.sub}</small></span>
                {i.feito && i.tipo !== 'evento' && <span className="selo ok">feito</span>}
              </li>))}
          </ul>}
      </section>
      {modal && <Modal titulo={modal.evento ? 'Editar evento' : 'Novo evento'} onClose={() => setModal(null)}>
        <FormEvento evento={modal.evento} data={modal.data} onFim={() => setModal(null)} /></Modal>}
    </div>
  )
}
