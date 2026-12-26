import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useAcoes } from '../componentes/Acoes'
import { Botao, Progresso } from '../componentes/Basicos'
import { CartaoLendo } from '../componentes/CartaoLendo'
import { FormMeta } from '../componentes/FormMeta'
import { IconeAjustes, IconeMais } from '../componentes/Icones'
import { MesaDeLeitura } from '../componentes/Ilustracoes'
import { Painel } from '../componentes/Painel'
import { useBiblioteca, useMeta, usePerfil } from '../dados/consultas'
import { ANO_DA_META, deISO, diasEntre, ehAquecimento, paraISO, porExtenso, saudacao, semanaDe } from '../lib/datas'
import { explicarErro } from '../lib/erros'
import { formatarNumero } from '../lib/numeros'
import { contar, diario } from '../lib/progresso'

export function Inicio() {
  const { data: perfil } = usePerfil()
  const agora = new Date()
  const hoje = paraISO(agora)
  return (
    <>
      <header className="mb-6 flex items-start justify-between gap-4 lg:mb-8">
        <div>
          <h1 className="text-4xl lg:text-5xl">{saudacao(agora.getHours())}{perfil?.nome ? `, ${perfil.nome}` : ''}</h1>
          <p className="mt-2 text-lg text-suave first-letter:uppercase">{porExtenso(hoje)}</p>
        </div>
        <Link to="/ajustes" aria-label="Ajustes" className="grid size-12 shrink-0 place-items-center rounded-full bg-cartao text-titulo lg:hidden"><IconeAjustes /></Link>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-7 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <LendoAgora />

        <div className="grid content-start gap-5 md:max-lg:grid-cols-2 lg:gap-7">
          <CartaoMeta hoje={hoje} />
          <CartaoSequencia hoje={hoje} />
        </div>
      </div>
    </>
  )
}

function LendoAgora() {
  const { adicionar } = useAcoes()
  const { itens, isPending, isError, error, data, refetch } = useBiblioteca()
  const ultimo = (i: (typeof itens)[number]) => i.registros.at(-1)?.criado_em ?? i.atual.criado_em
  const lendo = itens.filter((i) => i.atual.status === 'lendo').sort((a, b) => (ultimo(a) < ultimo(b) ? 1 : -1))
  if (isPending) return <div role="status" className="respirar min-h-96 rounded-3xl bg-faixa"><span className="sr-only">Carregando suas leituras</span></div>
  if (lendo.length)
    return (
      <section aria-labelledby="lendo" className="grid content-start gap-5 lg:gap-7">
        <h2 id="lendo" className="sr-only">Lendo agora</h2>
        {lendo.map((i, n) => <CartaoLendo key={i.livro.id} item={i} destaque={n === 0} />)}
      </section>
    )
  const falhou = isError && !data
  const temFila = itens.some((i) => i.atual.status === 'quero_ler')
  return (
    <section aria-labelledby="lendo" className="flex flex-col overflow-hidden rounded-3xl bg-faixa">
      <div className="px-6 pt-8 pb-6 text-center sm:px-10 lg:pt-12">
        <h2 id="lendo" className="text-3xl xl:text-[2.6rem]">{falhou ? 'Não consegui abrir seus livros' : itens.length ? 'Que livro vem agora?' : 'A mesa está posta para o primeiro livro'}</h2>
        <p className="mx-auto mt-3 max-w-[46ch] text-lg">
          {falhou ? explicarErro(error) : temFila ? 'Tem história esperando na sua estante. Abra uma e toque em “Começar a ler”.' : 'Digite o nome e a capa vem junto. O livro fica aqui, bem grande, com a página em que você parou.'}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {falhou ? <Botao onClick={() => refetch()}>Tentar de novo</Botao> : <Botao onClick={adicionar}><IconeMais className="size-5" /> Adicionar leitura</Botao>}
          {temFila && <Link to="/estante?situacao=quero_ler" className="inline-flex min-h-12 items-center rounded-full border-[1.5px] border-campo px-6 font-semibold text-titulo hover:bg-linha/50">Ver o que quero ler</Link>}
        </div>
      </div>
      <MesaDeLeitura className="mt-auto block w-full" />
    </section>
  )
}

