import { createClient } from '@supabase/supabase-js'

export const NOME_APP = 'Entrelinhas'
/** Versão de demonstração: dados de mentira, sem login e sem rede. */
export const DEMO = import.meta.env.MODE === 'demo'

const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim()
const chave = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim()

export const configurado = DEMO || (/^https?:\/\//.test(url) && chave.length > 0)

/** Endereço e chave publicável: não dão acesso a nada sem login ou código. */
export const acessoPublico = { url: configurado && !DEMO ? new URL(url).origin : '', chave }

export const supabase = createClient(
  configurado && !DEMO ? new URL(url).origin : 'https://sem-configuracao.invalid',
  chave || 'sem-chave',
  { auth: { persistSession: !DEMO, autoRefreshToken: !DEMO, detectSessionInUrl: !DEMO } },
)
