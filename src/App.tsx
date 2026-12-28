import { Component, useEffect, useRef, type ReactNode } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router'
import { ProvedorAcoes } from './componentes/Acoes'
import { Botao, CabecalhoTela, Carregando } from './componentes/Basicos'
import { Estrutura } from './componentes/Estrutura'
import { usePerfil } from './dados/consultas'
import { useSincronizarWidget } from './dados/widget'
import { useSessao } from './lib/sessao'
import { configurado, NOME_APP } from './lib/supabase'
import { definirTema } from './lib/tema'
import { Entrar, NovaSenha } from './paginas/Acesso'
import { Ajustes } from './paginas/Ajustes'
import { ClubeDoLivro } from './paginas/Clube'
import { Comentarios } from './paginas/Comentarios'
import { Estante } from './paginas/Estante'
import { Estatisticas } from './paginas/Estatisticas'
import { Inicio } from './paginas/Inicio'
import { PaginaLivro } from './paginas/Livro'
import { Retrospectiva } from './paginas/Retrospectiva'

export function App() {
  const { estado } = useSessao()
  const { pathname } = useLocation()
  if (!configurado) return <FaltaConfigurar />
  if (pathname === '/nova-senha') return <NovaSenha />
  if (estado.fase === 'carregando') return <Carregando />
  if (estado.fase === 'fora') return <Entrar />
  return (
    <Fragmento key={estado.usuaria.id}>
      <Routes>
        <Route element={<ProvedorAcoes><Estrutura /></ProvedorAcoes>}>
          <Route index element={<Inicio />} />
          <Route path="estante" element={<Estante />} />
          <Route path="estante/clube" element={<ClubeDoLivro />} />
          <Route path="livro/:id" element={<PaginaLivro />} />
          <Route path="comentarios" element={<Comentarios />} />
          <Route path="estatisticas" element={<Estatisticas />} />
          <Route path="retrospectiva" element={<Retrospectiva />} />
          <Route path="ajustes" element={<Ajustes />} />
          <Route path="*" element={<NaoEncontrada />} />
        </Route>
      </Routes>
    </Fragmento>
  )
}

/** Efeitos que valem para todas as telas internas. */
function Fragmento({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const { data: perfil } = usePerfil()
  const temaDaConta = perfil?.tema
  useEffect(() => {
    if (temaDaConta) definirTema(temaDaConta)
  }, [temaDaConta])
  useSincronizarWidget()
  const primeira = useRef(true)
  useEffect(() => {
    if (primeira.current) return void (primeira.current = false)
    scrollTo(0, 0)
    document.getElementById('conteudo')?.focus({ preventScroll: true })
  }, [pathname])
  return children
}

const NaoEncontrada = () => (
  <>
    <CabecalhoTela titulo="Essa página foi arrancada">Não encontrei nada neste endereço.</CabecalhoTela>
    <Link to="/" className="inline-flex min-h-11 items-center font-semibold text-acao-forte underline underline-offset-4">Voltar ao início</Link>
  </>
)

const FaltaConfigurar = () => (
  <main className="mx-auto grid min-h-dvh max-w-lg place-content-center px-6">
    <h1 className="text-4xl">Falta ligar o banco</h1>
    <p className="mt-3 text-lg">O {NOME_APP} foi publicado, mas ainda não sabe onde guardar seus dados. Na Vercel, preencha <strong>VITE_SUPABASE_URL</strong> e <strong>VITE_SUPABASE_PUBLISHABLE_KEY</strong> e publique de novo. O passo a passo está no arquivo GUIA.md.</p>
  </main>
)

/** Última rede de proteção: um erro inesperado mostra esta tela em vez de uma página vazia. */
export class Protecao extends Component<{ children: ReactNode }, { quebrou: boolean }> {
  state = { quebrou: false }
  static getDerivedStateFromError = () => ({ quebrou: true })
  render() {
    if (!this.state.quebrou) return this.props.children
    return (
      <main className="mx-auto grid min-h-dvh max-w-lg place-content-center gap-4 px-6">
        <h1 className="text-4xl">Tropecei numa página</h1>
        <p className="text-lg">O que você salvou continua guardado. Recarregar costuma resolver.</p>
        <Botao onClick={() => location.reload()} className="justify-self-start">Recarregar</Botao>
      </main>
    )
  }
}