function CartaoMeta({ hoje }: { hoje: string }) {
  const { data: meta, isLoading, isError, error, refetch } = useMeta(ANO_DA_META)
  const [editando, setEditando] = useState(false)
  const { acervo } = useBiblioteca()
  const feito = contar(acervo, String(ANO_DA_META))
  const aquecimento = contar(acervo, '2026-12')
  const temMeta = !!(meta?.livros || meta?.paginas)
  const faltam = diasEntre(hoje, `${ANO_DA_META}-01-01`)
  return (
    <section aria-labelledby="meta" className="rounded-3xl bg-cartao p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="meta" className="text-2xl">Meta de {ANO_DA_META}</h2>
        {temMeta && <button type="button" onClick={() => setEditando(true)} className="-my-3 min-h-11 px-1 font-semibold text-acao-forte underline decoration-apoio decoration-2 underline-offset-4">Mudar</button>}
      </div>
      {isLoading ? (
        <div role="status" className="respirar mt-5 grid gap-3"><span className="sr-only">Carregando a meta</span><span className="h-5 w-2/3 rounded-full bg-linha" /><span className="h-2.5 rounded-full bg-linha" /></div>
      ) : isError && meta === undefined ? (
        <><p role="alert" className="mt-3">{explicarErro(error)}</p><Botao tipo="contorno" onClick={() => refetch()} className="mt-4">Tentar de novo</Botao></>
      ) : temMeta ? (
        <div className="mt-5 grid gap-6">
          {meta.livros && <ItemMeta feito={feito.livros} total={meta.livros} nome={meta.livros === 1 ? 'livro' : 'livros'} />}
          {meta.paginas && <ItemMeta feito={feito.paginas} total={meta.paginas} nome={meta.paginas === 1 ? 'página' : 'páginas'} />}
        </div>
      ) : (
        <><p className="mt-3">Quantos livros cabem no seu ano? Escolha um número que dê vontade, não cobrança.</p><Botao tipo="contorno" onClick={() => setEditando(true)} className="mt-4">Definir meta</Botao></>
      )}
      {ehAquecimento(hoje) && (
        <p className="mt-5 border-t border-linha pt-4 text-suave">
{aquecimento.paginas > 0 || aquecimento.livros > 0
            ? <>No aquecimento de dezembro você já leu <strong className="text-titulo">{formatarNumero(aquecimento.paginas)} {aquecimento.paginas === 1 ? 'página' : 'páginas'}</strong>{aquecimento.livros > 0 && <> e terminou <strong className="text-titulo">{aquecimento.livros} {aquecimento.livros === 1 ? 'livro' : 'livros'}</strong></>}. A meta começa a contar em 01/01/{ANO_DA_META}, {faltam === 1 ? 'amanhã' : `daqui a ${faltam} dias`}.</>
            : <>Dezembro é aquecimento: o que você ler agora fica registrado, mas a meta só começa a contar em 01/01/{ANO_DA_META}, {faltam === 1 ? 'amanhã' : `daqui a ${faltam} dias`}.</>}
        </p>
      )}
      <Painel aberto={editando} aoFechar={() => setEditando(false)} titulo={`Meta de ${ANO_DA_META}`}><FormMeta aoSalvar={() => setEditando(false)} /></Painel>
    </section>
  )
}

function ItemMeta({ feito, total, nome }: { feito: number; total: number; nome: string }) {
  return (
    <div>
      <p className="mb-2.5"><strong className="text-2xl text-titulo">{formatarNumero(feito)}</strong> de {formatarNumero(total)} {nome}</p>
      <Progresso valor={(feito / total) * 100} rotulo={`Meta de ${nome}`} />
    </div>
  )
}

function CartaoSequencia({ hoje }: { hoje: string }) {
  const { acervo } = useBiblioteca()
  const dias = useMemo(() => diario(acervo), [acervo])
  return (
    <section aria-labelledby="sequencia" className="rounded-3xl bg-cartao p-6">
      <h2 id="sequencia" className="text-2xl">Sua semana</h2>
      <ol className="mt-5 grid grid-cols-7">
        {semanaDe(hoje).map((dia) => {
          const ehHoje = dia === hoje
          const leu = dias.has(dia)
          return (
            <li key={dia} aria-current={ehHoje ? 'date' : undefined} className="grid justify-items-center gap-1.5">
              <span className={`text-sm ${ehHoje ? 'font-bold text-titulo' : 'text-suave'}`}>{deISO(dia).toLocaleDateString('pt-BR', { weekday: 'short' }).slice(0, 3)}</span>
              <span className={`grid aspect-square w-[calc(100%-4px)] max-w-9 place-items-center rounded-full border-[1.5px] text-sm tabular-nums ${leu ? 'border-acao-forte bg-acao-forte font-bold text-sobre-acao' : ehHoje ? 'border-acao font-bold text-titulo' : 'border-linha text-suave'}`}>{deISO(dia).getDate()}</span>
              {leu && <span className="sr-only">dia com leitura</span>}
            </li>
          )
        })}
      </ol>
      <p className="mt-5">{dias.size ? 'Os dias em que você leu ficam coloridos.' : 'Cada dia com leitura ganha cor aqui. Comece quando quiser, no seu ritmo.'}</p>
    </section>
  )
}
