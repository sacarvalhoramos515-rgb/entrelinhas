import { useSyncExternalStore } from 'react'

type Convite = Event & { prompt(): Promise<unknown>; userChoice: Promise<{ outcome: string }> }
let convite: Convite | null = null
const ouvintes = new Set<() => void>()
const mudar = (c: Convite | null) => { convite = c; ouvintes.forEach((f) => f()) }

// O navegador oferece a instalação uma vez, logo ao abrir: precisa ser guardada antes das telas.
if (typeof addEventListener === 'function') {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); mudar(e as Convite) })
  addEventListener('appinstalled', () => mudar(null))
}
export const useConvite = () => useSyncExternalStore((f) => { ouvintes.add(f); return () => ouvintes.delete(f) }, () => convite)
export async function instalar() {
  const c = convite
  if (!c) return
  await c.prompt()
  await c.userChoice
  mudar(null) // o convite só vale uma vez
}
export const jaInstalado = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
export const ehApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1)

export function registrarServico() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return
  addEventListener('load', () => void navigator.serviceWorker.register('/sw.js').catch(() => {}))
}
