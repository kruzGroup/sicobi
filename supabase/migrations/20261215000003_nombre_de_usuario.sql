-- =============================================================
-- SICOBI · Nombre de usuario (para iniciar sesión sin correo)
-- Formato: 3 a 30 caracteres, minúsculas, números, punto y guion bajo;
-- empieza con letra o número.
-- =============================================================

-- Convierte un texto en un nombre de usuario válido y libre.
create or replace function public.generar_nombre_de_usuario(base text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  limpio text;
  candidato text;
  sufijo int := 1;
begin
  limpio := lower(coalesce(base, ''));
  limpio := translate(limpio, 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc');
  limpio := regexp_replace(limpio, '[^a-z0-9._]', '', 'g');
  limpio := regexp_replace(limpio, '^[._]+', '');
  limpio := left(limpio, 26);

  if char_length(limpio) < 3 then
    limpio := rpad(coalesce(nullif(limpio, ''), 'usuario'), 3, '0');
  end if;

  candidato := limpio;
  while exists (select 1 from public.perfiles where usuario = candidato) loop
    sufijo := sufijo + 1;
    candidato := limpio || sufijo;
  end loop;

  return candidato;
end;
$$;

revoke execute on function public.generar_nombre_de_usuario(text) from public, anon, authenticated;

alter table public.perfiles add column usuario text;

update public.perfiles
set usuario = public.generar_nombre_de_usuario(split_part(correo, '@', 1))
where usuario is null;

alter table public.perfiles
  alter column usuario set not null,
  add constraint perfiles_usuario_formato check (usuario ~ '^[a-z0-9][a-z0-9._]{2,29}$'),
  add constraint perfiles_usuario_unico unique (usuario);

-- Al crear un usuario: toma el nombre de usuario pedido o lo genera del correo
create or replace function public.crear_perfil_de_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfiles (id, nombre, correo, usuario)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'nombre', ''), new.email),
    new.email,
    public.generar_nombre_de_usuario(
      coalesce(nullif(new.raw_user_meta_data ->> 'usuario', ''), split_part(new.email, '@', 1))
    )
  );
  return new;
end;
$$;
