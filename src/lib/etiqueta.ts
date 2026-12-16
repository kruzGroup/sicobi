/**
 * Etiqueta de inventario de 50 × 25 mm para impresoras térmicas (203 dpi = 8 puntos por mm).
 *
 *  ┌─────────────────────────────────────────┐
 *  │ ┌──────┐  NOMBRE DE LA INSTITUCIÓN       │
 *  │ │  QR  │  112501231230-04                │
 *  │ └──────┘  Monitor Dell 24 pulgadas       │
 *  │           Usuario: Francisco Cruz        │
 *  └─────────────────────────────────────────┘
 *
 * El QR lleva solo el código del bien, y lo dibuja la propia impresora
 * (no se envía una imagen), así sale nítido y la impresión es rápida.
 */

export type Lenguaje = 'tspl' | 'escpos' | 'zpl';

export const LENGUAJES: { valor: Lenguaje; etiqueta: string; descripcion: string }[] = [
  {
    valor: 'tspl',
    etiqueta: 'Impresora de etiquetas (TSPL)',
    descripcion: 'La mayoría de impresoras de etiquetas Bluetooth: Xprinter, HPRT, Munbyn, iDPRT…',
  },
  {
    valor: 'zpl',
    etiqueta: 'Zebra (ZPL)',
    descripcion: 'Impresoras Zebra y compatibles con ZPL.',
  },
  {
    valor: 'escpos',
    etiqueta: 'Impresora de tickets (ESC/POS)',
    descripcion: 'Rollos continuos de 58 mm. La etiqueta sale en vertical, centrada.',
  },
];

export type DatosEtiqueta = {
  codigo: string;
  descripcion: string;
  institucion?: string | null;
  /** Responsable del bien (nombre corto); si no hay, la línea no se imprime. */
  usuario?: string | null;
};

const PUNTOS_POR_MM = 8;
const ANCHO = 50 * PUNTOS_POR_MM; // 400
const ALTO = 25 * PUNTOS_POR_MM; // 200

/** Las impresoras térmicas no tienen tildes fiables: se envía ASCII. */
function ascii(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\x20-\x7e]/g, '')
    .trim();
}

/** Parte el texto en líneas de hasta `ancho` caracteres, cortando por palabras. */
function lineas(texto: string, ancho: number, maximo: number): string[] {
  const resultado: string[] = [];
  let actual = '';

  for (const palabra of texto.split(/\s+/).filter(Boolean)) {
    const candidata = actual ? `${actual} ${palabra}` : palabra;
    if (candidata.length <= ancho) {
      actual = candidata;
    } else {
      if (actual) resultado.push(actual);
      actual = palabra.slice(0, ancho);
    }
  }
  if (actual) resultado.push(actual);

  if (resultado.length > maximo) {
    const cortadas = resultado.slice(0, maximo);
    cortadas[maximo - 1] = `${cortadas[maximo - 1].slice(0, ancho - 1)}.`;
    return cortadas;
  }
  return resultado;
}

function texto(contenido: string): Uint8Array {
  const bytes = new Uint8Array(contenido.length);
  for (let i = 0; i < contenido.length; i++) bytes[i] = contenido.charCodeAt(i) & 0x7f;
  return bytes;
}

function unir(partes: (Uint8Array | number[])[]): Uint8Array {
  const total = partes.reduce((suma, parte) => suma + parte.length, 0);
  const resultado = new Uint8Array(total);
  let posicion = 0;
  for (const parte of partes) {
    resultado.set(parte, posicion);
    posicion += parte.length;
  }
  return resultado;
}

// Zona de texto, a la derecha del QR
export const MEDIDAS = { ancho: 400, alto: 200, xQr: 20, yQr: 28, celdaQr: 7, xTexto: 184 } as const;
const X_TEXTO = 184;
const ANCHO_TEXTO = ANCHO - X_TEXTO - 12; // 204 puntos

/** Texto ya preparado para la etiqueta (ASCII y cortado en líneas); lo usan la impresión y la vista previa. */
export function posiciones(institucion: string[], descripcion: string[]) {
  const yCodigo = institucion.length ? 64 : 40;
  const yDescripcion = yCodigo + 36;
  return { yCodigo, yDescripcion, yUsuario: yDescripcion + descripcion.length * 16 + 6 };
}

export function contenidoEtiqueta(datos: DatosEtiqueta) {
  const codigo = ascii(datos.codigo).toUpperCase();
  return {
    codigo,
    institucion: lineas(ascii(datos.institucion ?? '').toUpperCase(), Math.floor(ANCHO_TEXTO / 8), 2),
    descripcion: lineas(ascii(datos.descripcion), Math.floor(ANCHO_TEXTO / 8), 2),
    usuario: datos.usuario?.trim() ? lineas(`Usuario: ${ascii(datos.usuario)}`, Math.floor(ANCHO_TEXTO / 8), 1)[0] : null,
  };
}

