import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useAviso } from '../componentes/Avisos'
import { Backup } from '../componentes/Backup'
import { Alerta, Botao, CabecalhoTela, Campo } from '../componentes/Basicos'
import { FormMeta } from '../componentes/FormMeta'
import { IconeSair } from '../componentes/Icones'
import { Instalar } from '../componentes/Instalar'
import { WidgetIphone } from '../componentes/WidgetIphone'
import { usePerfil, useSalvarPerfil, useTemPendencias } from '../dados/consultas'
import { gravar } from '../dados/gravar'
import { paraISO } from '../lib/datas'
import { explicarErro } from '../lib/erros'
import { anoDaMeta } from '../lib/jornada'
import { useRascunho } from '../lib/rascunho'
import { useSessao, useUsuaria } from '../lib/sessao'
import { definirTema, useTema, type Tema } from '../lib/tema'

const Secao = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <section className="rounded-3xl bg-cartao p-6 sm:p-7"><h2 className="mb-5 text-2xl">{titulo}</h2>{children}</section>
)

export function Ajustes() {
  return (
    <>
      <CabecalhoTela titulo="Ajustes" />
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start lg:gap-7">
        <div className="grid gap-5 lg:gap-7">
          <Secao titulo="Como chamo você?"><FormNome /></Secao>
          <Secao titulo={`Meta de ${anoDaMeta(paraISO(new Date()))}`}><FormMeta /></Secao>
        </div>
        <div className="grid gap-5 lg:gap-7">
          <Secao titulo="Aparência"><EscolhaTema /></Secao>
          <Secao titulo="Conta"><Conta /></Secao>
          <Secao titulo="Backup"><Backup /></Secao>
          <Instalar />
          <WidgetIphone />
        </div>
      </div>
    </>
  )
}

function FormNome() {
  const avisar = useAviso()
  const { data: perfil } = usePerfil()
  const { salvar, isPending } = useSalvarPerfil()
  const { valor, mudar, limpar, alterado } = useRascunho('nome', perfil?.nome ?? '')
  const [erro, setErro] = useState<string | null>(null)
  async function enviar() {
    setErro(null)
    try {
      const r = await gravar(salvar({ nome: valor.trim() }))
      limpar()
      avisar(r === 'salvo' ? 'Nome salvo.' : 'Nome guardado neste aparelho. Envio quando a internet voltar.')
    } catch (e) {
      setErro(explicarErro(e))
    }
  }
  return (
    <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void enviar() }}>
      <Campo rotulo="Seu nome ou apelido" autoComplete="given-name" maxLength={60} value={valor} aoMudar={mudar} />
      {erro && <Alerta>{erro} O que você digitou continua aqui.</Alerta>}
      <Botao type="submit" ocupado={isPending} disabled={!alterado}>{isPending ? 'Salvando…' : 'Salvar nome'}</Botao>
    </form>
  )
}

const TEMAS: { id: Tema; nome: string }[] = [{ id: 'claro', nome: 'Claro' }, { id: 'escuro', nome: 'Escuro' }, { id: 'auto', nome: 'Automático' }]
const Miniatura = ({ escuro }: { escuro?: boolean }) => (
  <svg viewBox="0 0 60 44" preserveAspectRatio="xMidYMid slice" className="size-full" aria-hidden="true">
    <rect width="60" height="44" fill={escuro ? '#2b0a1a' : '#fff5f8'} />
    <rect x="9" y="9" width="17" height="26" rx="2" fill={escuro ? '#f0649a' : '#d6336c'} />
    <path d="M32 14h19M32 21h14M32 28h17" stroke={escuro ? '#ffc2d6' : '#8a1c4a'} strokeWidth="2.500" strokeLinecap="round" />
  </svg>
)
function EscolhaTema() {
  const avisar = useAviso()
  const tema = useTema()
  const { salvar } = useSalvarPerfil()
  return (
    <fieldset>
      <legend className="sr-only">Tema do app</legend>
      <div className="grid grid-cols-3 gap-3">
        {TEMAS.map(({ id, nome }) => (
          <label key={id} className={`overflow-hidden rounded-2xl border-2 text-center transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-acao ${tema === id ? 'border-acao font-bold text-titulo' : 'border-linha text-suave'}`}>
            <input
              type="radio" name="tema" className="sr-only" checked={tema === id}
              onChange={() => { definirTema(id); salvar({ tema: id }).catch(() => avisar('O tema mudou só neste aparelho. Não consegui salvar na sua conta.')) }}
            />
            <span className="relative block h-18">
              <Miniatura escuro={id === 'escuro'} />
              {id === 'auto' && <span className="absolute inset-0 [clip-path:polygon(62%_0,100%_0,100%_100%,38%_100%)]"><Miniatura escuro /></span>}
            </span>
            <span className="block py-3 text-sm sm:text-base">{nome}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function Conta() {
  const { email } = useUsuaria()
  const { sair } = useSessao()
  const temPendencias = useTemPendencias()
  const [erro, setErro] = useState<string | null>(null)
  const [saindo, setSaindo] = useState(false)
  async function clicar() {
    if (temPendencias()) return setErro('Ainda há algo esperando a internet para ser enviado. Saia depois que a conexão voltar, para não perder nada.')
    setSaindo(true)
    try {
      await sair()
    } catch (e) {
      setErro(explicarErro(e))
      setSaindo(false)
    }
  }
  return (
    <div className="grid gap-4">
      <p className="break-words">Você entrou como <strong className="text-titulo">{email}</strong></p>
      {erro && <Alerta>{erro}</Alerta>}
      <div className="flex flex-wrap gap-3">
        <Link to="/nova-senha" className="inline-flex min-h-12 items-center rounded-full border-[1.5px] border-campo px-6 font-semibold text-titulo hover:bg-linha/50">Trocar senha</Link>
        <Botao tipo="contorno" onClick={clicar} ocupado={saindo}><IconeSair className="size-5" /> Sair</Botao>
      </div>
    </div>
  )
}
