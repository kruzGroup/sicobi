// Edge Function "usuarios": gestión de usuarios de SICOBI.
// Solo la puede usar un administrador activo. Usa la secret key del
// proyecto, que existe únicamente en el servidor de Supabase.
// Se publica con --no-verify-jwt (npm run deploy:funciones): el proyecto firma
// las sesiones con ES256 y la función valida el token ella misma.
import { createClient } from 'npm:@supabase/supabase-js@2';

const ROLES = ['superadmin', 'admin', 'usuario', 'consulta'] as const;
type Rol = (typeof ROLES)[number];

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

class ErrorDeSolicitud extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

function responder(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });
}

function secretKey(): string {
  const llaves = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (llaves) {
    return JSON.parse(llaves).default;
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
}

const admin = createClient(Deno.env.get('SUPABASE_URL')!, secretKey(), {
  auth: { autoRefreshToken: false, persistSession: false },
});

function texto(valor: unknown, campo: string): string {
  if (typeof valor !== 'string' || valor.trim() === '') {
    throw new ErrorDeSolicitud(`Falta el campo "${campo}".`);
  }
  return valor.trim();
}

function rolValido(valor: unknown): Rol {
  if (!ROLES.includes(valor as Rol)) {
    throw new ErrorDeSolicitud('El rol no es válido.');
  }
  return valor as Rol;
}

function contrasenaValida(valor: unknown): string {
  if (typeof valor !== 'string' || valor.length < 8) {
    throw new ErrorDeSolicitud('La contraseña debe tener al menos 8 caracteres.');
  }
  return valor;
}

function correoValido(valor: unknown): string {
  const correo = texto(valor, 'correo').toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
    throw new ErrorDeSolicitud('El correo no es válido.');
  }
  return correo;
}

function nombreDeUsuarioValido(valor: unknown): string {
  const usuario = texto(valor, 'usuario').toLowerCase();
  if (!/^[a-z0-9][a-z0-9._]{2,29}$/.test(usuario)) {
    throw new ErrorDeSolicitud(
      'El nombre de usuario debe tener de 3 a 30 caracteres: letras minúsculas, números, punto o guion bajo.',
    );
  }
  return usuario;
}

/** Lanza 409 si otro usuario ya tiene ese nombre de usuario. */
async function exigirNombreLibre(usuario: string, idPropio?: string): Promise<void> {
  const { data } = await admin.from('perfiles').select('id').eq('usuario', usuario).maybeSingle();
  if (data && data.id !== idPropio) {
    throw new ErrorDeSolicitud('Ese nombre de usuario ya está en uso.', 409);
  }
}

type Solicitante = { id: string; rol: Rol };

/** Devuelve el administrador (o superadmin) que hace la petición, o lanza 401/403. */
async function exigirAdmin(req: Request): Promise<Solicitante> {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) {
    throw new ErrorDeSolicitud('No has iniciado sesión.', 401);
  }

  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) {
    throw new ErrorDeSolicitud('Tu sesión no es válida. Vuelve a iniciar sesión.', 401);
  }

  const { data: perfil } = await admin
    .from('perfiles')
    .select('rol, activo')
    .eq('id', data.user.id)
    .single();

  if (!perfil || !['superadmin', 'admin'].includes(perfil.rol) || !perfil.activo) {
    throw new ErrorDeSolicitud('Solo un administrador puede gestionar usuarios.', 403);
  }

  return { id: data.user.id, rol: perfil.rol };
}

/** Solo un superadmin puede tocar a otro superadmin. */
async function exigirPermisoSobre(id: string, solicitante: Solicitante): Promise<Rol> {
  const { data } = await admin.from('perfiles').select('rol').eq('id', id).maybeSingle();
  if (!data) {
    throw new ErrorDeSolicitud('El usuario no existe.', 404);
  }
  if (data.rol === 'superadmin' && solicitante.rol !== 'superadmin') {
    throw new ErrorDeSolicitud('Solo un superadministrador puede modificar a otro superadministrador.', 403);
  }
  return data.rol;
}

function exigirPuedeAsignar(rol: Rol, solicitante: Solicitante): void {
  if (rol === 'superadmin' && solicitante.rol !== 'superadmin') {
    throw new ErrorDeSolicitud('Solo un superadministrador puede asignar ese rol.', 403);
  }
}

