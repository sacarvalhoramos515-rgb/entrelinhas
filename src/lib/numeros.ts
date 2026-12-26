export const formatarNumero = (n: number) => n.toLocaleString('pt-BR')

/** Lê o que foi digitado ('8.000', ' 24 ') como inteiro positivo; vazio vira null. */
export const lerInteiro = (texto: string): number | null => {
  const digitos = texto.replace(/\D/g, '')
  return digitos ? Number(digitos) : null
}
