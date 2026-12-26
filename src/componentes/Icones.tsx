import type { ReactNode } from 'react'

const icone = (desenho: ReactNode) =>
  function Icone({ className = 'size-6' }: { className?: string }) {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {desenho}
      </svg>
    )
  }

export const IconeInicio = icone(<><path d="M12 6.5C9.500 4.700 6.500 4.300 3.500 4.700v13.600c3-.4 6 0 8.500 1.800 2.500-1.800 5.500-2.200 8.500-1.800V4.700c-3-.4-6 0-8.500 1.800Z" /><path d="M12 6.500v13.600" /></>)
export const IconeEstante = icone(<><path d="M4 4.500h4v13H4zM8 7h4v10.500H8z" /><path d="m13.200 6.600 3.700-1 3.300 11.200-3.700 1z" /><path d="M3 20.500h18" /></>)
export const IconeComentarios = icone(<><path d="M4 5h16v11h-8.500L7 20v-4H4z" /><path d="M8 9h8M8 12h5" /></>)
export const IconeEstatisticas = icone(<><path d="M5.500 19v-6M10 19V9M14.500 19v-8M19 19V5" /></>)
export const IconeAjustes = icone(<><path d="M4 8h8M17 8h3M4 16h3M12 16h8" /><circle cx="14.500" cy="8" r="2.500" /><circle cx="9.500" cy="16" r="2.500" /></>)
export const IconeMais = icone(<path d="M12 5v14M5 12h14" />)
export const IconeFechar = icone(<path d="m6 6 12 12M18 6 6 18" />)
export const IconeSair = icone(<><path d="M10 4H5v16h5M9.500 12H20M16.500 8.500 20 12l-3.500 3.500" /></>)
export const IconeSemRede = icone(<><path d="M3 3l18 18M8.500 13.700a5 5 0 0 1 5.800-.4M5 10.300a10 10 0 0 1 4-2.300M12.500 7.500A10 10 0 0 1 19 10.300M12 18h.01" /></>)
export const IconeOlho = icone(<><path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12Z" /><circle cx="12" cy="12" r="2.800" /></>)
export const IconeOlhoFechado = icone(<path d="M3 9.500c2 3 5.200 5 9 5s7-2 9-5M6 13l-1.500 2.500M12 14.500v3M18 13l1.500 2.500" />)
export const IconeLapis = icone(<path d="M4 20l1-4.500L16 4.500 19.500 8 8.500 19zM13.500 7l3.500 3.500" />)
export const IconeLixeira = icone(<path d="M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13M10.500 11v5M13.500 11v5" />)
export const IconeSortear = icone(<><path d="M4 7h3.500c5 0 4.500 10 9.500 10h3M4 17h3.500c1.700 0 2.800-1.100 3.700-2.600M14 8.600c.8-1 1.700-1.600 3-1.600h3" /><path d="m17.500 4.500 2.500 2.500-2.500 2.500M17.500 14.500 20 17l-2.500 2.500" /></>)
export const IconeBaixar = icone(<path d="M12 4v11M7.500 11 12 15.500 16.500 11M5 19.500h14" />)
export const IconeEnviar = icone(<path d="M12 15.500v-11M7.500 9 12 4.500 16.500 9M5 19.500h14" />)
export function IconeCoracao({ cheio, className = 'size-6' }: { cheio?: boolean; className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} fill={cheio ? 'var(--acao)' : 'none'} stroke={cheio ? 'var(--acao)' : 'currentColor'} strokeWidth="1.700" strokeLinejoin="round" aria-hidden="true"><path d="M12 20S4 15 4 9.300A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8 2.300C20 15 12 20 12 20Z" /></svg>
}
