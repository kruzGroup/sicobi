import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDialogo } from '@/components/dialogo';
import { FUENTE_MONO } from '@/components/fila-bien';
import { HojaImpresion } from '@/components/hoja-impresion';
import { Insignia } from '@/components/insignia';
import { MensajeError } from '@/components/mensaje-error';
import { COLUMNAS_DETALLE, estadoDe, estiloDeCategoria, type BienDetalle } from '@/lib/bienes';
import { useSesion } from '@/lib/sesion';
import { supabase } from '@/lib/supabase';
import { esHoy, formatearDinero, formatearFecha, haceCuanto } from '@/lib/texto';
import { useReducirMovimiento } from '@/lib/use-reducir-movimiento';
import { crearEstilos, movimiento, useColores } from '@/theme';

async function usuarioDe(id: string | null): Promise<string | null> {
  if (!id) return null;
  const { data } = await supabase.rpc('usuario_de', { uid: id });
  return typeof data === 'string' ? data : null;
}

function Dato({ etiqueta, valor, mono = false, ultimo = false }: {
  etiqueta: string;
  valor: string | null | undefined;
  mono?: boolean;
  ultimo?: boolean;
}) {
  const styles = useEstilos();
  if (!valor) return null;
  return (
    <View style={[styles.dato, !ultimo && styles.datoConLinea]}>
      <Text style={styles.datoEtiqueta}>{etiqueta}</Text>
      <Text style={[styles.datoValor, mono && styles.datoMono]}>{valor}</Text>
    </View>
  );
}

function Seccion({ titulo, datos }: { titulo: string; datos: [string, string | null | undefined, boolean?][] }) {
  const styles = useEstilos();
  const visibles = datos.filter(([, valor]) => !!valor);
  if (!visibles.length) return null;

  return (
    <View style={styles.seccion} accessibilityLabel={titulo}>
      <Text style={styles.seccionTitulo}>{titulo}</Text>
      {visibles.map(([etiqueta, valor, mono], indice) => (
        <Dato key={etiqueta} etiqueta={etiqueta} valor={valor} mono={mono} ultimo={indice === visibles.length - 1} />
      ))}
    </View>
  );
}

