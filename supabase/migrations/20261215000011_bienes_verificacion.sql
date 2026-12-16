-- =============================================================
-- SICOBI · Verificación de bienes
-- La fecha y el autor de la verificación los pone la base de datos,
-- igual que creado_por: no dependen del reloj del celular ni se pueden falsificar.
-- =============================================================

create or replace function public.fijar_verificado_por()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.verificado_at is null then
      new.verificado_por := null;
    else
      new.verificado_at := now();
      new.verificado_por := (select auth.uid());
    end if;
  elsif new.verificado_at is distinct from old.verificado_at then
    if new.verificado_at is null then
      new.verificado_por := null;
    else
      new.verificado_at := now();
      new.verificado_por := (select auth.uid());
    end if;
  else
    new.verificado_por := old.verificado_por;
  end if;
  return new;
end;
$$;

create trigger bienes_fijar_verificado_por
  before insert or update on public.bienes
  for each row execute function public.fijar_verificado_por();

-- -------------------------------------------------------------
-- Nombre de usuario (@usuario) de quien registró o verificó un bien.
-- perfiles solo es visible para su dueño o un admin; esto expone
-- únicamente el nombre de usuario, y solo a usuarios activos.
-- -------------------------------------------------------------
create or replace function public.usuario_de(uid uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.usuario from public.perfiles p
  where p.id = uid and (select public.esta_activo());
$$;

revoke execute on function public.usuario_de(uuid) from public, anon;
grant execute on function public.usuario_de(uuid) to authenticated, service_role;
