/** Traduz erros técnicos para uma frase que ajuda a resolver. */
export function explicarErro(erro: unknown): string {
  const e = (erro ?? {}) as { message?: string; code?: string; status?: number; name?: string }
  const texto = `${e.code ?? ''} ${e.message ?? ''}`.toLowerCase()
  if (ehFalhaDeRede(erro)) return 'Não consegui falar com o servidor. Confira a internet e tente de novo.'
  if (texto.includes('invalid_credentials') || texto.includes('invalid login')) return 'E-mail ou senha não conferem.'
  if (texto.includes('email_not_confirmed') || texto.includes('not confirmed')) return 'Este e-mail ainda não foi confirmado no Supabase.'
  if (texto.includes('rate') || e.status === 429) return 'Foram muitas tentativas seguidas. Espere alguns minutos.'
  if (texto.includes('same_password')) return 'Escolha uma senha diferente da atual.'
  if (texto.includes('weak_password')) return 'Senha fraca. Use pelo menos 8 caracteres, com letras e números.'
  if (texto.includes('reauthentication')) return 'Por segurança, saia, entre de novo e troque a senha em seguida.'
  if (texto.includes('pgrst205') || texto.includes('42p01')) return 'As tabelas ainda não existem no Supabase. Falta rodar o arquivo do banco.'
  if (ehSessaoPendente(erro) || texto.includes('jwt') || e.status === 401) return 'Sua sessão venceu. Saia e entre de novo.'
  return 'Algo não saiu como esperado. Tente de novo daqui a pouco.'
}

/** Logo ao voltar a internet, o pedido pode sair antes de a sessão ser renovada. */
export const ehSessaoPendente = (erro: unknown) => ['42501', 'PGRST301', 'PGRST303'].includes((erro as { code?: string } | null)?.code ?? '')

export function ehFalhaDeRede(erro: unknown): boolean {
  const e = (erro ?? {}) as { message?: string; name?: string }
  return e.name === 'AuthRetryableFetchError' || /failed to fetch|networkerror|load failed|fetch failed/i.test(e.message ?? '')
}
