import { useEffect, useRef, useState } from 'react'
import { explicarErroDoClube, quemIndicou, useAcoesDoClube, type Clube, type LivroDoClube } from '../dados/clube'
import { explicarErro } from '../lib/erros'
import { formatarNumero } from '../lib/numeros'
import { useUsuaria } from '../lib/sessao'
import { Alerta, Botao } from './Basicos'
import { Capa } from './Capa'
import { Painel } from './Painel'

type Props = { clube: Clube; indicados: LivroDoClube[]; aberto: boolean; aoFechar(): void; aoComecar(l: LivroDoClube): void }
export function SorteioClube(p: Props) {
  return <Painel aberto={p.aberto} aoFechar={p.aoFechar} titulo="O próximo do clube">{p.aberto && <Roda {...p} />}</Painel>
}

/** O servidor escolhe; as capas passam até a resposta chegar e a sorteada fica. */
function Roda({ clube, indicados, aoFechar, aoComecar }: Props) {
  const { id: eu } = useUsuaria()
  const { sortear, atualizar } = useAcoesDoClube()
  const [fila] = useState(indicados)
  const [volta, setVolta] = useState(0)
  const [saiu, setSaiu] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [tentativa, setTentativa] = useState(0)
  const pediu = useRef(-1)
  const calma = matchMedia('(prefers-reduced-motion: reduce)').matches
  const minimo = calma || fila.length < 2 ? 0 : 12
  const parou = saiu !== null && volta >= minimo

  useEffect(() => {
    if (pediu.current === tentativa) return
    pediu.current = tentativa
    sortear().then(setSaiu, (e) => setErro(explicarErroDoClube(e) ?? explicarErro(e)))
  }, [sortear, tentativa])
  useEffect(() => {
    if (parou || erro || calma) return
    const t = setTimeout(() => setVolta((v) => v + 1), 80 + Math.min(volta, 12) * 16)
    return () => clearTimeout(t)
  }, [volta, parou, erro, calma])
  useEffect(() => { if (parou) void atualizar() }, [parou]) // eslint-disable-line react-hooks/exhaustive-deps

  if (erro) return <div className="grid gap-4"><Alerta>{erro}</Alerta><Botao onClick={() => { setErro(null); setVolta(0); setTentativa(tentativa + 1) }}>Tentar de novo</Botao></div>
  // Se a amiga indicou ou sorteou agora mesmo, o livro pode ter chegado depois de o painel abrir.
  const livro = parou ? (clube.livros.find((l) => l.id === saiu) ?? fila.find((l) => l.id === saiu)) : fila[volta % fila.length]
  if (!livro) return <p role="status" className="respirar py-16 text-center text-suave">Buscando o livro sorteado…</p>
  const quem = quemIndicou(livro, clube.membros, eu)
  return (
    <div className="grid justify-items-center gap-5 text-center">
      <Capa key={parou ? livro.id : 'girando'} livro={livro} className={`w-44 ${parou ? 'chegada' : ''}`} />
      <div aria-live="polite" className={`min-h-24 transition-opacity ${parou ? '' : 'opacity-0'}`}>
        {parou && <><p className="font-serif text-[1.75rem] leading-tight text-titulo">{livro.titulo}</p><p className="mt-1.5 text-suave">{[livro.autores[0], livro.total_paginas && `${formatarNumero(livro.total_paginas)} páginas`].filter(Boolean).join(' · ')}</p>{quem && <p className="mt-1 font-semibold text-titulo">Indicado por {quem}</p>}</>}
      </div>
      <div className="grid w-full gap-2">
        <Botao disabled={!parou} onClick={() => { aoFechar(); aoComecar(livro) }}>Começar a ler</Botao>
        <Botao tipo="contorno" disabled={!parou} onClick={aoFechar}>Ver na estante do clube</Botao>
      </div>
    </div>
  )
}
