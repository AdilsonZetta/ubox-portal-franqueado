import { useEffect, useState } from 'react'
import { ScanLine } from 'lucide-react'
import { Navigate } from 'react-router-dom'
import { Aviso, Button, Campo, Carregando, inputClass, Selo, Vazio } from '../components/ui'
import { useAuth } from '../lib/auth'
import { BACKEND } from '../lib/backend'
import { listarUnidades } from '../lib/gestao'
import { podeModulo } from '../lib/modulosAcesso'
import { useVisao } from '../lib/visao'
import { ConfiguracaoAsaas } from './ConfiguracaoAsaas'
import { PrepararFacial } from './PrepararFacial'
import { ConfiguracoesUnidade, type Configuracao } from './acesso/ConfiguracoesUnidade'
import { chamarAcesso, mensagemAcesso } from './acesso/api'
import { ListaAcessos } from './acesso/ListaAcessos'

function SelecionarUnidade({ unidade, escolher }: { unidade: string; escolher: (id: string) => void }) {
  const [unidades, setUnidades] = useState<{ id: string; nome: string }[] | null>(null)
  const [tentativa, setTentativa] = useState(0)
  const [falha, setFalha] = useState(false)

  useEffect(() => {
    let vigente = true
    void listarUnidades()
      .then(lista => { if (vigente) setUnidades(lista.filter(item => item.ativo)) })
      .catch(() => { if (vigente) setFalha(true) })
    return () => { vigente = false }
  }, [tentativa])

  if (falha) return <div className="space-y-2">
    <Aviso tom="erro">Não foi possível carregar as unidades.</Aviso>
    <Button variant="secondary" onClick={() => { setFalha(false); setTentativa(atual => atual + 1) }}>Tentar novamente</Button>
  </div>
  if (!unidades) return <Carregando texto="Carregando unidades…" />
  if (!unidades.length) return <Vazio titulo="Nenhuma unidade ativa" texto="Ative uma unidade para gerenciar seus acessos." />
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 sm:p-6">
      <Campo label="Unidade">
        <select className={inputClass} value={unidade} onChange={evento => escolher(evento.target.value)}>
          <option value="">Selecione uma unidade</option>
          {unidades.map(item => <option key={item.id} value={item.id}>{item.nome}</option>)}
        </select>
      </Campo>
    </div>
  )
}

function AcessoDaUnidade({ unidade }: { unidade: string }) {
  const [configurando, setConfigurando] = useState(false)
  const [config, setConfig] = useState<Configuracao | null>(null)
  const [erro, setErro] = useState('')
  const [tentativa, setTentativa] = useState(0)
  const [asaasValidado, setAsaasValidado] = useState(false)
  const [revisao, setRevisao] = useState(0)
  useEffect(() => {
    const controlador = new AbortController()
    void chamarAcesso<Configuracao>('acesso-inteligente', 'ler_configuracao', { unidade_id: unidade }, controlador.signal)
      .then((dados) => { if (!controlador.signal.aborted) setConfig(dados) })
      .catch((falha) => { if (!controlador.signal.aborted) setErro(mensagemAcesso(falha)) })
    return () => controlador.abort()
  }, [unidade, tentativa])

  return (
    <>
      <section className="space-y-3 rounded-2xl border border-line bg-surface p-4 sm:p-6" aria-labelledby="estado-integracoes">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="estado-integracoes" tabIndex={-1} className="text-lg font-semibold">Integrações da unidade</h2>
          <Button type="button" variant="secondary" aria-expanded={configurando} aria-controls="configuracoes-acesso"
            onClick={() => setConfigurando((atual) => !atual)}>{configurando ? 'Fechar configurações' : 'Abrir configurações'}</Button>
        </header>
        {erro ? <Aviso tom="erro">{erro} <Button variant="ghost" onClick={() => {
          setErro('')
          setTentativa((atual) => atual + 1)
        }}>Tentar novamente</Button></Aviso> : !config ? <Carregando texto="Consultando integrações…" /> : (
          <dl className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1 rounded-xl border border-line p-3">
              <dt className="font-semibold">Asaas</dt>
              <dd><Selo tom={asaasValidado ? 'lima' : 'neutro'}>{asaasValidado ? 'Conexão validada'
                : config.asaas_ambiente ? 'Configuração salva' : 'Sem chave própria'}</Selo></dd>
              <dd className="text-sm text-muted">{asaasValidado ? 'A conexão foi confirmada nesta sessão.' : config.asaas_ambiente ? 'Teste a conexão nas configurações antes de sincronizar.'
                : 'Configure a conta da unidade para consultar as cobranças de clientes vinculados.'}</dd>
            </div>
            <div className="space-y-1 rounded-xl border border-line p-3">
              <dt className="font-semibold">Hikvision</dt>
              <dd className="flex flex-wrap gap-2">{config.hikvision_tipo ? <Selo>Configuração salva</Selo> : null}
                <Selo tom="alerta">Terminal indisponível</Selo></dd>
              <dd className="text-sm text-muted">As fotos podem ser recebidas no portal. O envio ao terminal ainda está em preparação.</dd>
            </div>
          </dl>
        )}
        <div id="configuracoes-acesso" hidden={!configurando}>
          {configurando && config ? <ConfiguracoesUnidade unidade={unidade} config={config} setConfig={setConfig}
            aoAlterarStatus={() => setRevisao((atual) => atual + 1)} aoValidarAsaas={setAsaasValidado} /> : null}
        </div>
      </section>
      <ListaAcessos unidade={unidade} revisao={revisao} abrirConfiguracoes={() => {
        setConfigurando(true)
        document.getElementById('estado-integracoes')?.focus()
      }} />
    </>
  )
}

export function ControleAcessoPage() {
  const { user } = useAuth()
  const { comoFranqueado, simulado } = useVisao()
  const [selecionada, setSelecionada] = useState('')
  const admin = user?.papel === 'admin'
  const adminRede = admin && !comoFranqueado
  const unidade = adminRede ? selecionada : (comoFranqueado ? simulado : user)?.unidadeId
  const equipe = user?.papel === 'franqueado' || user?.papel === 'equipe_franqueado'
  if (!user?.ativo || user.recusado || (!admin && (!equipe || !podeModulo(user, 'acesso', false)))) {
    return <Navigate to="/" replace />
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <header className="flex items-start gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-lime-tint text-lime-dark">
          <ScanLine className="size-6" aria-hidden="true" />
        </span>
        <div className="min-w-0 space-y-2">
          <h1 className="text-balance text-2xl font-bold sm:text-3xl">Controle de Acesso Inteligente</h1>
          <p className="text-sm text-muted">Cobranças, tolerância e liberações de acesso por unidade.</p>
        </div>
      </header>
      {BACKEND !== 'supabase' ? (
        <Aviso>Este módulo está disponível apenas no ambiente Supabase.</Aviso>
      ) : (
        <>
          {adminRede && <SelecionarUnidade unidade={selecionada} escolher={setSelecionada} />}
          {unidade ? <AcessoDaUnidade key={unidade} unidade={unidade} /> : <Aviso>Selecione uma unidade para gerenciar clientes e configurações.</Aviso>}
          {adminRede && (
            <details className="rounded-2xl border border-line bg-surface p-4 sm:p-6">
              <summary className="cursor-pointer font-semibold">Ferramentas da administração da rede</summary>
              <div className="mt-4 space-y-4">
                <ConfiguracaoAsaas />
                <PrepararFacial />
              </div>
            </details>
          )}
        </>
      )}
    </div>
  )
}
