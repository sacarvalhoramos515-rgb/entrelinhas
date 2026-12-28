import { useDeferredValue, useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { simplificar } from '../../api/_livros.js'
import { completar, useBuscaLivros, type Achado } from '../dados/busca'
import { useBiblioteca } from '../dados/consultas'
import { daBusca, fichaVazia, montarOperacao, type ErrosFicha, type Ficha } from '../dados/ficha'
import { paraISO } from '../lib/datas'
import { useRascunho } from '../lib/rascunho'
import { useUsuaria } from '../lib/sessao'
import { useAcoes } from './Acoes'
import { useOnline } from './Avisos'
import { Botao } from './Basicos'
import { CapaProvisoria } from './Capa'
import { FormLivro } from './FormLivro'
import { Painel } from './Painel'

type Rascunho = { busca: string; ficha: Ficha | null }
const NADA: Rascunho = { busca: '', ficha: null }

/** Digitar o nome, escolher a edição, conferir e guardar. O que foi preenchido sobrevive a fechar o painel. */
export function AdicionarLivro({ aberto, aoFechar }: { aberto: boolean; aoFechar(): void }) {
  const { valor, mudar, limpar } = useRascunho<Rascunho>('adicionar', NADA)
  const { id: usuaria } = useUsuaria()
  const { acervo } = useBiblioteca()
  const { salvar } = useAcoes()
  const ir = useNavigate()
  const [erros, setErros] = useState<ErrosFicha>({})
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const { ficha } = valor
  const topo = useRef<HTMLDivElement>(null)
  const naFicha = !!ficha
  useEffect(() => void topo.current?.closest('dialog')?.scrollTo(0, 0), [naFicha])
  const abrirFicha = (f: Ficha | null) => { setErros({}); setErro(null); mudar({ ...valor, ficha: f }) }

  async function guardar() {
    if (!ficha) return
    setErro(null)
    const r = montarOperacao(ficha, acervo, usuaria, paraISO(new Date()))
    if ('erros' in r) return setErros(r.erros)
    setErros({})
    setSalvando(true)
    const falha = await salvar(r.op, `“${ficha.titulo.trim()}” está na estante.`)
    setSalvando(false)
    if (falha) return setErro(falha)
    limpar()
    aoFechar()
    ir(`/livro/${r.livroId}`)
  }

  const repetido = ficha && acervo.livros.find((l) => simplificar(l.titulo) === simplificar(ficha.titulo) && ficha.titulo.trim())
  return (
    <Painel aberto={aberto} aoFechar={aoFechar} titulo={ficha ? 'Confira o livro' : 'Que livro é?'} largo>
      <div ref={topo} />
      {ficha ? (
        <>
          <Botao tipo="leve" className="-mt-3 mb-4 -ml-2" onClick={() => abrirFicha(null)}>Voltar para a busca</Botao>
          {repetido && <p className="mb-5 rounded-xl bg-faixa px-4 py-3">“{repetido.titulo}” já está na sua estante. Se for uma releitura, abra o livro e toque em <strong>Ler de novo</strong>.</p>}
          <FormLivro ficha={ficha} mudar={(f) => mudar({ ...valor, ficha: f })} erros={erros} novo aoSalvar={guardar} salvando={salvando} erro={erro} />
        </>
      ) : (
        <Busca termo={valor.busca} mudar={(busca) => mudar({ ...valor, busca })} escolher={abrirFicha} />
      )}
    </Painel>
  )
}

/** `children` aparece enquanto nada foi digitado. */
export function Busca({ termo, mudar, escolher, children }: { termo: string; mudar(t: string): void; escolher(f: Ficha): void; children?: ReactNode }) {
  const online = useOnline()
  const [pronto, setPronto] = useState(termo)
  useEffect(() => {
    const t = setTimeout(() => setPronto(termo), 450)
    return () => clearTimeout(t)
  }, [termo])
  const consulta = useBuscaLivros(pronto)
  const livros = useDeferredValue(consulta.data)
  const [abrindo, setAbrindo] = useState<string | null>(null)
  const hoje = paraISO(new Date())
  const procurando = termo.trim().length >= 3 && online && (consulta.isFetching || termo !== pronto)

  async function abrir(a: Achado) {
    if (abrindo) return
    setAbrindo(a.origem_id)
    const { achado, capa } = await completar(a)
    setAbrindo(null)
    escolher(daBusca(achado, capa, hoje))
  }
  const aMao = () => escolher({ ...fichaVazia(hoje), titulo: /^[\d\s-]+$/.test(termo) ? '' : termo.trim() })

  return (
    <div className="grid gap-5">
      <div>
        <label htmlFor="busca-livro" className="mb-1.5 block font-semibold text-titulo">Título, autor ou ISBN</label>
        <input id="busca-livro" data-foco type="search" enterKeyHint="search" autoComplete="off" value={termo} onChange={(e) => mudar(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && setPronto(termo)} className="min-h-14 w-full rounded-2xl border-2 border-campo bg-fundo px-5 text-lg" />
      </div>
      <div aria-live="polite" className="contents">
        {!online ? (
          <p className="rounded-xl bg-faixa px-4 py-3">Sem internet não dá para buscar, mas você pode cadastrar à mão e completar depois.</p>
        ) : procurando ? (
          <div className="grid gap-4"><span className="sr-only">Procurando</span>{[0, 1, 2].map((i) => <div key={i} className="respirar flex gap-4"><span className="aspect-2/3 w-16 rounded-[4px] bg-linha" /><span className="mt-2 h-5 w-1/2 rounded-full bg-linha" /></div>)}</div>
        ) : consulta.isError ? (
          <div className="rounded-xl bg-faixa px-4 py-3"><p>A busca não respondeu agora.</p><Botao tipo="leve" className="-ml-2" onClick={() => consulta.refetch()}>Tentar de novo</Botao></div>
        ) : pronto.trim().length >= 3 && livros?.length === 0 ? (
          <p className="rounded-xl bg-faixa px-4 py-3">Não achei esse livro. Tente só o título ou só o sobrenome do autor, ou cadastre à mão.</p>
        ) : pronto.trim().length >= 3 && livros ? (
          <ul className="grid gap-1">
            {livros.map((l) => (
              <li key={`${l.origem}${l.origem_id}`}>
                <button type="button" onClick={() => abrir(l)} aria-busy={abrindo === l.origem_id} className={`-mx-2 flex w-[calc(100%+1rem)] items-center gap-4 rounded-2xl p-2 text-left transition hover:bg-faixa ${abrindo && abrindo !== l.origem_id ? 'opacity-50' : ''}`}>
                  <Miniatura livro={l} />
                  <span className="min-w-0">
                    <span className="line-clamp-2 font-serif text-xl leading-tight text-titulo">{l.titulo}</span>
                    <span className="mt-1 line-clamp-1">{l.autores.join(', ') || 'Autor não informado'}</span>
                    <span className="mt-0.5 line-clamp-1 text-sm text-suave">{abrindo === l.origem_id ? 'Buscando a capa…' : [l.editora, l.ano, l.total_paginas && `${l.total_paginas} páginas`, l.idioma !== 'Português' && l.idioma].filter(Boolean).join(' · ')}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-suave">Comece a digitar. A capa, o autor e as páginas vêm junto.</p>
        )}
      </div>
      {!termo.trim() && children}
      <Botao tipo="contorno" onClick={aMao} disabled={!!abrindo}>Cadastrar à mão</Botao>
    </div>
  )
}

function Miniatura({ livro }: { livro: Achado }) {
  const [falhou, setFalhou] = useState(false)
  return (
    <span className="aspect-2/3 w-16 shrink-0 overflow-hidden rounded-[4px] bg-linha shadow-flutua">
      {livro.capa && !falhou ? <img src={livro.capa} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFalhou(true)} className="size-full object-cover" /> : <CapaProvisoria {...livro} />}
    </span>
  )
}
