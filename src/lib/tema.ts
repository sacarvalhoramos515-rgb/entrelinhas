import { useSyncExternalStore } from 'react'
import { DEMO } from './supabase'

export type Tema = 'claro' | 'escuro' | 'auto'
const sistema = matchMedia('(prefers-color-scheme: dark)')
const ouvintes = new Set<() => void>()

const guardado = () => {
  try {
    return (localStorage.getItem('entrelinhas:tema') as Tema | null) ?? 'auto'
  } catch {
    return 'auto'
  }
}
let atual: Tema = guardado()

function pintar() {
  const raiz = document.documentElement
  // Na demonstração, "automático" segue o tema de quem exibe a página.
  const hospedeiro = DEMO ? raiz.dataset.theme : undefined
  const escuro = atual === 'escuro' || (atual === 'auto' && (hospedeiro ? hospedeiro === 'dark' : sistema.matches))
  raiz.dataset.tema = escuro ? 'escuro' : 'claro'
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', escuro ? '#2B0A1A' : '#FFF5F8')
}

export function definirTema(tema: Tema) {
  atual = tema
  try {
    localStorage.setItem('entrelinhas:tema', tema)
  } catch {
    /* vale só nesta visita */
  }
  pintar()
  ouvintes.forEach((f) => f())
}

sistema.addEventListener('change', pintar)
if (DEMO) new MutationObserver(pintar).observe(document.documentElement, { attributeFilter: ['data-theme'] })
pintar()

export const useTema = () =>
  useSyncExternalStore((f) => (ouvintes.add(f), () => ouvintes.delete(f)), () => atual)
