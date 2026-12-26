import { createContext, useContext, useState, type ReactNode } from 'react'
import { useAlterar, useBiblioteca } from '../dados/consultas'
import type { Comentario, Item, Operacao } from '../dados/biblioteca'
import { gravar } from '../dados/gravar'
import { explicarErro } from '../lib/erros'
import type { Alteracao } from '../lib/progresso'
import { AdicionarLivro } from './AdicionarLivro'
import { AtualizarProgresso } from './AtualizarProgresso'
import { useAviso } from './Avisos'
import { PainelAvaliacao } from './Avaliacao'
import { Comemoracao } from './Comemoracao'
import { PainelComentario } from './FormComentario'
import { Sorteio } from './Sorteio'

type Acoes = {
  adicionar(): void
  /** Abre o painel para digitar até onde leu. */
  atualizar(livroId: string): void
  /** Grava, avisa com "Desfazer" e comemora se o livro acabou. Devolve o erro, se houver. */
  aplicar(item: Item, a: Alteracao, aviso: string): Promise<string | null>
  salvar(op: Operacao, aviso?: string): Promise<string | null>
  /** Muda na hora; com aviso, oferece "Desfazer". */
  comDesfazer(op: Operacao, volta: Operacao, aviso?: string): void
  comentar(livroId?: string): void
  editarComentario(c: Comentario): void
  avaliar(livroId: string): void
  sortear(): void
}
const Contexto = createContext<Acoes | null>(null)
export const useAcoes = () => useContext(Contexto)!

export function ProvedorAcoes({ children }: { children: ReactNode }) {
  const avisar = useAviso()
  const { itens } = useBiblioteca()
  const { alterar } = useAlterar()
  const [adicionando, setAdicionando] = useState(false)
  const [atualizando, setAtualizando] = useState<string | null>(null)
  const [concluido, setConcluido] = useState<string | null>(null)
  const [comentando, setComentando] = useState<{ livroId?: string; comentario?: Comentario } | null>(null)
  const [avaliando, setAvaliando] = useState<string | null>(null)
  const [sorteando, setSorteando] = useState(false)
  const achar = (id: string | null) => itens.find((i) => i.livro.id === id)

  const salvar: Acoes['salvar'] = async (op, aviso) => {
    try {
      const r = await gravar(alterar(op))
      if (aviso) avisar(r === 'salvo' ? aviso : `${aviso} Guardado aqui até a internet voltar.`)
      return null
    } catch (e) {
      return explicarErro(e)
    }
  }
  const oferecerVolta = (aviso: string, volta: Operacao) => avisar(aviso, { rotulo: 'Desfazer', fazer: () => void salvar(volta).then((e) => e && avisar(e)) })
  const comDesfazer: Acoes['comDesfazer'] = (op, volta, aviso) => {
    if (aviso) oferecerVolta(aviso, volta)
    void salvar(op).then((erro) => erro && avisar(erro))
  }
  const aplicar: Acoes['aplicar'] = async (item, a, aviso) => {
    // A tela já mudou; a confirmação do servidor chega depois e só interrompe se algo der errado.
    if (a.concluiu) setConcluido(item.livro.id)
    else oferecerVolta(aviso, a.desfazer)
    const erro = await salvar(a.op)
    if (erro) {
      setConcluido(null)
      avisar(erro)
    }
    return erro
  }

  return (
    <Contexto
      value={{
        adicionar: () => setAdicionando(true), atualizar: setAtualizando, aplicar, salvar, comDesfazer, avaliar: setAvaliando, sortear: () => setSorteando(true),
        comentar: (livroId) => setComentando({ livroId }), editarComentario: (comentario) => setComentando({ livroId: comentario.livro_id, comentario }),
      }}
    >
      {children}
      <AdicionarLivro aberto={adicionando} aoFechar={() => setAdicionando(false)} />
      <AtualizarProgresso item={achar(atualizando)} aoFechar={() => setAtualizando(null)} />
      <PainelComentario alvo={comentando} aoFechar={() => setComentando(null)} />
      <PainelAvaliacao item={achar(avaliando)} aoFechar={() => setAvaliando(null)} />
      <Sorteio aberto={sorteando} aoFechar={() => setSorteando(false)} />
      <Comemoracao item={achar(concluido)} aoFechar={() => setConcluido(null)} />
    </Contexto>
  )
}
