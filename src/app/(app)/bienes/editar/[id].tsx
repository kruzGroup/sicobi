import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { FormularioBien } from '@/components/formulario-bien';
import { MensajeError } from '@/components/mensaje-error';
import { COLUMNAS_DETALLE, type BienDetalle } from '@/lib/bienes';
import { supabase } from '@/lib/supabase';
import { colores } from '@/theme';

export default function EditarBien() {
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

  return <FormularioBien inicial={bien} onGuardado={() => router.back()} />;
}

const styles = StyleSheet.create({
  contenido: {
    padding: 20,
  },
  cargando: {
    marginTop: 48,
  },
});