/** TSPL: Xprinter, HPRT, Munbyn, TSC y la mayoría de impresoras de etiquetas. */
function tspl(datos: DatosEtiqueta, copias: number): Uint8Array {
  const { codigo, institucion, descripcion, usuario } = contenidoEtiqueta(datos);
  const { yCodigo, yDescripcion, yUsuario } = posiciones(institucion, descripcion);
  const comillas = (valor: string) => valor.replace(/"/g, "'");
  // Fuente "2" (12 × 20) para el código si cabe; si no, la "1" (8 × 12) al doble de alto.
  const fuenteCodigo = codigo.length * 12 <= ANCHO_TEXTO ? '"2",0,1,1' : '"1",0,1,2';

  const comandos = [
    'SIZE 50 mm,25 mm',
    'GAP 2 mm,0 mm',
    'DIRECTION 1',
    'DENSITY 10',
    'CLS',
    `QRCODE 20,28,M,7,A,0,"${comillas(codigo)}"`,
    ...institucion.map((linea, i) => `TEXT ${X_TEXTO},${22 + i * 14},"1",0,1,1,"${comillas(linea)}"`),
    `TEXT ${X_TEXTO},${yCodigo},${fuenteCodigo},"${comillas(codigo)}"`,
    ...descripcion.map((linea, i) => `TEXT ${X_TEXTO},${yDescripcion + i * 16},"1",0,1,1,"${comillas(linea)}"`),
    usuario ? `TEXT ${X_TEXTO},${yUsuario},"1",0,1,1,"${comillas(usuario)}"` : '',
    `PRINT ${copias},1`,
    '',
  ];
  return texto(comandos.filter((comando, i) => comando || i === comandos.length - 1).join('\r\n'));
}

/** ZPL: Zebra. */
function zpl(datos: DatosEtiqueta, copias: number): Uint8Array {
  const { codigo, institucion, descripcion, usuario } = contenidoEtiqueta(datos);
  const campo = (valor: string) => valor.replace(/[\^~]/g, ' ');
  const { yCodigo, yDescripcion, yUsuario } = posiciones(institucion, descripcion);

  const comandos = [
    '^XA',
    `^PW${ANCHO}`,
    `^LL${ALTO}`,
    '^LH0,0',
    `^FO16,20^BQN,2,7^FDMA,${campo(codigo)}^FS`,
    institucion.length
      ? `^FO${X_TEXTO},22^A0N,16,14^FB${ANCHO_TEXTO},2,2,L^FD${campo(institucion.join(' '))}^FS`
      : '',
    `^FO${X_TEXTO},${yCodigo}^A0N,26,${codigo.length > 15 ? 13 : 15}^FB${ANCHO_TEXTO},1,0,L^FD${campo(codigo)}^FS`,
    `^FO${X_TEXTO},${yDescripcion}^A0N,18,16^FB${ANCHO_TEXTO},2,2,L^FD${campo(descripcion.join(' '))}^FS`,
    usuario ? `^FO${X_TEXTO},${yUsuario}^A0N,16,14^FB${ANCHO_TEXTO},1,0,L^FD${campo(usuario)}^FS` : '',
    `^PQ${copias}`,
    '^XZ',
  ];
  return texto(comandos.filter(Boolean).join('\n'));
}

/** ESC/POS: impresoras de tickets de 58 mm (rollo continuo). */
function escpos(datos: DatosEtiqueta, copias: number): Uint8Array {
  const { codigo, institucion, descripcion, usuario } = contenidoEtiqueta(datos);
  const ESC = 0x1b;
  const GS = 0x1d;
  const qr = texto(codigo);
  const largo = qr.length + 3;

  const una = unir([
    [ESC, 0x40], // reiniciar
    [ESC, 0x61, 0x01], // centrar
    institucion.length ? unir([texto(institucion.join(' ')), [0x0a]]) : [],
    [GS, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00], // QR modelo 2
    [GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, 0x06], // tamaño de módulo 6
    [GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 0x31], // corrección M
    [GS, 0x28, 0x6b, largo % 256, Math.floor(largo / 256), 0x31, 0x50, 0x30],
    qr,
    [GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30], // imprimir QR
    [0x0a],
    [ESC, 0x45, 0x01, GS, 0x21, 0x01], // negrita, doble alto
    texto(codigo),
    [0x0a, ESC, 0x45, 0x00, GS, 0x21, 0x00],
    texto(descripcion.join(' ')),
    usuario ? unir([[0x0a], texto(usuario)]) : [],
    [ESC, 0x64, 0x04], // avanzar 4 líneas para cortar
  ]);
  return unir(Array.from({ length: copias }, () => una));
}

export function generarEtiqueta(lenguaje: Lenguaje, datos: DatosEtiqueta, copias = 1): Uint8Array {
  if (lenguaje === 'zpl') return zpl(datos, copias);
  if (lenguaje === 'escpos') return escpos(datos, copias);
  return tspl(datos, copias);
}

const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Base64 sin dependencias (la librería de Bluetooth envía los datos así). */
export function aBase64(bytes: Uint8Array): string {
  let salida = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = bytes[i + 1];
    const c = bytes[i + 2];
    salida += ALFABETO[a >> 2];
    salida += ALFABETO[((a & 3) << 4) | ((b ?? 0) >> 4)];
    salida += b === undefined ? '=' : ALFABETO[((b & 15) << 2) | ((c ?? 0) >> 6)];
    salida += c === undefined ? '=' : ALFABETO[c & 63];
  }
  return salida;
}
