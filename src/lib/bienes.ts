import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

import type { Colores } from '@/theme';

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

type Tono = 'azul' | 'naranja' | 'verde' | 'morado' | 'turquesa' | 'gris';

/** Icono y tono de cada categoría (por nombre, como están en la base). */
const CATEGORIAS: Record<string, { icono: NombreIcono; tono: Tono }> = {
  'Mobiliario de oficina': { icono: 'file-tray-stacked-outline', tono: 'naranja' },
  'Equipo informático': { icono: 'laptop-outline', tono: 'azul' },
  'Equipo de comunicación': { icono: 'radio-outline', tono: 'turquesa' },
  'Equipo de audio y video': { icono: 'videocam-outline', tono: 'morado' },
  Vehículos: { icono: 'car-outline', tono: 'verde' },
  'Maquinaria y equipo pesado': { icono: 'cog-outline', tono: 'gris' },
  'Herramientas y equipo de taller': { icono: 'hammer-outline', tono: 'naranja' },
  'Electrodomésticos y equipo de cocina': { icono: 'restaurant-outline', tono: 'turquesa' },
  'Equipo de seguridad y vigilancia': { icono: 'shield-checkmark-outline', tono: 'gris' },
  'Equipo médico y de primeros auxilios': { icono: 'medkit-outline', tono: 'verde' },
  'Bienes de control': { icono: 'pricetag-outline', tono: 'gris' },
};

function colorDeTono(tono: Tono, colores: Colores): { fondo: string; color: string } {
  switch (tono) {
    case 'azul':
      return { fondo: colores.azulFondo, color: colores.azul };
    case 'naranja':
      return { fondo: colores.naranjaFondo, color: colores.naranjaTexto };
    case 'verde':
      return { fondo: colores.verdeFondo, color: colores.verdeTexto };
    case 'morado':
      return { fondo: colores.moradoFondo, color: colores.moradoTexto };
    case 'turquesa':
      return { fondo: colores.turquesaFondo, color: colores.turquesaTexto };
    case 'gris':
      return { fondo: colores.grisFondo, color: colores.textoMedio };
  }
}

/** Icono y colores de la categoría, en la paleta del tema actual (`useColores()`). */
export function estiloDeCategoria(nombre: string | null | undefined, colores: Colores): EstiloCategoria {
  const { icono, tono } = (nombre && CATEGORIAS[nombre]) || { icono: 'cube-outline', tono: 'gris' };
  return { icono, ...colorDeTono(tono, colores) };
}