async function crear(datos: Record<string, unknown>, solicitante: Solicitante) {
  const nombre = texto(datos.nombre, 'nombre');
  const correo = correoValido(datos.correo);
  const usuario = nombreDeUsuarioValido(datos.usuario);
  const contrasena = contrasenaValida(datos.contrasena);
  const rol = rolValido(datos.rol);

  exigirPuedeAsignar(rol, solicitante);
  await exigirNombreLibre(usuario);

  const { data, error } = await admin.auth.admin.createUser({
    email: correo,
    password: contrasena,
    email_confirm: true,
    user_metadata: { nombre, usuario },
  });

  if (error) {
    if (error.code === 'email_exists' || /already/i.test(error.message)) {
      throw new ErrorDeSolicitud('Ya existe un usuario con ese correo.', 409);
    }
    if (error.code === 'weak_password') {
      throw new ErrorDeSolicitud('La contraseña es demasiado débil.');
    }
    throw error;
  }

  const { error: errorPerfil } = await admin
    .from('perfiles')
    .update({ nombre, rol, usuario })
    .eq('id', data.user.id);
  if (errorPerfil) {
    throw errorPerfil;
  }

  return { id: data.user.id };
}

async function actualizar(datos: Record<string, unknown>, solicitante: Solicitante) {
  const id = texto(datos.id, 'id');
  const rolActual = await exigirPermisoSobre(id, solicitante);
  const cambios: { nombre?: string; rol?: Rol; usuario?: string } = {};

  if (datos.nombre !== undefined) {
    cambios.nombre = texto(datos.nombre, 'nombre');
  }
  if (datos.usuario !== undefined) {
    cambios.usuario = nombreDeUsuarioValido(datos.usuario);
    await exigirNombreLibre(cambios.usuario, id);
  }
  if (datos.rol !== undefined) {
    cambios.rol = rolValido(datos.rol);
    if (id === solicitante.id && cambios.rol !== rolActual) {
      throw new ErrorDeSolicitud('No puedes cambiar tu propio rol.');
    }
    exigirPuedeAsignar(cambios.rol, solicitante);
  }

  const { error } = await admin.from('perfiles').update(cambios).eq('id', id);
  if (error) {
    throw error;
  }

  if (cambios.nombre) {
    await admin.auth.admin.updateUserById(id, { user_metadata: { nombre: cambios.nombre } });
  }

  return { id };
}

async function restablecerContrasena(datos: Record<string, unknown>, solicitante: Solicitante) {
  const id = texto(datos.id, 'id');
  await exigirPermisoSobre(id, solicitante);
  const contrasena = contrasenaValida(datos.contrasena);

  const { error } = await admin.auth.admin.updateUserById(id, { password: contrasena });
  if (error) {
    if (error.code === 'weak_password') {
      throw new ErrorDeSolicitud('La contraseña es demasiado débil.');
    }
    throw error;
  }

  return { id };
}

async function cambiarEstado(datos: Record<string, unknown>, solicitante: Solicitante) {
  const id = texto(datos.id, 'id');
  if (typeof datos.activo !== 'boolean') {
    throw new ErrorDeSolicitud('Falta el campo "activo".');
  }
  if (id === solicitante.id) {
    throw new ErrorDeSolicitud('No puedes desactivar tu propio usuario.');
  }
  await exigirPermisoSobre(id, solicitante);

  const { error } = await admin.auth.admin.updateUserById(id, {
    ban_duration: datos.activo ? 'none' : '876000h',
  });
  if (error) {
    throw error;
  }

  const { error: errorPerfil } = await admin
    .from('perfiles')
    .update({ activo: datos.activo })
    .eq('id', id);
  if (errorPerfil) {
    throw errorPerfil;
  }

  return { id, activo: datos.activo };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: cors });
  }
  if (req.method !== 'POST') {
    return responder({ error: 'Método no permitido.' }, 405);
  }

  try {
    const solicitante = await exigirAdmin(req);
    const datos = (await req.json().catch(() => ({}))) as Record<string, unknown>;

    switch (datos.accion) {
      case 'crear':
        return responder(await crear(datos, solicitante), 201);
      case 'actualizar':
        return responder(await actualizar(datos, solicitante));
      case 'restablecer_contrasena':
        return responder(await restablecerContrasena(datos, solicitante));
      case 'cambiar_estado':
        return responder(await cambiarEstado(datos, solicitante));
      default:
        throw new ErrorDeSolicitud('Acción no válida.');
    }
  } catch (error) {
    if (error instanceof ErrorDeSolicitud) {
      return responder({ error: error.message }, error.status);
    }
    console.error(error);
    return responder({ error: 'Ocurrió un error inesperado. Inténtalo de nuevo.' }, 500);
  }
});
