-- =============================================================
-- SICOBI · Catálogo de fuentes de financiamiento
-- Mismo formato que los demás catálogos (name, description, is_active).
-- =============================================================

create table public.fuentes_financiamiento (
  id bigint generated always as identity primary key,
  name text not null unique check (char_length(name) <= 100),
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index fuentes_financiamiento_is_active_idx on public.fuentes_financiamiento (is_active);

create trigger fuentes_financiamiento_updated_at before update on public.fuentes_financiamiento
  for each row execute function public.actualizar_updated_at();

-- -------------------------------------------------------------
-- Permisos de la Data API
-- -------------------------------------------------------------
grant select, insert, update, delete on public.fuentes_financiamiento to authenticated;
grant select, insert, update, delete on public.fuentes_financiamiento to service_role;

-- -------------------------------------------------------------
-- Row Level Security: usuarios activos leen; solo admin modifica
-- -------------------------------------------------------------
alter table public.fuentes_financiamiento enable row level security;

create policy "fuentes_financiamiento: leer" on public.fuentes_financiamiento
  for select to authenticated using ((select public.esta_activo()));
create policy "fuentes_financiamiento: admin crea" on public.fuentes_financiamiento
  for insert to authenticated with check ((select public.es_admin()));
create policy "fuentes_financiamiento: admin edita" on public.fuentes_financiamiento
  for update to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));
create policy "fuentes_financiamiento: admin borra" on public.fuentes_financiamiento
  for delete to authenticated using ((select public.es_admin()));

-- -------------------------------------------------------------
-- Datos iniciales
-- -------------------------------------------------------------
insert into public.fuentes_financiamiento (name, description) values
  ('Fondos propios', 'Bienes adquiridos con ingresos propios de la municipalidad.'),
  ('FODES', 'Fondo para el Desarrollo Económico y Social de los Municipios.'),
  ('Donación', 'Bienes recibidos en donación de instituciones, empresas o personas.'),
  ('Préstamo', 'Bienes adquiridos con fondos de un préstamo o financiamiento externo.')
on conflict (name) do nothing;
