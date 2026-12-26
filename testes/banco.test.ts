// Roda a migração real num Postgres em memória e tenta furar a segurança.
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'

const ANA = '11111111-1111-1111-1111-111111111111'
const BIA = '22222222-2222-2222-2222-222222222222'
const TABELAS = ['perfis', 'metas', 'sagas', 'livros', 'leituras', 'progressos', 'comentarios']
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
  insert into auth.users values ('${ANA}'), ('${BIA}');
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
  await como(ANA, `insert into perfis (nome) values ('Ana')`)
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
    expect(r.rows.map((t) => t.relname).sort()).toEqual([...TABELAS].sort())
    expect(r.rows.every((t) => t.relrowsecurity)).toBe(true)
  })

  it.each(TABELAS)('%s: a dona vê, outra pessoa não vê, não muda e não apaga', async (t) => {
    expect((await como(ANA, `select * from ${t}`)).rows).toHaveLength(1)
    expect((await como(BIA, `select * from ${t}`)).rows).toHaveLength(0)
    expect((await como(BIA, `update ${t} set criado_em = now()`)).affectedRows).toBe(0)
    expect((await como(BIA, `delete from ${t}`)).affectedRows).toBe(0)
  })

  it.each(TABELAS)('%s: sem login não há acesso', async (t) => {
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
