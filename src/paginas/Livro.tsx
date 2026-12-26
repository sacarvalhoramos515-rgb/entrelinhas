import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useAcoes } from '../componentes/Acoes'
import { AtualizarProgresso } from '../componentes/AtualizarProgresso'
import { useAviso } from '../componentes/Avisos'
import { Alerta, Botao, CabecalhoTela, Carregando, Progresso as Barra } from '../componentes/Basicos'
import { CampoData, Escolha } from '../componentes/Campos'
import { Capa } from '../componentes/Capa'
import { CartaoComentario } from '../componentes/CartaoComentario'
import { ControlesProgresso } from '../componentes/CartaoLendo'
import { Estrelas } from '../componentes/Estrelas'
import { FormLivro } from '../componentes/FormLivro'
import { IconeLapis, IconeLixeira } from '../componentes/Icones'
import { Painel } from '../componentes/Painel'
import { Volumes } from '../componentes/Sagas'
import { STATUS, TIPOS, type Item, type Leitura, type Medida, type Progresso } from '../dados/biblioteca'
import { useBiblioteca } from '../dados/consultas'
import { doLivro, montarOperacao, type ErrosFicha } from '../dados/ficha'
import { formatarData, paraISO } from '../lib/datas'
import { montarSagas, previsao } from '../lib/jornada'
import { apagarRegistro, concluir, descrever, formatarTempo, mudarDatas, mudarStatus, novaLeitura, porcentagem, posicaoAtual, totalEm } from '../lib/progresso'
import { formatarNumero } from '../lib/numeros'
import { useRascunho } from '../lib/rascunho'
import { useUsuaria } from '../lib/sessao'

export function PaginaLivro() {
  const { id } = useParams()
  const { itens, isPending } = useBiblioteca()
  const item = itens.find((i) => i.livro.id === id)
  if (item) return <Conteudo key={item.livro.id} item={item} />
  if (isPending) return <Carregando rotulo="Procurando na estante…" />
  return (
    <>
      <CabecalhoTela titulo="Esse livro não está mais aqui">Talvez ele tenha sido apagado em outro aparelho.</CabecalhoTela>
      <Link to="/estante" className="inline-flex min-h-11 items-center font-semibold text-acao-forte underline underline-offset-4">Voltar para a estante</Link>
    </>
  )
}

type Aberto = 'editar' | 'apagar' | 'terminei' | 'datas' | null

