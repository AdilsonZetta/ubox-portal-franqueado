type Origem = { lista?: string; item?: string; filtrosCrm?: Record<string, string | boolean> }

const pais: Record<string, [string, string]> = {
  '/manuais/trilha': ['/manuais', 'Voltar aos manuais'],
  '/manuais/gestao': ['/manuais', 'Voltar aos manuais'],
  '/atribuicoes': ['/manuais', 'Voltar aos manuais'],
  '/modelos': ['/manuais', 'Voltar aos manuais'],
  '/biblioteca': ['/manuais', 'Voltar aos manuais'],
  '/universidade/gestao': ['/universidade', 'Voltar aos cursos'],
  '/meus-certificados': ['/universidade', 'Voltar aos cursos'],
  '/marketing/calendario': ['/marketing', 'Voltar à Central de Marketing'],
  '/marketing/pedidos': ['/marketing', 'Voltar à Central de Marketing'],
  '/marketing/gestao': ['/marketing', 'Voltar à Central de Marketing'],
  '/checklist/historico': ['/checklist', 'Voltar às rotinas'],
  '/checklist/nao-conformidades': ['/checklist', 'Voltar às rotinas'],
  '/estoque/gestao': ['/', 'Voltar ao painel'],
  '/checklist/gestao': ['/', 'Voltar ao painel'],
  '/crm/gestao': ['/', 'Voltar ao painel'],
  '/senhas/solicitacoes': ['/senhas', 'Voltar à Central de Acessos e Senhas'],
  '/senhas/permissoes': ['/senhas', 'Voltar à Central de Acessos e Senhas'],
  '/admin/usuarios': ['/admin', 'Voltar à administração'],
  '/admin/conformidade': ['/admin', 'Voltar à administração'],
  '/admin/importar': ['/admin', 'Voltar à administração'],
  '/admin/categorias': ['/biblioteca', 'Voltar à biblioteca'],
  '/admin/trilhas': ['/admin', 'Voltar à administração'],
}

export function retornoPortal(caminho: string, state?: unknown, gestorChecklist = false, gestorAuditoria = false) {
  const rota = caminho.replace(/\/$/, '') || '/'
  if (rota === '/') return null
  const origem = (state && typeof state === 'object' ? state : {}) as Origem
  const lista = typeof origem.lista === 'string' ? origem.lista : ''
  const rotaOrigem = lista.split('?')[0]
  const cartao = typeof origem.item === 'string' ? origem.item : undefined
  let [to, rotulo] = pais[rota] ?? ['/', 'Voltar ao painel']
  let estado: { focoLista?: string; filtrosCrm?: Origem['filtrosCrm'] } | undefined

  if (rota.startsWith('/checklist/execucao/')) {
    to = gestorChecklist ? '/checklist/gestao?aba=execucoes' : '/checklist/historico'
    rotulo = gestorChecklist ? 'Voltar às execuções' : 'Voltar ao histórico'
    if (rotaOrigem === (gestorChecklist ? '/checklist/gestao' : '/checklist/historico')) {
      to = lista
      estado = { focoLista: cartao }
      if (new URLSearchParams(lista.split('?')[1]).get('aba') === 'nc') rotulo = 'Voltar às não conformidades'
    } else if (!gestorChecklist && rotaOrigem === '/checklist/nao-conformidades') {
      to = lista
      rotulo = 'Voltar às não conformidades'
      estado = { focoLista: cartao }
    }
  } else if (rota.startsWith('/crm/lead/')) {
    const aba = rotaOrigem === '/crm' && new URLSearchParams(lista.split('?')[1]).get('aba')
    to = aba === 'followups' ? '/crm?aba=followups' : '/crm'
    rotulo = aba === 'followups' ? 'Voltar aos retornos' : 'Voltar ao funil'
    if (rotaOrigem === '/crm') estado = { focoLista: cartao, filtrosCrm: origem.filtrosCrm }
  } else if (rota.startsWith('/checklist/preencher/')) [to, rotulo] = ['/checklist', 'Voltar às rotinas']
  else if (rota.startsWith('/biblioteca/') || rota.startsWith('/admin/documento/')) [to, rotulo] = ['/biblioteca', 'Voltar à biblioteca']
  else if (rota.startsWith('/documento/') && rota.endsWith('/imprimir')) [to, rotulo] = [rota.slice(0, -'/imprimir'.length), 'Voltar ao documento']
  else if (rota.startsWith('/documento/')) {
    if (rotaOrigem === '/busca') [to, rotulo] = [lista, 'Voltar aos resultados']
    else if (rotaOrigem === '/biblioteca' || /^\/biblioteca\/[^/]+$/.test(rotaOrigem)) [to, rotulo] = [lista, 'Voltar à biblioteca']
    else [to, rotulo] = ['/biblioteca', 'Voltar à biblioteca']
  } else if (rota.startsWith('/manuais/estudo/')) [to, rotulo] = ['/manuais/trilha', 'Voltar à trilha']
  else if (rota.startsWith('/universidade/curso/')) {
    const curso = rota.split('/').slice(0, 4).join('/')
    return rota === curso ? { to: '/universidade', rotulo: 'Voltar aos cursos' } : { to: curso, rotulo: 'Voltar ao curso' }
  } else if (rota.startsWith('/certificado/')) [to, rotulo] = ['/meus-certificados', 'Voltar aos certificados']
  else if (rota.startsWith('/clientes/')) [to, rotulo] = ['/clientes', 'Voltar aos clientes']
  else if (rota.startsWith('/auditoria/')) [to, rotulo] = ['/auditoria', 'Voltar às auditorias']
  else if (rota.startsWith('/auditorias/')) [to, rotulo] = [gestorAuditoria ? '/auditoria' : '/auditorias', 'Voltar às auditorias']
  else if (rota.startsWith('/acompanhamento/unidade/')) [to, rotulo] = ['/acompanhamento', 'Voltar à visão da rede']
  else if (rota.startsWith('/franqueadora/unidade/')) [to, rotulo] = ['/franqueadora', 'Voltar às unidades']
  else if (rota.startsWith('/admin/trilhas/')) [to, rotulo] = ['/admin/trilhas', 'Voltar às trilhas']
  return { to, rotulo, estado }
}
