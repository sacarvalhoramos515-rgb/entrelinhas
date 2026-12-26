import { useEffect, useRef, useState } from 'react'
import type { Item, Medida, Progresso } from '../dados/biblioteca'
import { paraISO } from '../lib/datas'
import { converter, descrever, editarRegistro, formatarTempo, lerTempo, posicaoAtual, registrar, totalEm, validarPosicao } from '../lib/progresso'
import { useAcoes } from './Acoes'
import { Alerta, Botao } from './Basicos'
import { CampoData, Escolha } from './Campos'
import { Painel } from './Painel'

const NOMES: Record<Medida, string> = { pagina: 'Página', porcentagem: 'Porcentagem', tempo: 'Tempo' }

/** Digitar até onde leu, ou corrigir um registro antigo. */
export function AtualizarProgresso({ item, registro, aoFechar }: { item?: Item; registro?: Progresso; aoFechar(): void }) {
  return (
    <Painel aberto={!!item} aoFechar={aoFechar} titulo={registro ? 'Corrigir registro' : 'Até onde você leu?'}>
      {item && <Formulario key={registro?.id ?? item.atual.id} item={item} registro={registro} aoFechar={aoFechar} />}
    </Painel>
  )
}

function Formulario({ item, registro, aoFechar }: { item: Item; registro?: Progresso; aoFechar(): void }) {
  const { aplicar } = useAcoes()
  const { livro, atual, registros } = item
  const hoje = paraISO(new Date())
  const medidas = (['pagina', 'porcentagem', 'tempo'] as const).filter((m) => m === atual.medida || (m !== 'tempo' || livro.tipo === 'audiobook') && converter(1, m, atual.medida, livro) !== null)
  const posicao = registro?.posicao ?? posicaoAtual(atual, registros)
  const [medida, setMedida] = useState<Medida>(livro.tipo === 'ebook' && !registro && medidas.includes('porcentagem') ? 'porcentagem' : atual.medida)
  const [texto, setTexto] = useState(registro ? escrever(posicao, atual.medida) : '')
  const [data, setData] = useState<string | null>(registro?.data ?? hoje)
  const [erro, setErro] = useState<string | null>(null)
  const campo = useRef<HTMLInputElement>(null)
  useEffect(() => { campo.current?.focus() }, [medida])

  function salvar() {
    const valor = medida === 'tempo' ? lerTempo(texto) : texto.trim() ? Number(texto.trim().replace(',', '.')) : null
    const problema = validarPosicao(valor, medida, livro)
    if (problema) return setErro(problema)
    if (!data) return setErro('Confira a data.')
    if (data > hoje) return setErro('Essa data ainda não chegou.')
    const final = converter(valor!, medida, atual.medida, livro)!
    const a = registro ? editarRegistro(item, { ...registro, posicao: final, data }) : registrar(item, final, data)
    aoFechar()
    void aplicar(item, a, registro ? 'Registro corrigido.' : descrever(livro, atual.medida, final))
  }

  const aqui = converter(posicao, atual.medida, medida, livro)
  const total = totalEm(livro, medida)
  return (
    <form noValidate className="grid gap-5" onSubmit={(e) => { e.preventDefault(); salvar() }}>
      {!registro && <p className="-mt-2 text-suave"><strong className="text-titulo">{livro.titulo}</strong><br />{descrever(livro, atual.medida, posicao)}</p>}
      {medidas.length > 1 && <Escolha rotulo="Informar em" valor={medida} opcoes={Object.fromEntries(medidas.map((m) => [m, NOMES[m]]))} aoMudar={(m) => { setMedida(m); setTexto(''); setErro(null) }} />}
      <div>
        <label htmlFor="posicao" className="mb-1.5 block font-semibold text-titulo">{medida === 'tempo' ? 'Tempo ouvido' : medida === 'porcentagem' ? 'Quanto já leu, em %' : 'Página em que parou'}</label>
        <div className="flex items-center gap-3">
          <input id="posicao" ref={campo} data-foco inputMode={medida === 'tempo' ? 'text' : medida === 'porcentagem' ? 'decimal' : 'numeric'} autoComplete="off" enterKeyHint="done" value={texto} placeholder={medida === 'tempo' ? 'Ex.: 1h30' : aqui !== null ? escrever(aqui, medida) : ''} aria-invalid={erro ? true : undefined} aria-describedby={erro ? 'erro-posicao' : undefined} onChange={(e) => { setTexto(e.target.value); setErro(null) }} className="min-h-16 w-40 rounded-2xl border-2 border-campo bg-fundo px-4 text-center text-3xl font-bold text-titulo tabular-nums placeholder:font-normal placeholder:text-suave/70" />
          <span className="text-lg text-suave">{medida === 'porcentagem' ? '%' : total === null ? '' : `de ${medida === 'tempo' ? formatarTempo(total) : total.toLocaleString('pt-BR')}`}</span>
        </div>
      </div>
      {erro && <div id="erro-posicao"><Alerta>{erro}</Alerta></div>}
      <CampoData rotulo="Dia da leitura" valor={data} max={hoje} aoMudar={(d) => { setData(d); setErro(null) }} />
      <Botao type="submit">Salvar</Botao>
    </form>
  )
}

const escrever = (v: number, m: Medida) => (m === 'tempo' ? formatarTempo(v) : v.toLocaleString('pt-BR', { useGrouping: false, maximumFractionDigits: 1 }))
