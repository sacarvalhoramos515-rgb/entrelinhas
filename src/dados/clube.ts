import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { simplificar } from '../../api/_livros.js'
import { dataUrlParaBlob, guardarCapa, obterCapa, prepararCapa } from '../lib/capas'
import { paraISO } from '../lib/datas'
import { ehFalhaDeRede } from '../lib/erros'
import { formatarNumero, lerInteiro } from '../lib/numeros'
import { formatarTempo, porcentagem, posicaoAtual, totalEm } from '../lib/progresso'
import { useUsuaria } from '../lib/sessao'
import { DEMO, supabase } from '../lib/supabase'
import type { Item, Livro, Medida } from './biblioteca'
import { acharVolume, fichaVazia, type Ficha } from './ficha'

export type Situacao = 'indicado' | 'lendo' | 'lido'
export type LivroDoClube = Pick<Livro, 'id' | 'titulo' | 'autores' | 'capa_caminho' | 'total_paginas' | 'genero' | 'editora' | 'idioma' | 'isbn' | 'sinopse' | 'origem' | 'origem_id' | 'criado_em'> & {
  tipo: 'livro' | 'hq' | 'manga'; clube_id: string; user_id: string | null; situacao: Situacao; sorteado_em: string | null; lido_em: string | null
}
export type Clube = { id: string; nome: string; convite: string; membros: { user_id: string; nome: string; mostra_pagina: boolean }[]; livros: LivroDoClube[]; paginas: Pagina[] }
/** O ponto de uma pessoa no livro que o clube está lendo. */
export type Pagina = { user_id: string; terminou: boolean; medida: Medida; posicao: number; total: number | null; paginas: number | null }

const COLUNAS = 'id, clube_id, user_id, situacao, sorteado_em, lido_em, titulo, autores, tipo, capa_caminho, total_paginas, genero, editora, idioma, isbn, sinopse, origem, origem_id, criado_em'
// O número muda quando muda o formato do que fica guardado no aparelho.
const chave = (u: string) => ['clube', u, 2]

async function lerClube(): Promise<Clube | null> {
  const [clube, membros, livros, paginas] = await Promise.all([
    supabase.from('clubes').select('id, nome, convite').maybeSingle(),
    supabase.from('clube_membros').select('user_id, nome, mostra_pagina').order('entrou_em'),
    supabase.from('clube_livros').select(COLUNAS).order('criado_em'),
    supabase.rpc('paginas_do_clube'),
  ])
  const erro = clube.error ?? membros.error ?? livros.error ?? paginas.error
  if (erro) throw erro
  return clube.data && { ...clube.data, membros: membros.data ?? [], livros: (livros.data ?? []) as LivroDoClube[], paginas: (paginas.data ?? []) as Pagina[] }
}

/** Com `aoVivo`, confere de tempos em tempos: a amiga vê o sorteio sem recarregar. */
export function useClube(aoVivo = false) {
  const { id } = useUsuaria()
  return useQuery({ queryKey: chave(id), enabled: !DEMO, queryFn: lerClube, refetchInterval: aoVivo ? 15_000 : false })
}

const conferir = <T,>({ data, error }: { data: T; error: unknown }) => {
  if (error) throw error
  return data
}
const hoje = () => paraISO(new Date())

/** Nada aqui espera na fila: é uma estante dividida, então cada passo precisa da resposta do servidor. */
const ACOES = {
  criar: async (nome: string) => conferir(await supabase.rpc('criar_clube', { p_nome: nome })) as string,
  entrar: async (convite: string) => conferir(await supabase.rpc('entrar_no_clube', { p_convite: convite })) as string,
  sortear: async () => conferir(await supabase.rpc('sortear_no_clube', { p_dia: hoje() })) as string,
  mover: async (id: string, situacao: Situacao) => void conferir(await supabase.rpc('mover_no_clube', { p_livro: id, p_situacao: situacao, p_dia: hoje() })),
  renomear: async (id: string, nome: string) => void conferir(await supabase.from('clubes').update({ nome }).eq('id', id)),
  mostrar: async (usuaria: string, mostra: boolean) => void conferir(await supabase.from('clube_membros').update({ mostra_pagina: mostra }).eq('user_id', usuaria)),
  sair: async (usuaria: string, clube: Clube) => {
    conferir(await supabase.from('clube_membros').delete().eq('user_id', usuaria))
    const capas = clube.livros.filter((l) => l.user_id === usuaria && l.situacao === 'indicado').flatMap((l) => l.capa_caminho ?? [])
    if (capas.length) await supabase.storage.from('capas').remove(capas).catch(() => {})
  },
  tirar: async (l: LivroDoClube) => {
    conferir(await supabase.from('clube_livros').delete().eq('id', l.id))
    if (l.capa_caminho) await supabase.storage.from('capas').remove([l.capa_caminho]).catch(() => {})
  },
  indicar: async (l: LivroDoClube, capa: Blob | null) => {
    if (capa) {
      conferir(await supabase.storage.from('capas').upload(l.capa_caminho!, capa, { contentType: 'image/jpeg', cacheControl: '31536000' }))
      await guardarCapa(l.capa_caminho!, capa)
    }
    // O mesmo id em nova tentativa: se a resposta se perdeu no caminho, não duplica.
    const { error } = await supabase.from('clube_livros').insert(l)
    if (error && error.code !== '23505') throw error
  },
}

