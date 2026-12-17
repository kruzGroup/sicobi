/**
 * Etiqueta de inventario de 2⅛ × 1 pulgadas (54 × 25.4 mm) para impresoras
 * térmicas de 203 dpi: 432 × 203 puntos.
 *
 *  ┌─────────────────────────────────────────┐
 *  │ ┌──────┐  NOMBRE DEL DISTRITO            │
 *  │ │  QR  │  ─────────────────────────────  │
 *  │ │      │  112501231230-04                │  ← el código llena el ancho
 *  │ └──────┘  Monitor Dell 24 pulgadas       │
 *  │                         @francisco.cruz │
 *  └─────────────────────────────────────────┘
 *
 * El QR lleva solo el código del bien. En TSPL y ZPL lo dibuja la propia
 * impresora, así sale nítido; en ESC/POS se imprime la vista previa como imagen.
 */

import { create } from 'qrcode';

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
  /** Distrito al que pertenece el bien; si no hay, la línea no se imprime. */
  distrito?: string | null;
  /** Nombre de usuario (perfiles.usuario) de quien imprime, sin la @; si no hay, la línea no se imprime. */
  usuario?: string | null;
};

const ANCHO = 432; // 2⅛ in × 203 dpi
const ALTO = 203; // 1 in × 203 dpi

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

// Márgenes, QR a la izquierda y columna de texto a la derecha (en puntos).
const MARGEN = { arriba: 17, izquierda: 11, derecha: 15 } as const;
const LADO_QR = 169;
const X_TEXTO = MARGEN.izquierda + LADO_QR + 13; // 193
const ANCHO_TEXTO = ANCHO - X_TEXTO - MARGEN.derecha; // 224
const ALTO_TEXTO = LADO_QR;

/** Renglones de la fuente "1" de la impresora (8 × 12 puntos). */
const CARACTER = { ancho: 8, alto: 12 } as const;
const RENGLON_DISTRITO = 14;
/** La descripción va en la fuente "2" (12 × 20 puntos), más grande que el resto. */
const LETRA_DESCRIPCION = { ancho: 12, alto: 20 } as const;
const RENGLON_DESCRIPCION = 22;
/** Espacio entre el código y la descripción, que va justo debajo. */
const SEPARACION_CODIGO = 4;
/** El usuario va en la fuente "2" (12 × 20 puntos), como la descripción. */
const LETRA_USUARIO = LETRA_DESCRIPCION;
/** Espacio entre la línea del distrito y el código. */
const SEPARACION_DISTRITO = 8;
/** Espacio entre el distrito y la línea que lo subraya, y grosor de la línea. */
const LINEA = { separacion: 4, grueso: 2 } as const;

/**
 * Fuentes fijas de TSPL, de la más grande a la más chica: el código usa la
 * más grande que cabe en la columna, para ocupar todo el ancho posible.
 */
const FUENTES_CODIGO = [
  { fuente: '"4",0,1,1', ancho: 24, alto: 32 },
  { fuente: '"3",0,1,1', ancho: 16, alto: 24 },
  { fuente: '"2",0,1,1', ancho: 12, alto: 20 },
  { fuente: '"1",0,1,2', ancho: 8, alto: 24 },
] as const;
const ALTO_MAXIMO_CODIGO = 28;

export const MEDIDAS = {
  ancho: ANCHO,
  alto: ALTO,
  xQr: MARGEN.izquierda,
  yQr: MARGEN.arriba,
  ladoQr: LADO_QR,
  xTexto: X_TEXTO,
  anchoTexto: ANCHO_TEXTO,
  renglonDistrito: RENGLON_DISTRITO,
  renglonDescripcion: RENGLON_DESCRIPCION,
  letraDescripcion: LETRA_DESCRIPCION,
  letraUsuario: LETRA_USUARIO,
  caracter: CARACTER,
  linea: LINEA,
} as const;

/** Trazado SVG del QR (un cuadrado por módulo oscuro) y módulos por lado; corrección M, como la impresora. */
export function trazadoQr(texto: string) {
  const qr = create(texto || ' ', { errorCorrectionLevel: 'M' });
  const tamano = qr.modules.size;
  let trazado = '';
  for (let fila = 0; fila < tamano; fila++) {
    for (let columna = 0; columna < tamano; columna++) {
      if (qr.modules.get(fila, columna)) trazado += `M${columna} ${fila}h1v1h-1z`;
    }
  }
  return { trazado, tamano };
}

