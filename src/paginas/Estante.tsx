import { Link, useSearchParams } from 'react-router'
import { simplificar } from '../../api/_livros.js'
import { useAcoes } from '../componentes/Acoes'
import { Botao, CabecalhoTela } from '../componentes/Basicos'
import { Selecao } from '../componentes/Campos'
import { Capa } from '../componentes/Capa'
import { Estrelas } from '../componentes/Estrelas'
import { IconeMais, IconeSortear } from '../componentes/Icones'
import { CartaoSaga } from '../componentes/Sagas'
import { STATUS, TIPOS, type Item, type Status, type Tipo } from '../dados/biblioteca'
import { useBiblioteca } from '../dados/consultas'
import { formatarData } from '../lib/datas'
import { explicarErro } from '../lib/erros'
import { montarSagas } from '../lib/jornada'
import { DEMO } from '../lib/supabase'
import { porcentagem, posicaoAtual, totalEm } from '../lib/progresso'

const ORDENS = { recentes: 'Recentes', titulo: 'Título', autor: 'Autor', saga: 'Saga e volume', nota: 'Minha nota', progresso: 'Progresso' } as const
type Ordem = keyof typeof ORDENS
export const GRADE = 'grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6'

const mexido = (i: Item) => i.registros.reduce((m, r) => (r.criado_em > m ? r.criado_em : m), i.atual.criado_em)
const avanco = (i: Item) => (i.atual.status === 'concluido' ? 100 : (porcentagem(posicaoAtual(i.atual, i.registros), totalEm(i.livro, i.atual.medida)) ?? 0))
const texto = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { numeric: true, sensitivity: 'base' })
const COMPARAR: Record<Ordem, (a: Item, b: Item) => number> = {
  recentes: (a, b) => texto(mexido(b), mexido(a)),
  titulo: (a, b) => texto(a.livro.titulo, b.livro.titulo),
  autor: (a, b) => texto(a.livro.autores[0] ?? '\uffff', b.livro.autores[0] ?? '\uffff') || texto(a.livro.titulo, b.livro.titulo),
  saga: (a, b) => texto(a.saga?.nome ?? '\uffff', b.saga?.nome ?? '\uffff') || (a.livro.volume ?? 0) - (b.livro.volume ?? 0) || texto(a.livro.titulo, b.livro.titulo),
  nota: (a, b) => (b.atual.nota ?? 0) - (a.atual.nota ?? 0),
  progresso: (a, b) => avanco(b) - avanco(a),
}

/** Livros, sagas e a estante do clube. Os filtros continuam ao trocar entre livros e sagas. */
export function Abas({ aberta, sagas }: { aberta: 'livros' | 'sagas' | 'clube'; sagas: boolean }) {
  const [params] = useSearchParams()
  const filtros = new URLSearchParams(aberta === 'clube' ? '' : params)
  filtros.delete('ver')
  const comSagas = new URLSearchParams(filtros)
  comSagas.set('ver', 'sagas')
  const abas = [['livros', 'Livros', `/estante?${filtros}`], ...(sagas ? [['sagas', 'Sagas', `/estante?${comSagas}`]] : []), ...(DEMO ? [] : [['clube', 'Clube', '/estante/clube']])]
  if (abas.length < 2) return null
  return (
    <nav aria-label="Ver na estante" className="mb-9 flex gap-7 border-b border-linha">
      {abas.map(([v, nome, para]) => (
        <Link key={v} to={para} replace={v !== 'clube' && aberta !== 'clube'} aria-current={aberta === v ? 'page' : undefined} className={`relative flex min-h-12 items-center pr-5 font-serif text-xl ${aberta === v ? 'text-titulo' : 'text-suave'}`}>{nome}{aberta === v && <span className="fita surgir absolute top-full right-0 -mt-px h-6 w-3" />}</Link>
      ))}
    </nav>
  )
}

