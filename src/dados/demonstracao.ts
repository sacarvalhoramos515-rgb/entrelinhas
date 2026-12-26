import { paraISO, somarDias } from '../lib/datas'
import type { Biblioteca, Comentario, Leitura, Livro } from './biblioteca'

/** Acervo de mentira, só para a versão de demonstração. */
export function bibliotecaDemo(): Biblioteca {
  const hoje = paraISO(new Date())
  const b: Biblioteca = { livros: [], leituras: [], progressos: [], sagas: [{ id: 's1', nome: 'O tempo e o vento', total_volumes: 7, criado_em: '2026-12-01T00:00:00Z' }], comentarios: [] }
  const por = (titulo: string, autor: string, l: Partial<Livro>, r: Partial<Leitura>, registros: [dias: number, posicao: number][] = []) => {
    const id = `d${b.livros.length + 1}`
    const criado_em = `2026-12-${String(10 + b.livros.length).padStart(2, '0')}T12:00:00Z`
    b.livros.push({ id, titulo, autores: [autor], tipo: 'livro', capa_caminho: null, total_paginas: 280, duracao_min: null, genero: 'Romance', editora: null, idioma: 'Português', isbn: null, sinopse: null, saga_id: null, volume: null, origem: 'manual', origem_id: null, criado_em, ...l })
    b.leituras.push({ id: `r${id}`, livro_id: id, numero: 1, status: 'lendo', medida: 'pagina', posicao_inicial: 0, data_inicio: registros[0] ? somarDias(hoje, -registros[0][0]) : null, data_fim: null, nota: null, resenha: null, recomenda: null, criado_em, ...r })
    registros.forEach(([dias, posicao], i) => b.progressos.push({ id: `p${id}${i}`, leitura_id: `r${id}`, data: somarDias(hoje, -dias), posicao, criado_em: `2026-12-20T12:00:0${i}Z` }))
  }
  por('Dom Casmurro', 'Machado de Assis', { total_paginas: 320, sinopse: 'Bento Santiago revê a própria vida e tenta provar, para si e para nós, uma certeza que nunca se sustenta por completo.' }, {}, [[5, 40], [3, 78], [2, 110], [0, 142]])
  por('Úrsula', 'Maria Firmina dos Reis', { tipo: 'ebook', total_paginas: 210 }, {}, [[4, 30], [1, 63]])
  por('O continente, volume 1', 'Erico Verissimo', { saga_id: 's1', volume: 1, total_paginas: 416 }, { status: 'concluido', data_fim: somarDias(hoje, -6), nota: 4.5, recomenda: true, resenha: 'Fechei o livro e continuei ouvindo o vento. Ana Terra vai morar comigo por muito tempo.' }, [[9, 200], [6, 416]])
  por('O continente, volume 2', 'Erico Verissimo', { saga_id: 's1', volume: 2, total_paginas: 448 }, { status: 'quero_ler' })
  por('Iracema', 'José de Alencar', { total_paginas: 160 }, { status: 'quero_ler' })
  por('Triste fim de Policarpo Quaresma', 'Lima Barreto', { tipo: 'audiobook', total_paginas: null, duracao_min: 495 }, { status: 'pausado', medida: 'tempo' }, [[8, 200]])
  por('Quincas Borba', 'Machado de Assis', { total_paginas: 288 }, { status: 'quero_ler' })
  por('A moreninha', 'Joaquim Manuel de Macedo', { total_paginas: 192 }, { status: 'abandonado' }, [[7, 60]])
  const diz = (n: number, livro: string, m: Partial<Comentario>) =>
    b.comentarios.push({ id: `c${n}`, livro_id: livro, leitura_id: `r${livro}`, pagina: null, porcentagem: null, tipo: 'comentario', texto: '', reacao: null, favorito: false, criado_em: `2026-12-2${n}T21:00:00Z`, ...m })
  diz(1, 'd1', { pagina: 78, tipo: 'citacao', favorito: true, reacao: 'amei', texto: 'Olhos de ressaca? Vá, de ressaca.' })
  diz(2, 'd1', { pagina: 104, tipo: 'teoria', reacao: 'choque', texto: 'Acho que o Bentinho está contando só o que convém para ele. Quero reler o começo depois disso.' })
  diz(3, 'd1', { pagina: 23, tipo: 'personagem', texto: 'José Dias fala tudo no superlativo. Já virou meu preferido.', reacao: 'rindo' })
  diz(4, 'd3', { pagina: 310, reacao: 'chorei', texto: 'Precisei parar um pouco depois dessa parte.' })
  return b
}
