import { useRef, useState } from 'react'
import { useAlterar, useBiblioteca, useMeta, useSalvarMeta } from '../dados/consultas'
import { csvComentarios, csvLeituras, lerCopia, montarCopia, prepararImportacao, type Copia } from '../dados/copia'
import { gravar } from '../dados/gravar'
import { baixar } from '../lib/arquivo'
import { obterCapa } from '../lib/capas'
import { formatarData, paraISO } from '../lib/datas'
import { explicarErro } from '../lib/erros'
import { anoDaMeta } from '../lib/jornada'
import { formatarNumero } from '../lib/numeros'
import { useUsuaria } from '../lib/sessao'
import { useAviso } from './Avisos'
import { Alerta, Botao } from './Basicos'
import { IconeBaixar, IconeEnviar } from './Icones'
import { Painel } from './Painel'

const comoDataUrl = async (url: string) => {
  const blob = await (await fetch(url)).blob()
  return new Promise<string>((ok, erro) => { const l = new FileReader(); l.onload = () => ok(l.result as string); l.onerror = () => erro(l.error); l.readAsDataURL(blob) })
}
const plural = (n: number, um: string, varios: string) => `${formatarNumero(n)} ${n === 1 ? um : varios}`

export function Backup() {
  const { id: usuaria } = useUsuaria()
  const { acervo, data } = useBiblioteca()
  const hoje = paraISO(new Date())
  const { data: meta } = useMeta(anoDaMeta(hoje))
  const { salvar: salvarMeta } = useSalvarMeta()
  const { alterar } = useAlterar()
  const avisar = useAviso()
  const arquivo = useRef<HTMLInputElement>(null)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [copia, setCopia] = useState<Copia | null>(null)

  async function exportar() {
    setOcupado(true)
    setErro(null)
    const capas: Record<string, string> = {}
    let faltou = 0
    for (const l of acervo.livros) {
      if (!l.capa_caminho) continue
      try { capas[l.capa_caminho] = await comoDataUrl(await obterCapa(l.capa_caminho)) } catch { faltou++ }
    }
    baixar(new Blob([JSON.stringify(montarCopia(acervo, usuaria, meta ? [meta] : [], capas))], { type: 'application/json' }), `entrelinhas-backup-${hoje}.json`)
    setOcupado(false)
    avisar(faltou ? `Backup baixado, mas ${plural(faltou, 'capa não veio', 'capas não vieram')}. Com internet, baixe de novo.` : 'Backup baixado, com as capas.')
  }
  const planilha = (texto: string, nome: string) => baixar(new Blob([texto], { type: 'text/csv;charset=utf-8' }), `entrelinhas-${nome}-${hoje}.csv`)

  async function escolher(a: File | undefined) {
    if (!a) return
    setErro(null)
    if (a.size > 200 * 1024 * 1024) return setErro('Esse arquivo é grande demais para ser um backup do app.')
    const r = lerCopia(await a.text())
    if ('erro' in r) setErro(r.erro)
    else setCopia(r.copia)
  }
  async function importar() {
    setOcupado(true)
    try {
      const envios = (await prepararImportacao(copia!, usuaria, acervo)).map((op) => alterar(op))
      // Metas do arquivo só entram se ainda não houver uma.
      for (const m of copia!.metas) if (m.ano === anoDaMeta(hoje) && !meta) envios.push(salvarMeta(m))
      const r = await gravar(Promise.all(envios).then(() => {}))
      setCopia(null)
      avisar(r === 'salvo' ? 'Tudo de volta na estante.' : 'Backup aberto neste aparelho. O envio continua por aqui e segue quando houver internet.')
    } catch (e) {
      setCopia(null)
      setErro(explicarErro(e))
    } finally {
      setOcupado(false)
    }
  }

  const ids = new Set(acervo.livros.map((l) => l.id))
  return (
    <div className="grid gap-5">
      <div>
        <p className="mb-3">Um arquivo com tudo: livros, capas, progresso, comentários e meta. Guarde uma cópia de vez em quando.</p>
        <Botao onClick={exportar} ocupado={ocupado} disabled={!data}><IconeBaixar className="size-5" /> {ocupado ? 'Preparando…' : 'Baixar backup'}</Botao>
      </div>
      <div className="border-t border-linha pt-5">
        <p className="mb-3">Para abrir no Excel ou no Google Planilhas:</p>
        <div className="flex flex-wrap gap-3">
          <Botao tipo="contorno" className="px-5" disabled={!data} onClick={() => planilha(csvLeituras(acervo), 'livros')}>Planilha de livros</Botao>
          <Botao tipo="contorno" className="px-5" disabled={!data} onClick={() => planilha(csvComentarios(acervo), 'comentarios')}>Planilha de comentários</Botao>
        </div>
      </div>
      <div className="border-t border-linha pt-5">
        <p className="mb-3">Trazer de volta um backup (.json):</p>
        <Botao tipo="contorno" className="px-5" disabled={!data || ocupado} onClick={() => arquivo.current?.click()}><IconeEnviar className="size-5" /> Escolher arquivo</Botao>
        <input ref={arquivo} type="file" accept=".json,application/json" aria-label="Arquivo de backup" className="hidden" onChange={(e) => { void escolher(e.target.files?.[0]); e.target.value = '' }} />
      </div>
      {erro && <Alerta>{erro}</Alerta>}
      <Painel aberto={!!copia} aoFechar={() => setCopia(null)} titulo="Trazer este backup?">
        {copia && (
          <div className="grid gap-4">
            <p>
              Ele tem {plural(copia.livros.length, 'livro', 'livros')}, {plural(copia.progressos.length, 'registro de leitura', 'registros de leitura')} e {plural(copia.comentarios.length, 'comentário', 'comentários')}
              {Number.isNaN(Date.parse(copia.criado_em)) ? '' : `, salvos em ${formatarData(paraISO(new Date(copia.criado_em)))}`}.
            </p>
            <p>
              {copia.usuaria === usuaria && copia.livros.some((l) => ids.has(l.id))
                ? 'O que já existe na estante volta a ficar como estava no backup, e o que falta é acrescentado. Livros mais novos que o backup continuam aqui.'
                : 'Tudo será acrescentado à sua estante. Nada do que já está aqui é apagado.'}
            </p>
            <div className="mt-2 grid gap-2"><Botao ocupado={ocupado} onClick={importar}>{ocupado ? 'Trazendo…' : 'Trazer para a estante'}</Botao><Botao tipo="contorno" onClick={() => setCopia(null)}>Cancelar</Botao></div>
          </div>
        )}
      </Painel>
    </div>
  )
}