export function Estante() {
  const { sortear } = useAcoes()
  const { itens, isPending, isError, error, data, refetch } = useBiblioteca()
  const [params, setParams] = useSearchParams()
  const status = (params.get('situacao') ?? 'todos') as Status | 'todos'
  const tipo = (params.get('tipo') ?? 'todos') as Tipo | 'todos'
  const ordem = (params.get('ordem') ?? 'recentes') as Ordem
  const busca = params.get('q') ?? ''
  const por = (k: string, v: string, padrao: string) => setParams((p) => { if (v === padrao) p.delete(k); else p.set(k, v); return p }, { replace: true })

  if (isPending) return <><CabecalhoTela titulo="Estante" /><div role="status" className={`${GRADE} respirar gap-4 sm:gap-6`}><span className="sr-only">Carregando a estante</span>{Array.from({ length: 6 }, (_, i) => <span key={i} className="aspect-2/3 rounded-[4px] bg-linha" />)}</div></>
  if (isError && !data) return <><CabecalhoTela titulo="Estante" /><p role="alert" className="mb-4 text-lg">{explicarErro(error)}</p><Botao onClick={() => refetch()}>Tentar de novo</Botao></>
  if (!itens.length) return <Vazia />

  const alvo = simplificar(busca)
  const doTipo = itens.filter((i) => (tipo === 'todos' || i.livro.tipo === tipo) && (!alvo || simplificar(`${i.livro.titulo} ${i.livro.autores.join(' ')} ${i.saga?.nome ?? ''}`).includes(alvo)))
  const mostrados = doTipo.filter((i) => status === 'todos' || i.atual.status === status).sort(COMPARAR[ordem] ?? COMPARAR.recentes)
  const quantos = (s: string) => (s === 'todos' ? doTipo.length : doTipo.filter((i) => i.atual.status === s).length)

  const sagas = montarSagas(itens)
  const verSagas = params.get('ver') === 'sagas' && sagas.length > 0

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-x-5">
        <CabecalhoTela titulo="Estante" />
        {itens.some((i) => i.atual.status === 'quero_ler') && <Botao tipo="contorno" className="mb-6 px-5" onClick={sortear}><IconeSortear className="size-5" /> O que ler agora?</Botao>}
      </div>
      <Abas aberta={verSagas ? 'sagas' : 'livros'} sagas={sagas.length > 0} />
      {verSagas ? <div className={`grid grid-cols-1 gap-5 lg:gap-7 ${sagas.length > 1 ? 'xl:grid-cols-2' : ''}`}>{sagas.map((c) => <CartaoSaga key={c.saga.id} colecao={c} />)}</div> : <>
      <div className="mb-8 grid gap-4 lg:mb-10">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-[minmax(0,1fr)_12rem_13rem]">
          <div className="col-span-2 lg:col-span-1">
            <label htmlFor="busca-estante" className="sr-only">Buscar na estante</label>
            <input id="busca-estante" type="search" placeholder="Buscar título, autor ou saga" autoComplete="off" value={busca} onChange={(e) => por('q', e.target.value, '')} className="min-h-12 w-full rounded-xl border-[1.5px] border-campo bg-cartao px-4 text-base placeholder:text-suave/80" />
          </div>
          <Selecao rotulo="Tipo" rotuloOculto valor={tipo} opcoes={{ todos: 'Todo tipo', ...TIPOS }} aoMudar={(v) => por('tipo', v, 'todos')} />
          <Selecao rotulo="Ordenar por" rotuloOculto valor={ordem} opcoes={ORDENS} aoMudar={(v) => por('ordem', v, 'recentes')} />
        </div>
        <div role="group" aria-label="Filtrar por situação" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
          {Object.entries({ todos: 'Todos', ...STATUS }).map(([s, nome]) => (
            <button key={s} type="button" aria-pressed={status === s} onClick={() => por('situacao', s, 'todos')} className={`min-h-11 shrink-0 rounded-full border-[1.5px] px-4 transition-colors ${status === s ? 'border-acao-forte bg-acao-forte font-semibold text-sobre-acao' : 'border-linha text-titulo hover:bg-cartao'}`}>
              {nome} <span className="tabular-nums opacity-85">{quantos(s)}</span>
            </button>
          ))}
        </div>
      </div>
      {mostrados.length === 0 ? (
        <div className="rounded-3xl bg-cartao px-6 py-10 text-center"><p className="font-serif text-2xl text-titulo">Nenhum livro por aqui</p><p className="mt-2 text-suave">Tente outra palavra ou tire um dos filtros.</p><Botao tipo="contorno" className="mt-5" onClick={() => setParams({}, { replace: true })}>Ver a estante toda</Botao></div>
      ) : (
        <ul className={`${GRADE} gap-y-9 lg:gap-y-12`}>{mostrados.map((i) => <NaPrateleira key={i.livro.id} item={i} />)}</ul>
      )}
      </>}
    </>
  )
}

