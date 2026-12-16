-- =============================================================
-- SICOBI · Permisos para Edge Functions y rol "superadmin"
-- =============================================================

-- -------------------------------------------------------------
-- 1. service_role (Edge Functions con la secret key)
--    El proyecto no da acceso automático a las tablas nuevas, así que
--    se concede explícitamente, también para las tablas futuras.
-- -------------------------------------------------------------
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;

-- -------------------------------------------------------------
-- 2. Rol superadmin: todo lo del admin y, además, es el único que
--    puede gestionar a otros superadmin.
-- -------------------------------------------------------------
alter table public.perfiles drop constraint perfiles_rol_check;
alter table public.perfiles
  add constraint perfiles_rol_check check (rol in ('superadmin', 'admin', 'usuario', 'consulta'));

create or replace function public.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
    where id = (select auth.uid()) and rol in ('superadmin', 'admin') and activo
  );
$$;

create or replace function public.puede_editar()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
    where id = (select auth.uid()) and rol in ('superadmin', 'admin', 'usuario') and activo
  );
$$;

