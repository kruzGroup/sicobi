import { SplashScreen } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Animated, Easing, Image, StyleSheet } from 'react-native';

import { useReducirMovimiento } from '@/lib/use-reducir-movimiento';
import { crearEstilos, movimiento, useTemaOscuro } from '@/theme';

/** Logos recortados a su contorno, con el mismo margen: a color y en blanco se ven del mismo tamaño. */
const LOGO = require('../../assets/splash-logo.png');
const LOGO_BLANCO = require('../../assets/splash-logo-blanco.png');

/**
 * Ancho del logo en pantalla. Es el mismo `imageWidth` del splash nativo en
 * app.json, así el logo queda exactamente en el mismo lugar y tamaño al pasar
 * de la pantalla nativa a esta.
 */
export const ANCHO_LOGO_CARGA = 260;

/** Diámetro y grosor del anillo que gira alrededor del logo. */
const DIAMETRO_ANILLO = 300;
const GROSOR_ANILLO = 3;

/**
 * Colores de cada tema. Deben coincidir con app.json (expo-splash-screen):
 * `backgroundColor` y su variante `dark`.
 */
const TEMAS = {
  claro: { fondo: '#ffffff', pista: 'rgba(31, 58, 147, 0.12)', tramo: '#1f3a93', logo: LOGO },
  oscuro: { fondo: '#1b2a5e', pista: 'rgba(255, 255, 255, 0.15)', tramo: '#ffffff', logo: LOGO_BLANCO },
};

/** Una vuelta completa del anillo. */
const VUELTA = 1000;

type Props = {
  /** Mientras sea verdadero se ve la animación; al pasar a falso se desvanece y se quita. */
  cargando: boolean;
};

/**
 * Pantalla de carga con un anillo fino que gira alrededor del logo mientras se
 * revisa la sesión guardada. Va encima de la navegación y, al terminar, se
 * desvanece en 200 ms.
 * - Tema claro: logo a color sobre blanco, anillo azul.
 * - Tema oscuro: logo blanco sobre el azul de marca, anillo blanco.
 * La pantalla nativa (app.json, con su variante `dark`) muestra el mismo logo,
 * quieto y sin anillo, sobre el mismo fondo: el logo no se mueve y el anillo
 * aparece con un fundido.
 */
export function PantallaCarga({ cargando }: Props) {
  const styles = useEstilos();
  const oscuro = useTemaOscuro();
  const tema = oscuro ? TEMAS.oscuro : TEMAS.claro;
  const reducirMovimiento = useReducirMovimiento();
  const [visible, setVisible] = useState(true);
  const [opacidad] = useState(() => new Animated.Value(1));
  const [entradaAnillo] = useState(() => new Animated.Value(0));
  const [giro] = useState(() => new Animated.Value(0));

  // El anillo aparece con un fundido y gira sin parar. Solo opacidad y rotación:
  // corren fuera del hilo de JS aunque la app esté cargando.
  useEffect(() => {
    Animated.timing(entradaAnillo, {
      toValue: 1,
      duration: 200,
      easing: movimiento.easeOut,
      useNativeDriver: true,
    }).start();
    if (reducirMovimiento) return;
    const animacion = Animated.loop(
      Animated.timing(giro, { toValue: 1, duration: VUELTA, easing: Easing.linear, useNativeDriver: true }),
    );
    animacion.start();
    return () => animacion.stop();
  }, [entradaAnillo, giro, reducirMovimiento]);

  // Al terminar la carga, se desvanece y se quita.
  useEffect(() => {
    if (cargando) return;
    Animated.timing(opacidad, {
      toValue: 0,
      duration: 200,
      easing: movimiento.easeOut,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setVisible(false);
    });
  }, [cargando, opacidad]);

  if (!visible) return null;

  const rotacion = giro.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <Animated.View
      style={[styles.capa, { backgroundColor: tema.fondo, opacity: opacidad }]}
      pointerEvents={cargando ? 'auto' : 'none'}
      // En cuanto esta pantalla está dibujada, se quita la nativa: se ven iguales.
      onLayout={() => SplashScreen.hide()}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Cargando SICOBI"
    >
      <StatusBar style={oscuro ? 'light' : 'dark'} />
      <Animated.View
        style={[
          styles.anillo,
          {
            borderColor: tema.pista,
            borderTopColor: tema.tramo,
            opacity: entradaAnillo,
            transform: [{ rotate: rotacion }],
          },
        ]}
      />
      <Image source={tema.logo} style={styles.logo} resizeMode="contain" accessibilityIgnoresInvertColors />
    </Animated.View>
  );
}

const useEstilos = crearEstilos(() => ({
  capa: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  anillo: {
    position: 'absolute',
    width: DIAMETRO_ANILLO,
    height: DIAMETRO_ANILLO,
    borderRadius: DIAMETRO_ANILLO / 2,
    borderWidth: GROSOR_ANILLO,
  },
  logo: {
    width: ANCHO_LOGO_CARGA,
    height: ANCHO_LOGO_CARGA,
  },
}));