/** A capa apoiada na prateleira; título e autor ficam embaixo dela. */
function NaPrateleira({ item }: { item: Item }) {
  const { livro, atual } = item
  const andamento = atual.status === 'lendo' || atual.status === 'pausado'
  return (
    <li>
      <Link to={`/livro/${livro.id}`} className="group block h-full rounded-md">
        <div className="px-2 sm:px-3 lg:px-4"><Capa livro={livro} className="w-full rounded-b-none transition group-hover:-translate-y-1.5" /></div>
        <div className="h-2 bg-apoio shadow-flutua" />
        <div className="px-2 pt-3 sm:px-3 lg:px-4">
          <p className="line-clamp-2 leading-snug font-semibold text-titulo">{livro.titulo}</p>
          <p className="mt-0.5 line-clamp-2 text-sm text-suave">{andamento ? `${STATUS[atual.status]}, ${avanco(item)}%` : atual.status === 'concluido' && atual.data_fim ? `Lido em ${formatarData(atual.data_fim)}` : atual.status === 'quero_ler' ? (livro.autores[0] ?? STATUS.quero_ler) : STATUS[atual.status]}</p>
          {atual.nota && <Estrelas nota={atual.nota} className="mt-1 h-4" />}
        </div>
      </Link>
    </li>
  )
}

function Vazia() {
  const { adicionar } = useAcoes()
  return (
    <>
      <CabecalhoTela titulo="Estante">Tem lugar para livro, e-book, HQ, mangá e audiobook. Guarde aqui o que já leu e o que ainda quer ler.</CabecalhoTela>
      <Abas aberta="livros" sagas={false} />
      <div className="grid gap-9 lg:gap-12">
        {[0, 1, 2].map((fileira) => (
          <div key={fileira} style={{ opacity: 1 - fileira * 0.3 }}>
            <div className="grid grid-cols-3 items-end gap-4 px-2 sm:grid-cols-4 sm:gap-6 lg:grid-cols-6 lg:gap-8 lg:px-5">
              {Array.from({ length: 6 }, (_, i) =>
                fileira === 0 && i === 0 ? (
                  <button key={i} type="button" onClick={adicionar} className="grid aspect-2/3 place-content-center justify-items-center gap-2 rounded-t-md bg-acao-forte p-2 text-center text-sobre-acao shadow-flutua transition hover:-translate-y-1">
                    <IconeMais className="size-7" /><span className="font-serif text-lg leading-tight lg:text-xl">Primeiro livro</span>
                  </button>
                ) : (
                  <span key={i} aria-hidden="true" className={`aspect-2/3 rounded-t-md border-2 border-b-0 border-dashed border-linha bg-cartao/60 ${i > 3 ? 'max-lg:hidden' : i > 2 ? 'max-sm:hidden' : ''}`} />
                ),
              )}
            </div>
            <div aria-hidden="true" className="h-3 rounded-sm bg-apoio shadow-flutua" />
          </div>
        ))}
      </div>
    </>
  )
}
