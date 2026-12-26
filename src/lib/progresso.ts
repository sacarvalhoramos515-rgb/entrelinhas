import type { Biblioteca, Item, Leitura, Livro, Medida, Operacao, Progresso } from '../dados/biblioteca'
import { agrupar, ordenarRegistros } from '../dados/biblioteca'
import { formatarData } from './datas'
import { formatarNumero } from './numeros'

/** Fim do livro na medida pedida: páginas, 100 ou minutos. null quando ainda não foi informado. */
export const totalEm = (livro: Livro, medida: Medida): number | null =>
  medida === 'pagina' ? livro.total_paginas : medida === 'tempo' ? livro.duracao_min : 100

/** página atual ÷ total × 100, arredondada para baixo: 100% só aparece quando o livro acaba de verdade. */
export const porcentagem = (posicao: number, total: number | null): number | null =>
  total ? Math.min(100, Math.max(0, Math.floor((posicao / total) * 100 + 1e-9))) : null

/** Converte entre página, porcentagem e tempo. null se faltar o total para a conta. */
export function converter(valor: number, de: Medida, para: Medida, livro: Livro): number | null {
  if (de === para) return valor
  const totalDe = totalEm(livro, de)
  const totalPara = totalEm(livro, para)
  if (!totalDe || !totalPara) return null
  const bruto = (valor / totalDe) * totalPara
  // Para cima, para "45%" digitado continuar aparecendo como 45%.
  return para === 'porcentagem' ? Math.min(100, Math.round(bruto * 100) / 100) : Math.min(totalPara, Math.ceil(bruto - 1e-9))
}

export const posicaoAtual = (leitura: Leitura, registros: Progresso[]) => ordenarRegistros(registros).at(-1)?.posicao ?? leitura.posicao_inicial

export function validarPosicao(valor: number | null, medida: Medida, livro: Livro): string | null {
  if (valor === null || Number.isNaN(valor)) return 'Digite até onde você leu.'
  if (valor < 0) return 'Esse número não pode ser negativo.'
  if (medida === 'pagina' && !Number.isInteger(valor)) return 'Use uma página inteira, sem vírgula.'
  const total = totalEm(livro, medida)
  if (total !== null && valor > total)
    return medida === 'pagina' ? `Este livro tem ${formatarNumero(total)} páginas.` : medida === 'tempo' ? `Este audiobook tem ${formatarTempo(total)}.` : 'O máximo é 100%.'
  return null
}

