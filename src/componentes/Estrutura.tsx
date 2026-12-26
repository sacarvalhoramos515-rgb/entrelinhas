import { useState } from 'react'
import { NavLink, Outlet } from 'react-router'
import { DEMO, NOME_APP } from '../lib/supabase'
import { Botao } from './Basicos'
import { FaixaSemInternet } from './Avisos'
import { IconeAjustes, IconeComentarios, IconeEstante, IconeEstatisticas, IconeInicio, IconeMais } from './Icones'
import { Logo } from './Ilustracoes'
import { Painel } from './Painel'

const TELAS = [
  { para: '/', nome: 'Início', Icone: IconeInicio },
  { para: '/estante', nome: 'Estante', Icone: IconeEstante },
  { para: '/comentarios', nome: 'Comentários', Icone: IconeComentarios },
  { para: '/estatisticas', nome: 'Estatísticas', Icone: IconeEstatisticas },
]

export type ContextoTelas = { adicionar(): void }

export function Estrutura() {
  const [adicionando, setAdicionando] = useState(false)
  const adicionar = () => setAdicionando(true)
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[16.5rem_minmax(0,1fr)]">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-acao-forte focus:px-5 focus:py-3 focus:text-sobre-acao">Pular para o conteúdo</a>

      <aside className="sticky top-0 hidden h-dvh flex-col overflow-y-auto bg-cartao px-5 py-7 lg:flex">
        <div className="mb-8 flex items-center gap-3 px-2">
          <Logo />
          <span className="font-serif text-2xl text-titulo">{NOME_APP}</span>
        </div>
        <Botao onClick={adicionar} className="mb-7 w-full"><IconeMais className="size-5" /> Adicionar leitura</Botao>
        <nav aria-label="Principal" className="flex grow flex-col gap-1">
          {[...TELAS, { para: '/ajustes', nome: 'Ajustes', Icone: IconeAjustes }].map(({ para, nome, Icone }) => (
            <NavLink key={para} to={para} end={para === '/'} className={({ isActive }) => `relative flex min-h-12 items-center gap-3.5 rounded-xl px-4 transition-colors ${para === '/ajustes' ? 'mt-auto' : ''} ${isActive ? 'bg-faixa font-bold text-titulo' : 'font-medium text-suave hover:bg-faixa/60'}`}>
              {({ isActive }) => (<><Icone /> {nome}{isActive && <span className="fita surgir absolute top-0 right-4 h-8 w-3.5" />}</>)}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="min-w-0">
        <FaixaSemInternet />
        {DEMO && <p className="bg-faixa px-4 py-2 text-center text-sm text-titulo">Demonstração da Etapa 1: nada do que você mudar aqui fica salvo.</p>}
        <main id="conteudo" tabIndex={-1} className="mx-auto max-w-[76rem] px-4 pt-6 pb-[calc(7.5rem+env(safe-area-inset-bottom))] outline-none sm:px-8 lg:px-12 lg:pt-11 lg:pb-16">
          <Outlet context={{ adicionar } satisfies ContextoTelas} />
        </main>
      </div>

      <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-30 border-t border-linha bg-cartao pb-[env(safe-area-inset-bottom)] lg:hidden">
        <div className="mx-auto grid h-17 max-w-lg grid-cols-5">
          {TELAS.slice(0, 2).map((t) => <ItemInferior key={t.para} {...t} />)}
          <button type="button" onClick={adicionar} aria-label="Adicionar leitura" className="relative -top-5 grid size-15 place-items-center place-self-start justify-self-center rounded-full bg-acao-forte text-sobre-acao shadow-flutua ring-4 ring-fundo transition active:scale-95">
            <IconeMais className="size-7" />
          </button>
          {TELAS.slice(2).map((t) => <ItemInferior key={t.para} {...t} />)}
        </div>
      </nav>

      <Painel aberto={adicionando} aoFechar={() => setAdicionando(false)} titulo="Adicionar leitura">
        <p className="text-lg">Esta parte chega na Etapa 2. Você vai digitar o nome do livro e a capa, o autor e as páginas aparecem sozinhos.</p>
        <p className="mt-3 text-suave">Vai servir para livro, e-book, HQ, mangá e audiobook.</p>
        <Botao onClick={() => setAdicionando(false)} className="mt-6 w-full">Entendi</Botao>
      </Painel>
    </div>
  )
}

function ItemInferior({ para, nome, Icone }: (typeof TELAS)[number]) {
  return (
    <NavLink to={para} end={para === '/'} className={({ isActive }) => `relative flex flex-col items-center justify-end gap-1 pb-2.5 text-xs -outline-offset-4 ${isActive ? 'font-bold text-titulo' : 'font-medium text-suave'}`}>
      {({ isActive }) => (<>{isActive && <span className="fita surgir absolute top-0 h-4 w-3" />}<Icone /><span>{nome}</span></>)}
    </NavLink>
  )
}
