-- Entrelinhas · widget do iPhone
-- Cole este arquivo inteiro no SQL Editor do Supabase e clique em Run, uma única vez.

begin;

-- Uma linha por pessoa, só para quem liga o widget em Ajustes.
create table public.widgets (
  user_id       uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  codigo        text not null unique check (codigo ~ '^[0-9a-f]{40}$'),
  capas         jsonb not null default '{}' check (length(capas::text) < 400000), -- miniaturas do que está sendo lido
  criado_em     timestamptz not null default now()
);

alter table public.widgets enable row level security;
create policy "somente a dona" on public.widgets for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.widgets from anon, authenticated;
grant select, insert, update, delete on public.widgets to authenticated;

-- O widget não faz login: mostra o código e recebe só as leituras em andamento. Código errado não recebe nada.
create function public.leitura_do_widget(p_codigo text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('livros', coalesce((
    select jsonb_agg(l.dados order by l.quando desc)
      from (
        select coalesce(pr.criado_em, le.criado_em) as quando,
               jsonb_build_object(
                 'titulo', li.titulo, 'autores', li.autores, 'medida', le.medida,
                 'posicao', coalesce(pr.posicao, le.posicao_inicial),
                 'total', case le.medida when 'pagina' then li.total_paginas when 'tempo' then li.duracao_min else 100 end,
                 'capa', w.capas ->> li.capa_caminho) as dados
          from public.leituras le
          join public.livros li on li.id = le.livro_id
          left join lateral (
            select p.posicao, p.criado_em from public.progressos p
             where p.leitura_id = le.id order by p.data desc, p.criado_em desc limit 1
          ) pr on true
         where le.user_id = w.user_id and le.status = 'lendo'
           and not exists (select 1 from public.leituras n where n.livro_id = le.livro_id and n.numero > le.numero)
         order by 1 desc limit 3
      ) l), '[]'::jsonb))
    from public.widgets w
   where w.codigo = p_codigo
$$;
revoke all on function public.leitura_do_widget(text) from public, anon, authenticated;
grant execute on function public.leitura_do_widget(text) to anon, authenticated;

commit;
