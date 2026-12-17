import { DarkTheme, DefaultTheme, SplashScreen, Stack, ThemeProvider, type Theme } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { DialogoProvider } from '@/components/dialogo';
import { PantallaCarga } from '@/components/pantalla-carga';
import { SesionProvider, useSesion } from '@/lib/sesion';
import { cargarPreferenciaDeTema } from '@/lib/tema';
import { useColores, useTemaOscuro } from '@/theme';

SplashScreen.preventAutoHideAsync();
// Mientras se ve la pantalla de inicio, aplica la preferencia de tema guardada.
cargarPreferenciaDeTema();

export default function RootLayout() {
  const oscuro = useTemaOscuro();
  const colores = useColores();

  // Encabezados, barra de pestañas y fondos de la navegación en los colores del tema.
  const base = oscuro ? DarkTheme : DefaultTheme;
  const tema: Theme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colores.azul,
      background: colores.superficie,
      card: colores.fondo,
      text: colores.texto,
      border: colores.borde,
      notification: colores.error,
    },
  };

  return (
    <ThemeProvider value={tema}>
      <SesionProvider>
        {/* Iconos de la barra de estado claros en tema oscuro y oscuros en tema claro.
            Va antes de la navegación para que una pantalla pueda cambiarla con su propio StatusBar. */}
        <StatusBar style={oscuro ? 'light' : 'dark'} />
        <DialogoProvider>
          <Navegacion />
        </DialogoProvider>
        {/* Encima de todo: animación de carga mientras se revisa la sesión guardada. */}
        <CapaDeCarga />
      </SesionProvider>
    </ThemeProvider>
  );
}

/** La pantalla nativa se quita cuando esta capa ya está dibujada (ver PantallaCarga). */
function CapaDeCarga() {
  const { cargando } = useSesion();
  return <PantallaCarga cargando={cargando} />;
}

function Navegacion() {
  const colores = useColores();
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
