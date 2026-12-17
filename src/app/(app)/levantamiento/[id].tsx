import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Aparecer } from '@/components/aparecer';
import { BarraAvance } from '@/components/barra-avance';
import { useDialogo } from '@/components/dialogo';
import { MensajeError } from '@/components/mensaje-error';
import { Presionable } from '@/components/presionable';
import { tomarVerificado, verificadoEsteMes } from '@/lib/levantamiento';
import { supabase } from '@/lib/supabase';
import { esHoy, formatearFecha, nombreDelMes, plural } from '@/lib/texto';
import { crearEstilos, useColores } from '@/theme';

type BienDelDepartamento = {
  id: number;
  codigo: string;
  descripcion: string;
  ubicacion: string | null;
  verificado_at: string | null;
};

type Pestana = 'pendientes' | 'verificados';

/** Solo las primeras filas entran escalonadas, y solo en la primera carga. */
const MAXIMO_ESCALONADO = 8;
/** Espera a que se cierre el escáner antes de abrir la tarjeta de éxito. */
const ESPERA_CIERRE_ESCANER = 400;

/** "9:42" si fue hoy; si no, "12 dic 2026". */
function cuandoSeVerifico(iso: string): string {
  if (!esHoy(iso)) return formatearFecha(iso);
  const fecha = new Date(iso);
  return `${fecha.getHours()}:${String(fecha.getMinutes()).padStart(2, '0')}`;
}

/**
 * Levantamiento de un departamento: avance del mes, bienes pendientes y
 * verificados, y "Escanear siguiente" fijo abajo. Cada bien escaneado pasa
 * de Pendientes a Verificados al volver.
 */
export default function LevantamientoDepartamento() {
  const styles = useEstilos();
  const colores = useColores();
  const { bottom } = useSafeAreaInsets();
  const { id, nombre } = useLocalSearchParams<{
    id: string;
    nombre?: string;
  }>();
  const [bienes, setBienes] = useState<BienDelDepartamento[] | null>(null);
  const [pestana, setPestana] = useState<Pestana>('pendientes');
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [escalonar, setEscalonar] = useState(true);
  const { exito } = useDialogo();

  const cargar = useCallback(async () => {
    const { data, error: errorAlCargar } = await supabase
      .from('bienes')
      .select('id, codigo, descripcion, ubicacion, verificado_at')
      .eq('departamento_id', Number(id))
      .neq('estado', 'descargado')
      .order('ubicacion', { nullsFirst: false })
      .order('codigo');
    if (errorAlCargar) {
      setError('No se pudieron cargar los bienes. Revisa tu conexión.');
      return;
    }
    setBienes(data);
    setError(null);
  }, [id]);

  // Al volver del escáner se recarga y se confirma el bien verificado con la tarjeta de éxito.
  useFocusEffect(
    useCallback(() => {
      const verificado = tomarVerificado();
      let temporizador: ReturnType<typeof setTimeout> | undefined;
      if (verificado) {
        setEscalonar(false);
        temporizador = setTimeout(
          () => exito({ titulo: 'Bien verificado', mensaje: verificado.descripcion }),
          ESPERA_CIERRE_ESCANER,
        );
      }
      cargar();
      return () => clearTimeout(temporizador);
    }, [cargar, exito]),
  );

  const refrescar = async () => {
    setRefrescando(true);
    await cargar();
    setRefrescando(false);
  };

  const cambiarPestana = (nueva: Pestana) => {
    setEscalonar(false);
    setPestana(nueva);
  };

  const escanear = () =>
    router.push({
      pathname: '/levantamiento/escanear',
      params: { departamento: id, nombre: nombre ?? '' },
    });

  const pendientes = (bienes ?? []).filter((bien) => !verificadoEsteMes(bien.verificado_at));
  const verificados = (bienes ?? [])
    .filter((bien) => verificadoEsteMes(bien.verificado_at))
    .sort((a, b) => b.verificado_at!.localeCompare(a.verificado_at!));
  const total = bienes?.length ?? 0;
  const lista = pestana === 'pendientes' ? pendientes : verificados;
  const porcentaje = total > 0 ? Math.round((verificados.length / total) * 100) : 0;

  return (
    <View style={styles.pantalla}>
      <Stack.Screen options={{ title: nombre || 'Departamento' }} />

      {!bienes && !error ? (
        <ActivityIndicator color={colores.azul} style={styles.cargando} />
      ) : (
        <FlatList
          data={lista}
          keyExtractor={(bien) => String(bien.id)}
          contentContainerStyle={[styles.contenido, { paddingBottom: bottom + 96 }]}
          refreshControl={<RefreshControl refreshing={refrescando} onRefresh={refrescar} tintColor={colores.azul} />}
          ListHeaderComponent={
            <View style={styles.cabecera}>
              <MensajeError mensaje={error} />

              <Aparecer orden={0} animar={escalonar} style={styles.tarjeta}>
                <View style={styles.filaAvance}>
                  <Text style={styles.cifra}>
                    {verificados.length} <Text style={styles.deTotal}>de {total}</Text>
                  </Text>
                  <Text style={styles.porcentaje}>{porcentaje} %</Text>
                </View>
                <BarraAvance
                  verificados={verificados.length}
                  total={total}
                  etiqueta={`Avance del levantamiento de ${nombreDelMes()}`}
                />
                <Text style={styles.faltan}>
                  {pendientes.length === 0
                    ? `Todo verificado en ${nombreDelMes()}`
                    : `Faltan ${plural(pendientes.length, 'bien', 'bienes')} por verificar`}
                </Text>
              </Aparecer>

              <Aparecer orden={1} animar={escalonar} style={styles.pestanas}>
                <BotonPestana
                  texto={`Pendientes · ${pendientes.length}`}
                  activa={pestana === 'pendientes'}
                  onPress={() => cambiarPestana('pendientes')}
                />
                <BotonPestana
                  texto={`Verificados · ${verificados.length}`}
                  activa={pestana === 'verificados'}
                  onPress={() => cambiarPestana('verificados')}
                />
              </Aparecer>
            </View>
          }
          ListEmptyComponent={
            bienes ? (
              <Text style={styles.vacio}>
                {pestana === 'pendientes'
                  ? 'No falta ningún bien: el departamento está completo este mes.'
                  : 'Aún no se ha verificado ningún bien este mes.'}
              </Text>
            ) : undefined
          }
          renderItem={({ item, index }) => (
            <Aparecer orden={index + 2} animar={escalonar && index < MAXIMO_ESCALONADO}>
              <FilaBienLevantamiento bien={item} primera={index === 0} ultima={index === lista.length - 1} />
            </Aparecer>
          )}
        />
      )}

      <View style={[styles.pie, { paddingBottom: bottom + 12 }]}>
        <Presionable onPress={escanear} accessibilityRole="button" style={styles.botonEscanear}>
          <Ionicons name="scan-outline" size={22} color={colores.sobreColor} />
          <Text style={styles.textoEscanear}>Escanear siguiente</Text>
        </Presionable>
      </View>
    </View>
  );
}

