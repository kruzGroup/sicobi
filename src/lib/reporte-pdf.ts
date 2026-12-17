import { requireOptionalNativeModule } from 'expo';

import { estadoDe, type BienResumen } from '@/lib/bienes';
import { LOGO_ALCALDIA, LOGO_SICOBI } from '@/lib/logos-reporte';

type OpcionesReporte = {
  bienes: BienResumen[];
  /** Filtros aplicados, para dejarlos anotados en el encabezado (p. ej. "Estado: Bueno"). */
  filtros: string[];
  /** @usuario de quien exporta. */
  usuario?: string | null;
};

/** Colores de cada estado en el PDF (siempre fondo blanco, se imprime en claro). */
const COLOR_ESTADO: Record<string, { fondo: string; texto: string }> = {
  verde: { fondo: '#e8f6ef', texto: '#0d6b44' },
  naranja: { fondo: '#fdf3e6', texto: '#8a500c' },
  rojo: { fondo: '#fdecec', texto: '#a11d1d' },
  azul: { fondo: '#eef2fb', texto: '#1f3a93' },
  gris: { fondo: '#f1f5f9', texto: '#475569' },
};

function escapar(texto: string | null | undefined): string {
  return (texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const MESES_CORTOS = ['Ene.', 'Feb.', 'Mar.', 'Abr.', 'May.', 'Jun.', 'Jul.', 'Ago.', 'Sep.', 'Oct.', 'Nov.', 'Dic.'];

const dosDigitos = (numero: number) => String(numero).padStart(2, '0');

/** "17 Dic. 2026 | 13:44:05" */
function fechaYHora(fecha: Date): string {
  const dia = `${fecha.getDate()} ${MESES_CORTOS[fecha.getMonth()]} ${fecha.getFullYear()}`;
  const hora = `${dosDigitos(fecha.getHours())}:${dosDigitos(fecha.getMinutes())}:${dosDigitos(fecha.getSeconds())}`;
  return `${dia} | ${hora}`;
}

/*
 * Paginación propia: el contador de páginas de CSS (counter(pages)) no funciona
 * al imprimir en iOS, así que las filas se reparten en hojas fijas y cada hoja
 * lleva su pie "Página X de N". Medidas en px CSS (carta = 816 × 1056).
 */
const ALTO_HOJA = 1056;
const RELLENO_ARRIBA = 48;
const RELLENO_ABAJO = 36;
const ALTO_PIE = 28;
/** Membrete (escudo y nombre de la institución), en todas las hojas. */
const ALTO_MEMBRETE = 96;
/** Línea con los filtros aplicados, solo en la primera hoja y solo si hay filtros. */
const ALTO_RESUMEN = 30;
const ALTO_CABECERA_TABLA = 30;
/** Alto de una fila: relleno + borde, más 16 px por renglón. */
const ALTO_FILA_BASE = 17;
const ALTO_RENGLON = 16;
/** Margen de seguridad: el cálculo de renglones es una estimación. */
const HOLGURA = 0.95;
/** Caracteres que caben por renglón en las columnas que pueden partirse (estimación prudente). */
const LETRAS_NOMBRE = 36;
const LETRAS_DISTRITO = 14;

function altoDeFila(bien: BienResumen): number {
  const renglones = Math.max(
    1,
    Math.ceil(bien.descripcion.length / LETRAS_NOMBRE),
    Math.ceil((bien.distritos?.name ?? '').length / LETRAS_DISTRITO),
  );
  return ALTO_FILA_BASE + renglones * ALTO_RENGLON;
}

function repartirEnHojas(bienes: BienResumen[], conFiltros: boolean): BienResumen[][] {
  const libre = ALTO_HOJA - RELLENO_ARRIBA - RELLENO_ABAJO - ALTO_PIE - ALTO_MEMBRETE - ALTO_CABECERA_TABLA;
  const hojas: BienResumen[][] = [[]];
  let disponible = (libre - (conFiltros ? ALTO_RESUMEN : 0)) * HOLGURA;
  for (const bien of bienes) {
    const alto = altoDeFila(bien);
    if (alto > disponible && hojas[hojas.length - 1].length > 0) {
      hojas.push([]);
      disponible = libre * HOLGURA;
    }
    hojas[hojas.length - 1].push(bien);
    disponible -= alto;
  }
  return hojas;
}

/** HTML del reporte: encabezado con filtros, tabla Código · Nombre · Estado · Distrito y pie con página, usuario y fecha. */
function armarHtml({ bienes, filtros, usuario }: OpcionesReporte): string {
  const generado = fechaYHora(new Date());
  const hojas = repartirEnHojas(bienes, filtros.length > 0);
  let numero = 0;

  const fila = (bien: BienResumen) => {
    numero += 1;
    const estado = estadoDe(bien.estado);
    const color = COLOR_ESTADO[estado.tono];
    return `<tr>
        <td class="num">${numero}</td>
        <td class="codigo">${escapar(bien.codigo)}</td>
        <td>${escapar(bien.descripcion)}</td>
        <td class="centro"><span class="estado" style="background:${color.fondo};color:${color.texto}">${estado.etiqueta}</span></td>
        <td class="centro">${escapar(bien.distritos?.name)}</td>
      </tr>`;
  };

  const detalle = filtros.map(escapar).join(' · ');

  const paginas = hojas
    .map(
      (hoja, indice) => `<section class="hoja">
  <header>
    <img class="logo" src="${LOGO_ALCALDIA}" alt="">
    <div class="institucion">
      <p class="alcaldia">Alcaldía Municipal de Usulután Este</p>
      <p class="unidad">Unidad de Control de Bienes</p>
      <p class="informe">Informe de inventario de bienes</p>
    </div>
    <img class="logo logo-app" src="${LOGO_SICOBI}" alt="">
  </header>
  ${indice === 0 && detalle ? `<p class="resumen">${detalle}</p>` : ''}
  <table>
    <colgroup><col style="width:44px"><col style="width:132px"><col><col style="width:112px"><col style="width:124px"></colgroup>
    <thead><tr><th>#</th><th>Código</th><th>Nombre</th><th class="centro">Estado</th><th class="centro">Distrito</th></tr></thead>
    <tbody>${hoja.map(fila).join('') || '<tr><td colspan="5" class="vacio">No hay bienes con estos filtros.</td></tr>'}</tbody>
  </table>
  <footer>
    <span>SICOBI · Control de bienes</span>
    <span>${usuario ? `Generado por @${escapar(usuario)} · ` : ''}${generado}</span>
    <span>Página ${indice + 1} de ${hojas.length}</span>
  </footer>
</section>`,
    )
    .join('\n');

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<style>
  @page { size: letter; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; }
  body { font-family: -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif; color: #0f172a; font-size: 13px; }
  .hoja { position: relative; height: ${ALTO_HOJA - 2}px; padding: ${RELLENO_ARRIBA}px 44px 0; overflow: hidden; page-break-after: always; break-after: page; }
  .hoja:last-child { page-break-after: auto; break-after: auto; }
  header { height: ${ALTO_MEMBRETE - 14}px; display: grid; grid-template-columns: 110px 1fr 110px; align-items: center; padding-bottom: 8px; border-bottom: 2px solid #1f3a93; margin-bottom: 12px; }
  .logo { height: 70px; width: auto; }
  .logo-app { justify-self: end; }
  .institucion { text-align: center; }
  .institucion p { margin: 0; }
  .alcaldia { font-size: 17px; font-weight: 700; letter-spacing: .02em; text-transform: uppercase; color: #1f3a93; }
  .unidad { margin-top: 3px !important; font-size: 13.5px; font-weight: 600; color: #0f172a; }
  .informe { margin-top: 3px !important; font-size: 12.5px; color: #475569; }
  .resumen { height: ${ALTO_RESUMEN - 10}px; margin: 0 0 10px; display: flex; align-items: center; font-size: 12px; color: #475569; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  th { height: ${ALTO_CABECERA_TABLA}px; text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: .04em; color: #475569; background: #f1f5f9; padding: 0 8px; border-bottom: 1px solid #cbd5e1; }
  td { padding: 7px 8px; line-height: ${ALTO_RENGLON}px; border-bottom: 1px solid #e2e8f0; vertical-align: top; overflow-wrap: anywhere; }
  th.centro, td.centro { text-align: center; }
  .num { color: #64748b; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .codigo { font-family: Menlo, "Roboto Mono", monospace; font-size: 12px; white-space: nowrap; }
  .estado { display: inline-block; padding: 0 8px; line-height: 16px; border-radius: 6px; font-size: 11.5px; font-weight: 600; white-space: nowrap; }
  .vacio { padding: 24px 8px; text-align: center; color: #64748b; }
  footer { position: absolute; left: 44px; right: 44px; bottom: ${RELLENO_ABAJO}px; height: ${ALTO_PIE - 8}px; display: flex; justify-content: space-between; align-items: center; gap: 12px; padding-top: 6px; border-top: 1px solid #e2e8f0; font-size: 10.5px; color: #64748b; white-space: nowrap; }
</style>
</head>
<body>
${paginas}
</body>
</html>`;
}

/**
 * expo-print y expo-sharing tienen código nativo que no todas las versiones de
 * Expo Go traen. Se revisa antes de cargarlos para no romper la pantalla.
 */
export function puedeExportarPdf(): boolean {
  return !!requireOptionalNativeModule('ExpoPrint') && !!requireOptionalNativeModule('ExpoSharing');
}

/**
 * Genera el PDF de la lista de bienes y abre la hoja de compartir del sistema
 * (guardar en Archivos, enviar por WhatsApp o correo, imprimir…).
 * Llamar solo si `puedeExportarPdf()`.
 */
export async function exportarBienesPdf(opciones: OpcionesReporte): Promise<void> {
  // Se cargan aquí, no al abrir la pantalla: así su ausencia no rompe la app.
  const Print = await import('expo-print');
  const Sharing = await import('expo-sharing');

  // Carta vertical en puntos (8.5 × 11 in).
  const { uri } = await Print.printToFileAsync({
    html: armarHtml(opciones),
    width: 612,
    height: 792,
    margins: { top: 0, right: 0, bottom: 0, left: 0 },
  });

  if (!(await Sharing.isAvailableAsync())) {
    // Sin hoja de compartir (p. ej. en web), se abre el diálogo de impresión.
    await Print.printAsync({ uri });
    return;
  }
  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    UTI: 'com.adobe.pdf',
    dialogTitle: 'Exportar inventario',
  });
}
