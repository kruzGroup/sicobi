import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Aparecer } from '@/components/aparecer';
import { colores } from '@/theme';

type Props = {
  icono: ComponentProps<typeof Ionicons>['name'];
  titulo: string;
  descripcion: string;
};

/** Pantalla provisional para secciones que todavía no existen. */
export function Proximamente({ icono, titulo, descripcion }: Props) {
  return (
    <View style={styles.pantalla}>
      <Aparecer style={styles.centro}>
        <View style={styles.circulo}>
          <Ionicons name={icono} size={32} color={colores.azul} />
        </View>
        <Text style={styles.titulo}>{titulo}</Text>
        <Text style={styles.descripcion}>{descripcion}</Text>
      </Aparecer>
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: {
    flex: 1,
    justifyContent: 'center',
    padding: 32,
  },
  centro: {
    alignItems: 'center',
  },
  circulo: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#eef2fb',
  },
  titulo: {
    marginTop: 16,
    fontSize: 18,
    fontWeight: '600',
    color: colores.texto,
  },
  descripcion: {
    marginTop: 6,
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
    color: colores.textoSuave,
  },
});
