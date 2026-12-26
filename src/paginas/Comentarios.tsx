import { useSearchParams } from 'react-router'
import { simplificar } from '../../api/_livros.js'
import { useAcoes } from '../componentes/Acoes'
import { Botao, CabecalhoTela } from '../componentes/Basicos'
import { CartaoComentario } from '../componentes/CartaoComentario'
import { IconeMais } from '../componentes/Icones'
import type { TipoComentario } from '../dados/biblioteca'
import { useBiblioteca } from '../dados/consultas'
import { explicarErro } from '../lib/erros'

const TIPOS = [
  ['Citação favorita', 'A frase que fez você parar e ler de novo.'],
  ['Comentário', 'O que passou pela cabeça naquela página.'],
  ['Teoria', 'Seu palpite, com a página como prova.'],
  ['Personagem', 'Quem é quem, e de quem você desconfia.'],
]
const FILTROS = { todos: 'Todos', citacao: 'Citações', favoritos: 'Favoritos', comentario: 'Comentários', teoria: 'Teorias', personagem: 'Personagens' } as const
type Filtro = keyof typeof FILTROS

export function Comentarios() {
  const { itens, isPending, isError, error, data, refetch } = useBiblioteca()
  const { comentar } = useAcoes()
  const [params, setParams] = useSearchParams()
  const busca = params.get('q') ?? ''
  const filtro = (params.get('tipo') ?? 'todos') as Filtro
  const por = (k: string, v: string, padrao: string) => setParams((p) => { if (v === padrao) p.delete(k); else p.set(k, v); return p }, { replace: true })
  const todos = itens.flatMap((item) => item.comentarios.map((c) => ({ c, item }))).sort((a, b) => (a.c.criado_em < b.c.criado_em ? 1 : -1))

  if (isPending) return <><CabecalhoTela titulo="Comentários" /><div role="status" className="respirar grid gap-5 lg:grid-cols-2"><span className="sr-only">Carregando comentários</span>{[0, 1, 2, 3].map((i) => <span key={i} className="h-44 rounded-3xl bg-cartao" />)}</div></>
  if (isError && !data) return <><CabecalhoTela titulo="Comentários" /><p role="alert" className="mb-4 text-lg">{explicarErro(error)}</p><Botao onClick={() => refetch()}>Tentar de novo</Botao></>
  if (!todos.length) return <Vazia aoComentar={itens.length ? () => comentar() : undefined} />

  const alvo = simplificar(busca)
  const achados = todos.filter(({ c, item }) => !alvo || simplificar(`${c.texto} ${item.livro.titulo} ${item.livro.autores.join(' ')} ${item.saga?.nome ?? ''}`).includes(alvo))
  const passa = (f: Filtro) => ({ c }: (typeof todos)[number]) => f === 'todos' || (f === 'favoritos' ? c.favorito : c.tipo === (f as TipoComentario))
  const mostrados = achados.filter(passa(filtro))
  // Duas colunas equilibradas, mantendo a ordem de leitura de cima para baixo.
  const colunas = [0, 1].map((n) => mostrados.filter((_, i) => i % 2 === n))
  const cartao = ({ c, item }: (typeof todos)[number]) => <CartaoComentario key={c.id} c={c} item={item} comLivro />

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-x-2">
        <CabecalhoTela titulo="Comentários" />
        <Botao tipo="contorno" className="mb-6 px-5" onClick={() => comentar()}><IconeMais className="size-5 max-sm:hidden" /> Comentar</Botao>
      </div>
      <div className="mb-7 grid gap-4 lg:mb-9">
        <label htmlFor="busca-comentarios" className="sr-only">Buscar nos comentários</label>
        <input id="busca-comentarios" type="search" autoComplete="off" placeholder="Buscar uma palavra, um livro, um autor" value={busca} onChange={(e) => por('q', e.target.value, '')} className="min-h-12 w-full rounded-xl border-[1.5px] border-campo bg-cartao px-4 text-base placeholder:text-suave/80" />
        <div role="group" aria-label="Filtrar" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
          {(Object.entries(FILTROS) as [Filtro, string][]).map(([f, nome]) => (
            <button key={f} type="button" aria-pressed={filtro === f} onClick={() => por('tipo', f, 'todos')} className={`min-h-11 shrink-0 rounded-full border-[1.5px] px-4 transition-colors ${filtro === f ? 'border-acao-forte bg-acao-forte font-semibold text-sobre-acao' : 'border-linha text-titulo hover:bg-cartao'}`}>
              {nome} <span className="tabular-nums opacity-85">{achados.filter(passa(f)).length}</span>
            </button>
          ))}
        </div>
      </div>
      {mostrados.length === 0 ? (
        <div className="rounded-3xl bg-cartao px-6 py-10 text-center"><p className="font-serif text-2xl text-titulo">Nada com esse filtro</p><p className="mt-2 text-suave">Tente outra palavra ou outro tipo.</p><Botao tipo="contorno" className="mt-5" onClick={() => setParams({}, { replace: true })}>Ver todos</Botao></div>
      ) : (
        <>
          <div className="grid gap-4 xl:hidden">{mostrados.map(cartao)}</div>
          <div className="hidden grid-cols-2 items-start gap-6 xl:grid">{colunas.map((l, n) => <div key={n} className="grid gap-6">{l.map(cartao)}</div>)}</div>
        </>
      )}
    </>
  )
}

function Vazia({ aoComentar }: { aoComentar?: () => void }) {
  return (
    <>
      <CabecalhoTela titulo="Comentários" />
      <section className="relative overflow-hidden rounded-3xl bg-cartao">
        <span aria-hidden="true" className="fita absolute top-0 right-7 h-24 w-7 lg:right-14 lg:h-36 lg:w-9" />
        <div className="grid gap-x-16 px-6 pt-9 pb-9 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:px-14 lg:pt-18 lg:pb-18">
          <div className="pr-12 lg:pr-0">
            <span aria-hidden="true" className="block h-12 font-serif text-[7rem] leading-none text-apoio">“</span>
            <h2 className="pautado mt-4 text-[1.75rem] [--pauta:3rem] lg:text-[2.25rem] lg:[--pauta:4rem]">As frases que você não quer esquecer vão morar aqui</h2>
            <p className="mt-6 max-w-[42ch] text-lg text-suave">Comente durante a leitura e reencontre tudo depois, livro por livro ou pela busca.</p>
            {aoComentar && <Botao className="mt-6" onClick={aoComentar}>Escrever o primeiro</Botao>}
          </div>
          <dl className="mt-8 grid content-start gap-5 lg:mt-14 lg:gap-7 lg:pr-20">
            {TIPOS.map(([nome, descricao]) => (
              <div key={nome} className="border-b border-linha pb-4 last:border-0 last:pb-0">
                <dt className="font-serif text-xl text-titulo lg:text-2xl">{nome}</dt>
                <dd className="mt-1">{descricao}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </>
  )
}
