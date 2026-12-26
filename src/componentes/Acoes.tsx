import { createContext, useContext, useState, type ReactNode } from 'react'
import { useAlterar, useBiblioteca } from '../dados/consultas'
import type { Item, Operacao } from '../dados/biblioteca'
import { gravar } from '../dados/gravar'
import { explicarErro } from '../lib/erros'
import type { Alteracao } from '../lib/progresso'
import { AdicionarLivro } from './AdicionarLivro'
import { AtualizarProgresso } from './AtualizarProgresso'
import { useAviso } from './Avisos'
import { Comemoracao } from './Comemoracao'

type Acoes = {
  adicionar(): void
  /** Abre o painel para digitar até onde leu. */
  atualizar(livroId: string): void
  /** Grava, avisa com "Desfazer" e comemora se o livro acabou. Devolve o erro, se houver. */
  aplicar(item: Item, a: Alteracao, aviso: string): Promise<string | null>
  salvar(op: Operacao, aviso?: string): Promise<string | null>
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
  const aplicar: Acoes['aplicar'] = async (item, a, aviso) => {
    // A tela já mudou; a confirmação do servidor chega depois e só interrompe se algo der errado.
    if (a.concluiu) setConcluido(item.livro.id)
    else avisar(aviso, { rotulo: 'Desfazer', fazer: () => void salvar(a.desfazer).then((e) => e && avisar(e)) })
    const erro = await salvar(a.op)
    if (erro) {
      setConcluido(null)
      avisar(erro)
    }
    return erro
  }

  return (
    <Contexto value={{ adicionar: () => setAdicionando(true), atualizar: setAtualizando, aplicar, salvar }}>
      {children}
      <AdicionarLivro aberto={adicionando} aoFechar={() => setAdicionando(false)} />
      <AtualizarProgresso item={achar(atualizando)} aoFechar={() => setAtualizando(null)} />
      <Comemoracao item={achar(concluido)} aoFechar={() => setConcluido(null)} />
    </Contexto>
  )
}
