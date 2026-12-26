import { useState } from 'react'
import type { Livro } from '../dados/biblioteca'
import { useCapa } from '../lib/capas'

type Dados = Pick<Livro, 'titulo' | 'autores'>
// Uma capa é um objeto: suas cores não mudam com o tema.
export const CORES = [
  { fundo: '#8a1c4a', letra: '#ffe4ec', fio: '#f78fb3', forma: '#b93468' },
  { fundo: '#f9b3ca', letra: '#6b1238', fio: '#8a1c4a', forma: '#fbd0de' },
  { fundo: '#c2255c', letra: '#fff5f8', fio: '#ffc2d6', forma: '#a81a4c' },
  { fundo: '#ffd9e4', letra: '#8a1c4a', fio: '#d6336c', forma: '#fbb9ce' },
]
export const sorteio = (t: string) => [...t].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7)

/** Capa provisória: sempre a mesma para o mesmo livro. */
export function CapaProvisoria({ titulo, autores }: Dados) {
  const n = sorteio(titulo + autores.join())
  const c = CORES[n % 4]
  const desenho = Math.floor(n / 4) % 3
  const palavra = Math.max(...titulo.split(/\s+/).map((p) => p.length))
  const corpo = Math.min(titulo.length > 60 ? 8.5 : titulo.length > 32 ? 10.5 : titulo.length > 16 ? 13 : 15.5, (desenho === 1 ? 100 : 118) / palavra)
  return (
    <div aria-hidden="true" className="@container relative size-full overflow-hidden" style={{ background: c.fundo, color: c.letra }}>
      <svg viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="absolute inset-0 size-full" fill="none" stroke={c.fio} strokeWidth="1.500">
        {desenho === 0 && (<>
          <circle cx="100" cy="258" r="96" fill={c.forma} stroke="none" />
          <path d="M100 292c0-26-1-42-6-62M103 292c1-22 8-36 18-48" strokeWidth="3" strokeLinecap="round" />
          <path d="M80 204q6 6 9 0 4-10 9 0 5 6 10-1c4 18-1 30-13 30-11 0-18-11-15-29ZM111 224q5 4 8 0 4-8 8 0 4 5 9-1c3 15-2 24-12 24-10 0-15-9-13-23Z" fill={c.fio} stroke="none" />
        </>)}
        {desenho === 1 && (<>
          {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M24 ${190 + i * 11}h152`} opacity=".7" />)}
          <path d="M148 0h22v92l-11-11-11 11z" fill={c.forma} stroke="none" />
        </>)}
        {desenho === 2 && (<>
          <circle cx="100" cy="196" r="30" />
          <path d="M0 300V214c34-22 68-22 100 0 32-22 66-22 100 0v86z" fill={c.forma} stroke="none" />
          <path d="M100 214v86M0 226c34-20 68-20 100 0 32-20 66-20 100 0" />
        </>)}
        <rect x="9" y="9" width="182" height="282" rx="3" />
        <path d="M5 0v300" stroke={c.letra} strokeWidth="2.500" opacity=".18" />
      </svg>
      <div className="absolute inset-x-[11%] top-[13%] bottom-[10%] flex flex-col" style={{ paddingRight: desenho === 1 ? '17%' : 0 }}>
        <span className="-mt-[.25em] line-clamp-6 pt-[.25em] font-serif leading-[1.1] break-words" style={{ fontSize: `${corpo}cqw` }}>{titulo}</span>
        {autores[0] && <span className="mt-[5cqw] line-clamp-2 font-semibold" style={{ fontSize: '6.4cqw', lineHeight: 1.25 }}>{autores[0]}</span>}
      </div>
    </div>
  )
}

/** A capa do livro no formato 2:3. Se a imagem não vier, a provisória ocupa o lugar. */
export function Capa({ livro, className = '', imagem }: { livro: Dados & { capa_caminho: string | null }; className?: string; imagem?: string | null }) {
  const { url, carregando } = useCapa(imagem ? null : livro.capa_caminho)
  const [falhou, setFalhou] = useState<string | null>(null)
  const fonte = imagem ?? url
  return (
    <div className={`aspect-2/3 shrink-0 overflow-hidden rounded-[4px] bg-linha shadow-flutua ${className}`}>
      {fonte && falhou !== fonte ? (
        <img src={fonte} alt={`Capa de ${livro.titulo}`} onError={() => setFalhou(fonte)} className="surgir size-full object-cover" />
      ) : carregando ? (
        <div className="respirar size-full bg-faixa" />
      ) : (
        <CapaProvisoria {...livro} />
      )}
    </div>
  )
}
