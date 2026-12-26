import { simplificar, lerIsbn } from '../../api/_livros.js'
import { lerInteiro } from '../lib/numeros'
import { concluir, formatarTempo, lerTempo, medidaPadrao, validarPosicao } from '../lib/progresso'
import type { Achado } from './busca'
import type { Biblioteca, Item, Leitura, Livro, Operacao, Status, Tipo } from './biblioteca'

/** O que está digitado no formulário. Tudo texto, para o rascunho guardar exatamente o que ela vê. */
export type Ficha = {
  titulo: string; autores: string; tipo: Tipo; paginas: string; duracao: string; genero: string; editora: string; idioma: string
  isbn: string; sinopse: string; saga: string; volume: string; volumesDaSaga: string
  capa: string | null; capa_caminho: string | null; origem: Livro['origem']; origem_id: string | null
  status: Status; posicao: string; inicio: string | null; fim: string | null
}
export type ErrosFicha = Partial<Record<keyof Ficha, string>>

export const fichaVazia = (hoje: string): Ficha => ({
  titulo: '', autores: '', tipo: 'livro', paginas: '', duracao: '', genero: '', editora: '', idioma: '', isbn: '', sinopse: '', saga: '', volume: '', volumesDaSaga: '',
  capa: null, capa_caminho: null, origem: 'manual', origem_id: null, status: 'quero_ler', posicao: '', inicio: hoje, fim: hoje,
})