function Conteudo({ item }: { item: Item }) {
  const { livro, saga, atual, registros } = item
  const { aplicar, salvar, avaliar } = useAcoes()
  const { itens } = useBiblioteca()
  const [aberto, setAberto] = useState<Aberto>(null)
  const fechar = () => setAberto(null)
  const hoje = paraISO(new Date())
  const posicao = posicaoAtual(atual, registros)
  const pct = porcentagem(posicao, totalEm(livro, atual.medida))
  const concluido = atual.status === 'concluido'
  const avaliado = !!(atual.nota || atual.resenha || atual.recomenda !== null)
  const prev = previsao(item, hoje)
  const colecao = saga && montarSagas(itens.filter((i) => i.saga?.id === saga.id))[0]

  function reabrir() {
    const ultimo = registros.at(-1)
    const total = totalEm(livro, atual.medida)
    void aplicar(item, ultimo && total !== null && ultimo.posicao >= total ? apagarRegistro(item, ultimo.id) : mudarStatus(item, 'lendo', hoje), 'De volta às leituras de agora.')
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[16.5rem_minmax(0,1fr)] lg:gap-10 xl:gap-14 xl:grid-cols-[21rem_minmax(0,1fr)]">
        <div className="grid content-start gap-6 lg:sticky lg:top-11 lg:self-start">
          <div className="-mx-4 -mt-6 grid justify-items-center bg-faixa px-4 py-9 sm:-mx-8 lg:m-0 lg:block lg:bg-transparent lg:p-0">
            <Capa livro={livro} className="w-52 sm:w-60 lg:w-full" />
          </div>
          <div className="lg:hidden"><Titulo item={item} /></div>
          <section aria-label="Progresso" className="rounded-3xl bg-cartao p-5">
            {concluido ? (
              <>
                <p className="font-serif text-2xl text-titulo">Concluído</p>
                <p className="mt-1.5 text-suave">{periodo(atual)}</p>
                {atual.nota && <Estrelas nota={atual.nota} className="mt-3 h-8" />}
                <div className="mt-4 grid gap-2">
                  <Botao tipo={avaliado ? 'contorno' : 'principal'} onClick={() => avaliar(livro.id)}>{avaliado ? 'Editar avaliação' : 'Avaliar'}</Botao>
                  <Botao tipo="contorno" onClick={() => salvar({ leituras: [novaLeitura(item, hoje)] }, 'Releitura começada.')}>Ler de novo</Botao>
                  <Botao tipo="leve" onClick={reabrir}>Ainda não terminei</Botao>
                </div>
              </>
            ) : (
              <>
                {pct !== null && <Barra valor={pct} rotulo="Progresso da leitura" />}
                <p className="mb-4 tabular-nums">{descrever(livro, atual.medida, posicao)}</p>
                {prev && <p className="-mt-1 mb-4 text-suave">{prev.dias === 1 ? <>No seu ritmo, falta <strong className="text-titulo">um dia de leitura</strong>.</> : <>Lendo {ritmoDe(prev.media, atual.medida)} por dia, como nos últimos dias, você termina em <strong className="text-titulo">{formatarData(prev.fim)}</strong>.</>}</p>}
                {atual.status === 'quero_ler' ? (
                  <Botao className="w-full" onClick={() => aplicar(item, mudarStatus(item, 'lendo', hoje), 'Boa leitura!')}>Começar a ler</Botao>
                ) : (
                  <ControlesProgresso item={item} />
                )}
                <Botao tipo="leve" className="mt-2 w-full" onClick={() => setAberto('terminei')}>Terminei este livro</Botao>
                {totalEm(livro, atual.medida) === null && <p className="mt-1 text-sm text-suave">Preencha o total de páginas em “Editar livro” para ver a porcentagem.</p>}
              </>
            )}
          </section>
        </div>

        <div className="grid min-w-0 grid-cols-1 content-start gap-9">
          <div className="hidden lg:block"><Titulo item={item} /></div>
          {!concluido && (
            <Escolha rotulo="Situação" valor={atual.status} opcoes={{ quero_ler: STATUS.quero_ler, lendo: STATUS.lendo, pausado: STATUS.pausado, abandonado: STATUS.abandonado }} aoMudar={(s) => { if (s !== 'concluido') void aplicar(item, mudarStatus(item, s, hoje), `Agora está em “${STATUS[s]}”.`) }} />
          )}
          {avaliado && (
            <section aria-labelledby="resenha">
              <h2 id="resenha" className="mb-3 text-2xl">Sua avaliação</h2>
              {atual.status === 'abandonado' && atual.nota && <Estrelas nota={atual.nota} className="mb-3 h-7" />}
              {atual.resenha && <p className="max-w-[68ch] text-lg whitespace-pre-line">{atual.resenha}</p>}
              {atual.recomenda !== null && <p className="mt-2 text-suave">{atual.recomenda ? 'Você recomendaria este livro.' : 'Você não recomendaria este livro.'}</p>}
              {!atual.resenha && atual.recomenda === null && <p className="text-suave">Só as estrelas, por enquanto. Quando quiser, toque em “Editar avaliação” e escreva a resenha.</p>}
            </section>
          )}
          <ComentariosDoLivro item={item} />
          <Historico item={item} aoEditarDatas={() => setAberto('datas')} />
          {livro.sinopse && <Sinopse texto={livro.sinopse} />}
          {colecao && (colecao.total > 1) && (
            <section aria-labelledby="saga" className="min-w-0">
              <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-4"><h2 id="saga" className="text-2xl">{saga.nome}</h2><p className="text-suave tabular-nums">{colecao.lidos} de {colecao.total} lidos</p></div>
              <Volumes colecao={colecao} aqui={livro.id} className="w-16 sm:w-20" />
            </section>
          )}
          <section aria-labelledby="ficha">
            <h2 id="ficha" className="mb-4 text-2xl">Sobre esta edição</h2>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
              {([
                ['Tipo', TIPOS[livro.tipo]], ['Páginas', livro.total_paginas && formatarNumero(livro.total_paginas)], ['Duração', livro.duracao_min && formatarTempo(livro.duracao_min)], ['Gênero', livro.genero],
                ['Editora', livro.editora], ['Idioma', livro.idioma], ['Saga', saga && `${saga.nome}${livro.volume !== null ? `, volume ${livro.volume.toLocaleString('pt-BR')}` : ''}`], ['ISBN', livro.isbn],
              ] as const).filter(([, v]) => v).map(([nome, v]) => <div key={nome}><dt className="text-sm text-suave">{nome}</dt><dd className="font-semibold break-words text-titulo">{v}</dd></div>)}
            </dl>
            <div className="mt-6 flex flex-wrap gap-3">
              <Botao tipo="contorno" onClick={() => setAberto('editar')}>Editar livro</Botao>
              {atual.status === 'abandonado' && <Botao tipo="contorno" onClick={() => avaliar(livro.id)}>{avaliado ? 'Editar avaliação' : 'Avaliar'}</Botao>}
              <Botao tipo="leve" onClick={() => setAberto('apagar')}>Apagar</Botao>
            </div>
          </section>
        </div>
      </div>

      <Editar item={item} aberto={aberto === 'editar'} aoFechar={fechar} />
      <Painel aberto={aberto === 'terminei'} aoFechar={fechar} titulo="Terminou quando?">
        <Terminei item={item} aoFechar={fechar} />
      </Painel>
      <Painel aberto={aberto === 'datas'} aoFechar={fechar} titulo="Datas da leitura">
        {aberto === 'datas' && <Datas item={item} aoFechar={fechar} />}
      </Painel>
      <Apagar item={item} aberto={aberto === 'apagar'} aoFechar={fechar} />
    </>
  )
}

