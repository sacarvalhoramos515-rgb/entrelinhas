import { agrupar, type Biblioteca, type Item, type Leitura, type Livro, type Saga } from '../dados/biblioteca'
import { ANO_DA_META, deISO, diasEntre, somarDias } from './datas'
import { avancoPorDia, contar, diario, posicaoAtual, totalEm } from './progresso'

/** Metas, sequência, previsão, sagas e estatísticas. Tudo puro, para os testes conferirem. */

// ───────────── Meta ─────────────

export const anoDaMeta = (hoje: string) => Math.max(ANO_DA_META, Number(hoje.slice(0, 4)))

export type Ritmo = { estado: 'antes' | 'cumprida' | 'adiantada' | 'no_ritmo' | 'atrasada' | 'encerrada'; diferenca: number; porDia: number }

/** Compara com quanto o ano já andou. O dia de hoje só pesa depois que termina. */
export function ritmo(feito: number, total: number, hoje: string, ano: number): Ritmo {
  const primeiro = `${ano}-01-01`
  const diasNoAno = diasEntre(primeiro, `${ano + 1}-01-01`)
  const passados = diasEntre(primeiro, hoje)
  const porDia = Math.max(0, Math.ceil((total - feito) / Math.max(1, diasNoAno - Math.max(0, passados))))
  if (passados < 0) return { estado: 'antes', diferenca: 0, porDia }
  if (feito >= total) return { estado: 'cumprida', diferenca: feito - total, porDia: 0 }
  if (passados >= diasNoAno) return { estado: 'encerrada', diferenca: total - feito, porDia: 0 }
  const diferenca = feito - (total * passados) / diasNoAno
  // Menos de um livro, ou menos que um dia de páginas, ainda é estar no ritmo.
  if (Math.abs(diferenca) < Math.max(1, total / diasNoAno)) return { estado: 'no_ritmo', diferenca: 0, porDia }
  return { estado: diferenca > 0 ? 'adiantada' : 'atrasada', diferenca: Math.floor(Math.abs(diferenca)), porDia }
}

// ───────────── Sequência ─────────────

export function sequencia(dias: Iterable<string>, hoje: string): { atual: number; recorde: number; leuHoje: boolean } {
  const lidos = new Set([...dias].filter((d) => d <= hoje))
  const leuHoje = lidos.has(hoje)
  let atual = 0
  for (let d = leuHoje ? hoje : somarDias(hoje, -1); lidos.has(d); d = somarDias(d, -1)) atual++
  let recorde = 0
  let corrida = 0
  let anterior = ''
  for (const d of [...lidos].sort()) {
    corrida = anterior && somarDias(anterior, 1) === d ? corrida + 1 : 1
    recorde = Math.max(recorde, corrida)
    anterior = d
  }
  return { atual, recorde, leuHoje }
}

// ───────────── Previsão ─────────────

/** Média dos últimos 7 dias em que este livro foi lido. */
export function previsao(item: Item, hoje: string): { media: number; dias: number; fim: string } | null {
  const total = totalEm(item.livro, item.atual.medida)
  if (item.atual.status !== 'lendo' || total === null) return null
  const falta = total - posicaoAtual(item.atual, item.registros)
  const lidos = [...avancoPorDia(item.atual, item.registros)].filter(([, n]) => n > 0).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, 7)
  if (!lidos.length || falta <= 0) return null
  const media = lidos.reduce((s, [, n]) => s + n, 0) / lidos.length
  const dias = Math.ceil(falta / media - 1e-9)
  if (dias > 3650) return null
  // Se hoje ainda não teve leitura, hoje é o primeiro desses dias.
  return { media, dias, fim: somarDias(hoje, lidos[0][0] === hoje ? dias : dias - 1) }
}

// ───────────── Sagas ─────────────

export type Colecao = { saga: Saga; volumes: Item[]; lidos: number; total: number; faltando: number[]; proximo: Item | null }
const jaLido = (i: Item) => i.leituras.some((l) => l.status === 'concluido')

