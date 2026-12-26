// Lógica pura da busca: traduz o que Google Books e Open Library devolvem para o formato do app.
// Fica em JavaScript simples porque a Vercel executa estes arquivos direto, sem etapa de montagem.

/**
 * @typedef {{ origem: 'google' | 'openlibrary', origem_id: string, titulo: string, autores: string[], capa: string | null,
 *   capa_ref: string | null, total_paginas: number | null, genero: string | null, editora: string | null, idioma: string | null,
 *   isbn: string | null, sinopse: string | null, ano: string | null, tipo: 'livro' | 'hq' | 'manga' }} Achado
 */

/** @param {string} t */
export const simplificar = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

/** ISBN-10 ou 13 digitado com ou sem traços. @param {string} t */
export function lerIsbn(t) {
  const limpo = t.replace(/[\s-]/g, '').toUpperCase()
  return /^(\d{13}|\d{9}[\dX])$/.test(limpo) ? limpo : null
}

const GENEROS = [
  [/manga|comics|graphic novel|quadrinho/i, 'Quadrinhos'], [/young adult|juvenile|children|infantil/i, 'Infantojuvenil'],
  [/romance/i, 'Romance'], [/fantas/i, 'Fantasia'], [/science fiction|ficcao cientifica|ficção científica/i, 'Ficção científica'],
  [/horror|terror/i, 'Terror'], [/thriller|suspense/i, 'Suspense'], [/mystery|detective|crime|policial/i, 'Policial'],
  [/poetry|poesia/i, 'Poesia'], [/biograph|biografia|memoir/i, 'Biografia'], [/history|história/i, 'História'],
  [/self-help|autoajuda|personal growth/i, 'Autoajuda'], [/short stories|contos/i, 'Contos'], [/essay|ensaio|crônica/i, 'Ensaios e crônicas'],
  [/philosoph|filosofia/i, 'Filosofia'], [/psycholog|psicologia/i, 'Psicologia'], [/religio|christian|spiritual/i, 'Religião e espiritualidade'],
  [/business|economics|negócios/i, 'Negócios'], [/drama|theat/i, 'Teatro'], [/fiction|ficção|novel/i, 'Ficção'],
]
/** @param {string[] | undefined} categorias */
export function traduzirGenero(categorias) {
  const texto = (categorias ?? []).join(' / ')
  if (!texto) return null
  const achado = GENEROS.find(([padrao]) => /** @type {RegExp} */ (padrao).test(texto))
  return achado ? /** @type {string} */ (achado[1]) : null
}

/** @param {string | undefined} codigo */
export function nomeIdioma(codigo) {
  if (!codigo || codigo === 'und') return null
  try {
    const nome = new Intl.DisplayNames(['pt-BR'], { type: 'language', fallback: 'none' }).of(codigo)
    return nome ? nome.replace(/ \(.*\)$/, '').replace(/^./, (l) => l.toUpperCase()) : null
  } catch {
    return null
  }
}

/** @param {string} titulo @param {string[] | undefined} categorias @returns {Achado['tipo']} */
function adivinharTipo(titulo, categorias) {
  const texto = `${titulo} ${(categorias ?? []).join(' ')}`
  if (/mang[aá]\b/i.test(texto)) return 'manga'
  return /comics|graphic novel|quadrinhos/i.test(texto) ? 'hq' : 'livro'
}

