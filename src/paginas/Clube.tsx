import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useAcoes } from '../componentes/Acoes'
import { useAviso } from '../componentes/Avisos'
import { Alerta, Botao, CabecalhoTela, Campo, Progresso } from '../componentes/Basicos'
import { Capa } from '../componentes/Capa'
import { IconeLapis, IconeMais, IconeSortear } from '../componentes/Icones'
import { IndicarLivro } from '../componentes/IndicarLivro'
import { Painel } from '../componentes/Painel'
import { SorteioClube } from '../componentes/SorteioClube'
import { copiarCapaDoClube, descreverPagina, explicarErroDoClube, fichaDoClube, linkDoConvite, mesmoLivro, minhaPagina, mostrarConvite, quemIndicou, quemParticipa, separar, useAcoesDoClube, useClube, type Clube, type LivroDoClube, type Situacao } from '../dados/clube'
import { useBiblioteca, usePerfil, useSalvarPerfil } from '../dados/consultas'
import { montarOperacao } from '../dados/ficha'
import { formatarData, paraISO } from '../lib/datas'
import { explicarErro } from '../lib/erros'
import { montarSagas } from '../lib/jornada'
import { formatarNumero } from '../lib/numeros'
import { useRascunho } from '../lib/rascunho'
import { useUsuaria } from '../lib/sessao'
import { DEMO, NOME_APP } from '../lib/supabase'
import { Abas, GRADE } from './Estante'

const explicar = (e: unknown) => explicarErroDoClube(e) ?? explicarErro(e)

export function ClubeDoLivro() {
  const { itens } = useBiblioteca()
  const { data: clube, isPending, isError, error, refetch } = useClube(true)
  return (
    <>
      <CabecalhoTela titulo="Estante" />
      <Abas aberta="clube" sagas={montarSagas(itens).length > 0} />
      {DEMO ? <p className="text-lg">O clube do livro não funciona na demonstração, porque precisa de duas contas.</p>
        : clube ? <Aberto key={clube.id} clube={clube} />
        : isPending ? <div role="status" className={`${GRADE} respirar gap-4 sm:gap-6`}><span className="sr-only">Abrindo o clube</span>{[0, 1, 2].map((i) => <span key={i} className="aspect-2/3 rounded-[4px] bg-linha" />)}</div>
        : isError && clube === undefined ? <div className="grid justify-items-start gap-4"><Alerta>{explicar(error)}</Alerta><Botao onClick={() => refetch()}>Tentar de novo</Botao></div>
        : <SemClube />}
    </>
  )
}

// ───────────── Antes de ter um clube ─────────────

