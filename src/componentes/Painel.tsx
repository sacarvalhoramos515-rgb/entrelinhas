import { useEffect, useId, useRef, type ReactNode } from 'react'
import { IconeFechar } from './Icones'

/** No celular sobe da base; no desktop abre no centro. Esc, fundo e botão fecham. */
export function Painel({ aberto, aoFechar, titulo, largo, children }: { aberto: boolean; aoFechar(): void; titulo: string; largo?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const d = ref.current!
    if (aberto && !d.open) {
      d.showModal()
      d.querySelector<HTMLElement>('[data-foco]')?.focus()
    }
    if (!aberto && d.open) d.close()
  }, [aberto])
  useEffect(() => {
    if (!aberto) return
    const raiz = document.documentElement
    raiz.style.overflow = 'hidden'
    raiz.style.scrollbarGutter = 'stable'
    return () => {
      raiz.style.overflow = ''
      raiz.style.scrollbarGutter = ''
    }
  }, [aberto])
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onClose={aoFechar}
      onClick={(e) => e.target === ref.current && aoFechar()}
      className={`painel ${largo ? 'painel-largo' : ''} overscroll-contain bg-cartao text-texto shadow-flutua`}
    >
      <div className="px-5 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-7 sm:pt-6 sm:pb-7">
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 id={id} className="pt-1.5 text-[1.75rem]">{titulo}</h2>
          <button type="button" onClick={aoFechar} aria-label="Fechar" className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full text-titulo hover:bg-linha">
            <IconeFechar />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
