import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import { createStore, del, get, set } from 'idb-keyval'
import { useMemo } from 'react'
import type { PersistQueryClientOptions } from '@tanstack/react-query-persist-client'
import { QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ehFalhaDeRede, ehSessaoPendente } from '../lib/erros'
import { useUsuaria } from '../lib/sessao'
import { dataUrlParaBlob, guardarCapa } from '../lib/capas'
import { aplicar, montarItens, VAZIA, type Biblioteca, type Operacao } from './biblioteca'
import { avisarRecusa } from './gravar'
import { repositorio, type Meta, type Perfil } from './repositorio'

const chavePerfil = (u: string) => ['perfil', u]
const chaveAcervo = (u: string) => ['biblioteca', u]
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
type Alterar = { usuaria: string; op: Operacao }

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


const alteracoesPendentes = (usuaria: string) =>
  cliente.getMutationCache().getAll()
    .filter((m) => m.options.mutationKey?.[0] === 'alterar' && m.state.status === 'pending')
    .map((m) => m.state.variables as Alterar)
    .filter((v) => v.usuaria === usuaria)

cliente.setMutationDefaults(['alterar'], {
  scope: { id: 'gravacoes' },
  mutationFn: ({ op }: Alterar) => repositorio.executar(op),
  onMutate: async ({ usuaria, op }: Alterar) => {
    if (op.capa) await guardarCapa(op.capa.caminho, dataUrlParaBlob(op.capa.dados))
    await cliente.cancelQueries({ queryKey: chaveAcervo(usuaria) })
    cliente.setQueryData<Biblioteca>(chaveAcervo(usuaria), (b) => aplicar(b ?? VAZIA, op))
  },
  onSettled: (_d, _e, { usuaria }: Alterar) => {
    // Só confere com o servidor quando a fila esvazia.
    if (alteracoesPendentes(usuaria).length <= 1) void cliente.invalidateQueries({ queryKey: chaveAcervo(usuaria) })
  },
})

/**
 * Ao reabrir o app, retoma o que não terminou de ser enviado e confere com o servidor, mesmo que a cópia
 * pareça recente: se o app fechou logo depois de salvar, ela pode ser a de antes.
 */
export const retomar = () => {
  cliente.getMutationCache().getAll().filter((m) => m.state.status === 'pending').forEach((m) => void m.continue().catch(avisarRecusa))
  void cliente.invalidateQueries()
}

// IndexedDB: o localStorage é pequeno demais para o acervo e as capas à espera de envio.
const gaveta = typeof indexedDB === 'undefined' ? null : createStore('entrelinhas', 'cache')
const armazenador = createAsyncStoragePersister({
  key: 'cache',
  throttleTime: 150,
  storage: gaveta && {
    getItem: (k) => get<string>(k, gaveta).then((v) => v ?? null),
    setItem: (k, v: string) => set(k, v, gaveta),
    removeItem: (k) => del(k, gaveta),
  },
})
export const opcoesPersistencia: Omit<PersistQueryClientOptions, 'queryClient'> = {
  persister: armazenador,
  maxAge: 30 * DIA,
  buster: '1',
  dehydrateOptions: {
    // Uma atualização que falhou não apaga o que já estava guardado.
    shouldDehydrateQuery: (q) => q.state.data !== undefined && q.queryKey[0] !== 'busca',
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
export function useBiblioteca() {
  const { id } = useUsuaria()
  const consulta = useQuery({
    queryKey: chaveAcervo(id),
    // O que ainda não foi enviado é reaplicado por cima do que veio do servidor.
    queryFn: async () => alteracoesPendentes(id).reduce((b, { op }) => aplicar(b, op), await repositorio.biblioteca(id)),
  })
  // Junta com VAZIA porque o que ficou guardado por uma versão antiga pode não ter todas as listas.
  const acervo = useMemo<Biblioteca>(() => ({ ...VAZIA, ...consulta.data }), [consulta.data])
  const itens = useMemo(() => montarItens(acervo), [acervo])
  return { ...consulta, acervo, itens }
}
export function useAlterar() {
  const { id } = useUsuaria()
  const m = useMutation<void, Error, Alterar>({ mutationKey: ['alterar'] })
  return { ...m, alterar: (op: Operacao) => m.mutateAsync({ usuaria: id, op }) }
}
export function useTemPendencias() {
  const c = useQueryClient()
  return () => c.getMutationCache().getAll().some((m) => m.state.status === 'pending')
}
