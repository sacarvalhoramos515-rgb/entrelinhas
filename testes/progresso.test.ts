import { describe, expect, it } from 'vitest'
import { aplicar, montarItens, VAZIA, type Biblioteca, type Leitura, type Livro, type Progresso } from '../src/dados/biblioteca'
import { apagarRegistro, concluir, contar, converter, descrever, diario, editarRegistro, formatarTempo, lerTempo, mudarStatus, novaLeitura, paginasPorDia, porcentagem, posicaoAtual, registrar, validarPosicao } from '../src/lib/progresso'

const livro = (m: Partial<Livro> = {}): Livro => ({
  id: 'L', titulo: 'Livro', autores: [], tipo: 'livro', capa_caminho: null, total_paginas: 320, duracao_min: null, genero: null, editora: null, idioma: null,
  isbn: null, sinopse: null, saga_id: null, volume: null, origem: 'manual', origem_id: null, criado_em: '2026-12-01T10:00:00Z', ...m,
})
const leitura = (m: Partial<Leitura> = {}): Leitura => ({
  id: 'R', livro_id: 'L', numero: 1, status: 'lendo', medida: 'pagina', posicao_inicial: 0, data_inicio: '2026-12-26', data_fim: null, nota: null, resenha: null, recomenda: null, criado_em: '2026-12-26T10:00:00Z', ...m,
})
let n = 0
const reg = (data: string, posicao: number, leitura_id = 'R'): Progresso => ({ id: `p${++n}`, leitura_id, data, posicao, criado_em: `2026-01-01T00:00:${String(n % 60).padStart(2, '0')}.${String(n).padStart(3, '0')}Z` })
const bib = (m: Partial<Biblioteca> = {}): Biblioteca => ({ ...VAZIA, livros: [livro()], leituras: [leitura()], ...m })
const item = (b: Biblioteca) => montarItens(b)[0]

describe('porcentagem', () => {
  it('é página ÷ total × 100', () => {
    expect(porcentagem(142, 320)).toBe(44)
    expect(porcentagem(0, 320)).toBe(0)
    expect(porcentagem(160, 320)).toBe(50)
    expect(porcentagem(29, 100)).toBe(29) // 0,29 × 100 = 28,999… em ponto flutuante
  })
  it('só chega a 100% quando o livro acaba', () => {
    expect(porcentagem(319, 320)).toBe(99)
    expect(porcentagem(320, 320)).toBe(100)
  })
  it('sem total, não inventa', () => expect(porcentagem(50, null)).toBeNull())
  it('a frase sai como pedida', () => {
    expect(descrever(livro(), 'pagina', 142)).toBe('Página 142 de 320 · 44% · faltam 178 páginas')
    expect(descrever(livro(), 'pagina', 319)).toBe('Página 319 de 320 · 99% · falta 1 página')
    expect(descrever(livro(), 'pagina', 320)).toBe('Página 320 de 320 · 100%')
    expect(descrever(livro({ total_paginas: null }), 'pagina', 50)).toBe('Página 50')
    expect(descrever(livro({ duracao_min: 495 }), 'tempo', 200)).toBe('3h20 de 8h15 · 40% · faltam 4h55')
    expect(descrever(livro(), 'porcentagem', 45)).toBe('45% · faltam cerca de 176 páginas')
  })
  it('porcentagem digitada continua a mesma depois de virar página', () => {
    for (const total of [100, 137, 320, 512, 1200]) for (let p = 0; p <= 100; p++) {
      const l = livro({ total_paginas: total })
      expect(porcentagem(converter(p, 'porcentagem', 'pagina', l)!, total), `${p}% de ${total}`).toBe(p)
    }
  })
  it('recusa negativo, acima do total e página quebrada', () => {
    expect(validarPosicao(-1, 'pagina', livro())).toBeTruthy()
    expect(validarPosicao(321, 'pagina', livro())).toBe('Este livro tem 320 páginas.')
    expect(validarPosicao(10.5, 'pagina', livro())).toBeTruthy()
    expect(validarPosicao(101, 'porcentagem', livro())).toBeTruthy()
    expect(validarPosicao(null, 'pagina', livro())).toBeTruthy()
    expect(validarPosicao(320, 'pagina', livro())).toBeNull()
    expect(validarPosicao(9999, 'pagina', livro({ total_paginas: null }))).toBeNull()
  })
  it('lê e escreve tempo', () => {
    expect(['1:30', '1h30', '2h', '45', '45 min', '1h75', 'oi'].map(lerTempo)).toEqual([90, 90, 120, 45, 45, null, null])
    expect([45, 120, 125].map(formatarTempo)).toEqual(['45 min', '2h', '2h05'])
  })
})

