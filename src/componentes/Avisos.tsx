import { onlineManager } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { EVENTO_RECUSA } from '../dados/gravar'
import { explicarErro } from '../lib/erros'
import { IconeSemRede } from './Icones'

const Contexto = createContext<(texto: string) => void>(() => {})
export const useAviso = () => useContext(Contexto)
export const useOnline = () => useSyncExternalStore((f) => onlineManager.subscribe(f), () => onlineManager.isOnline())

export function ProvedorAvisos({ children }: { children: ReactNode }) {
  const [aviso, setAviso] = useState<{ texto: string; n: number } | null>(null)
  const relogio = useRef<number>(undefined)
  const avisar = useCallback((texto: string) => {
    clearTimeout(relogio.current)
    setAviso((a) => ({ texto, n: (a?.n ?? 0) + 1 }))
    relogio.current = window.setTimeout(() => setAviso(null), Math.max(4500, texto.length * 70))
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
        {aviso && <p key={aviso.n} className="surgir rounded-2xl bg-titulo px-5 py-3 font-semibold text-fundo shadow-flutua">{aviso.texto}</p>}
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
