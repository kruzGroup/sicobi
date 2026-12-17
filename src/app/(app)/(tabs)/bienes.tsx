import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
  type TextInputInstance,
} from 'react-native';

import { Aparecer } from '@/components/aparecer';
import { FilaBien } from '@/components/fila-bien';
import { MensajeError } from '@/components/mensaje-error';
import { Presionable } from '@/components/presionable';
import { HojaOpciones, type Opcion } from '@/components/hoja-opciones';
import { COLUMNAS_LISTA, ESTADOS, estadoDe, type BienResumen, type EstadoBien } from '@/lib/bienes';
import { exportarBienesPdf, puedeExportarPdf } from '@/lib/reporte-pdf';
import { useDialogo } from '@/components/dialogo';
import { useSesion } from '@/lib/sesion';
import { supabase } from '@/lib/supabase';
import { formatearDinero, plural, sinAcentos } from '@/lib/texto';
import { crearEstilos, movimiento, useColores } from '@/theme';

type FiltroEstado = 'todos' | EstadoBien;

const FILTROS: { valor: FiltroEstado; etiqueta: string }[] = [
  { valor: 'todos', etiqueta: 'Todos' },
  ...ESTADOS.map(({ valor, etiqueta }) => ({ valor, etiqueta })),
];

/** Solo las primeras filas entran escalonadas, y solo en la primera carga. */
const MAXIMO_ESCALONADO = 8;