export function montarSagas(itens: Item[]): Colecao[] {
  return [...agrupar(itens.filter((i) => i.saga), (i) => i.saga!.id).values()].map((grupo) => {
    const volumes = [...grupo].sort((a, b) => (a.livro.volume ?? Infinity) - (b.livro.volume ?? Infinity) || a.livro.titulo.localeCompare(b.livro.titulo, 'pt-BR', { numeric: true }))
    const saga = volumes[0].saga!
    const tem = new Set(volumes.map((v) => v.livro.volume))
    // Dois cadastros do mesmo volume (edições diferentes) contam uma vez.
    const chave = (i: Item) => (i.livro.volume === null ? i.livro.id : `v${i.livro.volume}`)
    return {
      saga, volumes, lidos: new Set(volumes.filter(jaLido).map(chave)).size, total: Math.max(saga.total_volumes ?? 0, new Set(volumes.map(chave)).size),
      faltando: Array.from({ length: Math.min(saga.total_volumes ?? 0, 300) }, (_, i) => i + 1).filter((n) => !tem.has(n)),
      proximo: volumes.find((v) => !jaLido(v) && v.atual.status !== 'abandonado') ?? null,
    }
  }).sort((a, b) => a.saga.nome.localeCompare(b.saga.nome, 'pt-BR', { numeric: true }))
}

// ───────────── Estatísticas de um período ('2027' ou '2027-03') ─────────────

export type Lida = { livro: Livro; leitura: Leitura }
export type Resumo = {
  livros: number; paginas: number; diasLidos: number; sequencia: number; media: number | null
  lidas: Lida[]; melhor: Lida | null; rapido: (Lida & { dias: number }) | null
  serie: { chave: string; paginas: number }[]; generos: [string, number][]; autores: [string, number][]
}

function ranking(nomes: string[], maximo = 6): [string, number][] {
  const grupos = agrupar(nomes, (n) => n.toLocaleLowerCase('pt-BR'))
  const lista = [...grupos.values()].map((g): [string, number] => [g[0], g.length]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'))
  if (lista.length <= maximo) return lista
  return [...lista.slice(0, maximo - 1), ['Outros', lista.slice(maximo - 1).reduce((s, [, n]) => s + n, 0)]]
}

export function resumir(b: Biblioteca, periodo: string): Resumo {
  const livros = new Map(b.livros.map((l) => [l.id, l]))
  const lidas = b.leituras
    .filter((l) => l.status === 'concluido' && l.data_fim?.startsWith(periodo) && livros.has(l.livro_id))
    .sort((x, y) => (x.data_fim! < y.data_fim! ? -1 : 1))
    .map((leitura) => ({ leitura, livro: livros.get(leitura.livro_id)! }))
  const dias = [...diario(b)].filter(([d]) => d.startsWith(periodo))
  const notas = lidas.flatMap((l) => l.leitura.nota ?? [])
  const melhor = lidas.filter((l) => l.leitura.nota).sort((x, y) => y.leitura.nota! - x.leitura.nota! || Number(y.leitura.recomenda) - Number(x.leitura.recomenda))[0] ?? null
  // Quem já estava na metade ao ser cadastrado não disputa o mais rápido.
  const rapido = lidas.filter((l) => l.leitura.data_inicio && !l.leitura.posicao_inicial).map((l) => ({ ...l, dias: diasEntre(l.leitura.data_inicio!, l.leitura.data_fim!) + 1 }))
    .sort((x, y) => x.dias - y.dias || (y.livro.total_paginas ?? 0) - (x.livro.total_paginas ?? 0))[0] ?? null
  const [ano, mes] = periodo.split('-').map(Number)
  const chaves = mes ? Array.from({ length: new Date(ano, mes, 0).getDate() }, (_, i) => `${periodo}-${String(i + 1).padStart(2, '0')}`) : Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, '0')}`)
  return {
    ...contar(b, periodo), lidas, melhor, rapido,
    diasLidos: dias.length, sequencia: sequencia(dias.map(([d]) => d), '9999-12-31').recorde,
    media: notas.length ? notas.reduce((s, n) => s + n, 0) / notas.length : null,
    serie: chaves.map((chave) => ({ chave, paginas: Math.round(dias.filter(([d]) => d.startsWith(chave)).reduce((s, [, n]) => s + n, 0)) })),
    generos: ranking(lidas.flatMap((l) => l.livro.genero?.trim() || [])), autores: ranking(lidas.flatMap((l) => l.livro.autores)),
  }
}

export const nomeDoPeriodo = (p: string) => (p.length === 4 ? p : deISO(`${p}-01`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }))

/** Meses e anos com alguma leitura, do mais novo para o mais antigo. */
export function periodosComLeitura(b: Biblioteca): { meses: string[]; anos: string[] } {
  const datas = [...diario(b).keys(), ...b.leituras.flatMap((l) => (l.status === 'concluido' && l.data_fim) || [])]
  const unicos = (n: number) => [...new Set(datas.map((d) => d.slice(0, n)))].sort().reverse()
  return { meses: unicos(7), anos: unicos(4) }
}
