import { useEffect, useRef, type PropsWithChildren } from 'react';
import { Animated, type StyleProp, type ViewStyle } from 'react-native';

import { useReducirMovimiento } from '@/lib/use-reducir-movimiento';
import { movimiento } from '@/theme';

type Props = PropsWithChildren<{
  /** Posición en la secuencia escalonada (0, 1, 2…). */
  orden?: number;
  /** En falso se muestra sin animación (p. ej. al filtrar una lista). */
  animar?: boolean;
  style?: StyleProp<ViewStyle>;
}>;

/**
 * Entrada suave: fundido + 8 px hacia arriba, escalonada por `orden`.
 * Con "Reducir movimiento" activo, solo hace el fundido.
 */
export function Aparecer({ orden = 0, animar = true, style, children }: Props) {
  const reducirMovimiento = useReducirMovimiento();
  const progreso = useRef(new Animated.Value(animar ? 0 : 1)).current;

  useEffect(() => {
    if (!animar) return;
    Animated.timing(progreso, {
      toValue: 1,
      duration: movimiento.entrada,
      delay: orden * movimiento.escalonado,
      easing: movimiento.easeOut,
      useNativeDriver: true,
    }).start();
  }, [animar, orden, progreso]);

  const desplazamiento = progreso.interpolate({
    inputRange: [0, 1],
    outputRange: [reducirMovimiento ? 0 : 8, 0],
  });

  return (
    <Animated.View
      style={[style, { opacity: progreso, transform: [{ translateY: desplazamiento }] }]}
    >
      {children}
    </Animated.View>
  );
}
