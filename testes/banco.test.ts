// Roda a migração real num Postgres em memória e tenta furar a segurança.
import { readFileSync } from 'node:fs'
import { simplificar } from '../api/_livros.js'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'

const ANA = '11111111-1111-1111-1111-111111111111'
const BIA = '22222222-2222-2222-2222-222222222222'
const LIA = '33333333-3333-3333-3333-333333333333'
const TABELAS = ['perfis', 'metas', 'sagas', 'livros', 'leituras', 'progressos', 'comentarios', 'widgets']
const DO_CLUBE = ['clubes', 'clube_membros', 'clube_livros']
const CODIGO = 'a1'.repeat(20)
let db: PGlite

// Imita o que o Supabase já traz pronto (login, storage e permissões amplas de fábrica).
const SUPABASE = `
  create role anon; create role authenticated;
  create schema auth; create schema storage;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  grant usage on schema public, auth, storage to anon, authenticated;
  grant all on storage.objects to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  insert into auth.users values ('${ANA}'), ('${BIA}'), ('${LIA}');
`

async function como<T = Record<string, unknown>>(uid: string | null, sql: string) {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${uid ? 'authenticated' : 'anon'}; set local app.uid = '${uid ?? ''}'`)
    return (await tx.query<T>(sql))
  })
}
const criar = async (uid: string, sql: string) => (await como<{ id: string }>(uid, `${sql} returning id`)).rows[0].id

let livro: string, leitura: string, saga: string
beforeAll(async () => {
  db = new PGlite()
  await db.exec(SUPABASE)
  await db.exec(readFileSync('supabase/migrations/0001_base.sql', 'utf8'))
  await db.exec(readFileSync('supabase/migrations/0002_widget.sql', 'utf8'))
  await db.exec(readFileSync('supabase/migrations/0003_clube.sql', 'utf8'))
  await db.exec(readFileSync('supabase/migrations/0004_paginas_clube.sql', 'utf8'))
  await como(ANA, `insert into perfis (nome) values ('Ana')`)
  await como(ANA, `insert into widgets (codigo, capas) values ('${CODIGO}', '{"a.jpg": "abc"}')`)
  await como(ANA, `insert into metas (ano, livros) values (2027, 24)`)
  saga = await criar(ANA, `insert into sagas (nome) values ('Saga da Ana')`)
  livro = await criar(ANA, `insert into livros (titulo, total_paginas, saga_id) values ('Livro', 320, '${saga}')`)
  leitura = await criar(ANA, `insert into leituras (livro_id, status) values ('${livro}', 'lendo')`)
  await como(ANA, `insert into progressos (leitura_id, data, posicao) values ('${leitura}', '2026-12-26', 142)`)
  await como(ANA, `insert into comentarios (livro_id, leitura_id, pagina, texto) values ('${livro}', '${leitura}', 142, 'oi')`)
}, 60_000)

describe('RLS', () => {
  it('está ligado em todas as tabelas públicas', async () => {
    const r = await db.query<{ relname: string; relrowsecurity: boolean }>(
      `select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'`)
    expect(r.rows.map((t) => t.relname).sort()).toEqual([...TABELAS, ...DO_CLUBE].sort())
    expect(r.rows.every((t) => t.relrowsecurity)).toBe(true)
  })

  it.each(TABELAS)('%s: a dona vê, outra pessoa não vê, não muda e não apaga', async (t) => {
    expect((await como(ANA, `select * from ${t}`)).rows).toHaveLength(1)
    expect((await como(BIA, `select * from ${t}`)).rows).toHaveLength(0)
    expect((await como(BIA, `update ${t} set criado_em = now()`)).affectedRows).toBe(0)
    expect((await como(BIA, `delete from ${t}`)).affectedRows).toBe(0)
  })

  it.each([...TABELAS, ...DO_CLUBE])('%s: sem login não há acesso', async (t) => {
    await expect(como(null, `select * from ${t}`)).rejects.toThrow(/permission denied/)
  })

  it('ninguém grava em nome de outra pessoa nem se pendura nos livros dela', async () => {
    await expect(como(BIA, `insert into livros (titulo, user_id) values ('x', '${ANA}')`)).rejects.toThrow(/row-level security/)
    await expect(como(BIA, `insert into livros (titulo, saga_id) values ('x', '${saga}')`)).rejects.toThrow(/foreign key/)
    await expect(como(BIA, `insert into leituras (livro_id, numero) values ('${livro}', 2)`)).rejects.toThrow(/foreign key/)
    await expect(como(ANA, `update livros set user_id = '${BIA}'`)).rejects.toThrow(/row-level security/)
  })

  it('capas ficam na pasta de cada uma', async () => {
    await como(ANA, `insert into storage.objects (bucket_id, name) values ('capas', '${ANA}/a.jpg')`)
    expect((await como(ANA, `select * from storage.objects`)).rows).toHaveLength(1)
    expect((await como(BIA, `select * from storage.objects`)).rows).toHaveLength(0)
    expect((await como(null, `select * from storage.objects`)).rows).toHaveLength(0)
    await expect(como(BIA, `insert into storage.objects (bucket_id, name) values ('capas', '${ANA}/b.jpg')`)).rejects.toThrow(/row-level security/)
    expect((await db.query(`select public from storage.buckets`)).rows).toEqual([{ public: false }])
  })
})

