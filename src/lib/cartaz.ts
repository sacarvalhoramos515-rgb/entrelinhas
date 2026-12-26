import { CORES, sorteio } from '../componentes/Capa'
import type { Livro } from '../dados/biblioteca'
import { obterCapa } from './capas'
import type { Resumo } from './jornada'
import { formatarNumero } from './numeros'

const L = 1080
const A = 1920
const M = 84
const TONS = {
  rosa: { fundo: '#ffe4ec', faixa: '#ffcfdd', titulo: '#8a1c4a', texto: '#4a0e2a', suave: '#7d2a50', fita: '#d6336c', prateleira: '#f78fb3', vazia: '#f2a9c2' },
  vinho: { fundo: '#5c1236', faixa: '#741a46', titulo: '#ffe4ec', texto: '#ffd6e3', suave: '#ffc2d6', fita: '#f78fb3', prateleira: '#d6336c', vazia: '#8f3560' },
}
export type Tom = keyof typeof TONS
export type Cartaz = { titulo: [string, string]; resumo: Resumo; citacao?: { texto: string; livro: string } | null; tom: Tom }

function quebrar(ctx: CanvasRenderingContext2D, texto: string, largura: number, maximo: number): string[] {
  const linhas: string[] = []
  let linha = ''
  for (const palavra of texto.replace(/\s+/g, ' ').trim().split(' ')) {
    const junto = linha ? `${linha} ${palavra}` : palavra
    if (linha && ctx.measureText(junto).width > largura) { linhas.push(linha); linha = palavra } else linha = junto
  }
  linhas.push(linha)
  if (linhas.length <= maximo) return linhas
  let ultima = linhas[maximo - 1]
  while (ultima && ctx.measureText(`${ultima}…`).width > largura) ultima = ultima.slice(0, -1).trimEnd()
  return [...linhas.slice(0, maximo - 1), `${ultima}…`]
}

async function imagem(livro: Livro): Promise<HTMLImageElement | null> {
  if (!livro.capa_caminho) return null
  try {
    const img = new Image()
    img.src = await obterCapa(livro.capa_caminho)
    await img.decode()
    return img
  } catch {
    return null
  }
}

function desenharCapa(ctx: CanvasRenderingContext2D, livro: Livro, img: HTMLImageElement | null, x: number, y: number, w: number) {
  const h = w * 1.5
  ctx.save()
  ctx.shadowColor = 'rgb(74 14 42 / .35)'
  ctx.shadowBlur = 26
  ctx.shadowOffsetY = 8
  const cor = CORES[sorteio(livro.titulo + livro.autores.join()) % 4]
  ctx.fillStyle = cor.fundo
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, [7, 7, 0, 0])
  ctx.fill()
  ctx.restore()
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, [7, 7, 0, 0])
  ctx.clip()
  if (img) {
    const e = Math.max(w / img.naturalWidth, h / img.naturalHeight)
    ctx.drawImage(img, x + (w - img.naturalWidth * e) / 2, y + (h - img.naturalHeight * e) / 2, img.naturalWidth * e, img.naturalHeight * e)
  } else {
    ctx.strokeStyle = cor.fio
    ctx.lineWidth = 2.5
    ctx.strokeRect(x + w * 0.05, y + w * 0.05, w * 0.9, h - w * 0.1)
    ctx.fillStyle = cor.letra
    const palavra = Math.max(...livro.titulo.split(/\s+/).map((p) => p.length))
    const corpo = Math.min(w * 0.145, (w * 1.35) / palavra)
    ctx.font = `${corpo}px Rosarivo`
    quebrar(ctx, livro.titulo, w * 0.76, 5).forEach((t, i) => ctx.fillText(t, x + w * 0.12, y + w * 0.3 + i * corpo * 1.12))
  }
  ctx.restore()
}

