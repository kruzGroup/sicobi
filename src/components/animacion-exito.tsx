import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';

import { useReducirMovimiento } from '@/lib/use-reducir-movimiento';
import { crearEstilos, movimiento, useColores } from '@/theme';

const LADO = 120;
const CIRCULO = 72;
const GROSOR_ARCO = 4;
const PUNTOS = 12;
const PUNTO = 5;
const RADIO_INICIAL = CIRCULO / 2 + 6;
const RADIO_FINAL = LADO / 2 - PUNTO;

/** Duración total: 1.1 s. */
const T = {
  arco: 520,
  circulo: 320,
  palomita: 220,
  puntos: 480,
};

/**
 * Animación de tarea completada (la de assets/completed-task.gif), hecha con
 * Animated para que funcione en Expo Go y en la app instalada sin módulos
 * nativos extra: un arco gira, aparece el círculo verde con la palomita y
 * salta un destello de puntos. Todo con transform y opacidad (hilo nativo).
 * Con "Reducir movimiento" se muestra directamente el círculo con la palomita.
 */
export function AnimacionExito() {
  const styles = useEstilos();
  const colores = useColores();
  const reducirMovimiento = useReducirMovimiento();
  const [arco] = useState(() => new Animated.Value(0));
  const [circulo] = useState(() => new Animated.Value(0));
  const [palomita] = useState(() => new Animated.Value(0));
  const [puntos] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reducirMovimiento) {
      circulo.setValue(1);
      palomita.setValue(1);
      return;
    }
    const animacion = Animated.sequence([
      Animated.timing(arco, { toValue: 1, duration: T.arco, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
      Animated.parallel([
        Animated.timing(circulo, {
          toValue: 1,
          duration: T.circulo,
          easing: Easing.out(Easing.back(1.8)),
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.delay(90),
          Animated.timing(palomita, {
            toValue: 1,
            duration: T.palomita,
            easing: movimiento.easeOut,
            useNativeDriver: true,
          }),
        ]),
        Animated.timing(puntos, { toValue: 1, duration: T.puntos, easing: movimiento.easeOut, useNativeDriver: true }),
      ]),
    ]);
    animacion.start();
    return () => animacion.stop();
  }, [arco, circulo, palomita, puntos, reducirMovimiento]);

  const giro = arco.interpolate({ inputRange: [0, 1], outputRange: ['-90deg', '450deg'] });
  const opacidadArco = arco.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] });
  const escalaCirculo = circulo.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] });
  const opacidadCirculo = circulo.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] });
  const escalaPalomita = palomita.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] });
  const radioPuntos = puntos.interpolate({ inputRange: [0, 1], outputRange: [-RADIO_INICIAL, -RADIO_FINAL] });
  const opacidadPuntos = puntos.interpolate({ inputRange: [0, 0.15, 0.6, 1], outputRange: [0, 1, 1, 0] });

  return (
    <View style={styles.caja} accessible={false} importantForAccessibility="no-hide-descendants">
      {!reducirMovimiento && (
        <Animated.View
          style={[
            styles.arco,
            { borderTopColor: colores.verde, opacity: opacidadArco, transform: [{ rotate: giro }] },
          ]}
        />
      )}

      {!reducirMovimiento &&
        Array.from({ length: PUNTOS }, (_, indice) => (
          <Animated.View
            key={indice}
            style={[
              styles.punto,
              {
                backgroundColor: colores.verde,
                opacity: opacidadPuntos,
                transform: [{ rotate: `${(360 / PUNTOS) * indice}deg` }, { translateY: radioPuntos }],
              },
            ]}
          />
        ))}

      <Animated.View
        style={[
          styles.circulo,
          { backgroundColor: colores.verde, opacity: opacidadCirculo, transform: [{ scale: escalaCirculo }] },
        ]}
      >
        <Animated.View style={{ opacity: palomita, transform: [{ scale: escalaPalomita }] }}>
          <Ionicons name="checkmark" size={40} color={colores.sobreColor} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const useEstilos = crearEstilos(() => ({
  caja: {
    width: LADO,
    height: LADO,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arco: {
    position: 'absolute',
    width: CIRCULO,
    height: CIRCULO,
    borderRadius: CIRCULO / 2,
    borderWidth: GROSOR_ARCO,
    borderColor: 'transparent',
  },
  punto: {
    position: 'absolute',
    width: PUNTO,
    height: PUNTO,
    borderRadius: PUNTO / 2,
  },
  circulo: {
    width: CIRCULO,
    height: CIRCULO,
    borderRadius: CIRCULO / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
