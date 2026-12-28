import { describe, expect, it } from 'vitest'
import { explicarErroDoClube, fichaDoClube, linkDoConvite, mesmoLivro, montarIndicacao, mostrarConvite, quemIndicou, quemParticipa, separar, type LivroDoClube } from '../src/dados/clube'
import { VAZIA } from '../src/dados/biblioteca'
import { fichaVazia, montarOperacao } from '../src/dados/ficha'

const EU = 'eu'
const HOJE = '2027-03-10'
const ficha = { ...fichaVazia(HOJE), titulo: ' Dom Casmurro ', autores: 'Machado de Assis', paginas: '256' }
const montar = (m = {}) => {
  const r = montarIndicacao({ ...ficha, ...m }, 'c1', EU, 'l1', new Date('2027-03-10T12:00:00Z'))
  if ('erros' in r) throw new Error(JSON.stringify(r.erros))
  return r.livro
}

describe('indicar', () => {
  it('monta a indicação e recusa sem título ou com páginas absurdas', () => {
    expect(montar()).toMatchObject({ id: 'l1', clube_id: 'c1', user_id: EU, situacao: 'indicado', titulo: 'Dom Casmurro', autores: ['Machado de Assis'], total_paginas: 256, capa_caminho: null })
    expect(montarIndicacao({ ...ficha, titulo: ' ', paginas: '0' }, 'c1', EU, 'l1')).toEqual({ erros: { titulo: expect.any(String), paginas: expect.any(String) } })
  })
  it('a capa vai para a pasta do clube, e o formato fica por conta de cada uma', () => {
    expect(montar({ capa_caminho: 'eu/a.jpg' }).capa_caminho).toMatch(/^clube\/c1\/eu\/[\w-]+\.jpg$/)
    expect([montar({ tipo: 'audiobook' }).tipo, montar({ tipo: 'ebook' }).tipo, montar({ tipo: 'manga' }).tipo]).toEqual(['livro', 'livro', 'manga'])
  })
  it('acha o repetido sem ligar para acento e maiúsculas', () => {
    expect(mesmoLivro([{ titulo: 'Úrsula' }], 'ursula')).toBeTruthy()
    expect(mesmoLivro([{ titulo: '!!!' }], '???')).toBeUndefined()
  })
})

it('do clube para o diário: entra em Lendo, com início hoje e capa própria', () => {
  const r = montarOperacao(fichaDoClube(montar({ genero: 'Romance' }), 'data:image/jpeg;base64,AA==', HOJE), VAZIA, EU, HOJE)
  if ('erros' in r) throw new Error('não montou')
  expect(r.op.livros![0]).toMatchObject({ titulo: 'Dom Casmurro', total_paginas: 256, genero: 'Romance', tipo: 'livro' })
  expect(r.op.livros![0].capa_caminho).toMatch(/^eu\//)
  expect(r.op.leituras![0]).toMatchObject({ status: 'lendo', data_inicio: HOJE, posicao_inicial: 0 })
})

it('separa a estante, com o lido mais recente primeiro', () => {
  const l = (id: string, m: Partial<LivroDoClube>) => ({ ...montar(), id, ...m })
  const s = separar([l('a', { situacao: 'lido', lido_em: '2027-01-02' }), l('b', { situacao: 'lendo' }), l('c', {}), l('d', { situacao: 'lido', lido_em: '2027-02-02' })])
  expect([s.atual?.id, s.indicados.map((x) => x.id), s.lidos.map((x) => x.id)]).toEqual(['b', ['c'], ['d', 'a']])
})

it('nomes de quem participa e de quem indicou', () => {
  const m = [{ user_id: EU, nome: 'Ana' }, { user_id: 'b', nome: 'Bia' }, { user_id: 'c', nome: '' }]
  expect(quemParticipa(m, EU)).toBe('Você, Bia e uma amiga')
  expect(quemParticipa(m.slice(0, 1), EU)).toBe('Por enquanto, só você')
  expect(['eu', 'b', 'c', null].map((u) => quemIndicou({ user_id: u }, m, EU))).toEqual(['você', 'Bia', 'uma amiga', null])
})

it('convite legível e erros explicados', () => {
  expect(mostrarConvite('3F9A2C71B0')).toBe('3F9A2-C71B0')
  expect(linkDoConvite('3F9A2C71B0', 'https://x.app')).toBe('https://x.app/estante/clube?convite=3F9A2C71B0')
  expect(explicarErroDoClube({ message: 'convite_invalido' })).toMatch(/código/)
  expect(explicarErroDoClube({ code: 'PGRST205', message: '' })).toMatch(/0003_clube/)
  expect(explicarErroDoClube(new TypeError('Failed to fetch'))).toMatch(/internet/)
  expect(explicarErroDoClube({ message: 'toString' })).toBeNull()
})
