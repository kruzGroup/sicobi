-- =============================================================
-- SICOBI · Departamentos con la misma estructura que "units" de mercmu
-- (name, description, is_active) y sus 20 unidades
-- (fuente: mercmu, database/seeders/UnitSeeder.php).
-- La tabla estaba vacía; las relaciones con bienes y empleados se mantienen.
-- =============================================================

alter table public.departamentos drop column codigo;
alter table public.departamentos rename column nombre to name;

alter table public.departamentos
  add constraint departamentos_name_key unique (name),
  add constraint departamentos_name_check check (char_length(name) <= 100),
  add column description text,
  add column is_active boolean not null default true;

create index departamentos_is_active_idx on public.departamentos (is_active);

insert into public.departamentos (name, description) values
  ('Catastro Empresas', 'Unidad encargada del registro y control de empresas en el municipio.'),
  ('Catastro Inmuebles', 'Unidad encargada del registro, valuación y control de inmuebles municipales.'),
  ('Cementerios Municipales', 'Unidad responsable de la administración y mantenimiento de los cementerios municipales.'),
  ('Contabilidad', 'Unidad encargada del registro contable y financiero de la municipalidad.'),
  ('Desarrollo Urbano', 'Unidad responsable de la planificación y control del desarrollo urbano del municipio.'),
  ('Gerencia', 'Unidad de dirección y coordinación general de la gestión municipal.'),
  ('Tecnologías de Información y Comunicación (TIC)', 'Unidad encargada del soporte tecnológico y gestión de sistemas de información.'),
  ('Jurídico', 'Unidad responsable del asesoramiento legal y representación jurídica de la municipalidad.'),
  ('Medio Ambiente', 'Unidad encargada de la gestión ambiental y conservación de los recursos naturales del municipio.'),
  ('Mercados Municipales', 'Unidad responsable de la administración y supervisión de los mercados municipales.'),
  ('Rastro Municipal', 'Unidad encargada del control y operación del rastro o matadero municipal.'),
  ('Recuperación de Mora', 'Unidad responsable de la gestión y cobro de deudas y mora tributaria municipal.'),
  ('Cuentas Corrientes', 'Unidad encargada del control y seguimiento de las cuentas corrientes de los contribuyentes.'),
  ('Registro Familiar', 'Unidad responsable del registro de actos del estado familiar de los ciudadanos del municipio.'),
  ('Secretaría', 'Unidad encargada de la gestión documental, actas y comunicaciones oficiales de la municipalidad.'),
  ('Servicios Ciudadanos', 'Unidad responsable de la atención y prestación de servicios a los ciudadanos del municipio.'),
  ('Sistemas', 'Unidad encargada del desarrollo, implementación y mantenimiento de los sistemas informáticos municipales.'),
  ('Tesorería', 'Unidad responsable de la administración, custodia y control de los fondos municipales.'),
  ('Unidad Contravencional', 'Unidad encargada de la atención y resolución de faltas y contravenciones municipales.'),
  ('Unidad Tributaria', 'Unidad responsable de la gestión, liquidación y control de los tributos municipales.')
on conflict (name) do nothing;
