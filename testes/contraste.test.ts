import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync('src/estilos.css', 'utf8')
const ler = (seletor: string) => {
  const bloco = css.slice(css.indexOf(`${seletor} {`)).split('}')[0]
  return Object.fromEntries([...bloco.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]))
}
const luz = (h: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const razao = (a: string, b: string) => {
  const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

describe.each([[':root'], ["[data-tema='escuro']"]])('tema %s', (seletor) => {
  const c = ler(seletor)
  const textos = ['texto', 'titulo', 'suave'].flatMap((t) => ['fundo', 'cartao', 'faixa'].map((f) => [t, f]))
  it.each([...textos, ['acao-forte', 'fundo'], ['acao-forte', 'cartao'], ['sobre-acao', 'acao-forte'], ['suave', 'linha']])('%s sobre %s passa em AA (4,5)', (t, f) => {
    expect(razao(c[t], c[f])).toBeGreaterThanOrEqual(4.5)
  })
  it.each([['campo', 'fundo'], ['campo', 'cartao'], ['acao', 'fundo'], ['acao', 'cartao'], ['acao', 'faixa']])('%s sobre %s é visível (3,0)', (t, f) => {
    expect(razao(c[t], c[f])).toBeGreaterThanOrEqual(3)
  })
  it('só tem tons de rosa', () => {
    for (const h of Object.values(c)) {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
      expect(r, h).toBeGreaterThan(b)
      expect(b, h).toBeGreaterThan(g)
    }
  })
})
