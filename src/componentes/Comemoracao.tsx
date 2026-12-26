import type { Item } from '../dados/biblioteca'
import { diasEntre, formatarData } from '../lib/datas'
import { formatarNumero } from '../lib/numeros'
import { Botao } from './Basicos'
import { Capa } from './Capa'
import { Painel } from './Painel'

const PETALAS = Array.from({ length: 22 }, (_, i) => ({ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 7) * 0.16}s`, animationDuration: `${2.6 + (i % 5) * 0.45}s`, '--giro': `${(i % 2 ? 1 : -1) * (160 + i * 14)}deg`, '--desvio': `${((i * 23) % 80) - 40}px`, scale: String(0.7 + (i % 4) * 0.18), background: ['var(--acao)', 'var(--apoio)', 'var(--il-medio)', 'var(--linha)'][i % 4] }))

export function Comemoracao({ item, aoFechar }: { item?: Item; aoFechar(): void }) {
  const l = item?.atual
  const dias = l?.data_inicio && l.data_fim ? diasEntre(l.data_inicio, l.data_fim) + 1 : null
  return (
    <Painel aberto={!!item} aoFechar={aoFechar} titulo="Você terminou!">
      {item && l && (
        <div className="grid justify-items-center gap-5 text-center">
          <div aria-hidden="true" className="petalas">{PETALAS.map((p, i) => <i key={i} style={p as React.CSSProperties} />)}</div>
          <Capa livro={item.livro} className="chegada w-40" />
          <div>
            <p className="font-serif text-2xl text-titulo">{item.livro.titulo}</p>
            <p className="mt-2 text-suave">
              {[item.livro.total_paginas && `${formatarNumero(item.livro.total_paginas)} páginas`, dias && (dias === 1 ? 'em um dia' : `em ${dias} dias`), l.data_fim && `até ${formatarData(l.data_fim)}`].filter(Boolean).join(' · ')}
            </p>
          </div>
          <p>Suas estrelas e a resenha chegam na próxima etapa do app. O livro já está guardado entre os concluídos.</p>
          <Botao onClick={aoFechar} className="w-full">Que delícia</Botao>
        </div>
      )}
    </Painel>
  )
}
