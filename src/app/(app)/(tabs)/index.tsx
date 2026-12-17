import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Aparecer } from '@/components/aparecer';
import { BarraAvance } from '@/components/barra-avance';
import { Insignia } from '@/components/insignia';
import { Presionable } from '@/components/presionable';
import { estiloDeCategoria } from '@/lib/bienes';
import { inicioDelMes } from '@/lib/levantamiento';
import { useSesion } from '@/lib/sesion';
import { supabase } from '@/lib/supabase';
import { fechaDeHoy, haceRato, nombreDelMes, plural } from '@/lib/texto';
import { crearEstilos, useColores } from '@/theme';

/** Bienes de la actividad reciente. */
const MAXIMO_ACTIVIDAD = 3;

type Actividad = {
  id: number;
  codigo: string;
  descripcion: string;
  categoria: string | null;
  accion: 'Verificado' | 'Registrado';
  cuando: string;
};

type Resumen = {
  verificadosHoy: number;
  verificadosMes: number;
  total: number;
  actividad: Actividad[];
};

type FilaActividad = {
  id: number;
  codigo: string;
  descripcion: string;
  created_at: string;
  verificado_at: string | null;
  categorias: { name: string } | null;
};

const COLUMNAS_ACTIVIDAD = 'id, codigo, descripcion, created_at, verificado_at, categorias(name)';

function inicioDeHoy(): string {
  const hoy = new Date();
  return new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).toISOString();
}

/** Cuenta, verificaciones y los últimos bienes que la persona registró o verificó. */
async function cargarResumen(uid: string): Promise<Resumen> {
  const contar = () => supabase.from('bienes').select('id', { count: 'exact', head: true });

  const [hoy, mes, total, verificados, registrados] = await Promise.all([
    contar().eq('verificado_por', uid).gte('verificado_at', inicioDeHoy()),
    contar().neq('estado', 'descargado').gte('verificado_at', inicioDelMes()),
    contar().neq('estado', 'descargado'),
    supabase
      .from('bienes')
      .select(COLUMNAS_ACTIVIDAD)
      .eq('verificado_por', uid)
      .not('verificado_at', 'is', null)
      .order('verificado_at', { ascending: false })
      .limit(MAXIMO_ACTIVIDAD),
    supabase
      .from('bienes')
      .select(COLUMNAS_ACTIVIDAD)
      .eq('creado_por', uid)
      .order('created_at', { ascending: false })
      .limit(MAXIMO_ACTIVIDAD),
  ]);

  const error = hoy.error ?? mes.error ?? total.error ?? verificados.error ?? registrados.error;
  if (error) throw error;

  const aActividad = (fila: FilaActividad, accion: Actividad['accion']): Actividad => ({
    id: fila.id,
    codigo: fila.codigo,
    descripcion: fila.descripcion,
    categoria: fila.categorias?.name ?? null,
    accion,
    cuando: accion === 'Verificado' ? fila.verificado_at! : fila.created_at,
  });

  // Une las dos listas, deja el evento más reciente de cada bien y toma los últimos.
  const eventos = [
    ...((verificados.data ?? []) as unknown as FilaActividad[]).map((fila) => aActividad(fila, 'Verificado')),
    ...((registrados.data ?? []) as unknown as FilaActividad[]).map((fila) => aActividad(fila, 'Registrado')),
  ].sort((a, b) => b.cuando.localeCompare(a.cuando));
  const actividad = eventos
    .filter((evento, indice) => eventos.findIndex((otro) => otro.id === evento.id) === indice)
    .slice(0, MAXIMO_ACTIVIDAD);

  return {
    verificadosHoy: hoy.count ?? 0,
    verificadosMes: mes.count ?? 0,
    total: total.count ?? 0,
    actividad,
  };
}

