/** Desenhos feitos com as cores do tema, então mudam junto com o modo escuro. */
const C = { claro: 'var(--il-claro)', medio: 'var(--il-medio)', vivo: 'var(--il-vivo)', fundo: 'var(--il-fundo)' }

type Lombada = [largura: number, altura: number, cor: keyof typeof C, detalhe: keyof typeof C, enfeite: 'faixas' | 'rotulo' | 'losangos']
const LOMBADAS: Lombada[] = [
  [30, 150, 'fundo', 'medio', 'faixas'],
  [22, 128, 'medio', 'fundo', 'losangos'],
  [38, 166, 'vivo', 'claro', 'rotulo'],
  [18, 120, 'claro', 'vivo', 'faixas'],
  [28, 142, 'medio', 'claro', 'rotulo'],
]

function Livro({ x, l }: { x: number; l: Lombada }) {
  const [w, h, cor, det, enfeite] = l
  const y = 220 - h
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="2.500" fill={C[cor]} />
      <rect x={x + w - 5} y={y} width="5" height={h} rx="2" fill={C.fundo} opacity=".18" />
      <rect x={x + 2} y={y + 2} width="2.500" height={h - 4} rx="1" fill={C.claro} opacity=".35" />
      {enfeite === 'faixas' && [12, 17, h - 22, h - 17].map((d) => <rect key={d} x={x} y={y + d} width={w} height="2" fill={C[det]} />)}
      {enfeite === 'rotulo' && <><rect x={x + 6} y={y + 24} width={w - 12} height="44" rx="2" fill={C[det]} /><path d={`M${x + w / 2} ${y + 32}v28`} stroke={C[cor]} strokeWidth="2.500" strokeLinecap="round" /></>}
      {enfeite === 'losangos' && [26, 44, 62, 80].map((d) => <path key={d} d={`M${x + w / 2} ${y + d}l4 6-4 6-4-6z`} fill={C[det]} />)}
    </g>
  )
}

/** Mesa de leitura: livros em pé, um aberto com a fita, xícara e tulipas. */
export function MesaDeLeitura({ className = '' }: { className?: string }) {
  let x = 24
  return (
    <svg viewBox="0 0 560 262" className={className} aria-hidden="true">
      <circle cx="420" cy="108" r="98" fill="var(--il-lua)" />
      {LOMBADAS.map((l, i) => {
        const este = x
        x += l[0] + 2
        return <Livro key={i} x={este} l={l} />
      })}
      <g transform="translate(174 220) rotate(-13) translate(0 -220)"><Livro x={0} l={[26, 146, 'fundo', 'claro', 'faixas']} /></g>
      {/* livro aberto */}
      <path d="M226 226q4-9 14-9h196q10 0 14 9z" fill={C.fundo} />
      <path d="M338 217c-22-18-58-22-94-15v14c36-5 72-3 94 6 22-9 58-11 94-6v-14c-36-7-72-3-94 15Z" fill={C.medio} />
      <path d="M338 214c-20-22-56-28-90-20v14c36-6 70-2 90 10 20-12 54-16 90-10v-14c-34-8-70-2-90 20Z" fill={C.claro} />
      <path d="M338 214v4" stroke={C.medio} strokeWidth="2" />
      <path d="M262 198c20-2 38 0 56 8M270 204c16-1 30 1 44 6M414 198c-20-2-38 0-56 8M406 204c-16-1-30 1-44 6" stroke={C.medio} strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M376 197l11-3 6 45-7-5-5 7z" fill={C.vivo} />
      {/* vaso e tulipas */}
      <path d="M494 150C492 118 484 98 474 78M500 150c0-36 2-60 4-88M505 150c4-26 12-44 24-58" stroke={C.fundo} strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M498 146c-18-10-26-26-26-42 14 6 24 20 26 42ZM503 144c12-6 20-18 22-32-12 4-20 14-22 32Z" fill={C.fundo} opacity=".7" />
      <path d="M460 60q5 5 8 1 3-8 7-1 5 3 9-3c4 16-1 25-10 26-9 0-15-9-14-23Z" fill={C.vivo} />
      <path d="M490 40q6 6 9 1 4-9 8 0 4 5 9-1c4 17-2 27-13 27-10 0-16-10-13-27Z" fill={C.medio} />
      <path d="M519 74q6 5 9 1 4-8 8 1 4 4 8-1c3 15-3 24-13 24-9-1-14-10-12-25Z" fill={C.vivo} />
      <path d="M476 146h48c2 26 8 36 4 58-2 12-8 16-28 16s-26-4-28-16c-4-22 2-32 4-58Z" fill={C.claro} />
      <path d="M510 146h14c2 26 8 36 4 58-2 12-8 16-28 16 14-6 16-40 10-74Z" fill={C.medio} opacity=".6" />
      <path d="M474 172q26 8 52 0M472 182q28 9 56 0" stroke={C.vivo} strokeWidth="2.500" fill="none" />
      <path d="M0 220h560v7H0z" fill={C.vivo} />
      <path d="M0 227h560v35H0z" fill={C.fundo} />
      <path d="M376 220l17 0 0 26-8-6-9 6z" fill={C.vivo} />
    </svg>
  )
}

export function Logo({ className = 'size-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="var(--il-vivo)" />
      <path d="M32 19c-5-4-12-5-19-4v31c7-1 14 0 19 4 5-4 12-5 19-4V15c-7-1-14 0-19 4Z" fill={C.claro} />
      <path d="M32 19v31M18 24c3 0 6 .5 9 2M18 31c3 0 6 .5 9 2M18 38c3 0 6 .5 9 2" stroke={C.medio} strokeWidth="2.200" strokeLinecap="round" fill="none" />
      <path d="M39 15.500h7V36l-3.500-3.500L39 36Z" fill={C.fundo} />
    </svg>
  )
}