const periodo = (l: Leitura) =>
  l.data_inicio && l.data_fim ? (l.data_inicio === l.data_fim ? `Em ${formatarData(l.data_fim)}` : `De ${formatarData(l.data_inicio)} a ${formatarData(l.data_fim)}`) : l.data_fim ? `Em ${formatarData(l.data_fim)}` : l.data_inicio ? `Desde ${formatarData(l.data_inicio)}` : ''

function Titulo({ item: { livro, saga, atual } }: { item: Item }) {
  return (
    <header>
      {saga && <p className="mb-2 font-semibold text-acao-forte">{saga.nome}{livro.volume !== null && `, volume ${livro.volume.toLocaleString('pt-BR')}`}</p>}
      <h1 className="text-4xl break-words lg:text-5xl">{livro.titulo}</h1>
      {livro.autores.length > 0 && <p className="mt-2.5 text-lg text-suave lg:text-xl">{livro.autores.join(', ')}</p>}
      {atual.numero > 1 && <p className="mt-2 font-semibold text-titulo">{atual.numero}ª leitura</p>}
    </header>
  )
}

function Sinopse({ texto }: { texto: string }) {
  const [inteira, setInteira] = useState(false)
  const longa = texto.length > 420
  return (
    <section aria-labelledby="sinopse">
      <h2 id="sinopse" className="mb-3 text-2xl">Sinopse</h2>
      <p className={`max-w-[68ch] whitespace-pre-line ${longa && !inteira ? 'line-clamp-5' : ''}`}>{texto}</p>
      {longa && <Botao tipo="leve" className="-ml-2" aria-expanded={inteira} onClick={() => setInteira(!inteira)}>{inteira ? 'Mostrar menos' : 'Ler tudo'}</Botao>}
    </section>
  )
}

const ritmoDe = (n: number, m: Medida) => (m === 'tempo' ? formatarTempo(Math.max(1, Math.round(n))) : m === 'porcentagem' ? `${formatarNumero(Math.round(n * 10) / 10)}%` : `${formatarNumero(Math.max(1, Math.round(n)))} ${Math.round(n) <= 1 ? 'página' : 'páginas'}`)

