import { Text, View } from 'react-native';

import type { Rol } from '@/lib/tipos';
import { etiquetaDeRol } from '@/lib/tipos';
import { crearEstilos, useColores, type Colores } from '@/theme';

type Tono = 'morado' | 'azul' | 'verde' | 'naranja' | 'gris' | 'rojo';

/** Texto y fondo con contraste de lectura suficiente (≥ 4.5:1) en los dos temas. */
function colorDeTono(tono: Tono, colores: Colores): { fondo: string; texto: string } {
  switch (tono) {
    case 'morado':
      return { fondo: colores.moradoFondo, texto: colores.moradoTexto };
    case 'azul':
      return { fondo: colores.azulFondo, texto: colores.azul };
    case 'verde':
      return { fondo: colores.verdeFondo, texto: colores.verdeTexto };
    case 'naranja':
      return { fondo: colores.naranjaFondo, texto: colores.naranjaTexto };
    case 'gris':
      return { fondo: colores.grisFondo, texto: colores.textoMedio };
    case 'rojo':
      return { fondo: colores.errorFondo, texto: colores.error };
  }
}

export function Insignia({ texto, tono = 'gris' }: { texto: string; tono?: Tono }) {
  const styles = useEstilos();
  const { fondo, texto: colorTexto } = colorDeTono(tono, useColores());
  return (
    <View style={[styles.insignia, { backgroundColor: fondo }]}>
      <Text style={[styles.texto, { color: colorTexto }]}>{texto}</Text>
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

const useEstilos = crearEstilos((colores) => ({
  insignia: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  texto: {
    fontSize: 12,
    fontWeight: '600',
  },
}));
