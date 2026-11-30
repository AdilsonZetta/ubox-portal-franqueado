import { useEffect } from 'react'
import { useEstadoDaLista } from '../components/NavegacaoPortal'
import { useLocation, useSearchParams } from 'react-router-dom'

export function useFiltroUrl(chave: string, padrao = '') {
  const [params, setParams] = useSearchParams()
  const valor = params.get(chave) ?? padrao
  function alterar(proximo: string) {
    setParams((atuais) => {
      const filtros = new URLSearchParams(atuais)
      if (proximo === padrao) filtros.delete(chave)
      else filtros.set(chave, proximo)
      return filtros
    }, { replace: true })
  }
  return [valor, alterar] as const
}

export function useFocoLista(itemPresente: (id: string) => boolean) {
  const local = useLocation()
  const { focoLista: id } = useEstadoDaLista()
  const pronto = typeof id === 'string' && itemPresente(id)
  useEffect(() => {
    if (!pronto || !id) return
    const link = document.getElementById(id)
    if (!link) return
    link.focus({ preventScroll: true })
    link.scrollIntoView?.({ block: 'center', inline: 'nearest' })
  }, [id, pronto, local.key])
}
