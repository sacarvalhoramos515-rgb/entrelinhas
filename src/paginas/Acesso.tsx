import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { FaixaSemInternet, useAviso } from '../componentes/Avisos'
import { Alerta, Botao, Campo, Carregando } from '../componentes/Basicos'
import { MesaDeLeitura } from '../componentes/Ilustracoes'
import { explicarErro } from '../lib/erros'
import { useRascunho } from '../lib/rascunho'
import { useSessao } from '../lib/sessao'
import { DEMO, NOME_APP } from '../lib/supabase'

function Moldura({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <FaixaSemInternet />
      <div className="grid grow grid-rows-[auto_1fr] lg:grid-cols-[1.15fr_1fr] lg:grid-rows-1">
        <div className="flex flex-col bg-faixa">
          <div className="px-6 pt-9 text-center lg:my-auto lg:px-14 lg:pt-14 lg:text-left">
            <p className="font-serif text-5xl text-titulo sm:text-6xl lg:text-8xl">{NOME_APP}</p>
            <p className="mt-3 text-lg lg:mt-6 lg:max-w-[30ch] lg:text-2xl">Tudo o que acontece entre você e os livros, guardado num lugar só.</p>
          </div>
          <div className="relative mt-5 lg:mt-10">
            {/* continua a prateleira até as bordas quando a tela é mais larga que o desenho */}
            <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[16.03%] bg-[linear-gradient(var(--il-vivo)_16.7%,var(--il-fundo)_16.7%)]" />
            <MesaDeLeitura className="relative mx-auto block w-full max-w-md lg:max-w-none" />
          </div>
        </div>
        <main className="mx-auto w-full max-w-md self-center px-6 py-9 lg:py-14">{children}</main>
      </div>
    </div>
  )
}

export function Entrar() {
  const { entrar, pedirNovaSenha } = useSessao()
  const email = useRascunho('email', DEMO ? 'voce@exemplo.com' : '')
  const [senha, setSenha] = useState(DEMO ? 'demonstracao' : '')
  const [modo, setModo] = useState<'entrar' | 'esqueci' | 'enviado'>('entrar')
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  async function enviar() {
    setErro(null)
    if (!/^\S+@\S+\.\S+$/.test(email.valor.trim())) return setErro('Confira o e-mail: falta alguma parte.')
    if (modo === 'entrar' && !senha) return setErro('Digite sua senha.')
    setOcupado(true)
    try {
      if (modo === 'entrar') await entrar(email.valor, senha)
      else {
        await pedirNovaSenha(email.valor)
        setModo('enviado')
      }
    } catch (e) {
      setErro(explicarErro(e))
    } finally {
      setOcupado(false)
    }
  }
  const trocar = (m: typeof modo) => { setErro(null); setModo(m) }

  if (modo === 'enviado')
    return (
      <Moldura>
        <h1 className="text-4xl">Olhe seu e-mail</h1>
        <p className="mt-3 text-lg">Se <strong>{email.valor}</strong> tiver conta aqui, chega em instantes um link para criar outra senha. Vale conferir a caixa de spam.</p>
        <Botao tipo="contorno" onClick={() => trocar('entrar')} className="mt-7 w-full">Voltar para o login</Botao>
      </Moldura>
    )
  return (
    <Moldura>
      <h1 className="text-4xl">{modo === 'entrar' ? 'Que bom ver você' : 'Criar outra senha'}</h1>
      <p className="mt-2.5 text-lg text-suave">{modo === 'entrar' ? 'Entre para continuar de onde parou.' : 'Envio um link para o seu e-mail.'}</p>
      <form noValidate className="mt-7 grid gap-5" onSubmit={(e) => { e.preventDefault(); void enviar() }}>
        <Campo rotulo="E-mail" type="email" name="email" autoComplete="username" inputMode="email" autoCapitalize="none" readOnly={DEMO} value={email.valor} aoMudar={email.mudar} />
        {modo === 'entrar' && <Campo rotulo="Senha" type="password" name="senha" autoComplete="current-password" readOnly={DEMO} value={senha} aoMudar={setSenha} ajuda={DEMO ? 'Na demonstração é só tocar em Entrar.' : undefined} />}
        {erro && <Alerta>{erro}</Alerta>}
        <Botao type="submit" ocupado={ocupado} className="w-full">{ocupado ? 'Um instante…' : modo === 'entrar' ? 'Entrar' : 'Enviar link'}</Botao>
        <Botao tipo="leve" onClick={() => trocar(modo === 'entrar' ? 'esqueci' : 'entrar')} className="justify-self-center">{modo === 'entrar' ? 'Esqueci minha senha' : 'Lembrei, voltar'}</Botao>
      </form>
    </Moldura>
  )
}

/** Serve para o link do e-mail de recuperação e para "Trocar senha" nos Ajustes. */
export function NovaSenha() {
  const { estado, trocarSenha } = useSessao()
  const avisar = useAviso()
  const ir = useNavigate()
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  // Lido uma vez: o Supabase devolve o motivo no endereço quando o link já venceu.
  const [linkVencido] = useState(() => !DEMO && /error_code=/.test(location.hash))

  if (estado.fase === 'carregando') return <Carregando />
  if (estado.fase === 'fora' || linkVencido)
    return (
      <Moldura>
        <h1 className="text-4xl">Este link não vale mais</h1>
        <p className="mt-3 text-lg">Os links de senha vencem rápido e só funcionam uma vez. Peça outro na tela de login, em “Esqueci minha senha”.</p>
        <Link to="/" replace className="mt-7 inline-flex min-h-12 items-center font-semibold text-acao-forte underline decoration-apoio decoration-2 underline-offset-4">{estado.fase === 'fora' ? 'Ir para o login' : 'Voltar ao início'}</Link>
      </Moldura>
    )
  async function enviar() {
    setErro(null)
    if (senha.length < 8) return setErro('Use pelo menos 8 caracteres.')
    setOcupado(true)
    try {
      await trocarSenha(senha)
      avisar('Senha trocada.')
      ir('/', { replace: true })
    } catch (e) {
      setErro(explicarErro(e))
    } finally {
      setOcupado(false)
    }
  }
  return (
    <Moldura>
      <h1 className="text-4xl">Nova senha</h1>
      <form noValidate className="mt-7 grid gap-5" onSubmit={(e) => { e.preventDefault(); void enviar() }}>
        <input type="email" name="email" autoComplete="username" value={estado.usuaria.email} readOnly hidden />
        <Campo rotulo="Digite a nova senha" type="password" name="nova-senha" autoComplete="new-password" readOnly={DEMO} value={senha} aoMudar={setSenha} ajuda={DEMO ? 'Na demonstração não dá para trocar a senha.' : 'Pelo menos 8 caracteres.'} />
        {erro && <Alerta>{erro}</Alerta>}
        <Botao type="submit" ocupado={ocupado} disabled={DEMO}>{ocupado ? 'Salvando…' : 'Salvar nova senha'}</Botao>
        <Link to="/" className="inline-flex min-h-11 items-center justify-self-center font-semibold text-acao-forte underline decoration-apoio decoration-2 underline-offset-4">Voltar sem trocar</Link>
      </form>
    </Moldura>
  )
}
