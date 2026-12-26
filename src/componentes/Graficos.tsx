import { formatarNumero } from '../lib/numeros'

/** Colunas de páginas por mês (ou por dia). Passe o mouse ou toque para ver cada valor. */
export function Colunas({ dados, rotulo }: { dados: { nome: string; curto: string; valor: number }[]; rotulo: string }) {
  const maior = Math.max(...dados.map((d) => d.valor), 1)
  const muitos = dados.length > 12
  return (
    <figure>
      <div aria-hidden="true" className={`flex h-52 items-end border-b-[1.5px] border-campo ${muitos ? 'gap-px sm:gap-0.5' : 'gap-1 sm:gap-2'}`}>
        {dados.map((d, i) => (
          <div key={d.nome} tabIndex={-1} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end outline-none">
            <span className="mx-auto block w-full max-w-9 rounded-t-[4px] bg-acao transition-[height,background-color] duration-700 group-hover:bg-titulo group-focus:bg-titulo" style={{ height: d.valor ? `max(3px, ${(d.valor / maior) * 86}%)` : 0 }} />
            {d.valor === maior && <span className={`absolute left-1/2 -translate-x-1/2 pb-1 text-sm font-bold whitespace-nowrap text-titulo tabular-nums group-hover:opacity-0 ${muitos && i > dados.length - 3 ? '-translate-x-full' : ''}`} style={{ bottom: `${(d.valor / maior) * 86}%` }}>{formatarNumero(d.valor)}</span>}
            <span className={`pointer-events-none absolute z-10 rounded-lg bg-titulo px-2.5 py-1.5 text-sm font-semibold whitespace-nowrap text-fundo opacity-0 group-hover:opacity-100 group-focus:opacity-100 ${i < dados.length / 3 ? 'left-0' : i > (dados.length * 2) / 3 ? 'right-0' : 'left-1/2 -translate-x-1/2'}`} style={{ bottom: `calc(${(d.valor / maior) * 86}% + 4px)` }}>{d.nome}: {formatarNumero(d.valor)}</span>
          </div>
        ))}
      </div>
      <div aria-hidden="true" className={`mt-2 flex text-center text-xs text-suave sm:text-sm ${muitos ? 'gap-px sm:gap-0.5' : 'gap-1 sm:gap-2'}`}>
        {dados.map((d, i) => <span key={d.nome} className="min-w-0 flex-1 overflow-visible whitespace-nowrap">{!muitos || i % 5 === 4 || i === 0 ? d.curto : ''}</span>)}
      </div>
      <table className="sr-only"><caption>{rotulo}</caption><tbody>{dados.map((d) => <tr key={d.nome}><th scope="row">{d.nome}</th><td>{formatarNumero(d.valor)}</td></tr>)}</tbody></table>
    </figure>
  )
}

export function Barras({ dados, unidade }: { dados: [string, number][]; unidade: [string, string] }) {
  const maior = Math.max(...dados.map(([, n]) => n), 1)
  return (
    <ul className="grid gap-4">
      {dados.map(([nome, n]) => (
        <li key={nome}>
          <div className="mb-1.5 flex items-baseline justify-between gap-4"><span className="min-w-0 break-words">{nome}</span><span className="shrink-0 text-suave tabular-nums"><strong className="text-titulo">{n}</strong> {n === 1 ? unidade[0] : unidade[1]}</span></div>
          <div aria-hidden="true" className={`h-3 rounded-r-[4px] ${nome === 'Outros' ? 'bg-apoio' : 'bg-acao'}`} style={{ width: `${(n / maior) * 100}%` }} />
        </li>
      ))}
    </ul>
  )
}
