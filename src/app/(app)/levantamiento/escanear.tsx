import { router, useLocalSearchParams } from 'expo-router';

import { Escaner, type Resultado } from '@/components/escaner';
import { anotarVerificado, verificadoEsteMes } from '@/lib/levantamiento';
import { supabase } from '@/lib/supabase';

type BienLeido = {
  id: number;
  descripcion: string;
  estado: string;
  departamento_id: number;
  verificado_at: string | null;
  departamentos: { name: string } | null;
};

/**
 * Escáner del levantamiento: verifica el bien leído si es del departamento y
 * vuelve a la lista. Si es de otro departamento, está descargado o ya se
 * verificó este mes, lo avisa sin cambiar nada.
 */
export default function EscanearLevantamiento() {
  const { departamento, nombre } = useLocalSearchParams<{
    departamento: string;
    nombre?: string;
  }>();

  const procesar = async (codigo: string): Promise<Resultado | null> => {
    const { data, error } = await supabase
      .from('bienes')
      .select('id, descripcion, estado, departamento_id, verificado_at, departamentos(name)')
      .eq('codigo', codigo)
      .maybeSingle();
    if (error) return { tipo: 'error', codigo };
    if (!data) return { tipo: 'no-encontrado', codigo };

    const bien = data as unknown as BienLeido;
    if (bien.estado === 'descargado') {
      return {
        tipo: 'aviso',
        codigo,
        titulo: 'Bien descargado',
        texto: `${bien.descripcion} ya no forma parte del inventario.`,
      };
    }
    if (String(bien.departamento_id) !== departamento) {
      return {
        tipo: 'aviso',
        codigo,
        titulo: 'Es de otro departamento',
        texto: `${bien.descripcion} pertenece a ${bien.departamentos?.name ?? 'otro departamento'}. No se verificó.`,
      };
    }
    if (verificadoEsteMes(bien.verificado_at)) {
      return {
        tipo: 'aviso',
        codigo,
        titulo: 'Ya estaba verificado',
        texto: `${bien.descripcion} ya se verificó este mes.`,
      };
    }

    // La hora y el autor los fija la base de datos.
    const { error: errorAlVerificar } = await supabase
      .from('bienes')
      .update({ verificado_at: new Date().toISOString() })
      .eq('id', bien.id);
    if (errorAlVerificar) return { tipo: 'error', codigo };

    anotarVerificado({ id: bien.id, descripcion: bien.descripcion });
    router.back();
    return null;
  };

  return <Escaner procesar={procesar} indicacion={nombre ? `Escanea un bien de ${nombre}` : undefined} />;
}
