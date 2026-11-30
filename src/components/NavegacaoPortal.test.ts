// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { Link, MemoryRouter, useLocation } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import { BotaoVoltar, NavegacaoPortal, useEstadoDaLista } from './NavegacaoPortal'

function Tela() {
  const local = useLocation()
  const estado = useEstadoDaLista()
  return createElement('main', { 'data-url': local.pathname + local.search, 'data-foco': estado.focoLista },
    createElement(BotaoVoltar, {
      destino: local.pathname === '/' ? null : { to: '/lista?filtro=1', rotulo: 'Voltar à lista', estado: { focoLista: 'item-1' } },
    }),
    createElement(Link, { to: '/lista?filtro=1' }, 'Abrir lista'),
    createElement(Link, { to: '/detalhe' }, 'Abrir detalhe'),
  )
}

it('usa o histórico real, restaura o estado do item e evita criar um ciclo ao voltar', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const div = document.createElement('div')
  const raiz = createRoot(div)
  const clicar = async (texto: string) => {
    const controle = [...div.querySelectorAll<HTMLElement>('a,button')].find((el) => el.textContent === texto)
    expect(controle).toBeDefined()
    await act(async () => controle?.click())
  }
  try {
    await act(async () => raiz.render(createElement(MemoryRouter, null,
      createElement(NavegacaoPortal, { escopo: 'teste', children: createElement(Tela) }))))
    expect(div.querySelector('button')?.disabled).toBe(true)
    await clicar('Abrir lista')
    await clicar('Abrir detalhe')
    await clicar('Voltar à lista')
    expect(div.querySelector('main')?.dataset).toMatchObject({ url: '/lista?filtro=1', foco: 'item-1' })
    await clicar('Voltar')
    expect(div.querySelector('main')?.dataset.url).toBe('/')
    expect(div.querySelector('button')?.disabled).toBe(true)
  } finally {
    await act(async () => raiz.unmount())
    vi.unstubAllGlobals()
  }
})
