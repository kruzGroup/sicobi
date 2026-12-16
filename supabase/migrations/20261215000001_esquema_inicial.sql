-- =============================================================
-- SICOBI · Control de Bienes · Esquema inicial
-- Ejecutar en Supabase: SQL Editor → New query → pegar → Run
-- =============================================================

-- -------------------------------------------------------------
-- Utilidad: mantener updated_at al día
-- -------------------------------------------------------------
create or replace function public.actualizar_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -------------------------------------------------------------
-- Perfiles de usuario (uno por cada usuario de Supabase Auth)
-- -------------------------------------------------------------
create table public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null,
  rol text not null default 'usuario' check (rol in ('admin', 'usuario')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Crea el perfil automáticamente al registrar un usuario
create or replace function public.crear_perfil_de_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfiles (id, nombre)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'nombre', new.email));
  return new;
end;
$$;

create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function public.crear_perfil_de_usuario();

-- ¿El usuario actual es administrador?
create or replace function public.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
    where id = (select auth.uid()) and rol = 'admin'
  );
$$;

revoke execute on function public.es_admin() from public, anon;
grant execute on function public.es_admin() to authenticated;

-- -------------------------------------------------------------
-- Catálogos
-- -------------------------------------------------------------
create table public.departamentos (
  id bigint generated always as identity primary key,
  codigo text not null unique check (char_length(codigo) <= 10),
  nombre text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categorias (
  id bigint generated always as identity primary key,
  codigo text not null unique check (char_length(codigo) <= 10),
  nombre text not null,
  vida_util_anios smallint check (vida_util_anios > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.empleados (
  id bigint generated always as identity primary key,
  nombre text not null,
  cargo text,
  departamento_id bigint references public.departamentos (id) on delete set null,
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index empleados_departamento_id_idx on public.empleados (departamento_id);

-- -------------------------------------------------------------
-- Bienes
-- -------------------------------------------------------------
create table public.bienes (
  id bigint generated always as identity primary key,
  codigo text not null unique check (char_length(codigo) <= 40),
  descripcion text not null,
  categoria_id bigint not null references public.categorias (id) on delete restrict,
  departamento_id bigint not null references public.departamentos (id) on delete restrict,
  empleado_id bigint references public.empleados (id) on delete set null,
  marca text,
  modelo text,
  serie text,
  ubicacion text,
  fecha_adquisicion date,
  valor_adquisicion numeric(12, 2) not null default 0 check (valor_adquisicion >= 0),
  fuente_financiamiento text,
  estado text not null default 'bueno'
    check (estado in ('bueno', 'regular', 'malo', 'en_reparacion', 'descargado')),
  observaciones text,
  foto_path text,
  fecha_descargo date,
  motivo_descargo text,
  verificado_at timestamptz,
  verificado_por uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index bienes_categoria_id_idx on public.bienes (categoria_id);
create index bienes_departamento_id_idx on public.bienes (departamento_id);
create index bienes_empleado_id_idx on public.bienes (empleado_id);
create index bienes_serie_idx on public.bienes (serie);
create index bienes_estado_idx on public.bienes (estado);

-- -------------------------------------------------------------
-- Triggers de updated_at
-- -------------------------------------------------------------
create trigger perfiles_updated_at before update on public.perfiles
  for each row execute function public.actualizar_updated_at();
create trigger departamentos_updated_at before update on public.departamentos
  for each row execute function public.actualizar_updated_at();
create trigger categorias_updated_at before update on public.categorias
  for each row execute function public.actualizar_updated_at();
create trigger empleados_updated_at before update on public.empleados
  for each row execute function public.actualizar_updated_at();
create trigger bienes_updated_at before update on public.bienes
  for each row execute function public.actualizar_updated_at();

-- -------------------------------------------------------------
-- Permisos de la Data API: solo usuarios con sesión iniciada
-- (el rol "anon" no recibe ningún permiso)
-- -------------------------------------------------------------
grant select, update on public.perfiles to authenticated;
grant select, insert, update, delete on public.departamentos to authenticated;
grant select, insert, update, delete on public.categorias to authenticated;
grant select, insert, update, delete on public.empleados to authenticated;
grant select, insert, update, delete on public.bienes to authenticated;

-- -------------------------------------------------------------
-- Row Level Security
-- -------------------------------------------------------------
alter table public.perfiles enable row level security;
alter table public.departamentos enable row level security;
alter table public.categorias enable row level security;
alter table public.empleados enable row level security;
alter table public.bienes enable row level security;

-- Perfiles: cada quien ve el suyo; el admin ve y edita todos
create policy "perfiles: ver el propio o admin" on public.perfiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.es_admin()));

create policy "perfiles: solo admin edita" on public.perfiles
  for update to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));

-- Catálogos: todos los usuarios leen; solo el admin modifica
create policy "departamentos: leer" on public.departamentos
  for select to authenticated using (true);
create policy "departamentos: admin crea" on public.departamentos
  for insert to authenticated with check ((select public.es_admin()));
create policy "departamentos: admin edita" on public.departamentos
  for update to authenticated using ((select public.es_admin())) with check ((select public.es_admin()));
create policy "departamentos: admin borra" on public.departamentos
  for delete to authenticated using ((select public.es_admin()));

create policy "categorias: leer" on public.categorias
  for select to authenticated using (true);
create policy "categorias: admin crea" on public.categorias
  for insert to authenticated with check ((select public.es_admin()));
create policy "categorias: admin edita" on public.categorias
  for update to authenticated using ((select public.es_admin())) with check ((select public.es_admin()));
create policy "categorias: admin borra" on public.categorias
  for delete to authenticated using ((select public.es_admin()));

create policy "empleados: leer" on public.empleados
  for select to authenticated using (true);
create policy "empleados: admin crea" on public.empleados
  for insert to authenticated with check ((select public.es_admin()));
create policy "empleados: admin edita" on public.empleados
  for update to authenticated using ((select public.es_admin())) with check ((select public.es_admin()));
create policy "empleados: admin borra" on public.empleados
  for delete to authenticated using ((select public.es_admin()));

-- Bienes: todos leen, registran y actualizan; solo el admin borra
create policy "bienes: leer" on public.bienes
  for select to authenticated using (true);
create policy "bienes: crear" on public.bienes
  for insert to authenticated with check (true);
create policy "bienes: editar" on public.bienes
  for update to authenticated using (true) with check (true);
create policy "bienes: admin borra" on public.bienes
  for delete to authenticated using ((select public.es_admin()));
