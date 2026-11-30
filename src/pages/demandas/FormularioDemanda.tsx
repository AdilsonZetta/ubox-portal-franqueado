import { useCallback, useEffect, useRef, useState } from 'react'
import { useBeforeUnload } from 'react-router-dom'
import { Aviso, Button, Campo, inputClass } from '../../components/ui'
import { AREAS, type Area } from '../../data/areas'
import { PRIORIDADES_DEMANDA, prazoDeFormulario, type DadosDemanda, type Demanda, type PrioridadeDemanda } from '../../lib/demandas'
import { criarDemandaUnidades, listarPessoasUnidades, salvarDemanda, type PessoaRede, type UnidadeDemanda } from '../../lib/demandasSupabase'
import { mensagemErro } from '../../lib/errors'
import { acaoDemandaClass, EstadoConsulta, PainelDemanda, type ConsultaDemandas, useConsultaDemandas } from './partes'

import { lerRascunhoDemanda, limparRascunhoDemanda, salvarRascunhoDemanda, type RascunhoDemanda } from './rascunhoDemanda'
import { OpcaoPessoa, PessoasDasUnidades, SelecionarUnidades } from './DestinatariosDemanda'

const nova: DadosDemanda = { titulo: '', descricao: '', area: null, prioridade: 'media', prazo: null, anexos: [], responsaveis: [] }

