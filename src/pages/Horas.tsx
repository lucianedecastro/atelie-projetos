import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useData } from '../lib/data'
import { dataCurta, hoje, horasFmt, reais, resumoProjeto } from '../lib/util'
import { Modal, Ponto, Vazio, Voltar } from '../components/ui'
import { FormHoras } from '../components/forms'
import type { RegistroHoras } from '../lib/types'

const CHAVE = 'atelie-cronometro'
interface Crono { projetoId: string; inicio: number }

export default function Horas() {
  const { db, salvar } = useData()
  const [m, setM] = useState<{ x?: RegistroHoras } | null>(null)
  const [mes, setMes] = useState(hoje().slice(0, 7))
  const [crono, setCrono] = useState<Crono | null>(() => { try { return JSON.parse(localStorage.getItem(CHAVE) ?? 'null') } catch { return null } })
  const [projCrono, setProjCrono] = useState('')
  const [, tic] = useState(0)
  useEffect(() => { if (!crono) return; const t = setInterval(() => tic(x => x + 1), 1000); return () => clearInterval(t) }, [crono])

  function iniciar() {
    if (!projCrono) return
    const c = { projetoId: projCrono, inicio: Date.now() }
    setCrono(c); try { localStorage.setItem(CHAVE, JSON.stringify(c)) } catch { /* sem armazenamento */ }
  }
  async function parar() {
    if (!crono) return
    const horas = Math.max(0.05, Math.round(((Date.now() - crono.inicio) / 3600000) * 100) / 100)
    await salvar('registros_horas', { projeto_id: crono.projetoId, data: hoje(), horas, descricao: 'Cronômetro' })
    setCrono(null); try { localStorage.removeItem(CHAVE) } catch { /* nada */ }
  }
  const decorrido = crono ? Math.floor((Date.now() - crono.inicio) / 1000) : 0
  const relogio = `${String(Math.floor(decorrido / 3600)).padStart(2, '0')}:${String(Math.floor(decorrido / 60) % 60).padStart(2, '0')}:${String(decorrido % 60).padStart(2, '0')}`

  const doMes = db.registros_horas.filter(r => r.data.startsWith(mes)).sort((a, b) => b.data.localeCompare(a.data))
  const totalMes = doMes.reduce((s, r) => s + Number(r.horas), 0)
  const projetos = db.projetos.map(p => ({ p, ...resumoProjeto(db, p) })).filter(x => x.horas > 0).sort((a, b) => b.horas - a.horas)
  const porTipo = db.tipos_entrega.map(t => {
    const ps = projetos.filter(x => x.p.tipo_entrega_id === t.id)
    const horas = ps.reduce((s, x) => s + x.horas, 0)
    const valor = ps.reduce((s, x) => s + (x.valorHora ? x.valorHora * x.horas : 0), 0)
    return { t, horas, vh: horas ? valor / horas : null }
  }).filter(x => x.horas > 0)
  const ativos = db.projetos.filter(p => !['concluido', 'cancelado'].includes(p.status))

  return (
    <div className="pagina">
      <Voltar />
      <div className="topo"><h1>Horas</h1><button className="btn" onClick={() => setM({})}>+ Lançar horas</button></div>
      <section className="painel cronometro">
        <h2>Cronômetro</h2>
        {crono ? <div className="linha"><b className="relogio">{relogio}</b><span>{db.projetos.find(p => p.id === crono.projetoId)?.titulo}</span><button className="btn" onClick={parar}>Parar e salvar</button></div>
          : <div className="linha">
            <select aria-label="Projeto do cronômetro" value={projCrono} onChange={e => setProjCrono(e.target.value)}>
              <option value="">Escolha o projeto…</option>{ativos.map(p => <option key={p.id} value={p.id}>{p.titulo}</option>)}</select>
            <button className="btn" disabled={!projCrono} onClick={iniciar}>Iniciar</button></div>}
      </section>
      <div className="colunas">
        <section className="painel">
          <h2>Quanto rende cada projeto</h2>
          {projetos.length === 0 ? <Vazio>Lance horas para ver o valor por hora.</Vazio> :
            <div className="tabela-rolagem"><table className="tabela"><thead><tr><th>Projeto</th><th className="num">Horas</th><th className="num">R$/hora</th></tr></thead>
              <tbody>{projetos.map(x => <tr key={x.p.id}><td><Link to={`/projetos/${x.p.id}`}>{x.p.titulo}</Link></td><td className="num">{horasFmt(x.horas)}</td><td className="num">{x.valorHora ? reais(x.valorHora) : '—'}</td></tr>)}</tbody></table></div>}
          <p className="muted pequeno">Valor por hora = valor recebido (ou, se ainda não recebeu, o valor do projeto) ÷ horas lançadas.</p>
        </section>
        <section className="painel">
          <h2>Por tipo de trabalho</h2>
          {porTipo.length === 0 ? <Vazio>Sem dados ainda.</Vazio> :
            <ul className="lista-simples">{porTipo.map(x => <li key={x.t.id}><span><Ponto cor={x.t.cor} />{x.t.nome}</span><small>{horasFmt(x.horas)}</small><b>{x.vh ? `${reais(x.vh)}/h` : '—'}</b></li>)}</ul>}
        </section>
      </div>
      <section className="painel">
        <div className="topo-sec"><h2>Lançamentos · {horasFmt(totalMes)}</h2><input type="month" aria-label="Mês" value={mes} onChange={e => setMes(e.target.value)} /></div>
        {doMes.length === 0 ? <Vazio>Nenhuma hora neste mês.</Vazio> :
          <ul className="lista-prazos">{doMes.map(r => <li key={r.id}><span className="data">{dataCurta(r.data)}</span>
            <span className="txt"><button className="link" onClick={() => setM({ x: r })}>{db.projetos.find(p => p.id === r.projeto_id)?.titulo}</button><small>{r.descricao}</small></span>
            <b>{horasFmt(Number(r.horas))}</b></li>)}</ul>}
      </section>
      {m && <Modal titulo={m.x ? 'Editar horas' : 'Lançar horas'} onClose={() => setM(null)}><FormHoras registro={m.x} onFim={() => setM(null)} /></Modal>}
    </div>
  )
}
