import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useData } from '../lib/data'
import { TIPO_CLIENTE, reais } from '../lib/util'
import { Modal, Vazio, Voltar } from '../components/ui'
import { FormCliente } from '../components/forms'

export default function Clientes() {
  const { db } = useData()
  const [novo, setNovo] = useState(false)
  const [arquivados, setArquivados] = useState(false)
  const lista = db.clientes.filter(c => arquivados || c.status === 'ativo').sort((a, b) => a.nome.localeCompare(b.nome))
  return (
    <div className="pagina">
      <Voltar />
      <div className="topo"><h1>Clientes</h1>
        <div className="acoes">
          <label className="check"><input type="checkbox" checked={arquivados} onChange={e => setArquivados(e.target.checked)} /> Mostrar arquivados</label>
          <button className="btn" onClick={() => setNovo(true)}>+ Cliente</button></div></div>
      {lista.length === 0 ? <Vazio>Nenhum cliente ainda.</Vazio> :
        <div className="cartoes">
          {lista.map(c => {
            const ps = db.projetos.filter(p => p.cliente_id === c.id)
            const ativos = ps.filter(p => !['concluido', 'cancelado'].includes(p.status)).length
            const recebido = db.parcelas.filter(x => ps.some(p => p.id === x.projeto_id) && x.recebido_em).reduce((s, x) => s + Number(x.valor_recebido ?? x.valor), 0)
            return <Link key={c.id} to={`/clientes/${c.id}`} className="cartao">
              <h3>{c.nome}</h3>
              <span className="muted">{TIPO_CLIENTE[c.tipo]}{c.cidade ? ` · ${c.cidade}` : ''}{c.status === 'arquivado' ? ' · arquivado' : ''}</span>
              <span>{ativos} ativo(s) · {ps.length} no total · {reais(recebido)} recebidos</span>
            </Link>
          })}
        </div>}
      {novo && <Modal titulo="Novo cliente" onClose={() => setNovo(false)}><FormCliente onFim={() => setNovo(false)} /></Modal>}
    </div>
  )
}
