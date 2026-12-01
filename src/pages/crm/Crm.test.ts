// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FUNIL_PADRAO, type Lead } from '../../lib/crm'
import { CrmPage } from './Crm'

const { atualizarLead } = vi.hoisted(() => ({ atualizarLead: vi.fn() }))
vi.mock('../../lib/crmApi', () => ({ atualizarLead, criarLead: vi.fn() }))
vi.mock('../../components/NavegacaoPortal', () => ({ useEstadoDaLista: () => ({}) }))
vi.mock('../../lib/navegacaoLista', () => ({ useFocoLista: () => undefined }))

const lead: Lead = {
  id: 'lead1', unidadeId: 'u1', unidadeNome: 'Uberaba', origem: 'WhatsApp', valorEstimadoCentavos: null,
  etapa: 'novo', motivoPerda: '', responsavelUid: 'u', responsavelNome: 'Responsável',
  proximoContatoMs: 0, ultimaAtividadeMs: 0, arquivado: false, criadoEmMs: 1, etapaEmMs: 1, fechadoEmMs: 0, atualizadoPorNome: '',
}
const pessoa = { uid: 'u', unidade: 'Uberaba' }

vi.mock('./partes', () => ({
  useCrm: () => ({
    pessoa, participa: true, carregando: false, simulando: false,
    config: { funil: FUNIL_PADRAO, motivosPerda: ['Preço'] },
    leads: [lead], contatos: new Map([[lead.id, { nome: 'Roberta' }]]), recarregar: () => undefined,
  }),
  useResponsaveis: () => [],
  EtapaSelo: ({ nome }: { nome: string }) => nome,
  Barra: () => null,
  Numero: () => null,
}))

let raiz: Root
let tela: HTMLDivElement

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  atualizarLead.mockReset().mockResolvedValue(undefined)
  tela = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(tela)
  await act(async () => raiz.render(createElement(MemoryRouter, null, createElement(CrmPage))))
})

afterEach(async () => {
  await act(async () => raiz.unmount())
  tela.remove()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function soltarEm(coluna: string) {
  const cartao = tela.querySelector('article')!
  const alvo = tela.querySelector(`[aria-label="Coluna ${coluna}"]`)!
  const dataTransfer = { setData: vi.fn(), effectAllowed: '', dropEffect: '' }
  for (const [tipo, elemento] of [['dragstart', cartao], ['dragover', alvo], ['drop', alvo]] as const) {
    const evento = Object.assign(new Event(tipo, { bubbles: true, cancelable: true }), { dataTransfer })
    await act(async () => { elemento.dispatchEvent(evento) })
    if (tipo === 'dragover') expect(evento.defaultPrevented).toBe(true)
  }
}

describe('arraste dos leads no funil', () => {
  it('grava o destino ao soltar em outra etapa aberta', async () => {
    await soltarEm('Proposta')
    expect(atualizarLead).toHaveBeenCalledWith(pessoa, lead, { etapa: 'proposta', motivoPerda: undefined })
  })

  it('mantém o lead na etapa atual ao cancelar o fechamento como ganho', async () => {
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false)
    await soltarEm('Fechado ganho')
    expect(confirmar).toHaveBeenCalledOnce()
    expect(atualizarLead).not.toHaveBeenCalled()
  })

  it('pede o motivo antes de gravar uma perda', async () => {
    await soltarEm('Perdido')
    expect(atualizarLead).not.toHaveBeenCalled()
    const formulario = tela.querySelector('form')!
    const seletor = formulario.querySelector('select')!
    await act(async () => {
      seletor.value = 'Preço'
      seletor.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await act(async () => { formulario.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })) })
    expect(atualizarLead).toHaveBeenCalledWith(pessoa, lead, { etapa: 'perdido', motivoPerda: 'Preço' })
  })
})
