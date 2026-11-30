interface EntradaPortal {
  key: string
  url: string
}

export interface HistoricoPortal {
  escopo: string
  entradas: EntradaPortal[]
  indice: number
}

export function registrarPagina(
  historico: HistoricoPortal, escopo: string, tipo: 'POP' | 'PUSH' | 'REPLACE', atual: EntradaPortal,
): HistoricoPortal {
  const { entradas, indice } = historico
  if (historico.escopo !== escopo || indice < 0) return { escopo, entradas: [atual], indice: 0 }
  if (entradas[indice].key === atual.key && entradas[indice].url === atual.url) return historico

  if (tipo === 'POP') {
    const encontrado = entradas.findIndex((entrada) => entrada.key === atual.key && entrada.url === atual.url)
    return encontrado < 0 ? { escopo, entradas: [atual], indice: 0 } : { ...historico, indice: encontrado }
  }
  if (tipo === 'REPLACE') {
    const proximas = entradas.slice()
    proximas[indice] = atual
    return { ...historico, entradas: proximas }
  }

  const proximas = [...entradas.slice(0, indice + 1), atual].slice(-100)
  return { escopo, entradas: proximas, indice: proximas.length - 1 }
}

export function paginaAnterior(historico: HistoricoPortal) {
  const atual = historico.entradas[historico.indice]
  for (let i = historico.indice - 1; i >= 0; i--) {
    const candidata = historico.entradas[i]
    if (candidata.url !== atual.url) return { ...candidata, passos: historico.indice - i }
  }
}