/** @param {string | undefined} html */
const semTags = (html) =>
  html
    ? html.replace(/<br\s*\/?>|<\/p>/gi, '\n').replace(/<[^>]+>/g, '')
        .replace(/&quot;/g, '"').replace(/&#39;|&rsquo;/g, "'").replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
        .replace(/\n{3,}/g, '\n\n').trim() || null
    : null

/** @param {any} item @returns {Achado} */
export function doGoogle(item) {
  const v = item.volumeInfo ?? {}
  const ids = v.industryIdentifiers ?? []
  const isbn = (ids.find((/** @type {any} */ i) => i.type === 'ISBN_13') ?? ids.find((/** @type {any} */ i) => i.type === 'ISBN_10'))?.identifier ?? null
  const temCapa = Boolean(v.imageLinks?.thumbnail ?? v.imageLinks?.smallThumbnail)
  return {
    origem: 'google',
    origem_id: item.id,
    titulo: [v.title, v.subtitle && v.subtitle.length < 60 ? v.subtitle : null].filter(Boolean).join(': ') || 'Sem título',
    autores: v.authors ?? [],
    capa: temCapa ? `https://books.google.com/books/content?id=${encodeURIComponent(item.id)}&printsec=frontcover&img=1&zoom=1&source=gbs_api` : null,
    capa_ref: temCapa ? `google:${item.id}` : null,
    total_paginas: v.pageCount > 0 ? v.pageCount : null,
    genero: traduzirGenero(v.categories),
    editora: v.publisher ?? null,
    idioma: nomeIdioma(v.language),
    isbn,
    sinopse: semTags(v.description),
    ano: v.publishedDate?.slice(0, 4) ?? null,
    tipo: adivinharTipo(v.title ?? '', v.categories),
  }
}

/** @param {any} obra @returns {Achado} */
export function daOpenLibrary(obra) {
  const edicao = obra.editions?.docs?.[0] ?? {}
  const capa = edicao.cover_i ?? obra.cover_i
  const isbns = edicao.isbn ?? []
  return {
    origem: 'openlibrary',
    origem_id: (edicao.key ?? obra.key).split('/').pop(),
    titulo: edicao.title ?? obra.title ?? 'Sem título',
    autores: (obra.author_name ?? []).slice(0, 1),
    capa: capa > 0 ? `https://covers.openlibrary.org/b/id/${capa}-M.jpg` : null,
    capa_ref: capa > 0 ? `openlibrary:${capa}` : null,
    total_paginas: edicao.number_of_pages ?? obra.number_of_pages_median ?? null,
    genero: traduzirGenero(obra.subject),
    editora: edicao.publisher?.[0] ?? null,
    idioma: nomeIdioma(edicao.language?.[0]),
    isbn: isbns.find((/** @type {string} */ i) => i.length === 13) ?? isbns[0] ?? null,
    sinopse: null,
    ano: edicao.publish_year?.[0]?.toString() ?? obra.first_publish_year?.toString() ?? null,
    tipo: adivinharTipo(obra.title ?? '', obra.subject),
  }
}

/** Primeiro o que combina com o que foi digitado, depois com capa, depois em português. @param {Achado[]} achados @param {string} busca */
export function organizar(achados, busca) {
  const palavras = lerIsbn(busca) ? [] : simplificar(busca).split(' ').filter((p) => p.length > 1)
  /** @param {Achado} a */
  const chave = (a) => `${simplificar(a.titulo.split(':')[0])}|${simplificar(a.autores[0] ?? '').split(' ').pop()}`
  const comCapa = new Set(achados.filter((a) => a.capa).map(chave))
  const vistos = new Set()
  /** @param {Achado} a */
  const peso = (a) => {
    const texto = ` ${simplificar(`${a.titulo} ${a.autores.join(' ')}`)} `
    return (palavras.every((p) => texto.includes(p)) ? 0 : 4) + (a.capa ? 0 : 2) + (a.idioma === 'Português' ? 0 : 1)
  }
  return achados
    .filter((a) => {
      // Edição sem capa só entra se não houver outra do mesmo livro com capa.
      if (!a.capa && comCapa.has(chave(a))) return false
      const unico = a.capa ? `${a.origem}${a.capa_ref}` : chave(a)
      if (vistos.has(unico)) return false
      vistos.add(unico)
      return true
    })
    .map((a, i) => ({ a, i, p: peso(a) }))
    .sort((x, y) => x.p - y.p || x.i - y.i)
    .slice(0, 20)
    .map(({ a }) => a)
}

/** O Google devolve um PNG em tons de cinza, "image not available", no lugar de um erro. @param {Uint8Array} b */
export const ehCapaFalsa = (b) => b.length < 1000 || (b[0] === 0x89 && b[1] === 0x50 && (b[25] === 0 || b[25] === 4))