describe('widget', () => {
  const ler = async (codigo: string | null) => (await como<{ r: { livros: Record<string, unknown>[] } | null }>(null, `select leitura_do_widget(${codigo === null ? 'null' : `'${codigo}'`}) r`)).rows[0]?.r ?? null
  it('com o código certo, sem login, vem só a leitura em andamento', async () => {
    await como(ANA, `update livros set capa_caminho = 'a.jpg'`)
    expect(await ler(CODIGO)).toEqual({ livros: [{ titulo: 'Livro', autores: [], medida: 'pagina', posicao: 142, total: 320, capa: 'abc' }] })
    await como(BIA, `insert into livros (titulo) values ('Da Bia')`)
    await como(BIA, `insert into leituras (livro_id, status) select id, 'lendo' from livros`)
    expect((await ler(CODIGO))!.livros).toHaveLength(1)
  })
  it('código errado, vazio, nulo ou cancelado não recebe nada', async () => {
    for (const c of ['b2'.repeat(20), '', '%', null]) expect(await ler(c)).toBeNull()
    await como(BIA, `insert into widgets (codigo) values ('${'c3'.repeat(20)}')`)
    expect((await ler('c3'.repeat(20)))!.livros.map((l) => l.titulo)).toEqual(['Da Bia'])
    await como(BIA, `delete from widgets`)
    expect(await ler('c3'.repeat(20))).toBeNull()
  })
  it('vale o progresso do dia mais recente, e livro pausado sai', async () => {
    const extra = await criar(ANA, `insert into progressos (leitura_id, data, posicao) values ('${leitura}', '2026-12-20', 60)`)
    expect((await ler(CODIGO))!.livros[0].posicao).toBe(142)
    await como(ANA, `delete from progressos where id = '${extra}'`)
    await como(ANA, `update leituras set status = 'pausado'`)
    expect(await ler(CODIGO)).toEqual({ livros: [] })
    await como(ANA, `update leituras set status = 'lendo'`)
  })
  it('código fraco é recusado', async () => {
    await expect(como(BIA, `insert into widgets (codigo) values ('1234')`)).rejects.toThrow(/check constraint/)
  })
})

