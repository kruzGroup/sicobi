import Ionicons from '@expo/vector-icons/Ionicons';
import { Platform, Text, View } from 'react-native';

import { Insignia } from '@/components/insignia';
import { Presionable } from '@/components/presionable';
import { estadoDe, estiloDeCategoria, type BienResumen } from '@/lib/bienes';
import { crearEstilos, useColores } from '@/theme';

export const FUENTE_MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });

type Props = {
  bien: BienResumen;
  onPress: () => void;
};

/**
 * Fila de la lista de bienes (opción A): icono de la categoría, descripción,
 * código, departamento · distrito y el estado. Los descargados se ven atenuados.
 */
export function FilaBien({ bien, onPress }: Props) {
  const styles = useEstilos();
  const colores = useColores();
  const estado = estadoDe(bien.estado);
  const categoria = estiloDeCategoria(bien.categorias?.name, colores);
  const ubicacion = [bien.departamentos?.name, bien.distritos?.name].filter(Boolean).join(' · ');

  return (
    <Presionable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${bien.descripcion}, código ${bien.codigo}, ${estado.etiqueta}`}
      accessibilityHint="Abre el detalle del bien"
      style={[styles.fila, bien.estado === 'descargado' && styles.atenuada]}
    >
      <View style={[styles.icono, { backgroundColor: categoria.fondo }]}>
        <Ionicons name={categoria.icono} size={26} color={categoria.color} />
      </View>

      <View style={styles.textos}>
        <Text numberOfLines={1} style={styles.descripcion}>
          {bien.descripcion}
        </Text>
        <Text style={styles.codigo}>{bien.codigo}</Text>
        {!!ubicacion && (
          <Text numberOfLines={1} style={styles.ubicacion}>
            {ubicacion}
          </Text>
        )}
      </View>

      <View style={styles.estado}>
        <Insignia texto={estado.etiqueta} tono={estado.tono} />
      </View>
    </Presionable>
  );
}

const useEstilos = crearEstilos((colores) => ({
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colores.bordeSuave,
    backgroundColor: colores.fondo,
  },
  atenuada: {
    opacity: 0.65,
  },
  icono: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textos: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  descripcion: {
    fontSize: 15,
    fontWeight: '600',
    color: colores.texto,
  },
  codigo: {
    fontFamily: FUENTE_MONO,
    fontSize: 12,
    color: colores.textoMedio,
  },
  ubicacion: {
    fontSize: 12,
    color: colores.textoSuave,
  },
  estado: {
    alignSelf: 'flex-start',
  },
}));
