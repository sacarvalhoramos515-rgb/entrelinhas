import { useId, useRef } from 'react'

const DESENHO = 'M12 2.800l2.800 5.900 6.400.8-4.700 4.500 1.200 6.400L12 17.300l-5.700 3.100 1.200-6.400L2.800 9.500l6.400-.8z'
const Cinco = ({ cheio }: { cheio?: boolean }) => (
  <svg viewBox="0 0 120 24" preserveAspectRatio="xMinYMid slice" className="block h-full" style={{ aspectRatio: '5 / 1' }} fill={cheio ? 'var(--acao)' : 'none'} stroke={cheio ? 'var(--acao)' : 'var(--campo)'} strokeWidth="1.400" strokeLinejoin="round" aria-hidden="true">
    {[0, 1, 2, 3, 4].map((i) => <path key={i} d={DESENHO} transform={`translate(${i * 24})`} />)}
  </svg>
)
export const porEstrelas = (n: number) => `${n.toLocaleString('pt-BR')} ${n <= 1 ? 'estrela' : 'estrelas'}`

export function Estrelas({ nota, className = 'h-6' }: { nota: number; className?: string }) {
  return (
    <span role="img" aria-label={porEstrelas(nota)} className={`relative inline-block ${className}`} style={{ aspectRatio: '5 / 1' }}>
      <Cinco />
      <span className="absolute inset-0 overflow-hidden" style={{ width: `${nota * 20}%` }}><Cinco cheio /></span>
    </span>
  )
}

/** Toque na metade esquerda da estrela para dar meia. No teclado, as setas andam de meia em meia. */
export function EscolherNota({ nota, aoMudar }: { nota: number | null; aoMudar(n: number | null): void }) {
  const id = useId()
  const alvo = useRef<HTMLDivElement>(null)
  const daPosicao = (x: number) => {
    const r = alvo.current!.getBoundingClientRect()
    return Math.min(5, Math.max(0.5, Math.ceil(((x - r.left) / r.width) * 10) / 2))
  }
  function tecla(e: React.KeyboardEvent) {
    const passo = { ArrowRight: 0.5, ArrowUp: 0.5, ArrowLeft: -0.5, ArrowDown: -0.5 }[e.key]
    const nova = passo ? Math.min(5, Math.max(0.5, (nota ?? 0) + passo)) : e.key === 'Home' ? 0.5 : e.key === 'End' ? 5 : null
    if (nova === null) return
    e.preventDefault()
    aoMudar(nova)
  }
  return (
    <div>
      <p id={id} className="mb-1 font-semibold text-titulo">Sua nota</p>
      <div className="flex flex-wrap items-center gap-x-4">
        <div
          ref={alvo} role="slider" tabIndex={0} aria-labelledby={id} aria-valuemin={0} aria-valuemax={5} aria-valuenow={nota ?? 0} aria-valuetext={nota ? porEstrelas(nota) : 'sem nota'} onKeyDown={tecla}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); aoMudar(daPosicao(e.clientX)) }}
          onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) aoMudar(daPosicao(e.clientX)) }}
          className="relative h-12 cursor-pointer touch-pan-y rounded-lg" style={{ aspectRatio: '5 / 1' }}
        >
          <Cinco />
          <span className="absolute inset-0 overflow-hidden" style={{ width: `${(nota ?? 0) * 20}%` }}><Cinco cheio /></span>
        </div>
        <span className="min-h-11 content-center tabular-nums">{nota ? <>{porEstrelas(nota)} <button type="button" onClick={() => aoMudar(null)} className="min-h-11 px-2 font-semibold text-acao-forte underline underline-offset-4">Tirar</button></> : <span className="text-suave">Toque ou arraste</span>}</span>
      </div>
    </div>
  )
}