/** "Sandman, Vol. 3" → saga Sandman, volume 3 */
export function acharVolume(titulo: string): { saga: string; volume: string } | null {
  const m = titulo.match(/^(.+?)[\s,:;–—-]+(?:v(?:ol(?:ume)?)?\.?|livro|tomo|n[ºo°.]|#)\s*(\d+(?:[.,]\d)?)\b/i)
  return m ? { saga: m[1].trim(), volume: m[2].replace('.', ',') } : null
}

export function daBusca(a: Achado, capa: string | null, hoje: string): Ficha {
  const v = acharVolume(a.titulo)
  return {
    ...fichaVazia(hoje), titulo: a.titulo, autores: a.autores.join(', '), tipo: a.tipo, paginas: a.total_paginas?.toString() ?? '', genero: a.genero ?? '', editora: a.editora ?? '',
    idioma: a.idioma ?? '', isbn: a.isbn ?? '', sinopse: a.sinopse ?? '', saga: v?.saga ?? '', volume: v?.volume ?? '', capa, origem: a.origem, origem_id: a.origem_id,
  }
}

export function doLivro(item: Item): Ficha {
  const { livro: l, saga, atual } = item
  return {
    titulo: l.titulo, autores: l.autores.join(', '), tipo: l.tipo, paginas: l.total_paginas?.toString() ?? '', duracao: l.duracao_min ? formatarTempo(l.duracao_min) : '',
    genero: l.genero ?? '', editora: l.editora ?? '', idioma: l.idioma ?? '', isbn: l.isbn ?? '', sinopse: l.sinopse ?? '', saga: saga?.nome ?? '', volume: l.volume?.toString().replace('.', ',') ?? '',
    volumesDaSaga: saga?.total_volumes?.toString() ?? '', capa: null, capa_caminho: l.capa_caminho, origem: l.origem, origem_id: l.origem_id, status: atual.status, posicao: '', inicio: atual.data_inicio, fim: atual.data_fim,
  }
}

const ou = (t: string) => t.trim() || null
const lerPosicao = (f: Ficha, medida: Leitura['medida']) => (!f.posicao.trim() ? 0 : medida === 'tempo' ? lerTempo(f.posicao) : Number(f.posicao.replace(',', '.')))

/** Transforma a ficha numa operação, ou devolve o que precisa ser corrigido. */
export function montarOperacao(f: Ficha, acervo: Biblioteca, usuaria: string, hoje: string, item?: Item, agora = new Date()): { op: Operacao; livroId: string } | { erros: ErrosFicha } {
  const erros: ErrosFicha = {}
  const paginas = lerInteiro(f.paginas)
  const duracao = f.tipo === 'audiobook' && f.duracao.trim() ? lerTempo(f.duracao) : null
  const volume = f.volume.trim() ? Number(f.volume.replace(',', '.')) : null
  if (!f.titulo.trim()) erros.titulo = 'O título é o único campo obrigatório.'
  if (paginas === 0 || (paginas ?? 0) > 100_000) erros.paginas = 'Confira o número de páginas.'
  if (f.tipo === 'audiobook' && f.duracao.trim() && !duracao) erros.duracao = 'Escreva como 8h15 ou 495 min.'
  if (volume !== null && !(volume >= 0 && volume < 10_000)) erros.volume = 'Use só o número, como 3 ou 1,5.'

  const criado_em = agora.toISOString()
  const op: Operacao = {}
  const nomeSaga = f.saga.trim()
  let saga = nomeSaga ? acervo.sagas.find((s) => simplificar(s.nome) === simplificar(nomeSaga)) : undefined
  const totalSaga = lerInteiro(f.volumesDaSaga) || null
  if (nomeSaga && (!saga || (totalSaga && totalSaga !== saga.total_volumes))) {
    saga = saga ? { ...saga, total_volumes: totalSaga } : { id: crypto.randomUUID(), nome: nomeSaga, total_volumes: totalSaga, criado_em }
    op.sagas = [saga]
  }

  const antigo = item?.livro
  const capa_caminho = f.capa ? `${usuaria}/${crypto.randomUUID()}.jpg` : f.capa_caminho
  if (f.capa) op.capa = { caminho: capa_caminho!, dados: f.capa }
  if (antigo?.capa_caminho && antigo.capa_caminho !== capa_caminho) op.capasAntigas = [antigo.capa_caminho]

  const livro: Livro = {
    id: antigo?.id ?? crypto.randomUUID(), titulo: f.titulo.trim(), autores: f.autores.split(/[,;]/).map((a) => a.trim()).filter(Boolean), tipo: f.tipo, capa_caminho,
    total_paginas: paginas || null, duracao_min: duracao, genero: ou(f.genero), editora: ou(f.editora), idioma: ou(f.idioma), isbn: f.isbn.trim() ? (lerIsbn(f.isbn) ?? f.isbn.trim()) : null,
    sinopse: ou(f.sinopse), saga_id: saga?.id ?? null, volume: saga ? volume : null, origem: f.origem, origem_id: f.origem_id, criado_em: antigo?.criado_em ?? criado_em,
  }
  op.livros = [livro]

  if (item) {
    // O total não pode ficar menor do que uma página já registrada.
    const maior = Math.max(item.atual.posicao_inicial, ...item.registros.map((r) => r.posicao))
    if (item.atual.medida === 'pagina' && livro.total_paginas && maior > livro.total_paginas) erros.paginas = `Você já registrou a página ${maior}. O total não pode ser menor.`
    if (item.atual.medida === 'tempo' && (!livro.duracao_min || maior > livro.duracao_min)) erros.duracao ??= `Você já registrou ${formatarTempo(maior)}. A duração não pode ser menor.`
    if (!item.registros.length && !item.atual.posicao_inicial && medidaPadrao(livro) !== item.atual.medida) op.leituras = [{ ...item.atual, medida: medidaPadrao(livro) }]
  } else {
    const medida = medidaPadrao(livro)
    const comecou = f.status !== 'quero_ler'
    const parcial = comecou && f.status !== 'concluido'
    const posicao = parcial ? lerPosicao(f, medida) : 0
    if (parcial) {
      const problema = validarPosicao(posicao, medida, livro)
      if (problema) erros.posicao = problema
    }
    if (comecou && f.inicio && f.inicio > hoje) erros.inicio = 'Essa data ainda não chegou.'
    if (f.status === 'concluido') {
      if (!f.fim) erros.fim = 'Quando você terminou?'
      else if (f.fim > hoje) erros.fim = 'Essa data ainda não chegou.'
      else if (f.inicio && f.inicio > f.fim) erros.inicio = 'O início não pode ser depois do fim.'
    }
    const leitura: Leitura = {
      id: crypto.randomUUID(), livro_id: livro.id, numero: 1, status: f.status === 'concluido' ? 'lendo' : f.status, medida, posicao_inicial: posicao ?? 0,
      data_inicio: comecou ? f.inicio : null, data_fim: null, nota: null, resenha: null, recomenda: null, criado_em,
    }
    op.leituras = [leitura]
    if (f.status === 'concluido' && f.fim) Object.assign(op, concluir({ livro, saga: saga ?? null, leituras: [leitura], atual: leitura, registros: [], comentarios: [] }, f.fim, agora).op)
  }
  return Object.keys(erros).length ? { erros } : { op, livroId: livro.id }
}