function SemClube() {
  const [params] = useSearchParams()
  const avisar = useAviso()
  const { data: perfil } = usePerfil()
  const { salvar: salvarPerfil } = useSalvarPerfil()
  const { criar, entrar } = useAcoesDoClube()
  const recebido = params.get('convite') ?? ''
  const [convite, setConvite] = useState(recebido)
  const [nome, setNome] = useState('Clube do livro')
  const [apelido, setApelido] = useState('')
  const [erro, setErro] = useState<{ onde: 'criar' | 'entrar'; texto: string } | null>(null)
  const [fazendo, setFazendo] = useState<'criar' | 'entrar' | null>(null)

  async function enviar(onde: 'criar' | 'entrar') {
    if (fazendo) return
    if (onde === 'criar' ? !nome.trim() : !convite.trim()) return setErro({ onde, texto: onde === 'criar' ? 'Dê um nome ao clube.' : 'Cole o código que você recebeu.' })
    setErro(null)
    setFazendo(onde)
    try {
      await (onde === 'criar' ? criar(nome.trim()) : entrar(convite))
      // Depois de entrar, para um código errado não mexer no perfil.
      if (apelido.trim()) await salvarPerfil({ nome: apelido.trim() }).catch(() => {})
      avisar(onde === 'criar' ? 'Clube criado. Agora convide sua amiga.' : 'Você entrou no clube.')
    } catch (e) {
      setErro({ onde, texto: explicar(e) })
      setFazendo(null)
    }
  }
  const campoNome = perfil !== undefined && !perfil?.nome && <Campo rotulo="Como você quer aparecer no clube?" ajuda="Seu nome ou apelido." autoComplete="given-name" maxLength={60} value={apelido} aoMudar={setApelido} />
  const formEntrar = (
    <Quadro key="entrar" titulo={recebido ? 'Você foi convidada' : 'Recebi um convite'} aoEnviar={() => enviar('entrar')}>
      <Campo rotulo="Código do convite" placeholder="Ex.: 3F9A2-C71B0" autoComplete="off" autoCapitalize="characters" spellCheck={false} value={convite} aoMudar={setConvite} />
      {recebido && campoNome}
      {erro?.onde === 'entrar' && <Alerta>{erro.texto}</Alerta>}
      <Botao type="submit" tipo={recebido ? 'principal' : 'contorno'} ocupado={!!fazendo}>{fazendo === 'entrar' ? 'Entrando…' : 'Entrar no clube'}</Botao>
    </Quadro>
  )
  const formCriar = (
    <Quadro key="criar" titulo="Criar um clube" aoEnviar={() => enviar('criar')}>
      <Campo rotulo="Nome do clube" autoComplete="off" maxLength={60} value={nome} aoMudar={setNome} />
      {!recebido && campoNome}
      {erro?.onde === 'criar' && <Alerta>{erro.texto}</Alerta>}
      <Botao type="submit" tipo={recebido ? 'contorno' : 'principal'} ocupado={!!fazendo}>{fazendo === 'criar' ? 'Criando…' : 'Criar clube'}</Botao>
    </Quadro>
  )
  return (
    <>
      <h2 className="text-3xl lg:text-4xl">Uma estante para ler em companhia</h2>
      <p className="mt-2.5 mb-7 max-w-[60ch] text-lg text-suave">Cada uma coloca os livros que quer ler, e o sorteio escolhe o próximo. O clube vê esta estante e a página em que você está no livro sorteado. O resto do seu diário continua só seu.</p>
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start lg:gap-7">{recebido ? [formEntrar, formCriar] : [formCriar, formEntrar]}</div>
    </>
  )
}
const Quadro = ({ titulo, aoEnviar, children }: { titulo: string; aoEnviar(): void; children: ReactNode }) => (
  <form noValidate onSubmit={(e) => { e.preventDefault(); aoEnviar() }} className="grid gap-4 rounded-3xl bg-cartao p-6 sm:p-7"><h3 className="text-2xl">{titulo}</h3>{children}</form>
)

// ───────────── O clube ─────────────

