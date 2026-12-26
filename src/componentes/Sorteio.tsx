import { useEffect, useState } from 'react'
import type { Item } from '../dados/biblioteca'
import { useBiblioteca } from '../dados/consultas'
import { paraISO } from '../lib/datas'
import { mudarStatus } from '../lib/progresso'
import { formatarNumero } from '../lib/numeros'
import { useAcoes } from './Acoes'
import { Botao } from './Basicos'
import { Capa } from './Capa'
import { Painel } from './Painel'

const sortear = (lista: Item[], menos?: string) => {
  const outros = lista.length > 1 ? lista.filter((i) => i.livro.id !== menos) : lista
  return outros[Math.floor(Math.random() * outros.length)]?.livro.id ?? null
}

/** "O que ler agora?": as capas passam depressa e uma fica. */
export function Sorteio({ aberto, aoFechar }: { aberto: boolean; aoFechar(): void }) {
  return <Painel aberto={aberto} aoFechar={aoFechar} titulo="O que ler agora?">{aberto && <Roda aoFechar={aoFechar} />}</Painel>
}

function Roda({ aoFechar }: { aoFechar(): void }) {
  const { itens } = useBiblioteca()
  const { aplicar } = useAcoes()
  const fila = itens.filter((i) => i.atual.status === 'quero_ler')
  const [id, setId] = useState(() => sortear(fila))
  const [voltas, setVoltas] = useState(() => (fila.length > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 11 : 0))
  const item = fila.find((i) => i.livro.id === id)
  useEffect(() => {
    if (!voltas) return
    const t = setTimeout(() => { setId((x) => sortear(fila, x ?? undefined)); setVoltas(voltas - 1) }, 70 + (11 - voltas) * 16)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voltas])
  if (!item) return <p>Não há nenhum livro em “Quero ler”. Guarde alguns na estante e volte aqui para sortear.</p>
  const { livro, saga } = item
  return (
    <div className="grid justify-items-center gap-5 text-center">
      <Capa key={voltas ? 'girando' : livro.id} livro={livro} className={`w-44 ${voltas ? '' : 'chegada'}`} />
      <div aria-live="polite" className={`min-h-24 transition-opacity ${voltas ? 'opacity-0' : ''}`}>
        {!voltas && <><p className="font-serif text-[1.75rem] leading-tight text-titulo">{livro.titulo}</p><p className="mt-1.5 text-suave">{[livro.autores[0], livro.total_paginas && `${formatarNumero(livro.total_paginas)} páginas`].filter(Boolean).join(' · ')}</p>{saga && livro.volume !== null && <p className="mt-1 text-sm text-suave">{saga.nome}, volume {livro.volume.toLocaleString('pt-BR')}</p>}</>}
      </div>
      <div className="grid w-full gap-2">
        <Botao disabled={voltas > 0} onClick={() => { aoFechar(); void aplicar(item, mudarStatus(item, 'lendo', paraISO(new Date())), `Boa leitura com “${livro.titulo}”!`) }}>Começar a ler</Botao>
        {fila.length > 1 && <Botao tipo="contorno" disabled={voltas > 0} onClick={() => { setId(sortear(fila, id ?? undefined)); setVoltas(matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 7) }}>Sortear outro</Botao>}
      </div>
    </div>
  )
}
