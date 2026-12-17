import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, TextInput, View } from 'react-native';

import { Aparecer } from '@/components/aparecer';
import { MensajeError } from '@/components/mensaje-error';
import { Presionable } from '@/components/presionable';
import { TarjetaUsuario } from '@/components/tarjeta-usuario';
import { supabase } from '@/lib/supabase';
import { COLUMNAS_PERFIL, esRolAdministrativo, type Perfil, type Rol } from '@/lib/tipos';
import { crearEstilos, useColores } from '@/theme';

type Filtro = 'todos' | Rol;

const FILTROS: { valor: Filtro; etiqueta: string }[] = [
  { valor: 'todos', etiqueta: 'Todos' },
  { valor: 'admin', etiqueta: 'Admin' },
  { valor: 'usuario', etiqueta: 'Usuario' },
  { valor: 'consulta', etiqueta: 'Consulta' },
];

/** Solo las primeras tarjetas entran escalonadas; el resto, sin retraso. */
const MAXIMO_ESCALONADO = 8;

type Celda = Perfil | { id: string; relleno: true };

function sinAcentos(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function plural(cantidad: number, singular: string, varios: string): string {
  return `${cantidad} ${cantidad === 1 ? singular : varios}`;
}

export default function Usuarios() {
  const styles = useEstilos();
  const colores = useColores();
  const [usuarios, setUsuarios] = useState<Perfil[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    const { data, error: errorAlCargar } = await supabase
      .from('perfiles')
      .select(COLUMNAS_PERFIL)
      .order('activo', { ascending: false })
      .order('nombre');

    if (errorAlCargar) {
      setError('No se pudo cargar la lista de usuarios.');
    } else {
      setError(null);
      setUsuarios(data);
    }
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

  const filtrados = useMemo(() => {
    const termino = sinAcentos(busqueda.trim());

    return usuarios.filter((usuario) => {
      const coincideRol =
        filtro === 'todos' ||
        usuario.rol === filtro ||
        (filtro === 'admin' && esRolAdministrativo(usuario.rol));
      const coincideTexto =
        !termino ||
        sinAcentos(usuario.nombre).includes(termino) ||
        sinAcentos(usuario.usuario).includes(termino) ||
        sinAcentos(usuario.correo).includes(termino);

      return coincideRol && coincideTexto;
    });
  }, [usuarios, busqueda, filtro]);

  // Con un número impar, una celda vacía evita que la última tarjeta ocupe todo el ancho.
  const celdas: Celda[] =
    filtrados.length % 2 === 1 ? [...filtrados, { id: 'relleno', relleno: true }] : filtrados;

  const inactivos = filtrados.filter((usuario) => !usuario.activo).length;
  const resumen =
    plural(filtrados.length, 'usuario', 'usuarios') +
    (inactivos ? ` · ${plural(inactivos, 'inactivo', 'inactivos')}` : '');

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable
              onPress={() => router.push('/usuarios/nuevo')}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Nuevo usuario"
            >
              <Ionicons name="add" size={28} color={colores.azul} />
            </Pressable>
          ),
        }}
      />

      <FlatList
        data={celdas}
        keyExtractor={(celda) => celda.id}
        numColumns={2}
        columnWrapperStyle={styles.fila}
        contentContainerStyle={styles.lista}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={<RefreshControl refreshing={refrescando} onRefresh={refrescar} />}
        ListHeaderComponent={
          <View style={styles.cabecera}>
            <View style={styles.buscador}>
              <Ionicons name="search" size={18} color={colores.textoSuave} />
              <TextInput
                value={busqueda}
                onChangeText={setBusqueda}
                placeholder="Buscar por nombre, usuario o correo"
                placeholderTextColor={colores.textoSuave}
                autoCapitalize="none"
                autoCorrect={false}
                clearButtonMode="while-editing"
                style={styles.inputBuscador}
                accessibilityLabel="Buscar usuarios"
              />
            </View>

            <View style={styles.filtros} accessibilityRole="tablist">
              {FILTROS.map((opcion) => {
                const elegido = opcion.valor === filtro;

                return (
                  <Presionable
                    key={opcion.valor}
                    escala={0.95}
                    onPress={() => setFiltro(opcion.valor)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: elegido }}
                    hitSlop={{ top: 6, bottom: 6 }}
                    style={[styles.chip, elegido && styles.chipElegido]}
                  >
                    <Text style={[styles.chipTexto, elegido && styles.chipTextoElegido]}>
                      {opcion.etiqueta}
                    </Text>
                  </Presionable>
                );
              })}
            </View>

            {!cargando && <Text style={styles.resumen}>{resumen}</Text>}
            <MensajeError mensaje={error} />
          </View>
        }
        ListEmptyComponent={
          cargando ? (
            <ActivityIndicator color={colores.azul} style={styles.vacio} />
          ) : (
            <Text style={[styles.vacio, styles.textoVacio]}>
              {busqueda || filtro !== 'todos'
                ? 'Ningún usuario coincide con el filtro.'
                : 'Todavía no hay usuarios.'}
            </Text>
          )
        }
        renderItem={({ item, index }) =>
          'relleno' in item ? (
            <View style={styles.celda} />
          ) : (
            <Aparecer orden={Math.min(index, MAXIMO_ESCALONADO)} style={styles.celda}>
              <TarjetaUsuario
                usuario={item}
                onPress={() => router.push({ pathname: '/usuarios/[id]', params: { id: item.id } })}
              />
            </Aparecer>
          )
        }
      />
    </>
  );
}

const useEstilos = crearEstilos((colores) => ({
  lista: {
    padding: 16,
    gap: 10,
  },
  fila: {
    gap: 10,
  },
  celda: {
    flex: 1,
  },
  cabecera: {
    gap: 12,
    marginBottom: 6,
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
    height: '100%',
    fontSize: 16,
    color: colores.texto,
  },
  filtros: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colores.borde,
    backgroundColor: colores.fondo,
    justifyContent: 'center',
  },
  chipElegido: {
    borderColor: colores.azul,
    backgroundColor: colores.primario,
  },
  chipTexto: {
    fontSize: 14,
    fontWeight: '500',
    color: colores.texto,
  },
  chipTextoElegido: {
    color: colores.sobreColor,
  },
  resumen: {
    fontSize: 13,
    color: colores.textoSuave,
  },
  vacio: {
    marginTop: 32,
  },
  textoVacio: {
    textAlign: 'center',
    fontSize: 15,
    color: colores.textoSuave,
  },
}));
