import { BotaoCsv } from '../../components/BotaoCsv'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useEstadoDaLista } from '../../components/NavegacaoPortal'
import { useFocoLista } from '../../lib/navegacaoLista'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { GripVertical, Plus } from 'lucide-react'
import { Aviso, Button, Campo, Carregando, Vazio, cx, inputClass } from '../../components/ui'
import { mensagemErro } from '../../lib/errors'
import { formatarDia } from '../../lib/format'
import {
  atrasado,
  calcularKpis,
  fechado,
  followUps,
  formatarReais,
  ordemDoFunil,
  porEtapa,
  validarLead,
  type Contato,
  type Etapa,
  type FunilCrm,
  type Lead,
  type LeadForm,
} from '../../lib/crm'
import { atualizarLead, criarLead } from '../../lib/crmApi'
import { Barra, EtapaSelo, Numero, useCrm, useResponsaveis, type UsoCrm } from './partes'

type Aba = 'funil' | 'followups' | 'painel'
const ROTULO_ABA: Record<Aba, string> = { funil: 'Funil', followups: 'Retornos', painel: 'Painel' }
const DIA = 86_400_000

export function CrmPage() {
  const dados = useCrm()
  const [params, setParams] = useSearchParams()
  const aba = (Object.keys(ROTULO_ABA).includes(params.get('aba') ?? '') ? params.get('aba') : 'funil') as Aba
  const [novo, setNovo] = useState(false)
  const [ok, setOk] = useState('')
  const agora = useMemo(() => Date.now(), [dados.leads])
  const fu = followUps(dados.leads, agora)

  if (dados.gestor) return <Navigate to="/crm/gestao" replace />
  if (!dados.carregando && !dados.participa) return <Navigate to="/" replace />

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-ink/40">CRM e Gestão Comercial · {dados.pessoa?.unidade || 'Unidade'}</p>
          <h1 className="text-2xl font-black text-ink">Funil de locação</h1>
          <p className="mt-0.5 max-w-2xl text-sm text-ink/65">Leads de boxes da unidade, do primeiro contato ao contrato fechado. Telefone e e-mail dos clientes ficam só com a unidade.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap rounded-xl border border-line bg-white p-1" role="tablist" aria-label="Seções do CRM">
            {(Object.keys(ROTULO_ABA) as Aba[]).map((item) => (
              <button key={item} type="button" role="tab" aria-selected={aba === item} onClick={() => { setParams({ aba: item }); setOk('') }}
                className={cx('rounded-lg px-3 py-1.5 text-sm font-semibold', aba === item ? 'bg-ink text-white' : 'text-ink/60 hover:text-ink')}>
                {ROTULO_ABA[item]}{item === 'followups' && fu.atrasados.length ? <span className="ml-1.5 rounded-full bg-red-600 px-1.5 text-[11px] text-white">{fu.atrasados.length}</span> : null}
              </button>
            ))}
          </div>
          <Button type="button" onClick={() => { setNovo(true); setOk('') }} disabled={dados.simulando}><Plus className="h-4 w-4" aria-hidden="true" /> Novo lead</Button>
        </div>
      </header>

      {dados.simulando ? <Aviso>Na simulação, o admin vê só os campos sem dados pessoais e não grava nada.</Aviso> : null}
      {ok ? <Aviso tom="ok"><p role="status">{ok}</p></Aviso> : null}
      {dados.erro ? <Aviso tom="erro"><p role="alert">{dados.erro}</p><Button type="button" variant="secondary" className="mt-2" onClick={dados.recarregar}>Tentar novamente</Button></Aviso> : null}
      {dados.carregando ? <Carregando texto="Carregando o funil…" /> : null}
      {novo ? <NovoLead dados={dados} onFechar={() => setNovo(false)} onFeito={(m) => { setNovo(false); setOk(m); dados.recarregar() }} /> : null}

      {!dados.carregando && !dados.erro && aba === 'funil' ? <Kanban dados={dados} agora={agora} onFeito={(m) => { setOk(m); dados.recarregar() }} /> : null}
      {!dados.carregando && !dados.erro && aba === 'followups' ? (
        <section className="grid gap-4 lg:grid-cols-3">
          <ListaFollowUp titulo="Atrasados" vazio="Nenhum follow-up atrasado." leads={fu.atrasados} contatos={dados.contatos} nomes={dados.config.funil.nomes} tom="erro" />
          <ListaFollowUp titulo="Para hoje" vazio="Nada agendado para hoje." leads={fu.hoje} contatos={dados.contatos} nomes={dados.config.funil.nomes} />
          <ListaFollowUp titulo="Sem próximo contato" vazio="Todo lead aberto tem data de retorno." leads={fu.semData} contatos={dados.contatos} nomes={dados.config.funil.nomes} />
        </section>
      ) : null}
      {!dados.carregando && !dados.erro && aba === 'painel' ? <Painel leads={dados.leads} agora={agora} funil={dados.config.funil} /> : null}
    </div>
  )
}