export default function Bienes() {
  const styles = useEstilos();
  const colores = useColores();
  const navigation = useNavigation();
  const { perfil } = useSesion();
  const puedeRegistrar = !!perfil && perfil.rol !== 'consulta';

  const [bienes, setBienes] = useState<BienResumen[]>([]);
  const [distritos, setDistritos] = useState<Opcion[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [estado, setEstado] = useState<FiltroEstado>('todos');
  const [distritoId, setDistritoId] = useState<number | null>(null);
  const [selectorAbierto, setSelectorAbierto] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exportando, setExportando] = useState(false);
  const { avisar } = useDialogo();

  const lista = useRef<FlatList<BienResumen>>(null);
  const campoBusqueda = useRef<TextInputInstance>(null);
  // Desde Inicio → Buscar llega `buscar` (cambia en cada toque) para enfocar el buscador.
  const { buscar } = useLocalSearchParams<{ buscar?: string }>();

  useEffect(() => {
    if (!buscar) return;
    const temporizador = setTimeout(() => campoBusqueda.current?.focus(), 250);
    return () => clearTimeout(temporizador);
  }, [buscar]);
  const opacidadLista = useRef(new Animated.Value(1)).current;
  const [escalonar, setEscalonar] = useState(true);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: puedeRegistrar
        ? () => (
            <Pressable
              onPress={() => router.push('/bienes/nuevo')}
              hitSlop={10}
              style={styles.botonNuevo}
              accessibilityRole="button"
              accessibilityLabel="Registrar bien"
            >
              <Ionicons name="add" size={28} color={colores.azul} />
            </Pressable>
          )
        : undefined,
    });
  }, [navigation, puedeRegistrar, colores.azul, styles.botonNuevo]);

  const cargar = useCallback(async () => {
    const [respuestaBienes, respuestaDistritos] = await Promise.all([
      supabase.from('bienes').select(COLUMNAS_LISTA).order('codigo'),
      supabase.from('distritos').select('id, name').eq('is_active', true).order('name'),
    ]);

    if (respuestaBienes.error) {
      setError('No se pudo cargar la lista de bienes.');
    } else {
      setError(null);
      setBienes(respuestaBienes.data as unknown as BienResumen[]);
    }
    if (respuestaDistritos.data) setDistritos(respuestaDistritos.data);
    setCargando(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar]),
  );

  const refrescar = async () => {
    setRefrescando(true);
    await cargar();
    setRefrescando(false);
  };

  /** Fundido corto al cambiar un filtro, para que la lista no salte; sin escalonado. */
  const alFiltrar = (aplicar: () => void) => {
    setEscalonar(false);
    aplicar();
    lista.current?.scrollToOffset({ offset: 0, animated: false });
    opacidadLista.setValue(0.4);
    Animated.timing(opacidadLista, {
      toValue: 1,
      duration: 180,
      easing: movimiento.easeOut,
      useNativeDriver: true,
    }).start();
  };

  const filtrados = useMemo(() => {
    const termino = sinAcentos(busqueda.trim());

    return bienes.filter((bien) => {
      const coincideEstado = estado === 'todos' || bien.estado === estado;
      const coincideDistrito = distritoId === null || bien.distrito_id === distritoId;
      const coincideTexto =
        !termino ||
        sinAcentos(bien.codigo).includes(termino) ||
        sinAcentos(bien.descripcion).includes(termino) ||
        (!!bien.serie && sinAcentos(bien.serie).includes(termino));

      return coincideEstado && coincideDistrito && coincideTexto;
    });
  }, [bienes, busqueda, estado, distritoId]);

  const total = filtrados.reduce((suma, bien) => suma + Number(bien.valor_adquisicion), 0);
  const resumen = `${plural(filtrados.length, 'bien', 'bienes')} · ${formatearDinero(total)} en valor de adquisición`;
  const nombreDistrito = distritos.find((distrito) => distrito.id === distritoId)?.name;
  const hayFiltros = !!busqueda.trim() || estado !== 'todos' || distritoId !== null;

  /** Exporta a PDF exactamente lo que se ve en la lista (con los filtros aplicados). */
  const exportar = async () => {
    if (exportando) return;
    if (!puedeExportarPdf()) {
      avisar({
        titulo: 'PDF no disponible aquí',
        mensaje: 'Esta versión de Expo Go no incluye la generación de PDF. Funciona en la app instalada.',
        tono: 'aviso',
        icono: 'document-text-outline',
      });
      return;
    }
    setExportando(true);
    setError(null);
    const filtros = [
      nombreDistrito ? `Distrito: ${nombreDistrito}` : null,
      estado !== 'todos' ? `Estado: ${estadoDe(estado).etiqueta}` : null,
      busqueda.trim() ? `Búsqueda: «${busqueda.trim()}»` : null,
    ].filter((filtro): filtro is string => !!filtro);
    try {
      await exportarBienesPdf({ bienes: filtrados, filtros, usuario: perfil?.usuario });
    } catch {
      setError('No se pudo generar el PDF. Intenta de nuevo.');
    } finally {
      setExportando(false);
    }
  };

  return (
    <View style={styles.pantalla}>
      <View style={styles.cabecera}>
        <View style={styles.buscador}>
          <Ionicons name="search" size={18} color={colores.textoSuave} />
          <TextInput
            ref={campoBusqueda}
            value={busqueda}
            onChangeText={(texto) => {
              setEscalonar(false);
              setBusqueda(texto);
            }}
            placeholder="Código, descripción o serie"
            placeholderTextColor={colores.textoSuave}
            autoCapitalize="none"
            autoCorrect={false}
            clearButtonMode="while-editing"
            returnKeyType="search"
            style={styles.inputBuscador}
            accessibilityLabel="Buscar bienes"
          />
          <Pressable
            onPress={() => router.push('/escanear')}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Escanear código"
          >
            <Ionicons name="scan-outline" size={20} color={colores.azul} />
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
          style={styles.filaChips}
          keyboardShouldPersistTaps="handled"
        >
          <Presionable
            escala={0.95}
            onPress={() => setSelectorAbierto(true)}
            accessibilityRole="button"
            accessibilityLabel={`Distrito: ${nombreDistrito ?? 'todos'}. Cambiar`}
            style={[styles.chip, styles.chipDistrito]}
          >
            <Ionicons name="location-outline" size={14} color={colores.azul} />
            <Text style={styles.chipDistritoTexto}>{nombreDistrito ?? 'Todos los distritos'}</Text>
            <Ionicons name="chevron-down" size={14} color={colores.azul} />
          </Presionable>

          {FILTROS.map((opcion) => {
            const elegido = opcion.valor === estado;

            return (
              <Presionable
                key={opcion.valor}
                escala={0.95}
                onPress={() => !elegido && alFiltrar(() => setEstado(opcion.valor))}
                accessibilityRole="button"
                accessibilityState={{ selected: elegido }}
                style={[styles.chip, elegido && styles.chipElegido]}
              >
                <Text style={[styles.chipTexto, elegido && styles.chipTextoElegido]}>
                  {opcion.etiqueta}
                </Text>
              </Presionable>
            );
          })}
        </ScrollView>

        {!cargando && bienes.length > 0 && (
          <View style={styles.filaResumen}>
            <Text style={styles.resumen} numberOfLines={1}>
              {resumen}
            </Text>
            <Presionable
              onPress={exportar}
              hitSlop={8}
              disabled={exportando || filtrados.length === 0}
              escala={0.95}
              accessibilityRole="button"
              accessibilityLabel={`Exportar ${plural(filtrados.length, 'bien', 'bienes')} a PDF`}
              accessibilityState={{ busy: exportando, disabled: filtrados.length === 0 }}
              style={[styles.botonPdf, filtrados.length === 0 && styles.botonPdfInactivo]}
            >
              {exportando ? (
                <ActivityIndicator size="small" color={colores.azul} />
              ) : (
                <Ionicons name="document-text-outline" size={16} color={colores.azul} />
              )}
              <Text style={styles.textoPdf}>PDF</Text>
            </Presionable>
          </View>
        )}
        <MensajeError mensaje={error} />
      </View>

      <Animated.View style={[styles.contenedorLista, { opacity: opacidadLista }]}>
        <FlatList
          ref={lista}
          data={filtrados}
          keyExtractor={(bien) => String(bien.id)}
          contentContainerStyle={styles.lista}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={<RefreshControl refreshing={refrescando} onRefresh={refrescar} />}
          ListEmptyComponent={
            cargando ? (
              <ActivityIndicator color={colores.azul} style={styles.vacio} />
            ) : hayFiltros ? (
              <Text style={[styles.vacio, styles.textoVacio]}>Ningún bien coincide con los filtros.</Text>
            ) : (
              <View style={styles.vacio}>
                <Ionicons name="cube-outline" size={40} color={colores.textoSuave} style={styles.iconoVacio} />
                <Text style={styles.textoVacio}>Todavía no hay bienes registrados.</Text>
                {puedeRegistrar && (
                  <Text style={styles.textoVacioSuave}>Toca + para registrar el primero.</Text>
                )}
              </View>
            )
          }
          renderItem={({ item, index }) => (
            <Aparecer animar={escalonar && index < MAXIMO_ESCALONADO} orden={index}>
              <FilaBien
                bien={item}
                onPress={() => router.push({ pathname: '/bienes/[id]', params: { id: String(item.id) } })}
              />
            </Aparecer>
          )}
        />
      </Animated.View>

      <HojaOpciones
        visible={selectorAbierto}
        titulo="Distrito"
        opciones={distritos}
        opcionVacia="Todos los distritos"
        elegido={distritoId}
        onCerrar={() => setSelectorAbierto(false)}
        onElegir={(id) => {
          setSelectorAbierto(false);
          if (id !== distritoId) alFiltrar(() => setDistritoId(id));
        }}
      />
    </View>
  );
}

