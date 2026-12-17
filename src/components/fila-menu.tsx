import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { crearEstilos, useColores } from '@/theme';

type Props = {
  titulo: string;
  subtitulo?: string;
  icono?: ComponentProps<typeof Ionicons>['name'];
  derecha?: ReactNode;
  peligro?: boolean;
  ultima?: boolean;
  onPress?: () => void;
};

/**
 * Fila tocable de una lista agrupada. Se resalta al presionarla.
 */
export function FilaMenu({ titulo, subtitulo, icono, derecha, peligro, ultima, onPress }: Props) {
  const styles = useEstilos();
  const colores = useColores();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [styles.fila, pressed && styles.presionada]}
    >
      {icono && (
        <View style={[styles.icono, peligro && styles.iconoPeligro]}>
          <Ionicons name={icono} size={18} color={peligro ? colores.error : colores.azul} />
        </View>
      )}
      <View style={[styles.cuerpo, !ultima && styles.separador]}>
        <View style={styles.textos}>
          <Text style={[styles.titulo, peligro && styles.tituloPeligro]} numberOfLines={1}>
            {titulo}
          </Text>
          {subtitulo ? (
            <Text style={styles.subtitulo} numberOfLines={1}>
              {subtitulo}
            </Text>
          ) : null}
        </View>
        {derecha}
        {onPress && !peligro && (
          <Ionicons name="chevron-forward" size={18} color={colores.textoSuave} />
        )}
      </View>
    </Pressable>
  );
}

/** Contenedor con título para agrupar filas. */
export function GrupoMenu({ titulo, children }: { titulo?: string; children: ReactNode }) {
  const styles = useEstilos();
  return (
    <View style={styles.grupo}>
      {titulo ? <Text style={styles.tituloGrupo}>{titulo}</Text> : null}
      <View style={styles.tarjeta}>{children}</View>
    </View>
  );
}

const useEstilos = crearEstilos((colores) => ({
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    backgroundColor: colores.fondo,
  },
  presionada: {
    backgroundColor: colores.superficie,
  },
  icono: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    backgroundColor: colores.azulFondo,
  },
  iconoPeligro: {
    backgroundColor: colores.errorFondo,
  },
  cuerpo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 56,
    paddingVertical: 10,
    paddingRight: 14,
  },
  separador: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colores.borde,
  },
  textos: {
    flex: 1,
    gap: 2,
  },
  titulo: {
    fontSize: 16,
    color: colores.texto,
  },
  tituloPeligro: {
    color: colores.error,
    fontWeight: '500',
  },
  subtitulo: {
    fontSize: 13,
    color: colores.textoSuave,
  },
  grupo: {
    gap: 8,
  },
  tituloGrupo: {
    marginLeft: 4,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: colores.textoSuave,
  },
  tarjeta: {
    overflow: 'hidden',
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colores.borde,
    backgroundColor: colores.fondo,
  },
}));
