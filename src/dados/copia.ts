import { REACOES, STATUS, TIPOS, TIPOS_COMENTARIO, type Biblioteca, type Operacao } from './biblioteca'
import { formatarData, paraISO } from '../lib/datas'
import { lugarDoComentario } from './comentarios'
import type { Meta } from './repositorio'

/** Backup: um arquivo com tudo, inclusive as capas, que pode voltar para esta conta ou para outra. */
export type Copia = { app: 'entrelinhas'; versao: 1; criado_em: string; usuaria: string; metas: Meta[]; capas: Record<string, string> } & Biblioteca

export const montarCopia = (b: Biblioteca, usuaria: string, metas: Meta[], capas: Record<string, string>, agora = new Date()): Copia => ({ app: 'entrelinhas', versao: 1, criado_em: agora.toISOString(), usuaria, metas, capas, ...b })

// ───────────── Leitura com conferência ─────────────

type Regra = (v: unknown) => boolean
const texto: Regra = (v) => typeof v === 'string'
const cheio: Regra = (v) => typeof v === 'string' && v.trim() !== ''
const id: Regra = (v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v)
const entre = (min: number, max: number, inteiro = false): Regra => (v) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max && (!inteiro || Number.isInteger(v))
const inteiro = entre(1, 2_000_000_000, true)
const sim: Regra = (v) => typeof v === 'boolean'
const data: Regra = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))
const momento: Regra = (v) => typeof v === 'string' && !Number.isNaN(Date.parse(v))
const um = (o: object): Regra => (v) => typeof v === 'string' && Object.hasOwn(o, v)
const ou = (r: Regra): Regra => (v) => v === null || r(v)

const REGRAS: Record<keyof Biblioteca, Record<string, Regra>> = {
  sagas: { id, nome: cheio, total_volumes: ou(inteiro), criado_em: momento },
  livros: {
    id, titulo: cheio, autores: (v) => Array.isArray(v) && v.every(texto), tipo: um(TIPOS), capa_caminho: ou(texto), total_paginas: ou(inteiro), duracao_min: ou(inteiro), genero: ou(texto), editora: ou(texto),
    idioma: ou(texto), isbn: ou(texto), sinopse: ou(texto), saga_id: ou(id), volume: ou(entre(0, 99_999)), origem: um({ manual: 1, google: 1, openlibrary: 1 }), origem_id: ou(texto), criado_em: momento,
  },
  leituras: {
    id, livro_id: id, numero: inteiro, status: um(STATUS), medida: um({ pagina: 1, porcentagem: 1, tempo: 1 }), posicao_inicial: entre(0, 999_999), data_inicio: ou(data), data_fim: ou(data),
    nota: ou((v) => entre(0.5, 5)(v) && Number.isInteger((v as number) * 2)), resenha: ou(texto), recomenda: ou(sim), criado_em: momento,
  },
  progressos: { id, leitura_id: id, data, posicao: entre(0, 999_999), criado_em: momento },
  comentarios: { id, livro_id: id, leitura_id: ou(id), pagina: ou(entre(0, 2_000_000_000, true)), porcentagem: ou(entre(0, 100)), tipo: um(TIPOS_COMENTARIO), texto: cheio, reacao: ou(um(REACOES)), favorito: sim, criado_em: momento },
}
const NOMES: Record<keyof Biblioteca, string> = { sagas: 'sagas', livros: 'livros', leituras: 'leituras', progressos: 'registros de progresso', comentarios: 'comentários' }

