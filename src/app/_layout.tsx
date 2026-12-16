import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { SesionProvider, useSesion } from '@/lib/sesion';
import { colores } from '@/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <SesionProvider>
      <OcultarSplashAlCargar />
      <Navegacion />
      <StatusBar style="dark" />
    </SesionProvider>
  );
}

/** Mantiene la pantalla de inicio hasta saber si hay sesión guardada. */
function OcultarSplashAlCargar() {
  const { cargando } = useSesion();

  useEffect(() => {
    if (!cargando) {
      SplashScreen.hide();
    }
  }, [cargando]);

  return null;
}

function Navegacion() {
  const { session, cargando } = useSesion();

  if (cargando) {
    return null;
  }

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colores.fondo } }}>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="login" />
      </Stack.Protected>
    </Stack>
  );
}
