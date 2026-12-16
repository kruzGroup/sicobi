import type { Session } from '@supabase/supabase-js';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useState,
  type PropsWithChildren,
} from 'react';

import { AppState } from 'react-native';

import { supabase } from '@/lib/supabase';
import { COLUMNAS_PERFIL, esRolAdministrativo, type Perfil } from '@/lib/tipos';

type ContextoSesion = {
  session: Session | null;
  perfil: Perfil | null;
  cargando: boolean;
  esAdmin: boolean;
  esSuperadmin: boolean;
  recargarPerfil: () => Promise<void>;
};

const SesionContext = createContext<ContextoSesion>({
  session: null,
  perfil: null,
  cargando: true,
  esAdmin: false,
  esSuperadmin: false,
  recargarPerfil: async () => {},
});

export function useSesion(): ContextoSesion {
  return use(SesionContext);
}

async function obtenerPerfil(id: string): Promise<Perfil | null> {
  const { data } = await supabase
    .from('perfiles')
    .select(COLUMNAS_PERFIL)
    .eq('id', id)
    .maybeSingle();

  return data;
}

export function SesionProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      setPerfil(data.session ? await obtenerPerfil(data.session.user.id) : null);
      setCargando(false);
    });

    const { data } = supabase.auth.onAuthStateChange((evento, nuevaSesion) => {
      setSession(nuevaSesion);

      if (!nuevaSesion) {
        setPerfil(null);
      } else if (evento === 'SIGNED_IN' || evento === 'USER_UPDATED') {
        // Fuera del callback para no bloquear al cliente de Auth.
        setTimeout(async () => setPerfil(await obtenerPerfil(nuevaSesion.user.id)), 0);
      }
    });

    return () => data.subscription.unsubscribe();
  }, []);

  /** Vuelve a leer el perfil (rol, nombre…) por si un admin lo cambió. */
  const recargarPerfil = useCallback(async () => {
    if (!session) {
      return;
    }
    const actualizado = await obtenerPerfil(session.user.id);
    // Un fallo de red no debe borrar el perfil que ya se tenía.
    if (actualizado) {
      setPerfil(actualizado);
    }
  }, [session]);

  // Al volver a la app, trae los cambios hechos mientras estaba en segundo plano.
  useEffect(() => {
    const suscripcion = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') {
        recargarPerfil();
      }
    });

    return () => suscripcion.remove();
  }, [recargarPerfil]);

  return (
    <SesionContext
      value={{
        session,
        perfil,
        cargando,
        esAdmin: !!perfil?.activo && esRolAdministrativo(perfil.rol),
        esSuperadmin: !!perfil?.activo && perfil.rol === 'superadmin',
        recargarPerfil,
      }}
    >
      {children}
    </SesionContext>
  );
}
