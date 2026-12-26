import { Link } from 'react-router'
import type { Item } from '../dados/biblioteca'
import { paraISO } from '../lib/datas'
import { ATALHOS, descrever, porcentagem, posicaoAtual, registrar, totalEm } from '../lib/progresso'
import { useAcoes } from './Acoes'
import { Botao, Progresso } from './Basicos'
import { Capa } from './Capa'

/** Um toque em +10 ou +20 já grava. "Digitar" abre o campo livre. */
export function ControlesProgresso({ item }: { item: Item }) {
  const { aplicar, atualizar } = useAcoes()
  const { livro, atual, registros } = item
  const posicao = posicaoAtual(atual, registros)
  const total = totalEm(livro, atual.medida)
  function somar(n: number) {
    const nova = Math.min(posicao + n, total ?? Infinity)
    void aplicar(item, registrar(item, nova, paraISO(new Date())), descrever(livro, atual.medida, nova))
  }
  return (
    <div className="flex flex-wrap gap-2.5">
      {ATALHOS[atual.medida].map(({ soma, rotulo }) => (
        <Botao key={soma} tipo="contorno" onClick={() => somar(soma)} aria-label={`Somar ${rotulo.slice(1)}${atual.medida === 'pagina' ? ' páginas' : ''} em ${livro.titulo}`} className="grow bg-fundo px-3! tabular-nums">{rotulo}</Botao>
      ))}
      <Botao onClick={() => atualizar(livro.id)} aria-label={`Digitar até onde li ${livro.titulo}`} className="grow px-4!">Digitar</Botao>
    </div>
  )
}

export function CartaoLendo({ item, destaque }: { item: Item; destaque?: boolean }) {
  const { comentar } = useAcoes()
  const { livro, atual, registros } = item
  const posicao = posicaoAtual(atual, registros)
  const pct = porcentagem(posicao, totalEm(livro, atual.medida))
  return (
    <article className={`@container rounded-3xl ${destaque ? 'bg-faixa' : 'bg-cartao'}`}>
      <div className={`grid items-end gap-5 p-5 @lg:gap-x-8 @lg:p-7 ${destaque ? 'grid-cols-[8.5rem_minmax(0,1fr)] @lg:grid-cols-[15rem_minmax(0,1fr)]' : 'grid-cols-[6.5rem_minmax(0,1fr)] @lg:grid-cols-[9rem_minmax(0,1fr)]'}`}>
        <Link to={`/livro/${livro.id}`} aria-label={`Abrir ${livro.titulo}`} className="rounded-[4px] transition hover:-translate-y-1 @lg:row-span-2"><Capa livro={livro} className="w-full" /></Link>
        <div className="self-center @lg:self-end">
          <h3 className={destaque ? 'line-clamp-4 text-[1.65rem] @lg:text-4xl' : 'line-clamp-3 text-2xl'}><Link to={`/livro/${livro.id}`}>{livro.titulo}</Link></h3>
          {livro.autores.length > 0 && <p className="mt-1.5 line-clamp-2 text-suave @lg:mt-2 @lg:text-lg">{livro.autores.join(', ')}</p>}
        </div>
        <div className="col-span-2 @lg:col-span-1">
          {pct !== null && <Progresso valor={pct} rotulo={`Progresso de ${livro.titulo}`} />}
          <p className="mb-4 tabular-nums">{descrever(livro, atual.medida, posicao)}</p>
          <ControlesProgresso item={item} />
          <Botao tipo="leve" className="mt-1 -mb-2 -ml-2" onClick={() => comentar(livro.id)}>Comentar</Botao>
        </div>
      </div>
    </article>
  )
}
