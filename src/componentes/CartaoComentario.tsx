import { Link } from 'react-router'
import { TIPOS_COMENTARIO, type Comentario, type Item } from '../dados/biblioteca'
import { lugarDoComentario } from '../dados/comentarios'
import { formatarData, paraISO } from '../lib/datas'
import { useAcoes } from './Acoes'
import { Capa } from './Capa'
import { IconeCoracao, IconeLapis, IconeLixeira } from './Icones'
import { Rosto } from './Reacoes'

const BOTAO = 'grid size-11 place-items-center rounded-full text-suave transition hover:bg-linha active:scale-90'

export function CartaoComentario({ c, item, comLivro }: { c: Comentario; item: Item; comLivro?: boolean }) {
  const { editarComentario, comDesfazer } = useAcoes()
  const { livro } = item
  const lugar = lugarDoComentario(c, livro)
  const citacao = c.tipo === 'citacao'
  const releitura = item.leituras.length > 1 ? item.leituras.find((l) => l.id === c.leitura_id)?.numero : undefined
  return (
    <article className={`relative rounded-3xl px-5 pt-5 pb-2.5 ${citacao ? 'bg-faixa' : comLivro ? 'bg-cartao' : 'border-[1.5px] border-linha'}`}>
      {citacao && <span aria-hidden="true" className="float-left mr-2 -mb-3 h-9 font-serif text-[4.500rem] leading-[1.05] text-acao">“</span>}
      <p className={`break-words whitespace-pre-line ${citacao ? 'font-serif text-[1.4rem] leading-snug text-titulo sm:text-2xl' : 'text-lg'}`}>{c.texto}</p>
      {comLivro && (
        <Link to={`/livro/${livro.id}`} className="mt-5 flex items-center gap-3 rounded-lg">
          <Capa livro={livro} className="w-10" />
          <span className="min-w-0"><span className="line-clamp-1 font-semibold text-titulo">{livro.titulo}</span><span className="line-clamp-1 text-sm text-suave">{livro.autores[0]}</span></span>
        </Link>
      )}
      <footer className="mt-2.5 flex min-h-11 items-center gap-2.5">
        {c.reacao && <Rosto reacao={c.reacao} />}
        <p className="min-w-0 grow text-sm text-suave">
          <strong className="text-titulo">{lugar ?? TIPOS_COMENTARIO[c.tipo]}</strong>
          <span className="block">{[lugar && TIPOS_COMENTARIO[c.tipo], releitura && `${releitura}ª leitura`, formatarData(paraISO(new Date(c.criado_em)))].filter(Boolean).join(' · ')}</span>
        </p>
        <div className="-mr-3 flex shrink-0">
          <button type="button" aria-pressed={c.favorito} aria-label={c.favorito ? 'Tirar dos favoritos' : 'Pôr nos favoritos'} onClick={() => comDesfazer({ comentarios: [{ ...c, favorito: !c.favorito }] }, { comentarios: [c] })} className={BOTAO}><IconeCoracao cheio={c.favorito} className="size-5.5" /></button>
          <button type="button" aria-label="Editar comentário" onClick={() => editarComentario(c)} className={`${BOTAO} -ml-1.5`}><IconeLapis className="size-5" /></button>
          <button type="button" aria-label="Apagar comentário" onClick={() => comDesfazer({ apagarComentarios: [c.id] }, { comentarios: [c] }, 'Comentário apagado.')} className={`${BOTAO} -ml-1.5`}><IconeLixeira className="size-5" /></button>
        </div>
      </footer>
    </article>
  )
}
