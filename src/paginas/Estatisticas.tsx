import { CabecalhoTela } from '../componentes/Basicos'
import { deISO, paraISO } from '../lib/datas'

const MESES = ['2026-12', ...Array.from({ length: 12 }, (_, i) => `2027-${String(i + 1).padStart(2, '0')}`)]

export function Estatisticas() {
  const hoje = paraISO(new Date())
  return (
    <>
      <CabecalhoTela titulo="Estatísticas">Um ano inteiro em branco, pronto para ganhar cor. Quanto mais páginas no dia, mais forte o rosa.</CabecalhoTela>
      <section aria-label="Calendário de leitura" className="rounded-3xl bg-cartao p-5 sm:p-8">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-10 xl:grid-cols-5">
          {MESES.map((mes) => <Mes key={mes} mes={mes} hoje={hoje} />)}
        </div>
      </section>
      <p className="mt-6 max-w-[60ch] text-suave">Os gráficos de páginas, gêneros e autores aparecem conforme você registra. A retrospectiva do mês e do ano também vai ficar aqui.</p>
    </>
  )
}

function Mes({ mes, hoje }: { mes: string; hoje: string }) {
  const [ano, m] = mes.split('-').map(Number)
  const dias = new Date(ano, m, 0).getDate()
  const nome = deISO(`${mes}-01`).toLocaleDateString('pt-BR', { month: 'long' })
  return (
    <div>
      <h2 className="mb-2.5 text-xl first-letter:uppercase">{nome}{ano === 2026 && <span className="block font-sans text-sm text-suave">2026, aquecimento</span>}</h2>
      <div aria-hidden="true" className="grid grid-cols-7 gap-1">
        {Array.from({ length: dias }, (_, i) => {
          const dia = `${mes}-${String(i + 1).padStart(2, '0')}`
          return <span key={dia} style={i === 0 ? { gridColumnStart: deISO(dia).getDay() + 1 } : undefined} className={`aspect-square rounded-[4px] border ${dia === hoje ? 'border-2 border-acao' : 'border-linha bg-fundo'}`} />
        })}
      </div>
    </div>
  )
}
