// Só quem tem conta no app usa a busca: protege a cota gratuita do Google.
const url = () => (process.env.VITE_SUPABASE_URL ?? '').trim()
const chave = () => (process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim()

/** @param {Request} pedido */
export async function temAcesso(pedido) {
  const credencial = pedido.headers.get('authorization') ?? ''
  if (!/^Bearer .+/.test(credencial) || !url()) return false
  try {
    const r = await fetch(new URL('/auth/v1/user', url()), { headers: { authorization: credencial, apikey: chave() }, signal: AbortSignal.timeout(5000) })
    return r.ok
  } catch {
    return false
  }
}

/** @param {unknown} corpo @param {number} [status] */
export const json = (corpo, status = 200) => Response.json(corpo, { status, headers: { 'cache-control': 'private, no-store' } })

/** @param {string | URL} endereco */
export async function buscarJson(endereco) {
  const r = await fetch(endereco, { headers: { accept: 'application/json', 'user-agent': 'Entrelinhas/1.0' }, signal: AbortSignal.timeout(7000) })
  if (!r.ok) throw new Error(`${new URL(endereco).hostname} respondeu ${r.status}`)
  return r.json()
}

/** @param {string} caminho @param {Record<string, string>} parametros */
export function enderecoGoogle(caminho, parametros) {
  const u = new URL(`https://www.googleapis.com/books/v1/volumes${caminho}`)
  for (const [k, v] of Object.entries(parametros)) u.searchParams.set(k, v)
  const chaveGoogle = (process.env.GOOGLE_BOOKS_KEY ?? '').trim()
  if (chaveGoogle) u.searchParams.set('key', chaveGoogle)
  return u
}
