/** localStorage que nunca derruba o app (modo privado, armazenamento cheio ou bloqueado). */
const PREFIXO = 'entrelinhas:'

export function lerLocal<T>(chave: string): T | null {
  try {
    const bruto = localStorage.getItem(PREFIXO + chave)
    return bruto === null ? null : (JSON.parse(bruto) as T)
  } catch {
    return null
  }
}

export function gravarLocal(chave: string, valor: unknown) {
  try {
    if (valor === null || valor === undefined) localStorage.removeItem(PREFIXO + chave)
    else localStorage.setItem(PREFIXO + chave, JSON.stringify(valor))
  } catch {
    /* segue sem guardar */
  }
}

export function apagarLocais(inicio: string) {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIXO + inicio)) localStorage.removeItem(k)
  } catch {
    /* nada a apagar */
  }
}
