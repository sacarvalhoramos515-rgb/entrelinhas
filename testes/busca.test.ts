import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { daOpenLibrary, doGoogle, ehCapaFalsa, lerIsbn, nomeIdioma, organizar, traduzirGenero } from '../api/_livros.js'

const google = (id: string, v: object) => doGoogle({ id, volumeInfo: v })
const capa = { imageLinks: { thumbnail: 'http://books.google.com/x' } }

describe('busca de livros', () => {
  it('entende uma resposta real da Open Library', () => {
    const { docs } = JSON.parse(readFileSync('testes/exemplos/openlibrary-torto-arado.json', 'utf8'))
    expect(daOpenLibrary(docs[0])).toMatchObject({
      origem_id: 'OL35663926M', titulo: 'Torto Arado', autores: ['Itamar Vieira Junior'], editora: 'Todavia', idioma: 'Português',
      isbn: '9786580309313', total_paginas: 280, capa_ref: 'openlibrary:12369648', tipo: 'livro',
    })
    expect(organizar(docs.map(daOpenLibrary), 'torto arado')[0].titulo).toBe('Torto Arado')
  })
  it('entende o formato do Google Books', () => {
    expect(google('abc123', {
      title: 'One Piece', subtitle: 'vol. 1', authors: ['Eiichiro Oda'], publisher: 'Panini', publishedDate: '2012-05-01', pageCount: 208, language: 'pt-BR', categories: ['Comics & Graphic Novels / Manga'],
      industryIdentifiers: [{ type: 'ISBN_10', identifier: '8573518936' }, { type: 'ISBN_13', identifier: '9788573518931' }], description: '<p>Luffy &amp; cia.</p>', ...capa,
    })).toMatchObject({ titulo: 'One Piece: vol. 1', total_paginas: 208, idioma: 'Português', isbn: '9788573518931', tipo: 'manga', genero: 'Quadrinhos', ano: '2012', sinopse: 'Luffy & cia.', capa_ref: 'google:abc123' })
    expect(google('x', { pageCount: 0 })).toMatchObject({ titulo: 'Sem título', autores: [], total_paginas: null, capa: null })
  })
  it('põe na frente o que combina, tem capa e está em português', () => {
    const r = organizar([
      google('1', { title: 'Outro assunto', language: 'pt', ...capa }),
      google('2', { title: 'Dune', authors: ['Frank Herbert'], language: 'en', ...capa }),
      google('3', { title: 'Duna', authors: ['Frank Herbert'], language: 'pt' }),
      google('4', { title: 'Duna', authors: ['Frank Herbert'], language: 'pt', ...capa }),
    ], 'duna')
    expect(r.map((l) => l.origem_id)).toEqual(['4', '1', '2'])
  })
  it('lê ISBN com traços e ignora outros números', () => {
    expect(['978-65-8030-931-3', '853591484X', '1984', '12345678901234'].map(lerIsbn)).toEqual(['9786580309313', '853591484X', null, null])
  })
  it('traduz gênero e idioma', () => {
    expect([['Fiction / Romance / Contemporary'], ['Fiction'], ['Xyz'], undefined].map(traduzirGenero)).toEqual(['Romance', 'Ficção', null, null])
    expect(['por', 'eng', 'pt-BR', 'zzzz1', undefined].map(nomeIdioma)).toEqual(['Português', 'Inglês', 'Português', null, null])
  })
  it('descarta a imagem cinza de capa indisponível', () => {
    const png = (cor: number) => { const b = new Uint8Array(5000); b.set([0x89, 0x50, 0x4e, 0x47]); b[25] = cor; return b }
    const jpg = new Uint8Array(5000); jpg.set([0xff, 0xd8])
    expect([png(0), png(2), jpg, new Uint8Array(43)].map(ehCapaFalsa)).toEqual([true, false, false, true])
  })
})