/** Lado del módulo del QR para que quepa en su cuadro (`tamano` = módulos por lado). */
export function celdaQr(tamano: number) {
  return Math.max(2, Math.floor(LADO_QR / tamano));
}

/**
 * Alto de letra del código para que llene el ancho de la columna. En una
 * fuente monoespaciada cada carácter mide ~0.6 del alto; se usa 0.62 para
 * dejar un respiro y que el código nunca se corte.
 */
export function altoCodigo(codigo: string) {
  return Math.min(ALTO_MAXIMO_CODIGO, ANCHO_TEXTO / (Math.max(codigo.length, 1) * 0.62));
}

/**
 * Posición vertical de cada bloque. El distrito queda arriba y el usuario
 * abajo; el código va justo debajo del distrito, y la descripción en el
 * renglón siguiente al código.
 */
export function posiciones(distrito: string[], codigo: string, descripcion: string[], usuario: string | null) {
  const altoDistrito = distrito.length ? distrito.length * RENGLON_DISTRITO + LINEA.separacion + LINEA.grueso : 0;
  const alturaCodigo = altoCodigo(codigo);

  const yDistrito = MARGEN.arriba;
  const yCodigo = Math.round(MARGEN.arriba + altoDistrito + (distrito.length ? SEPARACION_DISTRITO : 0));
  const yDescripcion = Math.round(yCodigo + alturaCodigo + SEPARACION_CODIGO);
  const yUsuario = MARGEN.arriba + ALTO_TEXTO - LETRA_USUARIO.alto;
  const yLinea = yDistrito + distrito.length * RENGLON_DISTRITO + LINEA.separacion - 2;
  return { yDistrito, yLinea, yCodigo, yDescripcion, yUsuario };
}

/** "@usuario" en un renglón; si no cabe, se corta. */
function usuarioCorto(usuario: string) {
  const cabe = Math.floor(ANCHO_TEXTO / LETRA_USUARIO.ancho); // 18
  const completo = `@${usuario.replace(/^@/, '')}`;
  return completo.length <= cabe ? completo : `${completo.slice(0, cabe - 1)}.`;
}

/** Texto ya preparado para la etiqueta (ASCII y cortado en líneas); lo usan la impresión y la vista previa. */
export function contenidoEtiqueta(datos: DatosEtiqueta) {
  const porRenglon = Math.floor(ANCHO_TEXTO / CARACTER.ancho); // 28
  const nombreDistrito = datos.distrito?.trim() ?? '';
  // El catálogo guarda solo el nombre ("Usulután"): en la etiqueta va "Distrito de Usulután".
  const distrito = !nombreDistrito || /^distrito\b/i.test(nombreDistrito) ? nombreDistrito : `Distrito de ${nombreDistrito}`;
  return {
    codigo: ascii(datos.codigo).toUpperCase(),
    distrito: lineas(ascii(distrito).toUpperCase(), porRenglon, 2),
    descripcion: lineas(ascii(datos.descripcion), Math.floor(ANCHO_TEXTO / LETRA_DESCRIPCION.ancho), 3), // 18 por renglón
    usuario: datos.usuario?.trim() ? usuarioCorto(ascii(datos.usuario)) : null,
  };
}