/** Lê o arquivo e confere tudo antes de qualquer gravação: ou entra inteiro, ou não entra. */
export function lerCopia(conteudo: string): { copia: Copia } | { erro: string } {
  let j: Record<string, unknown>
  try {
    j = JSON.parse(conteudo.replace(/^\uFEFF/, ''))
  } catch {
    return { erro: 'Este arquivo não é um backup do Entrelinhas. Escolha o que termina em .json.' }
  }
  if (!j || typeof j !== 'object' || j.app !== 'entrelinhas') return { erro: 'Este arquivo não é um backup do Entrelinhas.' }
  if (j.versao !== 1) return { erro: 'Este backup foi feito por uma versão mais nova do app. Atualize a página e tente de novo.' }
  const b = {} as Record<keyof Biblioteca, Record<string, unknown>[]>
  for (const tabela of Object.keys(REGRAS) as (keyof Biblioteca)[]) {
    const linhas = j[tabela]
    if (!Array.isArray(linhas)) return { erro: `O arquivo está incompleto: faltam os ${NOMES[tabela]}.` }
    b[tabela] = []
    for (const [i, linha] of linhas.entries()) {
      const limpa: Record<string, unknown> = {}
      for (const [coluna, regra] of Object.entries(REGRAS[tabela])) {
        const v = (linha as Record<string, unknown> | null)?.[coluna] ?? null
        if (!regra(v)) return { erro: `O arquivo tem um problema em ${NOMES[tabela]}, item ${i + 1} (${coluna}). Nada foi alterado.` }
        limpa[coluna] = v
      }
      b[tabela].push(limpa)
    }
    if (new Set(b[tabela].map((l) => l.id)).size !== b[tabela].length) return { erro: `O arquivo tem ${NOMES[tabela]} repetidos. Nada foi alterado.` }
  }
  const tem = (t: keyof Biblioteca) => new Set(b[t].map((l) => l.id))
  const [sagas, livros, leituras] = [tem('sagas'), tem('livros'), tem('leituras')]
  const ligado = b.livros.every((l) => l.saga_id === null || sagas.has(l.saga_id)) && b.leituras.every((l) => livros.has(l.livro_id)) && b.progressos.every((p) => leituras.has(p.leitura_id)) && b.comentarios.every((c) => livros.has(c.livro_id) && (c.leitura_id === null || leituras.has(c.leitura_id)))
  const datas = b.leituras.every((l) => (l.status !== 'concluido' || l.data_fim) && !(l.data_inicio && l.data_fim && (l.data_inicio as string) > (l.data_fim as string)))
  if (!ligado || !datas) return { erro: 'O arquivo está com partes que não combinam entre si. Nada foi alterado.' }
  const metas = (Array.isArray(j.metas) ? j.metas : []).filter((m) => entre(2000, 2200, true)(m?.ano) && ou(inteiro)(m.livros ?? null) && ou(inteiro)(m.paginas ?? null)).map((m) => ({ ano: m.ano, livros: m.livros ?? null, paginas: m.paginas ?? null }))
  const capas = Object.fromEntries(Object.entries((j.capas ?? {}) as Record<string, unknown>).filter(([, v]) => typeof v === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v))) as Record<string, string>
  return { copia: { app: 'entrelinhas', versao: 1, criado_em: String(j.criado_em ?? ''), usuaria: String(j.usuaria ?? ''), metas, capas, ...(b as unknown as Biblioteca) } }
}

