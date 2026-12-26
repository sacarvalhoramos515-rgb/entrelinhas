import { buscarJson, enderecoGoogle, json, temAcesso } from './_acesso.js'
import { doGoogle } from './_livros.js'

/** Detalhes que a busca não traz: sinopse completa e páginas exatas. GET /api/livro?origem=&id= @param {Request} pedido */
export async function GET(pedido) {
  if (!(await temAcesso(pedido))) return json({ erro: 'sem acesso' }, 401)
  const p = new URL(pedido.url).searchParams
  const id = p.get('id') ?? ''
  try {
    if (p.get('origem') === 'google' && /^[\w-]{6,20}$/.test(id)) {
      const { sinopse, total_paginas, editora, genero } = doGoogle(await buscarJson(enderecoGoogle(`/${id}`, { country: 'BR' })))
      return json({ sinopse, total_paginas, editora, genero })
    }
    if (p.get('origem') === 'openlibrary' && /^OL\d+M$/.test(id)) {
      const e = await buscarJson(`https://openlibrary.org/books/${id}.json`)
      const texto = typeof e.description === 'string' ? e.description : e.description?.value
      return json({ sinopse: texto ?? null, total_paginas: e.number_of_pages ?? null, editora: e.publishers?.[0] ?? null, genero: null })
    }
  } catch (e) {
    console.error('Detalhes:', /** @type {Error} */ (e).message)
    return json({ erro: 'indisponível' }, 502)
  }
  return json({ erro: 'pedido inválido' }, 400)
}