export function useAcoesDoClube() {
  const { id } = useUsuaria()
  const cliente = useQueryClient()
  const m = useMutation({
    networkMode: 'always', retry: false,
    mutationFn: (fazer: () => Promise<unknown>) => fazer(),
    onSuccess: () => cliente.invalidateQueries({ queryKey: chave(id) }),
    // Sem esperar: com a internet falhando, a estante demora a responder e seguraria a mensagem de erro.
    onError: () => void cliente.invalidateQueries({ queryKey: chave(id) }),
  })
  const pedir = <A extends unknown[], R>(f: (...a: A) => Promise<R>) => (...a: A) => m.mutateAsync(() => f(...a)) as Promise<R>
  return {
    ocupado: m.isPending,
    criar: pedir(ACOES.criar), entrar: pedir(ACOES.entrar), mover: pedir(ACOES.mover), renomear: pedir(ACOES.renomear), tirar: pedir(ACOES.tirar), indicar: pedir(ACOES.indicar),
    sair: pedir((c: Clube) => ACOES.sair(id, c)),
    mostrar: pedir((mostra: boolean) => ACOES.mostrar(id, mostra)),
    // Sem atualizar a estante na hora: o resultado só aparece quando as capas param de girar.
    sortear: ACOES.sortear,
    atualizar: () => cliente.invalidateQueries({ queryKey: chave(id) }),
  }
}

export function explicarErroDoClube(erro: unknown): string | null {
  const e = (erro ?? {}) as { message?: string; code?: string }
  const casos: Record<string, string> = {
    convite_invalido: 'Não achei nenhum clube com esse código. Confira com quem convidou você.',
    ja_tem_clube: 'Você já participa de um clube. Para entrar em outro, saia dele primeiro.',
    sem_indicacoes: 'Não há nenhum livro esperando o sorteio. Indiquem alguns primeiro.',
    ja_tem_leitura: 'O clube já está lendo outro livro.',
    livro_sumiu: 'Esse livro não está mais na estante do clube.',
  }
  if (e.message && Object.hasOwn(casos, e.message)) return casos[e.message]
  if (['PGRST205', 'PGRST202', '42P01', '42703'].includes(e.code ?? '')) return 'Falta um passo no Supabase: rodar os arquivos 0003_clube.sql e 0004_paginas_clube.sql. Está na seção 11 do guia.'
  return ehFalhaDeRede(erro) ? 'O clube precisa de internet para mudar. Confira a conexão e tente de novo.' : null
}

// ───────────── Regras puras ─────────────

/** "3f9a2c71b0" → "3F9A2-C71B0", mais fácil de ditar. */
export const mostrarConvite = (c: string) => `${c.slice(0, 5)}-${c.slice(5)}`
export const linkDoConvite = (c: string, app = location.origin) => `${app}/estante/clube?convite=${c}`

export const separar = (livros: LivroDoClube[]) => ({
  atual: livros.find((l) => l.situacao === 'lendo') ?? null,
  indicados: livros.filter((l) => l.situacao === 'indicado'),
  lidos: livros.filter((l) => l.situacao === 'lido').sort((a, b) => (b.lido_em ?? '').localeCompare(a.lido_em ?? '')),
})

type Nomes = Pick<Clube['membros'][number], 'user_id' | 'nome'>[]
/** Quem indicou, do ponto de vista de quem olha. Quem saiu do clube não aparece. */
export function quemIndicou(l: Pick<LivroDoClube, 'user_id'>, membros: Nomes, eu: string): string | null {
  if (l.user_id === eu) return 'você'
  const m = membros.find((x) => x.user_id === l.user_id)
  return m ? m.nome || 'uma amiga' : null
}

export function quemParticipa(membros: Nomes, eu: string): string {
  const outras = membros.filter((m) => m.user_id !== eu)
  const semNome = outras.filter((m) => !m.nome).length
  const nomes = [...outras.flatMap((m) => m.nome || []), ...(semNome ? [semNome === 1 ? 'uma amiga' : `${semNome} amigas`] : [])]
  return nomes.length ? new Intl.ListFormat('pt-BR').format(['Você', ...nomes]) : 'Por enquanto, só você'
}

export const mesmoLivro = <T extends { titulo: string }>(lista: T[], titulo: string) => (simplificar(titulo) ? lista.find((l) => simplificar(l.titulo) === simplificar(titulo)) : undefined)

