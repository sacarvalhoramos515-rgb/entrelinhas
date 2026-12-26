import { DEMO, supabase } from '../lib/supabase'
import type { Tema } from '../lib/tema'

export type Perfil = { nome: string; tema: Tema }
export type Meta = { ano: number; livros: number | null; paginas: number | null }

export interface Repositorio {
  perfil(usuaria: string): Promise<Perfil | null>
  salvarPerfil(usuaria: string, mudancas: Partial<Perfil>): Promise<void>
  meta(usuaria: string, ano: number): Promise<Meta | null>
  salvarMeta(usuaria: string, meta: Meta): Promise<void>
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
}

let perfilDemo: Perfil = { nome: '', tema: 'auto' }
let metaDemo: Meta | null = null
const naDemonstracao: Repositorio = {
  perfil: async () => perfilDemo,
  salvarPerfil: async (_, m) => void (perfilDemo = { ...perfilDemo, ...m }),
  meta: async () => metaDemo,
  salvarMeta: async (_, m) => void (metaDemo = m),
}

export const repositorio = DEMO ? naDemonstracao : noSupabase
