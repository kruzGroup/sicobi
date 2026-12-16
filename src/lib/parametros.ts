import { supabase } from '@/lib/supabase';

/** Nombre de la institución (Menú → Parámetros); vacío si no se ha configurado. */
export async function nombreDeInstitucion(): Promise<string> {
  const { data } = await supabase.from('parametros').select('valor').eq('clave', 'nombre_institucion').maybeSingle();
  return data?.valor?.trim() ?? '';
}
