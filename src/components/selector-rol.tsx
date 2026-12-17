import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ROLES, type Rol } from '@/lib/tipos';
import { crearEstilos, useColores } from '@/theme';

type Props = {
  valor: Rol;
  onCambiar: (rol: Rol) => void;
  deshabilitado?: boolean;
  /** Muestra la opción superadmin (solo para un superadmin). */
  incluirSuperadmin?: boolean;
};

/**
 * Lista de roles con su descripción; el elegido queda marcado.
 */
export function SelectorRol({ valor, onCambiar, deshabilitado = false, incluirSuperadmin = false }: Props) {
  const styles = useEstilos();
  const colores = useColores();
  const opciones = ROLES.filter(
    (opcion) => opcion.valor !== 'superadmin' || incluirSuperadmin || valor === 'superadmin',
  );

  return (
    <View style={styles.contenedor} accessibilityRole="radiogroup">
      {opciones.map((opcion, indice) => {
        const elegido = opcion.valor === valor;

        return (
          <Pressable
            key={opcion.valor}
            onPress={() => onCambiar(opcion.valor)}
            disabled={deshabilitado}
            accessibilityRole="radio"
            accessibilityState={{ checked: elegido, disabled: deshabilitado }}
            style={({ pressed }) => [
              styles.opcion,
              indice > 0 && styles.separador,
              pressed && styles.presionada,
              deshabilitado && styles.deshabilitada,
            ]}
          >
            <View style={styles.textos}>
              <Text style={[styles.titulo, elegido && styles.tituloElegido]}>{opcion.etiqueta}</Text>
              <Text style={styles.descripcion}>{opcion.descripcion}</Text>
            </View>
            <Ionicons
              name={elegido ? 'checkmark-circle' : 'ellipse-outline'}
              size={22}
              color={elegido ? colores.azul : colores.borde}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const useEstilos = crearEstilos((colores) => ({
  contenedor: {
    overflow: 'hidden',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colores.borde,
  },
  opcion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colores.fondo,
  },
  separador: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colores.borde,
  },
  presionada: {
    backgroundColor: colores.superficie,
  },
  deshabilitada: {
    opacity: 0.5,
  },
  textos: {
    flex: 1,
    gap: 2,
  },
  titulo: {
    fontSize: 15,
    color: colores.texto,
  },
  tituloElegido: {
    fontWeight: '600',
    color: colores.azul,
  },
  descripcion: {
    fontSize: 13,
    color: colores.textoSuave,
  },
}));
