import { useState } from 'react'
import type { Item } from '../dados/biblioteca'
import { paraISO } from '../lib/datas'
import { mudarDatas } from '../lib/progresso'
import { useRascunho } from '../lib/rascunho'
import { useAcoes } from './Acoes'
import { Alerta, Botao } from './Basicos'
import { AreaTexto, CampoData, Escolha } from './Campos'
import { EscolherNota } from './Estrelas'
import { Painel } from './Painel'

/** Nota, resenha, datas e recomendação. Tudo é opcional. */
export function FormAvaliacao({ item, aoFechar, adiar }: { item: Item; aoFechar(): void; adiar?: string }) {
  const { salvar } = useAcoes()
  const { atual } = item
  const { valor: f, mudar, limpar } = useRascunho(`avaliacao:${atual.id}`, { nota: atual.nota, resenha: atual.resenha ?? '', recomenda: atual.recomenda === null ? 'talvez' : atual.recomenda ? 'sim' : 'nao', inicio: atual.data_inicio, fim: atual.data_fim })
  const [falha, setFalha] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const por = (m: Partial<typeof f>) => mudar({ ...f, ...m })
  const hoje = paraISO(new Date())
  const { erros, op } = mudarDatas(item, f.inicio, f.fim, hoje)
  const impedido = Object.keys(erros).length > 0

  async function guardar() {
    setFalha(null)
    setSalvando(true)
    const erro = await salvar({ ...op, leituras: [{ ...op.leituras![0], nota: f.nota, resenha: f.resenha.trim() || null, recomenda: f.recomenda === 'talvez' ? null : f.recomenda === 'sim' }] }, 'Avaliação guardada.')
    setSalvando(false)
    if (erro) return setFalha(erro)
    limpar()
    aoFechar()
  }
  return (
    <form noValidate className="grid gap-5 text-left" onSubmit={(e) => { e.preventDefault(); if (!impedido) void guardar() }}>
      <EscolherNota nota={f.nota} aoMudar={(nota) => por({ nota })} />
      <AreaTexto rotulo="Resenha" rows={5} placeholder="O que esse livro deixou em você?" value={f.resenha} aoMudar={(resenha) => por({ resenha })} />
      <Escolha rotulo="Você recomendaria?" valor={f.recomenda} opcoes={{ sim: 'Sim', nao: 'Não', talvez: 'Não sei' }} aoMudar={(recomenda) => por({ recomenda })} />
      <div className="grid gap-4 min-[440px]:grid-cols-2">
        <CampoData rotulo="Comecei em" valor={f.inicio} max={hoje} erro={erros.inicio} aoMudar={(inicio) => por({ inicio })} />
        {atual.status === 'concluido' && <CampoData rotulo="Terminei em" valor={f.fim} max={hoje} erro={erros.fim} aoMudar={(fim) => por({ fim })} />}
      </div>
      {falha && <Alerta>{falha} O que você escreveu continua aqui.</Alerta>}
      <div className="grid gap-1">
        <Botao type="submit" ocupado={salvando} disabled={impedido}>{salvando ? 'Salvando…' : 'Guardar avaliação'}</Botao>
        {adiar && <Botao tipo="leve" onClick={aoFechar}>{adiar}</Botao>}
      </div>
    </form>
  )
}

export function PainelAvaliacao({ item, aoFechar }: { item?: Item; aoFechar(): void }) {
  return (
    <Painel aberto={!!item} aoFechar={aoFechar} titulo="Sua avaliação">
      {item && <><p className="-mt-3 mb-5 text-suave">{item.livro.titulo}</p><FormAvaliacao key={item.atual.id} item={item} aoFechar={aoFechar} /></>}
    </Painel>
  )
}