function Aberto({ clube }: { clube: Clube }) {
  const { id: eu } = useUsuaria()
  const [params, setParams] = useSearchParams()
  const avisar = useAviso()
  const { mover, tirar } = useAcoesDoClube()
  const comecar = useComecar()
  const [painel, setPainel] = useState<'indicar' | 'convidar' | 'ajustar' | 'sortear' | 'livro' | null>(null)
  const [vendo, setVendo] = useState<string | null>(null)
  const fechar = () => setPainel(null)
  const { atual, indicados, lidos } = separar(clube.livros)
  const sozinha = clube.membros.length < 2
  const livro = clube.livros.find((l) => l.id === vendo)
  const abrirLivro = (id: string) => { setVendo(id); setPainel('livro') }
  const convite = params.get('convite')
  const jaAceito = convite?.toUpperCase() === clube.convite
  useEffect(() => { if (jaAceito) setParams({}, { replace: true }) }, [jaAceito, setParams])

  async function mudar(l: LivroDoClube, para: Situacao, aviso: string) {
    fechar()
    const antes = l.situacao
    try {
      await mover(l.id, para)
      avisar(aviso, { rotulo: 'Desfazer', fazer: () => void mover(l.id, antes).catch((e) => avisar(explicar(e))) })
    } catch (e) {
      avisar(explicar(e))
    }
  }
  async function remover(l: LivroDoClube) {
    fechar()
    try {
      await tirar(l)
      avisar(`“${l.titulo}” saiu do sorteio.`)
    } catch (e) {
      avisar(explicar(e))
    }
  }

  return (
    <>
      {convite && !jaAceito && <div className="mb-6 grid justify-items-start gap-2 rounded-2xl bg-faixa px-5 py-4"><p>Você já participa de um clube. Para aceitar o outro convite, saia deste primeiro.</p><Botao tipo="leve" className="-ml-2" onClick={() => setParams({}, { replace: true })}>Entendi</Botao></div>}
      <div className="mb-6 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-3xl break-words lg:text-4xl">{clube.nome}</h2>
          <p className="mt-1.5 text-lg text-suave">{quemParticipa(clube.membros, eu)}</p>
        </div>
        <button type="button" onClick={() => setPainel('ajustar')} aria-label="Ajustar o clube" className="grid size-11 shrink-0 place-items-center rounded-full bg-cartao text-titulo hover:bg-faixa"><IconeLapis className="size-5" /></button>
      </div>
      {sozinha && (
        <section className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-4 rounded-3xl bg-cartao p-6">
          <p className="max-w-[46ch] text-lg">Convide sua amiga para as duas colocarem livros aqui.</p>
          <Botao onClick={() => setPainel('convidar')}>Convidar</Botao>
        </section>
      )}

      {atual ? (
        <section aria-labelledby="lendo-clube" className="mb-10 rounded-3xl bg-faixa p-5 sm:p-7">
          <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-x-5 gap-y-6 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-x-8">
            <Capa key={atual.id} livro={atual} className="chegada w-full sm:row-span-2" />
            <div className="self-center sm:self-end">
              <h3 id="lendo-clube" className="font-sans! text-base font-semibold text-suave!">O clube está lendo</h3>
              <p className={`mt-1 font-serif leading-tight break-words hyphens-auto text-titulo sm:text-4xl ${atual.titulo.length > 28 ? 'text-xl' : 'text-[1.75rem]'}`}>{atual.titulo}</p>
              <p className="mt-2">{atual.autores.join(', ')}</p>
              <p className="mt-1 text-sm text-suave">{[quemIndicou(atual, clube.membros, eu) && `Indicado por ${quemIndicou(atual, clube.membros, eu)}`, atual.sorteado_em && `sorteado em ${formatarData(atual.sorteado_em)}`].filter(Boolean).join(', ')}</p>
            </div>
            <div className="col-span-2 grid gap-2 sm:col-span-1 sm:col-start-2 sm:flex sm:flex-wrap sm:items-start">
              <BotaoDiario livro={atual} comecar={comecar} />
              <Botao tipo="contorno" onClick={() => mudar(atual, 'lido', `“${atual.titulo}” foi para os lidos do clube.`)}>Já lemos</Botao>
              <Botao tipo="leve" onClick={() => mudar(atual, 'indicado', `“${atual.titulo}” voltou para o sorteio.`)}>Devolver para o sorteio</Botao>
            </div>
          </div>
          {!sozinha && <OndeCadaUmaEsta clube={clube} titulo={atual.titulo} />}
        </section>
      ) : indicados.length > 0 && (
        <section aria-labelledby="sortear-clube" className="mb-10 grid items-center gap-x-10 gap-y-6 rounded-3xl bg-faixa p-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:p-8">
          <Leque livros={indicados} />
          <div className="grid justify-items-start gap-4 sm:row-start-1">
            <div>
              <h3 id="sortear-clube" className="text-3xl">Qual vai ser o próximo?</h3>
              <p className="mt-2 text-lg text-suave">{indicados.length === 1 ? 'Um livro espera o sorteio.' : `${formatarNumero(indicados.length)} livros esperam o sorteio. Todos têm a mesma chance.`}</p>
            </div>
            <Botao onClick={() => setPainel('sortear')}><IconeSortear className="size-5" /> Sortear</Botao>
          </div>
        </section>
      )}

      <section aria-labelledby="fila-clube" className="mb-12">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
          <h3 id="fila-clube" className="text-2xl sm:text-3xl">Queremos ler</h3>
          {indicados.length > 0 && <Botao tipo={atual ? 'principal' : 'contorno'} className="px-5" onClick={() => setPainel('indicar')}><IconeMais className="size-5" /> Colocar um livro</Botao>}
        </div>
        {indicados.length ? <Prateleira livros={indicados} clube={clube} abrir={abrirLivro} /> : (
          <div>
            <div className="grid grid-cols-3 items-end gap-4 px-2 sm:grid-cols-4 lg:grid-cols-6 lg:gap-8 lg:px-5">
              <button type="button" onClick={() => setPainel('indicar')} className="grid aspect-2/3 place-content-center justify-items-center gap-2 rounded-t-md bg-acao-forte p-2 text-center text-sobre-acao shadow-flutua transition hover:-translate-y-1"><IconeMais className="size-7" /><span className="font-serif text-lg leading-tight">Colocar um livro</span></button>
              {[1, 2, 3].map((i) => <span key={i} aria-hidden="true" className={`aspect-2/3 rounded-t-md border-2 border-b-0 border-dashed border-linha bg-cartao/60 ${i > 2 ? 'max-sm:hidden' : ''}`} />)}
            </div>
            <div aria-hidden="true" className="h-3 rounded-sm bg-apoio shadow-flutua" />
          </div>
        )}
      </section>

      {lidos.length > 0 && <section aria-labelledby="lidos-clube"><h3 id="lidos-clube" className="mb-5 text-2xl sm:text-3xl">Já lemos</h3><Prateleira livros={lidos} clube={clube} abrir={abrirLivro} /></section>}

      <IndicarLivro clube={clube} aberto={painel === 'indicar'} aoFechar={fechar} />
      <SorteioClube clube={clube} indicados={indicados} aberto={painel === 'sortear'} aoFechar={fechar} aoComecar={(l) => void comecar(l)} />
      <Painel aberto={painel === 'convidar'} aoFechar={fechar} titulo="Convidar para o clube"><Convite clube={clube} /></Painel>
      <Painel aberto={painel === 'ajustar'} aoFechar={fechar} titulo="Ajustar o clube">{painel === 'ajustar' && <Ajustar clube={clube} aoFechar={fechar} convidar={() => setPainel('convidar')} />}</Painel>
      <Painel aberto={painel === 'livro' && !!livro} aoFechar={fechar} titulo={livro?.titulo ?? ''}>
        {livro && (
          <div className="grid gap-5">
            <div className="flex gap-5">
              <Capa livro={livro} className="w-28" />
              <div className="grid content-center gap-1">
                <p>{livro.autores.join(', ') || 'Autor não informado'}</p>
                {livro.total_paginas && <p className="text-suave">{formatarNumero(livro.total_paginas)} páginas</p>}
                {quemIndicou(livro, clube.membros, eu) && <p className="font-semibold text-titulo">Indicado por {quemIndicou(livro, clube.membros, eu)}</p>}
                {livro.lido_em && <p className="text-suave">Lido em {formatarData(livro.lido_em)}</p>}
              </div>
            </div>
            {livro.sinopse && <p className="max-h-60 overflow-y-auto whitespace-pre-line">{livro.sinopse}</p>}
            <div className="grid gap-2">
              {livro.situacao === 'indicado' && (livro.user_id === eu || !quemIndicou(livro, clube.membros, eu)) && <Botao tipo="contorno" onClick={() => remover(livro)}>Tirar do sorteio</Botao>}
              {livro.situacao === 'lido' && <Botao tipo="contorno" onClick={() => mudar(livro, 'indicado', `“${livro.titulo}” voltou para o sorteio.`)}>Devolver para o sorteio</Botao>}
            </div>
          </div>
        )}
      </Painel>
    </>
  )
}

