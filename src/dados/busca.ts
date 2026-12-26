import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { Achado } from '../../api/_livros.js'
import { prepararCapa } from '../lib/capas'
import { DEMO, supabase } from '../lib/supabase'
export type { Achado }

async function chamar(caminho: string, signal?: AbortSignal): Promise<Response> {
  const { data } = await supabase.auth.getSession()
  const r = await fetch(caminho, { signal, headers: { authorization: `Bearer ${data.session?.access_token ?? ''}` } })
  if (!r.ok) throw Object.assign(new Error(`busca respondeu ${r.status}`), { status: r.status })
  return r
}

const DEMONSTRACAO: Achado[] = [
  { origem: 'google', origem_id: 'demo1', titulo: 'Memórias póstumas de Brás Cubas', autores: ['Machado de Assis'], capa: null, capa_ref: null, total_paginas: 256, genero: 'Romance', editora: null, idioma: 'Português', isbn: null, sinopse: 'Um defunto autor conta a própria vida, sem pressa e sem dó.', ano: '1881', tipo: 'livro' },
  { origem: 'google', origem_id: 'demo2', titulo: 'O cortiço', autores: ['Aluísio Azevedo'], capa: null, capa_ref: null, total_paginas: 304, genero: 'Romance', editora: null, idioma: 'Português', isbn: null, sinopse: null, ano: '1890', tipo: 'livro' },
]

export function useBuscaLivros(termo: string) {
  const q = termo.trim()
  return useQuery({
    queryKey: ['busca', q.toLowerCase()],
    enabled: q.length >= 3,
    staleTime: 10 * 60_000,
    gcTime: 10 * 60_000,
    retry: 1,
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }): Promise<Achado[]> => (DEMO ? DEMONSTRACAO : (await (await chamar(`/api/buscar?q=${encodeURIComponent(q)}`, signal)).json()).livros),
  })
}

/** Completa o livro escolhido com sinopse e capa grande. O que falhar fica em branco, sem travar o cadastro. */
export async function completar(a: Achado): Promise<{ achado: Achado; capa: string | null }> {
  if (DEMO) return { achado: a, capa: null }
  const prazo = AbortSignal.timeout(15_000)
  const [detalhes, capa] = await Promise.all([
    chamar(`/api/livro?origem=${a.origem}&id=${encodeURIComponent(a.origem_id)}`, prazo).then((r) => r.json() as Promise<Partial<Achado>>).catch(() => ({}) as Partial<Achado>),
    a.capa_ref ? chamar(`/api/capa?ref=${encodeURIComponent(a.capa_ref)}`, prazo).then((r) => r.blob()).then(prepararCapa).catch(() => null) : null,
  ])
  return {
    achado: { ...a, sinopse: detalhes.sinopse ?? a.sinopse, total_paginas: detalhes.total_paginas ?? a.total_paginas, editora: a.editora ?? detalhes.editora ?? null, genero: detalhes.genero ?? a.genero },
    capa,
  }
}
