import { describe, expect, it } from 'vitest'
import { retornoPortal } from './retornoPortal'

describe('retorno do portal', () => {
  it('volta do lead para a aba de origem e mantém o item selecionado', () => {
    expect(retornoPortal('/crm/lead/l1', { lista: '/crm?aba=followups', item: 'lead-l1' })).toMatchObject({
      to: '/crm?aba=followups', rotulo: 'Voltar aos retornos', estado: { focoLista: 'lead-l1' },
    })
  })

  it('restaura o contexto das execuções mas usa um destino seguro para links diretos', () => {
    expect(retornoPortal('/checklist/execucao/e1', { lista: '/checklist/gestao?aba=execucoes&unidade=u&busca=Limpeza' }, true)?.to)
      .toBe('/checklist/gestao?aba=execucoes&unidade=u&busca=Limpeza')
    expect(retornoPortal('/checklist/execucao/e1', { lista: '//externo.example/gestao' }, true)?.to)
      .toBe('/checklist/gestao?aba=execucoes')
    expect(retornoPortal('/checklist/execucao/e1')?.to).toBe('/checklist/historico')
  })

  it('escolhe o módulo pai e omite o retorno no painel inicial', () => {
    expect(retornoPortal('/marketing/gestao')?.rotulo).toBe('Voltar à Central de Marketing')
    expect(retornoPortal('/')).toBeNull()
  })
})
