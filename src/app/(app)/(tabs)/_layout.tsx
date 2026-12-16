import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { colores } from '@/theme';

type NombreIcono = ComponentProps<typeof Ionicons>['name'];

function icono(activo: NombreIcono, inactivo: NombreIcono) {
  return ({ color, focused }: { color: ColorValue; focused: boolean }) => (
    <Ionicons name={focused ? activo : inactivo} size={24} color={typeof color === 'string' ? color : undefined} />
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colores.azul,
        tabBarInactiveTintColor: colores.textoSuave,
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colores.superficie },
        headerTitleStyle: { color: colores.texto },
        sceneStyle: { backgroundColor: colores.superficie },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Inicio', tabBarIcon: icono('home', 'home-outline') }}
      />
      <Tabs.Screen
        name="bienes"
        options={{ title: 'Bienes', tabBarIcon: icono('cube', 'cube-outline') }}
      />
      <Tabs.Screen
        name="escanear"
        options={{ title: 'Escanear', tabBarIcon: icono('scan', 'scan-outline') }}
      />
      <Tabs.Screen
        name="menu"
        options={{ title: 'Menú', tabBarIcon: icono('menu', 'menu-outline') }}
      />
    </Tabs>
  );
}
