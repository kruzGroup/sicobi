-- =============================================================
-- SICOBI · Gestión de usuarios, rol "consulta" y parámetros
-- =============================================================

-- -------------------------------------------------------------
-- Perfiles: correo, estado activo y rol "consulta"
-- -------------------------------------------------------------
alter table public.perfiles
  add column correo text,
  add column activo boolean not null default true;

update public.perfiles p
set correo = u.email
from auth.users u
where u.id = p.id;

alter table public.perfiles alter column correo set not null;

alter table public.perfiles drop constraint perfiles_rol_check;
alter table public.perfiles
  add constraint perfiles_rol_check check (rol in ('admin', 'usuario', 'consulta'));

create or replace function public.crear_perfil_de_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfiles (id, nombre, correo)
  values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'nombre', ''), new.email), new.email);
  return new;
end;
$$;

-- Mantiene el correo del perfil igual al de Auth
create or replace function public.sincronizar_correo_de_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.perfiles set correo = new.email where id = new.id;
  return new;
end;
$$;

create trigger al_cambiar_correo_de_usuario
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.sincronizar_correo_de_perfil();

-- -------------------------------------------------------------
-- Funciones de permisos
-- -------------------------------------------------------------
create or replace function public.esta_activo()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
    where id = (select auth.uid()) and activo
  );
$$;

create or replace function public.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
    where id = (select auth.uid()) and rol = 'admin' and activo
  );
$$;

-- admin y usuario pueden registrar/editar bienes; consulta solo lee
create or replace function public.puede_editar()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
    where id = (select auth.uid()) and rol in ('admin', 'usuario') and activo
  );
$$;

revoke execute on function public.esta_activo() from public, anon;
revoke execute on function public.puede_editar() from public, anon;
grant execute on function public.esta_activo() to authenticated;
grant execute on function public.puede_editar() to authenticated;

-- -------------------------------------------------------------
-- Perfiles: los cambios solo se hacen desde la Edge Function "usuarios"
-- -------------------------------------------------------------
drop policy "perfiles: solo admin edita" on public.perfiles;
revoke update on public.perfiles from authenticated;

-- -------------------------------------------------------------
-- Lectura: solo usuarios activos
-- -------------------------------------------------------------
drop policy "departamentos: leer" on public.departamentos;
create policy "departamentos: leer" on public.departamentos
  for select to authenticated using ((select public.esta_activo()));

drop policy "categorias: leer" on public.categorias;
create policy "categorias: leer" on public.categorias
  for select to authenticated using ((select public.esta_activo()));

drop policy "empleados: leer" on public.empleados;
create policy "empleados: leer" on public.empleados
  for select to authenticated using ((select public.esta_activo()));

-- -------------------------------------------------------------
-- Bienes: consulta solo lee; usuarios inactivos no ven nada
-- -------------------------------------------------------------
drop policy "bienes: leer" on public.bienes;
drop policy "bienes: crear" on public.bienes;
drop policy "bienes: editar" on public.bienes;

create policy "bienes: leer" on public.bienes
  for select to authenticated using ((select public.esta_activo()));
create policy "bienes: crear" on public.bienes
  for insert to authenticated with check ((select public.puede_editar()));
create policy "bienes: editar" on public.bienes
  for update to authenticated
  using ((select public.puede_editar()))
  with check ((select public.puede_editar()));

-- -------------------------------------------------------------
-- Parámetros generales del sistema
-- -------------------------------------------------------------
create table public.parametros (
  clave text primary key,
  etiqueta text not null,
  valor text not null default '',
  descripcion text,
  orden smallint not null default 0,
  updated_at timestamptz not null default now()
);

create trigger parametros_updated_at before update on public.parametros
  for each row execute function public.actualizar_updated_at();

grant select on public.parametros to authenticated;
grant update (valor) on public.parametros to authenticated;

alter table public.parametros enable row level security;

create policy "parametros: leer" on public.parametros
  for select to authenticated using ((select public.esta_activo()));
create policy "parametros: admin edita" on public.parametros
  for update to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));

insert into public.parametros (clave, etiqueta, valor, descripcion, orden) values
  ('nombre_institucion', 'Nombre de la institución', '', 'Aparece en reportes y en la app.', 1),
  ('prefijo_codigo', 'Prefijo del código de bienes', 'SIC-', 'Se antepone al código de cada bien nuevo.', 2);
