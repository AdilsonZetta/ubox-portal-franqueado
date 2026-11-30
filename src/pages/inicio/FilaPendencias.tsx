import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { Aviso, Button, Campo, Carregando, inputClass } from '../../components/ui'
import { formatarDia } from '../../lib/format'
import type { PendenciaRede } from '../../lib/inicioRede'
import { linkPainel } from './indicadores'

type Item = Omit<PendenciaRede, 'prazoMs'> & {
  prazoMs?: number
  unidadeId?: string
  unidadeNome?: string
}

export function FilaPendencias({ itens, carregando, parcial, aoRecarregar, mostrarUnidades = false }: {
  itens: Item[]
  carregando?: boolean
  parcial?: boolean
  aoRecarregar?: () => void
  mostrarUnidades?: boolean
}) {
  const id = useId()
  const [filtro, setFiltro] = useState('')
  const [expandida, setExpandida] = useState(false)
  const unidades = [...new Map(itens.flatMap((item) =>
    item.unidadeId && item.unidadeNome ? [[item.unidadeId, item.unidadeNome] as const] : [],
  ))].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'))
  const unidade = unidades.some(([chave]) => chave === filtro) ? filtro : ''
  const filtrados = unidade ? itens.filter((item) => item.unidadeId === unidade) : itens
  const visiveis = expandida ? filtrados : filtrados.slice(0, 6)

  return (
    <section aria-labelledby={id} className="space-y-3 rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 id={id} className="text-lg font-bold">Precisa de ação</h3>
          {!carregando && itens.length > 0 ? <p className="text-sm text-muted">{filtrados.length} {filtrados.length === 1 ? 'pendência' : 'pendências'}</p> : null}
        </div>
        {mostrarUnidades && unidades.length > 0 ? (
          <Campo label="Filtrar por unidade">
            <select className={inputClass} value={unidade} onChange={(evento) => {
              setFiltro(evento.target.value)
              setExpandida(false)
            }}>
              <option value="">Todas as unidades</option>
              {unidades.map(([chave, nome]) => <option key={chave} value={chave}>{nome}</option>)}
            </select>
          </Campo>
        ) : null}
      </div>
      {carregando ? <Carregando texto="Buscando pendências…" /> : null}
      {parcial ? <Aviso tom="erro">Algumas pendências estão indisponíveis. {' '}
        {aoRecarregar ? <Button variant="ghost" onClick={aoRecarregar}>Tentar novamente</Button> : null}
      </Aviso> : null}
      {!carregando && !parcial && !visiveis.length ? <p className="text-sm text-muted">Nenhuma pendência nos módulos acompanhados.</p> : null}
      {visiveis.length ? (
        <ul className="divide-y divide-line">
          {visiveis.map((item) => (
            <li key={item.destino} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div className="min-w-0">
                <p className="break-words font-semibold">{item.titulo}</p>
                <p className="text-sm text-ink-soft">
                  {[mostrarUnidades && (item.unidadeNome ?? 'Franqueadora'), item.motivo, item.responsavel || 'Sem responsável indicado',
                    item.prazoMs ? `Prazo ${formatarDia(item.prazoMs, 'short')}` : null].filter(Boolean).join(' · ')}
                </p>
              </div>
              <Link className={`inline-flex min-h-11 items-center ${linkPainel}`} to={item.destino}
                aria-label={`Abrir ${item.titulo}${item.unidadeNome ? ` em ${item.unidadeNome}` : ''}`}>Ver pendência</Link>
            </li>
          ))}
        </ul>
      ) : null}
      {filtrados.length > 6 ? <Button variant="secondary" aria-expanded={expandida}
        onClick={() => setExpandida((atual) => !atual)}>{expandida ? 'Mostrar menos' : 'Mostrar todas as pendências'}</Button> : null}
    </section>
  )
}
