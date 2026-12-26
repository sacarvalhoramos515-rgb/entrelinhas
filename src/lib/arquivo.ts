/** Entrega um arquivo criado no aparelho. */
export function baixar(conteudo: Blob, nome: string) {
  const url = URL.createObjectURL(conteudo)
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
export const podeCompartilhar = (arquivo: File) => {
  try {
    return !!navigator.canShare?.({ files: [arquivo] })
  } catch {
    return false
  }
}
