import { useState } from 'react'
import { textoDoWidget, useLigarWidget, useWidget } from '../dados/widget'
import { explicarErro } from '../lib/erros'
import { DEMO } from '../lib/supabase'
import { useAviso } from './Avisos'
import { Alerta, Botao } from './Basicos'

const faltaTabela = (erro: unknown) => ['PGRST205', '42P01'].includes((erro as { code?: string } | null)?.code ?? '')

export function WidgetIphone() {
  const avisar = useAviso()
  const { data: widget, error, isPending } = useWidget()
  const ligar = useLigarWidget()
  const [cancelando, setCancelando] = useState(false)
  const [mostrar, setMostrar] = useState(false)
  if (DEMO) return null
  const falha = ligar.error ?? (widget === undefined ? error : null)

  async function copiar() {
    try {
      await navigator.clipboard.writeText(textoDoWidget(widget!.codigo))
      avisar('Texto copiado. Agora cole no Scriptable.')
    } catch {
      setMostrar(true)
      avisar('Não consegui copiar sozinha. Selecione o texto e copie.')
    }
  }
  const cancelar = () => ligar.mutate(false, { onSuccess: () => { setCancelando(false); setMostrar(false); avisar('Código cancelado. O widget antigo parou de receber dados.') } })

  return (
    <section className="rounded-3xl bg-cartao p-6 sm:p-7">
      <h2 className="mb-3 text-2xl">Widget do iPhone</h2>
      <p className="mb-4">Sua leitura atual e o progresso na tela inicial, com a ajuda do app gratuito Scriptable.</p>
      {falha && <div className="mb-4"><Alerta>{faltaTabela(falha) ? 'Falta um passo no Supabase: rodar o arquivo 0002_widget.sql. Está na seção 10 do guia.' : explicarErro(falha)}</Alerta></div>}
      {!widget ? (
        <Botao onClick={() => ligar.mutate(true)} ocupado={ligar.isPending} disabled={isPending}>{ligar.isPending ? 'Criando…' : 'Criar meu código'}</Botao>
      ) : (
        <div className="grid gap-4">
          <Botao onClick={copiar} className="justify-self-start">Copiar texto do widget</Botao>
          {mostrar && <textarea readOnly aria-label="Texto do widget" rows={6} value={textoDoWidget(widget.codigo)} onFocus={(e) => e.target.select()} className="w-full rounded-2xl border-[1.5px] border-campo bg-fundo p-4 font-mono text-base" />}
          <ol className="grid list-decimal gap-1.5 pl-5">
            <li>No iPhone, instale o <a href="https://apps.apple.com/app/scriptable/id1405459188" target="_blank" rel="noreferrer" className="font-semibold text-acao-forte underline underline-offset-4">Scriptable</a>.</li>
            <li>Nele, toque em <strong>+</strong>, cole o texto e toque em <strong>Done</strong>.</li>
            <li>Segure o dedo na tela inicial do iPhone, toque em <strong>Editar</strong>, <strong>Adicionar Widget</strong> e escolha o Scriptable.</li>
            <li>Segure o dedo no widget, toque em <strong>Editar Widget</strong> e, em <strong>Script</strong>, escolha o que você colou.</li>
          </ol>
          <p className="text-suave">Quem tiver esse texto vê o que você está lendo e em que página está. Nada além disso.</p>
          {cancelando ? (
            <div className="grid gap-3">
              <p>O widget para de funcionar até você colar um código novo.</p>
              <div className="flex flex-wrap gap-3"><Botao tipo="contorno" onClick={cancelar} ocupado={ligar.isPending}>Cancelar código</Botao><Botao tipo="contorno" onClick={() => setCancelando(false)}>Manter</Botao></div>
            </div>
          ) : <button type="button" onClick={() => setCancelando(true)} className="min-h-11 justify-self-start font-semibold text-acao-forte underline underline-offset-4">Cancelar este código</button>}
        </div>
      )}
    </section>
  )
}