/** Você primeiro, depois as outras na ordem em que entraram: não é uma corrida. */
function OndeCadaUmaEsta({ clube, titulo }: { clube: Clube; titulo: string }) {
  const { id: eu } = useUsuaria()
  const { itens } = useBiblioteca()
  const membros = [...clube.membros].sort((a, b) => Number(b.user_id === eu) - Number(a.user_id === eu))
  return (
    <div className="mt-7 border-t border-apoio/60 pt-6">
      <h4 className="font-serif text-2xl text-titulo">Onde cada uma está</h4>
      <ul className="mt-4 grid gap-5 sm:grid-cols-2 sm:gap-x-10">
        {membros.map((m) => {
          const minha = m.user_id === eu
          const nome = minha ? 'Você' : m.nome || 'Uma amiga'
          const { texto, pct } = !minha && !m.mostra_pagina ? { texto: 'Prefere não mostrar', pct: null }
            : descreverPagina(minha ? minhaPagina(itens, titulo, eu) : (clube.paginas.find((p) => p.user_id === m.user_id) ?? null))
          return (
            <li key={m.user_id} className="min-w-0">
              <p className="mb-2.5 flex flex-wrap items-baseline justify-between gap-x-4"><span className="min-w-0 font-semibold break-words text-titulo">{nome}</span><span className="text-suave tabular-nums">{texto}</span></p>
              {pct !== null && <Progresso valor={pct} rotulo={`${nome}: ${texto}`} trilho="bg-fundo" />}
            </li>
          )
        })}
      </ul>
      <MostrarPagina clube={clube} className="mt-3" />
    </div>
  )
}

