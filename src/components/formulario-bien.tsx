import { Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  LayoutAnimation,
  Platform,
  ScrollView,
  Text,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@/components/boton';
import { CampoFecha } from '@/components/campo-fecha';
import { CampoSeleccion } from '@/components/campo-seleccion';
import { CampoTexto } from '@/components/campo-texto';
import { HojaOpciones, type Opcion } from '@/components/hoja-opciones';
import { MensajeError } from '@/components/mensaje-error';
import { PasoPlegable, type EstadoPaso } from '@/components/paso-plegable';
import { Presionable } from '@/components/presionable';
import { ESTADOS, type BienDetalle, type EstadoBien } from '@/lib/bienes';
import { supabase } from '@/lib/supabase';
import { formatearDinero, formatearFecha } from '@/lib/texto';
import { useReducirMovimiento } from '@/lib/use-reducir-movimiento';
import { crearEstilos, useColores } from '@/theme';

type Empleado = Opcion & { departamento_id: number | null; distrito_id: number | null };
type TipoBien = Opcion & { code: string; categoria_id: number | null };

type Catalogos = {
  tipos: TipoBien[];
  categorias: Opcion[];
  distritos: Opcion[];
  departamentos: Opcion[];
  empleados: Empleado[];
  fuentes: Opcion[];
};

type Selector = 'tipo' | 'categoria' | 'distrito' | 'departamento' | 'empleado' | 'fuente';

const ESTADOS_DEL_FORMULARIO = ESTADOS.filter((estado) => estado.valor !== 'descargado');

const PASOS = [
  { titulo: 'Identificación' },
  { titulo: 'Ubicación' },
  { titulo: 'Adquisición', opcional: true },
  { titulo: 'Estado y observaciones' },
] as const;
const ULTIMO_PASO = PASOS.length - 1;

type Props = {
  /** Bien a editar; sin él, el formulario registra uno nuevo. */
  inicial?: BienDetalle;
  /** Código ya conocido al registrar, p. ej. leído de una etiqueta. */
  codigoInicial?: string;
  /** `cambios`: al editar, los nombres de los campos que cambiaron (vacío si no cambió nada). */
  onGuardado: (id: number, cambios: string[]) => void;
};

/** Nombre de cada campo, para avisar qué se cambió al editar. */
const NOMBRES_DE_CAMPOS = {
  codigo: 'código',
  tipo_bien_id: 'tipo de bien',
  descripcion: 'descripción',
  categoria_id: 'categoría',
  marca: 'marca',
  modelo: 'modelo',
  serie: 'serie',
  distrito_id: 'distrito',
  departamento_id: 'departamento',
  empleado_id: 'responsable',
  ubicacion: 'ubicación',
  fecha_adquisicion: 'fecha de adquisición',
  valor_adquisicion: 'valor',
  fuente_financiamiento_id: 'fuente de financiamiento',
  proveedor: 'proveedor',
  documento_respaldo: 'documento de respaldo',
  estado: 'estado',
  observaciones: 'observaciones',
} as const;

/** Campos cuyo valor nuevo difiere del guardado (vacío y null cuentan como lo mismo). */
function camposCambiados(antes: BienDetalle, despues: Record<keyof typeof NOMBRES_DE_CAMPOS, unknown>): string[] {
  const normalizar = (valor: unknown) => (valor === '' || valor === undefined ? null : valor);
  return (Object.keys(NOMBRES_DE_CAMPOS) as (keyof typeof NOMBRES_DE_CAMPOS)[]).filter((campo) => {
    const anterior = normalizar(antes[campo]);
    const nuevo = normalizar(despues[campo]);
    if (campo === 'valor_adquisicion') return Number(anterior ?? 0) !== Number(nuevo ?? 0);
    return anterior !== nuevo;
  }).map((campo) => NOMBRES_DE_CAMPOS[campo]);
}

function textoOpcional(texto: string): string | null {
  return texto.trim() || null;
}

/** "1,180.50", "$ 1180,5" → 1180.5; null si no es un monto válido. */
function leerMonto(texto: string): number | null {
  const limpio = texto.replace(/[$\s]/g, '');
  if (!limpio) return 0;
  const normalizado = /,\d{1,2}$/.test(limpio) ? limpio.replace(/\./g, '').replace(',', '.') : limpio.replace(/,/g, '');
  const valor = Number(normalizado);
  return Number.isFinite(valor) && valor >= 0 ? Math.round(valor * 100) / 100 : null;
}

async function cargarCatalogos(): Promise<Catalogos> {
  const activos = <T,>(tabla: string, columnas: string) =>
    supabase.from(tabla).select(columnas).eq('is_active', true).order('name') as unknown as Promise<{ data: T[] | null }>;

  const [tipos, categorias, distritos, departamentos, empleados, fuentes] = await Promise.all([
    activos<{ id: number; code: string; name: string; categoria_id: number | null }>('tipos_bien', 'id, code, name, categoria_id'),
    activos<Opcion>('categorias', 'id, name'),
    activos<Opcion>('distritos', 'id, name'),
    activos<Opcion>('departamentos', 'id, name'),
    activos<{ id: number; name: string; lastname: string; job_title: string | null; departamento_id: number | null; distrito_id: number | null }>(
      'empleados',
      'id, name, lastname, job_title, departamento_id, distrito_id',
    ),
    activos<Opcion>('fuentes_financiamiento', 'id, name'),
  ]);

  return {
    tipos: (tipos.data ?? []).map((tipo) => ({ ...tipo, detalle: tipo.code })),
    categorias: categorias.data ?? [],
    distritos: distritos.data ?? [],
    departamentos: departamentos.data ?? [],
    fuentes: fuentes.data ?? [],
    empleados: (empleados.data ?? []).map((empleado) => ({
      id: empleado.id,
      name: `${empleado.name} ${empleado.lastname}`,
      detalle: empleado.job_title ?? undefined,
      departamento_id: empleado.departamento_id,
      distrito_id: empleado.distrito_id,
    })),
  };
}

/**
 * Formulario para registrar o editar un bien, en pasos plegables: el paso
 * actual muestra sus campos y los terminados se pliegan en un resumen.
 * Los campos obligatorios son código, descripción, categoría, distrito y
 * departamento.
 */
export function FormularioBien({ inicial, codigoInicial, onGuardado }: Props) {
  const styles = useEstilos();
  const colores = useColores();
  const editando = !!inicial;
  const { bottom } = useSafeAreaInsets();
  const reducirMovimiento = useReducirMovimiento();
  const desplazable = useRef<ScrollViewInstance>(null);
  const posiciones = useRef<number[]>([]);

  const [catalogos, setCatalogos] = useState<Catalogos | null>(null);
  const [selector, setSelector] = useState<Selector | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Al editar, todos los pasos empiezan listos y plegados.
  const [paso, setPaso] = useState<number | null>(editando ? null : 0);
  const [terminados, setTerminados] = useState<number[]>(editando ? [0, 1, 2, 3] : []);
  const [errorPaso, setErrorPaso] = useState<string | null>(null);

  const [tipoId, setTipoId] = useState<number | null>(inicial?.tipo_bien_id ?? null);
  const [codigo, setCodigo] = useState(inicial?.codigo ?? codigoInicial ?? '');
  // Último código sugerido: si la persona no lo cambió, se reemplaza al cambiar de tipo.
  const [codigoSugerido, setCodigoSugerido] = useState<string | null>(null);
  const [descripcion, setDescripcion] = useState(inicial?.descripcion ?? '');
  const [categoriaId, setCategoriaId] = useState<number | null>(inicial?.categoria_id ?? null);
  const [marca, setMarca] = useState(inicial?.marca ?? '');
  const [modelo, setModelo] = useState(inicial?.modelo ?? '');
  const [serie, setSerie] = useState(inicial?.serie ?? '');
  const [distritoId, setDistritoId] = useState<number | null>(inicial?.distrito_id ?? null);
  const [departamentoId, setDepartamentoId] = useState<number | null>(inicial?.departamento_id ?? null);
  const [empleadoId, setEmpleadoId] = useState<number | null>(inicial?.empleado_id ?? null);
  const [ubicacion, setUbicacion] = useState(inicial?.ubicacion ?? '');
  const [fecha, setFecha] = useState(inicial?.fecha_adquisicion ?? '');
  const [valor, setValor] = useState(inicial ? String(inicial.valor_adquisicion) : '');
  const [fuenteId, setFuenteId] = useState<number | null>(inicial?.fuente_financiamiento_id ?? null);
  const [proveedor, setProveedor] = useState(inicial?.proveedor ?? '');
  const [documento, setDocumento] = useState(inicial?.documento_respaldo ?? '');
  const [estado, setEstado] = useState<EstadoBien>(inicial?.estado ?? 'bueno');
  const [observaciones, setObservaciones] = useState(inicial?.observaciones ?? '');

  useEffect(() => {
    cargarCatalogos().then(setCatalogos);
  }, []);

  // Al abrir un paso, se lleva a la vista cuando termina de desplegarse.
  useEffect(() => {
    if (paso === null) return;
    const espera = setTimeout(() => {
      const y = posiciones.current[paso];
      if (y !== undefined) desplazable.current?.scrollTo({ y: Math.max(y - 12, 0), animated: !reducirMovimiento });
    }, 260);
    return () => clearTimeout(espera);
  }, [paso, reducirMovimiento]);

  if (!catalogos) {
    return <ActivityIndicator color={colores.azul} style={styles.cargando} />;
  }

  // Si el bien apunta a un elemento ya desactivado, se muestra con el nombre que trae.
  const nombre = (lista: Opcion[], id: number | null, respaldo?: string | null) =>
    id === null ? null : (lista.find((opcion) => opcion.id === id)?.name ?? respaldo ?? null);

  const responsableInicial = inicial?.empleados ? `${inicial.empleados.name} ${inicial.empleados.lastname}` : null;
  const nombreCategoria = nombre(catalogos.categorias, categoriaId, inicial?.categorias?.name);
  const nombreDistrito = nombre(catalogos.distritos, distritoId, inicial?.distritos?.name);
  const nombreDepartamento = nombre(catalogos.departamentos, departamentoId, inicial?.departamentos?.name);
  const nombreResponsable = nombre(catalogos.empleados, empleadoId, responsableInicial);
  const nombreFuente = nombre(catalogos.fuentes, fuenteId, inicial?.fuentes_financiamiento?.name);
  const monto = leerMonto(valor);

  /** Qué falta en cada paso para poder continuar; null si está completo. */
  const faltaEn = (indice: number): string | null => {
    if (indice === 0) {
      const faltan = [
        !codigo.trim() && 'código',
        !descripcion.trim() && 'descripción',
        categoriaId === null && 'categoría',
      ].filter(Boolean);
      return faltan.length ? `Falta: ${faltan.join(', ')}.` : null;
    }
    if (indice === 1) {
      const faltan = [distritoId === null && 'distrito', departamentoId === null && 'departamento'].filter(Boolean);
      return faltan.length ? `Falta: ${faltan.join(', ')}.` : null;
    }
    if (indice === 2 && monto === null) {
      return 'El valor de adquisición debe ser un monto válido, por ejemplo 1180.50.';
    }
    return null;
  };

  const resumenes = [
    [descripcion.trim(), codigo.trim().toUpperCase()].filter(Boolean).join(' · '),
    [nombreResponsable, nombreDistrito, nombreDepartamento].filter(Boolean).join(' · '),
    [monto ? formatearDinero(monto) : null, fecha ? formatearFecha(fecha) : null, nombreFuente]
      .filter(Boolean)
      .join(' · ') || 'Sin datos de adquisición',
    `${ESTADOS.find((opcion) => opcion.valor === estado)?.etiqueta ?? ''}${observaciones.trim() ? ' · Con observaciones' : ''}`,
  ];

  const estadoDe = (indice: number): EstadoPaso =>
    indice === paso ? 'actual' : terminados.includes(indice) && !faltaEn(indice) ? 'listo' : 'pendiente';
  const listos = PASOS.filter((_, indice) => estadoDe(indice) === 'listo').length;
  const todoCompleto = PASOS.every((_, indice) => !faltaEn(indice));

  const abrir = (indice: number | null) => {
    if (!reducirMovimiento) {
      LayoutAnimation.configureNext(
        LayoutAnimation.create(240, LayoutAnimation.Types.easeInEaseOut, LayoutAnimation.Properties.opacity),
      );
    }
    setErrorPaso(null);
    setPaso(indice);
  };

  const continuar = (indice: number) => {
    const falta = faltaEn(indice);
    if (falta) {
      setErrorPaso(falta);
      return;
    }
    setTerminados((actuales) => (actuales.includes(indice) ? actuales : [...actuales, indice]));
    // Al editar se pliega todo; al registrar se abre el siguiente paso.
    abrir(editando || indice === ULTIMO_PASO ? null : indice + 1);
  };

  const elegirTipo = async (id: number | null) => {
    setTipoId(id);
    const tipo = catalogos.tipos.find((opcion) => opcion.id === id);
    if (!tipo) return;
    if (tipo.categoria_id) setCategoriaId(tipo.categoria_id);

    // Al editar, el código solo cambia si se cambia el tipo.
    if (editando && id === inicial.tipo_bien_id) return;
    if (codigo && codigo !== codigoSugerido && !(editando && codigo === inicial.codigo)) return;

    const { data } = await supabase.rpc('siguiente_codigo_bien', { p_tipo_bien_id: tipo.id });
    if (typeof data === 'string') {
      setCodigo(data);
      setCodigoSugerido(data);
    }
  };

  const elegir = (id: number | null) => {
    if (selector === 'tipo') elegirTipo(id);
    if (selector === 'categoria') setCategoriaId(id);
    if (selector === 'distrito') setDistritoId(id);
    if (selector === 'departamento') setDepartamentoId(id);
    if (selector === 'fuente') setFuenteId(id);
    if (selector === 'empleado') {
      setEmpleadoId(id);
      // El bien suele estar donde trabaja su responsable: completa lo que falte.
      const empleado = catalogos.empleados.find((opcion) => opcion.id === id);
      if (empleado?.departamento_id && departamentoId === null) setDepartamentoId(empleado.departamento_id);
      if (empleado?.distrito_id && distritoId === null) setDistritoId(empleado.distrito_id);
    }
    setSelector(null);
  };

  const guardar = async () => {
    // Si falta algo, se abre el primer paso incompleto con el aviso.
    const incompleto = PASOS.findIndex((_, indice) => faltaEn(indice));
    if (incompleto !== -1) {
      abrir(incompleto);
      setErrorPaso(faltaEn(incompleto));
      return;
    }

    setError(null);

    const datos = {
      codigo: codigo.trim().toUpperCase(),
      tipo_bien_id: tipoId,
      descripcion: descripcion.trim(),
      categoria_id: categoriaId,
      marca: textoOpcional(marca),
      modelo: textoOpcional(modelo),
      serie: textoOpcional(serie),
      distrito_id: distritoId,
      departamento_id: departamentoId,
      empleado_id: empleadoId,
      ubicacion: textoOpcional(ubicacion),
      fecha_adquisicion: fecha || null,
      valor_adquisicion: monto ?? 0,
      fuente_financiamiento_id: fuenteId,
      proveedor: textoOpcional(proveedor),
      documento_respaldo: textoOpcional(documento),
      estado,
      observaciones: textoOpcional(observaciones),
    };

    // Al editar sin cambios no hace falta guardar.
    const cambios = editando ? camposCambiados(inicial, datos) : [];
    if (editando && cambios.length === 0) {
      onGuardado(inicial.id, []);
      return;
    }

    setGuardando(true);
    const consulta = editando
      ? supabase.from('bienes').update(datos).eq('id', inicial.id).select('id').single()
      : supabase.from('bienes').insert(datos).select('id').single();
    const { data, error: errorAlGuardar } = await consulta;

    setGuardando(false);
    if (errorAlGuardar || !data) {
      if (errorAlGuardar?.code === '23505') {
        setError(`Ya existe un bien con el código ${datos.codigo}.`);
        abrir(0);
      } else if (errorAlGuardar?.code === '42501' || (!errorAlGuardar && !data)) {
        setError('No tienes permiso para guardar bienes.');
      } else {
        setError('No se pudo guardar el bien. Revisa tu conexión e intenta de nuevo.');
      }
      return;
    }
    onGuardado(data.id, cambios);
  };

  const hojas: Record<Selector, { titulo: string; opciones: Opcion[]; elegido: number | null; vacia?: string }> = {
    tipo: { titulo: 'Tipo de bien', opciones: catalogos.tipos, elegido: tipoId },
    categoria: { titulo: 'Categoría', opciones: catalogos.categorias, elegido: categoriaId },
    distrito: { titulo: 'Distrito', opciones: catalogos.distritos, elegido: distritoId },
    departamento: { titulo: 'Departamento', opciones: catalogos.departamentos, elegido: departamentoId },
    empleado: { titulo: 'Responsable', opciones: catalogos.empleados, elegido: empleadoId, vacia: 'Sin responsable' },
    fuente: { titulo: 'Fuente de financiamiento', opciones: catalogos.fuentes, elegido: fuenteId, vacia: 'Sin especificar' },
  };
  const hoja = selector ? hojas[selector] : null;

  const pie = (indice: number) => (
    <>
      <MensajeError mensaje={errorPaso} />
      <Boton titulo={editando || indice === ULTIMO_PASO ? 'Listo' : 'Continuar'} onPress={() => continuar(indice)} />
    </>
  );

  const campos = [
    <>
      <CampoSeleccion
        etiqueta="Tipo de bien"
        valor={nombre(catalogos.tipos, tipoId, inicial?.tipos_bien?.name)}
        placeholder="Elegir tipo (sugiere el código)"
        onPress={() => setSelector('tipo')}
      />
      <View style={styles.conAyuda}>
        <CampoTexto
          etiqueta="Código *"
          value={codigo}
          onChangeText={setCodigo}
          placeholder="Código del tipo + correlativo, ej.: 112501231230-05"
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={40}
        />
        {!!codigoSugerido && codigo === codigoSugerido && (
          <Text style={styles.ayudaSugerido}>Sugerido según el tipo. Puedes cambiarlo.</Text>
        )}
      </View>
      <CampoTexto
        etiqueta="Descripción *"
        value={descripcion}
        onChangeText={setDescripcion}
        placeholder="Ej.: Laptop Dell Latitude 5440"
        autoCapitalize="sentences"
      />
      <CampoSeleccion
        etiqueta="Categoría *"
        valor={nombreCategoria}
        placeholder="Elegir categoría"
        onPress={() => setSelector('categoria')}
      />
      <View style={styles.dosColumnas}>
        <View style={styles.columna}>
          <CampoTexto etiqueta="Marca" value={marca} onChangeText={setMarca} autoCapitalize="words" />
        </View>
        <View style={styles.columna}>
          <CampoTexto etiqueta="Modelo" value={modelo} onChangeText={setModelo} />
        </View>
      </View>
      <CampoTexto
        etiqueta="Serie"
        value={serie}
        onChangeText={setSerie}
        autoCapitalize="characters"
        autoCorrect={false}
      />
      {pie(0)}
    </>,
    <>
      <View style={styles.conAyuda}>
        <CampoSeleccion
          etiqueta="Responsable"
          valor={nombreResponsable}
          placeholder="Sin responsable"
          onPress={() => setSelector('empleado')}
          onLimpiar={() => setEmpleadoId(null)}
        />
        <Text style={styles.ayuda}>Al elegirlo se completan su distrito y departamento.</Text>
      </View>
      <CampoSeleccion
        etiqueta="Distrito *"
        valor={nombreDistrito}
        placeholder="Elegir distrito"
        onPress={() => setSelector('distrito')}
      />
      <CampoSeleccion
        etiqueta="Departamento *"
        valor={nombreDepartamento}
        placeholder="Elegir departamento"
        onPress={() => setSelector('departamento')}
      />
      <CampoTexto
        etiqueta="Ubicación física"
        value={ubicacion}
        onChangeText={setUbicacion}
        placeholder="Ej.: Oficina 4, segundo nivel"
      />
      {pie(1)}
    </>,
    <>
      <View style={styles.dosColumnas}>
        <View style={styles.columna}>
          <CampoFecha etiqueta="Fecha" valor={fecha} onCambiar={setFecha} />
        </View>
        <View style={styles.columna}>
          <CampoTexto
            etiqueta="Valor (US$)"
            value={valor}
            onChangeText={setValor}
            placeholder="0.00"
            keyboardType="decimal-pad"
          />
        </View>
      </View>
      <CampoSeleccion
        etiqueta="Fuente de financiamiento"
        valor={nombreFuente}
        placeholder="Sin especificar"
        onPress={() => setSelector('fuente')}
        onLimpiar={() => setFuenteId(null)}
      />
      <CampoTexto etiqueta="Proveedor" value={proveedor} onChangeText={setProveedor} maxLength={150} />
      <CampoTexto
        etiqueta="Documento de respaldo"
        value={documento}
        onChangeText={setDocumento}
        placeholder="N.º de factura u orden de compra"
        maxLength={60}
      />
      {pie(2)}
    </>,
    <>
      <View style={styles.conAyuda}>
        <Text style={styles.etiqueta}>Estado</Text>
        <View style={styles.estados} accessibilityRole="radiogroup">
          {ESTADOS_DEL_FORMULARIO.map((opcion) => {
            const elegido = opcion.valor === estado;

            return (
              <Presionable
                key={opcion.valor}
                escala={0.95}
                onPress={() => setEstado(opcion.valor)}
                accessibilityRole="radio"
                accessibilityState={{ checked: elegido }}
                style={[styles.chip, elegido && styles.chipElegido]}
              >
                <Text style={[styles.chipTexto, elegido && styles.chipTextoElegido]}>{opcion.etiqueta}</Text>
              </Presionable>
            );
          })}
        </View>
      </View>
      <CampoTexto
        etiqueta="Observaciones"
        value={observaciones}
        onChangeText={setObservaciones}
        multiline
        style={styles.multilinea}
      />
      {pie(3)}
    </>,
  ];

  return (
    <KeyboardAvoidingView style={styles.raiz} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {!editando && (
        <Stack.Screen
          options={{
            headerRight: () => (
              <Text style={styles.progreso} accessibilityLabel={`${listos} de ${PASOS.length} pasos listos`}>
                {listos} de {PASOS.length} listo{listos === 1 ? '' : 's'}
              </Text>
            ),
          }}
        />
      )}
      <ScrollView
        ref={desplazable}
        contentContainerStyle={styles.contenido}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        {PASOS.map((definicion, indice) => (
          <PasoPlegable
            key={definicion.titulo}
            numero={indice + 1}
            titulo={definicion.titulo}
            opcional={'opcional' in definicion}
            estado={estadoDe(indice)}
            resumen={resumenes[indice]}
            onAbrir={() => abrir(indice)}
            onLayout={(evento) => {
              posiciones.current[indice] = evento.nativeEvent.layout.y;
            }}
          >
            {campos[indice]}
          </PasoPlegable>
        ))}
      </ScrollView>

      <View style={[styles.barra, { paddingBottom: bottom + 16 }]}>
        <MensajeError mensaje={error} />
        <Boton
          titulo={editando ? 'Guardar cambios' : 'Registrar bien'}
          variante={todoCompleto ? 'primario' : 'secundario'}
          onPress={guardar}
          cargando={guardando}
        />
      </View>

      <HojaOpciones
        visible={!!hoja}
        titulo={hoja?.titulo ?? ''}
        opciones={hoja?.opciones ?? []}
        elegido={hoja?.elegido ?? null}
        opcionVacia={hoja?.vacia}
        onElegir={elegir}
        onCerrar={() => setSelector(null)}
      />
    </KeyboardAvoidingView>
  );
}

const useEstilos = crearEstilos((colores) => ({
  raiz: {
    flex: 1,
  },
  cargando: {
    marginTop: 48,
  },
  contenido: {
    padding: 16,
    paddingBottom: 24,
    gap: 12,
  },
  progreso: {
    fontSize: 13,
    fontWeight: '600',
    color: colores.verdeOscuro,
  },
  conAyuda: {
    gap: 6,
  },
  ayuda: {
    fontSize: 13,
    color: colores.textoSuave,
  },
  ayudaSugerido: {
    fontSize: 13,
    fontWeight: '500',
    color: colores.verdeOscuro,
  },
  etiqueta: {
    fontSize: 14,
    fontWeight: '500',
    color: colores.texto,
  },
  dosColumnas: {
    flexDirection: 'row',
    gap: 12,
  },
  columna: {
    flex: 1,
  },
  estados: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colores.borde,
    backgroundColor: colores.fondo,
    justifyContent: 'center',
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
  multilinea: {
    height: 96,
    paddingTop: 14,
    textAlignVertical: 'top',
  },
  barra: {
    paddingTop: 12,
    paddingHorizontal: 20,
    gap: 10,
    backgroundColor: colores.fondo,
    borderTopWidth: 1,
    borderTopColor: colores.borde,
  },
}));
