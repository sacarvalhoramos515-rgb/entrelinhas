import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister'
import type { PersistQueryClientOptions } from '@tanstack/react-query-persist-client'
import { QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ehFalhaDeRede, ehSessaoPendente } from '../lib/erros'
import { useUsuaria } from '../lib/sessao'
import { avisarRecusa } from './gravar'
import { repositorio, type Meta, type Perfil } from './repositorio'

const chavePerfil = (u: string) => ['perfil', u]
const chaveMeta = (u: string, ano: number) => ['meta', u, ano]

const DIA = 86_400_000
// gcTime precisa ser Infinity: 30 dias em ms passa do limite do setTimeout e o cache sumiria na hora.
// Quem limita a idade do que fica guardado é o maxAge, mais abaixo.
export const cliente = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, gcTime: Infinity, retry: (n, erro) => n < 2 && ehFalhaDeRede(erro) },
    // Falha de rede nunca descarta o que foi escrito: tenta de novo até conseguir.
    mutations: { gcTime: Infinity, retry: (n, erro) => ehFalhaDeRede(erro) || (n < 5 && ehSessaoPendente(erro)) },
  },
})

/**
 * O que foi salvo sem internet fica na fila e segue quando a conexão volta, mesmo depois de
 * fechar o app. Por isso as gravações são definidas aqui, e não dentro das telas.
 */
type SalvarPerfil = { usuaria: string; mudancas: Partial<Perfil> }
type SalvarMeta = { usuaria: string; meta: Meta }

cliente.setMutationDefaults(['salvar-perfil'], {
  scope: { id: 'gravacoes' },
  mutationFn: ({ usuaria, mudancas }: SalvarPerfil) => repositorio.salvarPerfil(usuaria, mudancas),
  onMutate: ({ usuaria, mudancas }: SalvarPerfil) =>
    void cliente.setQueryData<Perfil | null>(chavePerfil(usuaria), (p) => ({ nome: '', tema: 'auto', ...p, ...mudancas })),
  onSettled: (_d, _e, { usuaria }: SalvarPerfil) => cliente.invalidateQueries({ queryKey: chavePerfil(usuaria) }),
})
cliente.setMutationDefaults(['salvar-meta'], {
  scope: { id: 'gravacoes' },
  mutationFn: ({ usuaria, meta }: SalvarMeta) => repositorio.salvarMeta(usuaria, meta),
  onMutate: ({ usuaria, meta }: SalvarMeta) => void cliente.setQueryData(chaveMeta(usuaria, meta.ano), meta),
  onSettled: (_d, _e, { usuaria, meta }: SalvarMeta) => cliente.invalidateQueries({ queryKey: chaveMeta(usuaria, meta.ano) }),
})

/** Ao reabrir o app, retoma tudo o que não terminou de ser enviado. */
export const retomarEnvios = () =>
  cliente.getMutationCache().getAll().filter((m) => m.state.status === 'pending').forEach((m) => void m.continue().catch(avisarRecusa))

const armazenador = createSyncStoragePersister({
  key: 'entrelinhas:cache',
  storage: (() => {
    try {
      return window.localStorage
    } catch {
      return undefined
    }
  })(),
})
export const opcoesPersistencia: Omit<PersistQueryClientOptions, 'queryClient'> = {
  persister: armazenador,
  maxAge: 30 * DIA,
  buster: '1',
  dehydrateOptions: {
    // Uma atualização que falhou não apaga o que já estava guardado.
    shouldDehydrateQuery: (q) => q.state.data !== undefined,
    // Inclui envios em andamento, não só os pausados.
    shouldDehydrateMutation: (m) => m.state.status === 'pending',
  },
}

export function usePerfil() {
  const { id } = useUsuaria()
  return useQuery({ queryKey: chavePerfil(id), queryFn: () => repositorio.perfil(id) })
}
export function useSalvarPerfil() {
  const { id } = useUsuaria()
  const m = useMutation<void, Error, SalvarPerfil>({ mutationKey: ['salvar-perfil'] })
  return { ...m, salvar: (mudancas: Partial<Perfil>) => m.mutateAsync({ usuaria: id, mudancas }) }
}
export function useMeta(ano: number) {
  const { id } = useUsuaria()
  return useQuery({ queryKey: chaveMeta(id, ano), queryFn: () => repositorio.meta(id, ano) })
}
export function useSalvarMeta() {
  const { id } = useUsuaria()
  const m = useMutation<void, Error, SalvarMeta>({ mutationKey: ['salvar-meta'] })
  return { ...m, salvar: (meta: Meta) => m.mutateAsync({ usuaria: id, meta }) }
}
export function useTemPendencias() {
  const c = useQueryClient()
  return () => c.getMutationCache().getAll().some((m) => m.state.status === 'pending')
}
