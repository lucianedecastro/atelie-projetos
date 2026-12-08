import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useData } from '../lib/data'
import { reais, situacaoParcela } from '../lib/util'
import { Modal, Vazio, Voltar } from '../components/ui'
import { FormParcela } from '../components/forms'
import { TabelaParcelas } from './Projeto'
import type { Parcela } from '../lib/types'

const FILTROS = { pendentes: 'Pendentes', nf: 'NF a emitir', aguardando: 'Aguardando pagamento', atrasado: 'Atrasados', recebido: 'Recebidos', todos: 'Todos' }

export default function Financeiro() {
  const { db } = useData()
  const [filtro, setFiltro] = useState<keyof typeof FILTROS>('pendentes')
  const [ano, setAno] = useState(new Date().getFullYear())
  const [m, setM] = useState<{ x?: Parcela } | null>(null)
  const lista = db.parcelas.filter(p => {
    const s = situacaoParcela(p).chave
    return filtro === 'todos' || (filtro === 'pendentes' ? s !== 'recebido' : s === filtro)
  }).sort((a, b) => (a.recebimento_previsto ?? a.recebido_em ?? '9').localeCompare(b.recebimento_previsto ?? b.recebido_em ?? '9'))

  const soma = (f: (p: Parcela) => boolean, v: (p: Parcela) => number = p => Number(p.valor)) => db.parcelas.filter(f).reduce((s, p) => s + v(p), 0)
  const recebidoAno = soma(p => (p.recebido_em ?? '').startsWith(String(ano)), p => Number(p.valor_recebido ?? p.valor))
  const aReceber = soma(p => !p.recebido_em)
  const nfPend = soma(p => situacaoParcela(p).chave === 'nf')
  const atrasado = soma(p => situacaoParcela(p).chave === 'atrasado')

  const meses = Array.from({ length: 12 }, (_, i) => {
    const pref = `${ano}-${String(i + 1).padStart(2, '0')}`
    return { i, rec: soma(p => (p.recebido_em ?? '').startsWith(pref), p => Number(p.valor_recebido ?? p.valor)),
      prev: soma(p => !p.recebido_em && (p.recebimento_previsto ?? '').startsWith(pref)) }
  })
  const max = Math.max(1, ...meses.map(x => x.rec + x.prev))

  const porTipo = db.tipos_entrega.map(t => ({ t, v: soma(p => db.projetos.find(x => x.id === p.projeto_id)?.tipo_entrega_id === t.id && (p.recebido_em ?? '').startsWith(String(ano)), p => Number(p.valor_recebido ?? p.valor)) })).filter(x => x.v > 0)

  return (
    <div className="pagina">
      <Voltar />
      <div className="topo"><h1>Financeiro</h1>
        <div className="acoes">
          <select aria-label="Ano" value={ano} onChange={e => setAno(Number(e.target.value))}>
            {[ano - 2, ano - 1, ano, ano + 1].map(a => <option key={a}>{a}</option>)}</select>
          <Link className="btn leve" to="/importar-nfs">Importar NFs (PDF)</Link>
          <button className="btn" onClick={() => setM({})}>+ Parcela</button></div></div>
      <div className="kpis">
        <div className="kpi"><b>{reais(recebidoAno)}</b><span>recebido em {ano}</span></div>
        <div className="kpi"><b>{reais(aReceber)}</b><span>a receber (total)</span></div>
        <div className={`kpi ${nfPend ? 'atencao' : ''}`}><b>{reais(nfPend)}</b><span>em NFs a emitir</span></div>
        <div className={`kpi ${atrasado ? 'alerta' : ''}`}><b>{reais(atrasado)}</b><span>pagamentos atrasados</span></div>
      </div>
      <section className="painel">
        <h2>Mês a mês, {ano}</h2>
        <div className="grafico-meses" role="img" aria-label="Recebido e previsto por mês">
          {meses.map(x => <div key={x.i} className="mes-col" title={`Recebido ${reais(x.rec)} · previsto ${reais(x.prev)}`}>
            <div className="pilha"><span className="prev" style={{ height: `${(x.prev / max) * 100}%` }} /><span className="rec" style={{ height: `${(x.rec / max) * 100}%` }} /></div>
            <small>{new Date(ano, x.i, 1).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</small></div>)}
        </div>
        <div className="legenda"><span><i className="rec" /> recebido</span><span><i className="prev" /> previsto</span></div>
        {porTipo.length > 0 && <><h2>Recebido por tipo de trabalho</h2>
          <ul className="lista-simples">{porTipo.map(({ t, v }) => <li key={t.id}><span>{t.nome}</span><b>{reais(v)}</b></li>)}</ul></>}
      </section>
      <div className="filtros">{Object.entries(FILTROS).map(([k, l]) => <button key={k} className={`chip ${filtro === k ? 'on' : ''}`} onClick={() => setFiltro(k as keyof typeof FILTROS)}>{l}</button>)}</div>
      {lista.length === 0 ? <Vazio>Nenhuma parcela neste filtro.</Vazio> : <TabelaParcelas parcelas={lista} mostrarProjeto onAbrir={x => setM({ x })} />}
      {m && <Modal titulo={m.x ? 'Editar parcela' : 'Nova parcela'} onClose={() => setM(null)}><FormParcela parcela={m.x} onFim={() => setM(null)} /></Modal>}
    </div>
  )
}
