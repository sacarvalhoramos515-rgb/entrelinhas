import { useOutletContext } from 'react-router'
import { CabecalhoTela } from '../componentes/Basicos'
import type { ContextoTelas } from '../componentes/Estrutura'
import { IconeMais } from '../componentes/Icones'

/** Três prateleiras à espera. A quantidade por fileira acompanha a largura da tela. */
export function Estante() {
  const { adicionar } = useOutletContext<ContextoTelas>()
  return (
    <>
      <CabecalhoTela titulo="Estante">Tem lugar para livro, e-book, HQ, mangá e audiobook. Guarde aqui o que já leu e o que ainda quer ler.</CabecalhoTela>
      <div className="grid gap-9 lg:gap-12">
        {[0, 1, 2].map((fileira) => (
          <div key={fileira} style={{ opacity: 1 - fileira * 0.3 }}>
            <div className="grid grid-cols-3 items-end gap-4 px-2 sm:grid-cols-4 sm:gap-6 lg:grid-cols-6 lg:gap-8 lg:px-5">
              {Array.from({ length: 6 }, (_, i) => {
                const corte = i > 3 ? 'max-lg:hidden' : i > 2 ? 'max-sm:hidden' : ''
                return fileira === 0 && i === 0 ? (
                  <button key={i} type="button" onClick={adicionar} className="grid aspect-2/3 place-content-center justify-items-center gap-2 rounded-t-md bg-acao-forte p-2 text-center text-sobre-acao shadow-flutua transition hover:-translate-y-1">
                    <IconeMais className="size-7" />
                    <span className="font-serif text-lg leading-tight lg:text-xl">Primeiro livro</span>
                  </button>
                ) : (
                  <span key={i} aria-hidden="true" className={`aspect-2/3 rounded-t-md border-2 border-b-0 border-dashed border-linha bg-cartao/60 ${corte}`} />
                )
              })}
            </div>
            <div aria-hidden="true" className="h-3 rounded-sm bg-apoio shadow-flutua" />
          </div>
        ))}
      </div>
    </>
  )
}
