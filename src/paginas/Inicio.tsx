import { useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import { Botao, Progresso } from '../componentes/Basicos'
import type { ContextoTelas } from '../componentes/Estrutura'
import { FormMeta } from '../componentes/FormMeta'
import { IconeAjustes, IconeMais } from '../componentes/Icones'
import { MesaDeLeitura } from '../componentes/Ilustracoes'
import { Painel } from '../componentes/Painel'
import { useMeta, usePerfil } from '../dados/consultas'
import { ANO_DA_META, deISO, diasEntre, ehAquecimento, paraISO, porExtenso, saudacao, semanaDe } from '../lib/datas'
import { explicarErro } from '../lib/erros'
import { formatarNumero } from '../lib/numeros'

export function Inicio() {
  const { adicionar } = useOutletContext<ContextoTelas>()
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

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-7 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <section aria-labelledby="lendo" className="flex flex-col overflow-hidden rounded-3xl bg-faixa">
          <div className="px-6 pt-8 pb-6 text-center sm:px-10 lg:pt-12">
            <h2 id="lendo" className="text-3xl xl:text-[2.6rem]">A mesa está posta para o primeiro livro</h2>
            <p className="mx-auto mt-3 max-w-[46ch] text-lg">Suas leituras do momento vão aparecer aqui, com a capa bem grande e a página em que você parou.</p>
            <Botao onClick={adicionar} className="mt-6"><IconeMais className="size-5" /> Adicionar leitura</Botao>
          </div>
          <MesaDeLeitura className="mt-auto block w-full" />
        </section>

        <div className="grid content-start gap-5 md:max-lg:grid-cols-2 lg:gap-7">
          <CartaoMeta hoje={hoje} />
          <CartaoSequencia hoje={hoje} />
        </div>
      </div>
    </>
  )
}

function CartaoMeta({ hoje }: { hoje: string }) {
  const { data: meta, isLoading, isError, error, refetch } = useMeta(ANO_DA_META)
  const [editando, setEditando] = useState(false)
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
          {meta.livros && <ItemMeta feito={0} total={meta.livros} nome={meta.livros === 1 ? 'livro' : 'livros'} />}
          {meta.paginas && <ItemMeta feito={0} total={meta.paginas} nome={meta.paginas === 1 ? 'página' : 'páginas'} />}
        </div>
      ) : (
        <><p className="mt-3">Quantos livros cabem no seu ano? Escolha um número que dê vontade, não cobrança.</p><Botao tipo="contorno" onClick={() => setEditando(true)} className="mt-4">Definir meta</Botao></>
      )}
      {ehAquecimento(hoje) && (
        <p className="mt-5 border-t border-linha pt-4 text-suave">
          Dezembro é aquecimento: o que você ler agora fica registrado, mas a meta só começa a contar em 01/01/{ANO_DA_META}, {faltam === 1 ? 'amanhã' : `daqui a ${faltam} dias`}.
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
  return (
    <section aria-labelledby="sequencia" className="rounded-3xl bg-cartao p-6">
      <h2 id="sequencia" className="text-2xl">Sua semana</h2>
      <ol className="mt-5 grid grid-cols-7">
        {semanaDe(hoje).map((dia) => {
          const ehHoje = dia === hoje
          return (
            <li key={dia} aria-current={ehHoje ? 'date' : undefined} className="grid justify-items-center gap-1.5">
              <span className={`text-sm ${ehHoje ? 'font-bold text-titulo' : 'text-suave'}`}>{deISO(dia).toLocaleDateString('pt-BR', { weekday: 'short' }).slice(0, 3)}</span>
              <span className={`grid aspect-square w-[calc(100%-4px)] max-w-9 place-items-center rounded-full border-[1.5px] text-sm tabular-nums ${ehHoje ? 'border-acao font-bold text-titulo' : 'border-linha text-suave'}`}>{deISO(dia).getDate()}</span>
            </li>
          )
        })}
      </ol>
      <p className="mt-5">Cada dia com leitura ganha cor aqui. Comece quando quiser, no seu ritmo.</p>
    </section>
  )
}