/** TSPL: Xprinter, HPRT, Munbyn, TSC y la mayoría de impresoras de etiquetas. */
function tspl(datos: DatosEtiqueta, copias: number): Uint8Array {
  const { codigo, distrito, descripcion, usuario } = contenidoEtiqueta(datos);
  const { yDistrito, yLinea, yCodigo, yDescripcion, yUsuario } = posiciones(distrito, codigo, descripcion, usuario);
  const comillas = (valor: string) => valor.replace(/"/g, "'");
  const fuenteCodigo =
    FUENTES_CODIGO.find((opcion) => codigo.length * opcion.ancho <= ANCHO_TEXTO) ?? FUENTES_CODIGO[FUENTES_CODIGO.length - 1];
  // Centra el código en el alto que ocupa en la vista previa.
  const yTextoCodigo = Math.round(yCodigo + (altoCodigo(codigo) - fuenteCodigo.alto) / 2);
  const modulos = trazadoQr(codigo).tamano;
  const celda = celdaQr(modulos);
  const margenQr = Math.floor((LADO_QR - modulos * celda) / 2);

  const comandos = [
    'SIZE 54 mm,25.4 mm',
    'GAP 2 mm,0 mm',
    'DIRECTION 1',
    'DENSITY 10',
    // Al terminar, la impresora deja el espacio entre viñetas en la barra de corte.
    'SET TEAR ON',
    'CLS',
    `QRCODE ${MARGEN.izquierda + margenQr},${MARGEN.arriba + margenQr},M,${celda},A,0,"${comillas(codigo)}"`,
    ...distrito.map((linea, i) => `TEXT ${X_TEXTO},${yDistrito + i * RENGLON_DISTRITO},"1",0,1,1,"${comillas(linea)}"`),
    distrito.length ? `BAR ${X_TEXTO},${yLinea},${ANCHO_TEXTO},${LINEA.grueso}` : '',
    `TEXT ${X_TEXTO},${yTextoCodigo},${fuenteCodigo.fuente},"${comillas(codigo)}"`,
    ...descripcion.map((linea, i) => `TEXT ${X_TEXTO},${yDescripcion + i * RENGLON_DESCRIPCION},"2",0,1,1,"${comillas(linea)}"`),
    usuario ? `TEXT ${X_TEXTO + ANCHO_TEXTO - usuario.length * LETRA_USUARIO.ancho},${yUsuario},"2",0,1,1,"${comillas(usuario)}"` : '',
    `PRINT ${copias},1`,
    '',
  ];
  return texto(comandos.filter((comando, i) => comando || i === comandos.length - 1).join('\r\n'));
}

/** ZPL: Zebra. */
function zpl(datos: DatosEtiqueta, copias: number): Uint8Array {
  const { codigo, distrito, descripcion, usuario } = contenidoEtiqueta(datos);
  const campo = (valor: string) => valor.replace(/[\^~]/g, ' ');
  const { yDistrito, yLinea, yCodigo, yDescripcion, yUsuario } = posiciones(distrito, codigo, descripcion, usuario);
  const modulos = trazadoQr(codigo).tamano;
  const celda = celdaQr(modulos);
  const margenQr = Math.floor((LADO_QR - modulos * celda) / 2);
  // La fuente 0 de Zebra es escalable: se estira a lo ancho para que el código llene la columna.
  const alto = Math.round(altoCodigo(codigo));
  // Sin pasar de 1.2 veces el alto, para que un código corto no se deforme.
  const anchoLetra = Math.min(Math.round(alto * 1.2), Math.round(ANCHO_TEXTO / Math.max(codigo.length, 1) / 0.62));

  const comandos = [
    '^XA',
    `^PW${ANCHO}`,
    `^LL${ALTO}`,
    '^LH0,0',
    // ^BQ añade 10 puntos de margen arriba del QR.
    `^FO${MARGEN.izquierda + margenQr},${MARGEN.arriba + margenQr - 10}^BQN,2,${celda}^FDMA,${campo(codigo)}^FS`,
    distrito.length
      ? `^FO${X_TEXTO},${yDistrito}^A0N,14,12^FB${ANCHO_TEXTO},2,0,L^FD${campo(distrito.join(' '))}^FS`
      : '',
    distrito.length ? `^FO${X_TEXTO},${yLinea}^GB${ANCHO_TEXTO},${LINEA.grueso},${LINEA.grueso}^FS` : '',
    `^FO${X_TEXTO},${yCodigo}^A0N,${alto},${anchoLetra}^FB${ANCHO_TEXTO},1,0,L^FD${campo(codigo)}^FS`,
    `^FO${X_TEXTO},${yDescripcion}^A0N,20,18^FB${ANCHO_TEXTO},3,2,L^FD${campo(descripcion.join(' '))}^FS`,
    usuario ? `^FO${X_TEXTO},${yUsuario}^A0N,20,18^FB${ANCHO_TEXTO},1,0,R^FD${campo(usuario)}^FS` : '',
    `^PQ${copias}`,
    '^XZ',
  ];
  return texto(comandos.filter(Boolean).join('\n'));
}

/** ESC/POS: impresoras de tickets de 58 mm (rollo continuo). */
function escpos(datos: DatosEtiqueta, copias: number): Uint8Array {
  const { codigo, distrito, descripcion, usuario } = contenidoEtiqueta(datos);
  const ESC = 0x1b;
  const GS = 0x1d;
  const qr = texto(codigo);
  const largo = qr.length + 3;

  const una = unir([
    [ESC, 0x40], // reiniciar
    [ESC, 0x61, 0x01], // centrar
    distrito.length ? unir([texto(distrito.join(' ')), [0x0a]]) : [],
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
