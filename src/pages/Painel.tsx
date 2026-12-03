import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useData } from '../lib/data'
import { ATIVOS, dataCurta, hoje, horasFmt, montarAgenda, progressoProjeto, reais, situacaoParcela, somaDias, isoLocal } from '../lib/util'
import { Barra, Modal, Ponto, Selo, Vazio } from '../components/ui'
import { FormHoras, FormProjeto } from '../components/forms'

const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']

export default function Painel() {
  const { db } = useData()
  const [modal, setModal] = useState<'projeto' | 'horas' | null>(null)
  const h = hoje()
  const agenda = montarAgenda(db)
  const pendentes = agenda.filter(i => !i.feito && i.tipo !== 'evento')
  const atrasados = pendentes.filter(i => i.data < h)
  const proximos = agenda.filter(i => !i.feito && i.data >= h && i.data <= somaDias(h, 14))
  const emAndamento = db.projetos.filter(p => ATIVOS.includes(p.status))
  const mes = h.slice(0, 7)
  const doMes = db.parcelas.filter(p => (p.recebimento_previsto ?? p.recebido_em ?? '').startsWith(mes) || (p.recebido_em ?? '').startsWith(mes))
  const recebidoMes = doMes.filter(p => p.recebido_em?.startsWith(mes)).reduce((s, p) => s + Number(p.valor_recebido ?? p.valor), 0)
  const previstoMes = doMes.reduce((s, p) => s + Number(p.valor), 0)
  const nfs = db.parcelas.filter(p => situacaoParcela(p).chave === 'nf')
  const horasMes = db.registros_horas.filter(r => r.data.startsWith(mes)).reduce((s, r) => s + Number(r.horas), 0)

  const d = new Date(); const seg = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7))
  const semana = Array.from({ length: 7 }, (_, i) => isoLocal(new Date(seg.getFullYear(), seg.getMonth(), seg.getDate() + i)))
  const nomeCli = (id: string) => db.clientes.find(c => c.id === id)?.nome
  const tipo = (id: string | null) => db.tipos_entrega.find(t => t.id === id)

  if (db.clientes.length === 0) return (
    <div className="pagina">
      <h1>Bem-vinda ao Ateliê</h1>
      <p>Comece cadastrando um cliente. Para projetos seus, como o portfólio, crie um cliente do tipo "Interno".</p>
      <Link className="btn" to="/clientes">Cadastrar o primeiro cliente</Link>
    </div>)

  return (
    <div className="pagina">
      <div className="topo">
        <div><h1>Painel</h1><span className="muted">{new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
        <div className="acoes"><button className="btn leve" onClick={() => setModal('horas')}>+ Horas</button><button className="btn" onClick={() => setModal('projeto')}>+ Novo projeto</button></div>
      </div>

      <div className="kpis">
        <div className="kpi"><b>{emAndamento.length}</b><span>projetos em andamento</span></div>
        <div className="kpi"><b>{proximos.length}</b><span>prazos nos próximos 14 dias</span></div>
        <div className={`kpi ${atrasados.length ? 'alerta' : ''}`}><b>{atrasados.length}</b><span>prazos atrasados</span></div>
        <div className="kpi"><b>{reais(previstoMes - recebidoMes)}</b><span>a receber este mês</span></div>
        <div className={`kpi ${nfs.length ? 'atencao' : ''}`}><b>{nfs.length}</b><span>NFs a emitir</span></div>
        <div className="kpi"><b>{horasFmt(horasMes)}</b><span>trabalhadas este mês</span></div>
      </div>

      <div className="colunas">
        <section className="painel">
          <h2>Prazos</h2>
          {atrasados.length + proximos.length === 0 ? <Vazio>Nenhum prazo nos próximos 14 dias.</Vazio> :
            <ul className="lista-prazos">
              {[...atrasados, ...proximos.filter(i => i.data >= h)].slice(0, 12).map((i, k) => (
                <li key={k}>
                  <span className={`data ${i.data < h ? 'atrasada' : ''}`}>{dataCurta(i.data)}</span>
                  <span className="txt">{i.projetoId ? <Link to={`/projetos/${i.projetoId}`}>{i.titulo}</Link> : i.titulo}<small>{i.sub}</small></span>
                  <Selo tom={i.data < h ? 'crit' : i.tipo === 'nf' ? 'warn' : i.tipo === 'recebimento' ? 'ok' : 'info'}>
                    {i.data < h ? 'atrasado' : { etapa: 'etapa', entrega: 'entrega', nf: 'NF', recebimento: 'receber', evento: 'evento' }[i.tipo]}</Selo>
                </li>))}
            </ul>}
        </section>

        <section className="painel">
          <h2>Esta semana</h2>
          <div className="semana">
            {semana.map((dia, k) => (
              <div key={dia} className={`dia ${dia === h ? 'hoje' : ''}`}>
                <b>{DIAS[k]} {Number(dia.slice(8))}</b>
                {agenda.filter(i => i.data === dia).map((i, j) => <span key={j} className={`ev ${i.feito ? 'feito' : ''}`} style={{ background: i.cor }} title={`${i.titulo} — ${i.sub}`}>{i.hora ? i.hora.slice(0, 5) + ' ' : ''}{i.titulo}</span>)}
              </div>))}
          </div>
          <h2>Financeiro do mês</h2>
          <div className="dinheiro">
            <div><span>Recebido</span><b>{reais(recebidoMes)}</b></div>
            <Barra valor={previstoMes ? recebidoMes / previstoMes : 0} cor="var(--ok)" />
            <div className="muted"><span>Previsto no mês</span><span>{reais(previstoMes)}</span></div>
            {nfs.length > 0 && <div><span>NFs a emitir</span><Selo tom="warn">{nfs.length} · {reais(nfs.reduce((s, p) => s + Number(p.valor), 0))}</Selo></div>}
          </div>
        </section>
      </div>

      <section className="painel">
        <h2>Projetos em andamento</h2>
        {emAndamento.length === 0 ? <Vazio>Nenhum projeto aprovado ou em andamento.</Vazio> :
          <ul className="lista-projetos">
            {emAndamento.map(p => {
              const t = tipo(p.tipo_entrega_id); const prog = progressoProjeto(db, p.id)
              return <li key={p.id}>
                <Link to={`/projetos/${p.id}`}><Ponto cor={t?.cor ?? 'var(--muted)'} />{p.titulo}</Link>
                <small>{nomeCli(p.cliente_id)} · até {dataCurta(p.fim_previsto)}</small>
                <Barra valor={prog} cor={t?.cor} /><span className="pct">{Math.round(prog * 100)}%</span>
              </li>
            })}
          </ul>}
      </section>

      {modal === 'projeto' && <Modal titulo="Novo projeto" onClose={() => setModal(null)}><FormProjeto onFim={() => setModal(null)} /></Modal>}
      {modal === 'horas' && <Modal titulo="Lançar horas" onClose={() => setModal(null)}><FormHoras onFim={() => setModal(null)} /></Modal>}
    </div>
  )
}
