import { describe, expect, it } from 'vitest'
import { aplicar, VAZIA } from '../src/dados/biblioteca'
import { csvComentarios, csvLeituras, lerCopia, montarCopia, paraCsv, prepararImportacao } from '../src/dados/copia'
import { fichaDoComentario, lugarDoComentario, montarComentario } from '../src/dados/comentarios'
import { montarItens } from '../src/dados/biblioteca'
import { bibliotecaDemo } from '../src/dados/demonstracao'

const base = bibliotecaDemo()
base.livros[0].capa_caminho = 'u1/capa.jpg'
const copia = montarCopia(base, 'u1', [{ ano: 2027, livros: 24, paginas: null }], { 'u1/capa.jpg': 'data:image/jpeg;base64,AAAA' })
const ler = (o: unknown) => lerCopia(JSON.stringify(o))

describe('backup', () => {
  it('ida e volta sem perder nada', async () => {
    const r = ler(copia)
    if ('erro' in r) throw new Error(r.erro)
    expect(r.copia).toEqual(copia)
    const ops = await prepararImportacao(r.copia, 'u1', VAZIA)
    expect(ops[0].capa).toEqual({ caminho: 'u1/capa.jpg', dados: 'data:image/jpeg;base64,AAAA' })
    expect(ops.reduce(aplicar, VAZIA)).toEqual(base)
    // de novo, por cima: nada duplica e a capa não é reenviada
    const outra = await prepararImportacao(r.copia, 'u1', base)
    expect(outra).toHaveLength(1)
    expect(outra.reduce(aplicar, base)).toEqual(base)
  })
  it('em outra conta: ids e capas novos, ligações mantidas, repetir não duplica', async () => {
    const ops = await prepararImportacao(copia, 'u2', VAZIA)
    const b = ops.reduce(aplicar, VAZIA)
    expect(b.livros[0].capa_caminho).toMatch(/^u2\/[\da-f-]{36}\.jpg$/)
    expect(b.livros.some((l) => base.livros.some((x) => x.id === l.id))).toBe(false)
    expect(montarItens(b).map((i) => [i.livro.titulo, i.registros.length, i.comentarios.length, i.saga?.nome])).toEqual(montarItens(base).map((i) => [i.livro.titulo, i.registros.length, i.comentarios.length, i.saga?.nome]))
    expect((await prepararImportacao(copia, 'u2', b)).reduce(aplicar, b)).toEqual(b)
  })
  it('recusa arquivo errado, estragado ou adulterado', () => {
    expect(lerCopia('Título;Autor')).toHaveProperty('erro')
    expect(ler({})).toHaveProperty('erro')
    expect(ler({ ...copia, versao: 2 })).toMatchObject({ erro: expect.stringContaining('mais nova') })
    expect(ler({ ...copia, leituras: undefined })).toHaveProperty('erro')
    expect(ler({ ...copia, livros: [{ ...copia.livros[0], titulo: ' ' }] })).toMatchObject({ erro: expect.stringContaining('livros, item 1 (titulo)') })
    expect(ler({ ...copia, leituras: copia.leituras.map((l) => ({ ...l, livro_id: 'x' })) })).toHaveProperty('erro')
    expect(ler({ ...copia, leituras: copia.leituras.map((l) => ({ ...l, nota: 4.2 })) })).toHaveProperty('erro')
  })
  it('descarta o que não é do app', () => {
    const r = ler({ ...copia, livros: copia.livros.map((l) => ({ ...l, user_id: 'outra' })), capas: { x: 'javascript:alert(1)' } })
    expect('copia' in r && [Object.keys(r.copia.capas), 'user_id' in r.copia.livros[0]]).toEqual([[], false])
  })
})

describe('planilha', () => {
  it('protege aspas, separador e fórmulas', () => expect(paraCsv([['a;b', 'diz "oi"', '=SOMA(1)', 4.5, null]])).toBe('\uFEFF"a;b";"diz ""oi""";\'=SOMA(1);4,5;\r\n'))
  it('traz todas as leituras e comentários', () => {
    expect(csvLeituras(base).trim().split('\r\n')).toHaveLength(base.leituras.length + 1)
    expect(csvComentarios(base)).toContain('Dom Casmurro;Página 78;Citação')
  })
})

describe('comentários', () => {
  const item = (t: string) => montarItens(base).find((i) => i.livro.titulo.startsWith(t))!
  it('vêm na ordem das páginas', () => expect(item('Dom').comentarios.map((c) => c.pagina)).toEqual([23, 78, 104]))
  it('já abrem na página atual, que pode ser mudada', () => {
    const f = fichaDoComentario(item('Dom'))
    expect(f.lugar).toBe('142')
    const r = montarComentario({ ...f, texto: ' oi ', lugar: '10' }, item('Dom'))
    expect(r).toMatchObject({ comentario: { pagina: 10, porcentagem: null, texto: 'oi', leitura_id: 'rd1' } })
    expect(montarComentario({ ...f, texto: '', lugar: '999' }, item('Dom'))).toMatchObject({ erros: { texto: expect.any(String), lugar: expect.any(String) } })
    expect(montarComentario({ ...f, texto: 'oi', lugar: '' }, item('Dom'))).toMatchObject({ comentario: { pagina: null } })
  })
  it('audiobook guarda o ponto e mostra em horas', () => {
    const i = item('Triste')
    const r = montarComentario({ ...fichaDoComentario(i), texto: 'oi' }, i)
    if ('erros' in r) throw new Error()
    expect(lugarDoComentario(r.comentario, i.livro)).toBe('3h20')
    expect(fichaDoComentario(i, r.comentario).lugar).toBe('3h20')
  })
})
