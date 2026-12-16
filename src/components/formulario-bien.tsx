import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Boton } from '@/components/boton';
import { CampoFecha } from '@/components/campo-fecha';
import { CampoSeleccion } from '@/components/campo-seleccion';
import { CampoTexto } from '@/components/campo-texto';
import { HojaOpciones, type Opcion } from '@/components/hoja-opciones';
import { MensajeError } from '@/components/mensaje-error';
import { Presionable } from '@/components/presionable';
import { ESTADOS, type BienDetalle, type EstadoBien } from '@/lib/bienes';
import { supabase } from '@/lib/supabase';
import { colores } from '@/theme';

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

type Props = {
  /** Bien a editar; sin él, el formulario registra uno nuevo. */
  inicial?: BienDetalle;
  onGuardado: (id: number) => void;
};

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
 * Formulario para registrar o editar un bien. Los campos obligatorios son
 * código, descripción, categoría, distrito y departamento.
 */
export function FormularioBien({ inicial, onGuardado }: Props) {
  const editando = !!inicial;
  const [catalogos, setCatalogos] = useState<Catalogos | null>(null);
  const [selector, setSelector] = useState<Selector | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [tipoId, setTipoId] = useState<number | null>(inicial?.tipo_bien_id ?? null);
  const [codigo, setCodigo] = useState(inicial?.codigo ?? '');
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

  if (!catalogos) {
    return <ActivityIndicator color={colores.azul} style={styles.cargando} />;
  }

  // Si el bien apunta a un elemento ya desactivado, se muestra con el nombre que trae.
  const nombre = (lista: Opcion[], id: number | null, respaldo?: string | null) =>
    id === null ? null : (lista.find((opcion) => opcion.id === id)?.name ?? respaldo ?? null);

  const responsableInicial = inicial?.empleados ? `${inicial.empleados.name} ${inicial.empleados.lastname}` : null;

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
    const faltan = [
      !codigo.trim() && 'código',
      !descripcion.trim() && 'descripción',
      categoriaId === null && 'categoría',
      distritoId === null && 'distrito',
      departamentoId === null && 'departamento',
    ].filter(Boolean);

    if (faltan.length) {
      setError(`Falta: ${faltan.join(', ')}.`);
      return;
    }
    const monto = leerMonto(valor);
    if (monto === null) {
      setError('El valor de adquisición debe ser un monto válido, por ejemplo 1180.50.');
      return;
    }

    setError(null);
    setGuardando(true);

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
      valor_adquisicion: monto,
      fuente_financiamiento_id: fuenteId,
      proveedor: textoOpcional(proveedor),
      documento_respaldo: textoOpcional(documento),
      estado,
      observaciones: textoOpcional(observaciones),
    };

    const consulta = editando
      ? supabase.from('bienes').update(datos).eq('id', inicial.id).select('id').single()
      : supabase.from('bienes').insert(datos).select('id').single();
    const { data, error: errorAlGuardar } = await consulta;

    setGuardando(false);
    if (errorAlGuardar || !data) {
      if (errorAlGuardar?.code === '23505') {
        setError(`Ya existe un bien con el código ${datos.codigo}.`);
      } else if (errorAlGuardar?.code === '42501' || (!errorAlGuardar && !data)) {
        setError('No tienes permiso para guardar bienes.');
      } else {
        setError('No se pudo guardar el bien. Revisa tu conexión e intenta de nuevo.');
      }
      return;
    }
    onGuardado(data.id);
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

  return (
    <KeyboardAvoidingView style={styles.raiz} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={styles.contenido}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        <Text style={styles.seccion}>Identificación</Text>
        <CampoSeleccion
          etiqueta="Tipo de bien"
          valor={nombre(catalogos.tipos, tipoId, inicial?.tipos_bien?.name)}
          placeholder="Elegir tipo (sugiere el código)"
          onPress={() => setSelector('tipo')}
        />
        <CampoTexto
          etiqueta="Código *"
          value={codigo}
          onChangeText={setCodigo}
          placeholder="Código del tipo + correlativo, ej.: 112501231230-05"
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={40}
        />
        <CampoTexto
          etiqueta="Descripción *"
          value={descripcion}
          onChangeText={setDescripcion}
          placeholder="Ej.: Laptop Dell Latitude 5440"
          autoCapitalize="sentences"
        />
        <CampoSeleccion
          etiqueta="Categoría *"
          valor={nombre(catalogos.categorias, categoriaId, inicial?.categorias?.name)}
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

        <Text style={styles.seccion}>Ubicación</Text>
        <CampoSeleccion
          etiqueta="Responsable"
          valor={nombre(catalogos.empleados, empleadoId, responsableInicial)}
          placeholder="Sin responsable"
          onPress={() => setSelector('empleado')}
          onLimpiar={() => setEmpleadoId(null)}
        />
        <CampoSeleccion
          etiqueta="Distrito *"
          valor={nombre(catalogos.distritos, distritoId, inicial?.distritos?.name)}
          placeholder="Elegir distrito"
          onPress={() => setSelector('distrito')}
        />
        <CampoSeleccion
          etiqueta="Departamento *"
          valor={nombre(catalogos.departamentos, departamentoId, inicial?.departamentos?.name)}
          placeholder="Elegir departamento"
          onPress={() => setSelector('departamento')}
        />
        <CampoTexto
          etiqueta="Ubicación física"
          value={ubicacion}
          onChangeText={setUbicacion}
          placeholder="Ej.: Oficina 4, segundo nivel"
        />

        <Text style={styles.seccion}>Adquisición</Text>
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
          valor={nombre(catalogos.fuentes, fuenteId, inicial?.fuentes_financiamiento?.name)}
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

        <Text style={styles.seccion}>Estado</Text>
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
        <CampoTexto
          etiqueta="Observaciones"
          value={observaciones}
          onChangeText={setObservaciones}
          multiline
          style={styles.multilinea}
        />

        <MensajeError mensaje={error} />
        <Boton titulo={editando ? 'Guardar cambios' : 'Registrar bien'} onPress={guardar} cargando={guardando} />
      </ScrollView>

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

const styles = StyleSheet.create({
  raiz: {
    flex: 1,
  },
  cargando: {
    marginTop: 48,
  },
  contenido: {
    padding: 20,
    paddingBottom: 48,
    gap: 16,
  },
  seccion: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: colores.textoSuave,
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
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colores.borde,
    backgroundColor: colores.fondo,
    justifyContent: 'center',
  },
  chipElegido: {
    backgroundColor: colores.azul,
    borderColor: colores.azul,
  },
  chipTexto: {
    fontSize: 14,
    fontWeight: '500',
    color: colores.texto,
  },
  chipTextoElegido: {
    color: colores.fondo,
  },
  multilinea: {
    height: 96,
    paddingTop: 14,
    textAlignVertical: 'top',
  },
});