function ComentariosDoLivro({ item }: { item: Item }) {
  const { comentar } = useAcoes()
  const [todos, setTodos] = useState(false)
  const { comentarios, livro } = item
  return (
    <section aria-labelledby="comentarios">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="comentarios" className="text-2xl">Comentários</h2>
        {comentarios.length > 0 && <Botao tipo="contorno" className="px-5" onClick={() => comentar(livro.id)}>Comentar</Botao>}
      </div>
      {comentarios.length === 0 ? (
        <div className="rounded-3xl bg-cartao px-5 py-6 sm:px-7">
          <p className="max-w-[46ch] text-lg">Uma frase bonita, uma teoria, uma raiva de personagem. O que você guardar aparece aqui na ordem das páginas.</p>
          <Botao className="mt-4" onClick={() => comentar(livro.id)}>Comentar</Botao>
        </div>
      ) : (
        <div className="grid gap-3.5">{comentarios.slice(0, todos ? undefined : 8).map((c) => <CartaoComentario key={c.id} c={c} item={item} />)}</div>
      )}
      {comentarios.length > 8 && <Botao tipo="leve" className="mt-2 -ml-2" onClick={() => setTodos(!todos)}>{todos ? 'Mostrar menos' : `Ver os ${comentarios.length} comentários`}</Botao>}
    </section>
  )
}

function Historico({ item, aoEditarDatas }: { item: Item; aoEditarDatas(): void }) {
  const { aplicar } = useAcoes()
  const [corrigindo, setCorrigindo] = useState<Progresso | null>(null)
  const [todos, setTodos] = useState(false)
  const { livro, atual, registros, leituras } = item
  const linhas = registros.map((r, i) => ({ r, ganho: r.posicao - (registros[i - 1]?.posicao ?? atual.posicao_inicial) })).reverse()
  const anteriores = leituras.slice(0, -1).reverse()
  const valor = (n: number) => (atual.medida === 'tempo' ? formatarTempo(n) : atual.medida === 'porcentagem' ? `${formatarNumero(n)}%` : formatarNumero(n))
  if (atual.status === 'quero_ler' && !linhas.length && !anteriores.length) return null
  return (
    <section aria-labelledby="historico">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4">
        <h2 id="historico" className="text-2xl">Histórico</h2>
        {atual.status !== 'quero_ler' && <Botao tipo="leve" className="-mr-2" onClick={aoEditarDatas}>{atual.data_inicio ? `Começou em ${formatarData(atual.data_inicio)}` : 'Colocar data de início'}</Botao>}
      </div>
      {linhas.length === 0 ? (
        <p className="text-suave">Cada atualização de página aparece aqui, com a data. Se errar, dá para corrigir.</p>
      ) : (
        <ol className="border-t border-linha">
          {linhas.slice(0, todos ? undefined : 6).map(({ r, ganho }) => (
            <li key={r.id} className="flex min-h-14 items-center gap-3 border-b border-linha py-1.5 tabular-nums">
              <span className="w-24 shrink-0 text-suave">{formatarData(r.data)}</span>
              <span className="flex min-w-0 grow flex-wrap gap-x-2 font-semibold text-titulo"><span className="whitespace-nowrap">{atual.medida === 'pagina' ? `Página ${valor(r.posicao)}` : valor(r.posicao)}</span>{ganho > 0 && <span className="font-normal whitespace-nowrap text-suave">+{valor(ganho)}</span>}</span>
              <button type="button" onClick={() => setCorrigindo(r)} aria-label={`Corrigir registro de ${formatarData(r.data)}`} className="grid size-11 shrink-0 place-items-center rounded-full text-suave hover:bg-linha"><IconeLapis className="size-5" /></button>
              <button type="button" onClick={() => aplicar(item, apagarRegistro(item, r.id), 'Registro apagado.')} aria-label={`Apagar registro de ${formatarData(r.data)}`} className="-ml-2 grid size-11 shrink-0 place-items-center rounded-full text-suave hover:bg-linha"><IconeLixeira className="size-5" /></button>
            </li>
          ))}
        </ol>
      )}
      {linhas.length > 6 && <Botao tipo="leve" className="-ml-2" onClick={() => setTodos(!todos)}>{todos ? 'Mostrar menos' : `Ver os ${linhas.length} registros`}</Botao>}
      {anteriores.map((l) => <p key={l.id} className="mt-4 text-suave"><strong className="text-titulo">{l.numero}ª leitura</strong> · {STATUS[l.status]}{periodo(l) && ` · ${periodo(l)}`}{l.nota && <Estrelas nota={l.nota} className="ml-3 h-5 align-[-.25em]" />}{l.resenha && <span className="mt-1 block text-texto">{l.resenha}</span>}</p>)}
      <AtualizarProgresso item={corrigindo ? item : undefined} registro={corrigindo ?? undefined} aoFechar={() => setCorrigindo(null)} />
      <span className="sr-only">{livro.titulo}</span>
    </section>
  )
}

