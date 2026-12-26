import { describe, expect, it } from 'vitest'
import { aplicar, montarItens, VAZIA, type Biblioteca, type Leitura, type Livro } from '../src/dados/biblioteca'
import { anoDaMeta, montarSagas, periodosComLeitura, previsao, resumir, ritmo, sequencia } from '../src/lib/jornada'
import { mudarDatas } from '../src/lib/progresso'

const livro = (id: string, m: Partial<Livro> = {}): Livro => ({ id, titulo: id, autores: ['A'], tipo: 'livro', capa_caminho: null, total_paginas: 300, duracao_min: null, genero: null, editora: null, idioma: null, isbn: null, sinopse: null, saga_id: null, volume: null, origem: 'manual', origem_id: null, criado_em: '2026-12-01', ...m })
const leitura = (id: string, m: Partial<Leitura> = {}): Leitura => ({ id: `r${id}`, livro_id: id, numero: 1, status: 'lendo', medida: 'pagina', posicao_inicial: 0, data_inicio: null, data_fim: null, nota: null, resenha: null, recomenda: null, criado_em: '2026-12-01', ...m })
const reg = (id: string, lista: [string, number][]) => lista.map(([data, posicao], i) => ({ id: `${id}${i}`, leitura_id: `r${id}`, data, posicao, criado_em: `2026-12-01T00:00:${String(i).padStart(2, '0')}` }))
const montar = (m: Partial<Biblioteca>): Biblioteca => ({ ...VAZIA, ...m })

describe('meta', () => {
  it('antes do ano começar não cobra nada', () => expect(ritmo(0, 24, '2026-12-26', 2027).estado).toBe('antes'))
  it('1º de janeiro começa no ritmo', () => expect(ritmo(0, 24, '2027-01-01', 2027).estado).toBe('no_ritmo'))
  it('adiantada, no ritmo e atrasada', () => {
    // 2 de julho: metade exata do ano, 182 de 365 dias passados
    expect(ritmo(15, 24, '2027-07-02', 2027)).toMatchObject({ estado: 'adiantada', diferenca: 3 })
    expect(ritmo(12, 24, '2027-07-02', 2027).estado).toBe('no_ritmo')
    expect(ritmo(9, 24, '2027-07-02', 2027)).toMatchObject({ estado: 'atrasada', diferenca: 2 })
  })
  it('páginas: diz quantas por dia faltam', () => expect(ritmo(0, 3650, '2027-07-02', 2027)).toMatchObject({ estado: 'atrasada', diferenca: 1820, porDia: 20 }))
  it('cumprida e encerrada', () => {
    expect(ritmo(24, 24, '2027-05-01', 2027).estado).toBe('cumprida')
    expect(ritmo(20, 24, '2028-01-01', 2027)).toMatchObject({ estado: 'encerrada', diferenca: 4 })
  })
  it('ano da meta', () => expect([anoDaMeta('2026-12-31'), anoDaMeta('2027-06-01'), anoDaMeta('2028-01-01')]).toEqual([2027, 2027, 2028]))
})

