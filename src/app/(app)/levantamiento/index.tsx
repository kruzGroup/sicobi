import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';

import { Aparecer } from '@/components/aparecer';
import { BarraAvance } from '@/components/barra-avance';
import { Insignia } from '@/components/insignia';
import { MensajeError } from '@/components/mensaje-error';
import { Presionable } from '@/components/presionable';
import { verificadoEsteMes } from '@/lib/levantamiento';
import { supabase } from '@/lib/supabase';
import { nombreDelMes, sinAcentos } from '@/lib/texto';
import { crearEstilos, useColores } from '@/theme';

type AvanceDepartamento = {
  id: number;
  nombre: string;
  verificados: number;
  total: number;
};

/** Solo las primeras filas entran escalonadas. */
const MAXIMO_ESCALONADO = 8;

/** En curso primero (más avance arriba), luego sin empezar y al final los completos. */
function ordenar(a: AvanceDepartamento, b: AvanceDepartamento): number {
  const grupo = (d: AvanceDepartamento) => (d.verificados === d.total ? 2 : d.verificados > 0 ? 0 : 1);
  return grupo(a) - grupo(b) || b.verificados / b.total - a.verificados / a.total || a.nombre.localeCompare(b.nombre);
}

/** Filas que Supabase devuelve como máximo por consulta. */
const POR_PAGINA = 1000;

/** Departamento y verificación de todos los bienes no descargados, leídos por páginas. */
async function leerBienesActivos(): Promise<{ departamento_id: number; verificado_at: string | null }[] | null> {
  const bienes: { departamento_id: number; verificado_at: string | null }[] = [];
  for (let desde = 0; ; desde += POR_PAGINA) {
    const { data, error } = await supabase
      .from('bienes')
      .select('departamento_id, verificado_at')
      .neq('estado', 'descargado')
      .order('id')
      .range(desde, desde + POR_PAGINA - 1);
    if (error) return null;
    bienes.push(...data);
    if (data.length < POR_PAGINA) return bienes;
  }
}

/** Levantamiento: elige el departamento cuyo inventario se va a verificar. */
export default function ElegirDepartamento() {
  const styles = useEstilos();
  const colores = useColores();
  const [departamentos, setDepartamentos] = useState<AvanceDepartamento[] | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    const [respuestaDepartamentos, bienes] = await Promise.all([
      supabase.from('departamentos').select('id, name').eq('is_active', true),
      leerBienesActivos(),
    ]);
    if (respuestaDepartamentos.error || !bienes) {
      setError('No se pudieron cargar los departamentos. Revisa tu conexión.');
      return;
    }

    const conteo = new Map<number, { verificados: number; total: number }>();
    for (const bien of bienes) {
      const actual = conteo.get(bien.departamento_id) ?? {
        verificados: 0,
        total: 0,
      };
      actual.total += 1;
      if (verificadoEsteMes(bien.verificado_at)) actual.verificados += 1;
      conteo.set(bien.departamento_id, actual);
    }

    // Solo los departamentos que tienen bienes.
    setDepartamentos(
      respuestaDepartamentos.data
        .filter((departamento) => conteo.has(departamento.id))
        .map((departamento) => ({
          id: departamento.id,
          nombre: departamento.name,
          ...conteo.get(departamento.id)!,
        }))
        .sort(ordenar),
    );
    setError(null);
  }, []);

  // Al volver de un departamento, su avance se actualiza.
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

  const filtrados = useMemo(() => {
    const texto = sinAcentos(busqueda.trim());
    if (!departamentos || !texto) return departamentos ?? [];
    return departamentos.filter((departamento) => sinAcentos(departamento.nombre).includes(texto));
  }, [busqueda, departamentos]);

  if (!departamentos && !error) {
    return <ActivityIndicator color={colores.azul} style={styles.cargando} />;
  }

  return (
    <FlatList
      data={filtrados}
      keyExtractor={(departamento) => String(departamento.id)}
      contentContainerStyle={styles.contenido}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={refrescar} tintColor={colores.azul} />}
      ListHeaderComponent={
        <View style={styles.cabecera}>
          <Text style={styles.explicacion}>Elige un departamento para verificar sus bienes de {nombreDelMes()}.</Text>
          <View style={styles.buscador}>
            <Ionicons name="search" size={18} color={colores.textoSuave} />
            <TextInput
              value={busqueda}
              onChangeText={setBusqueda}
              placeholder="Buscar departamento"
              placeholderTextColor={colores.textoSuave}
              autoCorrect={false}
              clearButtonMode="while-editing"
              style={styles.inputBuscador}
              accessibilityLabel="Buscar departamento"
            />
          </View>
          <MensajeError mensaje={error} />
        </View>
      }
      ListEmptyComponent={
        departamentos ? (
          <Text style={styles.vacio}>
            {busqueda.trim()
              ? 'Ningún departamento coincide con la búsqueda.'
              : 'Aún no hay bienes asignados a departamentos.'}
          </Text>
        ) : undefined
      }
      renderItem={({ item, index }) => (
        <Aparecer orden={index} animar={index < MAXIMO_ESCALONADO}>
          <FilaDepartamento departamento={item} />
        </Aparecer>
      )}
    />
  );
}

function FilaDepartamento({ departamento }: { departamento: AvanceDepartamento }) {
  const styles = useEstilos();
  const colores = useColores();
  const completo = departamento.verificados === departamento.total;

  return (
    <Presionable
      onPress={() =>
        router.push({
          pathname: '/levantamiento/[id]',
          params: { id: String(departamento.id), nombre: departamento.nombre },
        })
      }
      accessibilityRole="button"
      accessibilityLabel={`${departamento.nombre}, ${departamento.verificados} de ${departamento.total} verificados`}
      style={styles.fila}
    >
      <View style={styles.filaSuperior}>
        <View style={styles.icono}>
          <Ionicons name="business-outline" size={20} color={colores.azul} />
        </View>
        <Text style={styles.nombre} numberOfLines={2}>
          {departamento.nombre}
        </Text>
        {completo ? (
          <Insignia texto="Completo" tono="verde" />
        ) : (
          <Text style={styles.cuenta}>
            {departamento.verificados} de {departamento.total}
          </Text>
        )}
      </View>
      <BarraAvance verificados={departamento.verificados} total={departamento.total} alto={6} />
    </Presionable>
  );
}

const useEstilos = crearEstilos((colores) => ({
  cargando: {
    marginTop: 48,
  },
  contenido: {
    padding: 16,
    gap: 10,
  },
  cabecera: {
    gap: 12,
    marginBottom: 2,
  },
  explicacion: {
    fontSize: 14,
    lineHeight: 20,
    color: colores.textoMedio,
  },
  buscador: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colores.borde,
    backgroundColor: colores.fondo,
  },
  inputBuscador: {
    flex: 1,
    fontSize: 15,
    color: colores.texto,
  },
  vacio: {
    paddingVertical: 24,
    textAlign: 'center',
    fontSize: 14,
    color: colores.textoSuave,
  },
  fila: {
    gap: 10,
    padding: 14,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colores.borde,
    backgroundColor: colores.fondo,
  },
  filaSuperior: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  icono: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colores.azulFondo,
  },
  nombre: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: colores.texto,
  },
  cuenta: {
    fontSize: 13,
    fontWeight: '600',
    color: colores.textoMedio,
    fontVariant: ['tabular-nums'],
  },
}));