function MostrarPagina({ clube, className = '' }: { clube: Clube; className?: string }) {
  const { id: eu } = useUsuaria()
  const avisar = useAviso()
  const { mostrar, ocupado } = useAcoesDoClube()
  const mostra = clube.membros.find((m) => m.user_id === eu)?.mostra_pagina ?? true
  return (
    <div className={`flex flex-wrap items-center gap-x-3 ${className}`}>
      <p className="text-suave">{mostra ? 'Do seu diário, o clube vê só a página do livro sorteado.' : 'Só você vê a sua página.'}</p>
      <Botao tipo="leve" className="-ml-2" ocupado={ocupado} onClick={() => void mostrar(!mostra).catch((e) => avisar(explicar(e)))}>{mostra ? 'Parar de mostrar' : 'Mostrar para o clube'}</Botao>
    </div>
  )
}

/** Três capas abertas como cartas na mão, antes do sorteio. */
function Leque({ livros }: { livros: LivroDoClube[] }) {
  const tres = livros.slice(-3)
  const giro = tres.length === 3 ? [-9, 0, 9] : tres.length === 2 ? [-6, 6] : [0]
  return (
    <div aria-hidden="true" className="flex justify-center px-4 pt-2 pb-3">
      {tres.map((l, i) => <div key={l.id} className={i ? '-ml-7' : ''} style={{ rotate: `${giro[i]}deg`, translate: `0 ${Math.abs(giro[i]) * 1.1}px` }}><Capa livro={l} className="w-24 sm:w-28" /></div>)}
    </div>
  )
}