/** Desenha a imagem de story, 1080 × 1920. Tudo acontece no aparelho. */
export async function desenharCartaz({ titulo, resumo: r, citacao, tom }: Cartaz): Promise<Blob> {
  const c = TONS[tom]
  await Promise.all([document.fonts.load('80px Rosarivo'), document.fonts.load("600 40px 'Figtree Variable'")])
  const tela = document.createElement('canvas')
  tela.width = L
  tela.height = A
  const ctx = tela.getContext('2d')!
  const texto = (t: string, x: number, y: number, fonte: string, cor: string) => { ctx.font = fonte; ctx.fillStyle = cor; ctx.fillText(t, x, y) }
  const sans = (n: number, peso = 500) => `${peso} ${n}px 'Figtree Variable'`
  ctx.fillStyle = c.fundo
  ctx.fillRect(0, 0, L, A)
  // fita marca-páginas
  ctx.fillStyle = c.fita
  ctx.beginPath()
  ctx.moveTo(L - M - 92, 0); ctx.lineTo(L - M, 0); ctx.lineTo(L - M, 330); ctx.lineTo(L - M - 46, 286); ctx.lineTo(L - M - 92, 330)
  ctx.fill()

  // o título encolhe até o nome do mês caber ao lado da fita
  let corpo = 124
  do ctx.font = `${(corpo -= 2)}px Rosarivo`
  while (corpo > 60 && ctx.measureText(titulo[0]).width > L - 2 * M - 130)
  titulo.forEach((t, i) => texto(t, M, 290 + i * corpo * 1.14, `${corpo}px Rosarivo`, c.titulo))
  let y = 290 + corpo * 1.14 + 112

  // capas na prateleira
  const livros = r.lidas.map((l) => l.livro)
  if (livros.length) {
    const [porFila, filas, w] = livros.length <= 3 ? [3, 1, 256] : livros.length <= 8 ? [4, Math.ceil(livros.length / 4), 176] : [6, Math.min(3, Math.ceil(livros.length / 6)), 122]
    const mostrados = livros.slice(-porFila * filas)
    const imagens = await Promise.all(mostrados.map(imagem))
    const vao = (L - 2 * M - 48 - porFila * w) / (porFila - 1)
    for (let f = 0; f < filas; f++) {
      const base = y + f * (w * 1.5 + 62)
      mostrados.slice(f * porFila, (f + 1) * porFila).forEach((l, i) => desenharCapa(ctx, l, imagens[f * porFila + i], M + 24 + i * (w + vao), base, w))
      ctx.fillStyle = c.prateleira
      ctx.fillRect(M, base + w * 1.5, L - 2 * M, 14)
    }
    y += filas * (w * 1.5 + 62)
    const sobra = livros.length - mostrados.length
    if (sobra > 0) { texto(`e mais ${sobra} ${sobra === 1 ? 'livro' : 'livros'}`, M, y + 14, sans(34, 600), c.suave); y += 44 }
  }

  // números
  y += 118
  const numeros: [string, string][] = [[formatarNumero(r.livros), r.livros === 1 ? 'livro' : 'livros'], [formatarNumero(r.paginas), r.paginas === 1 ? 'página' : 'páginas'], [formatarNumero(r.diasLidos), r.diasLidos === 1 ? 'dia de leitura' : 'dias de leitura']]
  const colunas = [M, M + 250, M + 610]
  numeros.forEach(([n, nome], i) => { texto(n, colunas[i], y, '108px Rosarivo', c.titulo); texto(nome, colunas[i], y + 72, sans(36), c.suave) })
  y += 72

  const espaco = () => A - 170 - y
  if (r.melhor && espaco() > 250) {
    y += 104
    texto('Favorito', M, y, sans(36), c.suave)
    ctx.font = '60px Rosarivo'
    const nome = quebrar(ctx, r.melhor.livro.titulo, L - 2 * M, 1)[0]
    texto(nome, M, y + 74, '60px Rosarivo', c.titulo)
    for (let i = 0; i < 5; i++) {
      const estrela = new Path2D('M12 2.800l2.800 5.900 6.400.8-4.700 4.500 1.200 6.400L12 17.300l-5.700 3.100 1.200-6.400L2.800 9.500l6.400-.8z')
      ctx.save()
      ctx.translate(M - 6 + i * 58, y + 96)
      ctx.scale(2.3, 2.3)
      ctx.fillStyle = c.vazia
      ctx.fill(estrela)
      ctx.beginPath()
      ctx.rect(0, 0, 24 * Math.min(1, Math.max(0, r.melhor.leitura.nota! - i)), 24)
      ctx.clip()
      ctx.fillStyle = c.fita
      ctx.fill(estrela)
      ctx.restore()
    }
    y += 150
  }
  if (citacao && espaco() > 260) {
    y += 90
    ctx.font = '44px Rosarivo'
    const ls = quebrar(ctx, `“${citacao.texto}”`, L - 2 * M - 40, Math.min(4, Math.floor((espaco() - 60) / 58)))
    ctx.fillStyle = c.fita
    ctx.fillRect(M, y - 36, 5, ls.length * 58 + 48)
    ls.forEach((t, i) => texto(t, M + 34, y + i * 58, '44px Rosarivo', c.texto))
    texto(citacao.livro, M + 34, y + ls.length * 58, sans(32), c.suave)
  }
  texto('Entrelinhas', M, A - 92, '44px Rosarivo', c.suave)
  return new Promise((ok, erro) => tela.toBlob((b) => (b ? ok(b) : erro(new Error('sem imagem'))), 'image/png'))
}