export default function Inicio() {
  const styles = useEstilos();
  const colores = useColores();
  const { perfil } = useSesion();
  const puedeRegistrar = !!perfil && perfil.rol !== 'consulta';
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState(false);

  const cargar = useCallback(async () => {
    if (!perfil) return;
    try {
      setResumen(await cargarResumen(perfil.id));
      setError(false);
    } catch {
      setError(true);
    }
  }, [perfil]);

  // Se actualiza cada vez que se vuelve al inicio (p. ej. después de verificar un bien).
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

  return (
    <ScrollView
      contentContainerStyle={styles.contenido}
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={refrescar} tintColor={colores.azul} />}
    >
      <Aparecer orden={0} style={styles.saludo}>
        <Text style={styles.fecha}>{fechaDeHoy()}</Text>
        <Text style={styles.hola} numberOfLines={1} accessibilityRole="header">
          {/* Solo el nombre de usuario: el nombre del perfil puede ser el correo. */}
          Hola{perfil?.usuario ? `, ${perfil.usuario}` : ''}
        </Text>
      </Aparecer>

      <Aparecer orden={1} style={styles.accesos}>
        <Presionable
          onPress={() => router.push('/escanear')}
          accessibilityRole="button"
          accessibilityLabel="Escanear etiqueta"
          accessibilityHint="Abre la cámara para verificar o buscar un bien"
          style={styles.escanear}
        >
          <View style={styles.iconoEscanear}>
            <Ionicons name="scan-outline" size={22} color={colores.sobreColor} />
          </View>
          <View style={styles.textosEscanear}>
            <Text style={styles.tituloEscanear}>Escanear etiqueta</Text>
            <Text style={styles.subtituloEscanear}>Verificar o buscar un bien</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colores.sobreColor} />
        </Presionable>

        <View style={styles.filaAccesos}>
          {/* Presionable aplica su estilo a la vista interior: cada botón va en una celda
              flexible para que los dos se repartan el ancho completo. */}
          {puedeRegistrar && (
            <View style={styles.celdaAcceso}>
              <Presionable
                onPress={() => router.push('/bienes/nuevo')}
                accessibilityRole="button"
                style={styles.acceso}
              >
                <Ionicons name="add" size={20} color={colores.azul} />
                <Text style={styles.textoAcceso}>Registrar</Text>
              </Presionable>
            </View>
          )}
          <View style={styles.celdaAcceso}>
            <Presionable
              onPress={() =>
                router.push({
                  pathname: '/bienes',
                  params: { buscar: String(Date.now()) },
                })
              }
              accessibilityRole="button"
              accessibilityLabel="Buscar bienes"
              style={styles.acceso}
            >
              <Ionicons name="search" size={20} color={colores.azul} />
              <Text style={styles.textoAcceso}>Buscar</Text>
            </Presionable>
          </View>
        </View>
      </Aparecer>

      {error && !resumen && (
        <Text style={styles.error}>No se pudo cargar el resumen. Desliza hacia abajo para intentarlo de nuevo.</Text>
      )}

      {resumen && (
        <>
          <Aparecer orden={2}>
            <Presionable
              onPress={() => router.push('/levantamiento')}
              disabled={!puedeRegistrar}
              accessibilityRole={puedeRegistrar ? 'button' : undefined}
              accessibilityHint={puedeRegistrar ? 'Abre el levantamiento por departamento' : undefined}
              escala={0.98}
              style={styles.tarjeta}
            >
              <View style={styles.verificacion}>
                <View style={styles.iconoVerificado}>
                  <Ionicons name="checkmark" size={22} color={colores.verdeTexto} />
                </View>
                <View style={styles.textos}>
                  <Text style={styles.etiqueta}>Verificaste hoy</Text>
                  <Text style={styles.cifra}>{plural(resumen.verificadosHoy, 'bien', 'bienes')}</Text>
                </View>
                {puedeRegistrar && <Ionicons name="chevron-forward" size={18} color={colores.textoSuave} />}
              </View>
              <AvanceDelMes verificados={resumen.verificadosMes} total={resumen.total} />
            </Presionable>
          </Aparecer>

          <Aparecer orden={3} style={[styles.tarjeta, styles.tarjetaActividad]}>
            <View style={styles.encabezadoActividad}>
              <Text style={styles.tituloSeccion} accessibilityRole="header">
                Tu actividad reciente
              </Text>
              <Presionable
                onPress={() => router.push('/bienes')}
                accessibilityRole="button"
                accessibilityLabel="Ver todos los bienes"
                hitSlop={8}
              >
                <Text style={styles.verTodo}>Ver todo</Text>
              </Presionable>
            </View>

            {resumen.actividad.length === 0 ? (
              <Text style={styles.vacio}>
                Aquí verás los bienes que registres o verifiques. Escanea una etiqueta para empezar.
              </Text>
            ) : (
              resumen.actividad.map((evento) => <FilaActividadReciente key={evento.id} evento={evento} />)
            )}
          </Aparecer>
        </>
      )}
    </ScrollView>
  );
}