describe('registros', () => {
  it('+10 cria um registro e dá para desfazer', () => {
    const b = bib({ progressos: [reg('2026-12-26', 142)] })
    const r = registrar(item(b), 152, '2026-12-27')
    const depois = aplicar(b, r.op)
    expect(posicaoAtual(item(depois).atual, item(depois).registros)).toBe(152)
    expect(r.concluiu).toBe(false)
    expect(aplicar(depois, r.desfazer)).toEqual(b)
  })
  it('chegar ao fim conclui na data do registro; apagar esse registro reabre', () => {
    const b = bib({ progressos: [reg('2026-12-26', 300)] })
    const r = registrar(item(b), 320, '2027-01-02')
    expect(r.concluiu).toBe(true)
    const fim = aplicar(b, r.op)
    expect(item(fim).atual).toMatchObject({ status: 'concluido', data_fim: '2027-01-02' })
    const reaberto = aplicar(fim, apagarRegistro(item(fim), r.op.progressos![0].id).op)
    expect(item(reaberto).atual).toMatchObject({ status: 'lendo', data_fim: null })
    const editado = aplicar(fim, editarRegistro(item(fim), { ...r.op.progressos![0], data: '2026-12-31' }).op)
    expect(item(editado).atual.data_fim).toBe('2026-12-31')
  })
  it('lançar um dia esquecido não muda a posição atual, mas ajusta o início', () => {
    const b = bib({ progressos: [reg('2026-12-26', 142)] })
    const d = aplicar(b, registrar(item(b), 60, '2026-12-20').op)
    expect(posicaoAtual(item(d).atual, item(d).registros)).toBe(142)
    expect(item(d).atual.data_inicio).toBe('2026-12-20')
  })
  it('registrar tira de "quero ler" e de "pausado"', () => {
    for (const status of ['quero_ler', 'pausado', 'abandonado'] as const) {
      const b = bib({ leituras: [leitura({ status, data_inicio: null })] })
      expect(item(aplicar(b, registrar(item(b), 5, '2027-01-01').op)).atual).toMatchObject({ status: 'lendo', data_inicio: '2027-01-01' })
    }
  })
  it('"Terminei" funciona mesmo sem total de páginas', () => {
    const b = bib({ livros: [livro({ total_paginas: null })] })
    expect(item(aplicar(b, concluir(item(b), '2027-01-05').op)).atual).toMatchObject({ status: 'concluido', data_fim: '2027-01-05' })
    expect(mudarStatus(item(b), 'pausado', '2027-01-05').op.leituras![0].status).toBe('pausado')
  })
  it('releitura começa do zero sem mexer na anterior', () => {
    const b = bib({ leituras: [leitura({ status: 'concluido', data_fim: '2026-12-28' })], progressos: [reg('2026-12-28', 320)] })
    const d = aplicar(b, { leituras: [novaLeitura(item(b), '2027-02-01')] })
    expect(item(d).atual.numero).toBe(2)
    expect(item(d).registros).toEqual([])
    expect(d.leituras[0]).toEqual(b.leituras[0])
  })
  it('repetir um envio não duplica; apagar o livro leva tudo', () => {
    const b = bib()
    const { op } = registrar(item(b), 10, '2026-12-26')
    expect(aplicar(aplicar(b, op), op)).toEqual(aplicar(b, op))
    expect(aplicar(aplicar(b, op), { apagarLivro: 'L' })).toEqual(VAZIA)
  })
})

describe('páginas por dia e virada de ano', () => {
  it('cada dia recebe só a diferença; o que já estava lido não conta', () => {
    const dias = paginasPorDia(livro(), leitura({ posicao_inicial: 100 }), [reg('2026-12-30', 120), reg('2026-12-31', 150), reg('2026-12-31', 160), reg('2027-01-01', 200)])
    expect([...dias]).toEqual([['2026-12-30', 20], ['2026-12-31', 40], ['2027-01-01', 40]])
  })
  it('correção para trás não infla a soma', () => {
    const dias = paginasPorDia(livro(), leitura(), [reg('2027-01-01', 240), reg('2027-01-02', 150), reg('2027-01-03', 160)])
    expect([...dias.values()]).toEqual([150, 0, 10])
  })
  it('livro conta no ano em que terminou, páginas no dia em que foram lidas', () => {
    const b = bib({ leituras: [leitura({ status: 'concluido', data_fim: '2027-01-02' })], progressos: [reg('2026-12-30', 200), reg('2027-01-02', 320)] })
    expect(contar(b, '2026-12')).toEqual({ livros: 0, paginas: 200 })
    expect(contar(b, '2027')).toEqual({ livros: 1, paginas: 120 })
  })
  it('terminado em dezembro é só aquecimento; abandonado soma páginas, não livro', () => {
    const b = bib({ leituras: [leitura({ status: 'concluido', data_fim: '2026-12-31' }), leitura({ id: 'R2', numero: 2, status: 'abandonado' })], progressos: [reg('2026-12-31', 320), reg('2027-01-03', 50, 'R2')] })
    expect(contar(b, '2027')).toEqual({ livros: 0, paginas: 50 })
    expect(contar(b, '2026-12')).toEqual({ livros: 1, paginas: 320 })
  })
  it('porcentagem e tempo viram páginas quando o total é conhecido', () => {
    expect([...paginasPorDia(livro({ total_paginas: 200 }), leitura({ medida: 'porcentagem' }), [reg('2027-01-01', 25)]).values()]).toEqual([50])
    const audio = bib({ livros: [livro({ total_paginas: null, duracao_min: 600 })], leituras: [leitura({ medida: 'tempo' })], progressos: [reg('2027-01-01', 60)] })
    expect(diario(audio)).toEqual(new Map([['2027-01-01', 0]]))
  })
})
