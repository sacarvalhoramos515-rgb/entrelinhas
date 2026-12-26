import { onlineManager } from '@tanstack/react-query'

export const EVENTO_RECUSA = 'entrelinhas:recusa'
/** Uma gravação que já tinha saído da tela foi recusada: a leitora precisa saber. */
export const avisarRecusa = (erro: unknown) => void dispatchEvent(new CustomEvent(EVENTO_RECUSA, { detail: erro }))

const PACIENCIA = 8000
/**
 * Espera a gravação terminar. Sem internet, ou se demorar demais, ela segue na fila
 * (guardada no aparelho) e a tela não fica presa.
 */
export async function gravar(envio: Promise<unknown>): Promise<'salvo' | 'na fila'> {
  if (onlineManager.isOnline()) {
    const r = await Promise.race([envio.then(() => 'salvo' as const), new Promise<'na fila'>((ok) => setTimeout(ok, PACIENCIA, 'na fila'))])
    if (r === 'salvo') return r
  }
  envio.catch(avisarRecusa)
  return 'na fila'
}