const useEstilos = crearEstilos((colores) => ({
  pantalla: {
    flex: 1,
    backgroundColor: colores.superficie,
  },
  botonNuevo: {
    marginRight: 12,
  },
  cabecera: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 10,
    gap: 10,
  },
  buscador: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colores.borde,
    backgroundColor: colores.fondo,
  },
  inputBuscador: {
    flex: 1,
    fontSize: 15,
    color: colores.texto,
  },
  filaChips: {
    marginHorizontal: -16,
    flexGrow: 0,
  },
  chips: {
    gap: 8,
    paddingHorizontal: 16,
  },
  chip: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colores.borde,
    backgroundColor: colores.fondo,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipElegido: {
    backgroundColor: colores.primario,
    borderColor: colores.azul,
  },
  chipTexto: {
    fontSize: 14,
    fontWeight: '500',
    color: colores.texto,
  },
  chipTextoElegido: {
    color: colores.sobreColor,
  },
  chipDistrito: {
    paddingHorizontal: 12,
    borderColor: colores.azul,
    backgroundColor: colores.azulFondo,
  },
  chipDistritoTexto: {
    fontSize: 14,
    fontWeight: '500',
    color: colores.azul,
  },
  filaResumen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  resumen: {
    flex: 1,
    fontSize: 13,
    color: colores.textoSuave,
  },
  botonPdf: {
    height: 32,
    minWidth: 72,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colores.borde,
    backgroundColor: colores.fondo,
  },
  botonPdfInactivo: {
    opacity: 0.5,
  },
  textoPdf: {
    fontSize: 14,
    fontWeight: '600',
    color: colores.azul,
  },
  contenedorLista: {
    flex: 1,
  },
  lista: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 8,
  },
  vacio: {
    marginTop: 48,
    alignItems: 'center',
  },
  iconoVacio: {
    marginBottom: 12,
  },
  textoVacio: {
    textAlign: 'center',
    fontSize: 15,
    color: colores.textoSuave,
  },
  textoVacioSuave: {
    marginTop: 4,
    textAlign: 'center',
    fontSize: 14,
    color: colores.textoSuave,
  },
}));
