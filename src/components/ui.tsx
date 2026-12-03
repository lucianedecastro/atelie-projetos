import { createContext, useContext, useEffect, useState, type ReactNode, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { lerNumero } from '../lib/util'

const FecharModal = createContext<(() => void) | null>(null)

/** Botão de voltar: volta para a tela anterior; se não houver, vai para `para`. */
export function Voltar({ para = '/', rotulo = 'Voltar' }: { para?: string; rotulo?: string }) {
  const nav = useNavigate()
  const temHistorico = typeof window !== 'undefined' && (window.history.state?.idx ?? 0) > 0
  return <button type="button" className="voltar" onClick={() => temHistorico ? nav(-1) : nav(para)}>‹ {rotulo}</button>
}

export function Modal({ titulo, onClose, children }: { titulo: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="modal-fundo" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={titulo}>
        <div className="modal-topo"><h2>{titulo}</h2><button className="btn-icone" onClick={onClose} aria-label="Fechar">×</button></div>
        <FecharModal.Provider value={onClose}>{children}</FecharModal.Provider>
      </div>
    </div>
  )
}

export interface Campo {
  nome: string; rotulo: string
  tipo?: 'text' | 'textarea' | 'date' | 'time' | 'number' | 'select' | 'url' | 'email' | 'tel' | 'lista'
  opcoes?: { value: string; label: string }[]; obrigatorio?: boolean; dica?: string; largo?: boolean
}
type Vals = Record<string, unknown>

/** Formulário genérico: campos vazios viram null; "lista" vira array (uma linha por item). */
export function Formulario({ campos, inicial = {}, onSalvar, onExcluir, rotuloSalvar = 'Salvar' }: {
  campos: Campo[]; inicial?: Vals; onSalvar: (v: Vals) => Promise<unknown> | void
  onExcluir?: () => Promise<unknown> | void; rotuloSalvar?: string
}) {
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(campos.map(c => {
    const x = inicial[c.nome]
    // Select obrigatório sem valor inicial: o navegador mostra a 1ª opção, então o estado precisa refletir isso
    if ((x == null || x === '') && c.tipo === 'select' && c.obrigatorio && c.opcoes?.length) return [c.nome, c.opcoes[0].value]
    return [c.nome, Array.isArray(x) ? x.join('\n') : x == null ? '' : String(x).slice(0, c.tipo === 'time' ? 5 : undefined)]
  })))
  const [enviando, setEnviando] = useState(false)
  const [confirmar, setConfirmar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const cancelar = useContext(FecharModal)
  async function enviar(e: FormEvent) {
    e.preventDefault(); setErro(null)
    const out: Vals = {}
    for (const c of campos) {
      const s = v[c.nome].trim()
      if (c.tipo === 'number' && s !== '' && !Number.isFinite(lerNumero(s))) {
        setErro(`"${c.rotulo}" precisa ser um número, por exemplo 32.750,00`); return
      }
      out[c.nome] = c.tipo === 'lista' ? s.split('\n').map(x => x.trim()).filter(Boolean)
        : s === '' ? null : c.tipo === 'number' ? lerNumero(s) : s
    }
    setEnviando(true)
    try { await onSalvar(out) } finally { setEnviando(false) }
  }
  return (
    <form className="form" onSubmit={enviar}>
      <div className="form-grade">
        {campos.map(c => {
          const id = `f-${c.nome}`
          const comum = { id, name: c.nome, value: v[c.nome], required: c.obrigatorio,
            onChange: (e: { target: { value: string } }) => setV(o => ({ ...o, [c.nome]: e.target.value })) }
          return (
            <label key={c.nome} htmlFor={id} className={c.largo || c.tipo === 'textarea' || c.tipo === 'lista' ? 'largo' : ''}>
              <span>{c.rotulo}{c.obrigatorio && ' *'}</span>
              {c.tipo === 'textarea' || c.tipo === 'lista' ? <textarea rows={c.tipo === 'lista' ? 4 : 3} {...comum} />
                : c.tipo === 'select' ? (
                  <select {...comum}>
                    {!c.obrigatorio && <option value="">—</option>}
                    {c.opcoes?.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>)
                : <input type={c.tipo === 'number' ? 'text' : c.tipo ?? 'text'} inputMode={c.tipo === 'number' ? 'decimal' : undefined} {...comum} />}
              {c.dica && <small>{c.dica}</small>}
            </label>
          )
        })}
      </div>
      {erro && <p className="aviso crit" role="alert">{erro}</p>}
      <div className="form-acoes">
        {onExcluir && (confirmar
          ? <span className="confirma">Excluir mesmo? <button type="button" className="btn perigo" onClick={() => onExcluir()}>Sim, excluir</button>
              <button type="button" className="btn leve" onClick={() => setConfirmar(false)}>Não</button></span>
          : <button type="button" className="btn leve perigo-texto" onClick={() => setConfirmar(true)}>Excluir</button>)}
        <span className="acoes">
          {cancelar && <button type="button" className="btn leve" onClick={cancelar}>Cancelar</button>}
          <button className="btn" disabled={enviando}>{enviando ? 'Salvando…' : rotuloSalvar}</button>
        </span>
      </div>
    </form>
  )
}

export const Selo = ({ tom = 'info', children }: { tom?: string; children: ReactNode }) =>
  <span className={`selo ${tom}`}>{children}</span>

export const Ponto = ({ cor }: { cor: string }) => <span className="ponto" style={{ background: cor }} />

export function Barra({ valor, cor }: { valor: number; cor?: string }) {
  return <div className="barra" role="progressbar" aria-valuenow={Math.round(valor * 100)} aria-valuemin={0} aria-valuemax={100}>
    <span style={{ width: `${Math.round(valor * 100)}%`, background: cor }} /></div>
}

export function Vazio({ children }: { children: ReactNode }) { return <p className="vazio">{children}</p> }
