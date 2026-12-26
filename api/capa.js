import { buscarJson, enderecoGoogle, json, temAcesso } from './_acesso.js'
import { ehCapaFalsa } from './_livros.js'

const LIMITE = 8 * 1024 * 1024

/** @param {string} id */
async function candidatasGoogle(id) {
  /** @type {string[]} */
  let links = []
  try {
    const l = (await buscarJson(enderecoGoogle(`/${id}`, { country: 'BR', fields: 'volumeInfo/imageLinks' }))).volumeInfo?.imageLinks ?? {}
    links = [l.large, l.medium, l.small].filter(Boolean)
  } catch {
    /* segue com os endereços padrão */
  }
  return [...links.map((u) => u.replace(/^http:/, 'https:').replace(/&edge=curl/, '')), ...[3, 1].map((z) => `https://books.google.com/books/content?id=${id}&printsec=frontcover&img=1&zoom=${z}&source=gbs_api`)]
    .filter((u) => new URL(u).hostname === 'books.google.com')
}

/**
 * Entrega a capa pelo endereço do próprio app, para ela poder ser copiada para o Supabase.
 * Só aceita identificadores, nunca um endereço qualquer. GET /api/capa?ref=google:ID ou openlibrary:NÚMERO
 * @param {Request} pedido
 */
export async function GET(pedido) {
  if (!(await temAcesso(pedido))) return json({ erro: 'sem acesso' }, 401)
  const [origem, id = ''] = (new URL(pedido.url).searchParams.get('ref') ?? '').split(':')
  /** @type {string[]} */
  let candidatas
  if (origem === 'google' && /^[\w-]{6,20}$/.test(id)) candidatas = await candidatasGoogle(id)
  else if (origem === 'openlibrary' && /^\d{1,12}$/.test(id)) candidatas = [`https://covers.openlibrary.org/b/id/${id}-L.jpg?default=false`]
  else return json({ erro: 'pedido inválido' }, 400)

  for (const endereco of candidatas) {
    try {
      const r = await fetch(endereco, { headers: { 'user-agent': 'Entrelinhas/1.0' }, signal: AbortSignal.timeout(7000) })
      const tipo = r.headers.get('content-type') ?? ''
      if (!r.ok || !/^image\/(jpeg|png|webp)/.test(tipo) || Number(r.headers.get('content-length') ?? 0) > LIMITE) continue
      const bytes = new Uint8Array(await r.arrayBuffer())
      if (bytes.length > LIMITE || ehCapaFalsa(bytes)) continue
      return new Response(bytes, { headers: { 'content-type': tipo, 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff' } })
    } catch {
      /* tenta a próxima */
    }
  }
  return json({ erro: 'sem capa' }, 404)
}
