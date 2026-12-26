import { describe, expect, it } from 'vitest'
import { aplicar, montarItens, VAZIA } from '../src/dados/biblioteca'
import { acharVolume, doLivro, fichaVazia, montarOperacao, type Ficha } from '../src/dados/ficha'
import { contar, registrar } from '../src/lib/progresso'

const HOJE = '2027-01-10'
const montar = (m: Partial<Ficha>, acervo = VAZIA, item?: ReturnType<typeof montarItens>[number]) => montarOperacao({ ...(item ? doLivro(item) : fichaVazia(HOJE)), ...m }, acervo, 'u1', HOJE, item)
const guardar = (m: Partial<Ficha>, acervo = VAZIA) => {
  const r = montar(m, acervo)
  if ('erros' in r) throw new Error(JSON.stringify(r.erros))
  return aplicar(acervo, r.op)
}

describe('cadastro', () => {
  it('basta o título', () => {
    const [i] = montarItens(guardar({ titulo: ' Duna ' }))
    expect(i.livro).toMatchObject({ titulo: 'Duna', autores: [], total_paginas: null, capa_caminho: null })
    expect(i.atual).toMatchObject({ status: 'quero_ler', data_inicio: null })
    expect(montar({ titulo: ' ' })).toMatchObject({ erros: { titulo: expect.any(String) } })
  })
  it('livro já em andamento não conta as páginas anteriores ao cadastro', () => {
    const b = guardar({ titulo: 'X', paginas: '320', status: 'lendo', posicao: '142' })
    expect(contar(b, '2027')).toEqual({ livros: 0, paginas: 0 })
    const depois = aplicar(b, registrar(montarItens(b)[0], 152, HOJE).op)
    expect(contar(depois, '2027').paginas).toBe(10)
    expect(montar({ titulo: 'X', paginas: '320', status: 'lendo', posicao: '400' })).toMatchObject({ erros: { posicao: 'Este livro tem 320 páginas.' } })
  })
  it('livro já lido conta no dia em que terminou', () => {
    const b = guardar({ titulo: 'X', paginas: '1.200', status: 'concluido', inicio: '2026-12-20', fim: '2027-01-02' })
    expect(montarItens(b)[0].atual).toMatchObject({ status: 'concluido', data_fim: '2027-01-02', data_inicio: '2026-12-20' })
    expect(contar(b, '2027')).toEqual({ livros: 1, paginas: 1200 })
    expect(montar({ titulo: 'X', status: 'concluido', inicio: '2027-01-05', fim: '2027-01-02' })).toMatchObject({ erros: { inicio: expect.any(String) } })
    expect(montar({ titulo: 'X', status: 'concluido', fim: '2027-02-02' })).toMatchObject({ erros: { fim: expect.any(String) } })
  })
  it('cada tipo tem sua medida', () => {
    const medida = (m: Partial<Ficha>) => montarItens(guardar({ titulo: 'X', ...m }))[0].atual.medida
    expect([medida({}), medida({ tipo: 'ebook' }), medida({ tipo: 'ebook', paginas: '200' }), medida({ tipo: 'audiobook' }), medida({ tipo: 'audiobook', duracao: '8h15' })]).toEqual(['pagina', 'porcentagem', 'pagina', 'porcentagem', 'tempo'])
  })
  it('reaproveita a saga, mesmo sem acento ou maiúscula', () => {
    const b = guardar({ titulo: 'Vol 1', saga: 'Turma da Mônica', volume: '1' })
    const c = guardar({ titulo: 'Vol 2', saga: 'turma da monica', volume: '1,5' }, b)
    expect(c.sagas).toHaveLength(1)
    expect(c.livros.map((l) => l.volume)).toEqual([1, 1.5])
  })
  it('reconhece o volume no título', () => {
    expect(['Sandman, Vol. 3', 'One Piece: vol. 12', 'O continente - volume 2', 'Harry Potter livro 1', '1984', 'Fahrenheit 451', 'Catch 22'].map(acharVolume)).toEqual([
      { saga: 'Sandman', volume: '3' }, { saga: 'One Piece', volume: '12' }, { saga: 'O continente', volume: '2' }, { saga: 'Harry Potter', volume: '1' }, null, null, null])
  })
})

describe('edição', () => {
  const base = guardar({ titulo: 'X', paginas: '320', status: 'lendo', saga: 'S', volume: '2' })
  const comProgresso = aplicar(base, registrar(montarItens(base)[0], 200, HOJE).op)
  const item = montarItens(comProgresso)[0]
  it('salvar sem mexer não muda nada', () => {
    const r = montar({}, comProgresso, item)
    expect('op' in r && aplicar(comProgresso, r.op)).toEqual(comProgresso)
  })
  it('não deixa o total ficar menor que uma página já lida', () => expect(montar({ paginas: '150' }, comProgresso, item)).toMatchObject({ erros: { paginas: expect.stringContaining('200') } }))
  it('capa nova ganha outro endereço e a antiga é descartada', () => {
    const comCapa = { ...item, livro: { ...item.livro, capa_caminho: 'u1/velha.jpg' } }
    const r = montar({ capa: 'data:image/jpeg;base64,AA==' }, comProgresso, comCapa)
    expect('op' in r && r.op.capasAntigas).toEqual(['u1/velha.jpg'])
    expect('op' in r && r.op.capa!.caminho).toBe('op' in r && r.op.livros![0].capa_caminho)
  })
})
