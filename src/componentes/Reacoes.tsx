import type { ReactNode } from 'react'
import { REACOES, type Reacao } from '../dados/biblioteca'

const T = { fill: 'none', stroke: '#6b1238', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const coracao = (x: number) => <path d={`M${x} 14.200s-3.400-2-3.400-4.300a1.800 1.800 0 0 1 3.400-.8 1.800 1.800 0 0 1 3.400.8c0 2.300-3.400 4.300-3.400 4.300Z`} fill="#c2255c" />
const ROSTOS: Record<Reacao, ReactNode> = {
  amei: <>{coracao(9.6)}{coracao(18.4)}<path d="M9.500 17.500c1.200 3 7.800 3 9 0" {...T} /></>,
  chorei: <><path d="M7.500 11.500c1 1.200 3 1.200 4 0M16.500 11.500c1 1.200 3 1.200 4 0M11 20c1.300-2 4.700-2 6 0" {...T} /><path d="M9 14.500c-1 1.600-1.600 2.500-1.600 3.500a1.600 1.600 0 0 0 3.200 0c0-1-.6-1.900-1.600-3.500ZM19 14.500c-1 1.600-1.600 2.500-1.600 3.500a1.600 1.600 0 0 0 3.200 0c0-1-.6-1.900-1.600-3.500Z" fill="#d6336c" /></>,
  choque: <><circle cx="9.600" cy="11.500" r="1.700" fill="#6b1238" /><circle cx="18.400" cy="11.500" r="1.700" fill="#6b1238" /><path d="M7 7.600c.8-.9 2-1.300 3.200-1.100M21 7.600c-.8-.9-2-1.300-3.200-1.100" {...T} /><ellipse cx="14" cy="18.800" rx="2.500" ry="3.300" fill="#6b1238" /></>,
  raiva: <><path d="m7 8.800 4.300 2M21 8.800l-4.300 2M10 20.200c1.500-2.200 6.500-2.200 8 0" {...T} /><circle cx="10" cy="13" r="1.500" fill="#6b1238" /><circle cx="18" cy="13" r="1.500" fill="#6b1238" /></>,
  rindo: <><path d="M7.300 12.200c.9-2 3.300-2 4.200 0M16.500 12.200c.9-2 3.300-2 4.200 0" {...T} /><path d="M8.500 15.800h11c0 3.600-2.300 5.900-5.500 5.900s-5.500-2.300-5.500-5.900Z" fill="#6b1238" /><path d="M11 20.700c1.500-1.500 4.500-1.500 6 0-1.700 1.300-4.300 1.300-6 0Z" fill="#f78fb3" /></>,
}
const FUNDOS: Record<Reacao, string> = { amei: '#ffc2d6', chorei: '#ffd9e4', choque: '#fbb9ce', raiva: '#f284a9', rindo: '#ffcfdd' }

/** As reações são carinhas próprias do app: os emojis do sistema trariam amarelo e azul para dentro da tela. */
export const Rosto = ({ reacao, className = 'size-7', semNome }: { reacao: Reacao; className?: string; semNome?: boolean }) => (
  <svg viewBox="0 0 28 28" className={`shrink-0 ${className}`} {...(semNome ? { 'aria-hidden': true } : { role: 'img', 'aria-label': `Reação: ${REACOES[reacao]}` })}>
    <circle cx="14" cy="14" r="13" fill={FUNDOS[reacao]} stroke="#d6336c" strokeWidth="1" />
    {ROSTOS[reacao]}
  </svg>
)
