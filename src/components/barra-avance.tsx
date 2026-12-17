import { useEffect, useState } from 'react';
import { Animated, View } from 'react-native';

import { useReducirMovimiento } from '@/lib/use-reducir-movimiento';
import { crearEstilos, movimiento } from '@/theme';

type Props = {
  verificados: number;
  total: number;
  /** Alto de la barra en px. */
  alto?: number;
  /** Texto para lectores de pantalla. */
  etiqueta?: string;
};

/**
 * Barra de avance verde. Se llena con ease-out (600 ms) y, si el número
 * cambia, avanza desde donde estaba. Solo anima escala (hilo nativo).
 */
export function BarraAvance({ verificados, total, alto = 8, etiqueta = 'Avance de verificación' }: Props) {
  const styles = useEstilos();
  const reducirMovimiento = useReducirMovimiento();
  const fraccion = total > 0 ? Math.min(1, verificados / total) : 0;
  const [progreso] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reducirMovimiento) {
      progreso.setValue(fraccion);
      return;
    }
    Animated.timing(progreso, {
      toValue: fraccion,
      duration: 600,
      delay: 150,
      easing: movimiento.easeOut,
      useNativeDriver: true,
    }).start();
  }, [fraccion, progreso, reducirMovimiento]);

  return (
    <View
      style={[styles.pista, { height: alto, borderRadius: alto / 2 }]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={etiqueta}
      accessibilityValue={{ min: 0, max: total, now: verificados }}
    >
      <Animated.View style={[styles.relleno, { borderRadius: alto / 2, transform: [{ scaleX: progreso }] }]} />
    </View>
  );
}

const useEstilos = crearEstilos((colores) => ({
  pista: {
    overflow: 'hidden',
    backgroundColor: colores.borde,
  },
  relleno: {
    height: '100%',
    backgroundColor: colores.verde,
    transformOrigin: 'left',
  },
}));
