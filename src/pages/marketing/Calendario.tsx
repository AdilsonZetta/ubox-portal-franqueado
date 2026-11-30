import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Aviso, Button, Carregando, Selo, Vazio } from '../../components/ui'
import { useFiltroUrl } from '../../lib/navegacaoLista'
import { formatarDia } from '../../lib/format'
import { ROTULO_CAMPANHA, campanhasDoMes, situacaoCampanha } from '../../lib/marketing'
import { useMarketing } from './useMarketing'

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']

const mesNaUrl = (data: Date) => `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}`

export function CalendarioMarketingPage() {
  const dados = useMarketing()
  const hoje = new Date()
  const [mesUrl, setMesUrl] = useFiltroUrl('mes', mesNaUrl(hoje))
  const mesEscolhido = /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(mesUrl) ? mesUrl : mesNaUrl(hoje)
  const [ano, mesDoAno] = mesEscolhido.split('-').map(Number)
  const mes = mesDoAno - 1
  const agora = Date.now()
  const doMes = campanhasDoMes(dados.campanhas.filter((c) => c.ativo || dados.gestor), ano, mes)
  const materiaisPorCampanha = new Map<string, number>()
  for (const m of dados.materiais) if (m.campanhaId) materiaisPorCampanha.set(m.campanhaId, (materiaisPorCampanha.get(m.campanhaId) ?? 0) + 1)

  function mover(delta: number) {
    setMesUrl(mesNaUrl(new Date(ano, mes + delta, 1)))
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <p className="text-sm text-ink/50">
        <Link to="/marketing">Central de Marketing</Link> / Calendário
      </p>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">Calendário de campanhas</h1>
          <p className="mt-1 text-sm text-ink/65">Campanhas da rede, datas comemorativas e lançamentos. Planeje as postagens da unidade com antecedência.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="secondary" aria-label="Mês anterior" onClick={() => mover(-1)}><ChevronLeft className="h-4 w-4" /></Button>
          {mesEscolhido !== mesNaUrl(hoje) ? <Button type="button" variant="ghost" onClick={() => setMesUrl(mesNaUrl(hoje))}>Mês atual</Button> : null}
          <span className="min-w-36 text-center font-bold" aria-live="polite">{MESES[mes]} de {ano}</span>
          <Button type="button" variant="secondary" aria-label="Próximo mês" onClick={() => mover(1)}><ChevronRight className="h-4 w-4" /></Button>
        </div>
      </header>
      {dados.erro ? <Aviso tom="erro"><p role="alert">{dados.erro}</p><Button type="button" variant="secondary" className="mt-2" onClick={dados.recarregar}>Tentar novamente</Button></Aviso> : null}
      {dados.carregando ? <Carregando texto="Carregando o calendário…" /> : null}
      {!dados.carregando && !dados.erro && !doMes.length ? <Vazio titulo="Nada neste mês" texto="Nenhuma campanha ou data comemorativa cadastrada para este mês." /> : null}
      <ol className="space-y-3">
        {doMes.map((c) => {
          const situacao = situacaoCampanha(c, agora)
          const qtd = materiaisPorCampanha.get(c.id) ?? 0
          const inicio = new Date(c.inicioMs)
          return (
            <li key={c.id} className="flex gap-4 rounded-2xl border border-line bg-white p-4 shadow-sm">
              <div className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-brand/10 text-center text-brand-dark">
                <span className="text-xl font-black leading-none">{inicio.getDate()}</span>
                <span className="text-[10px] font-bold uppercase">{MESES[inicio.getMonth()].slice(0, 3)}</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap gap-1.5">
                  <Selo tom="marca">{ROTULO_CAMPANHA[c.tipo]}</Selo>
                  <Selo tom={situacao === 'em_andamento' ? 'lima' : situacao === 'em_breve' ? 'neutro' : 'alerta'}>
                    {situacao === 'em_andamento' ? 'Em andamento' : situacao === 'em_breve' ? 'Em breve' : 'Encerrada'}
                  </Selo>
                  {!c.ativo ? <Selo tom="alerta">Inativa</Selo> : null}
                </div>
                <h2 className="mt-1 font-bold">{c.titulo}</h2>
                <p className="text-xs text-ink/55">{formatarDia(c.inicioMs)} a {formatarDia(c.fimMs)}</p>
                {c.descricao ? <p className="mt-1 text-sm text-ink/65">{c.descricao}</p> : null}
                {qtd ? (
                  <Link to="/marketing" className="mt-1 inline-block text-xs font-semibold text-brand-dark hover:underline">
                    {qtd} material{qtd === 1 ? '' : 'is'} desta campanha
                  </Link>
                ) : null}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
