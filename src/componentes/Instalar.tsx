import { ehApple, instalar, jaInstalado, useConvite } from '../lib/instalar'
import { DEMO } from '../lib/supabase'
import { Botao } from './Basicos'

export function Instalar() {
  const convite = useConvite()
  if (DEMO || jaInstalado()) return null
  return (
    <section className="rounded-3xl bg-cartao p-6 sm:p-7">
      <h2 className="mb-3 text-2xl">Na tela do celular</h2>
      <p className="mb-4">Instalado, ele abre como um app e funciona mesmo sem internet.</p>
      {convite ? <Botao onClick={() => void instalar()}>Instalar o app</Botao> : ehApple() ? (
        <ol className="grid list-decimal gap-1.5 pl-5"><li>No Safari, toque em <strong>Compartilhar</strong>, o quadrado com a seta para cima.</li><li>Escolha <strong>Adicionar à Tela de Início</strong>.</li><li>Entre com o mesmo e-mail e senha.</li></ol>
      ) : (
        <ol className="grid list-decimal gap-1.5 pl-5"><li>No Chrome, abra o menu <strong>⋮</strong>.</li><li>Escolha <strong>Instalar app</strong> ou <strong>Adicionar à tela inicial</strong>.</li></ol>
      )}
    </section>
  )
}
