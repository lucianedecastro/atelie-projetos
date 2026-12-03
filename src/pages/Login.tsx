import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

export default function Login() {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [modo, setModo] = useState<'entrar' | 'criar'>('entrar')
  const [msg, setMsg] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  async function enviar(e: FormEvent) {
    e.preventDefault(); setEnviando(true); setMsg(null)
    const r = modo === 'entrar'
      ? await supabase.auth.signInWithPassword({ email, password: senha })
      : await supabase.auth.signUp({ email, password: senha })
    setEnviando(false)
    if (r.error) setMsg(r.error.message === 'Invalid login credentials' ? 'E-mail ou senha incorretos.' : r.error.message)
    else if (modo === 'criar' && !r.data.session) setMsg('Conta criada. Confirme pelo link enviado ao seu e-mail e depois entre.')
  }
  return (
    <div className="centro">
      <form className="cartao-login" onSubmit={enviar}>
        <h1>Ateliê</h1>
        <p className="muted">{modo === 'entrar' ? 'Entre para ver seus projetos.' : 'Crie sua conta (só na primeira vez).'}</p>
        <label htmlFor="l-email"><span>E-mail</span><input id="l-email" type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" /></label>
        <label htmlFor="l-senha"><span>Senha</span><input id="l-senha" type="password" required minLength={8} value={senha} onChange={e => setSenha(e.target.value)} autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'} /></label>
        {msg && <p className="aviso">{msg}</p>}
        <button className="btn" disabled={enviando}>{enviando ? 'Aguarde…' : modo === 'entrar' ? 'Entrar' : 'Criar conta'}</button>
        <button type="button" className="btn leve" onClick={() => setModo(modo === 'entrar' ? 'criar' : 'entrar')}>
          {modo === 'entrar' ? 'Primeiro acesso? Criar conta' : 'Já tenho conta'}</button>
      </form>
    </div>
  )
}
