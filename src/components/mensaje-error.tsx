import { useEffect, useRef, useState } from 'react';
import { Animated, Text } from 'react-native';

import { useReducirMovimiento } from '@/lib/use-reducir-movimiento';
import { crearEstilos, movimiento } from '@/theme';

type Props = {
  mensaje: string | null;
};

/**
 * Muestra un error con fundido y un leve desplazamiento.
 * Conserva el último texto mientras se desvanece para no cortarlo de golpe.
 */
export function MensajeError({ mensaje }: Props) {
  const styles = useEstilos();
  const reducirMovimiento = useReducirMovimiento();
  const progreso = useRef(new Animated.Value(mensaje ? 1 : 0)).current;
  const [textoVisible, setTextoVisible] = useState(mensaje);

  useEffect(() => {
    if (mensaje) {
      setTextoVisible(mensaje);
      progreso.setValue(0);
    }

    Animated.timing(progreso, {
      toValue: mensaje ? 1 : 0,
      duration: mensaje ? movimiento.entrada : movimiento.cambioDeEstado,
      easing: movimiento.easeOut,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !mensaje) {
        setTextoVisible(null);
      }
    });
  }, [mensaje, progreso]);

  if (!textoVisible) {
    return null;
  }

  const desplazamiento = progreso.interpolate({
    inputRange: [0, 1],
    outputRange: [reducirMovimiento ? 0 : -4, 0],
  });

  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      style={[styles.caja, { opacity: progreso, transform: [{ translateY: desplazamiento }] }]}
    >
      <Text style={styles.texto}>{textoVisible}</Text>
    </Animated.View>
  );
}

const useEstilos = crearEstilos((colores) => ({
  caja: {
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: colores.errorFondo,
  },
  texto: {
    fontSize: 14,
    color: colores.error,
  },
}));
