import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

export type EstadoBien = 'bueno' | 'regular' | 'malo' | 'en_reparacion' | 'descargado';
export type TonoEstado = 'verde' | 'naranja' | 'rojo' | 'azul' | 'gris';

export const ESTADOS: { valor: EstadoBien; etiqueta: string; tono: TonoEstado }[] = [
  { valor: 'bueno', etiqueta: 'Bueno', tono: 'verde' },
  { valor: 'regular', etiqueta: 'Regular', tono: 'naranja' },
  { valor: 'malo', etiqueta: 'Malo', tono: 'rojo' },
  { valor: 'en_reparacion', etiqueta: 'En reparación', tono: 'azul' },
  { valor: 'descargado', etiqueta: 'Descargado', tono: 'gris' },
];

export function estadoDe(valor: EstadoBien) {
  return ESTADOS.find((estado) => estado.valor === valor) ?? ESTADOS[0];
}

type Nombre = { name: string } | null;

/** Lo que muestra cada fila de la lista. */
export type BienResumen = {
  id: number;
  codigo: string;
  descripcion: string;
  serie: string | null;
  estado: EstadoBien;
  valor_adquisicion: number;
  verificado_at: string | null;
  distrito_id: number;
  categorias: Nombre;
  departamentos: Nombre;
  distritos: Nombre;
};

export const COLUMNAS_LISTA =
  'id, codigo, descripcion, serie, estado, valor_adquisicion, verificado_at, distrito_id, ' +
  'categorias(name), departamentos(name), distritos(name)';

/** Todo lo que muestra el detalle. */
export type BienDetalle = BienResumen & {
  categoria_id: number;
  tipo_bien_id: number | null;
  departamento_id: number;
  empleado_id: number | null;
  fuente_financiamiento_id: number | null;
  marca: string | null;
  modelo: string | null;
  ubicacion: string | null;
  fecha_adquisicion: string | null;
  observaciones: string | null;
  fecha_descargo: string | null;
  motivo_descargo: string | null;
  verificado_por: string | null;
  creado_por: string | null;
  created_at: string;
  proveedor: string | null;
  documento_respaldo: string | null;
  empleados: { name: string; lastname: string } | null;
  fuentes_financiamiento: Nombre;
  tipos_bien: { name: string; code: string } | null;
};

export const COLUMNAS_DETALLE =
  COLUMNAS_LISTA +
  ', categoria_id, tipo_bien_id, departamento_id, empleado_id, fuente_financiamiento_id, marca, modelo, ubicacion, fecha_adquisicion, observaciones, fecha_descargo, motivo_descargo, ' +
  'verificado_por, creado_por, created_at, proveedor, documento_respaldo, ' +
  'empleados(name, lastname), fuentes_financiamiento(name), tipos_bien(name, code)';

type NombreIcono = ComponentProps<typeof Ionicons>['name'];

type EstiloCategoria = { icono: NombreIcono; fondo: string; color: string };

const AZUL = { fondo: '#eef2fb', color: '#1f3a93' };
const NARANJA = { fondo: '#fdf3e6', color: '#8a500c' };
const VERDE = { fondo: '#e8f6ef', color: '#0d6b44' };
const MORADO = { fondo: '#f1ecfb', color: '#5b2ea6' };
const TURQUESA = { fondo: '#e6f4f5', color: '#0e6670' };
const GRIS = { fondo: '#f1f5f9', color: '#475569' };

/** Icono y color de cada categoría (por nombre, como están en la base). */
const CATEGORIAS: Record<string, EstiloCategoria> = {
  'Mobiliario de oficina': { icono: 'file-tray-stacked-outline', ...NARANJA },
  'Equipo informático': { icono: 'laptop-outline', ...AZUL },
  'Equipo de comunicación': { icono: 'radio-outline', ...TURQUESA },
  'Equipo de audio y video': { icono: 'videocam-outline', ...MORADO },
  Vehículos: { icono: 'car-outline', ...VERDE },
  'Maquinaria y equipo pesado': { icono: 'cog-outline', ...GRIS },
  'Herramientas y equipo de taller': { icono: 'hammer-outline', ...NARANJA },
  'Electrodomésticos y equipo de cocina': { icono: 'restaurant-outline', ...TURQUESA },
  'Equipo de seguridad y vigilancia': { icono: 'shield-checkmark-outline', ...GRIS },
  'Equipo médico y de primeros auxilios': { icono: 'medkit-outline', ...VERDE },
  'Bienes de control': { icono: 'pricetag-outline', ...GRIS },
};

export function estiloDeCategoria(nombre: string | null | undefined): EstiloCategoria {
  return (nombre && CATEGORIAS[nombre]) || { icono: 'cube-outline', ...GRIS };
}
