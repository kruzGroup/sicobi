import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useDialogo } from '@/components/dialogo';
import { FormularioBien } from '@/components/formulario-bien';
import { MensajeError } from '@/components/mensaje-error';
import { COLUMNAS_DETALLE, type BienDetalle } from '@/lib/bienes';
import { supabase } from '@/lib/supabase';
import { crearEstilos, useColores } from '@/theme';

export default function EditarBien() {
  const styles = useEstilos();
  const colores = useColores();
  const { exito } = useDialogo();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [bien, setBien] = useState<BienDetalle | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from('bienes')
      .select(COLUMNAS_DETALLE)
      .eq('id', Number(id))
      .maybeSingle()
      .then(({ data }) => {
        if (data) setBien(data as unknown as BienDetalle);
        else setError('No se pudo cargar el bien.');
      });
  }, [id]);

  if (error) {
    return (
      <View style={styles.contenido}>
        <MensajeError mensaje={error} />
      </View>
    );
  }
  if (!bien) {
    return <ActivityIndicator color={colores.azul} style={styles.cargando} />;
  }

  const alGuardar = (_id: number, cambios: string[]) => {
    router.back();
    // Solo se avisa si de verdad cambió algo.
    if (cambios.length === 0) return;
    exito({
      titulo: 'Bien actualizado',
      mensaje: `${bien.codigo}: se ${cambios.length === 1 ? 'cambió' : 'cambiaron'} ${listar(cambios)}.`,
    });
  };

  return <FormularioBien inicial={bien} onGuardado={alGuardar} />;
}

/** ["marca", "modelo", "serie"] → "marca, modelo y serie". */
function listar(elementos: string[]): string {
  if (elementos.length <= 1) return elementos.join('');
  return `${elementos.slice(0, -1).join(', ')} y ${elementos[elementos.length - 1]}`;
}

const useEstilos = crearEstilos((colores) => ({
  contenido: {
    padding: 20,
  },
  cargando: {
    marginTop: 48,
  },
}));