function Terminei({ item, aoFechar }: { item: Item; aoFechar(): void }) {
  const { aplicar } = useAcoes()
  const hoje = paraISO(new Date())
  const [data, setData] = useState<string | null>(hoje)
  const ultimo = item.registros.at(-1)
  const erro = !data ? null : data > hoje ? 'Essa data ainda não chegou.' : ultimo && data < ultimo.data ? `Seu último registro é de ${formatarData(ultimo.data)}.` : null
  return (
    <form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); if (!data || erro) return; aoFechar(); void aplicar(item, concluir(item, data), 'Livro concluído.') }}>
      <CampoData rotulo="Terminei em" valor={data} max={hoje} min={ultimo?.data} erro={erro} aoMudar={setData} />
      <Botao type="submit" disabled={!data || !!erro}>Marcar como concluído</Botao>
    </form>
  )
}

function Datas({ item, aoFechar }: { item: Item; aoFechar(): void }) {
  const { salvar } = useAcoes()
  const { atual } = item
  const hoje = paraISO(new Date())
  const [inicio, setInicio] = useState(atual.data_inicio)
  const [fim, setFim] = useState(atual.data_fim)
  const [falha, setFalha] = useState<string | null>(null)
  const concluido = atual.status === 'concluido'
  const { erros, op } = mudarDatas(item, inicio, fim, hoje)
  const impedido = Object.keys(erros).length > 0
  async function enviar() {
    const erro = await salvar(op, 'Datas salvas.')
    if (erro) setFalha(erro)
    else aoFechar()
  }
  return (
    <form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); if (!impedido) void enviar() }}>
      <CampoData rotulo="Comecei em" valor={inicio} max={hoje} erro={erros.inicio} aoMudar={setInicio} />
      {concluido && <CampoData rotulo="Terminei em" valor={fim} max={hoje} erro={erros.fim} aoMudar={setFim} />}
      {falha && <Alerta>{falha}</Alerta>}
      <Botao type="submit" disabled={impedido}>Salvar datas</Botao>
    </form>
  )
}

function Editar({ item, aberto, aoFechar }: { item: Item; aberto: boolean; aoFechar(): void }) {
  const { id: usuaria } = useUsuaria()
  const { acervo } = useBiblioteca()
  const { salvar } = useAcoes()
  const { valor, mudar, limpar } = useRascunho(`editar:${item.livro.id}`, doLivro(item))
  const [erros, setErros] = useState<ErrosFicha>({})
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  async function guardar() {
    setErro(null)
    const r = montarOperacao(valor, acervo, usuaria, paraISO(new Date()), item)
    if ('erros' in r) return setErros(r.erros)
    setErros({})
    setSalvando(true)
    const falha = await salvar(r.op, 'Livro atualizado.')
    setSalvando(false)
    if (falha) return setErro(falha)
    limpar()
    aoFechar()
  }
  return <Painel aberto={aberto} aoFechar={aoFechar} titulo="Editar livro" largo>{aberto && <FormLivro ficha={valor} mudar={mudar} erros={erros} aoSalvar={guardar} salvando={salvando} erro={erro} />}</Painel>
}

function Apagar({ item, aberto, aoFechar }: { item: Item; aberto: boolean; aoFechar(): void }) {
  const { salvar } = useAcoes()
  const ir = useNavigate()
  const { livro } = item
  const avisar = useAviso()
  async function apagar() {
    ir('/estante', { replace: true })
    const erro = await salvar({ apagarLivro: livro.id, capasAntigas: livro.capa_caminho ? [livro.capa_caminho] : [] }, `“${livro.titulo}” saiu da estante.`)
    if (erro) avisar(`${erro} O livro continua na estante.`)
  }
  return (
    <Painel aberto={aberto} aoFechar={aoFechar} titulo="Apagar este livro?">
      <p>“{livro.titulo}” sai da estante com todo o histórico de leitura. Não dá para desfazer.</p>
      <div className="mt-6 grid gap-2">
        <Botao onClick={apagar}>Apagar livro</Botao>
        <Botao tipo="contorno" onClick={aoFechar}>Manter na estante</Botao>
      </div>
    </Painel>
  )
}
