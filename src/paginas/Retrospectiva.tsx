import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useAviso } from '../componentes/Avisos'
import { Alerta, Botao, CabecalhoTela } from '../componentes/Basicos'
import { Escolha, Selecao } from '../componentes/Campos'
import { Estrelas } from '../componentes/Estrelas'
import { IconeBaixar, IconeEnviar } from '../componentes/Icones'
import { useBiblioteca } from '../dados/consultas'
import { baixar, podeCompartilhar } from '../lib/arquivo'
import { desenharCartaz, type Tom } from '../lib/cartaz'
import { deISO, paraISO } from '../lib/datas'
import { nomeDoPeriodo, periodosComLeitura, resumir } from '../lib/jornada'
import { formatarNumero } from '../lib/numeros'

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

export function Retrospectiva() {
  const { acervo } = useBiblioteca()
  const avisar = useAviso()
  const [params, setParams] = useSearchParams()
  const [tom, setTom] = useState<Tom>('rosa')
  const [imagem, setImagem] = useState<{ arquivo: File; url: string } | null>(null)
  const [falhou, setFalhou] = useState(false)
  const { meses, anos } = useMemo(() => periodosComLeitura(acervo), [acervo])
  // 2026 só tem dezembro: não vale uma retrospectiva própria.
  const periodos = [...anos.filter((a) => a >= '2027').map((a) => [a, `O ano de ${a}`]), ...meses.map((m) => [m, maiuscula(nomeDoPeriodo(m))])]
  const pedido = params.get('de')
  const mesAtual = paraISO(new Date()).slice(0, 7)
  const periodo = periodos.some(([p]) => p === pedido) ? pedido! : meses.includes(mesAtual) ? mesAtual : (meses[0] ?? mesAtual)
  const resumo = useMemo(() => resumir(acervo, periodo), [acervo, periodo])
  const citacao = useMemo(() => {
    const doPeriodo = acervo.comentarios.filter((c) => c.tipo === 'citacao' && c.texto.length <= 220 && paraISO(new Date(c.criado_em)).startsWith(periodo))
    const c = doPeriodo.filter((x) => x.favorito).at(-1) ?? doPeriodo.at(-1)
    const livro = acervo.livros.find((l) => l.id === c?.livro_id)
    return c && livro ? { texto: c.texto, livro: livro.titulo } : null
  }, [acervo, periodo])
  const curto = periodo.length === 4 ? periodo : deISO(`${periodo}-01`).toLocaleDateString('pt-BR', { month: 'long' })

  useEffect(() => {
    let vivo = true
    let url = ''
    setFalhou(false)
    desenharCartaz({ titulo: [`Meu ${curto}`, 'em livros'], resumo, citacao, tom }).then((b) => {
      if (!vivo) return
      url = URL.createObjectURL(b)
      setImagem({ url, arquivo: new File([b], `entrelinhas-${periodo}.png`, { type: 'image/png' }) })
    }, () => vivo && setFalhou(true))
    return () => {
      vivo = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [curto, resumo, citacao, tom, periodo])

  if (!periodos.length)
    return (
      <>
        <CabecalhoTela titulo="Retrospectiva">Assim que você registrar uma leitura, o mês vira uma imagem bonita para guardar ou postar.</CabecalhoTela>
        <Link to="/" className="inline-flex min-h-11 items-center font-semibold text-acao-forte underline underline-offset-4">Voltar ao início</Link>
      </>
    )

  async function compartilhar() {
    try {
      await navigator.share({ files: [imagem!.arquivo] })
    } catch (e) {
      if ((e as Error).name !== 'AbortError') avisar('Não consegui abrir o compartilhamento. Use “Baixar imagem”.')
    }
  }
  return (
    <>
      <CabecalhoTela titulo="Retrospectiva" />
      <div className="grid gap-7 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-14">
        <div className="mx-auto aspect-9/16 w-full max-w-[22rem] overflow-hidden rounded-3xl bg-cartao shadow-flutua">
          {falhou ? <div className="p-6"><Alerta>Não consegui montar a imagem neste aparelho.</Alerta></div> : imagem ? <img src={imagem.url} alt={`Imagem da retrospectiva: ${nomeDoPeriodo(periodo)}`} className="surgir size-full" /> : <div role="status" className="respirar size-full bg-faixa"><span className="sr-only">Montando a imagem</span></div>}
        </div>
        <div className="grid content-start gap-7">
          <div className="max-w-sm"><Selecao rotulo="Período" valor={periodo} opcoes={Object.fromEntries(periodos) as Record<string, string>} aoMudar={(de) => setParams({ de }, { replace: true })} /></div>
          <Escolha<Tom> rotulo="Cor da imagem" valor={tom} opcoes={{ rosa: 'Rosa', vinho: 'Vinho' }} aoMudar={setTom} />
          <div className="flex flex-wrap gap-3">
            <Botao disabled={!imagem} onClick={() => baixar(imagem!.arquivo, imagem!.arquivo.name)}><IconeBaixar className="size-5" /> Baixar imagem</Botao>
            {imagem && podeCompartilhar(imagem.arquivo) && <Botao tipo="contorno" onClick={compartilhar}><IconeEnviar className="size-5" /> Compartilhar</Botao>}
          </div>
          <section aria-labelledby="resumo" className="border-t border-linha pt-6">
            <h2 id="resumo" className="mb-3 text-3xl">{maiuscula(nomeDoPeriodo(periodo))}</h2>
            <p className="max-w-[56ch] text-lg">
              Você leu {formatarNumero(resumo.paginas)} {resumo.paginas === 1 ? 'página' : 'páginas'} em {resumo.diasLidos} {resumo.diasLidos === 1 ? 'dia' : 'dias'}
              {resumo.livros > 0 ? ` e terminou ${resumo.livros} ${resumo.livros === 1 ? 'livro' : 'livros'}` : ''}.
              {resumo.sequencia > 1 && ` Sua maior sequência foi de ${resumo.sequencia} dias.`}
              {resumo.rapido && resumo.livros > 1 && ` “${resumo.rapido.livro.titulo}” foi o mais rápido: ${resumo.rapido.dias === 1 ? 'um dia' : `${resumo.rapido.dias} dias`}.`}
            </p>
            {resumo.lidas.length > 0 && (
              <ul className="mt-5 grid gap-1">
                {resumo.lidas.map(({ livro, leitura }) => (
                  <li key={leitura.id}><Link to={`/livro/${livro.id}`} className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 rounded-lg border-b border-linha py-2"><span className="font-semibold text-titulo">{livro.titulo}</span>{leitura.nota && <Estrelas nota={leitura.nota} className="h-5" />}</Link></li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  )
}
