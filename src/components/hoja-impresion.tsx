import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions, type ViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@/components/boton';
import { MensajeError } from '@/components/mensaje-error';
import { VistaEtiqueta } from '@/components/vista-etiqueta';
import { LENGUAJES, type DatosEtiqueta } from '@/lib/etiqueta';
import {
  capturaDe,
  EN_EXPO_GO,
  ErrorDeImpresion,
  imprimirEtiquetas,
  leerImpresora,
  type ImpresoraGuardada,
} from '@/lib/impresora';
import { nombreDeInstitucion } from '@/lib/parametros';
import { colores } from '@/theme';

type Props = {
  visible: boolean;
  codigo: string;
  descripcion: string;
  /** Responsable del bien, en nombre corto. */
  usuario?: string | null;
  onCerrar: () => void;
};

const MAXIMO_COPIAS = 10;

/** Hoja con la vista previa de la etiqueta, el número de copias y el botón de imprimir. */
export function HojaImpresion({ visible, codigo, descripcion, usuario, onCerrar }: Props) {
  const { bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [impresora, setImpresora] = useState<ImpresoraGuardada | null>(null);
  const [institucion, setInstitucion] = useState('');
  const [copias, setCopias] = useState(1);
  const [imprimiendo, setImprimiendo] = useState(false);
  const [enviada, setEnviada] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const vista = useRef<ViewInstance>(null);

  useEffect(() => {
    if (!visible) return;
    setCopias(1);
    setEnviada(false);
    setError(null);
    leerImpresora().then(setImpresora);
    nombreDeInstitucion().then(setInstitucion);
  }, [visible]);

  const datos: DatosEtiqueta = { codigo, descripcion, institucion, usuario };
  const tipo = LENGUAJES.find((opcion) => opcion.valor === impresora?.lenguaje)?.etiqueta;

  const configurar = () => {
    onCerrar();
    router.push('/impresora');
  };

  const imprimir = async () => {
    if (!impresora) return configurar();
    setImprimiendo(true);
    setError(null);
    try {
      await imprimirEtiquetas(impresora, Array.from({ length: copias }, () => datos), capturaDe(vista));
      setEnviada(true);
    } catch (excepcion) {
      setError(excepcion instanceof ErrorDeImpresion ? excepcion.message : 'No se pudo imprimir la etiqueta.');
    }
    setImprimiendo(false);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCerrar}>
      <Pressable style={styles.fondo} onPress={onCerrar} accessibilityLabel="Cerrar" />
      <View style={[styles.hoja, { paddingBottom: bottom + 16 }]}>
        <View style={styles.asa} />
        <Text style={styles.titulo}>Imprimir etiqueta</Text>

        <View style={styles.vista}>
          <VistaEtiqueta ref={vista} datos={datos} ancho={Math.min(width - 64, 340)} />
          <Text style={styles.medida}>50 × 25 mm · vista a escala</Text>
        </View>

        {!institucion && (
          <Text style={styles.nota}>
            El nombre de la institución está vacío. Puedes llenarlo en Menú → Parámetros.
          </Text>
        )}

        <View style={styles.fila}>
          <Text style={styles.etiquetaFila}>Copias</Text>
          <View style={styles.contador}>
            <Pressable
              onPress={() => setCopias((actual) => Math.max(1, actual - 1))}
              disabled={copias <= 1}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Menos copias"
              style={[styles.botonContador, copias <= 1 && styles.deshabilitado]}
            >
              <Ionicons name="remove" size={20} color={colores.azul} />
            </Pressable>
            <Text style={styles.copias} accessibilityLiveRegion="polite">
              {copias}
            </Text>
            <Pressable
              onPress={() => setCopias((actual) => Math.min(MAXIMO_COPIAS, actual + 1))}
              disabled={copias >= MAXIMO_COPIAS}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Más copias"
              style={[styles.botonContador, copias >= MAXIMO_COPIAS && styles.deshabilitado]}
            >
              <Ionicons name="add" size={20} color={colores.azul} />
            </Pressable>
          </View>
        </View>

        <Pressable onPress={configurar} style={styles.fila} accessibilityRole="button">
          <Text style={styles.etiquetaFila}>Impresora</Text>
          <View style={styles.impresora}>
            <Text style={styles.valorFila} numberOfLines={1}>
              {impresora ? `${impresora.nombre}${tipo ? ` · ${tipo}` : ''}` : 'Elegir impresora'}
            </Text>
            <Ionicons name="chevron-forward" size={16} color={colores.textoSuave} />
          </View>
        </Pressable>

        {EN_EXPO_GO && (
          <Text style={styles.nota}>
            En Expo Go solo se ve la vista previa: para imprimir por Bluetooth instala la versión de SICOBI para tu
            celular.
          </Text>
        )}
        <MensajeError mensaje={error} />
        {enviada && <Text style={styles.exito}>Etiqueta enviada a {impresora?.nombre}.</Text>}

        <Boton
          titulo={impresora ? (copias > 1 ? `Imprimir ${copias} etiquetas` : 'Imprimir') : 'Elegir impresora'}
          onPress={imprimir}
          cargando={imprimiendo}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
  },
  hoja: {
    backgroundColor: colores.fondo,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 8,
    paddingHorizontal: 20,
    gap: 14,
  },
  asa: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: colores.borde,
  },
  titulo: {
    fontSize: 17,
    fontWeight: '700',
    color: colores.texto,
  },
  vista: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 18,
    borderRadius: 16,
    backgroundColor: colores.superficie,
  },
  medida: {
    fontSize: 12,
    color: colores.textoSuave,
  },
  nota: {
    fontSize: 13,
    lineHeight: 18,
    color: '#8a500c',
  },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    gap: 12,
  },
  etiquetaFila: {
    fontSize: 16,
    color: colores.texto,
  },
  valorFila: {
    flexShrink: 1,
    fontSize: 15,
    color: colores.textoSuave,
  },
  impresora: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  contador: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  botonContador: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colores.borde,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deshabilitado: {
    opacity: 0.4,
  },
  copias: {
    minWidth: 20,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '600',
    color: colores.texto,
  },
  exito: {
    fontSize: 14,
    color: '#0d6b44',
  },
});
