import { Link } from 'react-router'
import { STATUS } from '../dados/biblioteca'
import type { Colecao } from '../lib/jornada'
import { Progresso } from './Basicos'
import { Capa } from './Capa'

/** Os volumes em ordem na prateleira, com o lugar dos que ainda faltam. */
export function Volumes({ colecao, aqui, className = 'w-20 sm:w-24' }: { colecao: Colecao; aqui?: string; className?: string }) {
  const { volumes, faltando } = colecao
  // Intercala os que faltam pela ordem do volume; mostra poucos para não encher a tela.
  const lugares = [...volumes.map((v) => ({ n: v.livro.volume ?? Infinity, v })), ...faltando.slice(0, 12).map((n) => ({ n, v: null }))].sort((a, b) => a.n - b.n)
  return (
    <div className="relative -mx-5 overflow-x-auto px-5 pt-2 pb-3 [scrollbar-width:thin] sm:-mx-7 sm:px-7">
      <ol className="flex w-max min-w-full items-end border-b-8 border-apoio">
        {lugares.map(({ n, v }) => (
          <li key={v?.livro.id ?? `f${n}`} className="shrink-0 px-1.5 first:pl-3 last:pr-3 sm:px-2">
            {v ? (
              <Link to={`/livro/${v.livro.id}`} aria-current={v.livro.id === aqui ? 'page' : undefined} aria-label={`${v.livro.titulo}, ${v.leituras.some((l) => l.status === 'concluido') ? 'lido' : STATUS[v.atual.status].toLowerCase()}`} className="relative block transition hover:-translate-y-1.5">
                <Capa livro={v.livro} className={`${className} rounded-b-none ${v.leituras.some((l) => l.status === 'concluido') || v.livro.id === aqui || v.atual.status === 'lendo' ? '' : 'opacity-75'}`} />
                {v.livro.id === aqui && <span className="fita absolute -top-2 right-2 h-9 w-4" />}
              </Link>
            ) : (
              <span className={`grid aspect-2/3 place-items-center rounded-t-md border-2 border-b-0 border-dashed border-campo/60 text-suave ${className}`}><span className="sr-only">Falta o volume </span><span className="font-serif text-2xl">{n}</span></span>
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}

export function CartaoSaga({ colecao }: { colecao: Colecao }) {
  const { saga, lidos, total, proximo, faltando } = colecao
  return (
    <article className="min-w-0 rounded-3xl bg-cartao p-5 sm:p-7">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1">
        <h2 className="text-2xl sm:text-3xl">{saga.nome}</h2>
        <p className="tabular-nums"><strong className="text-titulo">{lidos}</strong> de {total} {total === 1 ? 'volume lido' : 'volumes lidos'}</p>
      </div>
      <Progresso valor={(lidos / total) * 100} rotulo={`Progresso da saga ${saga.nome}`} />
      <Volumes colecao={colecao} />
      <p className="mt-3 text-suave">
        {lidos === total ? 'Saga completa.' : proximo ? <>Próximo: <Link to={`/livro/${proximo.livro.id}`} className="font-semibold text-acao-forte underline underline-offset-4">{proximo.livro.titulo}</Link></> : faltando.length ? `O volume ${faltando[0]} ainda não está na estante.` : 'Você já passou por todos os volumes da estante.'}
      </p>
    </article>
  )
}
