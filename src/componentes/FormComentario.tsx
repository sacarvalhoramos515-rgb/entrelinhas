import { useId, useState } from 'react'
import { REACOES, TIPOS_COMENTARIO, type Comentario, type Item, type Reacao } from '../dados/biblioteca'
import { fichaDoComentario, medidaDoLugar, montarComentario } from '../dados/comentarios'
import { useBiblioteca } from '../dados/consultas'
import { totalEm } from '../lib/progresso'
import { useRascunho } from '../lib/rascunho'
import { useAcoes } from './Acoes'
import { Alerta, Botao, Campo } from './Basicos'
import { AreaTexto, Escolha, Selecao } from './Campos'
import { IconeCoracao } from './Icones'
import { Painel } from './Painel'
import { Rosto } from './Reacoes'

const DICAS = { comentario: 'O que passou pela sua cabeça?', citacao: 'Copie a frase do jeito que está no livro.', teoria: 'Qual é o seu palpite?', personagem: 'Quem é, e o que você acha dessa pessoa?' }

/** Sem livro escolhido, começa pelo que ela está lendo e deixa trocar. */
export function PainelComentario({ alvo, aoFechar }: { alvo: { livroId?: string; comentario?: Comentario } | null; aoFechar(): void }) {
  const { itens } = useBiblioteca()
  const [escolhido, setEscolhido] = useState<string | null>(null)
  const ordem = { lendo: 0, pausado: 1, concluido: 2, abandonado: 3, quero_ler: 4 }
  const candidatos = [...itens].sort((a, b) => ordem[a.atual.status] - ordem[b.atual.status] || a.livro.titulo.localeCompare(b.livro.titulo, 'pt-BR'))
  const id = alvo?.livroId ?? escolhido ?? candidatos[0]?.livro.id
  const item = itens.find((i) => i.livro.id === id)
  return (
    <Painel aberto={!!alvo && !!item} aoFechar={aoFechar} titulo={alvo?.comentario ? 'Editar comentário' : 'Novo comentário'}>
      {alvo && item && (
        <>
          {alvo.livroId ? <p className="-mt-3 mb-5 text-suave">{item.livro.titulo}</p> : (
            <div className="mb-5"><Selecao rotulo="Livro" valor={item.livro.id} opcoes={Object.fromEntries(candidatos.map((i) => [i.livro.id, i.livro.titulo]))} aoMudar={setEscolhido} /></div>
          )}
          <Formulario key={alvo.comentario?.id ?? item.livro.id} item={item} antigo={alvo.comentario} aoFechar={aoFechar} />
        </>
      )}
    </Painel>
  )
}

function Formulario({ item, antigo, aoFechar }: { item: Item; antigo?: Comentario; aoFechar(): void }) {
  const { salvar } = useAcoes()
  const { valor: f, mudar, limpar } = useRascunho(`comentario:${antigo?.id ?? item.livro.id}`, fichaDoComentario(item, antigo))
  const [erros, setErros] = useState<{ texto?: string; lugar?: string }>({})
  const [falha, setFalha] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const grupo = useId()
  const por = (m: Partial<typeof f>) => mudar({ ...f, ...m })
  const medida = medidaDoLugar(item, antigo)
  const total = totalEm(item.livro, medida)

  async function guardar() {
    const r = montarComentario(f, item, antigo)
    if ('erros' in r) return setErros(r.erros)
    setErros({})
    setFalha(null)
    setSalvando(true)
    const erro = await salvar({ comentarios: [r.comentario] }, antigo ? 'Comentário atualizado.' : f.tipo === 'citacao' ? 'Citação guardada.' : 'Comentário guardado.')
    setSalvando(false)
    if (erro) return setFalha(erro)
    limpar()
    aoFechar()
  }

  return (
    <form noValidate className="grid gap-5" onSubmit={(e) => { e.preventDefault(); void guardar() }}>
      <Escolha rotulo="Tipo" valor={f.tipo} opcoes={TIPOS_COMENTARIO} aoMudar={(tipo) => por({ tipo })} />
      <div>
        <AreaTexto rotulo={f.tipo === 'citacao' ? 'A citação' : 'O que você quer guardar'} data-foco rows={5} value={f.texto} placeholder={DICAS[f.tipo]} aria-invalid={erros.texto ? true : undefined} aoMudar={(texto) => por({ texto })} />
        {erros.texto && <p role="alert" className="mt-1.5 text-sm font-semibold text-acao-forte">{erros.texto}</p>}
      </div>
      <Campo rotulo={medida === 'pagina' ? 'Página' : medida === 'tempo' ? 'Tempo do audiobook' : 'Ponto do livro, em %'} inputMode={medida === 'tempo' ? 'text' : medida === 'pagina' ? 'numeric' : 'decimal'} placeholder={medida === 'tempo' ? 'Ex.: 1h30' : medida === 'pagina' && total ? `até ${total}` : ''} autoComplete="off" value={f.lugar} erro={erros.lugar} aoMudar={(lugar) => por({ lugar })} />
      <fieldset>
        <legend className="mb-1.5 font-semibold text-titulo">Reação, se quiser</legend>
        <div className="grid max-w-sm grid-cols-5 gap-1">
          {(Object.entries(REACOES) as [Reacao, string][]).map(([r, nome]) => (
            <label key={r} className={`grid cursor-pointer justify-items-center gap-1 rounded-2xl border-[1.5px] px-1 py-2 text-sm transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-acao ${f.reacao === r ? 'border-acao bg-faixa font-bold text-titulo' : 'border-transparent text-suave hover:bg-linha/50'}`}>
              {/* tocar de novo na escolhida desmarca */}
              <input type="radio" name={grupo} checked={f.reacao === r} onChange={() => por({ reacao: r })} onClick={() => f.reacao === r && por({ reacao: null })} className="sr-only" />
              <Rosto reacao={r} semNome className="size-9" />{nome}
            </label>
          ))}
        </div>
      </fieldset>
      <button type="button" aria-pressed={f.favorito} onClick={() => por({ favorito: !f.favorito })} className="inline-flex min-h-11 items-center gap-2 justify-self-start font-semibold text-titulo"><IconeCoracao cheio={f.favorito} /> {f.favorito ? 'Está nos favoritos' : 'Pôr nos favoritos'}</button>
      {falha && <Alerta>{falha} O que você digitou continua aqui.</Alerta>}
      <Botao type="submit" ocupado={salvando}>{salvando ? 'Salvando…' : 'Guardar'}</Botao>
    </form>
  )
}