/** Sempre o mesmo id novo para o mesmo id antigo: importar duas vezes em outra conta não duplica. */
async function derivar(usuaria: string, antigo: string) {
  const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${usuaria}:${antigo}`)))].slice(0, 16)
  h[6] = (h[6] & 0x0f) | 0x80
  h[8] = (h[8] & 0x3f) | 0x80
  const t = h.map((n) => n.toString(16).padStart(2, '0')).join('')
  return `${t.slice(0, 8)}-${t.slice(8, 12)}-${t.slice(12, 16)}-${t.slice(16, 20)}-${t.slice(20)}`
}

/** Prepara as gravações. As capas vão antes dos livros; tudo pode ser repetido sem duplicar. */
export async function prepararImportacao(c: Copia, usuaria: string, atual: Biblioteca): Promise<Operacao[]> {
  const mesma = c.usuaria === usuaria
  const novos = new Map<string, string>()
  if (!mesma) for (const t of Object.keys(REGRAS) as (keyof Biblioteca)[]) for (const l of c[t]) novos.set(l.id, await derivar(usuaria, l.id))
  const n = <T extends string | null>(x: T) => (x === null || mesma ? x : novos.get(x)!) as T
  const caminhos = new Map<string, string>()
  for (const caminho of Object.keys(c.capas)) caminhos.set(caminho, `${usuaria}/${mesma ? caminho.split('/').pop() : `${await derivar(usuaria, caminho)}.jpg`}`)
  const guardadas = new Set(atual.livros.map((l) => l.capa_caminho))
  const livros = c.livros.map((l) => ({ ...l, id: n(l.id), saga_id: n(l.saga_id), capa_caminho: l.capa_caminho ? (caminhos.get(l.capa_caminho) ?? (mesma ? l.capa_caminho : null)) : null }))
  const usadas = new Set(livros.map((l) => l.capa_caminho))
  const capas = Object.entries(c.capas).map(([caminho, dados]) => ({ caminho: caminhos.get(caminho)!, dados })).filter((x) => usadas.has(x.caminho) && !guardadas.has(x.caminho))
  return [
    ...capas.map((capa) => ({ capa })),
    {
      sagas: c.sagas.map((s) => ({ ...s, id: n(s.id) })), livros,
      leituras: c.leituras.map((l) => ({ ...l, id: n(l.id), livro_id: n(l.livro_id) })),
      progressos: c.progressos.map((p) => ({ ...p, id: n(p.id), leitura_id: n(p.leitura_id) })),
      comentarios: c.comentarios.map((x) => ({ ...x, id: n(x.id), livro_id: n(x.livro_id), leitura_id: n(x.leitura_id) })),
    },
  ]
}

// ───────────── Planilhas ─────────────

/** Ponto e vírgula e marca de acento: é o que o Excel em português abre certo. */
export function paraCsv(linhas: (string | number | null | undefined)[][]): string {
  const celula = (v: string | number | null | undefined) => {
    if (typeof v === 'number') return String(v).replace('.', ',')
    // Texto que começa como fórmula não pode ser executado pela planilha.
    const t = (v ?? '').replace(/^([=+\-@\t\r])/, "'$1")
    return /[";\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
  }
  return `\uFEFF${linhas.map((l) => l.map(celula).join(';')).join('\r\n')}\r\n`
}
const dia = (d: string | null) => (d ? formatarData(d) : '')

export function csvLeituras(b: Biblioteca): string {
  const livros = new Map(b.livros.map((l) => [l.id, l]))
  const sagas = new Map(b.sagas.map((s) => [s.id, s.nome]))
  const linhas = b.leituras.flatMap((r) => {
    const l = livros.get(r.livro_id)
    return l ? [[l.titulo, l.autores.join(', '), TIPOS[l.tipo], STATUS[r.status], r.numero, dia(r.data_inicio), dia(r.data_fim), r.nota, r.recomenda === null ? '' : r.recomenda ? 'Sim' : 'Não', r.resenha, l.total_paginas, l.duracao_min, l.genero, l.editora, l.idioma, sagas.get(l.saga_id ?? ''), l.volume, l.isbn]] : []
  })
  return paraCsv([['Título', 'Autor', 'Tipo', 'Situação', 'Leitura nº', 'Início', 'Fim', 'Nota', 'Recomenda', 'Resenha', 'Páginas', 'Duração (min)', 'Gênero', 'Editora', 'Idioma', 'Saga', 'Volume', 'ISBN'], ...linhas.sort((x, y) => String(x[0]).localeCompare(String(y[0]), 'pt-BR'))])
}
export function csvComentarios(b: Biblioteca): string {
  const livros = new Map(b.livros.map((l) => [l.id, l]))
  const linhas = b.comentarios.flatMap((c) => {
    const l = livros.get(c.livro_id)
    return l ? [[l.titulo, lugarDoComentario(c, l), TIPOS_COMENTARIO[c.tipo], c.texto, c.reacao && REACOES[c.reacao], c.favorito ? 'Sim' : '', formatarData(paraISO(new Date(c.criado_em)))]] : []
  })
  return paraCsv([['Livro', 'Onde', 'Tipo', 'Texto', 'Reação', 'Favorito', 'Data'], ...linhas])
}
