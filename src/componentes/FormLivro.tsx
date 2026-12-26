import { useId, useRef, useState } from 'react'
import { STATUS, TIPOS } from '../dados/biblioteca'
import { useBiblioteca } from '../dados/consultas'
import type { ErrosFicha, Ficha } from '../dados/ficha'
import { prepararCapa } from '../lib/capas'
import { paraISO } from '../lib/datas'
import { lerInteiro } from '../lib/numeros'
import { lerTempo, medidaPadrao } from '../lib/progresso'
import { Alerta, Botao, Campo } from './Basicos'
import { AreaTexto, CampoData, Escolha, Selecao } from './Campos'
import { Capa } from './Capa'

type Props = { ficha: Ficha; mudar(f: Ficha): void; erros: ErrosFicha; novo?: boolean; aoSalvar(): void; salvando: boolean; erro: string | null }

export function FormLivro({ ficha: f, mudar, erros, novo, aoSalvar, salvando, erro }: Props) {
  const { acervo } = useBiblioteca()
  const arquivo = useRef<HTMLInputElement>(null)
  const listaSagas = useId()
  const [erroCapa, setErroCapa] = useState<string | null>(null)
  const por = (m: Partial<Ficha>) => mudar({ ...f, ...m })
  const hoje = paraISO(new Date())
  const audio = f.tipo === 'audiobook'
  const medida = medidaPadrao({ tipo: f.tipo, total_paginas: lerInteiro(f.paginas), duracao_min: lerTempo(f.duracao) })
  const temDetalhes = !!(erros.volume || (!novo && (f.saga || f.sinopse)))

  async function escolherCapa(a: File | undefined) {
    if (!a) return
    setErroCapa(null)
    try {
      por({ capa: await prepararCapa(a) })
    } catch {
      setErroCapa('Não consegui abrir essa imagem. Tente em JPG ou PNG.')
    }
  }

  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); aoSalvar() }}>
      <div className="grid gap-6 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-8">
        <div className="flex items-end gap-5 sm:flex-col sm:items-stretch">
          <Capa livro={{ titulo: f.titulo || 'Seu livro', autores: f.autores ? f.autores.split(',') : [], capa_caminho: f.capa_caminho }} imagem={f.capa} className="w-30 sm:w-full" />
          <div className="grid gap-1">
            <Botao tipo="contorno" className="px-4" onClick={() => arquivo.current?.click()}>{f.capa || f.capa_caminho ? 'Trocar capa' : 'Enviar capa'}</Botao>
            {(f.capa || f.capa_caminho) && <Botao tipo="leve" onClick={() => por({ capa: null, capa_caminho: null })}>Usar a rosa</Botao>}
            <input ref={arquivo} type="file" accept="image/*" aria-label="Arquivo da capa" className="hidden" onChange={(e) => { void escolherCapa(e.target.files?.[0]); e.target.value = '' }} />
            {erroCapa && <p role="alert" className="text-sm font-semibold text-acao-forte">{erroCapa}</p>}
          </div>
        </div>

        <div className="grid content-start gap-5">
          <Campo rotulo="Título" value={f.titulo} erro={erros.titulo} aoMudar={(titulo) => por({ titulo })} autoComplete="off" />
          <Campo rotulo="Autor" value={f.autores} aoMudar={(autores) => por({ autores })} autoComplete="off" ajuda={f.autores.includes(',') ? undefined : 'Se houver mais de um, separe com vírgula.'} />
          <div className="grid grid-cols-2 gap-4">
            <Selecao rotulo="Tipo" valor={f.tipo} opcoes={TIPOS} aoMudar={(tipo) => por({ tipo })} />
            {audio
              ? <Campo rotulo="Duração" placeholder="Ex.: 8h15" value={f.duracao} erro={erros.duracao} aoMudar={(duracao) => por({ duracao })} autoComplete="off" />
              : <Campo rotulo="Páginas" inputMode="numeric" value={f.paginas} erro={erros.paginas} aoMudar={(paginas) => por({ paginas })} autoComplete="off" />}
          </div>

          {novo && (
            <>
              <Escolha rotulo="Como está essa leitura?" valor={f.status} opcoes={STATUS} aoMudar={(status) => por({ status })} />
              {f.status !== 'quero_ler' && (
                <div className="grid gap-4 min-[440px]:grid-cols-2">
                  <CampoData rotulo="Comecei em" valor={f.inicio} max={hoje} erro={erros.inicio} aoMudar={(inicio) => por({ inicio })} />
                  {f.status === 'concluido'
                    ? <CampoData rotulo="Terminei em" valor={f.fim} max={hoje} erro={erros.fim} aoMudar={(fim) => por({ fim })} />
                    : <Campo rotulo={medida === 'tempo' ? 'Já ouvi' : medida === 'porcentagem' ? 'Já li, em %' : 'Já estou na página'} placeholder={medida === 'tempo' ? 'Ex.: 1h30' : '0'} inputMode={medida === 'tempo' ? 'text' : 'decimal'} value={f.posicao} erro={erros.posicao} aoMudar={(posicao) => por({ posicao })} autoComplete="off" />}
                  <p className="text-sm text-suave min-[440px]:col-span-2">
                    {f.status === 'concluido' ? 'As páginas entram na conta do dia em que você terminou.' : 'O que você leu antes de cadastrar não entra na conta de páginas. Se quiser que conte, deixe em branco e registre depois com o dia certo.'}
                  </p>
                </div>
              )}
            </>
          )}

          <details open={temDetalhes || undefined} className="group rounded-2xl border-[1.5px] border-linha">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between rounded-2xl px-4 font-semibold text-titulo [&::-webkit-details-marker]:hidden">
              Saga, gênero, editora e sinopse
              <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9.500 6 6 6-6" /></svg>
            </summary>
            <div className="grid gap-5 px-4 pt-2 pb-5">
              <Campo rotulo="Saga ou série" list={listaSagas} value={f.saga} aoMudar={(saga) => por({ saga })} autoComplete="off" />
              <datalist id={listaSagas}>{acervo.sagas.map((s) => <option key={s.id} value={s.nome} />)}</datalist>
              {f.saga.trim() && (
                <div className="grid grid-cols-2 gap-4">
                  <Campo rotulo="Volume" inputMode="decimal" value={f.volume} erro={erros.volume} aoMudar={(volume) => por({ volume })} autoComplete="off" />
                  <Campo rotulo="Total da saga" inputMode="numeric" value={f.volumesDaSaga} aoMudar={(volumesDaSaga) => por({ volumesDaSaga })} autoComplete="off" />
                </div>
              )}
              {audio && <Campo rotulo="Páginas da edição impressa" inputMode="numeric" value={f.paginas} erro={erros.paginas} aoMudar={(paginas) => por({ paginas })} autoComplete="off" ajuda="Opcional. Preencha se quiser que o audiobook some páginas na meta." />}
              <div className="grid gap-4 min-[440px]:grid-cols-2">
                <Campo rotulo="Gênero" value={f.genero} aoMudar={(genero) => por({ genero })} autoComplete="off" />
                <Campo rotulo="Editora" value={f.editora} aoMudar={(editora) => por({ editora })} autoComplete="off" />
                <Campo rotulo="Idioma" value={f.idioma} aoMudar={(idioma) => por({ idioma })} autoComplete="off" />
                <Campo rotulo="ISBN" inputMode="numeric" value={f.isbn} aoMudar={(isbn) => por({ isbn })} autoComplete="off" />
              </div>
              <AreaTexto rotulo="Sinopse" value={f.sinopse} aoMudar={(sinopse) => por({ sinopse })} />
            </div>
          </details>
        </div>
      </div>
      <div className="sticky bottom-0 z-10 -mx-5 mt-6 -mb-6 grid gap-3 border-t border-linha bg-cartao px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:-mx-7 sm:-mb-7 sm:px-7">
        {Object.keys(erros).length > 0 && <p role="alert" className="font-semibold text-acao-forte">Confira os campos marcados.</p>}
        {erro && <Alerta>{erro} O que você digitou continua aqui.</Alerta>}
        <Botao type="submit" ocupado={salvando} className="w-full">{salvando ? 'Salvando…' : novo ? 'Guardar na estante' : 'Salvar mudanças'}</Botao>
      </div>
    </form>
  )
}
