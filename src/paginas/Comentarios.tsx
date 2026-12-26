import { CabecalhoTela } from '../componentes/Basicos'

const TIPOS = [
  ['Citação favorita', 'A frase que fez você parar e ler de novo.'],
  ['Comentário', 'O que passou pela cabeça naquela página.'],
  ['Teoria', 'Seu palpite, com a página como prova.'],
  ['Personagem', 'Quem é quem, e de quem você desconfia.'],
]

export function Comentarios() {
  return (
    <>
      <CabecalhoTela titulo="Comentários" />
      <section className="relative overflow-hidden rounded-3xl bg-cartao">
        <span aria-hidden="true" className="fita absolute top-0 right-7 h-24 w-7 lg:right-14 lg:h-36 lg:w-9" />
        <div className="grid gap-x-16 px-6 pt-9 pb-9 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:px-14 lg:pt-18 lg:pb-18">
          <div className="pr-12 lg:pr-0">
            <span aria-hidden="true" className="block h-12 font-serif text-[7rem] leading-none text-apoio">“</span>
            <h2 className="pautado mt-4 text-[1.75rem] [--pauta:3rem] lg:text-[2.25rem] lg:[--pauta:4rem]">As frases que você não quer esquecer vão morar aqui</h2>
            <p className="mt-6 max-w-[42ch] text-lg text-suave lg:mb-0">Comente durante a leitura e reencontre tudo depois, livro por livro ou pela busca.</p>
          </div>
          <dl className="mt-8 grid content-start gap-5 lg:mt-14 lg:gap-7 lg:pr-20">
            {TIPOS.map(([nome, descricao]) => (
              <div key={nome} className="border-b border-linha pb-4 last:border-0 last:pb-0">
                <dt className="font-serif text-xl text-titulo lg:text-2xl">{nome}</dt>
                <dd className="mt-1">{descricao}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </>
  )
}