export default function DetalleBien() {
  const styles = useEstilos();
  const colores = useColores();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { perfil } = useSesion();
  const { bottom } = useSafeAreaInsets();
  const reducirMovimiento = useReducirMovimiento();
  const { exito } = useDialogo();
  const puedeEditar = !!perfil && perfil.rol !== 'consulta';

  const [bien, setBien] = useState<BienDetalle | null>(null);
  const [verificador, setVerificador] = useState<string | null>(null);
  const [registrador, setRegistrador] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [verificando, setVerificando] = useState(false);
  const [hojaImpresion, setHojaImpresion] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Un solo fundido corto al abrir: el detalle se abre muchas veces al día.
  const entrada = useRef(new Animated.Value(0)).current;
  // 0 = pendiente, 1 = verificado hoy (colores de la franja)
  const tono = useRef(new Animated.Value(0)).current;
  const textoFranja = useRef(new Animated.Value(1)).current;
  const escalaCheck = useRef(new Animated.Value(1)).current;

  const cargar = useCallback(async () => {
    const { data, error: errorAlCargar } = await supabase
      .from('bienes')
      .select(COLUMNAS_DETALLE)
      .eq('id', Number(id))
      .maybeSingle();

    if (errorAlCargar || !data) {
      setError('No se pudo cargar el bien.');
      setCargando(false);
      return;
    }

    const detalle = data as unknown as BienDetalle;
    const [quienVerifico, quienRegistro] = await Promise.all([
      usuarioDe(detalle.verificado_por),
      usuarioDe(detalle.creado_por),
    ]);

    tono.setValue(detalle.verificado_at && esHoy(detalle.verificado_at) ? 1 : 0);
    setBien(detalle);
    setVerificador(quienVerifico);
    setRegistrador(quienRegistro);
    setCargando(false);
    Animated.timing(entrada, { toValue: 1, duration: 150, easing: movimiento.easeOut, useNativeDriver: true }).start();
  }, [entrada, id, tono]);

  // Al volver de editar, el detalle se recarga.
  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar]),
  );

  const verificar = async () => {
    if (!bien || verificando) return;
    setVerificando(true);
    setError(null);

    // La hora y el autor los fija la base de datos.
    const { data, error: errorAlVerificar } = await supabase
      .from('bienes')
      .update({ verificado_at: new Date().toISOString() })
      .eq('id', bien.id)
      .select('verificado_at, verificado_por')
      .single();

    setVerificando(false);
    if (errorAlVerificar || !data) {
      setError('No se pudo registrar la verificación. Intenta de nuevo.');
      return;
    }

    setBien({ ...bien, ...data });
    setVerificador(perfil?.usuario ?? null);

    // Colores de la franja: transición; texto: fundido; check: pequeño rebote (nunca desde 0).
    Animated.timing(tono, { toValue: 1, duration: 220, easing: movimiento.easeOut, useNativeDriver: false }).start();
    textoFranja.setValue(0.3);
    Animated.timing(textoFranja, { toValue: 1, duration: 200, easing: movimiento.easeOut, useNativeDriver: true }).start();
    if (!reducirMovimiento) {
      escalaCheck.setValue(0.8);
      Animated.sequence([
        Animated.timing(escalaCheck, { toValue: 1.06, duration: 150, easing: movimiento.easeOut, useNativeDriver: true }),
        Animated.timing(escalaCheck, { toValue: 1, duration: 110, easing: movimiento.easeOut, useNativeDriver: true }),
      ]).start();
    }
    exito({ titulo: 'Bien verificado', mensaje: `${bien.codigo}: ${bien.descripcion}` });
  };

  if (cargando) {
    return <ActivityIndicator color={colores.azul} style={styles.cargando} />;
  }

  if (!bien) {
    return (
      <View style={styles.pantalla}>
        <View style={styles.contenido}>
          <MensajeError mensaje={error} />
        </View>
      </View>
    );
  }

  const estado = estadoDe(bien.estado);
  const categoria = estiloDeCategoria(bien.categorias?.name, colores);
  const verificadoHoy = !!bien.verificado_at && esHoy(bien.verificado_at);
  const descargado = bien.estado === 'descargado';
  const responsable = bien.empleados ? `${bien.empleados.name} ${bien.empleados.lastname}` : null;
  const marcaModelo = [bien.marca, bien.modelo].filter(Boolean).join(' · ');
  const subtitulo = [bien.categorias?.name, bien.fuentes_financiamiento?.name].filter(Boolean).join(' · ');

  const tituloFranja = verificadoHoy
    ? 'Verificado hoy'
    : bien.verificado_at
      ? `Última verificación ${haceCuanto(bien.verificado_at)}`
      : 'Sin verificar';
  const detalleFranja = bien.verificado_at
    ? `${verificador ? `Por @${verificador} · ` : ''}${formatearFecha(bien.verificado_at)}`
    : 'Nadie ha verificado este bien todavía.';

  const color = (pendiente: string, listo: string) =>
    tono.interpolate({ inputRange: [0, 1], outputRange: [pendiente, listo] });

  return (
    <View style={styles.pantalla}>
      <Stack.Screen
        options={{
          title: bien.codigo,
          headerRight:
            puedeEditar && !descargado
              ? () => (
                  <Pressable
                    onPress={() => router.push({ pathname: '/bienes/editar/[id]', params: { id: String(bien.id) } })}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel="Editar bien"
                  >
                    <Text style={styles.editar}>Editar</Text>
                  </Pressable>
                )
              : undefined,
        }}
      />

      <Animated.ScrollView style={{ opacity: entrada }} contentContainerStyle={styles.contenido}>
        <View style={[styles.portada, { backgroundColor: categoria.fondo }]}>
          <Ionicons name={categoria.icono} size={64} color={categoria.color} />
        </View>

        <View style={styles.encabezado}>
          <View style={styles.codigoYEstado}>
            <Text style={styles.codigo}>{bien.codigo}</Text>
            <Insignia texto={estado.etiqueta} tono={estado.tono} />
          </View>
          <Text style={styles.titulo} accessibilityRole="header">
            {bien.descripcion}
          </Text>
          {!!subtitulo && <Text style={styles.subtitulo}>{subtitulo}</Text>}
        </View>

        {!descargado && (
          <Animated.View
            style={[
              styles.franja,
              { backgroundColor: color(colores.naranjaFondo, colores.verdeFondo), borderColor: color(colores.naranjaBorde, colores.verdeBorde) },
            ]}
          >
            <Animated.View
              style={[
                styles.franjaIcono,
                { backgroundColor: color(colores.naranjaFuerte, colores.verde), transform: [{ scale: escalaCheck }] },
              ]}
            >
              <Ionicons name={verificadoHoy ? 'checkmark' : 'time-outline'} size={18} color={colores.sobreColor} />
            </Animated.View>
            <Animated.View style={[styles.franjaTextos, { opacity: textoFranja }]}>
              <Text style={[styles.franjaTitulo, { color: verificadoHoy ? colores.verdeTexto : colores.naranjaTexto }]}>
                {tituloFranja}
              </Text>
              <Text style={styles.franjaDetalle}>{detalleFranja}</Text>
            </Animated.View>
          </Animated.View>
        )}

        <MensajeError mensaje={error} />

        <Seccion
          titulo="Ubicación"
          datos={[
            ['Distrito', bien.distritos?.name],
            ['Departamento', bien.departamentos?.name],
            ['Responsable', responsable],
            ['Ubicación física', bien.ubicacion],
          ]}
        />
        <Seccion
          titulo="Identificación y adquisición"
          datos={[
            ['Tipo de bien', bien.tipos_bien?.name],
            ['Marca y modelo', marcaModelo],
            ['Serie', bien.serie, true],
            ['Fecha de adquisición', bien.fecha_adquisicion && formatearFecha(bien.fecha_adquisicion)],
            ['Valor', formatearDinero(bien.valor_adquisicion)],
            ['Proveedor', bien.proveedor],
            ['Documento', bien.documento_respaldo],
          ]}
        />
        {descargado && (
          <Seccion
            titulo="Descargo"
            datos={[
              ['Fecha', bien.fecha_descargo && formatearFecha(bien.fecha_descargo)],
              ['Motivo', bien.motivo_descargo],
            ]}
          />
        )}
        <Seccion titulo="Observaciones" datos={[['Notas', bien.observaciones]]} />

        <Text style={styles.registro}>
          Registrado {registrador ? `por @${registrador} ` : ''}· {formatearFecha(bien.created_at)}
        </Text>
      </Animated.ScrollView>

      {puedeEditar && !descargado && (
        <View style={[styles.barra, { paddingBottom: bottom + 12 }]}>
          <Pressable
            onPress={() => setHojaImpresion(true)}
            accessibilityRole="button"
            accessibilityLabel="Imprimir etiqueta"
            style={({ pressed }) => [styles.botonImprimir, pressed && styles.botonPresionado]}
          >
            <Ionicons name="print-outline" size={22} color={colores.azul} />
          </Pressable>
          <Pressable
            onPress={verificar}
            disabled={verificadoHoy || verificando}
            accessibilityRole="button"
            accessibilityLabel={verificadoHoy ? 'Verificado hoy' : 'Verificar bien'}
            accessibilityState={{ disabled: verificadoHoy, busy: verificando }}
            style={({ pressed }) => [
              styles.botonVerificar,
              verificadoHoy && styles.botonVerificado,
              pressed && !verificadoHoy && styles.botonPresionado,
            ]}
          >
            {verificando ? (
              <ActivityIndicator color={colores.sobreColor} />
            ) : (
              <Animated.View style={[styles.botonContenido, { opacity: textoFranja }]}>
                <Ionicons name="checkmark" size={20} color={verificadoHoy ? colores.verdeTexto : colores.sobreColor} />
                <Text style={[styles.botonTexto, verificadoHoy && styles.botonTextoVerificado]}>
                  {verificadoHoy ? 'Verificado' : 'Verificar'}
                </Text>
              </Animated.View>
            )}
          </Pressable>
        </View>
      )}
      <HojaImpresion
        visible={hojaImpresion}
        codigo={bien.codigo}
        descripcion={bien.descripcion}
        distrito={bien.distritos?.name}
        onCerrar={() => setHojaImpresion(false)}
      />
    </View>
  );
}

