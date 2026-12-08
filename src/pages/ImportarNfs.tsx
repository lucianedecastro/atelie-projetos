import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useData } from '../lib/data'
import { classificar, gravarPlano, lerArquivo, montarPlano, textoDoPdf, type ClientePlano, type NotaLida } from '../lib/importacao'
import { reais } from '../lib/util'
import { Selo, Voltar } from '../components/ui'

export default function ImportarNfs() {
  const { db, recarregar } = useData()
  const [lendo, setLendo] = useState<string | null>(null)
  const [lidas, setLidas] = useState<NotaLida[]>([])
  const [semNotas, setSemNotas] = useState<string[]>([])
  const [plano, setPlano] = useState<ClientePlano[]>([])
  const [recebidas, setRecebidas] = useState(true)
  const [gravando, setGravando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [feito, setFeito] = useState<{ notas: number; projetos: number; clientes: number } | null>(null)

  async function escolher(arquivos: FileList | null) {
    if (!arquivos?.length) return
    setErro(null); setFeito(null)
    const todas: NotaLida[] = [...lidas]; const vazios: string[] = []
    for (const f of Array.from(arquivos)) {
      setLendo(f.name)
      try {
        const ns = lerArquivo(await textoDoPdf(f), f.name)
        if (ns.length) todas.push(...ns); else vazios.push(f.name)
      } catch { vazios.push(f.name) }
    }
    setLendo(null)
    const cl = classificar(todas, db)
    setLidas(cl); setSemNotas(s => [...s, ...vazios]); setPlano(montarPlano(cl, db))
  }

  function mudarProjeto(ci: number, pi: number, mud: Partial<ClientePlano['projetos'][number]>) {
    setPlano(pl => pl.map((c, i) => i !== ci ? c : { ...c, projetos: c.projetos.map((p, j) => j !== pi ? p : { ...p, ...mud }) }))
  }

  async function importar() {
    setGravando(true); setErro(null)
    try {
      const r = await gravarPlano(plano, recebidas)
      await recarregar()
      setFeito(r); setLidas([]); setPlano([]); setSemNotas([])
    } catch (e) { setErro(`Não foi possível importar: ${(e as Error).message}. Nada foi gravado.`) }
    setGravando(false)
  }

  const conta = (s: NotaLida['situacao']) => lidas.filter(l => l.situacao === s).length
  const escolhidas = plano.flatMap(c => c.projetos.filter(p => p.incluir).flatMap(p => p.notas))
  const total = escolhidas.reduce((s, n) => s + n.valor, 0)
  const prestadores = [...new Set(lidas.map(l => l.nota.prestador.nome).filter(Boolean))]

  return (
    <div className="pagina">
      <Voltar para="/financeiro" />
      <div className="topo"><h1>Importar notas fiscais</h1></div>

      {feito && <div className="aviso ok">
        Pronto! Entraram {feito.notas} notas em {feito.projetos} projetos{feito.clientes ? `, com ${feito.clientes} clientes novos` : ''}.{' '}
        <Link to="/financeiro">Ver o Financeiro</Link></div>}

      <section className="painel">
        <p>Escolha os PDFs das suas notas fiscais de serviço. O Ateliê lê dois modelos: o da <b>Prefeitura de São Paulo</b> (Talão Fiscal Eletrônico ou notas soltas) e o <b>modelo nacional</b> (DANFSe), usado por Florianópolis e muitas outras cidades. Pode escolher vários arquivos de uma vez, e misturar os dois modelos.</p>
        <p className="muted">A leitura acontece aqui no seu navegador: os arquivos não são enviados para lugar nenhum. Nada é gravado antes de você conferir e confirmar.</p>
        <label className="btn" style={{ width: 'fit-content' }}>{lidas.length ? '+ Mais arquivos' : 'Escolher PDFs'}
          <input type="file" accept="application/pdf,.pdf" multiple hidden disabled={!!lendo || gravando}
            onChange={e => { escolher(e.target.files); e.target.value = '' }} /></label>
        {lendo && <p className="muted">Lendo {lendo}…</p>}
        {semNotas.length > 0 && <p className="aviso">Não encontrei notas em: {semNotas.join(', ')}. Hoje o Ateliê lê o modelo da Prefeitura de São Paulo e o modelo nacional (DANFSe).</p>}
      </section>

      {lidas.length > 0 && <>
        <div className="kpis">
          <div className="kpi"><b>{lidas.length}</b><span>notas lidas</span></div>
          <div className="kpi"><b>{escolhidas.length}</b><span>vão entrar ({reais(total)})</span></div>
          <div className="kpi"><b>{conta('cancelada')}</b><span>canceladas, ficam de fora</span></div>
          <div className="kpi"><b>{conta('ja_existe') + conta('repetida')}</b><span>já estavam no Ateliê ou repetidas</span></div>
        </div>
        {prestadores.length > 0 && <p className="muted">Notas emitidas por: {prestadores.join(' · ')}</p>}
        {conta('teste') > 0 && <p className="muted">{conta('teste')} nota(s) abaixo de R$ 1,00 ficaram de fora (parecem notas de teste).</p>}

        {plano.length === 0 ? <p className="vazio">Nenhuma nota nova para importar.</p> : <>
          <p>Cada trabalho vira um projeto concluído, com uma parcela por nota. Notas do mesmo cliente com a mesma descrição ficam juntas no mesmo projeto. Confira o tipo de trabalho e desmarque o que não quiser trazer.</p>
          <label className="check"><input type="checkbox" checked={recebidas} onChange={e => setRecebidas(e.target.checked)} />
            {' '}Considerar que cada nota foi paga na data em que foi emitida (o PDF não traz a data do pagamento)</label>
          {plano.map((c, ci) => <section key={c.documento} className="painel">
            <h2>{c.nome} <Selo tom={c.existenteId ? 'info' : 'ok'}>{c.existenteId ? 'já cadastrado' : 'cliente novo'}</Selo></h2>
            <p className="muted">{c.documento}{c.cidade ? ` · ${c.cidade}` : ''}</p>
            <div className="tabela-rolagem"><table className="tabela">
              <thead><tr><th></th><th>Projeto</th><th>NFs</th><th className="num">Valor</th><th>Tipo de trabalho</th></tr></thead>
              <tbody>{c.projetos.map((p, pi) => <tr key={p.chave}>
                <td><input type="checkbox" aria-label="Importar este projeto" checked={p.incluir} onChange={e => mudarProjeto(ci, pi, { incluir: e.target.checked })} /></td>
                <td style={{ whiteSpace: 'normal', minWidth: 220 }}>{p.titulo}</td>
                <td style={{ whiteSpace: 'normal' }}>{p.notas.map(n => `${n.numero} (${n.emissao.split('-').reverse().join('/')})`).join(', ')}</td>
                <td className="num">{reais(p.notas.reduce((s, n) => s + n.valor, 0))}</td>
                <td><select aria-label="Tipo de trabalho" value={p.tipoId ?? ''} onChange={e => mudarProjeto(ci, pi, { tipoId: e.target.value || null })}>
                  <option value="">—</option>{db.tipos_entrega.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}</select></td>
              </tr>)}</tbody></table></div>
          </section>)}
          {erro && <p className="aviso crit" role="alert">{erro}</p>}
          <div className="form-acoes"><span />
            <span className="acoes">
              <button className="btn leve" onClick={() => { setLidas([]); setPlano([]); setSemNotas([]) }}>Começar de novo</button>
              <button className="btn" disabled={gravando || !escolhidas.length} onClick={importar}>
                {gravando ? 'Importando…' : `Importar ${escolhidas.length} notas`}</button></span></div>
        </>}
      </>}
    </div>
  )
}
