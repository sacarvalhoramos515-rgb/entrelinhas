import { buscarJson, enderecoGoogle, json, temAcesso } from './_acesso.js'
import { daOpenLibrary, doGoogle, lerIsbn, organizar } from './_livros.js'

/** @param {string} busca */
async function noGoogle(busca) {
  const isbn = lerIsbn(busca)
  const d = await buscarJson(enderecoGoogle('', { q: isbn ? `isbn:${isbn}` : busca, country: 'BR', maxResults: '20', printType: 'books' }))
  return (d.items ?? []).map(doGoogle)
}

/** @param {string} busca */
async function naOpenLibrary(busca) {
  const isbn = lerIsbn(busca)
  const u = new URL('https://openlibrary.org/search.json')
  u.searchParams.set('q', isbn ? `isbn:${isbn}` : busca)
  u.searchParams.set('lang', 'pt')
  u.searchParams.set('limit', '15')
  u.searchParams.set('fields', 'key,title,author_name,cover_i,number_of_pages_median,first_publish_year,subject,editions,editions.key,editions.title,editions.language,editions.cover_i,editions.number_of_pages,editions.publisher,editions.isbn')
  return ((await buscarJson(u)).docs ?? []).map(daOpenLibrary)
}

/** GET /api/buscar?q=título, autor ou ISBN @param {Request} pedido */
export async function GET(pedido) {
  if (!(await temAcesso(pedido))) return json({ erro: 'sem acesso' }, 401)
  const busca = (new URL(pedido.url).searchParams.get('q') ?? '').trim().slice(0, 200)
  if (busca.length < 2) return json({ livros: [] })

  const google = await noGoogle(busca).catch((e) => (console.error('Google Books:', e.message), null))
  // A Open Library entra quando o Google falha ou acha pouco com capa.
  const precisa = !google || google.filter((/** @type {any} */ l) => l.capa).length < 3
  const outra = precisa ? await naOpenLibrary(busca).catch((e) => (console.error('Open Library:', e.message), null)) : []
  if (!google && !outra) return json({ erro: 'fontes fora do ar' }, 502)
  return json({ livros: organizar([...(google ?? []), ...(outra ?? [])], busca) })
}