const useEstilos = crearEstilos((colores) => ({
  pantalla: {
    flex: 1,
    backgroundColor: colores.superficie,
  },
  cargando: {
    marginTop: 48,
  },
  editar: {
    fontSize: 17,
    fontWeight: '600',
    color: colores.azul,
  },
  contenido: {
    padding: 16,
    gap: 14,
  },
  portada: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  encabezado: {
    gap: 6,
  },
  codigoYEstado: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  codigo: {
    fontFamily: FUENTE_MONO,
    fontSize: 13,
    color: colores.textoMedio,
  },
  titulo: {
    fontSize: 24,
    fontWeight: '700',
    lineHeight: 29,
    color: colores.texto,
  },
  subtitulo: {
    fontSize: 14,
    color: colores.textoMedio,
  },
  franja: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  franjaIcono: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  franjaTextos: {
    flex: 1,
    gap: 2,
  },
  franjaTitulo: {
    fontSize: 14,
    fontWeight: '600',
  },
  franjaDetalle: {
    fontSize: 12,
    color: colores.textoMedio,
  },
  seccion: {
    backgroundColor: colores.fondo,
    borderWidth: 1,
    borderColor: colores.bordeSuave,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 2,
  },
  seccionTitulo: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: colores.textoSuave,
    marginBottom: 2,
  },
  dato: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 10,
  },
  datoConLinea: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colores.borde,
  },
  datoEtiqueta: {
    fontSize: 14,
    color: colores.textoMedio,
  },
  datoValor: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: '500',
    color: colores.texto,
    textAlign: 'right',
  },
  datoMono: {
    fontFamily: FUENTE_MONO,
    fontSize: 13,
  },
  registro: {
    marginHorizontal: 4,
    fontSize: 12,
    color: colores.textoSuave,
  },
  barra: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 12,
    paddingHorizontal: 16,
    backgroundColor: colores.fondo,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colores.borde,
  },
  botonImprimir: {
    width: 50,
    height: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colores.borde,
    backgroundColor: colores.fondo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonVerificar: {
    flex: 1,
    height: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colores.verde,
    backgroundColor: colores.verde,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonPresionado: {
    opacity: 0.9,
    transform: [{ scale: 0.97 }],
  },
  botonVerificado: {
    backgroundColor: colores.verdeFondo,
    borderColor: colores.verdeBorde,
  },
  botonContenido: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  botonTexto: {
    fontSize: 16,
    fontWeight: '600',
    color: colores.sobreColor,
  },
  botonTextoVerificado: {
    color: colores.verdeTexto,
  },
}));
