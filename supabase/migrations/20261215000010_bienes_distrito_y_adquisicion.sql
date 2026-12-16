-- =============================================================
-- SICOBI · Bienes: distrito, fuente de financiamiento como catálogo,
-- proveedor, documento de respaldo y quién registró el bien.
-- La tabla estaba vacía.
-- =============================================================

-- Distrito (obligatorio)
alter table public.bienes
  add column distrito_id bigint not null references public.distritos (id) on delete restrict;

-- Fuente de financiamiento: de texto libre a catálogo
alter table public.bienes drop column fuente_financiamiento;
alter table public.bienes
  add column fuente_financiamiento_id bigint references public.fuentes_financiamiento (id) on delete restrict;

-- Datos de adquisición
alter table public.bienes
  add column proveedor text check (char_length(proveedor) <= 150),
  add column documento_respaldo text check (char_length(documento_respaldo) <= 60);

-- Quién registró el bien
alter table public.bienes
  add column creado_por uuid references auth.users (id) on delete set null;

create index bienes_distrito_id_idx on public.bienes (distrito_id);
create index bienes_fuente_financiamiento_id_idx on public.bienes (fuente_financiamiento_id);
create index bienes_creado_por_idx on public.bienes (creado_por);

-- -------------------------------------------------------------
-- creado_por lo pone la base de datos: al crear, el usuario de la
-- sesión; al editar, nunca cambia. Así no se puede falsificar.
-- -------------------------------------------------------------
create or replace function public.fijar_creado_por()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.creado_por := coalesce((select auth.uid()), new.creado_por);
  else
    new.creado_por := old.creado_por;
  end if;
  return new;
end;
$$;

create trigger bienes_fijar_creado_por
  before insert or update on public.bienes
  for each row execute function public.fijar_creado_por();
