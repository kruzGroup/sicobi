-- =============================================================
-- SICOBI · Código sugerido para un bien nuevo
-- Prefijo de parametros.prefijo_codigo + el siguiente número, con 4 cifras
-- (SIC-0001, SIC-0002…). Es solo una sugerencia: la columna codigo es
-- única, así que si dos personas registran a la vez, la segunda recibe
-- un aviso y vuelve a pedir el código.
-- =============================================================

create or replace function public.siguiente_codigo_bien()
returns text
language sql
stable
set search_path = ''
as $$
  with prefijo as (
    select coalesce((select valor from public.parametros where clave = 'prefijo_codigo'), '') as p
  )
  select prefijo.p || lpad(
    (coalesce(max(nullif(regexp_replace(substr(b.codigo, char_length(prefijo.p) + 1), '\D', '', 'g'), '')::bigint), 0) + 1)::text,
    4, '0')
  from prefijo
  left join public.bienes b on left(b.codigo, char_length(prefijo.p)) = prefijo.p
  group by prefijo.p;
$$;

revoke execute on function public.siguiente_codigo_bien() from public, anon;
grant execute on function public.siguiente_codigo_bien() to authenticated, service_role;