export function FormularioDemanda({ demanda, uid, pessoas, unidades, fechar, aoSalvar }: {
  demanda?: Demanda; uid: string; pessoas: ConsultaDemandas<PessoaRede[]>; unidades: ConsultaDemandas<UnidadeDemanda[]>
  fechar: () => void; aoSalvar: (id: string | null, totalUnidades?: number) => void
}) {
  const [inicial] = useState<RascunhoDemanda>(() => {
    const dados = demanda ? {
      titulo: demanda.titulo, descricao: demanda.descricao, area: demanda.area, prioridade: demanda.prioridade,
      prazo: demanda.prazo, anexos: demanda.anexos, responsaveis: demanda.responsaveis,
    } : nova
    return {
      dados, prazoTexto: dados.prazo?.split('-').reverse().join('/') ?? '', destino: demanda?.destino ?? 'interna',
      selecionadas: demanda?.unidadeId ? [demanda.unidadeId] : [], pessoasMarcadas: {},
    }
  })
  const [rascunho] = useState(() => lerRascunhoDemanda(uid, demanda?.id))
  const origem = rascunho ?? inicial
  const [dados, setDados] = useState(origem.dados)
  const [erro, setErro] = useState('')
  const [prazoTexto, setPrazoTexto] = useState(origem.prazoTexto)
  const [erroPrazo, setErroPrazo] = useState(false)
  const prazoRef = useRef<HTMLInputElement>(null)
  const [ocupado, setOcupado] = useState(false)
  const emCurso = useRef(false)
  const [destino, setDestino] = useState(origem.destino)
  const [selecionadas, setSelecionadas] = useState(origem.selecionadas)
  const [pessoasMarcadas, setPessoasMarcadas] = useState(origem.pessoasMarcadas)
  const [confirmarSaida, setConfirmarSaida] = useState(false)
  const continuar = useRef<HTMLButtonElement>(null)
  const atual = { dados, prazoTexto, destino, selecionadas, pessoasMarcadas }
  const alterado = JSON.stringify(atual) !== JSON.stringify(inicial)
  useBeforeUnload(useCallback((evento) => {
    if (alterado && !emCurso.current) evento.preventDefault()
  }, [alterado]))
  const recuperavel = useRef<{ atual: RascunhoDemanda; alterado: boolean } | null>(null)

  useEffect(() => {
    recuperavel.current = { atual: { dados, prazoTexto, destino, selecionadas, pessoasMarcadas }, alterado }
  }, [dados, prazoTexto, destino, selecionadas, pessoasMarcadas, alterado])

  useEffect(() => () => {
    const pendente = recuperavel.current
    if (!pendente) return
    if (pendente.alterado) salvarRascunhoDemanda(uid, demanda?.id, pendente.atual)
    else limparRascunhoDemanda(uid, demanda?.id)
  }, [uid, demanda?.id])

  useEffect(() => {
    if (confirmarSaida) continuar.current?.focus()
  }, [confirmarSaida])

  function pedirSaida() {
    if (confirmarSaida) setConfirmarSaida(false)
    else if (alterado) setConfirmarSaida(true)
    else descartar()
  }

  function descartar() {
    recuperavel.current = null
    limparRascunhoDemanda(uid, demanda?.id)
    fechar()
  }

  function guardarRascunho() {
    if (!salvarRascunhoDemanda(uid, demanda?.id, atual)) {
      setErro('Não foi possível guardar o rascunho nesta aba. Continue editando e tente novamente.')
      return
    }
    recuperavel.current = null
    fechar()
  }

  const paraUnidades = destino === 'unidade'
  const consultar = useCallback(() => listarPessoasUnidades(selecionadas), [selecionadas])
  const pessoasUnidade = useConsultaDemandas(consultar)
  const unidadesEscolhidas = demanda?.unidadeId
    ? [{ id: demanda.unidadeId, nome: demanda.unidadeNome ?? 'Unidade' }]
    : unidades.dados?.filter((u) => selecionadas.includes(u.id)) ?? []
  const idsUnidade = demanda ? dados.responsaveis : Object.keys(pessoasMarcadas)
  const podeValidar = Boolean(pessoas.dados && (!paraUnidades || pessoasUnidade.dados))
  const indisponiveis = podeValidar ? dados.responsaveis.filter((id) =>
    !pessoas.dados?.some((p) => p.id === id) && (!paraUnidades || !pessoasUnidade.dados?.some((p) => p.id === id))) : []

  function alternarResponsavel(id: string) {
    alterar('responsaveis', dados.responsaveis.includes(id)
      ? dados.responsaveis.filter((pessoa) => pessoa !== id)
      : [...dados.responsaveis, id])
  }

  function alternarUnidade(id: string) {
    if (selecionadas.includes(id)) {
      setSelecionadas(selecionadas.filter((unidade) => unidade !== id))
      setPessoasMarcadas(Object.fromEntries(Object.entries(pessoasMarcadas).filter(([, unidade]) => unidade !== id)))
    } else {
      setSelecionadas([...selecionadas, id])
    }
  }

  function alterar<K extends keyof DadosDemanda>(campo: K, valor: DadosDemanda[K]) {
    setDados((anterior) => ({ ...anterior, [campo]: valor }))
  }

  function alterarAnexo(indice: number, campo: 'nome' | 'url', valor: string) {
    alterar('anexos', dados.anexos.map((anexo, i) => i === indice ? { ...anexo, [campo]: valor } : anexo))
  }

  return (
    <PainelDemanda titulo={demanda ? 'Editar demanda' : 'Nova demanda'} fechar={pedirSaida} ocupado={ocupado}>
      {confirmarSaida ? (
        <div className="mb-4 space-y-3 rounded-2xl border border-line bg-paper p-4" role="group" aria-label="Alterações pendentes">
          <p className="font-semibold">O que você quer fazer com as alterações?</p>
          <p className="text-sm text-muted">O rascunho pode ser retomado enquanto esta aba estiver aberta.</p>
          <div className="flex flex-wrap gap-2">
            <button ref={continuar} type="button" className="min-h-11 rounded-xl border border-line bg-surface px-3 font-semibold"
              onClick={() => setConfirmarSaida(false)}>Continuar editando</button>
            <Button type="button" variant="danger" onClick={descartar}>Descartar alterações</Button>
            <Button type="button" variant="secondary" onClick={guardarRascunho}>Salvar rascunho</Button>
          </div>
        </div>
      ) : rascunho ? <p role="status" className="mb-3 text-sm text-muted">Rascunho retomado nesta aba.</p> : null}
      {erro ? <Aviso tom="erro"><span role="alert">{erro}</span></Aviso> : null}
      <form autoComplete="off" onSubmit={async (e) => {
        e.preventDefault()
        if (emCurso.current) return
        if (dados.titulo.trim().length < 2) {
          setErro('Informe um título com pelo menos 2 caracteres.')
          return
        }
        if (paraUnidades && !selecionadas.length) {
          setErro('Selecione pelo menos uma unidade.')
          return
        }
        if (!paraUnidades && !dados.area && !dados.responsaveis.length) {
          setErro('Escolha uma área ou pelo menos uma pessoa responsável.')
          return
        }
        const prazo = prazoDeFormulario(prazoTexto)
        if (prazoTexto.trim() && !prazo) {
          setErroPrazo(true)
          prazoRef.current?.focus()
          return
        }
        const anexos = dados.anexos.map(({ nome, url }) => ({ nome: nome.trim(), url: url.trim() }))
        if (anexos.some(({ nome, url }) => !nome || !/^https:\/\/[^\s]+$/.test(url))) {
          setErro('Preencha o nome e um endereço HTTPS para cada link.')
          return
        }
        emCurso.current = true
        setOcupado(true)
        setErro('')
        try {
          if (paraUnidades && !demanda) {
            await criarDemandaUnidades({ ...dados, prazo, anexos }, selecionadas, idsUnidade)
            recuperavel.current = null
            limparRascunhoDemanda(uid)
            aoSalvar(null, selecionadas.length)
          } else {
            const id = await salvarDemanda({ ...dados, prazo, anexos }, demanda?.id)
            recuperavel.current = null
            limparRascunhoDemanda(uid, demanda?.id)
            aoSalvar(demanda?.id ?? String(id))
          }
        } catch (falha) {
          setErro(mensagemErro(falha))
        } finally {
          emCurso.current = false
          setOcupado(false)
        }
      }}>
        <fieldset disabled={ocupado || confirmarSaida} className="space-y-4">
          {!demanda ? <fieldset className="grid gap-2 sm:grid-cols-2">
            <legend className="mb-2 text-sm font-bold">Destino</legend>
            {([['interna', 'Interna (equipe da franqueadora)'], ['unidade', 'Para unidades']] as const).map(([valor, nome]) =>
              <Button key={valor} type="button" className="w-full justify-center border border-line" variant={destino === valor ? 'secondary' : 'ghost'} aria-pressed={destino === valor}
                onClick={() => { setDestino(valor); setErro('') }}>{nome}</Button>)}
          </fieldset> : null}
          {paraUnidades && !demanda ? <SelecionarUnidades consulta={unidades} selecionadas={selecionadas} alternar={alternarUnidade} /> : null}
          {paraUnidades && selecionadas.length ? <PessoasDasUnidades consulta={pessoasUnidade} unidades={unidadesEscolhidas}
            ids={idsUnidade} alternar={(pessoa) => {
              if (demanda) {
                alternarResponsavel(pessoa.id)
              } else {
                const proximo = { ...pessoasMarcadas }
                if (proximo[pessoa.id]) delete proximo[pessoa.id]
                else proximo[pessoa.id] = pessoa.unidade_id
                setPessoasMarcadas(proximo)
              }
            }} /> : null}
          <Campo label="Título"><input name="titulo" className={inputClass} value={dados.titulo} required minLength={2} maxLength={140}
            onChange={(e) => alterar('titulo', e.target.value)} /></Campo>
          <Campo label="Descrição"><textarea name="descricao" className={inputClass} value={dados.descricao} rows={4} maxLength={6000}
            onChange={(e) => alterar('descricao', e.target.value)} /></Campo>
          <div className="grid gap-3 sm:grid-cols-3">
            <Campo label="Área">
              <select name="area" className={inputClass} value={dados.area ?? ''} onChange={(e) => alterar('area', (e.target.value || null) as Area | null)}>
                <option value="">Sem área</option>
                {Object.entries(AREAS).map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}
              </select>
            </Campo>
            <Campo label="Prioridade">
              <select name="prioridade" className={inputClass} value={dados.prioridade} onChange={(e) => alterar('prioridade', e.target.value as PrioridadeDemanda)}>
                {Object.entries(PRIORIDADES_DEMANDA).map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}
              </select>
            </Campo>
            <div>
              <Campo label="Prazo"><input ref={prazoRef} name="prazo" className={inputClass} inputMode="numeric"
                placeholder="DD/MM/AAAA" maxLength={10} value={prazoTexto} aria-invalid={erroPrazo || undefined}
                aria-describedby={erroPrazo ? 'demanda-prazo-erro' : undefined} onChange={(evento) => {
                  const digitos = evento.target.value.replace(/\D/g, '')
                  setPrazoTexto([digitos.slice(0, 2), digitos.slice(2, 4), digitos.slice(4, 8)].filter(Boolean).join('/'))
                  setErroPrazo(false)
                }} /></Campo>
              {erroPrazo ? <p id="demanda-prazo-erro" role="alert" className="text-sm text-red-800">Informe uma data válida no formato DD/MM/AAAA.</p> : null}
            </div>
          </div>

          <fieldset className="space-y-2 rounded-xl border border-line p-3">
            <legend className="px-1 text-sm font-bold">{paraUnidades ? 'Acompanhamento na franqueadora' : 'Pessoas responsáveis'}</legend>
            <p className="text-sm text-muted">{paraUnidades ? 'Selecione quem vai acompanhar a demanda na franqueadora, se necessário.' : 'Escolha pelo menos uma pessoa ou vincule a demanda a uma área.'}</p>
            {pessoas.erro || !pessoas.dados ? (
              <EstadoConsulta {...pessoas} texto="Carregando pessoas…" falha="Não foi possível carregar as pessoas da franqueadora." />
            ) : pessoas.dados.length === 0 ? <p className="text-sm text-muted">{paraUnidades ? 'Nenhuma pessoa ativa para acompanhar.' : 'Nenhuma pessoa ativa. Escolha uma área para continuar.'}</p> : (
              <div className="grid max-h-56 gap-1 overflow-y-auto sm:grid-cols-2">
                {pessoas.dados.map((pessoa) => (
                  <OpcaoPessoa key={pessoa.id} nome={pessoa.nome} detalhe={pessoa.area ? AREAS[pessoa.area] : 'Sem área'}
                    marcado={dados.responsaveis.includes(pessoa.id)} alternar={() => alternarResponsavel(pessoa.id)} />
                ))}
              </div>
            )}
            {indisponiveis.length ? (
              <Aviso>Há pessoas responsáveis que já não estão ativas.
                <Button type="button" variant="ghost" onClick={() => alterar('responsaveis', dados.responsaveis.filter((id) => !indisponiveis.includes(id)))}>
                  Remover pessoas indisponíveis
                </Button>
              </Aviso>
            ) : null}
          </fieldset>

          <fieldset className="space-y-3 rounded-xl border border-line p-3">
            <legend className="px-1 text-sm font-bold">Links e anexos</legend>
            <p className="text-sm text-muted">Adicione até 8 links HTTPS.</p>
            {dados.anexos.map((anexo, indice) => (
              <div key={indice} className="grid items-end gap-2 rounded-lg bg-paper p-2 sm:grid-cols-[1fr_1fr_auto]">
                <Campo label={`Nome do link ${indice + 1}`}><input name={`nome-link-${indice}`} className={inputClass} required maxLength={80}
                  value={anexo.nome} onChange={(e) => alterarAnexo(indice, 'nome', e.target.value)} /></Campo>
                <Campo label={`URL do link ${indice + 1}`}><input name={`url-link-${indice}`} className={inputClass} type="url" required
                  maxLength={500} value={anexo.url} onChange={(e) => alterarAnexo(indice, 'url', e.target.value)} /></Campo>
                <Button type="button" variant="ghost" aria-label={`Remover link ${indice + 1}`}
                  onClick={() => alterar('anexos', dados.anexos.filter((_, i) => i !== indice))}>Remover</Button>
              </div>
            ))}
            <Button type="button" variant="secondary" disabled={dados.anexos.length >= 8}
              onClick={() => alterar('anexos', [...dados.anexos, { nome: '', url: '' }])}>Adicionar link</Button>
          </fieldset>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="ghost" onClick={pedirSaida}>Cancelar</Button>
            {alterado && !confirmarSaida ? <Button type="button" variant="secondary" onClick={guardarRascunho}>Salvar rascunho</Button> : null}
            <Button type="submit" className={acaoDemandaClass} disabled={Boolean(indisponiveis.length) || (paraUnidades && selecionadas.length > 0 && !pessoasUnidade.dados)}>
              {ocupado ? 'Salvando…' : demanda ? 'Salvar alterações' : paraUnidades ? 'Enviar demanda' : 'Criar demanda'}
            </Button>
          </div>
        </fieldset>
      </form>
    </PainelDemanda>
  )
}