export function formatarTempo(minutos: number): string {
  const h = Math.floor(minutos / 60)
  const m = Math.round(minutos % 60)
  return h === 0 ? `${m} min` : m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, '0')}`
}
/** Entende '1:30', '1h30', '1h', '90 min' e '90' (minutos). */
export function lerTempo(texto: string): number | null {
  const t = texto.trim().toLowerCase()
  const hm = t.match(/^(\d+)\s*(?:h|:)\s*(\d{1,2})?\s*(?:m|min)?$/)
  if (hm) return Number(hm[2] ?? 0) < 60 ? Number(hm[1]) * 60 + Number(hm[2] ?? 0) : null
  const m = t.match(/^(\d+)\s*(?:m|min|minutos)?$/)
  return m ? Number(m[1]) : null
}

const plural = (n: number, um: string, varios: string) => `${formatarNumero(n)} ${n === 1 ? um : varios}`

/** "Página 142 de 320 · 44% · faltam 178 páginas" */
export function descrever(livro: Livro, medida: Medida, posicao: number): string {
  const total = totalEm(livro, medida)
  const pct = porcentagem(posicao, total)
  const falta = total === null ? null : total - posicao
  if (medida === 'pagina') {
    if (total === null || falta === null) return `Página ${formatarNumero(posicao)}`
    return `Página ${formatarNumero(posicao)} de ${formatarNumero(total)} · ${pct}%${falta > 0 ? ` · ${falta === 1 ? 'falta' : 'faltam'} ${plural(falta, 'página', 'páginas')}` : ''}`
  }
  if (medida === 'tempo') {
    if (total === null || falta === null) return `${formatarTempo(posicao)} ouvidos`
    return `${formatarTempo(posicao)} de ${formatarTempo(total)} · ${pct}%${falta > 0 ? ` · faltam ${formatarTempo(falta)}` : ''}`
  }
  const paginas = livro.total_paginas ? Math.round(((100 - posicao) / 100) * livro.total_paginas) : 0
  return `${pct}%${paginas > 0 ? ` · ${paginas === 1 ? 'falta' : 'faltam'} cerca de ${plural(paginas, 'página', 'páginas')}` : ''}`
}

/** Botões rápidos de cada medida. */
export const ATALHOS: Record<Medida, { soma: number; rotulo: string }[]> = {
  pagina: [{ soma: 10, rotulo: '+10' }, { soma: 20, rotulo: '+20' }],
  porcentagem: [{ soma: 5, rotulo: '+5%' }, { soma: 10, rotulo: '+10%' }],
  tempo: [{ soma: 15, rotulo: '+15 min' }, { soma: 30, rotulo: '+30 min' }],
}

export const medidaPadrao = (livro: Pick<Livro, 'tipo' | 'total_paginas' | 'duracao_min'>): Medida =>
  livro.tipo === 'audiobook' ? (livro.duracao_min ? 'tempo' : 'porcentagem') : livro.tipo === 'ebook' && !livro.total_paginas ? 'porcentagem' : 'pagina'

// ───────────── Alterações ─────────────

/** Mantém status e datas coerentes com os registros: concluir ao chegar no fim, reabrir se o fim for desfeito. */
function acertar(livro: Livro, leitura: Leitura, registros: Progresso[], retomar: boolean): Leitura {
  const l = { ...leitura }
  const ordenados = ordenarRegistros(registros)
  const primeiro = ordenados[0]
  const ultimo = ordenados.at(-1)
  const total = totalEm(livro, l.medida)
  const completo = total !== null && ultimo !== undefined && ultimo.posicao >= total
  if (primeiro && (!l.data_inicio || primeiro.data < l.data_inicio)) l.data_inicio = primeiro.data
  if (completo) {
    l.status = 'concluido'
    l.data_fim = ultimo.data
  } else if (l.status === 'concluido' && total !== null) {
    l.status = 'lendo'
    l.data_fim = null
  } else if (retomar && l.status !== 'concluido') {
    l.status = 'lendo'
    l.data_fim = null
  }
  return l
}

export type Alteracao = { op: Operacao; desfazer: Operacao; concluiu: boolean }

function comRegistros(item: Item, novos: Progresso[], mudou: Pick<Operacao, 'progressos' | 'apagarProgressos'>, volta: Pick<Operacao, 'progressos' | 'apagarProgressos'>, retomar: boolean): Alteracao {
  const leitura = acertar(item.livro, item.atual, novos, retomar)
  return {
    op: { leituras: [leitura], ...mudou },
    desfazer: { leituras: [item.atual], ...volta },
    concluiu: leitura.status === 'concluido' && item.atual.status !== 'concluido',
  }
}

export function registrar(item: Item, posicao: number, data: string, agora = new Date()): Alteracao {
  const p: Progresso = { id: crypto.randomUUID(), leitura_id: item.atual.id, data, posicao, criado_em: agora.toISOString() }
  return comRegistros(item, [...item.registros, p], { progressos: [p] }, { apagarProgressos: [p.id] }, true)
}
export function editarRegistro(item: Item, novo: Progresso): Alteracao {
  const antigo = item.registros.find((r) => r.id === novo.id)!
  return comRegistros(item, item.registros.map((r) => (r.id === novo.id ? novo : r)), { progressos: [novo] }, { progressos: [antigo] }, false)
}
export function apagarRegistro(item: Item, id: string): Alteracao {
  const antigo = item.registros.find((r) => r.id === id)!
  return comRegistros(item, item.registros.filter((r) => r.id !== id), { apagarProgressos: [id] }, { progressos: [antigo] }, false)
}

/** "Terminei": leva ao fim pelo registro, para as páginas contarem nesse dia. Sem total, só marca a data. */
export function concluir(item: Item, data: string, agora = new Date()): Alteracao {
  const total = totalEm(item.livro, item.atual.medida)
  if (total !== null) return registrar(item, total, data, agora)
  const inicio = item.atual.data_inicio && item.atual.data_inicio < data ? item.atual.data_inicio : data
  return { op: { leituras: [{ ...item.atual, status: 'concluido', data_inicio: inicio, data_fim: data }] }, desfazer: { leituras: [item.atual] }, concluiu: true }
}

export function mudarStatus(item: Item, status: 'quero_ler' | 'lendo' | 'pausado' | 'abandonado', hoje: string): Alteracao {
  const l: Leitura = { ...item.atual, status, data_fim: null }
  if (status === 'lendo' && !l.data_inicio) l.data_inicio = hoje
  return { op: { leituras: [l] }, desfazer: { leituras: [item.atual] }, concluiu: false }
}

/** Corrige início e fim. Ao concluir, o último registro carrega a data do fim: os dois mudam juntos. */
export function mudarDatas(item: Item, inicio: string | null, fim: string | null, hoje: string): { erros: { inicio?: string; fim?: string }; op: Operacao } {
  const { atual, registros } = item
  const erros: { inicio?: string; fim?: string } = {}
  const concluido = atual.status === 'concluido'
  const ultimo = registros.at(-1)
  const fechou = concluido && ultimo !== undefined && ultimo.data === atual.data_fim
  const outros = fechou ? registros.slice(0, -1) : registros
  const anterior = outros.at(-1)
  if (inicio && inicio > hoje) erros.inicio = 'Essa data ainda não chegou.'
  else if (inicio && outros[0] && inicio > outros[0].data) erros.inicio = `Seu primeiro registro é de ${formatarData(outros[0].data)}.`
  else if (inicio && concluido && fim && inicio > fim) erros.inicio = 'O início não pode ser depois do fim.'
  if (concluido) {
    if (!fim) erros.fim = 'Quando você terminou?'
    else if (fim > hoje) erros.fim = 'Essa data ainda não chegou.'
    else if (anterior && fim < anterior.data) erros.fim = `Há um registro de ${formatarData(anterior.data)}.`
  }
  return {
    erros,
    op: { leituras: [{ ...atual, data_inicio: inicio, data_fim: concluido ? fim : null }], progressos: fechou && fim && fim !== ultimo.data ? [{ ...ultimo, data: fim }] : [] },
  }
}

export function novaLeitura(item: Item, hoje: string, agora = new Date()): Leitura {
  return {
    id: crypto.randomUUID(), livro_id: item.livro.id, numero: item.atual.numero + 1, status: 'lendo', medida: medidaPadrao(item.livro), posicao_inicial: 0,
    data_inicio: hoje, data_fim: null, nota: null, resenha: null, recomenda: null, criado_em: agora.toISOString(),
  }
}

// ───────────── Contas por dia e por ano ─────────────

/**
 * Quanto a posição avançou em cada dia, na medida da leitura. Se um registro posterior volta atrás
 * (correção), ele vale também para os anteriores: assim a soma nunca passa da posição real.
 */
export function avancoPorDia(leitura: Leitura, registros: Progresso[]): Map<string, number> {
  const dias = new Map<string, number>()
  const ordenados = ordenarRegistros(registros)
  const reais: number[] = []
  let menor = Infinity
  for (let i = ordenados.length - 1; i >= 0; i--) reais[i] = menor = Math.min(menor, ordenados[i].posicao)
  let anterior = leitura.posicao_inicial
  ordenados.forEach((r, i) => {
    dias.set(r.data, (dias.get(r.data) ?? 0) + Math.max(0, reais[i] - anterior))
    anterior = Math.max(anterior, reais[i])
  })
  return dias
}

export function paginasPorDia(livro: Livro, leitura: Leitura, registros: Progresso[]): Map<string, number> {
  const total = totalEm(livro, leitura.medida)
  const paginasPorUnidade = leitura.medida === 'pagina' ? 1 : livro.total_paginas && total ? livro.total_paginas / total : 0
  return new Map([...avancoPorDia(leitura, registros)].map(([dia, n]) => [dia, n * paginasPorUnidade]))
}

/** Soma de páginas de todos os livros, dia a dia. Todo dia com registro aparece, mesmo sem páginas. */
export function diario(b: Biblioteca): Map<string, number> {
  const livros = new Map(b.livros.map((l) => [l.id, l]))
  const progressos = agrupar(b.progressos, (p) => p.leitura_id)
  const dias = new Map<string, number>()
  for (const leitura of b.leituras) {
    const livro = livros.get(leitura.livro_id)
    if (!livro) continue
    for (const [dia, n] of paginasPorDia(livro, leitura, progressos.get(leitura.id) ?? [])) dias.set(dia, (dias.get(dia) ?? 0) + n)
  }
  return dias
}

/** O livro conta no período em que terminou; as páginas, no dia em que foram lidas. Período: '2027' ou '2026-12'. */
export function contar(b: Biblioteca, periodo: string) {
  let paginas = 0
  for (const [dia, n] of diario(b)) if (dia.startsWith(periodo)) paginas += n
  return { livros: b.leituras.filter((l) => l.status === 'concluido' && l.data_fim?.startsWith(periodo)).length, paginas: Math.round(paginas) }
}