describe('clube do livro', () => {
  const HOJE = 'current_date'
  const rpc = async (uid: string | null, chamada: string) => (await como<{ r: string }>(uid, `select ${chamada} r`)).rows[0].r
  const indicar = (uid: string, titulo: string) => como(uid, `insert into clube_livros (clube_id, titulo) select id, '${titulo}' from clubes returning id`).then((r) => r.rows[0].id as string)
  const estante = async (uid: string) => (await como<{ titulo: string; situacao: string; user_id: string | null }>(uid, `select titulo, situacao, user_id from clube_livros order by titulo`)).rows
  let clube: string, convite: string
  beforeAll(async () => {
    clube = await rpc(ANA, `criar_clube('  Clube da Ana ')`)
    convite = (await como<{ convite: string }>(ANA, `select convite from clubes`)).rows[0].convite
  })

  it('só entra com o convite certo, e o código aceita traço e minúsculas', async () => {
    expect(convite).toMatch(/^[0-9A-F]{10}$/)
    for (const t of DO_CLUBE) expect((await como(BIA, `select * from ${t}`)).rows).toHaveLength(0)
    for (const c of ['', '%', '0000000000']) await expect(rpc(BIA, `entrar_no_clube('${c}')`)).rejects.toThrow('convite_invalido')
    await expect(rpc(BIA, 'entrar_no_clube(null)')).rejects.toThrow('convite_invalido')
    await expect(rpc(null, `entrar_no_clube('${convite}')`)).rejects.toThrow(/permission denied/)
    await expect(como(BIA, `insert into clube_membros (clube_id, user_id) values ('${clube}', '${BIA}')`)).rejects.toThrow(/permission denied/)
    expect(await rpc(BIA, `entrar_no_clube('${convite.slice(0, 5).toLowerCase()} - ${convite.slice(5)}')`)).toBe(clube)
    expect(await rpc(BIA, `entrar_no_clube('${convite}')`)).toBe(clube)
    expect((await como(BIA, `select nome from clubes`)).rows).toEqual([{ nome: 'Clube da Ana' }])
    expect((await como(BIA, `select * from clube_membros`)).rows).toHaveLength(2)
    await expect(rpc(BIA, `criar_clube('Outro')`)).rejects.toThrow('ja_tem_clube')
  })
  it('entrar no clube não abre o diário de ninguém', async () => {
    for (const t of ['livros', 'leituras', 'comentarios', 'perfis']) expect((await como(BIA, `select * from ${t} where ${t === 'perfis' ? 'id' : 'user_id'} = '${ANA}'`)).rows).toHaveLength(0)
  })
  it('o nome do perfil acompanha no clube', async () => {
    await como(BIA, `insert into perfis (nome) values ('Bia')`)
    await como(ANA, `update perfis set nome = 'Aninha'`)
    expect((await como(ANA, `select nome from clube_membros order by nome`)).rows).toEqual([{ nome: 'Aninha' }, { nome: 'Bia' }])
    await expect(como(BIA, `update clube_membros set nome = 'x'`)).rejects.toThrow(/permission denied/)
  })
  it('sem indicações não há sorteio', async () => {
    await expect(rpc(ANA, `sortear_no_clube(${HOJE})`)).rejects.toThrow('sem_indicacoes')
  })
  it('as duas indicam e veem tudo; cada uma tira só o que indicou', async () => {
    const a = await indicar(ANA, 'Livro A')
    await indicar(BIA, 'Livro B')
    expect(await estante(ANA)).toEqual(await estante(BIA))
    expect(await estante(LIA)).toEqual([])
    expect((await como(BIA, `delete from clube_livros where id = '${a}'`)).affectedRows).toBe(0)
    await expect(como(BIA, `insert into clube_livros (clube_id, titulo, user_id) values ('${clube}', 'x', '${ANA}')`)).rejects.toThrow(/row-level security/)
    await expect(como(BIA, `insert into clube_livros (clube_id, titulo, situacao) values ('${clube}', 'x', 'lendo')`)).rejects.toThrow(/row-level security/)
    await expect(como(LIA, `insert into clube_livros (clube_id, titulo) values ('${clube}', 'x')`)).rejects.toThrow(/row-level security/)
    await expect(como(BIA, `update clube_livros set titulo = 'x'`)).rejects.toThrow(/permission denied/)
    await expect(como(BIA, `insert into clube_livros (clube_id, titulo, capa_caminho) values ('${clube}', 'x', '${ANA}/a.jpg')`)).rejects.toThrow(/check constraint/)
  })
  it('o sorteio escolhe um só, igual para as duas, e pode ser desfeito', async () => {
    const saiu = await rpc(ANA, `sortear_no_clube('2020-01-01')`)
    expect(await rpc(BIA, `sortear_no_clube(${HOJE})`)).toBe(saiu)
    const [l] = (await como<{ id: string; certo: boolean }>(BIA, `select id, sorteado_em = current_date certo from clube_livros where situacao = 'lendo'`)).rows
    expect(l).toEqual({ id: saiu, certo: true })
    const outro = (await como<{ id: string }>(ANA, `select id from clube_livros where situacao = 'indicado'`)).rows[0].id
    await expect(rpc(ANA, `mover_no_clube('${outro}', 'lendo', ${HOJE})`)).rejects.toThrow('ja_tem_leitura')
    await rpc(BIA, `mover_no_clube('${saiu}', 'lido', ${HOJE})`)
    expect((await como(ANA, `select lido_em = current_date ok from clube_livros where id = '${saiu}'`)).rows).toEqual([{ ok: true }])
    await rpc(BIA, `mover_no_clube('${saiu}', 'lendo', ${HOJE})`)
    expect((await como(ANA, `select lido_em from clube_livros where id = '${saiu}'`)).rows).toEqual([{ lido_em: null }])
    await rpc(BIA, `mover_no_clube('${saiu}', 'indicado', ${HOJE})`)
    expect((await estante(ANA)).every((x) => x.situacao === 'indicado')).toBe(true)
    await expect(rpc(BIA, `mover_no_clube('${saiu}', 'qualquer', ${HOJE})`)).rejects.toThrow(/check constraint/)
  })
  it('quem é de fora não sorteia nem mexe, e os sorteios variam', async () => {
    const id = (await como<{ id: string }>(ANA, `select id from clube_livros limit 1`)).rows[0].id
    await expect(rpc(LIA, `mover_no_clube('${id}', 'lido', ${HOJE})`)).rejects.toThrow('livro_sumiu')
    await expect(rpc(LIA, `sortear_no_clube(${HOJE})`)).rejects.toThrow('sem_indicacoes')
    const sairam = new Set<string>()
    for (let i = 0; i < 40; i++) {
      const s = await rpc(ANA, `sortear_no_clube(${HOJE})`)
      sairam.add(s)
      await rpc(ANA, `mover_no_clube('${s}', 'indicado', ${HOJE})`)
    }
    expect(sairam.size).toBe(2)
  })
  it('capas do clube: as duas veem, cada uma envia na sua pasta, a de fora não vê', async () => {
    const enviar = (uid: string, nome: string) => como(uid, `insert into storage.objects (bucket_id, name) values ('capas', '${nome}')`)
    await enviar(ANA, `clube/${clube}/${ANA}/c.jpg`)
    const ver = async (uid: string) => (await como(uid, `select name from storage.objects where name like 'clube/%'`)).rows.length
    expect([await ver(ANA), await ver(BIA), await ver(LIA)]).toEqual([1, 1, 0])
    await expect(enviar(BIA, `clube/${clube}/${ANA}/d.jpg`)).rejects.toThrow(/row-level security/)
    await expect(enviar(LIA, `clube/${clube}/${LIA}/d.jpg`)).rejects.toThrow(/row-level security/)
    expect((await como(BIA, `delete from storage.objects where name like 'clube/%'`)).affectedRows).toBe(0)
  })
  it('mostra só a página do livro do clube, e só de quem quer mostrar', async () => {
    const paginas = async (uid: string) => (await como(uid, `select * from paginas_do_clube() order by user_id`)).rows
    const id = await indicar(BIA, 'Úrsula: a história!')
    const daAna = await criar(ANA, `insert into livros (titulo, total_paginas) values ('ursula a HISTORIA', 200)`)
    const lendo = await criar(ANA, `insert into leituras (livro_id, status) values ('${daAna}', 'quero_ler')`)
    await como(ANA, `insert into progressos (leitura_id, data, posicao) values ('${lendo}', '2027-01-02', 80), ('${lendo}', '2027-01-01', 30)`)
    expect(await paginas(BIA)).toEqual([]) // o clube ainda não está lendo
    await rpc(ANA, `mover_no_clube('${id}', 'lendo', ${HOJE})`)
    expect(await paginas(BIA)).toEqual([]) // "quero ler" não é contado
    await como(ANA, `update leituras set status = 'lendo' where id = '${lendo}'`)
    const ponto = { user_id: ANA, terminou: false, medida: 'pagina', posicao: '80.00', total: 200, paginas: 200 }
    expect(await paginas(BIA)).toEqual([ponto])
    await como(ANA, `update leituras set status = 'abandonado' where id = '${lendo}'`)
    expect(await paginas(BIA)).toEqual([ponto])
    expect(await paginas(LIA)).toEqual([])
    await expect(paginas(null as never)).rejects.toThrow(/permission denied/)
    expect((await como(BIA, `select * from progressos where user_id = '${ANA}'`)).rows).toEqual([])
    // Esconder: só eu mudo a minha escolha
    expect((await como(BIA, `update clube_membros set mostra_pagina = false where user_id = '${ANA}'`)).affectedRows).toBe(0)
    await como(ANA, `update clube_membros set mostra_pagina = false where user_id = '${ANA}'`)
    expect(await paginas(BIA)).toEqual([])
    await como(ANA, `update clube_membros set mostra_pagina = true where user_id = '${ANA}'`)
    // Releitura: vale a mais nova, e um segundo livro igual em andamento passa na frente
    await como(ANA, `insert into leituras (livro_id, numero, status, medida, posicao_inicial, data_fim) values ('${daAna}', 2, 'concluido', 'porcentagem', 100, '2027-02-01')`)
    expect(await paginas(BIA)).toMatchObject([{ terminou: true, medida: 'porcentagem', total: 100, paginas: 200 }])
    await como(ANA, `delete from livros where id = '${daAna}'`)
    await rpc(ANA, `mover_no_clube('${id}', 'indicado', ${HOJE})`)
    await como(BIA, `delete from clube_livros where id = '${id}'`)
  })
  it('acha o mesmo título que o app acharia', async () => {
    for (const t of ['Úrsula', ' O Coração!  das Trevas ', 'São Bernardo – edição nº 2', '!!!', 'Ação', 'Ünïcode ñ', 'L’Étranger'])
      expect((await db.query<{ r: string }>('select privado.simplificar($1) r', [t])).rows[0].r).toBe(simplificar(t))
    await expect(como(BIA, `select privado.simplificar('x')`)).rejects.toThrow(/permission denied/)
  })
  it('quem sai leva o que não foi sorteado; o último que sai fecha o clube', async () => {
    const b = (await como<{ id: string }>(BIA, `select id from clube_livros where user_id = '${BIA}'`)).rows[0].id
    await indicar(BIA, 'Livro C')
    await rpc(BIA, `mover_no_clube('${b}', 'lido', ${HOJE})`)
    expect((await como(BIA, `delete from clube_membros`)).affectedRows).toBe(1)
    expect(await estante(BIA)).toEqual([])
    expect(await estante(ANA)).toEqual([{ titulo: 'Livro A', situacao: 'indicado', user_id: ANA }, { titulo: 'Livro B', situacao: 'lido', user_id: null }])
    await rpc(ANA, `mover_no_clube('${b}', 'indicado', ${HOJE})`)
    expect((await como(ANA, `delete from clube_livros where id = '${b}'`)).affectedRows).toBe(1)
    await como(ANA, `delete from clube_membros`)
    for (const t of DO_CLUBE) expect((await db.query(`select * from ${t}`)).rows).toHaveLength(0)
  })
  it('apagar a conta também limpa o clube', async () => {
    await rpc(LIA, `criar_clube('Da Lia')`)
    await indicar(LIA, 'Livro L')
    await db.exec(`delete from auth.users where id = '${LIA}'`)
    for (const t of DO_CLUBE) expect((await db.query(`select * from ${t}`)).rows).toHaveLength(0)
  })
})

