/** Formato dos dados e a única operação que os altera. Tudo aqui é puro: não fala com o servidor. */
export const TIPOS = { livro: 'Livro', ebook: 'E-book', hq: 'HQ', manga: 'Mangá', audiobook: 'Audiobook' } as const
export const STATUS = { quero_ler: 'Quero ler', lendo: 'Lendo', pausado: 'Pausado', concluido: 'Concluído', abandonado: 'Abandonado' } as const
export type Tipo = keyof typeof TIPOS
export type Status = keyof typeof STATUS
export type Medida = 'pagina' | 'porcentagem' | 'tempo'

export type Livro = {
  id: string; titulo: string; autores: string[]; tipo: Tipo; capa_caminho: string | null
  total_paginas: number | null; duracao_min: number | null; genero: string | null; editora: string | null
  idioma: string | null; isbn: string | null; sinopse: string | null; saga_id: string | null; volume: number | null
  origem: 'manual' | 'google' | 'openlibrary'; origem_id: string | null; criado_em: string
}
export type Leitura = {
  id: string; livro_id: string; numero: number; status: Status; medida: Medida; posicao_inicial: number
  data_inicio: string | null; data_fim: string | null; nota: number | null; resenha: string | null
  recomenda: boolean | null; criado_em: string
}
export type Progresso = { id: string; leitura_id: string; data: string; posicao: number; criado_em: string }
export type Saga = { id: string; nome: string; total_volumes: number | null; criado_em: string }
export const TIPOS_COMENTARIO = { comentario: 'Comentário', citacao: 'Citação', teoria: 'Teoria', personagem: 'Personagem' } as const
export const REACOES = { amei: 'Amei', chorei: 'Chorei', choque: 'Choque', raiva: 'Raiva', rindo: 'Rindo' } as const
export type TipoComentario = keyof typeof TIPOS_COMENTARIO
export type Reacao = keyof typeof REACOES
/** O lugar no livro é a página ou, sem páginas, a porcentagem (audiobook também). */
export type Comentario = {
  id: string; livro_id: string; leitura_id: string | null; pagina: number | null; porcentagem: number | null
  tipo: TipoComentario; texto: string; reacao: Reacao | null; favorito: boolean; criado_em: string
}
export type Biblioteca = { livros: Livro[]; leituras: Leitura[]; progressos: Progresso[]; sagas: Saga[]; comentarios: Comentario[] }
export const VAZIA: Biblioteca = { livros: [], leituras: [], progressos: [], sagas: [], comentarios: [] }

/**
 * Uma alteração completa. Os ids nascem no aparelho, então repetir o envio não duplica nada:
 * é isso que permite guardar offline e tentar de novo com segurança.
 */
export type Operacao = {
  sagas?: Saga[]
  livros?: Livro[]
  leituras?: Leitura[]
  progressos?: Progresso[]
  apagarProgressos?: string[]
  comentarios?: Comentario[]
  apagarComentarios?: string[]
  apagarLivro?: string
  /** Capa nova, já reduzida, como data URL. */
  capa?: { caminho: string; dados: string }
  capasAntigas?: string[]
}

// O acervo guardado no aparelho por uma versão antiga pode não ter todas as listas.
const juntar = <T extends { id: string }>(atuais: T[] = [], novos: T[] = []): T[] => {
  if (!novos.length) return atuais
  const porId = new Map(atuais.map((x) => [x.id, x]))
  for (const n of novos) porId.set(n.id, n)
  return [...porId.values()]
}

export function aplicar(b: Biblioteca, op: Operacao): Biblioteca {
  const r: Biblioteca = {
    sagas: juntar(b.sagas, op.sagas),
    livros: juntar(b.livros, op.livros),
    leituras: juntar(b.leituras, op.leituras),
    progressos: juntar(b.progressos, op.progressos),
    comentarios: juntar(b.comentarios, op.comentarios),
  }
  if (op.apagarComentarios?.length) r.comentarios = r.comentarios.filter((c) => !op.apagarComentarios!.includes(c.id))
  if (op.apagarProgressos?.length) r.progressos = r.progressos.filter((p) => !op.apagarProgressos!.includes(p.id))
  if (op.apagarLivro) {
    const leituras = new Set(r.leituras.filter((l) => l.livro_id === op.apagarLivro).map((l) => l.id))
    r.livros = r.livros.filter((l) => l.id !== op.apagarLivro)
    r.leituras = r.leituras.filter((l) => !leituras.has(l.id))
    r.progressos = r.progressos.filter((p) => !leituras.has(p.leitura_id))
    r.comentarios = r.comentarios.filter((c) => c.livro_id !== op.apagarLivro)
  }
  return r
}

/** Um livro com tudo o que as telas precisam. */
export type Item = { livro: Livro; saga: Saga | null; leituras: Leitura[]; atual: Leitura; registros: Progresso[]; comentarios: Comentario[] }

export function agrupar<T>(lista: T[], chave: (x: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>()
  for (const x of lista) {
    const grupo = m.get(chave(x))
    if (grupo) grupo.push(x)
    else m.set(chave(x), [x])
  }
  return m
}

const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
export const ordenarRegistros = (ps: Progresso[]) => [...ps].sort((a, b) => cmp(a.data, b.data) || cmp(a.criado_em, b.criado_em))

/** Em que ponto do livro está o comentário, de 0 a 100. Sem lugar, vai para o fim. */
export const pontoDoComentario = (c: Comentario, livro: Livro) =>
  c.porcentagem ?? (c.pagina === null ? Infinity : livro.total_paginas ? (c.pagina / livro.total_paginas) * 100 : c.pagina / 1000)

export function montarItens(b: Biblioteca): Item[] {
  const leituras = agrupar(b.leituras, (l) => l.livro_id)
  const progressos = agrupar(b.progressos, (p) => p.leitura_id)
  const comentarios = agrupar(b.comentarios, (c) => c.livro_id)
  const sagas = new Map(b.sagas.map((s) => [s.id, s]))
  return b.livros.flatMap((livro) => {
    const suas = (leituras.get(livro.id) ?? []).sort((x, y) => x.numero - y.numero)
    const atual = suas.at(-1)
    if (!atual) return []
    return [{ livro, saga: sagas.get(livro.saga_id ?? '') ?? null, leituras: suas, atual, registros: ordenarRegistros(progressos.get(atual.id) ?? []), comentarios: (comentarios.get(livro.id) ?? []).sort((x, y) => (pontoDoComentario(x, livro) - pontoDoComentario(y, livro) || 0) || cmp(x.criado_em, y.criado_em)) }]
  })
}
