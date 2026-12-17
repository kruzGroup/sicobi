import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, Text, View } from 'react-native';

import { crearEstilos, useColores } from '@/theme';

type Props = {
  etiqueta: string;
  valor: string | null | undefined;
  placeholder: string;
  onPress: () => void;
  icono?: ComponentProps<typeof Ionicons>['name'];
  /** Muestra un botón para dejar el campo vacío. */
  onLimpiar?: () => void;
};

/**
 * Campo que se ve como uno de texto pero abre una lista u otro selector.
 */
export function CampoSeleccion({ etiqueta, valor, placeholder, onPress, icono = 'chevron-down', onLimpiar }: Props) {
  const styles = useEstilos();
  const colores = useColores();
  return (
    <View style={styles.contenedor}>
      <Text style={styles.etiqueta}>{etiqueta}</Text>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${etiqueta}: ${valor || 'sin elegir'}`}
        accessibilityHint="Abre las opciones"
        style={({ pressed }) => [styles.caja, pressed && styles.cajaPresionada]}
      >
        <Text numberOfLines={1} style={[styles.valor, !valor && styles.placeholder]}>
          {valor || placeholder}
        </Text>
        {!!valor && onLimpiar ? (
          <Pressable onPress={onLimpiar} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Quitar ${etiqueta}`}>
            <Ionicons name="close-circle" size={20} color={colores.textoSuave} />
          </Pressable>
        ) : (
          <Ionicons name={icono} size={18} color={colores.textoSuave} />
        )}
      </Pressable>
    </View>
  );
}

const useEstilos = crearEstilos((colores) => ({
  contenedor: {
    gap: 6,
  },
  etiqueta: {
    fontSize: 14,
    fontWeight: '500',
    color: colores.texto,
  },
  caja: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 52,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colores.borde,
    backgroundColor: colores.superficie,
  },
  cajaPresionada: {
    borderColor: colores.azul,
    backgroundColor: colores.fondo,
  },
  valor: {
    flex: 1,
    fontSize: 16,
    color: colores.texto,
  },
  placeholder: {
    color: colores.textoSuave,
  },
}));