/** Avance de verificación del mes en todo el inventario. */
function AvanceDelMes({ verificados, total }: { verificados: number; total: number }) {
  const styles = useEstilos();
  const mes = nombreDelMes();

  return (
    <View style={styles.avance}>
      <View style={styles.filaAvance}>
        <Text style={styles.textoAvance}>Avance de {mes}</Text>
        <Text style={styles.cifraAvance}>
          {verificados.toLocaleString('en-US')} de {total.toLocaleString('en-US')}
        </Text>
      </View>
      <BarraAvance verificados={verificados} total={total} etiqueta={`Avance de verificación de ${mes}`} />
    </View>
  );
}

function FilaActividadReciente({ evento }: { evento: Actividad }) {
  const styles = useEstilos();
  const colores = useColores();
  const categoria = estiloDeCategoria(evento.categoria ?? undefined, colores);
  const verificado = evento.accion === 'Verificado';

  return (
    <Presionable
      onPress={() =>
        router.push({
          pathname: '/bienes/[id]',
          params: { id: String(evento.id) },
        })
      }
      accessibilityRole="button"
      accessibilityLabel={`${evento.descripcion}, ${evento.accion.toLowerCase()} ${haceRato(evento.cuando)}`}
      accessibilityHint="Abre el detalle del bien"
      style={styles.filaActividad}
    >
      <View style={[styles.iconoCategoria, { backgroundColor: categoria.fondo }]}>
        <Ionicons name={categoria.icono} size={20} color={categoria.color} />
      </View>
      <View style={styles.textos}>
        <Text numberOfLines={1} style={styles.descripcion}>
          {evento.descripcion}
        </Text>
        <Text style={styles.detalle}>
          {evento.codigo} · {haceRato(evento.cuando)}
        </Text>
      </View>
      <Insignia texto={evento.accion} tono={verificado ? 'verde' : 'azul'} />
    </Presionable>
  );
}

const useEstilos = crearEstilos((colores) => ({
  contenido: {
    padding: 16,
    paddingTop: 8,
    gap: 20,
  },
  saludo: {
    gap: 2,
  },
  fecha: {
    fontSize: 14,
    textAlign: 'right',
    color: colores.textoSuave,
  },
  hola: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.3,
    color: colores.texto,
  },
  accesos: {
    gap: 10,
  },
  escanear: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 18,
    borderRadius: 16,
    backgroundColor: colores.primario,
  },
  iconoEscanear: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  textosEscanear: {
    flex: 1,
  },
  tituloEscanear: {
    fontSize: 17,
    fontWeight: '700',
    color: colores.sobreColor,
  },
  subtituloEscanear: {
    fontSize: 13,
    color: colores.sobreColor,
    opacity: 0.85,
  },
  filaAccesos: {
    flexDirection: 'row',
    gap: 10,
  },
  celdaAcceso: {
    flex: 1,
  },
  acceso: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colores.borde,
    backgroundColor: colores.fondo,
  },
  textoAcceso: {
    fontSize: 15,
    fontWeight: '600',
    color: colores.texto,
  },
  error: {
    fontSize: 14,
    lineHeight: 20,
    color: colores.error,
  },
  tarjeta: {
    gap: 12,
    padding: 16,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colores.borde,
    backgroundColor: colores.fondo,
  },
  tarjetaActividad: {
    gap: 0,
    paddingTop: 8,
    paddingBottom: 4,
  },
  verificacion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconoVerificado: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colores.verdeFondo,
  },
  textos: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  etiqueta: {
    fontSize: 13,
    color: colores.textoSuave,
  },
  cifra: {
    fontSize: 22,
    fontWeight: '700',
    color: colores.texto,
    fontVariant: ['tabular-nums'],
  },
  avance: {
    gap: 6,
  },
  filaAvance: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  textoAvance: {
    fontSize: 13,
    color: colores.textoMedio,
  },
  cifraAvance: {
    fontSize: 13,
    fontWeight: '600',
    color: colores.texto,
    fontVariant: ['tabular-nums'],
  },
  encabezadoActividad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    paddingBottom: 10,
  },
  tituloSeccion: {
    fontSize: 16,
    fontWeight: '700',
    color: colores.texto,
  },
  verTodo: {
    fontSize: 14,
    fontWeight: '600',
    color: colores.azul,
  },
  vacio: {
    paddingTop: 4,
    paddingBottom: 14,
    fontSize: 14,
    lineHeight: 20,
    color: colores.textoSuave,
  },
  filaActividad: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colores.borde,
  },
  iconoCategoria: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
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
}));