function nomeDo(contatos: Map<string, Contato>, lead: Lead) {
  return contatos.get(lead.id)?.nome || 'Contato restrito à unidade'
}

function Kanban({ dados, agora, onFeito }: { dados: UsoCrm; agora: number; onFeito: (m: string) => void }) {
  const { filtrosCrm: filtros } = useEstadoDaLista()
  const [soAtrasados, setSoAtrasados] = useState(filtros?.soAtrasados === true)
  const [mostrarArquivados, setMostrarArquivados] = useState(filtros?.mostrarArquivados === true)
  const [mostrarFechados, setMostrarFechados] = useState(filtros?.mostrarFechados !== false)
  const [responsavel, setResponsavel] = useState(typeof filtros?.responsavel === 'string' ? filtros.responsavel : '')
  const [busca, setBusca] = useState(typeof filtros?.busca === 'string' ? filtros.busca : '')
  const [erro, setErro] = useState('')
  const [movendo, setMovendo] = useState('')
  const [arrastando, setArrastando] = useState<Lead | null>(null)
  const [destino, setDestino] = useState<Etapa | null>(null)
  const [perda, setPerda] = useState<Lead | null>(null)
  const [motivo, setMotivo] = useState('')
  const seletorMotivo = useRef<HTMLSelectElement>(null)
  useEffect(() => { if (perda) seletorMotivo.current?.focus() }, [perda])
  const responsaveis = useResponsaveis(dados.pessoa, dados.leads)
  const filtrados = dados.leads.filter((l) => (!responsavel || l.responsavelUid === responsavel)
    && (!soAtrasados || atrasado(l, agora))
    && (!busca.trim() || `${nomeDo(dados.contatos, l)} ${dados.contatos.get(l.id)?.interesseTamanho ?? ''} ${l.origem}`.toLowerCase().includes(busca.trim().toLowerCase())))
  const grupos = porEtapa(filtrados, mostrarArquivados)
  const nomes = dados.config.funil.nomes
  const etapas = ordemDoFunil(dados.config.funil)
  const colunas = mostrarFechados ? etapas : etapas.filter((etapa) => !fechado(etapa))

  const lista = colunas.flatMap((etapa) => grupos[etapa])
  useFocoLista((item) => lista.some((lead) => item === `lead-${lead.id}`))

  async function gravarEtapa(l: Lead, etapa: Etapa, motivoPerda?: string) {
    if (!dados.pessoa || dados.simulando || movendo || l.arquivado || fechado(l.etapa) || etapa === l.etapa) return
    setErro('')
    setMovendo(l.id)
    try {
      await atualizarLead(dados.pessoa, l, { etapa, motivoPerda })
      setPerda(null)
      onFeito(`${nomeDo(dados.contatos, l)} → ${nomes[etapa]}.`)
    } catch (falha) {
      setErro(mensagemErro(falha))
    } finally {
      setMovendo('')
    }
  }

  function escolherEtapa(lead: Lead, etapa: Etapa) {
    if (etapa === 'perdido') {
      setErro('')
      setMotivo('')
      setPerda(lead)
      return
    }
    if (etapa === 'ganho' && !window.confirm(`Mover ${nomeDo(dados.contatos, lead)} para “${nomes.ganho}” e fechar o lead como ganho?`)) return
    void gravarEtapa(lead, etapa)
  }

  function limparArraste() {
    setArrastando(null)
    setDestino(null)
  }

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-56"><Campo label="Buscar"><input className={inputClass} value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome, box, origem" /></Campo></div>
        <div className="w-56">
          <Campo label="Responsável">
            <select className={inputClass} value={responsavel} onChange={(e) => setResponsavel(e.target.value)}>
              <option value="">Toda a unidade</option>
              {responsaveis.map((r) => <option key={r.uid} value={r.uid}>{r.nome}</option>)}
            </select>
          </Campo>
        </div>
        <label className="flex items-center gap-2 pb-2.5 text-sm"><input type="checkbox" checked={mostrarFechados} onChange={(e) => setMostrarFechados(e.target.checked)} /> Mostrar ganhos e perdidos</label>
        <label className="flex items-center gap-2 pb-2.5 text-sm"><input type="checkbox" checked={mostrarArquivados} onChange={(e) => setMostrarArquivados(e.target.checked)} /> Mostrar arquivados</label>
        <label className="flex items-center gap-2 pb-2.5 text-sm"><input type="checkbox" checked={soAtrasados} onChange={(e) => setSoAtrasados(e.target.checked)} /> Retornos atrasados</label>
        {!dados.simulando ? <BotaoCsv arquivo="crm-unidade" cabecalhos={['Lead', 'Etapa', 'Origem', 'Responsável', 'Retorno', 'Situação do retorno']}
          linhas={lista.map((l) => [nomeDo(dados.contatos, l), nomes[l.etapa], l.origem, l.responsavelNome,
            l.proximoContatoMs && !l.arquivado && !fechado(l.etapa) ? formatarDia(l.proximoContatoMs) : null,
            atrasado(l, agora) ? 'Em atraso' : null])} /> : null}
      </div>
      {erro ? <Aviso tom="erro"><p role="alert">{erro}</p></Aviso> : null}
      {perda ? (
        <form className="space-y-3 rounded-2xl border border-line bg-white p-4" onSubmit={(e) => {
          e.preventDefault()
          if (dados.config.motivosPerda.includes(motivo)) void gravarEtapa(perda, 'perdido', motivo)
        }}>
          <h2 className="font-semibold">Fechar {nomeDo(dados.contatos, perda)} em “{nomes.perdido}”</h2>
          <Campo label="Motivo da perda">
            <select ref={seletorMotivo} className={inputClass} value={motivo} onChange={(e) => setMotivo(e.target.value)} required disabled={Boolean(movendo)}>
              <option value="">Selecione um motivo</option>
              {dados.config.motivosPerda.map((item) => <option key={item}>{item}</option>)}
            </select>
          </Campo>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="danger" disabled={Boolean(movendo)}>Confirmar perda</Button>
            <Button type="button" variant="secondary" disabled={Boolean(movendo)} onClick={() => setPerda(null)}>Cancelar</Button>
          </div>
        </form>
      ) : null}
      {!dados.leads.length ? <Vazio titulo="Nenhum lead ainda" texto="Cadastre quem pediu orçamento pelo site, Instagram, WhatsApp ou passou na loja." /> : null}
      {dados.leads.length > 0 && !lista.length ? <Vazio titulo="Nenhum resultado para este filtro" texto="Ajuste a busca ou os filtros do funil." /> : null}
      <div className="flex gap-3 overflow-x-auto pb-2" onDragOver={(e) => {
        if (!arrastando) return
        const quadro = e.currentTarget
        const { left, right } = quadro.getBoundingClientRect()
        if (e.clientX - left < 48) quadro.scrollLeft -= 24
        else if (right - e.clientX < 48) quadro.scrollLeft += 24
      }}>
        {colunas.map((etapa) => (
          <section key={etapa} aria-label={`Coluna ${nomes[etapa]}`}
            className={cx('min-h-36 w-64 shrink-0 space-y-2 rounded-2xl border p-2.5', destino === etapa ? 'border-brand bg-brand/10' : 'border-transparent bg-paper/70')}
            onDragOver={(e) => {
              if (!arrastando || movendo || perda || arrastando.etapa === etapa) return
              e.preventDefault()
              e.dataTransfer.dropEffect = 'move'
              setDestino(etapa)
            }}
            onDragLeave={(e) => {
              if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget)) {
                setDestino((atual) => atual === etapa ? null : atual)
              }
            }}
            onDrop={(e) => {
              if (!arrastando || movendo || perda || arrastando.etapa === etapa) return
              e.preventDefault()
              limparArraste()
              escolherEtapa(arrastando, etapa)
            }}>
            <div className="flex items-center justify-between gap-2 px-1">
              <EtapaSelo etapa={etapa} nome={nomes[etapa]} />
              <span className="text-xs font-semibold text-ink/50">{grupos[etapa].length}</span>
            </div>
            {grupos[etapa].map((l) => {
              const podeMover = !l.arquivado && !fechado(l.etapa) && !dados.simulando
              const bloqueado = Boolean(movendo || perda)
              return (
                <article key={l.id} draggable={podeMover && !bloqueado} onDragStart={(e) => {
                  if (!podeMover || bloqueado) { e.preventDefault(); return }
                  e.dataTransfer.setData('text/plain', l.id)
                  e.dataTransfer.effectAllowed = 'move'
                  setArrastando(l)
                }} onDragEnd={limparArraste}
                  className={cx('space-y-1 rounded-xl border bg-white p-3 text-sm shadow-sm', atrasado(l, agora) ? 'border-red-400 border-l-4' : 'border-line',
                    l.arquivado && 'opacity-60', podeMover && !bloqueado && 'cursor-grab active:cursor-grabbing', arrastando?.id === l.id && 'opacity-60')}>
                  <div className="flex items-start justify-between gap-2">
                    <Link id={`lead-${l.id}`} draggable={false} state={{ lista: '/crm', item: `lead-${l.id}`,
                      filtrosCrm: { soAtrasados, mostrarArquivados, mostrarFechados, responsavel, busca } }}
                      to={`/crm/lead/${l.id}`} className="min-w-0 wrap-anywhere font-semibold text-ink hover:text-brand-dark hover:underline">{nomeDo(dados.contatos, l)}</Link>
                    {podeMover ? (
                      <span aria-hidden="true" title="Arrastar para outra etapa" className="shrink-0 rounded p-1 text-ink/60">
                        <GripVertical className="size-4" />
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-ink/55">{l.origem}{dados.contatos.get(l.id)?.interesseTamanho ? ` · ${dados.contatos.get(l.id)?.interesseTamanho}` : ''}{l.valorEstimadoCentavos ? ` · ${formatarReais(l.valorEstimadoCentavos)}` : ''}</p>
                  <p className="text-xs text-ink/55">Resp.: {l.responsavelNome}</p>
                  {l.etapa === 'perdido' ? <p className="text-xs text-red-700">Motivo: {l.motivoPerda}</p> : null}
                  {l.proximoContatoMs && !l.arquivado && !fechado(l.etapa) ? (
                    <p className={cx('text-xs', atrasado(l, agora) ? 'font-semibold text-red-700' : 'text-ink/55')}>Retorno: {formatarDia(l.proximoContatoMs)}{atrasado(l, agora) ? ' (atrasado)' : ''}</p>
                  ) : null}
                  {l.arquivado ? <p className="text-xs text-ink/45">Arquivado</p> : null}
                  {podeMover ? (
                    <select className={cx(inputClass, 'mt-2 w-full py-1.5 text-xs')} aria-label={`Mover ${nomeDo(dados.contatos, l)} para outra etapa`}
                      value="" disabled={bloqueado} onChange={(e) => {
                        const novaEtapa = etapas.find((item) => item === e.target.value)
                        if (novaEtapa) escolherEtapa(l, novaEtapa)
                      }}>
                      <option value="" disabled>{movendo === l.id ? 'Movendo…' : 'Mover para…'}</option>
                      {etapas.filter((item) => item !== l.etapa).map((item) => <option key={item} value={item}>{nomes[item]}</option>)}
                    </select>
                  ) : null}
                </article>
              )
            })}
          </section>
        ))}
      </div>
    </section>
  )
}

