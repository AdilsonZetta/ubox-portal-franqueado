// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { lerRascunhoDemanda, limparRascunhoDemanda, salvarRascunhoDemanda, type RascunhoDemanda } from './rascunhoDemanda'

const rascunho: RascunhoDemanda = {
  dados: { titulo: 'Revisar checklist', descricao: '', area: null, prioridade: 'media', prazo: null, anexos: [], responsaveis: [] },
  prazoTexto: '15/12', destino: 'unidade', selecionadas: ['u1'], pessoasMarcadas: { 'p1': 'u1' },
}

afterEach(() => sessionStorage.clear())

describe('rascunho de demanda', () => {
  it('recupera os campos da mesma conta e separa criação e edição', () => {
    expect(salvarRascunhoDemanda('conta-a', 'd1', rascunho)).toBe(true)
    expect(lerRascunhoDemanda('conta-a', 'd1')).toEqual(rascunho)
    expect(lerRascunhoDemanda('conta-a')).toBeNull()
    expect(lerRascunhoDemanda('conta-b', 'd1')).toBeNull()
  })

  it('remove o rascunho após descarte ou envio', () => {
    salvarRascunhoDemanda('conta-a', undefined, rascunho)
    limparRascunhoDemanda('conta-a')
    expect(lerRascunhoDemanda('conta-a')).toBeNull()
  })
})
