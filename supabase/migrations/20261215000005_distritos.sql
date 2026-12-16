-- =============================================================
-- SICOBI · Catálogo de distritos
-- Datos iniciales: los 10 distritos del municipio Usulután Este
-- (fuente: SmartLabs, database/seeders/DistritoSeeder.php).
-- =============================================================

create table public.distritos (
  id bigint generated always as identity primary key,
  name text not null unique check (char_length(name) <= 50),
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger distritos_updated_at before update on public.distritos
  for each row execute function public.actualizar_updated_at();

-- -------------------------------------------------------------
-- Permisos de la Data API
-- -------------------------------------------------------------
grant select, insert, update, delete on public.distritos to authenticated;
grant select, insert, update, delete on public.distritos to service_role;

-- -------------------------------------------------------------
-- Row Level Security: usuarios activos leen; solo admin modifica
-- -------------------------------------------------------------
alter table public.distritos enable row level security;

create policy "distritos: leer" on public.distritos
  for select to authenticated using ((select public.esta_activo()));
create policy "distritos: admin crea" on public.distritos
  for insert to authenticated with check ((select public.es_admin()));
create policy "distritos: admin edita" on public.distritos
  for update to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));
create policy "distritos: admin borra" on public.distritos
  for delete to authenticated using ((select public.es_admin()));

-- -------------------------------------------------------------
-- Datos iniciales: municipio Usulután Este
-- -------------------------------------------------------------
insert into public.distritos (name, description) values
  ('California', 'Distrito del municipio de Usulután Este'),
  ('Concepción Batres', 'Distrito del municipio de Usulután Este'),
  ('Ereguayquín', 'Distrito del municipio de Usulután Este'),
  ('Jucuarán', 'Distrito del municipio de Usulután Este'),
  ('Ozatlán', 'Distrito del municipio de Usulután Este'),
  ('Usulután', 'Distrito del municipio de Usulután Este'),
  ('San Dionisio', 'Distrito del municipio de Usulután Este'),
  ('Santa Elena', 'Distrito del municipio de Usulután Este'),
  ('Santa María', 'Distrito del municipio de Usulután Este'),
  ('Tecapán', 'Distrito del municipio de Usulután Este')
on conflict (name) do nothing;