function ListaFollowUp({ titulo, vazio, leads, contatos, nomes, tom }: { titulo: string; vazio: string; leads: Lead[]; contatos: Map<string, Contato>; nomes: FunilCrm['nomes']; tom?: 'erro' }) {
  useFocoLista((item) => leads.some((lead) => item === `lead-${lead.id}`))
  return (
    <div className={cx('space-y-2 rounded-2xl border bg-white p-4 shadow-sm', tom === 'erro' && leads.length ? 'border-red-200' : 'border-line')}>
      <h2 className={cx('font-bold', tom === 'erro' && leads.length > 0 && 'text-red-800')}>{titulo} ({leads.length})</h2>
      {!leads.length ? <p className="text-sm text-ink/50">{vazio}</p> : (
        <ul className="divide-y divide-line">
          {leads.map((l) => (
            <li key={l.id} className="py-2 text-sm">
              <Link id={`lead-${l.id}`} state={{ lista: '/crm?aba=followups', item: `lead-${l.id}` }}
                to={`/crm/lead/${l.id}`} className="font-medium hover:text-brand-dark hover:underline">{nomeDo(contatos, l)}</Link>
              <p className="text-xs text-ink/55">{nomes[l.etapa]} · {l.responsavelNome}{l.proximoContatoMs ? ` · ${formatarDia(l.proximoContatoMs)}` : ''}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function Painel({ leads, agora, funil }: { leads: Lead[]; agora: number; funil: FunilCrm }) {
  const [periodo, setPeriodo] = useState(90)
  const k = calcularKpis(leads, agora, periodo ? agora - periodo * DIA : 0)
  return (
    <section className="space-y-4">
      <div className="w-48">
        <Campo label="Período (leads criados)">
          <select className={inputClass} value={periodo} onChange={(e) => setPeriodo(Number(e.target.value))}>
            <option value={30}>Últimos 30 dias</option>
            <option value={90}>Últimos 90 dias</option>
            <option value={365}>Últimos 12 meses</option>
            <option value={0}>Tudo</option>
          </select>
        </Campo>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Numero rotulo="Leads" valor={String(k.total)} dica={`${k.abertos} em aberto`} />
        <Numero rotulo="Conversão" valor={k.conversao === null ? '—' : `${k.conversao}%`} dica={`${k.ganhos} ganho(s) · ${k.perdidos} perdido(s)`} />
        <Numero rotulo="Tempo até fechar" valor={k.diasParaFechar === null ? '—' : `${k.diasParaFechar.toLocaleString('pt-BR')} dias`} dica="média dos ganhos" />
        <Numero rotulo="Follow-ups atrasados" valor={String(k.atrasados)} />
        <Numero rotulo="Valor ganho (estimado)" valor={formatarReais(k.valorGanhoCentavos)} dica="soma do valor estimado dos ganhos" />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-2 rounded-2xl border border-line bg-white p-4 shadow-sm">
          <h2 className="font-bold">Leads por origem</h2>
          {!k.porOrigem.length ? <p className="text-sm text-ink/50">Sem leads no período.</p> : k.porOrigem.map((o) => <Barra key={o.origem} rotulo={o.origem} valor={o.total} total={k.total} extra={`${o.ganhos} ganho(s)`} />)}
        </div>
        <div className="space-y-2 rounded-2xl border border-line bg-white p-4 shadow-sm">
          <h2 className="font-bold">Funil por etapa</h2>
          {ordemDoFunil(funil).map((e) => <Barra key={e} rotulo={funil.nomes[e]} valor={k.porEtapa[e]} total={k.total} />)}
        </div>
        <div className="space-y-2 rounded-2xl border border-line bg-white p-4 shadow-sm">
          <h2 className="font-bold">Motivos de perda</h2>
          {!k.motivosPerda.length ? <p className="text-sm text-ink/50">Nenhum lead perdido no período.</p> : k.motivosPerda.map((m) => <Barra key={m.motivo} rotulo={m.motivo} valor={m.total} total={k.perdidos} />)}
        </div>
      </div>
      <p className="text-xs text-ink/50">Conversão = ganhos ÷ (ganhos + perdidos) dos leads criados no período. Tempo até fechar = média de dias entre o cadastro e o fechamento ganho. Arquivados contam no histórico.</p>
    </section>
  )
}

function NovoLead({ dados, onFechar, onFeito }: { dados: UsoCrm; onFechar: () => void; onFeito: (m: string) => void }) {
  const responsaveis = useResponsaveis(dados.pessoa, dados.leads)
  const navigate = useNavigate()
  const [f, setF] = useState<LeadForm>({
    nome: '', telefone: '', email: '', origem: '', interesseTamanho: '', interessePeriodo: '', interesseUso: '', valorEstimado: '',
    responsavelUid: dados.pessoa?.uid ?? '', proximoContato: new Date(Date.now() + DIA).toISOString().slice(0, 10),
  })
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function gravar(abrir: boolean) {
    if (!dados.pessoa || salvando) return
    const erros = validarLead(f, dados.config.origens)
    if (erros.length) { setErro(erros.join(' ')); return }
    setSalvando(true)
    setErro('')
    try {
      const nome = responsaveis.find((r) => r.uid === f.responsavelUid)?.nome ?? dados.pessoa.nome
      const id = await criarLead(dados.pessoa, f, nome)
      if (abrir) navigate(`/crm/lead/${id}`)
      else onFeito(`Lead ${f.nome.trim()} cadastrado.`)
    } catch (falha) {
      setErro(mensagemErro(falha))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <section className="space-y-3 rounded-3xl border border-line bg-white p-5 shadow-sm">
      <h2 className="text-lg font-bold">Novo lead</h2>
      {erro ? <Aviso tom="erro"><p role="alert">{erro}</p></Aviso> : null}
      <div className="grid gap-3 md:grid-cols-3">
        <Campo label="Nome do cliente"><input className={inputClass} maxLength={120} value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></Campo>
        <Campo label="Telefone"><input className={inputClass} maxLength={30} inputMode="tel" value={f.telefone} onChange={(e) => setF({ ...f, telefone: e.target.value })} /></Campo>
        <Campo label="E-mail"><input className={inputClass} maxLength={120} type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Campo>
        <Campo label="Origem">
          <select className={inputClass} value={f.origem} onChange={(e) => setF({ ...f, origem: e.target.value })}>
            <option value="">Escolha…</option>
            {dados.config.origens.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        </Campo>
        <Campo label="Box / m² de interesse"><input className={inputClass} maxLength={60} placeholder="Ex.: 6 m² ou box M" value={f.interesseTamanho} onChange={(e) => setF({ ...f, interesseTamanho: e.target.value })} /></Campo>
        <Campo label="Período"><input className={inputClass} maxLength={60} placeholder="Ex.: 3 meses" value={f.interessePeriodo} onChange={(e) => setF({ ...f, interessePeriodo: e.target.value })} /></Campo>
        <Campo label="Uso"><input className={inputClass} maxLength={200} placeholder="Ex.: mudança, estoque de loja, documentos" value={f.interesseUso} onChange={(e) => setF({ ...f, interesseUso: e.target.value })} /></Campo>
        <Campo label="Valor estimado/mês (opcional)"><input className={inputClass} inputMode="decimal" placeholder="Ex.: 289,90" value={f.valorEstimado} onChange={(e) => setF({ ...f, valorEstimado: e.target.value })} /></Campo>
        <Campo label="Responsável">
          <select className={inputClass} value={f.responsavelUid} onChange={(e) => setF({ ...f, responsavelUid: e.target.value })}>
            {responsaveis.map((r) => <option key={r.uid} value={r.uid}>{r.nome}</option>)}
          </select>
        </Campo>
        <Campo label="Próximo contato"><input className={inputClass} type="date" value={f.proximoContato} onChange={(e) => setF({ ...f, proximoContato: e.target.value })} /></Campo>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => void gravar(false)} disabled={salvando}>{salvando ? 'Salvando…' : 'Cadastrar lead'}</Button>
        <Button type="button" variant="secondary" onClick={() => void gravar(true)} disabled={salvando}>Cadastrar e abrir</Button>
        <Button type="button" variant="ghost" onClick={onFechar}>Fechar</Button>
      </div>
      <p className="text-xs text-ink/50">Nome, telefone e e-mail ficam num registro separado que só a unidade lê; a franqueadora vê apenas números do funil.</p>
    </section>
  )
}
