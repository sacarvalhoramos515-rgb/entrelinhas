import { useMemo } from 'react'
import { CabecalhoTela } from '../componentes/Basicos'
import { useBiblioteca } from '../dados/consultas'
import { deISO, formatarData, paraISO } from '../lib/datas'
import { diario } from '../lib/progresso'

const MESES = ['2026-12', ...Array.from({ length: 12 }, (_, i) => `2027-${String(i + 1).padStart(2, '0')}`)]

export function Estatisticas() {
  const hoje = paraISO(new Date())
  const { acervo } = useBiblioteca()
  const dias = useMemo(() => diario(acervo), [acervo])
  return (
    <>
      <CabecalhoTela titulo="Estatísticas">{dias.size ? 'Quanto mais páginas no dia, mais forte o rosa.' : 'Um ano inteiro em branco, pronto para ganhar cor. Quanto mais páginas no dia, mais forte o rosa.'}</CabecalhoTela>
      <section aria-label="Calendário de leitura" className="rounded-3xl bg-cartao p-5 sm:p-8">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-10 xl:grid-cols-5">
          {MESES.map((mes) => <Mes key={mes} mes={mes} hoje={hoje} dias={dias} />)}
        </div>
      </section>
      <p className="mt-6 max-w-[60ch] text-suave">Os gráficos de páginas, gêneros e autores chegam na Etapa 4, e a retrospectiva do mês e do ano, na Etapa 5.</p>
    </>
  )
}

const tom = (paginas: number) => `var(--dia-${paginas >= 100 ? 4 : paginas >= 50 ? 3 : paginas >= 20 ? 2 : 1})`

function Mes({ mes, hoje, dias: lidos }: { mes: string; hoje: string; dias: Map<string, number> }) {
  const [ano, m] = mes.split('-').map(Number)
  const dias = new Date(ano, m, 0).getDate()
  const nome = deISO(`${mes}-01`).toLocaleDateString('pt-BR', { month: 'long' })
  return (
    <div>
      <h2 className="mb-2.5 text-xl first-letter:uppercase">{nome}{ano === 2026 && <span className="block font-sans text-sm text-suave">2026, aquecimento</span>}</h2>
      <div aria-hidden="true" className="grid grid-cols-7 gap-1">
        {Array.from({ length: dias }, (_, i) => {
          const dia = `${mes}-${String(i + 1).padStart(2, '0')}`
          return <span key={dia} title={lidos.has(dia) ? `${formatarData(dia)}: ${Math.round(lidos.get(dia)!)} páginas` : undefined} style={{ gridColumnStart: i === 0 ? deISO(dia).getDay() + 1 : undefined, background: lidos.has(dia) ? tom(lidos.get(dia)!) : undefined }} className={`aspect-square rounded-[4px] border ${dia === hoje ? 'border-2 border-acao' : 'border-linha bg-fundo'}`} />
        })}
      </div>
    </div>
  )
}
