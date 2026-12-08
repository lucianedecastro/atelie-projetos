import { useEffect, useState } from 'react'
import { HashRouter, NavLink, Route, Routes } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { configurado, supabase } from './lib/supabase'
import { DataProvider, useData } from './lib/data'
import Login from './pages/Login'
import Painel from './pages/Painel'
import Agenda from './pages/Agenda'
import Clientes from './pages/Clientes'
import ClientePage from './pages/Cliente'
import ProjetoPage from './pages/Projeto'
import Entregas from './pages/Entregas'
import Financeiro from './pages/Financeiro'
import Horas from './pages/Horas'
import Portfolio from './pages/Portfolio'
import ImportarNfs from './pages/ImportarNfs'

export default function App() {
  const [sessao, setSessao] = useState<Session | null | undefined>(undefined)
  useEffect(() => {
    if (!configurado) return
    supabase.auth.getSession().then(({ data }) => setSessao(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSessao(s))
    return () => data.subscription.unsubscribe()
  }, [])
  if (!configurado) return <div className="centro"><div className="cartao-login"><h1>Ateliê</h1>
    <p>Falta configurar o Supabase. Preencha <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code> (veja o README).</p></div></div>
  if (sessao === undefined) return <div className="centro">Carregando…</div>
  if (!sessao) return <Login />
  return <DataProvider><HashRouter><Casca /></HashRouter></DataProvider>
}

function Casca() {
  const { db, carregando, erro } = useData()
  const ativos = db.clientes.filter(c => c.status === 'ativo')
  const contar = (cid: string) => db.projetos.filter(p => p.cliente_id === cid && !['concluido', 'cancelado'].includes(p.status)).length
  return (
    <div className="app">
      <nav className="lateral">
        <div className="marca">Ateliê</div>
        <NavLink to="/" end>Painel</NavLink>
        <NavLink to="/agenda">Agenda</NavLink>
        <NavLink to="/entregas">Entregas</NavLink>
        <NavLink to="/financeiro">Financeiro</NavLink>
        <NavLink to="/horas">Horas</NavLink>
        <NavLink to="/clientes">Clientes</NavLink>
        <div className="grupo">Clientes ativos</div>
        {ativos.map(c => <NavLink key={c.id} to={`/clientes/${c.id}`} className="sub">{c.nome}<small>{contar(c.id) || ''}</small></NavLink>)}
        <div className="grupo" />
        <NavLink to="/portfolio">Portfólio</NavLink>
        <button className="sair" onClick={() => supabase.auth.signOut()}>Sair</button>
      </nav>
      <main className="conteudo">
        {erro ? <div className="aviso crit">Erro ao carregar os dados: {erro}. Confira se o esquema do banco foi criado (README).</div>
          : carregando ? <p className="muted">Carregando…</p> : (
          <Routes>
            <Route path="/" element={<Painel />} />
            <Route path="/agenda" element={<Agenda />} />
            <Route path="/entregas" element={<Entregas />} />
            <Route path="/financeiro" element={<Financeiro />} />
            <Route path="/importar-nfs" element={<ImportarNfs />} />
            <Route path="/horas" element={<Horas />} />
            <Route path="/clientes" element={<Clientes />} />
            <Route path="/clientes/:id" element={<ClientePage />} />
            <Route path="/projetos/:id" element={<ProjetoPage />} />
            <Route path="/portfolio" element={<Portfolio />} />
            <Route path="*" element={<p>Página não encontrada.</p>} />
          </Routes>)}
      </main>
    </div>
  )
}
