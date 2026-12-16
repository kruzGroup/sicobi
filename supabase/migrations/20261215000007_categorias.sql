-- =============================================================
-- SICOBI · Categorías de bienes (opción B: con datos contables)
-- Mismo formato que distritos y departamentos (name, description,
-- is_active), más account_code, is_depreciable y useful_life_years.
-- account_code y useful_life_years quedan vacíos: los define
-- Contabilidad según la normativa aplicable.
-- La tabla estaba vacía; la relación con bienes se mantiene.
-- =============================================================

alter table public.categorias drop column codigo;
alter table public.categorias rename column nombre to name;
alter table public.categorias rename column vida_util_anios to useful_life_years;
alter table public.categorias rename constraint categorias_vida_util_anios_check to categorias_useful_life_years_check;

alter table public.categorias
  add constraint categorias_name_key unique (name),
  add constraint categorias_name_check check (char_length(name) <= 100),
  add column description text,
  add column account_code text check (char_length(account_code) <= 20),
  add column is_depreciable boolean not null default true,
  add column is_active boolean not null default true;

create index categorias_is_active_idx on public.categorias (is_active);

insert into public.categorias (name, description, is_depreciable) values
  ('Mobiliario de oficina', 'Escritorios, sillas, archivos y demás mobiliario.', true),
  ('Equipo informático', 'Computadoras, laptops, impresoras, servidores y periféricos.', true),
  ('Equipo de comunicación', 'Radios, teléfonos, centrales telefónicas y equipo de red de voz.', true),
  ('Equipo de audio y video', 'Proyectores, pantallas, cámaras y equipo de sonido.', true),
  ('Vehículos', 'Automóviles, camiones, motocicletas y demás vehículos.', true),
  ('Maquinaria y equipo pesado', 'Maquinaria de obra, plantas eléctricas y equipo pesado.', true),
  ('Herramientas y equipo de taller', 'Herramientas manuales, eléctricas y equipo de taller.', true),
  ('Electrodomésticos y equipo de cocina', 'Refrigeradoras, microondas, cafeteras, oasis y similares.', true),
  ('Equipo de seguridad y vigilancia', 'Cámaras de vigilancia, alarmas, extintores y control de acceso.', true),
  ('Equipo médico y de primeros auxilios', 'Botiquines, camillas y equipo médico básico.', true),
  ('Bienes de control', 'Bienes de bajo valor que no se registran como activo fijo, pero se controlan en el inventario.', false)
on conflict (name) do nothing;
