import { formatarTempo, lerTempo, posicaoAtual, validarPosicao } from '../lib/progresso'
import type { Comentario, Item, Livro, Medida, Reacao, TipoComentario } from './biblioteca'

export type FichaComentario = { tipo: TipoComentario; lugar: string; texto: string; reacao: Reacao | null; favorito: boolean }

const emTempo = (livro: Livro) => livro.tipo === 'audiobook' && !!livro.duracao_min
/** Em que medida o lugar é escrito: a do comentário antigo ou a da leitura de agora. */
export const medidaDoLugar = (item: Item, c?: Comentario): Medida =>
  c?.pagina != null ? 'pagina' : c?.porcentagem != null ? (emTempo(item.livro) ? 'tempo' : 'porcentagem') : item.atual.medida

const numero = (n: number) => n.toLocaleString('pt-BR', { useGrouping: false, maximumFractionDigits: 1 })
const minutos = (porcentagem: number, livro: Livro) => Math.round((porcentagem / 100) * livro.duracao_min!)

/** 'Página 142', '44%' ou '1h30' */
export function lugarDoComentario(c: Comentario, livro: Livro): string | null {
  if (c.pagina !== null) return `Página ${c.pagina.toLocaleString('pt-BR')}`
  if (c.porcentagem === null) return null
  return emTempo(livro) ? formatarTempo(minutos(c.porcentagem, livro)) : `${numero(c.porcentagem)}%`
}

export function fichaDoComentario(item: Item, c?: Comentario): FichaComentario {
  const medida = medidaDoLugar(item, c)
  if (c) return { tipo: c.tipo, texto: c.texto, reacao: c.reacao, favorito: c.favorito, lugar: c.pagina !== null ? String(c.pagina) : c.porcentagem === null ? '' : medida === 'tempo' ? formatarTempo(minutos(c.porcentagem, item.livro)) : numero(c.porcentagem) }
  const onde = posicaoAtual(item.atual, item.registros)
  return { tipo: 'comentario', texto: '', reacao: null, favorito: false, lugar: !onde ? '' : medida === 'tempo' ? formatarTempo(onde) : numero(onde) }
}

export function montarComentario(f: FichaComentario, item: Item, antigo?: Comentario, agora = new Date()): { erros: { texto?: string; lugar?: string } } | { comentario: Comentario } {
  const medida = medidaDoLugar(item, antigo)
  const erros: { texto?: string; lugar?: string } = {}
  if (!f.texto.trim()) erros.texto = 'Escreva alguma coisa antes de guardar.'
  const valor = !f.lugar.trim() ? null : medida === 'tempo' ? lerTempo(f.lugar) : Number(f.lugar.trim().replace(',', '.'))
  if (f.lugar.trim()) {
    const problema = validarPosicao(valor, medida, item.livro)
    if (problema) erros.lugar = problema
  }
  if (Object.keys(erros).length) return { erros }
  return {
    comentario: {
      id: antigo?.id ?? crypto.randomUUID(), livro_id: item.livro.id, leitura_id: antigo ? antigo.leitura_id : item.atual.id,
      pagina: valor !== null && medida === 'pagina' ? Math.round(valor) : null,
      porcentagem: valor === null || medida === 'pagina' ? null : Math.round((medida === 'tempo' ? (valor / item.livro.duracao_min!) * 100 : valor) * 100) / 100,
      tipo: f.tipo, texto: f.texto.trim(), reacao: f.reacao, favorito: f.favorito, criado_em: antigo?.criado_em ?? agora.toISOString(),
    },
  }
}
