import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { supabase } from './supabase'
import type { Banco, Tabela } from './types'
import { TIPOS_PADRAO } from './util'

const TABELAS: Tabela[] = ['tipos_entrega', 'clientes', 'contatos', 'projetos', 'etapas', 'entregas',
  'parcelas', 'eventos', 'registros_horas', 'anexos', 'notas']

const vazio = Object.fromEntries(TABELAS.map(t => [t, []])) as unknown as Banco

type Valores = Record<string, unknown>
interface Ctx {
  db: Banco; carregando: boolean; erro: string | null
  recarregar: () => Promise<void>
  salvar: <T = Valores>(t: Tabela, valores: Valores, id?: string) => Promise<T | null>
  salvarVarios: (t: Tabela, linhas: Valores[]) => Promise<void>
  remover: (t: Tabela, id: string) => Promise<void>
}
const DataCtx = createContext<Ctx | null>(null)

export function DataProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<Banco>(vazio)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)

  const recarregar = useCallback(async () => {
    const res = await Promise.all(TABELAS.map(t => supabase.from(t).select('*').order('created_at')))
    const falha = res.find(r => r.error)
    if (falha?.error) { setErro(falha.error.message); setCarregando(false); return }
    const novo = Object.fromEntries(TABELAS.map((t, i) => [t, res[i].data ?? []])) as unknown as Banco
    if (novo.tipos_entrega.length === 0) {
      // Primeiro acesso: cria o catálogo do portfólio
      const { data } = await supabase.from('tipos_entrega')
        .insert(TIPOS_PADRAO.map((t, i) => ({ ...t, ordem: i }))).select('*')
      novo.tipos_entrega = data ?? []
    }
    novo.tipos_entrega.sort((a, b) => a.ordem - b.ordem)
    novo.etapas.sort((a, b) => a.ordem - b.ordem)
    setDb(novo); setErro(null); setCarregando(false)
  }, [])

  useEffect(() => { recarregar() }, [recarregar])

  const salvar = useCallback(async <T,>(t: Tabela, valores: Valores, id?: string) => {
    const q = id ? supabase.from(t).update(valores).eq('id', id) : supabase.from(t).insert(valores)
    const { data, error } = await q.select('*').single()
    if (error) { alertar(error.message); return null }
    await recarregar()
    return data as T
  }, [recarregar])

  const salvarVarios = useCallback(async (t: Tabela, linhas: Valores[]) => {
    if (!linhas.length) return
    const { error } = await supabase.from(t).insert(linhas)
    if (error) alertar(error.message)
    await recarregar()
  }, [recarregar])

  const remover = useCallback(async (t: Tabela, id: string) => {
    const { error } = await supabase.from(t).delete().eq('id', id)
    if (error) alertar(error.message)
    await recarregar()
  }, [recarregar])

  return <DataCtx.Provider value={{ db, carregando, erro, recarregar, salvar, salvarVarios, remover }}>{children}</DataCtx.Provider>
}

function alertar(msg: string) { window.alert(`Não foi possível salvar: ${msg}`) }

export function useData() {
  const c = useContext(DataCtx)
  if (!c) throw new Error('useData fora do DataProvider')
  return c
}
