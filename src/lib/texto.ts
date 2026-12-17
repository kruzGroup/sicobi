/** Utilidades de texto, números y fechas para mostrar en pantalla. */

export function sinAcentos(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function plural(cantidad: number, singular: string, varios: string): string {
  return `${cantidad} ${cantidad === 1 ? singular : varios}`;
}

const dinero = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export function formatearDinero(valor: number | string | null | undefined): string {
  return dinero.format(Number(valor ?? 0));
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** "12 mar 2024" a partir de una fecha ISO (date o timestamptz). */
export function formatearFecha(iso: string): string {
  const fecha = iso.length <= 10 ? new Date(`${iso}T12:00:00`) : new Date(iso);
  return `${fecha.getDate()} ${MESES[fecha.getMonth()]} ${fecha.getFullYear()}`;
}

function inicioDelDia(fecha: Date): number {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()).getTime();
}

/** "hoy", "ayer", "hace 3 días", "hace 2 meses"… */
export function haceCuanto(iso: string): string {
  const dias = Math.round((inicioDelDia(new Date()) - inicioDelDia(new Date(iso))) / 86_400_000);

  if (dias <= 0) return 'hoy';
  if (dias === 1) return 'ayer';
  if (dias < 7) return `hace ${dias} días`;
  if (dias < 30) return `hace ${plural(Math.floor(dias / 7), 'semana', 'semanas')}`;
  if (dias < 365) return `hace ${plural(Math.floor(dias / 30), 'mes', 'meses')}`;
  return `hace ${plural(Math.floor(dias / 365), 'año', 'años')}`;
}

export function esHoy(iso: string): boolean {
  return inicioDelDia(new Date(iso)) === inicioDelDia(new Date());
}

/** "Francisco Antonio" + "Cruz Sosa" → "Francisco Cruz". */
export function nombreCorto(nombres: string, apellidos: string): string {
  const primero = (texto: string) => texto.trim().split(/\s+/)[0] ?? '';
  return [primero(nombres), primero(apellidos)].filter(Boolean).join(' ');
}

const DIAS_SEMANA = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MESES_LARGOS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/** "Miércoles, 17 de diciembre". */
export function fechaDeHoy(fecha = new Date()): string {
  return `${DIAS_SEMANA[fecha.getDay()]}, ${fecha.getDate()} de ${MESES_LARGOS[fecha.getMonth()]}`;
}

/** "diciembre". */
export function nombreDelMes(fecha = new Date()): string {
  return MESES_LARGOS[fecha.getMonth()];
}

/** "hace un momento", "hace 12 min", "hace 3 h"; desde ayer, como `haceCuanto`. */
export function haceRato(iso: string): string {
  const minutos = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (esHoy(iso)) {
    if (minutos < 1) return 'hace un momento';
    if (minutos < 60) return `hace ${minutos} min`;
    return `hace ${Math.floor(minutos / 60)} h`;
  }
  return haceCuanto(iso);
}
