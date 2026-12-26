import { useId, useRef, useState, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { deISO, formatarData, paraISO } from '../lib/datas'

const CAIXA = 'w-full rounded-xl border-[1.5px] border-campo bg-fundo px-4 text-base text-texto placeholder:text-suave/80'
const Rotulo = ({ id, children }: { id: string; children: ReactNode }) => <label htmlFor={id} className="mb-1.5 block font-semibold text-titulo">{children}</label>
const Nota = ({ id, erro, ajuda }: { id: string; erro?: string | null; ajuda?: string }) =>
  erro || ajuda ? <p id={`${id}-nota`} className={`mt-1.5 text-sm ${erro ? 'font-semibold text-acao-forte' : 'text-suave'}`}>{erro || ajuda}</p> : null

export function Selecao<T extends string>({ rotulo, valor, opcoes, aoMudar, rotuloOculto }: { rotulo: string; valor: T; opcoes: Record<T, string>; aoMudar(v: T): void; rotuloOculto?: boolean }) {
  const id = useId()
  return (
    <div>
      {rotuloOculto ? <label htmlFor={id} className="sr-only">{rotulo}</label> : <Rotulo id={id}>{rotulo}</Rotulo>}
      <div className="relative">
        <select id={id} value={valor} onChange={(e) => aoMudar(e.target.value as T)} className={`${CAIXA} min-h-12 appearance-none pr-11`}>
          {(Object.entries(opcoes) as [T, string][]).map(([v, nome]) => <option key={v} value={v}>{nome}</option>)}
        </select>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3.5 size-5 -translate-y-1/2 text-suave" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9.500 6 6 6-6" /></svg>
      </div>
    </div>
  )
}

export function AreaTexto({ rotulo, aoMudar, ajuda, ...resto }: Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange'> & { rotulo: string; aoMudar(v: string): void; ajuda?: string }) {
  const id = useId()
  return (
    <div>
      <Rotulo id={id}>{rotulo}</Rotulo>
      <textarea id={id} rows={5} aria-describedby={ajuda ? `${id}-nota` : undefined} onChange={(e) => aoMudar(e.target.value)} {...resto} className={`${CAIXA} block py-3`} />
      <Nota id={id} ajuda={ajuda} />
    </div>
  )
}

const lerData = (t: string): string | null => {
  const m = t.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
  if (!m) return null
  const iso = `${m[3]}-${m[2]}-${m[1]}`
  return paraISO(deISO(iso)) === iso ? iso : null // recusa 31/02
}

/** Data sempre em dd/mm/aaaa, em qualquer idioma de aparelho. O calendário do sistema abre pelo botão. */
export function CampoData({ rotulo, valor, aoMudar, max, min, erro }: { rotulo: string; valor: string | null; aoMudar(iso: string | null): void; max?: string; min?: string; erro?: string | null }) {
  const id = useId()
  const nativo = useRef<HTMLInputElement>(null)
  const [texto, setTexto] = useState<string | null>(null) // só enquanto a digitação está incompleta
  const mostrado = texto ?? (valor ? formatarData(valor) : '')
  const incompleto = texto !== null && texto.length > 0
  function digitar(t: string) {
    const d = t.replace(/\D/g, '').slice(0, 8)
    const mascara = [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('/')
    const iso = lerData(mascara)
    setTexto(iso ? null : mascara)
    aoMudar(iso)
  }
  const problema = erro ?? (incompleto && texto.length === 10 ? 'Essa data não existe.' : null)
  return (
    <div>
      <Rotulo id={id}>{rotulo}</Rotulo>
      <div className="relative">
        <input id={id} inputMode="numeric" autoComplete="off" placeholder="dd/mm/aaaa" value={mostrado} aria-invalid={problema ? true : undefined} aria-describedby={problema ? `${id}-nota` : undefined} onChange={(e) => digitar(e.target.value)} className={`${CAIXA} min-h-12 pr-13 tabular-nums`} />
        <button type="button" aria-label={`Abrir calendário: ${rotulo}`} onClick={() => { try { nativo.current?.showPicker() } catch { nativo.current?.focus() } }} className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-xl text-suave">
          <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 6.500h16V20H4zM4 10.500h16M8.500 4v4M15.500 4v4" /></svg>
        </button>
        <input ref={nativo} type="date" tabIndex={-1} aria-hidden="true" value={valor ?? ''} max={max} min={min} onChange={(e) => { setTexto(null); aoMudar(e.target.value || null) }} className="pointer-events-none absolute right-0 bottom-0 h-px w-12 opacity-0" />
      </div>
      <Nota id={id} erro={problema} />
    </div>
  )
}

export function Escolha<T extends string>({ rotulo, valor, opcoes, aoMudar }: { rotulo: string; valor: T; opcoes: Partial<Record<T, string>>; aoMudar(v: T): void }) {
  const nome = useId()
  return (
    <fieldset>
      <legend className="mb-1.5 font-semibold text-titulo">{rotulo}</legend>
      <div className="flex flex-wrap gap-2">
        {(Object.entries(opcoes) as [T, string][]).map(([v, texto]) => (
          <label key={v} className={`inline-flex min-h-11 items-center rounded-full border-[1.5px] px-4 transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-acao ${valor === v ? 'border-acao-forte bg-acao-forte font-semibold text-sobre-acao' : 'border-campo text-titulo hover:bg-linha/50'}`}>
            <input type="radio" name={nome} checked={valor === v} onChange={() => aoMudar(v)} className="sr-only" />
            {texto}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
