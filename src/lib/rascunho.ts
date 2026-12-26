import { useState } from 'react'
import { apagarLocais, gravarLocal, lerLocal } from './armazenamento'

/**
 * Campo de formulário que sobrevive a fechar o painel, recarregar ou ficar sem internet.
 * Enquanto não houver rascunho, acompanha o valor salvo no servidor.
 */
export function useRascunho<T>(chave: string, salvo: T) {
  const [rascunho, setRascunho] = useState<T | null>(() => lerLocal<T>(`rascunho:${chave}`))
  return {
    valor: rascunho ?? salvo,
    alterado: rascunho !== null && JSON.stringify(rascunho) !== JSON.stringify(salvo),
    mudar(novo: T) {
      setRascunho(novo)
      gravarLocal(`rascunho:${chave}`, novo)
    },
    limpar() {
      setRascunho(null)
      gravarLocal(`rascunho:${chave}`, null)
    },
  }
}

export const apagarRascunhos = () => apagarLocais('rascunho:')
