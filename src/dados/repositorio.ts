import { dataUrlParaBlob } from '../lib/capas'
import { DEMO, supabase } from '../lib/supabase'
import type { Tema } from '../lib/tema'
import { aplicar, type Biblioteca, type Operacao } from './biblioteca'
import { bibliotecaDemo } from './demonstracao'

export type Perfil = { nome: string; tema: Tema }
export type Meta = { ano: number; livros: number | null; paginas: number | null }

export interface Repositorio {
  perfil(usuaria: string): Promise<Perfil | null>
  salvarPerfil(usuaria: string, mudancas: Partial<Perfil>): Promise<void>
  meta(usuaria: string, ano: number): Promise<Meta | null>
  salvarMeta(usuaria: string, meta: Meta): Promise<void>
  biblioteca(usuaria: string): Promise<Biblioteca>
  executar(op: Operacao): Promise<void>
}

const COLUNAS = {
  livros: 'id, titulo, autores, tipo, capa_caminho, total_paginas, duracao_min, genero, editora, idioma, isbn, sinopse, saga_id, volume, origem, origem_id, criado_em',
  leituras: 'id, livro_id, numero, status, medida, posicao_inicial, data_inicio, data_fim, nota, resenha, recomenda, criado_em',
  progressos: 'id, leitura_id, data, posicao, criado_em',
  sagas: 'id, nome, total_volumes, criado_em',
  comentarios: 'id, livro_id, leitura_id, pagina, porcentagem, tipo, texto, reacao, favorito, criado_em',
}
const PAGINA = 1000 // o Supabase devolve no máximo mil linhas por vez

async function lerTudo<T>(tabela: keyof typeof COLUNAS, usuaria: string): Promise<T[]> {
  const linhas: T[] = []
  for (;;) {
    const { data, error } = await supabase.from(tabela).select(COLUNAS[tabela]).eq('user_id', usuaria).order('id').range(linhas.length, linhas.length + PAGINA - 1)
    if (error) throw error
    linhas.push(...(data as T[]))
    if (data.length < PAGINA) return linhas
  }
}
async function gravarLinhas(tabela: keyof typeof COLUNAS, linhas: object[] | undefined) {
  // Em partes, para um backup grande caber.
  for (let i = 0; i < (linhas?.length ?? 0); i += 500) {
    const { error } = await supabase.from(tabela).upsert(linhas!.slice(i, i + 500))
    if (error) throw error
  }
}

const noSupabase: Repositorio = {
  async perfil(id) {
    const { data, error } = await supabase.from('perfis').select('nome, tema').eq('id', id).maybeSingle()
    if (error) throw error
    return data as Perfil | null
  },
  async salvarPerfil(id, mudancas) {
    const { error } = await supabase.from('perfis').upsert({ id, ...mudancas })
    if (error) throw error
  },
  async meta(user_id, ano) {
    const { data, error } = await supabase.from('metas').select('ano, livros, paginas').eq('user_id', user_id).eq('ano', ano).maybeSingle()
    if (error) throw error
    return data as Meta | null
  },
  async salvarMeta(user_id, meta) {
    const { error } = await supabase.from('metas').upsert({ user_id, ...meta })
    if (error) throw error
  },
  async biblioteca(usuaria) {
    const [livros, leituras, progressos, sagas, comentarios] = await Promise.all([
      lerTudo<Biblioteca['livros'][number]>('livros', usuaria),
      lerTudo<Biblioteca['leituras'][number]>('leituras', usuaria),
      lerTudo<Biblioteca['progressos'][number]>('progressos', usuaria),
      lerTudo<Biblioteca['sagas'][number]>('sagas', usuaria),
      lerTudo<Biblioteca['comentarios'][number]>('comentarios', usuaria),
    ])
    return { livros, leituras, progressos, sagas, comentarios }
  },
  // Cada passo pode ser repetido sem duplicar. A ordem respeita as ligações entre as tabelas.
  async executar(op) {
    if (op.capa) {
      const { error } = await supabase.storage.from('capas').upload(op.capa.caminho, dataUrlParaBlob(op.capa.dados), { contentType: 'image/jpeg', cacheControl: '31536000', upsert: true })
      if (error) throw error
    }
    await gravarLinhas('sagas', op.sagas)
    await gravarLinhas('livros', op.livros)
    await gravarLinhas('leituras', op.leituras)
    await gravarLinhas('progressos', op.progressos)
    await gravarLinhas('comentarios', op.comentarios)
    for (const [tabela, ids] of [['progressos', op.apagarProgressos], ['comentarios', op.apagarComentarios]] as const) {
      if (!ids?.length) continue
      const { error } = await supabase.from(tabela).delete().in('id', ids)
      if (error) throw error
    }
    if (op.apagarLivro) {
      const { error } = await supabase.from('livros').delete().eq('id', op.apagarLivro)
      if (error) throw error
    }
    // Sobra de arquivo não atrapalha ninguém: não vale desfazer a gravação por isso.
    if (op.capasAntigas?.length) await supabase.storage.from('capas').remove(op.capasAntigas).catch(() => {})
  },
}

let perfilDemo: Perfil = { nome: '', tema: 'auto' }
let metaDemo: Meta | null = null
let acervoDemo: Biblioteca = bibliotecaDemo()
const naDemonstracao: Repositorio = {
  perfil: async () => perfilDemo,
  salvarPerfil: async (_, m) => void (perfilDemo = { ...perfilDemo, ...m }),
  meta: async () => metaDemo,
  salvarMeta: async (_, m) => void (metaDemo = m),
  biblioteca: async () => acervoDemo,
  executar: async (op) => void (acervoDemo = aplicar(acervoDemo, op)),
}

export const repositorio = DEMO ? naDemonstracao : noSupabase
