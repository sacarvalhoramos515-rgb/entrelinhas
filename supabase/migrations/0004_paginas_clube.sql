-- Entrelinhas · em que página cada uma está no livro do clube
-- Cole este arquivo inteiro no SQL Editor do Supabase e clique em Run, uma única vez, depois do 0003_clube.sql.

begin;

-- Cada uma decide se mostra a própria página.
alter table public.clube_membros add column mostra_pagina boolean not null default true;
grant update (mostra_pagina) on public.clube_membros to authenticated;
create policy "clube: mostrar a minha página" on public.clube_membros for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Igual a "simplificar" em api/_livros.js: sem acento, maiúsculas nem pontuação.
create function privado.simplificar(t text) returns text
language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(lower(regexp_replace(normalize(t, NFD), '[\u0300-\u036f]', '', 'g')), '[^a-z0-9]+', ' ', 'g'))
$$;
revoke all on function privado.simplificar(text) from public, anon, authenticated;

-- Só o livro que o clube está lendo, só o ponto em que a pessoa está, e só de quem aceita mostrar.
-- Quem não aparece no resultado ainda não começou. Pausa e abandono não são contados ao clube.
create function public.paginas_do_clube()
returns table (user_id uuid, terminou boolean, medida text, posicao numeric, total int, paginas int)
language sql stable security definer set search_path = '' as $$
  select m.user_id, l.*
    from public.clube_livros c
    join public.clube_membros m on m.clube_id = c.clube_id and m.mostra_pagina
   cross join lateral (
      select le.status = 'concluido', le.medida, coalesce(pr.posicao, le.posicao_inicial),
             case le.medida when 'pagina' then li.total_paginas when 'tempo' then li.duracao_min else 100 end,
             li.total_paginas
        from public.livros li
        join lateral (select * from public.leituras x where x.livro_id = li.id order by x.numero desc limit 1) le on true
        left join lateral (
          select p.posicao from public.progressos p where p.leitura_id = le.id order by p.data desc, p.criado_em desc limit 1
        ) pr on true
       where li.user_id = m.user_id and le.status <> 'quero_ler'
         and privado.simplificar(li.titulo) = privado.simplificar(c.titulo) and privado.simplificar(c.titulo) <> ''
       order by le.status = 'lendo' desc, li.criado_em limit 1
   ) l
   where c.clube_id = privado.meu_clube() and c.situacao = 'lendo'
$$;
revoke all on function public.paginas_do_clube() from public, anon, authenticated;
grant execute on function public.paginas_do_clube() to authenticated;

commit;
