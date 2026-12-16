// Edge Function "iniciar-sesion": inicio de sesión con NOMBRE DE USUARIO.
// Busca el correo del usuario en el servidor (nunca lo revela), inicia la
// sesión con Supabase Auth y devuelve solo los tokens de la sesión.
// Se publica con --no-verify-jwt (npm run deploy:funciones): quien la llama
// todavía no tiene sesión.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const CREDENCIALES_INCORRECTAS = 'Usuario o contraseña incorrectos.';

function responder(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });
}

function llave(variableJson: string, variableAnterior: string): string {
  const llaves = Deno.env.get(variableJson);
  if (llaves) {
    return JSON.parse(llaves).default;
  }
  return Deno.env.get(variableAnterior)!;
}

const url = Deno.env.get('SUPABASE_URL')!;
const opciones = { auth: { autoRefreshToken: false, persistSession: false } };
const admin = createClient(url, llave('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'), opciones);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: cors });
  }
  if (req.method !== 'POST') {
    return responder({ error: 'Método no permitido.' }, 405);
  }

  try {
    const datos = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const usuario = typeof datos.usuario === 'string' ? datos.usuario.trim().toLowerCase() : '';
    const contrasena = typeof datos.contrasena === 'string' ? datos.contrasena : '';

    if (!usuario || !contrasena) {
      return responder({ error: 'Escribe tu usuario y tu contraseña.' }, 400);
    }

    const { data: perfil } = await admin
      .from('perfiles')
      .select('correo')
      .eq('usuario', usuario)
      .maybeSingle();

    if (!perfil) {
      return responder({ error: CREDENCIALES_INCORRECTAS }, 401);
    }

    // Cliente nuevo por petición: la sesión no se comparte entre usuarios.
    const publico = createClient(url, llave('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY'), opciones);
    const { data, error } = await publico.auth.signInWithPassword({
      email: perfil.correo,
      password: contrasena,
    });

    if (error || !data.session) {
      if (error?.code === 'user_banned') {
        return responder({ error: 'Este usuario está desactivado. Habla con el administrador.' }, 403);
      }
      if (error?.code === 'over_request_rate_limit') {
        return responder({ error: 'Demasiados intentos. Espera un momento y vuelve a intentarlo.' }, 429);
      }
      return responder({ error: CREDENCIALES_INCORRECTAS }, 401);
    }

    return responder({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    });
  } catch (error) {
    console.error(error);
    return responder({ error: 'Ocurrió un error inesperado. Inténtalo de nuevo.' }, 500);
  }
});
