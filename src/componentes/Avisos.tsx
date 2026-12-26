import { onlineManager } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { EVENTO_RECUSA } from '../dados/gravar'
import { explicarErro } from '../lib/erros'
import { IconeSemRede } from './Icones'

type Acao = { rotulo: string; fazer(): void }
const Contexto = createContext<(texto: string, acao?: Acao) => void>(() => {})
export const useAviso = () => useContext(Contexto)
export const useOnline = () => useSyncExternalStore((f) => onlineManager.subscribe(f), () => onlineManager.isOnline())

export function ProvedorAvisos({ children }: { children: ReactNode }) {
  const [aviso, setAviso] = useState<{ texto: string; acao?: Acao; n: number } | null>(null)
  const relogio = useRef<number>(undefined)
  const avisar = useCallback((texto: string, acao?: Acao) => {
    clearTimeout(relogio.current)
    setAviso((a) => ({ texto, acao, n: (a?.n ?? 0) + 1 }))
    relogio.current = window.setTimeout(() => setAviso(null), Math.max(acao ? 7000 : 4500, texto.length * 70))
  }, [])
  useEffect(() => {
    const recusa = (e: Event) => avisar(`Uma alteração guardada não pôde ser salva. ${explicarErro((e as CustomEvent).detail)}`)
    addEventListener(EVENTO_RECUSA, recusa)
    return () => removeEventListener(EVENTO_RECUSA, recusa)
  }, [avisar])
  return (
    <Contexto value={avisar}>
      {children}
      <div role="status" className="pointer-events-none fixed inset-x-4 top-[calc(1rem+env(safe-area-inset-top))] z-40 flex justify-center lg:top-auto lg:bottom-8">
        {aviso && (
          <div key={aviso.n} className="surgir pointer-events-auto flex items-center gap-2 rounded-2xl bg-titulo py-1 pr-2 pl-5 font-semibold text-fundo shadow-flutua">
            <p className="py-2.5 pr-3">{aviso.texto}</p>
            {aviso.acao && <button type="button" onClick={() => { aviso.acao!.fazer(); setAviso(null) }} className="min-h-11 shrink-0 rounded-xl px-3 underline decoration-2 underline-offset-4">{aviso.acao.rotulo}</button>}
          </div>
        )}
      </div>
    </Contexto>
  )
}

export function FaixaSemInternet() {
  if (useOnline()) return null
  return (
    <p role="status" className="flex items-center justify-center gap-2 bg-faixa px-4 py-2.5 text-center text-sm font-semibold text-titulo">
      <IconeSemRede className="size-5 shrink-0" />
      Sem internet. O que você salvar fica guardado aqui e segue quando ela voltar.
    </p>
  )
}
