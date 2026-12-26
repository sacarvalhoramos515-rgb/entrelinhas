import { useMemo, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { CabecalhoTela } from '../componentes/Basicos'
import { Selecao } from '../componentes/Campos'
import { Capa } from '../componentes/Capa'
import { Estrelas } from '../componentes/Estrelas'
import { Barras, Colunas } from '../componentes/Graficos'
import { useBiblioteca } from '../dados/consultas'
import { deISO, formatarData, paraISO } from '../lib/datas'
import { anoDaMeta, resumir, type Lida } from '../lib/jornada'
import { formatarNumero } from '../lib/numeros'
import { diario } from '../lib/progresso'

const AQUECIMENTO = '2026-12'
const mesesDe = (ano: number) => Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, '0')}`)
const Quadro = ({ titulo, children, className = '' }: { titulo: string; children: ReactNode; className?: string }) => (
  <section className={`min-w-0 rounded-3xl bg-cartao p-5 sm:p-7 ${className}`}><h2 className="mb-5 text-2xl">{titulo}</h2>{children}</section>
)

export function Estatisticas() {
  const hoje = paraISO(new Date())
  const { acervo } = useBiblioteca()
  const [params, setParams] = useSearchParams()
  const dias = useMemo(() => diario(acervo), [acervo])
  const ano = anoDaMeta(hoje)
  const opcoes: Record<string, string> = { ...Object.fromEntries(Array.from({ length: ano - 2026 }, (_, i) => [`ano${ano - i}`, String(ano - i)])), aquecimento: 'Dezembro de 2026' }
  const escolha = params.get('de') && params.get('de')! in opcoes ? params.get('de')! : hoje < '2027' ? 'aquecimento' : `ano${ano}`
  const periodo = escolha === 'aquecimento' ? AQUECIMENTO : escolha.slice(3)
  const r = useMemo(() => resumir(acervo, periodo), [acervo, periodo])
  const vazio = !r.livros && !r.diasLidos
  const calendario = periodo === AQUECIMENTO || periodo === '2027' ? [AQUECIMENTO, ...mesesDe(2027)] : mesesDe(Number(periodo))

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-x-6">
        <CabecalhoTela titulo="Estatísticas" />
        <div className="mb-6 w-full min-[440px]:w-56"><Selecao rotulo="Período" rotuloOculto valor={escolha} opcoes={opcoes} aoMudar={(v) => setParams({ de: v }, { replace: true })} /></div>
      </div>

      {vazio ? (
        <p className="mb-6 max-w-[60ch] text-lg text-suave">{periodo === AQUECIMENTO ? 'Quando você registrar a primeira leitura, os números aparecem aqui.' : `${periodo} ainda está em branco, pronto para ganhar cor.`}</p>
      ) : (
        <div className="mb-5 grid gap-5 lg:mb-7 lg:gap-7">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-6 rounded-3xl bg-faixa p-5 sm:p-7 lg:grid-cols-5">
            <Numero valor={formatarNumero(r.livros)} nome={r.livros === 1 ? 'livro terminado' : 'livros terminados'} />
            <Numero valor={formatarNumero(r.paginas)} nome={r.paginas === 1 ? 'página lida' : 'páginas lidas'} />
            <Numero valor={formatarNumero(r.diasLidos)} nome={r.diasLidos === 1 ? 'dia com leitura' : 'dias com leitura'} />
            <Numero valor={formatarNumero(r.sequencia)} nome={r.sequencia === 1 ? 'dia na maior sequência' : 'dias na maior sequência'} />
            <Numero valor={r.media === null ? '–' : r.media.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} nome="nota média" />
          </dl>
          <Quadro titulo={periodo.length === 4 ? 'Páginas por mês' : 'Páginas por dia'}>
            <Colunas rotulo="Páginas lidas" dados={r.serie.map(({ chave, paginas }) => ({ valor: paginas, nome: chave.length === 7 ? deISO(`${chave}-01`).toLocaleDateString('pt-BR', { month: 'long' }) : formatarData(chave), curto: chave.length === 7 ? deISO(`${chave}-01`).toLocaleDateString('pt-BR', { month: 'short' }).slice(0, 3) : String(Number(chave.slice(8))) }))} />
          </Quadro>
          {r.livros > 0 && (
            <div className="grid gap-5 lg:grid-cols-2 lg:gap-7">
              {r.generos.length > 0 && <Quadro titulo="Gêneros"><Barras dados={r.generos} unidade={['livro', 'livros']} /></Quadro>}
              {r.autores.length > 0 && <Quadro titulo="Autores"><Barras dados={r.autores} unidade={['livro', 'livros']} /></Quadro>}
              {r.rapido && <Quadro titulo="Leitura mais rápida"><LivroEmFoco lida={r.rapido}>{r.rapido.dias === 1 ? 'Começou e terminou no mesmo dia' : `${r.rapido.dias} dias, do começo ao fim`}</LivroEmFoco></Quadro>}
              {r.melhor && <Quadro titulo="Nota mais alta"><LivroEmFoco lida={r.melhor}><Estrelas nota={r.melhor.leitura.nota!} className="h-7" /></LivroEmFoco></Quadro>}
            </div>
          )}
          <Link to={`/retrospectiva?de=${periodo}`} className="flex min-h-16 items-center gap-4 rounded-3xl bg-acao-forte px-6 py-4 font-serif text-xl text-sobre-acao transition hover:brightness-95">
            <span className="grow">Ver a retrospectiva e baixar a imagem</span>
            <svg viewBox="0 0 24 24" className="size-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </Link>
        </div>
      )}

      <Quadro titulo="Calendário de leitura">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-10 xl:grid-cols-5">
          {calendario.map((mes) => <Mes key={mes} mes={mes} hoje={hoje} dias={dias} />)}
        </div>
        <p className="mt-7 flex flex-wrap items-center gap-2 text-sm text-suave">Menos páginas {[1, 2, 3, 4].map((n) => <span key={n} aria-hidden="true" className="size-4 rounded-[4px]" style={{ background: `var(--dia-${n})` }} />)} mais páginas</p>
      </Quadro>
    </>
  )
}

const Numero = ({ valor, nome }: { valor: string; nome: string }) => (
  <div className="flex flex-col-reverse justify-end"><dt className="text-suave">{nome}</dt><dd className="font-serif text-4xl text-titulo lg:text-[2.75rem]">{valor}</dd></div>
)
const LivroEmFoco = ({ lida: { livro }, children }: { lida: Lida; children: ReactNode }) => (
  <Link to={`/livro/${livro.id}`} className="flex items-center gap-5 rounded-lg"><Capa livro={livro} className="w-20" /><span className="grid min-w-0 gap-1.5"><span className="line-clamp-2 font-serif text-xl leading-tight text-titulo">{livro.titulo}</span><span className="text-suave">{children}</span></span></Link>
)

const tom = (paginas: number) => `var(--dia-${paginas >= 100 ? 4 : paginas >= 50 ? 3 : paginas >= 20 ? 2 : 1})`

function Mes({ mes, hoje, dias: lidos }: { mes: string; hoje: string; dias: Map<string, number> }) {
  const [ano, m] = mes.split('-').map(Number)
  const dias = new Date(ano, m, 0).getDate()
  const nome = deISO(`${mes}-01`).toLocaleDateString('pt-BR', { month: 'long' })
  const noMes = [...lidos].filter(([d]) => d.startsWith(mes))
  return (
    <div>
      <h3 className="mb-2.5 text-xl first-letter:uppercase">{nome}{ano === 2026 && <span className="block font-sans text-sm text-suave">2026, aquecimento</span>}</h3>
      {noMes.length > 0 && <p className="sr-only">{noMes.length} dias com leitura, {Math.round(noMes.reduce((s, [, n]) => s + n, 0))} páginas.</p>}
      <div aria-hidden="true" className="grid grid-cols-7 gap-1">
        {Array.from({ length: dias }, (_, i) => {
          const dia = `${mes}-${String(i + 1).padStart(2, '0')}`
          return <span key={dia} title={lidos.has(dia) ? `${formatarData(dia)}: ${Math.round(lidos.get(dia)!)} páginas` : undefined} style={{ gridColumnStart: i === 0 ? deISO(dia).getDay() + 1 : undefined, background: lidos.has(dia) ? tom(lidos.get(dia)!) : undefined }} className={`aspect-square rounded-[4px] border ${dia === hoje ? 'border-2 border-acao' : 'border-linha bg-fundo'}`} />
        })}
      </div>
    </div>
  )
}
