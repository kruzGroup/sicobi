import { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, View } from 'react-native';

import { crearEstilos, movimiento, useColores } from '@/theme';

type Props = {
  titulo: string;
  onPress: () => void;
  cargando?: boolean;
  variante?: 'primario' | 'secundario';
};

/**
 * Botón que se encoge levemente al tocarlo (0.97) y cambia a un indicador
 * de carga con un fundido corto. Mientras carga, ignora nuevos toques.
 */
export function Boton({ titulo, onPress, cargando = false, variante = 'primario' }: Props) {
  const styles = useEstilos();
  const colores = useColores();
  const escala = useRef(new Animated.Value(1)).current;
  const progresoCarga = useRef(new Animated.Value(cargando ? 1 : 0)).current;
  const esPrimario = variante === 'primario';

  useEffect(() => {
    Animated.timing(progresoCarga, {
      toValue: cargando ? 1 : 0,
      duration: movimiento.cambioDeEstado,
      easing: movimiento.easeOut,
      useNativeDriver: true,
    }).start();
  }, [cargando, progresoCarga]);

  const animarEscala = (valor: number) => {
    Animated.timing(escala, {
      toValue: valor,
      duration: movimiento.presion,
      easing: movimiento.easeOut,
      useNativeDriver: true,
    }).start();
  };

  const opacidadTexto = progresoCarga.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => animarEscala(0.97)}
      onPressOut={() => animarEscala(1)}
      disabled={cargando}
      accessibilityRole="button"
      accessibilityLabel={titulo}
      accessibilityState={{ busy: cargando, disabled: cargando }}
    >
      {({ pressed }) => (
        <Animated.View
          style={[
            styles.base,
            esPrimario ? styles.primario : styles.secundario,
            pressed && esPrimario && styles.primarioPresionado,
            pressed && !esPrimario && styles.secundarioPresionado,
            { transform: [{ scale: escala }] },
          ]}
        >
          <Animated.Text
            style={[styles.texto, !esPrimario && styles.textoSecundario, { opacity: opacidadTexto }]}
          >
            {titulo}
          </Animated.Text>
          <Animated.View style={[StyleSheet.absoluteFill, styles.centro, { opacity: progresoCarga }]}>
            <View pointerEvents="none">
              <ActivityIndicator color={esPrimario ? colores.sobreColor : colores.azul} />
            </View>
          </Animated.View>
        </Animated.View>
      )}
    </Pressable>
  );
}

const useEstilos = crearEstilos((colores) => ({
  base: {
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  primario: {
    backgroundColor: colores.primario,
  },
  primarioPresionado: {
    backgroundColor: colores.primarioPresionado,
  },
  secundario: {
    backgroundColor: colores.fondo,
    borderWidth: 1,
    borderColor: colores.borde,
  },
  secundarioPresionado: {
    backgroundColor: colores.superficie,
  },
  texto: {
    color: colores.sobreColor,
    fontSize: 16,
    fontWeight: '600',
  },
  textoSecundario: {
    color: colores.texto,
  },
  centro: {
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
