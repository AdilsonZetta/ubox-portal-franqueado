import { normalizar } from '../../lib/text'
import { BotaoCsv } from '../../components/BotaoCsv'
import { useMemo, useState } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { Aviso, Button, Campo, Carregando, Vazio, cx, inputClass } from '../../components/ui'
import { useAuth } from '../../lib/auth'
import { mensagemErro } from '../../lib/errors'
import { formatarData } from '../../lib/format'
import { MAX_LISTA_CONFIG, MAX_NOME_ETAPA, ROTULO_ETAPA, calcularKpis, formatarReais, interpretarFunil, kpisPorUnidade, normalizarLista, ordemDoFunil, type Etapa } from '../../lib/crm'
import { salvarConfig } from '../../lib/crmApi'
import { Painel } from './Crm'
import { Numero, useCrm } from './partes'

type Aba = 'rede' | 'config'
const ROTULO_ABA: Record<Aba, string> = { rede: 'KPIs da rede', config: 'Configuração da rede' }
const DIA = 86_400_000

export function GestaoCrmPage() {
  const { user } = useAuth()
  const dados = useCrm()
  const [params, setParams] = useSearchParams()
  const aba = (Object.keys(ROTULO_ABA).includes(params.get('aba') ?? '') ? params.get('aba') : 'rede') as Aba
  const [periodo, setPeriodo] = useState(90)
  const [busca, setBusca] = useState('')
  const [ordem, setOrdem] = useState('conversao')
  const [unidade, setUnidade] = useState('')
  const [okConfig, setOkConfig] = useState('')
  const agora = useMemo(() => Date.now(), [dados.leads])
  const desde = periodo ? agora - periodo * DIA : 0
  const consulta = normalizar(busca.trim())
  const porUnidade = kpisPorUnidade(dados.leads, agora, desde)
    .filter((u) => u.total > 0 && normalizar(u.unidadeNome).includes(consulta))
  if (ordem === 'atraso') porUnidade.sort((a, b) => b.atrasados - a.atrasados || a.unidadeNome.localeCompare(b.unidadeNome, 'pt-BR'))
  if (ordem === 'nome') porUnidade.sort((a, b) => a.unidadeNome.localeCompare(b.unidadeNome, 'pt-BR'))
  const unidadeExibida = porUnidade.find((u) => u.unidadeId === unidade)
  const rede = calcularKpis(dados.leads, agora, desde)
  const funil = dados.config.funil
  const etapas = ordemDoFunil(funil)

  if (!user) return null
  if (!dados.carregando && !dados.gestor) return <Navigate to="/crm" replace />

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-ink/40">CRM e Gestão Comercial · Franqueadora</p>
          <h1 className="text-2xl font-black text-ink">Desempenho comercial da rede</h1>
          <p className="mt-0.5 max-w-2xl text-sm text-ink/65">Conversão, origem e tempo de fechamento por unidade. A franqueadora não vê nome, telefone nem e-mail dos clientes: só os números do funil.</p>
        </div>
        <div className="flex flex-wrap rounded-xl border border-line bg-white p-1" role="tablist" aria-label="Seções da gestão do CRM">
          {(Object.keys(ROTULO_ABA) as Aba[]).map((item) => (
            <button key={item} type="button" role="tab" aria-selected={aba === item} onClick={() => setParams({ aba: item })}
              className={cx('rounded-lg px-3 py-1.5 text-sm font-semibold', aba === item ? 'bg-ink text-white' : 'text-ink/60 hover:text-ink')}>{ROTULO_ABA[item]}</button>
          ))}
        </div>
      </header>
      {dados.erro ? <Aviso tom="erro"><p role="alert">{dados.erro}</p><Button type="button" variant="secondary" className="mt-2" onClick={dados.recarregar}>Tentar novamente</Button></Aviso> : null}
      {dados.carregando ? <Carregando texto="Carregando…" /> : null}

      {!dados.carregando && !dados.erro && aba === 'rede' ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <Campo label="Período (leads criados)">
              <select className={inputClass} value={periodo} onChange={(e) => setPeriodo(Number(e.target.value))}>
                <option value={30}>Últimos 30 dias</option>
                <option value={90}>Últimos 90 dias</option>
                <option value={365}>Últimos 12 meses</option>
                <option value={0}>Tudo</option>
              </select>
            </Campo>
            <Campo label="Buscar unidade"><input className={inputClass} value={busca} onChange={(e) => setBusca(e.target.value)} /></Campo>
            <Campo label="Ordenar por">
              <select className={inputClass} value={ordem} onChange={(e) => setOrdem(e.target.value)}>
                <option value="conversao">Maior conversão</option>
                <option value="atraso">Mais atrasos</option>
                <option value="nome">Nome</option>
              </select>
            </Campo>
            <BotaoCsv arquivo="crm-rede"
              cabecalhos={['Unidade', 'Leads', 'Abertos', 'Conversão (%)', 'Dias para fechar', 'Atrasados', 'Valor ganho', ...etapas.map((etapa) => funil.nomes[etapa])]}
              linhas={porUnidade.map((u) => [u.unidadeNome, u.total, u.abertos, u.conversao, u.diasParaFechar, u.atrasados,
                formatarReais(u.valorGanhoCentavos), ...etapas.map((etapa) => u.porEtapa[etapa])])} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Numero rotulo="Leads na rede" valor={String(rede.total)} dica={`${porUnidade.length} unidade(s) na lista`} />
            <Numero rotulo="Conversão da rede" valor={rede.conversao === null ? '—' : `${rede.conversao}%`} dica={`${rede.ganhos} ganho(s) · ${rede.perdidos} perdido(s)`} />
            <Numero rotulo="Tempo até fechar" valor={rede.diasParaFechar === null ? '—' : `${rede.diasParaFechar.toLocaleString('pt-BR')} dias`} />
            <Numero rotulo="Follow-ups atrasados" valor={String(rede.atrasados)} />
          </div>
          {!porUnidade.length ? <Vazio titulo={dados.leads.length ? 'Nenhum resultado para este filtro' : 'Nenhum lead na rede'} texto={dados.leads.length ? 'Ajuste a busca ou o período.' : 'Quando as unidades cadastrarem leads, os números aparecem aqui.'} /> : (
            <div className="overflow-x-auto rounded-2xl border border-line bg-white">
              <table className="w-full text-left text-sm">
                <thead className="bg-paper text-xs uppercase tracking-wide text-ink/50">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Unidade</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Leads</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Abertos</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Ganhos</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Conversão</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Dias p/ fechar</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Atrasados</th>
                    <th className="px-4 py-2.5 font-semibold">Principal origem</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Valor ganho</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {porUnidade.map((u) => (
                    <tr key={u.unidadeId} className={cx('cursor-pointer hover:bg-paper/60', unidade === u.unidadeId && 'bg-paper')} onClick={() => setUnidade(unidade === u.unidadeId ? '' : u.unidadeId)}>
                      <td className="px-4 py-2.5 font-medium"><button type="button" className="hover:underline">{u.unidadeNome}</button></td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{u.total}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{u.abertos}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{u.ganhos}</td>
                      <td className="px-4 py-2.5 text-right font-bold tabular-nums">{u.conversao === null ? '—' : `${u.conversao}%`}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{u.diasParaFechar === null ? '—' : u.diasParaFechar.toLocaleString('pt-BR')}</td>
                      <td className={cx('px-4 py-2.5 text-right tabular-nums', u.atrasados > 0 && 'font-semibold text-red-700')}>{u.atrasados}</td>
                      <td className="px-4 py-2.5 text-ink/70">{u.porOrigem[0]?.origem ?? '—'}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{formatarReais(u.valorGanhoCentavos)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {unidadeExibida ? (
            <div className="space-y-2">
              <h2 className="text-lg font-bold">{unidadeExibida.unidadeNome}</h2>
              <Painel leads={dados.leads.filter((l) => l.unidadeId === unidade && l.criadoEmMs >= desde)} agora={agora} funil={funil} />
            </div>
          ) : null}
        </section>
      ) : null}

      {!dados.carregando && !dados.erro && aba === 'config' ? <Config dados={dados} ok={okConfig} setOk={setOkConfig} /> : null}
    </div>
  )
}

// A mensagem de sucesso fica no pai: recarregar() desmonta este formulário enquanto relê a configuração.
function Config({ dados, ok, setOk }: { dados: ReturnType<typeof useCrm>; ok: string; setOk: (texto: string) => void }) {
  const { user } = useAuth()
  const [origens, setOrigens] = useState(dados.config.origens.join('\n'))
  const [motivos, setMotivos] = useState(dados.config.motivosPerda.join('\n'))
  const [funil, setFunil] = useState(dados.config.funil)
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  function reordenar(etapa: Etapa, direcao: -1 | 1) {
    const ordem = [...funil.ordem]
    const atual = ordem.findIndex((item) => item === etapa)
    const destino = atual + direcao
    if (atual < 0 || destino < 0 || destino >= ordem.length) return
    const [movida] = ordem.splice(atual, 1)
    ordem.splice(destino, 0, movida)
    setFunil({ ...funil, ordem })
  }

  async function gravar() {
    if (!user || salvando) return
    const o = normalizarLista(origens.split('\n'))
    const m = normalizarLista(motivos.split('\n'))
    if (!o.length || !m.length) { setErro('Deixe pelo menos uma origem e um motivo.'); return }
    const etapas = interpretarFunil(funil)
    if (!etapas) { setErro('Preencha um nome válido para cada etapa.'); return }
    const anterior = dados.config.funil
    const alterouFunil = etapas.ordem.some((item, i) => item !== anterior.ordem[i]) ||
      ordemDoFunil(etapas).some((item) => etapas.nomes[item] !== anterior.nomes[item])
    setSalvando(true)
    setErro('')
    setOk('')
    try {
      await salvarConfig(user, o, m, alterouFunil ? etapas : undefined)
      setOk('Configuração salva para todas as unidades com acesso ao CRM.')
      dados.recarregar()
    } catch (falha) {
      setErro(mensagemErro(falha))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <form className="max-w-3xl space-y-5 rounded-3xl border border-line bg-white p-5 shadow-sm" onSubmit={(e) => { e.preventDefault(); void gravar() }}>
      {erro ? <Aviso tom="erro"><p role="alert">{erro}</p></Aviso> : null}
      {ok ? <Aviso tom="ok"><p role="status">{ok}</p></Aviso> : null}
      <fieldset disabled={salvando} className="space-y-3">
        <legend className="text-lg font-bold">Etapas do funil</legend>
        <p className="text-sm text-ink/65">Os nomes valem para todas as unidades. Use as setas para mudar a ordem das etapas entre a entrada e o fechamento.</p>
        <ol className="space-y-2">
          {ordemDoFunil(funil).map((etapa) => {
            const posicao = funil.ordem.findIndex((item) => item === etapa)
            return (
              <li key={etapa} className="flex items-end gap-2 rounded-xl bg-paper/70 p-2.5">
                <div className="min-w-0 flex-1">
                  <Campo label={ROTULO_ETAPA[etapa]}>
                    <input className={inputClass} name={etapa} autoComplete="off" required maxLength={MAX_NOME_ETAPA}
                      value={funil.nomes[etapa]} onChange={(e) => setFunil({ ...funil, nomes: { ...funil.nomes, [etapa]: e.target.value } })} />
                  </Campo>
                </div>
                {posicao >= 0 ? (
                  <div className="flex gap-1">
                    <Button type="button" variant="secondary" aria-label={`Subir ${funil.nomes[etapa]}`} disabled={posicao === 0} onClick={() => reordenar(etapa, -1)}>
                      <ArrowUp className="size-4" aria-hidden="true" />
                    </Button>
                    <Button type="button" variant="secondary" aria-label={`Descer ${funil.nomes[etapa]}`} disabled={posicao === funil.ordem.length - 1} onClick={() => reordenar(etapa, 1)}>
                      <ArrowDown className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                ) : null}
              </li>
            )
          })}
        </ol>
      </fieldset>
      <fieldset disabled={salvando} className="space-y-3">
        <legend className="text-lg font-bold">Origens e motivos de perda</legend>
        <p className="text-sm text-ink/60">Uma opção por linha, até {MAX_LISTA_CONFIG} opções de até 40 caracteres.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo label="Origens"><textarea className={inputClass} rows={6} value={origens} onChange={(e) => setOrigens(e.target.value)} /></Campo>
          <Campo label="Motivos de perda"><textarea className={inputClass} rows={6} value={motivos} onChange={(e) => setMotivos(e.target.value)} /></Campo>
        </div>
      </fieldset>
      <Button type="submit" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar configuração'}</Button>
      {dados.config.atualizadoEmMs ? <p className="text-xs text-ink/65">Última alteração por {dados.config.atualizadoPorNome} em {formatarData(dados.config.atualizadoEmMs)}.</p> : null}
    </form>
  )
}
