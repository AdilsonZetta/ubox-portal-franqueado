import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { abrirAncoraDocumento, Anexos, DocumentoView } from '../components/DocumentoView'
import { Aviso, Button, Carregando, LinkBotao, Selo } from '../components/ui'
import { listarVersoes, registrarAceite, registrarLeitura } from '../lib/api'
import { useAuth } from '../lib/auth'
import { mensagemErro } from '../lib/errors'
import { formatarData, rotuloExibicao, tipoExibicao } from '../lib/format'
import { leituraDaVersao } from '../lib/quiz'
import { usePortal } from '../lib/portal'
import { podeGerirTrilha } from '../lib/manuaisTrilha'
import { useVisao } from '../lib/visao'
import { useAcessoTrilha } from '../lib/useAcessoTrilha'
import { Lock } from 'lucide-react'
import { aplicarSumario } from '../lib/text'
import { cadeiaCategoria } from '../lib/trilha'
import type { VersaoDocumento } from '../types'

export function DocumentoPage() {
  const { id = '' } = useParams()
  return <DocumentoPorId key={id} id={id} />
}

function DocumentoPorId({ id }: { id: string }) {
  const imprimir = window.location.hash.includes('/imprimir')
  const { user } = useAuth()
  const { ehAdmin } = useVisao()
  const gestor = podeGerirTrilha(user, ehAdmin)
  const portal = usePortal()
  const documento = portal.documentos.find((item) => item.id === id)
  const [erro, setErro] = useState('')
  const [versoes, setVersoes] = useState<VersaoDocumento[]>([])
  const [ocupado, setOcupado] = useState(false)
  const trilhaAcesso = useAcessoTrilha()
  const acesso = trilhaAcesso.acesso(id)
  const liberadoPelaTrilha = !trilhaAcesso.carregando && acesso.liberado

  const titulo = liberadoPelaTrilha ? documento?.titulo : undefined
  useEffect(() => {
    if (!titulo) return
    const anterior = document.title
    document.title = `${titulo} · Portal Ubox`
    return () => { document.title = anterior }
  }, [titulo])

  useEffect(() => {
    if (!documento || !user || !liberadoPelaTrilha) return
    if (documento.status !== 'publicado') return
    if (leituraDaVersao(portal.leituras, user.uid, documento.id, documento.versao)) return
    void registrarLeitura(user, documento)
      .then(() => portal.atualizar())
      .catch(() => undefined)
  }, [documento?.id, documento?.versao, user?.uid, liberadoPelaTrilha])

  useEffect(() => {
    if (imprimir && liberadoPelaTrilha) {
      const timer = window.setTimeout(() => window.print(), 400)
      return () => window.clearTimeout(timer)
    }
  }, [imprimir, liberadoPelaTrilha])

  useEffect(() => {
    if (!gestor || !documento) return
    void listarVersoes(documento.id).then(setVersoes).catch(() => undefined)
  }, [gestor, documento?.id, documento?.versao])

  if (!user) return null
  if (portal.carregando && !documento) return <Carregando texto="Carregando documento…" />
  if (!documento) return (
    <div className="space-y-3">
      <Aviso tom="erro">
        {portal.erro || 'Documento indisponível para o seu usuário.'}
        {portal.erro ? <Button type="button" variant="ghost" onClick={() => void portal.atualizar()}>Tentar novamente</Button> : null}
      </Aviso>
      <LinkBotao to="/biblioteca">Voltar à biblioteca</LinkBotao>
    </div>
  )
  if (trilhaAcesso.carregando) return <Carregando texto="Carregando documento…" />
  if (!acesso.liberado) {
    return (
      <div className="mx-auto max-w-3xl space-y-3">
        <div className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-5">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
          <div>
            <h1 className="font-bold">{documento.titulo}</h1>
            <p className="mt-1 text-sm text-muted">Este manual faz parte da trilha e abre quando você concluir o manual anterior.</p>
            <Link to="/manuais/trilha" className="mt-3 inline-block text-sm font-semibold text-brand-dark hover:underline">Ir para a trilha de manuais</Link>
          </div>
        </div>
      </div>
    )
  }

  const trilha = cadeiaCategoria(portal.categorias, documento.categoriaId)
  const aceito = portal.aceites.some((aceite) => aceite.uid === user.uid && aceite.documentoId === documento.id && aceite.versao === documento.versao)
  const lido = leituraDaVersao(portal.leituras, user.uid, documento.id, documento.versao)

  async function aceitar() {
    if (!user || !documento) return
    setOcupado(true)
    setErro('')
    try {
      await registrarAceite(user, documento)
      await portal.atualizar()
    } catch (falha) {
      setErro(mensagemErro(falha))
    } finally {
      setOcupado(false)
    }
  }

  const sumario = documento.formato === 'html' ? { html: documento.conteudoHtml, itens: [] } : aplicarSumario(documento.conteudoHtml)
  const documentoLeitura = { ...documento, conteudoHtml: sumario.html }
  const interativo = documento.formato === 'html'

  return (
    <article className={imprimir ? 'folha mx-auto w-full max-w-[1200px]' : 'mx-auto w-full max-w-[1200px]'}>
      {imprimir ? <Link to={`/documento/${documento.id}`} className="no-print inline-flex min-h-11 items-center font-semibold text-brand-dark hover:underline">Voltar ao documento</Link> : null}
      <p className="no-print text-sm text-muted">
        <Link to="/biblioteca">Biblioteca</Link>
        {trilha.map((categoria) => (
          <span key={categoria.id}>
            {' / '}
            <Link to={`/biblioteca/${categoria.id}`}>{categoria.nome.replace(/^\d+\s*/, '')}</Link>
          </span>
        ))}
      </p>
      <header className="cabecalho-pagina mt-3">
        <div className="flex flex-wrap gap-2">
          <Selo>{rotuloExibicao(tipoExibicao(documento))}</Selo>
          <Selo tom="neutro">Versão {documento.versao}</Selo>
          {documento.leituraObrigatoria ? <Selo tom="marca">Leitura obrigatória</Selo> : null}
          {lido ? <Selo tom="lima">Lido</Selo> : null}
          {aceito ? <Selo tom="lima">Aceito</Selo> : null}
        </div>
        <h1 className="mt-3 text-3xl font-bold">{documento.titulo}</h1>
        <p className="mt-2 text-sm text-muted">
          Atualizado em {formatarData(documento.atualizadoEm)}
          {documento.atualizadoPorNome ? ` · ${documento.atualizadoPorNome}` : ''}
        </p>
      </header>
      {acesso.consulta ? (
        <div className="no-print mt-4">
          <Aviso>
            Consulta de procedimento: esta leitura não conta para a trilha. Para concluir o manual, siga a sequência da trilha.{' '}
            <Link to="/manuais/trilha" className="font-semibold text-brand-dark underline">Ver na trilha</Link>
          </Aviso>
        </div>
      ) : null}
      <div className="no-print mt-4 flex flex-wrap gap-2">
        <Link to={`/documento/${documento.id}/imprimir`} className="rounded-xl border border-line bg-surface px-3 py-2 text-sm font-semibold">
          Imprimir / PDF
        </Link>
        {acesso.naTrilha && !acesso.consulta ? (
          <Link to="/manuais/trilha" className="rounded-xl border border-line bg-surface px-3 py-2 text-sm font-semibold">Ver na trilha</Link>
        ) : null}
        {gestor ? (
          <Link to={`/admin/documento/${documento.id}`} className="rounded-xl border border-line bg-surface px-3 py-2 text-sm font-semibold">
            Editar
          </Link>
        ) : null}
      </div>
      <div className={interativo ? 'mt-6' : 'mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_220px]'}>
        <div className={interativo ? '' : 'folha rounded-3xl border border-line bg-surface p-5 shadow-sm md:p-8'}>
          <DocumentoView documento={documentoLeitura} />
          <Anexos anexos={documento.anexos} />
          <p className="mt-10 border-t border-line pt-4 text-xs text-muted">Documento controlado · Ubox Self Storage · versão {documento.versao}</p>
        </div>
        {sumario.itens.length ? (
          <aside className="no-print sticky top-6 hidden rounded-2xl border border-line bg-surface p-4 xl:block">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Sumário</p>
            <ol className="mt-3 space-y-2">
              {sumario.itens.map((item) => (
                <li key={item.id} style={{ paddingLeft: `${(item.nivel - 1) * 10}px` }}>
                  <a href={`#${item.id}`} onClick={abrirAncoraDocumento} className="text-sm text-ink/70 hover:text-brand">
                    {item.texto}
                  </a>
                </li>
              ))}
            </ol>
          </aside>
        ) : null}
      </div>
      {documento.leituraObrigatoria && documento.status === 'publicado' ? (
        <div className="no-print sticky bottom-20 mt-4 rounded-2xl border border-line bg-surface p-4 shadow-lg lg:bottom-4">
          {erro && !aceito ? <div className="mb-3" role="alert"><Aviso tom="erro">Falha ao registrar o aceite. {erro}</Aviso></div> : null}
          {aceito ? (
            <Aviso tom="ok">Você registrou “Li e concordo” nesta versão.</Aviso>
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm">Ao confirmar, gravamos seu nome, e-mail, a versão e o horário do servidor.</p>
              <Button onClick={() => void aceitar()} disabled={ocupado}>
                {ocupado ? 'Registrando aceite…' : erro ? 'Tentar registrar aceite novamente' : 'Li e concordo'}
              </Button>
            </div>
          )}
        </div>
      ) : null}
      {versoes.length ? (
        <section className="no-print mt-6">
          <h2 className="text-sm font-semibold">Versões</h2>
          <ul className="mt-2 text-sm text-ink/70">
            {versoes.map((versao) => (
              <li key={versao.id}>
                Versão {versao.versao} · {formatarData(versao.criadoEm)} · {versao.autorNome}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </article>
  )
}
