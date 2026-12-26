import type { Session } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { gravarLocal, lerLocal } from './armazenamento'
import { esquecerCapas } from './capas'
import { ehFalhaDeRede } from './erros'
import { apagarRascunhos } from './rascunho'
import { DEMO, supabase } from './supabase'

type Usuaria = { id: string; email: string }
type Estado = { fase: 'carregando' } | { fase: 'fora' } | { fase: 'dentro'; usuaria: Usuaria }

type Sessao = {
  estado: Estado
  entrar(email: string, senha: string): Promise<void>
  sair(): Promise<void>
  pedirNovaSenha(email: string): Promise<void>
  trocarSenha(senha: string): Promise<void>
}

const Contexto = createContext<Sessao | null>(null)
const USUARIA_DEMO: Usuaria = { id: 'demo', email: 'voce@exemplo.com' }
const LEMBRADA = 'usuaria'

export function ProvedorSessao({ children }: { children: ReactNode }) {
  const cache = useQueryClient()
  // Quem já entrou neste aparelho vê os dados guardados na hora, mesmo sem internet.
  // Isso não abre nada no servidor: lá quem decide é o RLS.
  const [estado, setEstado] = useState<Estado>(() => {
    if (DEMO) return { fase: 'dentro', usuaria: USUARIA_DEMO }
    const lembrada = lerLocal<Usuaria>(LEMBRADA)
    return lembrada ? { fase: 'dentro', usuaria: lembrada } : { fase: 'carregando' }
  })

  useEffect(() => {
    if (DEMO) return
    const receber = (s: Session) => {
      const usuaria = { id: s.user.id, email: s.user.email ?? '' }
      gravarLocal(LEMBRADA, usuaria)
      setEstado((e) => (e.fase === 'dentro' && e.usuaria.id === usuaria.id && e.usuaria.email === usuaria.email ? e : { fase: 'dentro', usuaria }))
    }
    const encerrar = () => {
      gravarLocal(LEMBRADA, null)
      cache.clear()
      setEstado({ fase: 'fora' })
    }
    const { data } = supabase.auth.onAuthStateChange((evento, s) => {
      if (s) receber(s)
      else if (evento === 'SIGNED_OUT') encerrar()
    })
    supabase.auth.getSession().then(({ data: { session }, error }) => {
      if (session) receber(session)
      else if (error && ehFalhaDeRede(error) && lerLocal(LEMBRADA)) return // sem internet: continua com o que está guardado
      else encerrar()
    })
    return () => data.subscription.unsubscribe()
  }, [cache])

  const valor = useMemo<Sessao>(
    () => ({
      estado,
      async entrar(email, senha) {
        if (DEMO) return setEstado({ fase: 'dentro', usuaria: USUARIA_DEMO })
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha })
        if (error) throw error
      },
      async sair() {
        if (!DEMO) {
          const { error } = await supabase.auth.signOut({ scope: 'local' })
          if (error) throw error
        }
        apagarRascunhos()
        await esquecerCapas()
        setEstado({ fase: 'fora' })
      },
      async pedirNovaSenha(email) {
        if (DEMO) return
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}/nova-senha` })
        if (error) throw error
      },
      async trocarSenha(senha) {
        if (DEMO) return
        const { error } = await supabase.auth.updateUser({ password: senha })
        if (error) throw error
      },
    }),
    [estado],
  )
  return <Contexto value={valor}>{children}</Contexto>
}

export function useSessao() {
  const s = useContext(Contexto)
  if (!s) throw new Error('useSessao fora do ProvedorSessao')
  return s
}

export function useUsuaria(): Usuaria {
  const { estado } = useSessao()
  if (estado.fase !== 'dentro') throw new Error('Tela interna aberta sem login')
  return estado.usuaria
}
