-- Entrelinhas · estrutura do banco
-- Cole este arquivo inteiro no SQL Editor do Supabase e clique em Run, uma única vez.
-- Tudo roda junto: se algo falhar, nada é criado pela metade.

begin;

-- ───────────── Tabelas ─────────────

create table public.perfis (
  id            uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  nome          text not null default '' check (char_length(nome) <= 60),
  tema          text not null default 'auto' check (tema in ('claro', 'escuro', 'auto')),
  fuso          text not null default 'America/Sao_Paulo',
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table public.metas (
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ano           int  not null check (ano between 2000 and 2200),
  livros        int  check (livros between 1 and 5000),
  paginas       int  check (paginas between 1 and 5000000),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  primary key (user_id, ano)
);

create table public.sagas (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nome          text not null check (btrim(nome) <> ''),
  total_volumes int  check (total_volumes > 0),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (id, user_id)
);

create table public.livros (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  titulo        text not null check (btrim(titulo) <> ''),
  autores       text[] not null default '{}',
  tipo          text not null default 'livro' check (tipo in ('livro', 'ebook', 'hq', 'manga', 'audiobook')),
  capa_caminho  text,                              -- arquivo na pasta "capas"
  total_paginas int check (total_paginas > 0),
  duracao_min   int check (duracao_min > 0),       -- audiobook
  genero        text,
  editora       text,
  idioma        text,
  isbn          text,
  sinopse       text,
  saga_id       uuid,
  volume        numeric(6,1) check (volume >= 0),  -- aceita volume 1,5
  origem        text not null default 'manual' check (origem in ('manual', 'google', 'openlibrary')),
  origem_id     text,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (id, user_id),
  -- user_id na chave: impede ligar um livro à saga de outra pessoa
  foreign key (saga_id, user_id) references public.sagas (id, user_id) on delete set null (saga_id)
);

-- Cada vez que um livro é lido. Releitura = nova linha.
create table public.leituras (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  livro_id        uuid not null,
  numero          int  not null default 1 check (numero > 0),
  status          text not null default 'quero_ler'
                  check (status in ('quero_ler', 'lendo', 'pausado', 'concluido', 'abandonado')),
  medida          text not null default 'pagina' check (medida in ('pagina', 'porcentagem', 'tempo')),
  posicao_inicial numeric(8,2) not null default 0 check (posicao_inicial >= 0), -- onde já estava ao cadastrar
  data_inicio     date,
  data_fim        date,
  nota            numeric(2,1) check (nota between 0.5 and 5 and nota * 2 = trunc(nota * 2)),
  resenha         text,
  recomenda       boolean,
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now(),
  unique (livro_id, numero),
  unique (id, user_id),
  unique (id, livro_id, user_id),
  foreign key (livro_id, user_id) references public.livros (id, user_id) on delete cascade,
  check (data_fim >= data_inicio),
  check (status <> 'concluido' or data_fim is not null)
);

create table public.progressos (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  leitura_id    uuid not null,
  data          date not null,
  posicao       numeric(8,2) not null check (posicao >= 0), -- na medida da leitura
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  foreign key (leitura_id, user_id) references public.leituras (id, user_id) on delete cascade
);

create table public.comentarios (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  livro_id      uuid not null,
  leitura_id    uuid,
  pagina        int check (pagina >= 0),
  porcentagem   numeric(5,2) check (porcentagem between 0 and 100),
  tipo          text not null default 'comentario' check (tipo in ('comentario', 'citacao', 'teoria', 'personagem')),
  texto         text not null check (btrim(texto) <> ''),
  reacao        text check (reacao in ('amei', 'chorei', 'choque', 'raiva', 'rindo')),
  favorito      boolean not null default false,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  foreign key (livro_id, user_id) references public.livros (id, user_id) on delete cascade,
  foreign key (leitura_id, livro_id, user_id)
    references public.leituras (id, livro_id, user_id) on delete set null (leitura_id)
);

create index on public.sagas (user_id);
create index on public.livros (user_id);
create index on public.livros (saga_id, user_id);
create index on public.leituras (user_id, status);
create index on public.progressos (leitura_id, data);
create index on public.progressos (user_id, data);
create index on public.comentarios (livro_id, pagina);
create index on public.comentarios (leitura_id);
create index on public.comentarios (user_id, criado_em desc);

-- ───────────── Regras automáticas ─────────────

create function public.marcar_atualizacao() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.atualizado_em := now();
  return new;
end $$;

-- Não deixa registrar progresso além do fim do livro.
create function public.validar_progresso() returns trigger
language plpgsql set search_path = '' as $$
declare
  limite numeric;
begin
  select case le.medida
           when 'pagina' then li.total_paginas
           when 'tempo'  then li.duracao_min
           else 100
         end
    into limite
    from public.leituras le
    join public.livros li on li.id = le.livro_id
   where le.id = new.leitura_id;

  if new.posicao > limite then
    raise exception 'O progresso (%) passa do total (%)', new.posicao, limite using errcode = '23514';
  end if;
  return new;
end $$;

create trigger validar before insert or update on public.progressos
  for each row execute function public.validar_progresso();

-- ───────────── Segurança: cada pessoa só acessa o que é seu ─────────────

-- Escrito tabela por tabela para o SQL Editor reconhecer que a proteção está ligada.
alter table public.perfis enable row level security;
alter table public.metas enable row level security;
alter table public.sagas enable row level security;
alter table public.livros enable row level security;
alter table public.leituras enable row level security;
alter table public.progressos enable row level security;
alter table public.comentarios enable row level security;

do $$
declare
  t text;
  dono text;
begin
  foreach t in array array['perfis', 'metas', 'sagas', 'livros', 'leituras', 'progressos', 'comentarios'] loop
    dono := case t when 'perfis' then 'id' else 'user_id' end;
    execute format('create trigger marcar before update on public.%I
                    for each row execute function public.marcar_atualizacao()', t);
    execute format('create policy "somente a dona" on public.%I for all to authenticated
                    using ((select auth.uid()) = %I) with check ((select auth.uid()) = %I)', t, dono, dono);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- ───────────── Capas: pasta privada, uma subpasta por pessoa ─────────────

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('capas', 'capas', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy "capas: ver as minhas" on storage.objects for select to authenticated
  using (bucket_id = 'capas' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "capas: enviar as minhas" on storage.objects for insert to authenticated
  with check (bucket_id = 'capas' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "capas: trocar as minhas" on storage.objects for update to authenticated
  using (bucket_id = 'capas' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'capas' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "capas: apagar as minhas" on storage.objects for delete to authenticated
  using (bucket_id = 'capas' and (storage.foldername(name))[1] = (select auth.uid())::text);

commit;
