import { useId, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react'
import { IconeOlho, IconeOlhoFechado } from './Icones'

const BOTOES = {
  principal: 'bg-acao-forte text-sobre-acao shadow-flutua hover:brightness-95 active:scale-[.98]',
  contorno: 'border-[1.5px] border-campo text-titulo hover:bg-linha/50 active:scale-[.98]',
  leve: 'text-acao-forte underline decoration-apoio decoration-2 underline-offset-4 hover:decoration-acao',
}
export function Botao({ tipo = 'principal', ocupado, className = '', children, ...resto }: ButtonHTMLAttributes<HTMLButtonElement> & { tipo?: keyof typeof BOTOES; ocupado?: boolean }) {
  return (
    <button
      type="button"
      {...resto}
      disabled={resto.disabled || ocupado}
      aria-busy={ocupado || undefined}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-full ${tipo === 'leve' ? 'px-2' : 'px-6'} font-semibold transition disabled:cursor-default ${BOTOES[tipo]} ${tipo === 'principal' ? 'disabled:bg-linha disabled:text-suave disabled:shadow-none' : 'disabled:opacity-60'} ${className}`}
    >
      {children}
    </button>
  )
}

type CampoProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> & {
  rotulo: string
  aoMudar(valor: string): void
  ajuda?: string
  erro?: string | null
}
export function Campo({ rotulo, aoMudar, ajuda, erro, type = 'text', className = '', ...resto }: CampoProps) {
  const id = useId()
  const [visivel, setVisivel] = useState(false)
  const senha = type === 'password'
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-semibold text-titulo">{rotulo}</label>
      <div className="relative">
        <input
          id={id}
          type={senha && visivel ? 'text' : type}
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro || ajuda ? `${id}-nota` : undefined}
          onChange={(e) => aoMudar(e.target.value)}
          {...resto}
          className={`min-h-12 w-full rounded-xl border-[1.5px] border-campo bg-fundo px-4 text-base text-texto placeholder:text-suave/80 ${senha ? 'pr-13' : ''}`}
        />
        {senha && (
          <button type="button" onClick={() => setVisivel(!visivel)} aria-label={visivel ? 'Esconder senha' : 'Mostrar senha'} aria-pressed={visivel} className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-xl text-suave">
            {visivel ? <IconeOlho /> : <IconeOlhoFechado />}
          </button>
        )}
      </div>
      {(erro || ajuda) && <p id={`${id}-nota`} className={`mt-1.5 text-sm ${erro ? 'font-semibold text-acao-forte' : 'text-suave'}`}>{erro || ajuda}</p>}
    </div>
  )
}

export const Alerta = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="surgir rounded-xl border-[1.5px] border-acao bg-cartao px-4 py-3 text-titulo">{children}</p>
)

export function CabecalhoTela({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <header className="mb-7 lg:mb-9">
      <h1 className="text-4xl lg:text-5xl">{titulo}</h1>
      {children && <p className="mt-2.5 max-w-[60ch] text-lg text-suave">{children}</p>}
    </header>
  )
}

/** Barra com a fita marca-páginas pendurada no ponto em que está. */
export function Progresso({ valor, rotulo, trilho = 'bg-linha' }: { valor: number; rotulo: string; trilho?: string }) {
  const pct = Math.min(100, Math.max(0, valor))
  return (
    <div role="progressbar" aria-label={rotulo} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} className={`relative mb-3 h-2.5 rounded-full ${trilho}`}>
      <div className="h-full rounded-full bg-apoio transition-[width] duration-700 ease-out" style={{ width: `${pct}%` }} />
      <span className="fita absolute -top-1 h-6 w-3 transition-[left] duration-700 ease-out" style={{ left: `calc((100% - 12px) * ${pct / 100})` }} />
    </div>
  )
}

export function Carregando({ rotulo = 'Abrindo o seu diário…' }: { rotulo?: string }) {
  return (
    <div role="status" className="grid min-h-dvh place-content-center justify-items-center gap-4 text-suave">
      <span className="fita respirar h-14 w-6" />
      <p>{rotulo}</p>
    </div>
  )
}