function BotonPestana({ texto, activa, onPress }: { texto: string; activa: boolean; onPress: () => void }) {
  const styles = useEstilos();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: activa }}
      style={[styles.pestana, activa && styles.pestanaActiva]}
    >
      <Text style={[styles.textoPestana, activa && styles.textoPestanaActiva]}>{texto}</Text>
    </Pressable>
  );
}

function FilaBienLevantamiento({
  bien,
  primera,
  ultima,
}: {
  bien: BienDelDepartamento;
  primera: boolean;
  ultima: boolean;
}) {
  const styles = useEstilos();
  const colores = useColores();
  const verificado = verificadoEsteMes(bien.verificado_at);
  const detalle = [bien.codigo, bien.ubicacion, verificado ? cuandoSeVerifico(bien.verificado_at!) : null]
    .filter(Boolean)
    .join(' · ');

  return (
    <Presionable
      onPress={() =>
        router.push({
          pathname: '/bienes/[id]',
          params: { id: String(bien.id) },
        })
      }
      accessibilityRole="button"
      accessibilityLabel={`${bien.descripcion}, ${verificado ? 'verificado' : 'pendiente'}`}
      accessibilityHint="Abre el detalle del bien"
      escala={0.98}
      style={[styles.fila, primera && styles.filaPrimera, ultima && styles.filaUltima]}
    >
      {verificado ? (
        <View style={styles.marcaVerificado}>
          <Ionicons name="checkmark" size={16} color={colores.sobreColor} />
        </View>
      ) : (
        <View style={styles.marcaPendiente} />
      )}
      <View style={styles.textos}>
        <Text numberOfLines={1} style={styles.descripcion}>
          {bien.descripcion}
        </Text>
        <Text numberOfLines={1} style={styles.detalle}>
          {detalle}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colores.textoSuave} />
    </Presionable>
  );
}

const useEstilos = crearEstilos((colores) => ({
  pantalla: {
    flex: 1,
  },
  cargando: {
    marginTop: 48,
  },
  contenido: {
    padding: 16,
  },
  cabecera: {
    gap: 14,
    marginBottom: 14,
  },
  tarjeta: {
    gap: 10,
    padding: 16,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colores.borde,
    backgroundColor: colores.fondo,
  },
  filaAvance: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  cifra: {
    fontSize: 28,
    fontWeight: '700',
    color: colores.texto,
    fontVariant: ['tabular-nums'],
  },
  deTotal: {
    fontSize: 16,
    fontWeight: '600',
    color: colores.textoSuave,
  },
  porcentaje: {
    fontSize: 14,
    fontWeight: '600',
    color: colores.verdeTexto,
    fontVariant: ['tabular-nums'],
  },
  faltan: {
    fontSize: 13,
    color: colores.textoMedio,
  },
  pestanas: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 12,
    backgroundColor: colores.grisFondo,
  },
  pestana: {
    flex: 1,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
  },
  pestanaActiva: {
    backgroundColor: colores.fondo,
    shadowColor: colores.sombra,
    shadowOpacity: 0.12,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  textoPestana: {
    fontSize: 14,
    fontWeight: '600',
    color: colores.textoMedio,
  },
  textoPestanaActiva: {
    color: colores.texto,
  },
  vacio: {
    paddingVertical: 24,
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 20,
    color: colores.textoSuave,
  },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderColor: colores.borde,
    backgroundColor: colores.fondo,
  },
  filaPrimera: {
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  filaUltima: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
  },
  marcaVerificado: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colores.verde,
  },
  marcaPendiente: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colores.bordeFuerte,
  },
  textos: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  descripcion: {
    fontSize: 15,
    fontWeight: '600',
    color: colores.texto,
  },
  detalle: {
    fontSize: 12,
    color: colores.textoSuave,
  },
  pie: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 12,
    paddingHorizontal: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colores.borde,
    backgroundColor: colores.superficie,
  },
  botonEscanear: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 16,
    backgroundColor: colores.primario,
  },
  textoEscanear: {
    fontSize: 17,
    fontWeight: '700',
    color: colores.sobreColor,
  },
}));
