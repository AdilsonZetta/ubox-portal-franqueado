import { Link } from 'react-router-dom'
import { Aviso, Button, Carregando, Selo } from '../../components/ui'
import { calcularPrazoChamado, chamadoPendente } from '../../data/chamados'
import type { DadosAcompanhamento } from '../../lib/acompanhamentoApi'
import { modeloServeUnidade, situacaoModelo, vigenciaDe } from '../../lib/checklist'
import type { DadosEstoque } from '../../lib/estoqueApi'
import { formatarDia } from '../../lib/format'
import { linkPainel } from './indicadores'

const grupos = ['Atrasadas', 'Para hoje', 'Aguardando a franqueadora'] as const

type Tarefa = {
  id: string
  grupo: typeof grupos[number]
  titulo: string
  detalhe: string
  destino: string
  acao: string
}

export function TarefasUnidade({ unidadeId, solicitanteUid, acompanhamento, inventario, followUps, agora, carregando, parcial, simulando, recarregar }: {
  unidadeId: string
  solicitanteUid?: string
  acompanhamento?: DadosAcompanhamento | null
  inventario?: DadosEstoque | null
  followUps?: number | null
  agora: number
  carregando: boolean
  parcial: boolean
  simulando: boolean
  recarregar: () => void
}) {
  const tarefas: Tarefa[] = []
  const fontes = acompanhamento?.fontes
  const execucoes = fontes?.execucoes?.filter((execucao) => execucao.unidadeId === unidadeId && execucao.criadoEmMs <= agora)
  const vigencias = acompanhamento?.vigenciasChecklist ?? []
  if (execucoes) {
    for (const modelo of fontes?.modelosChecklist ?? []) {
      if (modelo.frequencia === 'avulsa' || !modeloServeUnidade(modelo, unidadeId)) continue
      const estado = situacaoModelo(modelo, execucoes, agora, vigenciaDe(vigencias, modelo.id, unidadeId))
      if (estado.aguardandoInicio || estado.situacao === 'em_dia') continue
      tarefas.push({
        id: `checklist-${modelo.id}`,
        grupo: estado.situacao === 'atrasado' ? 'Atrasadas' : 'Para hoje',
        titulo: modelo.titulo || 'Rotina de checklist',
        detalhe: 'Checklist operacional',
        destino: simulando ? '/checklist' : `/checklist/preencher/${encodeURIComponent(modelo.id)}`,
        acao: simulando ? 'Ver rotinas' : 'Abrir checklist',
      })
    }
  }

  for (const chamado of fontes?.chamados ?? []) {
    if (!chamado.id || chamado.unidadeId !== unidadeId || !chamadoPendente(chamado.status)
      || (solicitanteUid && chamado.abertoPor !== solicitanteUid)) continue
    const responder = chamado.status === 'aguardando_franqueado'
    const prazo = calcularPrazoChamado(chamado, agora)
    tarefas.push({
      id: `chamado-${chamado.id}`,
      grupo: responder ? 'Para hoje' : 'Aguardando a franqueadora',
      titulo: chamado.titulo || 'Chamado aberto',
      detalhe: responder ? 'A equipe da unidade precisa responder'
        : prazo.atrasado ? 'Prazo de resposta da franqueadora vencido' : 'Em atendimento pela franqueadora',
      destino: `/chamados?id=${encodeURIComponent(chamado.id)}`,
      acao: responder && !simulando ? 'Responder chamado' : 'Acompanhar chamado',
    })
  }

  const contagem = inventario?.contagens.find((item) => item.unidadeId === unidadeId && item.status === 'aberta')
  if (contagem) tarefas.push({
    id: 'contagem', grupo: 'Para hoje', titulo: 'Contagem de estoque em andamento',
    detalhe: `Aberta em ${formatarDia(contagem.criadoEmMs, 'short')}`, destino: '/estoque?aba=contagem', acao: 'Ver contagem',
  })
  if (followUps) tarefas.push({
    id: 'crm', grupo: 'Atrasadas', titulo: `${followUps} ${followUps === 1 ? 'retorno comercial' : 'retornos comerciais'} em atraso`,
    detalhe: 'CRM e Gestão Comercial', destino: '/crm?aba=followups', acao: 'Ver retornos',
  })

  return (
    <section className="space-y-3" aria-label="Tarefas da unidade">
      {carregando ? <Carregando texto="Buscando tarefas da unidade…" /> : null}
      {parcial ? <Aviso tom="erro">Algumas tarefas estão indisponíveis. <Button variant="ghost" onClick={recarregar}>Tentar novamente</Button></Aviso> : null}
      {!carregando && !parcial && !tarefas.length ? <p className="rounded-2xl border border-line bg-surface p-4 text-sm text-muted">Nenhuma tarefa pendente nos módulos acompanhados.</p> : null}
      {grupos.map((grupo) => {
        const itens = tarefas.filter((tarefa) => tarefa.grupo === grupo)
        if (!itens.length) return null
        return (
          <section key={grupo} className="rounded-2xl border border-line bg-surface p-4 sm:p-5" aria-label={grupo}>
            <h3 className="flex flex-wrap items-center gap-2 font-bold">{grupo}<Selo tom={grupo === 'Atrasadas' ? 'alerta' : 'neutro'}>{itens.length}</Selo></h3>
            <ul className="mt-2 divide-y divide-line">
              {itens.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-semibold">{item.titulo}</p>
                    <p className="text-sm text-muted">{item.detalhe}</p>
                  </div>
                  <Link to={item.destino} className={`inline-flex min-h-11 items-center ${linkPainel}`}
                    aria-label={`${item.acao} · ${item.titulo}`}>{item.acao}</Link>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </section>
  )
}
