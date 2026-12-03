import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useData } from '../lib/data'
import { PRIORIDADE, STATUS_ENTREGA, STATUS_ETAPA, STATUS_PROJETO, TIPO_ANEXO, TIPO_EVENTO, dataCurta, dataLonga, hoje, horasFmt, progressoProjeto, reais, resumoProjeto, situacaoParcela } from '../lib/util'
import { Barra, Modal, Ponto, Selo, Vazio, Voltar } from '../components/ui'
import { FormAnexo, FormEntrega, FormEtapa, FormEvento, FormHoras, FormParcela, FormProjeto } from '../components/forms'
import type { Anexo, Entrega, Etapa, Evento, Parcela, RegistroHoras } from '../lib/types'

type Aba = 'etapas' | 'financeiro' | 'horas' | 'agenda' | 'arquivos' | 'notas'
type M = { k: 'projeto' } | { k: 'etapa'; x?: Etapa } | { k: 'entrega'; x?: Entrega; etapaId?: string } | { k: 'parcela'; x?: Parcela }
  | { k: 'horas'; x?: RegistroHoras } | { k: 'evento'; x?: Evento } | { k: 'anexo'; x?: Anexo }

export default function ProjetoPage() {
  const { id } = useParams(); const nav = useNavigate()
  const { db, salvar, remover } = useData()
  const [aba, setAba] = useState<Aba>('etapas')
  const [m, setM] = useState<M | null>(null)
  const [nota, setNota] = useState('')
  const p = db.projetos.find(x => x.id === id)
  if (!p) return <div className="pagina"><p>Projeto não encontrado.</p></div>
  const cli = db.clientes.find(c => c.id === p.cliente_id)
  const tipo = db.tipos_entrega.find(t => t.id === p.tipo_entrega_id)
  const etapas = db.etapas.filter(e => e.projeto_id === p.id)
  const entregas = db.entregas.filter(e => e.projeto_id === p.id)
  const parcelas = db.parcelas.filter(x => x.projeto_id === p.id).sort((a, b) => (a.recebimento_previsto ?? '').localeCompare(b.recebimento_previsto ?? ''))
  const horas = db.registros_horas.filter(r => r.projeto_id === p.id).sort((a, b) => b.data.localeCompare(a.data))
  const eventos = db.eventos.filter(e => e.projeto_id === p.id).sort((a, b) => a.data.localeCompare(b.data))
  const anexos = db.anexos.filter(a => a.projeto_id === p.id)
  const notas = db.notas.filter(n => n.projeto_id === p.id).sort((a, b) => b.created_at.localeCompare(a.created_at))
  const r = resumoProjeto(db, p); const prog = progressoProjeto(db, p.id); const h = hoje()
  const fechar = () => setM(null)
  const tipoNome = (tid: string | null) => db.tipos_entrega.find(t => t.id === tid)

  async function addNota(e: FormEvent) {
    e.preventDefault(); if (!nota.trim()) return
    if (await salvar('notas', { projeto_id: p!.id, texto: nota.trim() })) setNota('')
  }
  const mudarEntrega = (en: Entrega, status: string) =>
    salvar('entregas', { status, ...(status === 'entregue' && !en.entregue_em ? { entregue_em: h } : {}) }, en.id)

  const abas: [Aba, string, number][] = [['etapas', 'Etapas e entregas', entregas.length], ['financeiro', 'Financeiro', parcelas.length],
    ['horas', 'Horas', horas.length], ['agenda', 'Agenda', eventos.length], ['arquivos', 'Arquivos', anexos.length], ['notas', 'Notas', notas.length]]

  return (
    <div className="pagina">
      <Voltar para={`/clientes/${p.cliente_id}`} rotulo={cli?.nome ?? 'Cliente'} />
      <div className="topo">
        <div>
          <span className="sobre"><Link to={`/clientes/${cli?.id}`}>{cli?.nome}</Link>{tipo && <> · <Ponto cor={tipo.cor} />{tipo.nome}</>}</span>
          <h1>{p.titulo}</h1>
        </div>
        <div className="acoes"><Selo tom={p.status === 'andamento' ? 'info' : p.status === 'concluido' ? 'ok' : 'neutro'}>{STATUS_PROJETO[p.status]}</Selo>
          <button className="btn leve" onClick={() => setM({ k: 'projeto' })}>Editar</button></div>
      </div>
      <div className="fatos">
        <span><small>Período</small>{dataCurta(p.inicio)} → {dataCurta(p.fim_previsto)}{p.fim_real ? ` (fim ${dataCurta(p.fim_real)})` : ''}</span>
        <span><small>Prioridade</small>{PRIORIDADE[p.prioridade]}</span>
        <span><small>Valor</small>{reais(p.valor_total ?? r.previsto)}</span>
        <span><small>Recebido</small>{reais(r.recebido)}</span>
        <span><small>Horas</small>{horasFmt(r.horas)}</span>
        <span><small>Valor por hora</small>{r.valorHora ? reais(r.valorHora) : '—'}</span>
        <span className="larg"><small>Andamento {Math.round(prog * 100)}%</small><Barra valor={prog} cor={tipo?.cor} /></span>
      </div>
      {p.descricao && <p className="nota-bloco">{p.descricao}</p>}
      {p.tags.length > 0 && <div className="tags">{p.tags.map(t => <span key={t} className="tag">{t}</span>)}</div>}

      <div className="abas" role="tablist">
        {abas.map(([k, rot, n]) => <button key={k} role="tab" aria-selected={aba === k} className={aba === k ? 'on' : ''} onClick={() => setAba(k)}>{rot}{n ? <small>{n}</small> : null}</button>)}
      </div>

      {aba === 'etapas' && <section className="sec">
        <div className="topo-sec"><span className="muted">Toda entrega pertence a uma etapa.</span><button className="btn leve" onClick={() => setM({ k: 'etapa' })}>+ Etapa</button></div>
        {etapas.length === 0 && <Vazio>Nenhuma etapa. Crie a primeira para poder adicionar entregas.</Vazio>}
        {etapas.map(et => {
          const ents = entregas.filter(e => e.etapa_id === et.id)
          return <div key={et.id} className="etapa">
            <div className="etapa-cab">
              <button className="link forte" onClick={() => setM({ k: 'etapa', x: et })}>{et.ordem + 1}. {et.nome}</button>
              <span className="muted">{et.prazo ? `prazo ${dataCurta(et.prazo)}` : 'sem prazo'}</span>
              <select aria-label={`Status da etapa ${et.nome}`} value={et.status} onChange={e => salvar('etapas', { status: e.target.value }, et.id)}>
                {Object.entries(STATUS_ETAPA).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            </div>
            <ul className="entregas">
              {ents.map(en => {
                const t = tipoNome(en.tipo_entrega_id); const late = en.prazo && en.prazo < h && !['entregue', 'aprovada'].includes(en.status)
                return <li key={en.id}>
                  <Ponto cor={t?.cor ?? 'var(--muted)'} />
                  <span className="txt"><button className="link" onClick={() => setM({ k: 'entrega', x: en })}>{en.titulo}</button>
                    <small>{t?.nome ?? ''}{en.prazo ? ` · prazo ${dataCurta(en.prazo)}` : ''}{en.entregue_em ? ` · entregue ${dataCurta(en.entregue_em)}` : ''}
                      {en.link && <> · <a href={en.link} target="_blank" rel="noreferrer">abrir</a></>}</small></span>
                  {late && <Selo tom="crit">atrasada</Selo>}
                  <select aria-label={`Status de ${en.titulo}`} value={en.status} onChange={e => mudarEntrega(en, e.target.value)}>
                    {Object.entries(STATUS_ENTREGA).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                </li>
              })}
              <li><button className="link" onClick={() => setM({ k: 'entrega', etapaId: et.id })}>+ entrega nesta etapa</button></li>
            </ul>
          </div>
        })}
      </section>}

      {aba === 'financeiro' && <section className="sec">
        <div className="topo-sec"><span className="muted">Previsto {reais(r.previsto)} · recebido {reais(r.recebido)}</span><button className="btn leve" onClick={() => setM({ k: 'parcela' })}>+ Parcela</button></div>
        {parcelas.length === 0 ? <Vazio>Nenhuma parcela cadastrada.</Vazio> : <TabelaParcelas parcelas={parcelas} onAbrir={x => setM({ k: 'parcela', x })} />}
      </section>}

      {aba === 'horas' && <section className="sec">
        <div className="topo-sec"><span className="muted">{horasFmt(r.horas)} no total{r.valorHora ? ` · ${reais(r.valorHora)} por hora` : ''}</span><button className="btn leve" onClick={() => setM({ k: 'horas' })}>+ Horas</button></div>
        {etapas.length > 0 && r.horas > 0 && <ul className="lista-simples">
          {etapas.map(et => { const s = horas.filter(x => x.etapa_id === et.id).reduce((a, x) => a + Number(x.horas), 0); return s ? <li key={et.id}><span>{et.nome}</span><small>{horasFmt(s)}</small></li> : null })}
        </ul>}
        {horas.length === 0 ? <Vazio>Nenhuma hora lançada.</Vazio> :
          <ul className="lista-prazos">{horas.map(x => <li key={x.id}><span className="data">{dataCurta(x.data)}</span>
            <span className="txt"><button className="link" onClick={() => setM({ k: 'horas', x })}>{x.descricao || 'Sem descrição'}</button>
              <small>{etapas.find(e => e.id === x.etapa_id)?.nome ?? ''}</small></span><b>{horasFmt(Number(x.horas))}</b></li>)}</ul>}
      </section>}

      {aba === 'agenda' && <section className="sec">
        <div className="topo-sec"><span className="muted">Reuniões e lembretes deste projeto. Os prazos já aparecem na Agenda geral.</span><button className="btn leve" onClick={() => setM({ k: 'evento' })}>+ Evento</button></div>
        {eventos.length === 0 ? <Vazio>Nenhum evento.</Vazio> :
          <ul className="lista-prazos">{eventos.map(ev => <li key={ev.id}><span className="data">{dataCurta(ev.data)}{ev.hora ? ` ${ev.hora.slice(0, 5)}` : ''}</span>
            <span className="txt"><button className="link" onClick={() => setM({ k: 'evento', x: ev })}>{ev.titulo}</button><small>{TIPO_EVENTO[ev.tipo]}</small></span></li>)}</ul>}
      </section>}

      {aba === 'arquivos' && <section className="sec">
        <div className="topo-sec"><span className="muted">Links para contratos, briefings e arquivos finais.</span><button className="btn leve" onClick={() => setM({ k: 'anexo' })}>+ Link</button></div>
        {anexos.length === 0 ? <Vazio>Nenhum arquivo.</Vazio> :
          <ul className="lista-simples">{anexos.map(a => <li key={a.id}><a href={a.url} target="_blank" rel="noreferrer">{a.nome}</a>
            <small>{TIPO_ANEXO[a.tipo]}</small><button className="link" onClick={() => setM({ k: 'anexo', x: a })}>editar</button></li>)}</ul>}
      </section>}

      {aba === 'notas' && <section className="sec">
        <form className="nova-nota" onSubmit={addNota}>
          <label htmlFor="nota" className="sr">Nova nota</label>
          <textarea id="nota" rows={3} placeholder="Diário de bordo: decisões, conversas, ideias…" value={nota} onChange={e => setNota(e.target.value)} />
          <button className="btn">Adicionar nota</button>
        </form>
        {notas.map(n => <div key={n.id} className="nota"><small>{dataLonga(n.created_at.slice(0, 10))}</small><p>{n.texto}</p>
          <button className="link perigo-texto" onClick={() => remover('notas', n.id)}>apagar</button></div>)}
      </section>}

      {m?.k === 'projeto' && <Modal titulo="Editar projeto" onClose={fechar}><FormProjeto projeto={p} onFim={() => { fechar(); if (!db.projetos.some(x => x.id === p.id)) nav(`/clientes/${p.cliente_id}`) }} /></Modal>}
      {m?.k === 'etapa' && <Modal titulo={m.x ? 'Editar etapa' : 'Nova etapa'} onClose={fechar}><FormEtapa etapa={m.x} projetoId={p.id} onFim={fechar} /></Modal>}
      {m?.k === 'entrega' && <Modal titulo={m.x ? 'Editar entrega' : 'Nova entrega'} onClose={fechar}><FormEntrega entrega={m.x} etapaId={m.etapaId} projetoId={p.id} onFim={fechar} /></Modal>}
      {m?.k === 'parcela' && <Modal titulo={m.x ? 'Editar parcela' : 'Nova parcela'} onClose={fechar}><FormParcela parcela={m.x} projetoId={p.id} onFim={fechar} /></Modal>}
      {m?.k === 'horas' && <Modal titulo={m.x ? 'Editar horas' : 'Lançar horas'} onClose={fechar}><FormHoras registro={m.x} projetoId={p.id} onFim={fechar} /></Modal>}
      {m?.k === 'evento' && <Modal titulo={m.x ? 'Editar evento' : 'Novo evento'} onClose={fechar}><FormEvento evento={m.x} projetoId={p.id} onFim={fechar} /></Modal>}
      {m?.k === 'anexo' && <Modal titulo={m.x ? 'Editar link' : 'Novo link'} onClose={fechar}><FormAnexo anexo={m.x} projetoId={p.id} onFim={fechar} /></Modal>}
    </div>
  )
}

export function TabelaParcelas({ parcelas, onAbrir, mostrarProjeto }: { parcelas: Parcela[]; onAbrir: (p: Parcela) => void; mostrarProjeto?: boolean }) {
  const { db } = useData()
  return <div className="tabela-rolagem"><table className="tabela">
    <thead><tr><th>Parcela</th>{mostrarProjeto && <th>Projeto</th>}<th className="num">Valor</th><th>Emitir NF até</th><th>NF</th><th>Recebimento</th><th>Situação</th></tr></thead>
    <tbody>{parcelas.map(x => {
      const s = situacaoParcela(x); const pr = db.projetos.find(p => p.id === x.projeto_id)
      return <tr key={x.id}>
        <td><button className="link" onClick={() => onAbrir(x)}>{x.descricao}</button></td>
        {mostrarProjeto && <td>{pr ? <Link to={`/projetos/${pr.id}`}>{pr.titulo}</Link> : '—'}</td>}
        <td className="num">{reais(x.valor)}</td>
        <td>{dataCurta(x.emitir_nf_ate)}</td>
        <td>{x.nf_emitida_em ? <>{x.nf_link ? <a href={x.nf_link} target="_blank" rel="noreferrer">nº {x.nf_numero ?? '—'}</a> : `nº ${x.nf_numero ?? '—'}`} · {dataCurta(x.nf_emitida_em)}</> : '—'}</td>
        <td>{x.recebido_em ? `recebido ${dataCurta(x.recebido_em)}` : `previsto ${dataCurta(x.recebimento_previsto)}`}</td>
        <td><Selo tom={s.tom}>{s.rotulo}</Selo></td>
      </tr>
    })}</tbody></table></div>
}