describe('regras dos dados', () => {
  const progresso = (p: number) => como(ANA, `insert into progressos (leitura_id, data, posicao) values ('${leitura}', '2026-12-27', ${p})`)
  it('recusa página negativa ou maior que o total', async () => {
    await expect(progresso(-1)).rejects.toThrow()
    await expect(progresso(321)).rejects.toThrow(/passa do total/)
    await expect(progresso(320)).resolves.toBeTruthy()
  })
  it('nota só de meia em meia estrela, de 0,5 a 5', async () => {
    for (const n of [0, 0.3, 4.2, 5.5]) await expect(como(ANA, `update leituras set nota = ${n}`)).rejects.toThrow()
    for (const n of [0.5, 4.5, 5]) await expect(como(ANA, `update leituras set nota = ${n}`)).resolves.toBeTruthy()
  })
  it('não termina antes de começar, nem conclui sem data', async () => {
    await expect(como(ANA, `update leituras set data_inicio = '2027-01-02', data_fim = '2027-01-01'`)).rejects.toThrow()
    await expect(como(ANA, `update leituras set status = 'concluido', data_fim = null`)).rejects.toThrow()
  })
  it('apagar a saga mantém o livro; apagar o livro leva leituras e comentários', async () => {
    await como(ANA, `delete from sagas`)
    expect((await como(ANA, `select saga_id, user_id from livros`)).rows).toEqual([{ saga_id: null, user_id: ANA }])
    await como(ANA, `delete from livros`)
    for (const t of ['leituras', 'progressos', 'comentarios']) expect((await como(ANA, `select * from ${t}`)).rows).toHaveLength(0)
  })
})
