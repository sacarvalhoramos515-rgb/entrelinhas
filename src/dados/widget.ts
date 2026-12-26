import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { miniatura } from '../lib/capas'
import { useUsuaria } from '../lib/sessao'
import { acessoPublico, DEMO, supabase } from '../lib/supabase'
import modelo from '../widget/iphone.txt?raw'
import type { Item } from './biblioteca'
import { useBiblioteca } from './consultas'

type Widget = { codigo: string; capas: Record<string, string> }
const chave = (u: string) => ['widget', u]

/** O texto que vai no Scriptable, já com o endereço e o código dela. */
export const textoDoWidget = (codigo: string, app = location.origin, { url, chave } = acessoPublico) =>
  modelo.replace('__APP__', app).replace('__SERVIDOR__', url).replace('__CHAVE__', chave).replace('__CODIGO__', codigo)

const novoCodigo = () => [...crypto.getRandomValues(new Uint8Array(20))].map((b) => b.toString(16).padStart(2, '0')).join('')

const ultimo = (i: Item) => i.registros.at(-1)?.criado_em ?? i.atual.criado_em
/** Capas que o widget pode mostrar: as três leituras em andamento mais recentes, como em leitura_do_widget(). */
export const capasDoWidget = (itens: Item[]) =>
  itens.filter((i) => i.atual.status === 'lendo').sort((a, b) => (ultimo(a) < ultimo(b) ? 1 : -1)).slice(0, 3).flatMap((i) => i.livro.capa_caminho ?? [])

export function useWidget() {
  const { id } = useUsuaria()
  return useQuery({
    queryKey: chave(id),
    enabled: !DEMO,
    queryFn: async () => {
      const { data, error } = await supabase.from('widgets').select('codigo, capas').eq('user_id', id).maybeSingle()
      if (error) throw error
      return data as Widget | null
    },
  })
}

export function useLigarWidget() {
  const { id } = useUsuaria()
  const cliente = useQueryClient()
  // Precisa de resposta na hora: sem internet falha e avisa, em vez de esperar na fila.
  return useMutation({
    networkMode: 'always', retry: false,
    mutationFn: async (ligar: boolean): Promise<Widget | null> => {
      const novo = ligar ? { codigo: novoCodigo(), capas: {} } : null
      const { error } = novo ? await supabase.from('widgets').insert({ user_id: id, ...novo }) : await supabase.from('widgets').delete().eq('user_id', id)
      if (error) throw error
      return novo
    },
    onSuccess: (w) => cliente.setQueryData(chave(id), w),
    onError: () => void cliente.invalidateQueries({ queryKey: chave(id) }),
  })
}

/** Mantém no servidor as miniaturas que o widget mostra. As capas originais seguem privadas. */
export function useSincronizarWidget() {
  const { id } = useUsuaria()
  const cliente = useQueryClient()
  const { data: widget } = useWidget()
  const { itens, data } = useBiblioteca()
  const quer = data ? JSON.stringify(capasDoWidget(itens)) : null
  const tem = widget ? JSON.stringify(Object.keys(widget.capas).sort()) : null
  useEffect(() => {
    if (!widget || !quer) return
    const caminhos: string[] = JSON.parse(quer)
    if (JSON.stringify([...new Set(caminhos)].sort()) === tem) return
    let vivo = true
    void (async () => {
      const capas: Widget['capas'] = {}
      for (const c of caminhos) {
        const m = widget.capas[c] ?? await miniatura(c).catch(() => null)
        if (m) capas[c] = m
      }
      if (!vivo || JSON.stringify(Object.keys(capas).sort()) === tem) return
      const { error } = await supabase.from('widgets').update({ capas }).eq('user_id', id)
      if (!error) cliente.setQueryData(chave(id), { ...widget, capas })
    })().catch(() => {}) // sem internet, tenta de novo na próxima abertura
    return () => { vivo = false }
  }, [quer, tem, widget, id, cliente])
}
