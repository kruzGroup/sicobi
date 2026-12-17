import Ionicons from '@expo/vector-icons/Ionicons';
import type { PropsWithChildren } from 'react';
import { Text, View, type LayoutChangeEvent } from 'react-native';

import { Aparecer } from '@/components/aparecer';
import { Presionable } from '@/components/presionable';
import { crearEstilos, useColores } from '@/theme';

export type EstadoPaso = 'listo' | 'actual' | 'pendiente';

type Props = PropsWithChildren<{
  numero: number;
  titulo: string;
  estado: EstadoPaso;
  /** Lo que se llenó en el paso; se muestra cuando está plegado y listo. */
  resumen?: string;
  opcional?: boolean;
  onAbrir: () => void;
  onLayout?: (evento: LayoutChangeEvent) => void;
}>;

/**
 * Un paso del formulario: abierto muestra sus campos; plegado muestra su
 * número (o un check si ya está listo) y un resumen de lo que se llenó.
 */
export function PasoPlegable({ numero, titulo, estado, resumen, opcional, onAbrir, onLayout, children }: Props) {
  const styles = useEstilos();
  const colores = useColores();
  if (estado === 'actual') {
    return (
      <View style={[styles.tarjeta, styles.abierta]} onLayout={onLayout}>
        <View style={styles.encabezado}>
          <View style={[styles.indicador, styles.indicadorActual]}>
            <Text style={styles.numeroActual}>{numero}</Text>
          </View>
          <Text style={styles.titulo} accessibilityRole="header">
            {titulo}
          </Text>
          {opcional && <Text style={styles.opcional}>Opcional</Text>}
        </View>
        <Aparecer style={styles.campos}>{children}</Aparecer>
      </View>
    );
  }

  const listo = estado === 'listo';

  return (
    <View onLayout={onLayout}>
      <Presionable
        escala={0.98}
        onPress={onAbrir}
        accessibilityRole="button"
        accessibilityLabel={`${titulo}${listo ? ', listo' : ''}${resumen ? `: ${resumen}` : ''}`}
        accessibilityHint={listo ? 'Abre el paso para editarlo' : 'Abre el paso'}
        style={[styles.tarjeta, styles.plegada]}
      >
        <View style={[styles.indicador, listo ? styles.indicadorListo : styles.indicadorPendiente]}>
          {listo ? (
            <Ionicons name="checkmark" size={16} color={colores.sobreColor} />
          ) : (
            <Text style={styles.numeroPendiente}>{numero}</Text>
          )}
        </View>
        <View style={styles.textos}>
          <Text style={[styles.titulo, !listo && styles.tituloPendiente]}>{titulo}</Text>
          {listo && !!resumen && (
            <Text style={styles.resumen} numberOfLines={2}>
              {resumen}
            </Text>
          )}
        </View>
        {listo ? (
          <Text style={styles.editar}>Editar</Text>
        ) : (
          opcional && <Text style={styles.opcional}>Opcional</Text>
        )}
      </Presionable>
    </View>
  );
}

const useEstilos = crearEstilos((colores) => ({
  tarjeta: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colores.borde,
    backgroundColor: colores.fondo,
  },
  abierta: {
    borderWidth: 1.5,
    borderColor: colores.azul,
    padding: 16,
    gap: 14,
  },
  plegada: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  encabezado: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  campos: {
    gap: 16,
  },
  indicador: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indicadorActual: {
    backgroundColor: colores.primario,
  },
  indicadorListo: {
    backgroundColor: colores.verde,
  },
  indicadorPendiente: {
    borderWidth: 1.5,
    borderColor: colores.bordeFuerte,
  },
  numeroActual: {
    fontSize: 14,
    fontWeight: '700',
    color: colores.sobreColor,
  },
  numeroPendiente: {
    fontSize: 14,
    fontWeight: '600',
    color: colores.textoSuave,
  },
  textos: {
    flex: 1,
    gap: 2,
  },
  titulo: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: colores.texto,
  },
  tituloPendiente: {
    fontWeight: '500',
    color: colores.textoMedio,
  },
  resumen: {
    fontSize: 13,
    color: colores.textoSuave,
  },
  editar: {
    fontSize: 14,
    fontWeight: '600',
    color: colores.azul,
  },
  opcional: {
    fontSize: 12,
    fontWeight: '500',
    color: colores.textoMedio,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colores.grisFondo,
    overflow: 'hidden',
  },
}));
