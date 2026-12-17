import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, FlatList, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { sinAcentos } from '@/lib/texto';
import { crearEstilos, useColores } from '@/theme';

export type Opcion = { id: number; name: string; detalle?: string };

type Props = {
  visible: boolean;
  titulo: string;
  opciones: Opcion[];
  elegido: number | null;
  /** Texto de la opción vacía ("Todos los distritos", "Sin responsable"…). Sin él, no se ofrece. */
  opcionVacia?: string;
  onElegir: (id: number | null) => void;
  onCerrar: () => void;
};

/** Con más opciones que esto, la hoja muestra un buscador. */
const MINIMO_PARA_BUSCAR = 8;

/** Hoja inferior para elegir una opción de un catálogo. */
export function HojaOpciones({ visible, titulo, opciones, elegido, opcionVacia, onElegir, onCerrar }: Props) {
  const styles = useEstilos();
  const colores = useColores();
  const { bottom } = useSafeAreaInsets();
  const [busqueda, setBusqueda] = useState('');

  useEffect(() => {
    if (!visible) setBusqueda('');
  }, [visible]);

  const filas = useMemo(() => {
    const termino = sinAcentos(busqueda.trim());
    const filtradas = termino
      ? opciones.filter(
          (opcion) =>
            sinAcentos(opcion.name).includes(termino) ||
            (!!opcion.detalle && sinAcentos(opcion.detalle).includes(termino)),
        )
      : opciones;

    return opcionVacia && !termino
      ? [{ id: null, name: opcionVacia } as { id: number | null; name: string; detalle?: string }, ...filtradas]
      : filtradas;
  }, [busqueda, opciones, opcionVacia]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCerrar}>
      <KeyboardAvoidingView style={styles.raiz} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.fondo} onPress={onCerrar} accessibilityLabel="Cerrar" />
        <View style={[styles.hoja, { paddingBottom: bottom + 12 }]}>
          <View style={styles.asa} />
          <Text style={styles.titulo}>{titulo}</Text>

          {opciones.length > MINIMO_PARA_BUSCAR && (
            <View style={styles.buscador}>
              <Ionicons name="search" size={16} color={colores.textoSuave} />
              <TextInput
                value={busqueda}
                onChangeText={setBusqueda}
                placeholder="Buscar"
                placeholderTextColor={colores.textoSuave}
                autoCorrect={false}
                style={styles.inputBuscador}
                accessibilityLabel={`Buscar en ${titulo}`}
              />
            </View>
          )}

          <FlatList
            data={filas}
            keyExtractor={(opcion) => String(opcion.id ?? 'vacia')}
            keyboardShouldPersistTaps="handled"
            style={styles.lista}
            ListEmptyComponent={<Text style={styles.sinResultados}>Sin resultados.</Text>}
            renderItem={({ item }) => {
              const activo = item.id === elegido;

              return (
                <Pressable
                  onPress={() => onElegir(item.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: activo }}
                  style={({ pressed }) => [styles.opcion, pressed && styles.opcionPresionada]}
                >
                  <View style={styles.textos}>
                    <Text style={[styles.textoOpcion, activo && styles.textoActivo]}>{item.name}</Text>
                    {!!item.detalle && <Text style={styles.detalle}>{item.detalle}</Text>}
                  </View>
                  {activo && <Ionicons name="checkmark" size={20} color={colores.azul} />}
                </Pressable>
              );
            }}
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const useEstilos = crearEstilos((colores) => ({
  raiz: {
    flex: 1,
  },
  fondo: {
    flex: 1,
    backgroundColor: colores.velo,
  },
  hoja: {
    backgroundColor: colores.fondo,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 8,
    maxHeight: '75%',
  },
  asa: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: colores.borde,
    marginBottom: 8,
  },
  titulo: {
    fontSize: 17,
    fontWeight: '700',
    color: colores.texto,
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  buscador: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    marginHorizontal: 16,
    marginBottom: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.borde,
  },
  inputBuscador: {
    flex: 1,
    fontSize: 15,
    color: colores.texto,
  },
  lista: {
    paddingHorizontal: 8,
  },
  opcion: {
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  opcionPresionada: {
    backgroundColor: colores.superficie,
  },
  textos: {
    flex: 1,
    gap: 2,
  },
  textoOpcion: {
    fontSize: 16,
    color: colores.texto,
  },
  textoActivo: {
    color: colores.azul,
    fontWeight: '600',
  },
  detalle: {
    fontSize: 13,
    color: colores.textoSuave,
  },
  sinResultados: {
    padding: 16,
    textAlign: 'center',
    color: colores.textoSuave,
  },
}));
