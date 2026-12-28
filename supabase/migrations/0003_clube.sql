-- Entrelinhas · clube do livro
-- Cole este arquivo inteiro no SQL Editor do Supabase e clique em Run, uma única vez.

begin;

-- Funções internas moram aqui: esta pasta não fica exposta na internet.
create schema privado;
revoke all on schema privado from public;
grant usage on schema privado to authenticated;

create table public.clubes (
  id            uuid primary key default gen_random_uuid(),
  nome          text not null check (btrim(nome) <> '' and char_length(nome) <= 60),
  convite       text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Cada pessoa participa de um clube por vez.
create table public.clube_membros (
  clube_id  uuid not null references public.clubes (id) on delete cascade,
  user_id   uuid not null unique references auth.users (id) on delete cascade,
  nome      text not null default '',               -- cópia do nome do perfil, mantida pelo gatilho abaixo
  entrou_em timestamptz not null default now(),
  primary key (clube_id, user_id)
);

create table public.clube_livros (
  id            uuid primary key default gen_random_uuid(),
  clube_id      uuid not null references public.clubes (id) on delete cascade,
  user_id       uuid default auth.uid() references auth.users (id) on delete set null, -- quem indicou
  situacao      text not null default 'indicado' check (situacao in ('indicado', 'lendo', 'lido')),
  sorteado_em   date,
  lido_em       date,
  titulo        text not null check (btrim(titulo) <> '' and char_length(titulo) <= 300),
  autores       text[] not null default '{}',
  tipo          text not null default 'livro' check (tipo in ('livro', 'hq', 'manga')),
  capa_caminho  text check (capa_caminho like 'clube/' || clube_id || '/%'),
  total_paginas int check (total_paginas > 0),
  genero        text,
  editora       text,
  idioma        text,
  isbn          text,
  sinopse       text check (char_length(sinopse) <= 20000),
  origem        text not null default 'manual' check (origem in ('manual', 'google', 'openlibrary')),
  origem_id     text,
  criado_em     timestamptz not null default now()
);
create index on public.clube_livros (clube_id);
create index on public.clube_livros (user_id);
-- Uma leitura do clube por vez, mesmo que duas pessoas sorteiem juntas.
create unique index um_livro_por_vez on public.clube_livros (clube_id) where situacao = 'lendo';

create trigger marcar before update on public.clubes for each row execute function public.marcar_atualizacao();

-- ───────────── Segurança: só quem está no clube vê o clube ─────────────

create function privado.meu_clube() returns uuid
language sql stable security definer set search_path = '' as $$
  select clube_id from public.clube_membros where user_id = (select auth.uid())
$$;

alter table public.clubes enable row level security;
alter table public.clube_membros enable row level security;
alter table public.clube_livros enable row level security;
revoke all on public.clubes, public.clube_membros, public.clube_livros from anon, authenticated;

grant select, update (nome) on public.clubes to authenticated;
create policy "clube: ver o meu" on public.clubes for select to authenticated using (id = (select privado.meu_clube()));
create policy "clube: mudar o nome" on public.clubes for update to authenticated
  using (id = (select privado.meu_clube())) with check (id = (select privado.meu_clube()));

grant select, delete on public.clube_membros to authenticated;
create policy "clube: ver quem participa" on public.clube_membros for select to authenticated using (clube_id = (select privado.meu_clube()));
create policy "clube: sair" on public.clube_membros for delete to authenticated using (user_id = (select auth.uid()));

grant select, insert, delete on public.clube_livros to authenticated;
create policy "clube: ver a estante" on public.clube_livros for select to authenticated using (clube_id = (select privado.meu_clube()));
create policy "clube: indicar" on public.clube_livros for insert to authenticated
  with check (clube_id = (select privado.meu_clube()) and user_id = (select auth.uid()) and situacao = 'indicado' and sorteado_em is null and lido_em is null);
-- Cada uma tira só o que indicou; o que ficou de quem saiu, qualquer uma tira.
create policy "clube: tirar indicação" on public.clube_livros for delete to authenticated
  using (clube_id = (select privado.meu_clube()) and situacao = 'indicado' and (user_id = (select auth.uid()) or user_id is null));

-- Capas do clube: clube/<clube>/<quem enviou>/<arquivo>. As capas pessoais seguem privadas.
create policy "capas do clube: ver" on storage.objects for select to authenticated
  using (bucket_id = 'capas' and (storage.foldername(name))[1] = 'clube'
    and ((storage.foldername(name))[2] = (select privado.meu_clube())::text or (storage.foldername(name))[3] = (select auth.uid())::text));
create policy "capas do clube: enviar" on storage.objects for insert to authenticated
  with check (bucket_id = 'capas' and (storage.foldername(name))[1] = 'clube'
    and (storage.foldername(name))[2] = (select privado.meu_clube())::text and (storage.foldername(name))[3] = (select auth.uid())::text);
create policy "capas do clube: apagar as minhas" on storage.objects for delete to authenticated
  using (bucket_id = 'capas' and (storage.foldername(name))[1] = 'clube' and (storage.foldername(name))[3] = (select auth.uid())::text);

-- ───────────── Regras automáticas ─────────────

-- Quem sai leva as indicações que ainda não foram sorteadas. Sem ninguém, o clube acaba.
create function privado.ao_sair_do_clube() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.clubes where id = old.clube_id for update;
  delete from public.clube_livros where clube_id = old.clube_id and user_id = old.user_id and situacao = 'indicado';
  update public.clube_livros set user_id = null where clube_id = old.clube_id and user_id = old.user_id;
  if not exists (select 1 from public.clube_membros where clube_id = old.clube_id) then
    delete from public.clubes where id = old.clube_id;
  end if;
  return null;
end $$;
create trigger ao_sair after delete on public.clube_membros for each row execute function privado.ao_sair_do_clube();

create function privado.levar_nome_ao_clube() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.clube_membros set nome = new.nome where user_id = new.id and nome is distinct from new.nome;
  return null;
end $$;
create trigger nome_no_clube after insert or update of nome on public.perfis for each row execute function privado.levar_nome_ao_clube();

-- ───────────── O que o app pode pedir ─────────────

create function public.criar_clube(p_nome text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := auth.uid();
  novo uuid;
begin
  if eu is null then raise exception 'sem_login'; end if;
  if privado.meu_clube() is not null then raise exception 'ja_tem_clube'; end if;
  insert into public.clubes (nome) values (btrim(p_nome)) returning id into novo;
  insert into public.clube_membros (clube_id, user_id, nome)
    values (novo, eu, coalesce((select nome from public.perfis where id = eu), ''));
  return novo;
end $$;

-- Aceita o código com espaço, traço ou minúsculas. Abrir o mesmo convite duas vezes não dá erro.
create function public.entrar_no_clube(p_convite text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := auth.uid();
  atual uuid := privado.meu_clube();
  alvo uuid;
begin
  if eu is null then raise exception 'sem_login'; end if;
  select id into alvo from public.clubes
   where convite = translate(upper(regexp_replace(coalesce(p_convite, ''), '[^0-9A-Za-z]', '', 'g')), 'O', '0') for share;
  if alvo is null then raise exception 'convite_invalido'; end if;
  if atual = alvo then return alvo; end if;
  if atual is not null then raise exception 'ja_tem_clube'; end if;
  insert into public.clube_membros (clube_id, user_id, nome)
    values (alvo, eu, coalesce((select nome from public.perfis where id = eu), ''));
  return alvo;
end $$;

-- O dia vem do aparelho, porque o servidor usa outro fuso. Se vier absurdo, vale o do servidor.
create function privado.dia_valido(p_dia date) returns date
language sql stable set search_path = '' as $$
  select case when abs(p_dia - current_date) <= 1 then p_dia else current_date end
$$;

-- O sorteio é feito aqui, e não no celular: todas veem o mesmo livro. Se alguém já sorteou, devolve o que saiu.
create function public.sortear_no_clube(p_dia date) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  clube uuid := privado.meu_clube();
  saiu uuid;
begin
  perform 1 from public.clubes where id = clube for update;
  select id into saiu from public.clube_livros where clube_id = clube and situacao = 'lendo';
  if saiu is not null then return saiu; end if;
  select id into saiu from public.clube_livros where clube_id = clube and situacao = 'indicado' order by random() limit 1;
  if saiu is null then raise exception 'sem_indicacoes'; end if;
  update public.clube_livros set situacao = 'lendo', sorteado_em = privado.dia_valido(p_dia) where id = saiu;
  return saiu;
end $$;

-- Terminar a leitura, devolver para o sorteio ou desfazer.
create function public.mover_no_clube(p_livro uuid, p_situacao text, p_dia date) returns void
language plpgsql security definer set search_path = '' as $$
declare
  clube uuid := privado.meu_clube();
  dia date := privado.dia_valido(p_dia);
begin
  perform 1 from public.clubes where id = clube for update;
  if p_situacao = 'lendo' and exists (select 1 from public.clube_livros where clube_id = clube and situacao = 'lendo' and id <> p_livro) then
    raise exception 'ja_tem_leitura';
  end if;
  update public.clube_livros
     set situacao = p_situacao,
         sorteado_em = case p_situacao when 'indicado' then null else coalesce(sorteado_em, dia) end,
         lido_em = case p_situacao when 'lido' then coalesce(lido_em, dia) end
   where id = p_livro and clube_id = clube;
  if not found then raise exception 'livro_sumiu'; end if;
end $$;

revoke all on all functions in schema privado from public, anon, authenticated;
grant execute on function privado.meu_clube() to authenticated;
revoke all on function public.criar_clube(text), public.entrar_no_clube(text), public.sortear_no_clube(date), public.mover_no_clube(uuid, text, date) from public, anon, authenticated;
grant execute on function public.criar_clube(text), public.entrar_no_clube(text), public.sortear_no_clube(date), public.mover_no_clube(uuid, text, date) to authenticated;

commit;
