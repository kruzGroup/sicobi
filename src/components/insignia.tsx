import { StyleSheet, Text, View } from 'react-native';

import type { Rol } from '@/lib/tipos';
import { etiquetaDeRol } from '@/lib/tipos';
import { colores } from '@/theme';

type Tono = 'morado' | 'azul' | 'verde' | 'naranja' | 'gris' | 'rojo';

/** Texto y fondo con contraste de lectura suficiente (≥ 4.5:1). */
const TONOS: Record<Tono, { fondo: string; texto: string }> = {
  morado: { fondo: '#f1ecfb', texto: '#5b2ea6' },
  azul: { fondo: '#eef2fb', texto: colores.azul },
  verde: { fondo: '#e8f6ef', texto: '#0d6b44' },
  naranja: { fondo: '#fdf3e6', texto: '#8a500c' },
  gris: { fondo: '#f1f5f9', texto: '#475569' },
  rojo: { fondo: colores.errorFondo, texto: colores.error },
};

export function Insignia({ texto, tono = 'gris' }: { texto: string; tono?: Tono }) {
  return (
    <View style={[styles.insignia, { backgroundColor: TONOS[tono].fondo }]}>
      <Text style={[styles.texto, { color: TONOS[tono].texto }]}>{texto}</Text>
    </View>
  );
}

const TONO_DE_ROL: Record<Rol, Tono> = {
  superadmin: 'morado',
  admin: 'azul',
  usuario: 'verde',
  consulta: 'naranja',
};

/** Insignia del rol; `apagada` la muestra en gris (usuario inactivo). */
export function InsigniaRol({ rol, apagada = false }: { rol: Rol; apagada?: boolean }) {
  return <Insignia texto={etiquetaDeRol(rol)} tono={apagada ? 'gris' : TONO_DE_ROL[rol]} />;
}

const styles = StyleSheet.create({
  insignia: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  texto: {
    fontSize: 12,
    fontWeight: '600',
  },
});