/** O meu ponto sai do diário deste aparelho, para aparecer certo mesmo antes de o servidor saber. Mesma escolha de `paginas_do_clube`. */
export function minhaPagina(itens: Item[], titulo: string, eu: string): Pagina | null {
  const meus = itens.filter((i) => i.atual.status !== 'quero_ler' && mesmoLivro([i.livro], titulo)).sort((a, b) => a.livro.criado_em.localeCompare(b.livro.criado_em))
  const i = meus.find((x) => x.atual.status === 'lendo') ?? meus[0]
  return i ? { user_id: eu, terminou: i.atual.status === 'concluido', medida: i.atual.medida, posicao: posicaoAtual(i.atual, i.registros), total: totalEm(i.livro, i.atual.medida), paginas: i.livro.total_paginas } : null
}

/** Texto e tamanho da barra. Edições têm tamanhos diferentes, por isso a porcentagem vai junto. */
export function descreverPagina(p: Pagina | null): { texto: string; pct: number | null } {
  if (!p) return { texto: 'Ainda não começou', pct: 0 }
  if (p.terminou) return { texto: 'Terminou o livro', pct: 100 }
  const pct = porcentagem(p.posicao, p.total)
  if (p.posicao <= 0) return { texto: 'Acabou de começar', pct: 0 }
  const partes = p.medida === 'pagina' ? [`Página ${formatarNumero(p.posicao)}${p.total ? ` de ${formatarNumero(p.total)}` : ''}`]
    : p.medida === 'tempo' ? [p.total ? `${formatarTempo(p.posicao)} de ${formatarTempo(p.total)}` : `${formatarTempo(p.posicao)} ouvidos`]
    : p.paginas ? [`Perto da página ${formatarNumero(Math.max(1, Math.round((p.posicao / 100) * p.paginas)))} de ${formatarNumero(p.paginas)}`] : []
  return { texto: [...partes, ...(pct === null ? [] : [`${pct}%`])].join(' · '), pct }
}

const cortar = (t: string, n: number) => t.trim().slice(0, n) || null
export function montarIndicacao(f: Ficha, clube: string, usuaria: string, id: string, agora = new Date()): { livro: LivroDoClube } | { erros: { titulo?: string; paginas?: string } } {
  const paginas = lerInteiro(f.paginas)
  const erros: { titulo?: string; paginas?: string } = {}
  if (!f.titulo.trim()) erros.titulo = 'O título é o único campo obrigatório.'
  if (paginas === 0 || (paginas ?? 0) > 100_000) erros.paginas = 'Confira o número de páginas.'
  if (Object.keys(erros).length) return { erros }
  return {
    livro: {
      id, clube_id: clube, user_id: usuaria, situacao: 'indicado', sorteado_em: null, lido_em: null,
      titulo: f.titulo.trim().slice(0, 300), autores: f.autores.split(/[,;]/).map((a) => a.trim()).filter(Boolean),
      // Uma lê no papel, a outra no e-book: o formato é escolha de cada uma.
      tipo: f.tipo === 'hq' || f.tipo === 'manga' ? f.tipo : 'livro',
      capa_caminho: f.capa || f.capa_caminho ? `clube/${clube}/${usuaria}/${crypto.randomUUID()}.jpg` : null,
      total_paginas: paginas || null, genero: cortar(f.genero, 200), editora: cortar(f.editora, 200), idioma: cortar(f.idioma, 100), isbn: cortar(f.isbn, 40), sinopse: cortar(f.sinopse, 20_000),
      origem: f.origem, origem_id: f.origem_id, criado_em: agora.toISOString(),
    },
  }
}

/** O livro do clube como ficha do diário pessoal, já começado hoje. */
export function fichaDoClube(l: LivroDoClube, capa: string | null, dia: string): Ficha {
  const v = acharVolume(l.titulo)
  return {
    ...fichaVazia(dia), titulo: l.titulo, autores: l.autores.join(', '), tipo: l.tipo, paginas: l.total_paginas?.toString() ?? '', genero: l.genero ?? '', editora: l.editora ?? '', idioma: l.idioma ?? '',
    isbn: l.isbn ?? '', sinopse: l.sinopse ?? '', saga: v?.saga ?? '', volume: v?.volume ?? '', capa, origem: l.origem, origem_id: l.origem_id, status: 'lendo',
  }
}

const baixar = async (caminho: string) => (await fetch(await obterCapa(caminho))).blob()
/** A capa vai junto como cópia; se não der, o livro segue com a capa rosa. */
export const capaDaFicha = async (f: Ficha): Promise<Blob | null> => (f.capa ? dataUrlParaBlob(f.capa) : f.capa_caminho ? baixar(f.capa_caminho).catch(() => null) : null)
export const copiarCapaDoClube = (caminho: string | null) => (caminho ? baixar(caminho).then(prepararCapa).catch(() => null) : Promise.resolve(null))
