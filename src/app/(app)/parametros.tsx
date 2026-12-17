import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Boton } from '@/components/boton';
import { CampoTexto } from '@/components/campo-texto';
import { useDialogo } from '@/components/dialogo';
import { MensajeError } from '@/components/mensaje-error';
import { supabase } from '@/lib/supabase';
import type { Parametro } from '@/lib/tipos';
import { crearEstilos, useColores } from '@/theme';

export default function Parametros() {
  const styles = useEstilos();
  const colores = useColores();
  const { exito } = useDialogo();
  const [parametros, setParametros] = useState<Parametro[]>([]);
  const [valores, setValores] = useState<Record<string, string>>({});
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    const { data, error: errorAlCargar } = await supabase
      .from('parametros')
      .select('clave, etiqueta, valor, descripcion, orden')
      .order('orden');

    if (errorAlCargar) {
      setError('No se pudieron cargar los parámetros.');
    } else {
      setParametros(data);
      setValores(Object.fromEntries(data.map((parametro) => [parametro.clave, parametro.valor])));
    }
    setCargando(false);
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const modificados = parametros.filter(
    (parametro) => (valores[parametro.clave] ?? '').trim() !== parametro.valor,
  );

  const guardar = async () => {
    setError(null);
    setGuardando(true);

    for (const parametro of modificados) {
      const { error: errorAlGuardar } = await supabase
        .from('parametros')
        .update({ valor: valores[parametro.clave].trim() })
        .eq('clave', parametro.clave);

      if (errorAlGuardar) {
        setError(`No se pudo guardar "${parametro.etiqueta}".`);
        setGuardando(false);
        await cargar();
        return;
      }
    }

    await cargar();
    setGuardando(false);
    exito({ titulo: 'Parámetros guardados', mensaje: 'Los cambios ya están aplicados.' });
  };

  if (cargando) {
    return <ActivityIndicator color={colores.azul} style={styles.cargando} />;
  }

  return (
    <KeyboardAvoidingView
      style={styles.pantalla}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
    >
      <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled">
        <View style={styles.tarjeta}>
          {parametros.map((parametro) => (
            <View key={parametro.clave} style={styles.parametro}>
              <CampoTexto
                etiqueta={parametro.etiqueta}
                value={valores[parametro.clave] ?? ''}
                onChangeText={(valor) =>
                  setValores((actuales) => ({ ...actuales, [parametro.clave]: valor }))
                }
                editable={!guardando}
              />
              {parametro.descripcion ? (
                <Text style={styles.descripcion}>{parametro.descripcion}</Text>
              ) : null}
            </View>
          ))}
        </View>

        <MensajeError mensaje={error} />

        {modificados.length > 0 && (
          <Boton titulo="Guardar cambios" onPress={guardar} cargando={guardando} />
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const useEstilos = crearEstilos((colores) => ({
  pantalla: {
    flex: 1,
  },
  contenido: {
    padding: 16,
    gap: 20,
  },
  cargando: {
    marginTop: 48,
  },
  tarjeta: {
    gap: 20,
    padding: 16,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colores.borde,
    backgroundColor: colores.fondo,
  },
  parametro: {
    gap: 6,
  },
  descripcion: {
    marginLeft: 2,
    fontSize: 13,
    color: colores.textoSuave,
  },
}));
