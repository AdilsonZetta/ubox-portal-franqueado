import { describe, expect, it } from 'vitest'
import { registrarPagina, paginaAnterior, type HistoricoPortal } from './historicoPortal'

const inicio: HistoricoPortal = { escopo: 'admin', entradas: [], indice: -1 }
const pagina = (key: string, url: string) => ({ key, url })

describe('histórico interno do portal', () => {
  it('mantém a origem exata quando os filtros substituem a URL da lista', () => {
    const painel = registrarPagina(inicio, 'admin', 'POP', pagina('a', '/'))
    const lista = registrarPagina(painel, 'admin', 'PUSH', pagina('b', '/checklist/gestao?aba=execucoes'))
    const filtrada = registrarPagina(lista, 'admin', 'REPLACE', pagina('c', '/checklist/gestao?aba=execucoes&busca=Limpeza'))
    const detalhe = registrarPagina(filtrada, 'admin', 'PUSH', pagina('d', '/checklist/execucao/1'))
    expect(paginaAnterior(detalhe)?.url).toBe('/checklist/gestao?aba=execucoes&busca=Limpeza')
  })

  it('volta sem criar um ciclo e descarta o caminho à frente após nova navegação', () => {
    const a = registrarPagina(inicio, 'admin', 'POP', pagina('a', '/'))
    const b = registrarPagina(a, 'admin', 'PUSH', pagina('b', '/marketing'))
    const c = registrarPagina(b, 'admin', 'PUSH', pagina('c', '/marketing/calendario'))
    const retorno = registrarPagina(c, 'admin', 'POP', pagina('b', '/marketing'))
    expect(paginaAnterior(retorno)?.url).toBe('/')
    const novo = registrarPagina(retorno, 'admin', 'PUSH', pagina('d', '/notificacoes'))
    expect(novo.entradas.map((e) => e.key)).toEqual(['a', 'b', 'd'])
  })

  it('usa o destino padrão ao entrar por link direto ou trocar conta ou unidade simulada', () => {
    const a = registrarPagina(inicio, 'admin', 'POP', pagina('a', '/manuais'))
    expect(paginaAnterior(a)).toBeUndefined()
    expect(paginaAnterior(registrarPagina(a, 'unidade', 'PUSH', pagina('b', '/estoque')))).toBeUndefined()
    expect(paginaAnterior(registrarPagina(a, 'admin', 'POP', pagina('c', '/perfil')))).toBeUndefined()
  })
})
