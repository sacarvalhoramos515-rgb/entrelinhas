/** Reconhece a chave que dá acesso total ao banco e nunca pode ir para o navegador. */
export function ehChaveSecreta(chave: string): boolean {
  if (chave.startsWith('sb_secret_')) return true
  const corpo = chave.split('.')[1]
  if (!corpo) return false
  try {
    return JSON.parse(atob(corpo.replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role'
  } catch {
    return false
  }
}
