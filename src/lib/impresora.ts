import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import type { RefObject } from 'react';
import { PermissionsAndroid, Platform, type ViewInstance } from 'react-native';
import type PosPrinter from 'react-native-thermal-pos-printer';

import { generarEtiqueta, MEDIDAS, type DatosEtiqueta, type Lenguaje } from '@/lib/etiqueta';

const PROPORCION_ETIQUETA = MEDIDAS.alto / MEDIDAS.ancho;

/**
 * Impresión de etiquetas en una impresora térmica por Bluetooth clásico (SPP),
 * igual que en paidsmart: se usa una impresora ya vinculada en los ajustes de
 * Bluetooth de Android y se le envían los comandos (ESC/POS, TSPL o ZPL) tal cual.
 *
 * Usa un módulo nativo que Expo Go no incluye: solo funciona en la app
 * instalada con una development build (o la versión final), y solo en Android.
 */

export const EN_EXPO_GO = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

export type ImpresoraGuardada = {
  /** Dirección MAC de la impresora vinculada. */
  id: string;
  nombre: string;
  lenguaje: Lenguaje;
  /** Papel que avanza después de cada etiqueta (ESC/POS), en mm, para cortarla sin halar. */
  avanceCorte?: number;
};

/**
 * Avance después de cada etiqueta en impresoras de tickets. La barra de corte
 * está unos milímetros por encima del cabezal: sin avance, el corte cae sobre
 * lo impreso. Cada impresora es distinta, por eso se ajusta en Ajustes → Impresora.
 */
export const AVANCE_CORTE = { porDefecto: 14, minimo: 0, maximo: 40, paso: 2 } as const;

const CLAVE = 'sicobi.impresora';

export async function leerImpresora(): Promise<ImpresoraGuardada | null> {
  const guardada = await AsyncStorage.getItem(CLAVE);
  return guardada ? (JSON.parse(guardada) as ImpresoraGuardada) : null;
}

export async function guardarImpresora(impresora: ImpresoraGuardada | null): Promise<void> {
  if (impresora) await AsyncStorage.setItem(CLAVE, JSON.stringify(impresora));
  else await AsyncStorage.removeItem(CLAVE);
}

export class ErrorDeImpresion extends Error {}

type Modulo = typeof PosPrinter;
let modulo: Modulo | null = null;

function obtenerModulo(): Modulo {
  if (EN_EXPO_GO) {
    throw new ErrorDeImpresion(
      'La impresión por Bluetooth necesita la app instalada. En Expo Go no está disponible.',
    );
  }
  if (Platform.OS !== 'android') {
    throw new ErrorDeImpresion('La impresión por Bluetooth solo está disponible en Android.');
  }
  if (!modulo) {
    // Se carga aquí y no arriba: la librería lanza un error al importarse si el módulo nativo no existe.
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      modulo = (require('react-native-thermal-pos-printer') as { default: Modulo }).default;
    } catch {
      throw new ErrorDeImpresion(
        'Esta versión de la app no incluye la impresora Bluetooth. Instala la development build más reciente de SICOBI.',
      );
    }
  }
  return modulo;
}

async function pedirPermisos(): Promise<void> {
  const permisos =
    Number(Platform.Version) >= 31
      ? [PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN, PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT]
      : [PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];
  const respuesta = await PermissionsAndroid.requestMultiple(permisos);

  if (!permisos.every((permiso) => respuesta[permiso] === PermissionsAndroid.RESULTS.GRANTED)) {
    throw new ErrorDeImpresion('Permite el acceso a Bluetooth para buscar e imprimir en la impresora.');
  }
}

function textoDe(error: unknown): string {
  const nativo = (error as { nativeError?: { message?: string } } | null)?.nativeError?.message;
  return `${error instanceof Error ? error.message : ''} ${nativo ?? ''}`.toLowerCase();
}

function errorDeBluetooth(error: unknown, otro: string): ErrorDeImpresion {
  const texto = textoDe(error);
  if (texto.includes('disabled')) return new ErrorDeImpresion('Enciende el Bluetooth del celular.');
  if (texto.includes('not available')) return new ErrorDeImpresion('Este celular no tiene Bluetooth disponible.');
  return new ErrorDeImpresion(otro);
}

export type ImpresoraEncontrada = { id: string; nombre: string };