function Prateleira({ livros, clube, abrir }: { livros: LivroDoClube[]; clube: Clube; abrir(id: string): void }) {
  const { id: eu } = useUsuaria()
  return (
    <ul className={`${GRADE} gap-y-9 lg:gap-y-12`}>
      {livros.map((l) => {
        const quem = quemIndicou(l, clube.membros, eu)
        return (
          <li key={l.id}>
            <button type="button" onClick={() => abrir(l.id)} className="group flex h-full w-full flex-col rounded-md text-left">
              <span className="block w-full px-2 sm:px-3 lg:px-4"><Capa livro={l} className="w-full rounded-b-none transition group-hover:-translate-y-1.5" /></span>
              <span className="block h-2 w-full bg-apoio shadow-flutua" />
              <span className="block px-2 pt-3 sm:px-3 lg:px-4">
                <span className="line-clamp-2 leading-snug font-semibold text-titulo">{l.titulo}</span>
                <span className="mt-0.5 line-clamp-2 text-sm text-suave">{l.situacao === 'lido' && l.lido_em ? `Lido em ${formatarData(l.lido_em)}` : quem ? `Por ${quem}` : l.autores[0]}</span>
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

// ───────────── Do clube para o diário ─────────────

/** Copia o livro do clube para o diário, já em "Lendo". Se ele já estiver lá, só abre. */
function useComecar() {
  const { id: usuaria } = useUsuaria()
  const { acervo } = useBiblioteca()
  const { salvar } = useAcoes()
  const avisar = useAviso()
  const ir = useNavigate()
  return async (l: LivroDoClube) => {
    const meu = mesmoLivro(acervo.livros, l.titulo)
    if (meu) return void ir(`/livro/${meu.id}`)
    const dia = paraISO(new Date())
    const r = montarOperacao(fichaDoClube(l, await copiarCapaDoClube(l.capa_caminho), dia), acervo, usuaria, dia)
    if ('erros' in r) return avisar('Não consegui copiar este livro. Adicione pelo botão +.')
    const erro = await salvar(r.op, `“${l.titulo}” está no seu diário. Boa leitura!`)
    if (erro) return avisar(erro)
    ir(`/livro/${r.livroId}`)
  }
}

function BotaoDiario({ livro, comecar }: { livro: LivroDoClube; comecar(l: LivroDoClube): Promise<void> }) {
  const { acervo, data } = useBiblioteca()
  const [indo, setIndo] = useState(false)
  const meu = mesmoLivro(acervo.livros, livro.titulo)
  if (meu) return <Link to={`/livro/${meu.id}`} className="inline-flex min-h-12 items-center justify-center rounded-full bg-acao-forte px-6 font-semibold text-sobre-acao shadow-flutua transition hover:brightness-95">Abrir no meu diário</Link>
  return <Botao ocupado={indo} disabled={!data} onClick={() => { setIndo(true); void comecar(livro).finally(() => setIndo(false)) }}>{indo ? 'Abrindo…' : 'Começar a ler'}</Botao>
}

// ───────────── Convite e ajustes ─────────────

function Convite({ clube }: { clube: Clube }) {
  const avisar = useAviso()
  const codigo = mostrarConvite(clube.convite)
  const link = linkDoConvite(clube.convite)
  const texto = `Vem para o nosso clube do livro no ${NOME_APP}! Entre por este link: ${link}\nSe o app já estiver instalado, abra Estante, depois Clube, e digite o código ${codigo}.`
  const [copiado, setCopiado] = useState(false)
  const podeEnviar = typeof navigator.share === 'function'
  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto)
      setCopiado(true)
    } catch {
      avisar('Não consegui copiar sozinha. Anote o código e mande para ela.')
    }
  }
  async function enviar() {
    try {
      await navigator.share({ text: texto })
    } catch (e) {
      if ((e as Error).name !== 'AbortError') await copiar()
    }
  }
  return (
    <div className="grid gap-5">
      <p>Mande o convite para sua amiga. Quem entra coloca livros nesta estante e vê em que página você está no livro do clube. O resto do seu diário ela não vê.</p>
      <div className="rounded-2xl bg-faixa px-5 py-6 text-center"><p className="text-sm text-suave">Código do clube</p><p className="mt-1 font-serif text-3xl tracking-wide text-titulo select-all">{codigo}</p></div>
      <div className="grid gap-2">
        {podeEnviar && <Botao onClick={enviar}>Enviar convite</Botao>}
        <Botao tipo={podeEnviar ? 'contorno' : 'principal'} onClick={copiar}>{copiado ? 'Copiado. Agora cole na conversa' : 'Copiar convite'}</Botao>
      </div>
      <p className="text-sm text-suave">Ela precisa ter uma conta no {NOME_APP}, criada por quem cuida do app.</p>
    </div>
  )
}

function Ajustar({ clube, aoFechar, convidar }: { clube: Clube; aoFechar(): void; convidar(): void }) {
  const avisar = useAviso()
  const { renomear, sair, ocupado } = useAcoesDoClube()
  const { valor, mudar, limpar, alterado } = useRascunho(`clube:${clube.id}`, clube.nome)
  const [saindo, setSaindo] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const sozinha = clube.membros.length < 2
  async function fazer(acao: () => Promise<unknown>, aviso: string) {
    setErro(null)
    try {
      await acao()
      limpar()
      aoFechar()
      avisar(aviso)
    } catch (e) {
      setErro(explicar(e))
    }
  }
  return (
    <div className="grid gap-6">
      <form noValidate className="grid gap-4" onSubmit={(e) => { e.preventDefault(); if (valor.trim()) void fazer(() => renomear(clube.id, valor.trim()), 'Nome do clube salvo.') }}>
        <Campo rotulo="Nome do clube" autoComplete="off" maxLength={60} value={valor} erro={valor.trim() ? null : 'Dê um nome ao clube.'} aoMudar={mudar} />
        <Botao type="submit" ocupado={ocupado} disabled={!alterado || !valor.trim()}>Salvar nome</Botao>
      </form>
      {erro && <Alerta>{erro}</Alerta>}
      <div className="grid gap-4 border-t border-linha pt-5">
        <MostrarPagina clube={clube} />
        <Botao tipo="contorno" onClick={convidar}>Convidar para o clube</Botao>
        {saindo ? (
          <div className="grid gap-3">
            <p>{sozinha ? 'Só você está aqui. Ao sair, o clube e a estante dele são apagados.' : 'Os livros que você colocou e ainda não foram sorteados saem junto. O resto continua com o clube.'} Seu diário não muda.</p>
            <div className="flex flex-wrap gap-3"><Botao tipo="contorno" ocupado={ocupado} onClick={() => fazer(() => sair(clube), 'Você saiu do clube.')}>{sozinha ? 'Sair e apagar o clube' : 'Sair do clube'}</Botao><Botao tipo="contorno" onClick={() => setSaindo(false)}>Ficar</Botao></div>
          </div>
        ) : <button type="button" onClick={() => setSaindo(true)} className="min-h-11 justify-self-start font-semibold text-acao-forte underline underline-offset-4">Sair do clube</button>}
      </div>
    </div>
  )
}
