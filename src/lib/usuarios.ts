import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';
import type { Rol } from '@/lib/tipos';

type Accion =
  | { accion: 'crear'; nombre: string; correo: string; usuario: string; contrasena: string; rol: Rol }
  | { accion: 'actualizar'; id: string; nombre?: string; usuario?: string; rol?: Rol }
  | { accion: 'restablecer_contrasena'; id: string; contrasena: string }
  | { accion: 'cambiar_estado'; id: string; activo: boolean };

/**
 * Llama a la Edge Function "usuarios". Lanza un Error con un mensaje
 * en español listo para mostrar.
 */
export async function gestionarUsuario(cuerpo: Accion): Promise<void> {
  const { error } = await supabase.functions.invoke('usuarios', { body: cuerpo });

  if (!error) {
    return;
  }

  if (error instanceof FunctionsHttpError) {
    const detalle = await error.context.json().catch(() => null);
    throw new Error(detalle?.error ?? 'No se pudo completar la acción.');
  }

  if (error instanceof FunctionsFetchError) {
    throw new Error('No hay conexión. Revisa tu internet e inténtalo de nuevo.');
  }

  throw new Error('No se pudo completar la acción.');
}

/** Genera una contraseña temporal legible (sin caracteres ambiguos). */
export function generarContrasenaTemporal(): string {
  const caracteres = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let contrasena = '';

  for (let i = 0; i < 10; i++) {
    contrasena += caracteres[Math.floor(Math.random() * caracteres.length)];
  }

  return contrasena;
}
