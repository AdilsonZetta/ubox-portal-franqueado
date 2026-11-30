import { ArrowLeft } from 'lucide-react'
import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { paginaAnterior, registrarPagina, type HistoricoPortal } from '../lib/historicoPortal'

type EstadoLista = { focoLista?: string; filtrosCrm?: Record<string, string | boolean> }
type Destino = { to: string; rotulo: string; estado?: EstadoLista }
type Retorno = { key: string; escopo: string; estado: EstadoLista }

const Contexto = createContext<{
  anterior?: ReturnType<typeof paginaAnterior>
  estado?: EstadoLista
  voltar: (passos: number, key: string, estado?: EstadoLista) => void
} | null>(null)

export function NavegacaoPortal({ escopo, children }: { escopo: string; children: ReactNode }) {
  const local = useLocation()
  const navegar = useNavigate()
  const tipo = useNavigationType()
  const [historico, setHistorico] = useState<HistoricoPortal>({ escopo, entradas: [], indice: -1 })
  const legado = useRef<Retorno | null>(null)
  const atual = registrarPagina(historico, escopo, tipo, {
    key: local.key, url: local.pathname + local.search + local.hash,
  })

  useLayoutEffect(() => {
    if (atual !== historico) setHistorico(atual)
  }, [atual, historico])

  const retorno = legado.current
  const estado = retorno?.key === local.key && retorno.escopo === escopo ? retorno.estado : undefined
  return <Contexto.Provider value={{
    anterior: paginaAnterior(atual), estado,
    voltar: (passos, key, dados) => {
      legado.current = dados ? { key, escopo, estado: dados } : null
      navegar(-passos)
    },
  }}>{children}</Contexto.Provider>
}

export function useEstadoDaLista() {
  const contexto = useContext(Contexto)
  const { state } = useLocation()
  return { ...(state as EstadoLista | null), ...contexto?.estado }
}

export function BotaoVoltar({ destino, aoSair, rotuloSair = 'Voltar ao login' }: {
  destino?: Destino | null
  aoSair?: () => void
  rotuloSair?: string
}) {
  const contexto = useContext(Contexto)
  const anterior = contexto?.anterior
  const classe = 'no-print mb-3 inline-flex min-h-11 items-center gap-2 rounded-md px-1 text-sm font-semibold text-brand-dark hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default disabled:text-muted disabled:no-underline'
  const seta = <ArrowLeft className="size-4" aria-hidden="true" />

  if (aoSair) return <button type="button" className={classe} onClick={aoSair}>{seta}{rotuloSair}</button>
  if (anterior) {
    const destinoConhecido = destino?.to === anterior.url
    return (
      <button type="button" className={classe} onClick={() => contexto.voltar(anterior.passos, anterior.key, destinoConhecido ? destino?.estado : undefined)}>
        {seta}{destinoConhecido ? destino.rotulo : 'Voltar'}
      </button>
    )
  }
  if (destino) return <Link replace to={destino.to} state={destino.estado} className={classe}>{seta}{destino.rotulo}</Link>
  return <button className={classe} type="button" disabled title="Você está na primeira página desta sessão.">{seta}Voltar</button>
}
