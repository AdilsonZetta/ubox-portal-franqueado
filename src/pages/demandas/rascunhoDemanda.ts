import type { DadosDemanda, DestinoDemanda } from '../../lib/demandas'

export interface RascunhoDemanda {
  dados: DadosDemanda
  prazoTexto: string
  destino: DestinoDemanda
  selecionadas: string[]
  pessoasMarcadas: Record<string, string>
}

function chave(uid: string, id?: string) {
  return `ubox:rascunho-demanda:v1:${uid}:${id ?? 'nova'}`
}

export function lerRascunhoDemanda(uid: string, id?: string): RascunhoDemanda | null {
  if (!uid) return null
  try {
    const salvo = sessionStorage.getItem(chave(uid, id))
    if (!salvo) return null
    const rascunho: RascunhoDemanda = JSON.parse(salvo)
    if (typeof rascunho.dados?.titulo !== 'string' || typeof rascunho.prazoTexto !== 'string'
      || !Array.isArray(rascunho.dados.anexos) || !Array.isArray(rascunho.dados.responsaveis)
      || !Array.isArray(rascunho.selecionadas) || !rascunho.pessoasMarcadas
      || !['interna', 'unidade'].includes(rascunho.destino)) return null
    return rascunho
  } catch {
    return null
  }
}

export function salvarRascunhoDemanda(uid: string, id: string | undefined, rascunho: RascunhoDemanda) {
  if (!uid) return false
  try {
    sessionStorage.setItem(chave(uid, id), JSON.stringify(rascunho))
    return true
  } catch {
    return false
  }
}

export function limparRascunhoDemanda(uid: string, id?: string) {
  try {
    sessionStorage.removeItem(chave(uid, id))
  } catch {
    // A sessão pode bloquear armazenamento local.
  }
}
