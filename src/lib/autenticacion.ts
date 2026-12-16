import { AuthError, FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';

const CREDENCIALES_INCORRECTAS = 'Usuario o contraseña incorrectos.';
const SIN_CONEXION = 'No hay conexión. Revisa tu internet e inténtalo de nuevo.';

/** Error con un mensaje en español listo para mostrar. */
class ErrorDeLogin extends Error {}

/**
 * Inicia sesión con correo (si lleva "@") o con nombre de usuario.
 * Con nombre de usuario, la Edge Function "iniciar-sesion" busca el correo
 * en el servidor y devuelve solo la sesión.
 */
export async function iniciarSesion(identificador: string, contrasena: string): Promise<void> {
  const limpio = identificador.trim();

  if (limpio.includes('@')) {
    const { error } = await supabase.auth.signInWithPassword({ email: limpio, password: contrasena });
    if (error) {
      throw error;
    }
    return;
  }

  const { data, error } = await supabase.functions.invoke<{
    access_token: string;
    refresh_token: string;
  }>('iniciar-sesion', { body: { usuario: limpio, contrasena } });

  if (error) {
    if (error instanceof FunctionsHttpError) {
      const detalle = await error.context.json().catch(() => null);
      throw new ErrorDeLogin(detalle?.error ?? CREDENCIALES_INCORRECTAS);
    }
    if (error instanceof FunctionsFetchError) {
      throw new ErrorDeLogin(SIN_CONEXION);
    }
    throw error;
  }

  if (!data) {
    throw new ErrorDeLogin(CREDENCIALES_INCORRECTAS);
  }

  const { error: errorDeSesion } = await supabase.auth.setSession(data);
  if (errorDeSesion) {
    throw errorDeSesion;
  }
}

/**
 * Traduce cualquier error de inicio de sesión a un mensaje claro en español.
 */
export function mensajeDeErrorDeLogin(error: unknown): string {
  if (error instanceof ErrorDeLogin) {
    return error.message;
  }

  if (error instanceof AuthError) {
    switch (error.code) {
      case 'invalid_credentials':
        return CREDENCIALES_INCORRECTAS;
      case 'email_not_confirmed':
        return 'Tu correo todavía no está confirmado.';
      case 'user_banned':
        return 'Este usuario está desactivado. Habla con el administrador.';
      case 'over_request_rate_limit':
      case 'over_email_send_rate_limit':
        return 'Demasiados intentos. Espera un momento y vuelve a intentarlo.';
    }

    if (error.name === 'AuthRetryableFetchError' || error.status === 0) {
      return SIN_CONEXION;
    }
  }

  if (error instanceof TypeError && /network/i.test(error.message)) {
    return SIN_CONEXION;
  }

  return 'No se pudo iniciar sesión. Inténtalo de nuevo.';
}