describe('sequência', () => {
  it('atravessa a virada do ano', () => expect(sequencia(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'], '2027-01-02')).toEqual({ atual: 4, recorde: 4, leuHoje: true }))
  it('hoje só pesa depois que termina', () => {
    expect(sequencia(['2027-01-01', '2027-01-02'], '2027-01-03').atual).toBe(2)
    expect(sequencia(['2027-01-01', '2027-01-02'], '2027-01-04').atual).toBe(0)
  })
  it('guarda o recorde e ignora datas repetidas e futuras', () => expect(sequencia(['2027-01-01', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-10', '2027-02-01'], '2027-01-10')).toEqual({ atual: 1, recorde: 3, leuHoje: true }))
  it('sem leitura', () => expect(sequencia([], '2027-01-01')).toEqual({ atual: 0, recorde: 0, leuHoje: false }))
})

describe('previsão', () => {
  const item = (rs: [string, number][], m: Partial<Leitura> = {}, l: Partial<Livro> = {}) => montarItens(montar({ livros: [livro('x', l)], leituras: [leitura('x', m)], progressos: reg('x', rs) }))[0]
  it('média dos dias lidos, pulando os dias sem leitura', () => {
    // 40 + 20 em dois dias distantes = 30 por dia; faltam 240 = 8 dias
    expect(previsao(item([['2026-12-20', 40], ['2026-12-28', 60]]), '2026-12-28')).toEqual({ media: 30, dias: 8, fim: '2027-01-05' })
    expect(previsao(item([['2026-12-20', 40], ['2026-12-28', 60]]), '2026-12-29')!.fim).toBe('2027-01-05')
  })
  it('só os 7 dias de leitura mais recentes', () => {
    const rs: [string, number][] = [['2027-01-01', 100], ...Array.from({ length: 7 }, (_, i): [string, number] => [`2027-01-0${i + 2}`, 110 + i * 10])]
    expect(previsao(item(rs), '2027-01-08')!.media).toBe(10)
  })
  it('sem base, não inventa', () => {
    expect(previsao(item([]), '2027-01-01')).toBeNull()
    expect(previsao(item([['2027-01-01', 50]], {}, { total_paginas: null }), '2027-01-01')).toBeNull()
    expect(previsao(item([['2027-01-01', 50]], { status: 'pausado' }), '2027-01-01')).toBeNull()
  })
  it('páginas lidas antes do cadastro não aceleram a previsão', () => expect(previsao(item([['2027-01-01', 210]], { posicao_inicial: 200 }), '2027-01-01')!.media).toBe(10))
})

describe('sagas', () => {
  const saga = { id: 's', nome: 'S', total_volumes: 4, criado_em: '' }
  const b = montar({
    sagas: [saga], livros: [livro('b', { saga_id: 's', volume: 2 }), livro('c', { saga_id: 's', volume: 3 }), livro('a', { saga_id: 's', volume: 1 }), livro('a2', { saga_id: 's', volume: 1 })],
    leituras: [leitura('a', { status: 'concluido', data_fim: '2027-01-01' }), leitura('a2', { status: 'concluido', data_fim: '2027-01-01' }), leitura('b'), leitura('c', { status: 'quero_ler' })],
  })
  it('em ordem, com progresso e o que falta', () => {
    const [c] = montarSagas(montarItens(b))
    expect(c.volumes.map((v) => v.livro.volume)).toEqual([1, 1, 2, 3])
    expect(c).toMatchObject({ lidos: 1, total: 4, faltando: [4] })
    expect(c.proximo!.livro.id).toBe('b')
  })
})

describe('estatísticas', () => {
  const b = montar({
    livros: [livro('a', { genero: 'Romance', autores: ['Clarice'] }), livro('b', { genero: 'romance', autores: ['Clarice', 'Outro'] }), livro('c', { genero: 'Terror' })],
    leituras: [
      leitura('a', { status: 'concluido', data_inicio: '2026-12-30', data_fim: '2027-01-02', nota: 5 }),
      leitura('b', { status: 'concluido', data_inicio: '2027-02-01', data_fim: '2027-02-02', nota: 3.5 }),
      leitura('c', { status: 'concluido', data_inicio: '2026-12-10', data_fim: '2026-12-12', nota: 1 }),
    ],
    progressos: [...reg('a', [['2026-12-30', 100], ['2027-01-02', 300]]), ...reg('b', [['2027-02-02', 300]]), ...reg('c', [['2026-12-12', 300]])],
  })
  it('separa o ano do aquecimento: livro no fim, páginas no dia', () => {
    expect(resumir(b, '2027')).toMatchObject({ livros: 2, paginas: 500, media: 4.25, diasLidos: 2 })
    expect(resumir(b, '2026-12')).toMatchObject({ livros: 1, paginas: 400 })
  })
  it('meses, gêneros, autores, melhor e mais rápido', () => {
    const r = resumir(b, '2027')
    expect(r.serie).toHaveLength(12)
    expect(r.serie.slice(0, 3).map((s) => s.paginas)).toEqual([200, 300, 0])
    expect(r.generos).toEqual([['Romance', 2]])
    expect(r.autores).toEqual([['Clarice', 2], ['Outro', 1]])
    expect(r.melhor!.livro.id).toBe('a')
    expect(r.rapido).toMatchObject({ dias: 2, livro: { id: 'b' } })
    expect(resumir(b, '2027-02').serie).toHaveLength(28)
  })
  it('períodos disponíveis', () => expect(periodosComLeitura(b)).toEqual({ meses: ['2027-02', '2027-01', '2026-12'], anos: ['2027', '2026'] }))
  it('mudar o fim leva junto o último registro', () => {
    const item = montarItens(b).find((i) => i.livro.id === 'a')!
    const { erros, op } = mudarDatas(item, '2026-12-30', '2026-12-31', '2027-03-01')
    expect(erros).toEqual({})
    expect(resumir(aplicar(b, op), '2027')).toMatchObject({ livros: 1, paginas: 300 })
    expect(mudarDatas(item, '2026-12-31', '2026-12-29', '2027-03-01').erros).toEqual({ inicio: expect.any(String), fim: expect.any(String) })
  })
})
