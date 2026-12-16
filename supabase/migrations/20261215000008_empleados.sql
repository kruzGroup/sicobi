-- =============================================================
-- SICOBI · Empleados (responsables de los bienes)
-- Formato tomado de "employees"/"people" de mercmu, solo con los datos
-- que necesita un inventario: sin DUI, direcciones ni datos familiares.
-- Datos iniciales: mercmu, database/seeders/EmployeeSeeder.php
-- (nombres de PersonSeeder, cargos de JobtitleSeeder).
-- La tabla estaba vacía; la relación con bienes se mantiene.
-- =============================================================

alter table public.empleados rename column nombre to name;
alter table public.empleados rename column cargo to job_title;
alter table public.empleados rename column activo to is_active;

alter table public.empleados
  add column employee_code text unique check (char_length(employee_code) <= 8),
  add column lastname text not null,
  add column email text,
  add column distrito_id bigint references public.distritos (id) on delete set null;

create index empleados_distrito_id_idx on public.empleados (distrito_id);
create index empleados_is_active_idx on public.empleados (is_active);

-- Jefe de cada unidad (como units.jefe_employee_id en mercmu)
alter table public.departamentos
  add column jefe_empleado_id bigint references public.empleados (id) on delete set null;

create index departamentos_jefe_empleado_id_idx on public.departamentos (jefe_empleado_id);

-- -------------------------------------------------------------
-- Datos iniciales
-- -------------------------------------------------------------
insert into public.empleados (employee_code, name, lastname, job_title, email, departamento_id, distrito_id)
select e.codigo, e.nombre, e.apellido, e.cargo, e.correo, d.id, t.id
from (values
  ('181-1000', 'Francisco Antonio', 'Cruz Sosa', 'Auxiliar de Informática', 'francisco.cruz@usulutan.gob.sv', 'Tecnologías de Información y Comunicación (TIC)'),
  ('181-0816', 'Lucia Elsy', 'Palomo de Flores', 'Coordinador/a de Mercados', null, 'Mercados Municipales'),
  ('181-1131', 'Pablo', 'Antonio Aviles', 'Cobrador/a de Mercados', null, 'Mercados Municipales'),
  ('181-1512', 'Jose Pedro', 'Herrera Alfaro', 'Administrador/a de Mercados', null, 'Mercados Municipales')
) as e (codigo, nombre, apellido, cargo, correo, unidad)
join public.departamentos d on d.name = e.unidad
join public.distritos t on t.name = 'Usulután'
on conflict (employee_code) do nothing;

update public.departamentos
set jefe_empleado_id = (select id from public.empleados where employee_code = '181-1512')
where name = 'Mercados Municipales';
