import { useEffect, useRef, useState } from 'react'
import { capaDaFicha, explicarErroDoClube, mesmoLivro, montarIndicacao, quemIndicou, useAcoesDoClube, type Clube } from '../dados/clube'
import { useBiblioteca } from '../dados/consultas'
import { doLivro, type Ficha } from '../dados/ficha'
import { explicarErro } from '../lib/erros'
import { useRascunho } from '../lib/rascunho'
import { useUsuaria } from '../lib/sessao'
import { Busca } from './AdicionarLivro'
import { useAviso } from './Avisos'
import { Alerta, Botao, Campo } from './Basicos'
import { Capa } from './Capa'
import { Painel } from './Painel'

type Rascunho = { busca: string; ficha: Ficha | null; id: string }
const NADA: Rascunho = { busca: '', ficha: null, id: '' }

/** Buscar um livro, ou pegar um do "Quero ler", e colocar no sorteio do clube. */
export function IndicarLivro({ clube, aberto, aoFechar }: { clube: Clube; aberto: boolean; aoFechar(): void }) {
  const { id: eu } = useUsuaria()
  const avisar = useAviso()
  const { itens } = useBiblioteca()
  const { indicar } = useAcoesDoClube()
  const { valor, mudar, limpar } = useRascunho<Rascunho>('indicar', NADA)
  const [erros, setErros] = useState<{ titulo?: string; paginas?: string }>({})
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const { ficha: f } = valor
  const topo = useRef<HTMLDivElement>(null)
  const naFicha = !!f
  useEffect(() => void topo.current?.closest('dialog')?.scrollTo(0, 0), [naFicha])
  const abrir = (ficha: Ficha | null) => { setErros({}); setErro(null); mudar({ ...valor, ficha, id: ficha ? crypto.randomUUID() : '' }) }
  const por = (m: Partial<Ficha>) => mudar({ ...valor, ficha: { ...f!, ...m } })

  async function enviar() {
    if (!f || enviando) return
    setErro(null)
    const r = montarIndicacao(f, clube.id, eu, valor.id)
    if ('erros' in r) return setErros(r.erros)
    setErros({})
    setEnviando(true)
    try {
      const capa = await capaDaFicha(f)
      await indicar(capa ? r.livro : { ...r.livro, capa_caminho: null }, capa)
      aoFechar()
      setTimeout(limpar, 400) // depois que o painel desce, para ele não piscar de volta para a busca
      avisar(`“${r.livro.titulo}” entrou no sorteio.`)
    } catch (e) {
      setErro(explicarErroDoClube(e) ?? explicarErro(e))
    } finally {
      setEnviando(false)
    }
  }

  // O que acabou de entrar é este mesmo, não um repetido.
  const repetido = f && mesmoLivro(clube.livros.filter((l) => l.id !== valor.id), f.titulo)
  const quem = repetido && quemIndicou(repetido, clube.membros, eu)
  const queroLer = itens.filter((i) => i.atual.status === 'quero_ler' && !mesmoLivro(clube.livros, i.livro.titulo))
  return (
    <Painel aberto={aberto} aoFechar={aoFechar} titulo={f ? 'Colocar este livro?' : 'O que você quer ler?'} largo>
      <div ref={topo} />
      {f ? (
        <form noValidate onSubmit={(e) => { e.preventDefault(); void enviar() }}>
          <Botao tipo="leve" className="-mt-3 mb-4 -ml-2" onClick={() => abrir(null)}>Escolher outro</Botao>
          <div className="grid gap-6 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-8">
            <Capa livro={{ titulo: f.titulo || 'Seu livro', autores: f.autores ? f.autores.split(',') : [], capa_caminho: f.capa_caminho }} imagem={f.capa} className="w-30 sm:w-full" />
            <div className="grid content-start gap-5">
              <Campo rotulo="Título" value={f.titulo} erro={erros.titulo} maxLength={300} aoMudar={(titulo) => por({ titulo })} autoComplete="off" />
              <Campo rotulo="Autor" value={f.autores} aoMudar={(autores) => por({ autores })} autoComplete="off" />
              <Campo rotulo="Páginas" inputMode="numeric" value={f.paginas} erro={erros.paginas} aoMudar={(paginas) => por({ paginas })} autoComplete="off" />
            </div>
          </div>
          <div className="mt-6 grid gap-3">
            {repetido && <p className="rounded-xl bg-faixa px-4 py-3">“{repetido.titulo}” já está na estante do clube{quem ? `, indicado por ${quem}` : ''}.</p>}
            {erro && <Alerta>{erro} O livro continua aqui.</Alerta>}
            <Botao type="submit" ocupado={enviando} disabled={!!repetido}>{enviando ? 'Colocando…' : 'Colocar no sorteio'}</Botao>
          </div>
        </form>
      ) : (
        <Busca termo={valor.busca} mudar={(busca) => mudar({ ...valor, busca })} escolher={abrir}>
          {queroLer.length > 0 && (
            <section aria-labelledby="do-quero-ler">
              <h3 id="do-quero-ler" className="mb-3 text-xl">Do seu “Quero ler”</h3>
              <ul className="grid grid-cols-3 gap-4 sm:grid-cols-5">
                {queroLer.map((i) => (
                  <li key={i.livro.id}>
                    <button type="button" onClick={() => abrir(doLivro(i))} className="group block w-full text-left">
                      <Capa livro={i.livro} className="w-full transition group-hover:-translate-y-1" />
                      <span className="mt-2 line-clamp-2 text-sm leading-snug font-semibold text-titulo">{i.livro.titulo}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </Busca>
      )}
    </Painel>
  )
}
