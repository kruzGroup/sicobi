import { useRef, type ReactNode } from 'react';
import { Animated, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { movimiento } from '@/theme';

type Props = Omit<PressableProps, 'style' | 'children'> & {
  /** Escala al presionar (0.95–0.98). */
  escala?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/**
 * Elemento tocable que se encoge levemente al presionarlo, para que la
 * interfaz se sienta atenta al toque.
 */
export function Presionable({ escala = 0.97, style, children, onPressIn, onPressOut, ...props }: Props) {
  const valor = useRef(new Animated.Value(1)).current;

  const animar = (destino: number) => {
    Animated.timing(valor, {
      toValue: destino,
      duration: movimiento.presion,
      easing: movimiento.easeOut,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Pressable
      {...props}
      onPressIn={(evento) => {
        animar(escala);
        onPressIn?.(evento);
      }}
      onPressOut={(evento) => {
        animar(1);
        onPressOut?.(evento);
      }}
    >
      <Animated.View style={[style, { transform: [{ scale: valor }] }]}>{children}</Animated.View>
    </Pressable>
  );
}
