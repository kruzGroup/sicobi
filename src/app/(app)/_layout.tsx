import { Stack } from 'expo-router';

import { useSesion } from '@/lib/sesion';
import { useColores } from '@/theme';

export default function AppLayout() {
  const colores = useColores();
  const { esAdmin, perfil } = useSesion();
  const puedeEditar = !!perfil && perfil.activo && perfil.rol !== 'consulta';

  return (
    <Stack
      screenOptions={{
        headerTintColor: colores.azul,
        headerTitleStyle: { color: colores.texto },
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
        headerStyle: { backgroundColor: colores.superficie },
        contentStyle: { backgroundColor: colores.superficie },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="perfil" options={{ title: 'Mi perfil' }} />
      <Stack.Screen name="bienes/[id]" options={{ title: 'Bien' }} />

      <Stack.Protected guard={puedeEditar}>
        <Stack.Screen name="bienes/nuevo" options={{ title: 'Registrar bien', presentation: 'modal' }} />
        <Stack.Screen name="bienes/editar/[id]" options={{ title: 'Editar bien', presentation: 'modal' }} />
        <Stack.Screen name="impresora" options={{ title: 'Impresora de etiquetas' }} />
        <Stack.Screen name="levantamiento/index" options={{ title: 'Levantamiento' }} />
        <Stack.Screen name="levantamiento/[id]" options={{ title: 'Departamento' }} />
        <Stack.Screen name="levantamiento/escanear" options={{ title: 'Verificar bien', presentation: 'modal' }} />
      </Stack.Protected>

      <Stack.Protected guard={esAdmin}>
        <Stack.Screen name="usuarios/index" options={{ title: 'Usuarios' }} />
        <Stack.Screen name="usuarios/nuevo" options={{ title: 'Nuevo usuario', presentation: 'modal' }} />
        <Stack.Screen name="usuarios/[id]" options={{ title: 'Usuario' }} />
        <Stack.Screen name="parametros" options={{ title: 'Parámetros' }} />
      </Stack.Protected>
    </Stack>
  );
}