/** Impresoras ya vinculadas en los ajustes de Bluetooth de Android. */
export async function listarImpresorasVinculadas(): Promise<ImpresoraEncontrada[]> {
  const impresora = obtenerModulo();
  await pedirPermisos();
  try {
    await impresora.init();
    const dispositivos = await impresora.getDeviceList();
    return dispositivos.map((dispositivo) => ({ id: dispositivo.getAddress(), nombre: dispositivo.getName() }));
  } catch (error) {
    throw errorDeBluetooth(error, 'No se pudo leer la lista de dispositivos Bluetooth vinculados.');
  }
}

/** Dirección de la impresora con la que está abierta la conexión. */
let conectadaA: string | null = null;

async function conectar(impresora: Modulo, guardada: ImpresoraGuardada, forzar = false): Promise<void> {
  const conectada = conectadaA === guardada.id && (await impresora.isConnected());
  if (conectada && !forzar) return;

  if (await impresora.isConnected()) await impresora.disconnectPrinter().catch(() => undefined);
  conectadaA = null;
  try {
    await impresora.connectPrinter(guardada.id, { type: 'BLUETOOTH' });
    conectadaA = guardada.id;
  } catch (error) {
    throw errorDeBluetooth(
      error,
      `No se pudo conectar con ${guardada.nombre}. Revisa que esté encendida, cerca del celular y vinculada.`,
    );
  }
}

/**
 * Imagen PNG en base64 de la vista previa de la etiqueta. Las impresoras de
 * tickets (ESC/POS) la imprimen tal cual, así sale igual que en pantalla.
 */
export type CapturarEtiqueta = () => Promise<string>;

// La librería reduce la imagen a la mitad al leerla y la ajusta a 384 puntos
// (el ancho del rollo de 58 mm): se captura al doble para no perder nitidez.
const ANCHO_CAPTURA = 768;

/** Captura de una vista previa de etiqueta (`VistaEtiqueta` con `ref`). */
export function capturaDe(vista: RefObject<ViewInstance | null>): CapturarEtiqueta {
  return async () => {
    // Se carga aquí: una app instalada sin este módulo nativo no se cierra al abrir.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { captureRef } = require('react-native-view-shot') as {
      captureRef: (vista: unknown, opciones: object) => Promise<string>;
    };
    const alto = Math.round(ANCHO_CAPTURA * PROPORCION_ETIQUETA);
    return captureRef(vista, { format: 'png', result: 'base64', width: ANCHO_CAPTURA, height: alto });
  };
}

const PUNTOS_POR_MM = 8; // 203 dpi

/** Avanza el papel `mm` milímetros (ESC J n, en puntos; n llega hasta 255 por comando). */
function avanzarPapel(mm: number): number[] {
  let puntos = Math.round(Math.max(0, mm) * PUNTOS_POR_MM);
  const comandos: number[] = [];
  while (puntos > 0) {
    const tramo = Math.min(puntos, 255);
    comandos.push(0x1b, 0x4a, tramo);
    puntos -= tramo;
  }
  return comandos;
}

/** Envía una o varias etiquetas a la impresora guardada. */
export async function imprimirEtiquetas(
  guardada: ImpresoraGuardada,
  etiquetas: DatosEtiqueta[],
  capturar?: CapturarEtiqueta,
): Promise<void> {
  const impresora = obtenerModulo();
  await pedirPermisos();
  try {
    await impresora.init();
  } catch (error) {
    throw errorDeBluetooth(error, 'No se pudo iniciar el Bluetooth.');
  }

  // La imagen se captura una vez: todas las copias son la misma etiqueta.
  let imagen: string | null = null;
  if (guardada.lenguaje === 'escpos' && capturar) {
    try {
      imagen = await capturar();
    } catch {
      throw new ErrorDeImpresion('No se pudo preparar la imagen de la etiqueta. Intenta de nuevo.');
    }
  }

  const enviar = async () => {
    for (const datos of etiquetas) {
      if (imagen) {
        // La librería la ajusta al ancho del rollo de 58 mm y la envía por partes.
        await impresora.printImage(imagen, { align: 'CENTER' });
        // Avance para que la etiqueta pase la barra de corte.
        const avance = avanzarPapel(guardada.avanceCorte ?? AVANCE_CORTE.porDefecto);
        if (avance.length) await impresora.sendRawCommand(avance);
      } else {
        await impresora.printRaw(Array.from(generarEtiqueta(guardada.lenguaje, datos)));
      }
    }
  };

  await conectar(impresora, guardada);
  try {
    await enviar();
  } catch {
    // La conexión anterior pudo cerrarse (impresora apagada y vuelta a encender): se reintenta una vez.
    await conectar(impresora, guardada, true);
    try {
      await enviar();
    } catch {
      throw new ErrorDeImpresion('Se perdió la conexión con la impresora mientras se enviaba la etiqueta.');
    }
  }
}
