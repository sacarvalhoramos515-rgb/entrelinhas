import { useState } from 'react'
import { useMeta, useSalvarMeta } from '../dados/consultas'
import { gravar } from '../dados/gravar'
import { paraISO } from '../lib/datas'
import { anoDaMeta } from '../lib/jornada'
import { explicarErro } from '../lib/erros'
import { formatarNumero, lerInteiro } from '../lib/numeros'
import { useRascunho } from '../lib/rascunho'
import { useAviso } from './Avisos'
import { Alerta, Botao, Campo } from './Basicos'

const texto = (n: number | null | undefined) => (n ? formatarNumero(n) : '')

export function FormMeta({ aoSalvar }: { aoSalvar?(): void }) {
  const ano = anoDaMeta(paraISO(new Date()))
  const avisar = useAviso()
  const { data: meta } = useMeta(ano)
  const { salvar, isPending } = useSalvarMeta()
  const { valor, mudar, limpar, alterado } = useRascunho(`meta:${ano}`, { livros: texto(meta?.livros), paginas: texto(meta?.paginas) })
  const [erro, setErro] = useState<string | null>(null)
  const livros = lerInteiro(valor.livros)
  const paginas = lerInteiro(valor.paginas)
  const erroLivros = livros !== null && (livros < 1 || livros > 5000) ? 'Escolha um número entre 1 e 5.000.' : null
  const erroPaginas = paginas !== null && (paginas < 1 || paginas > 5_000_000) ? 'Escolha um número entre 1 e 5.000.000.' : null

  async function enviar() {
    setErro(null)
    if (erroLivros || erroPaginas) return
    try {
      const r = await gravar(salvar({ ano, livros, paginas }))
      avisar(r === 'salvo' ? 'Meta salva.' : 'Meta guardada neste aparelho. Envio quando a internet voltar.')
    } catch (e) {
      return setErro(explicarErro(e))
    }
    limpar()
    aoSalvar?.()
  }

  return (
    <form noValidate className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void enviar() }}>
      <div className="grid gap-4 min-[420px]:grid-cols-2">
        <Campo rotulo="Livros" inputMode="numeric" autoComplete="off" placeholder="Ex.: 24" value={valor.livros} erro={erroLivros} aoMudar={(v) => mudar({ ...valor, livros: v })} />
        <Campo rotulo="Páginas" inputMode="numeric" autoComplete="off" placeholder="Ex.: 8.000" value={valor.paginas} erro={erroPaginas} aoMudar={(v) => mudar({ ...valor, paginas: v })} />
      </div>
      <p className="text-sm text-suave">Pode preencher só um dos dois e mudar quando quiser.</p>
      {erro && <Alerta>{erro} O que você digitou continua aqui.</Alerta>}
      <Botao type="submit" ocupado={isPending} disabled={!alterado}>{isPending ? 'Salvando…' : 'Salvar meta'}</Botao>
    </form>
  )
}
