-- =============================================================
-- SICOBI · Tipos de bien
-- El código de un bien es <código del tipo>-<correlativo de 2 cifras>:
--   112501231230-04  → cuarto bien del tipo 112501231230 (monitor)
--   1125012312108-01 → primer bien del tipo 1125012312108 (televisor)
-- Formato de catálogo: name, description, is_active (+ code y categoría).
-- =============================================================

create table public.tipos_bien (
  id bigint generated always as identity primary key,
  code text not null unique check (code ~ '^[0-9]{1,30}$'),
  name text not null unique check (char_length(name) <= 100),
  description text,
  categoria_id bigint references public.categorias (id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index tipos_bien_categoria_id_idx on public.tipos_bien (categoria_id);
create index tipos_bien_is_active_idx on public.tipos_bien (is_active);

create trigger tipos_bien_updated_at before update on public.tipos_bien
  for each row execute function public.actualizar_updated_at();

grant select, insert, update, delete on public.tipos_bien to authenticated;
grant select, insert, update, delete on public.tipos_bien to service_role;

alter table public.tipos_bien enable row level security;

create policy "tipos_bien: leer" on public.tipos_bien
  for select to authenticated using ((select public.esta_activo()));
create policy "tipos_bien: admin crea" on public.tipos_bien
  for insert to authenticated with check ((select public.es_admin()));
create policy "tipos_bien: admin edita" on public.tipos_bien
  for update to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));
create policy "tipos_bien: admin borra" on public.tipos_bien
  for delete to authenticated using ((select public.es_admin()));

alter table public.bienes
  add column tipo_bien_id bigint references public.tipos_bien (id) on delete restrict;

create index bienes_tipo_bien_id_idx on public.bienes (tipo_bien_id);

-- -------------------------------------------------------------
-- Datos iniciales. Monitor y televisor son códigos reales; el resto
-- son CÓDIGOS DE EJEMPLO con el mismo prefijo, para reemplazar por los
-- oficiales.
-- -------------------------------------------------------------
insert into public.tipos_bien (code, name, categoria_id)
select t.code, t.name, c.id
from (values
  ('112501231230', 'Monitor', 'Equipo informático'),
  ('1125012312108', 'Televisor', 'Equipo de audio y video'),
  ('112501231231', 'Laptop', 'Equipo informático'),
  ('112501231232', 'Impresora multifuncional', 'Equipo informático'),
  ('1125012312109', 'Proyector', 'Equipo de audio y video'),
  ('112501231240', 'Radio portátil', 'Equipo de comunicación'),
  ('112501231110', 'Escritorio', 'Mobiliario de oficina'),
  ('112501231111', 'Silla', 'Mobiliario de oficina'),
  ('112501231112', 'Archivo metálico', 'Mobiliario de oficina'),
  ('112501231310', 'Motocicleta', 'Vehículos'),
  ('112501231410', 'Cámara de vigilancia', 'Equipo de seguridad y vigilancia'),
  ('112501231510', 'Oasis de agua', 'Electrodomésticos y equipo de cocina')
) as t (code, name, categoria)
left join public.categorias c on c.name = t.categoria
on conflict (code) do nothing;

-- -------------------------------------------------------------
-- Código sugerido: código del tipo + el siguiente correlativo (2 cifras).
-- Reemplaza a la versión con prefijo "SIC-".
-- -------------------------------------------------------------
drop function if exists public.siguiente_codigo_bien();

create or replace function public.siguiente_codigo_bien(p_tipo_bien_id bigint)
returns text
language sql
stable
set search_path = ''
as $$
  select t.code || '-' || lpad(
    (coalesce(max(split_part(b.codigo, '-', 2)::int), 0) + 1)::text, 2, '0')
  from public.tipos_bien t
  left join public.bienes b on b.codigo ~ ('^' || t.code || '-[0-9]{1,6}$')
  where t.id = p_tipo_bien_id
  group by t.code;
$$;

revoke execute on function public.siguiente_codigo_bien(bigint) from public, anon;
grant execute on function public.siguiente_codigo_bien(bigint) to authenticated, service_role;

-- El prefijo "SIC-" ya no se usa.
delete from public.parametros where clave = 'prefijo_codigo';
