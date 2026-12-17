/**
 * Levantamiento (inventario físico): un bien cuenta como verificado en el
 * levantamiento si se verificó desde el primer día del mes en curso.
 * Los bienes descargados no entran.
 */

/** Primer instante del mes en curso, en ISO (hora local del celular). */
export function inicioDelMes(fecha = new Date()): string {
  return new Date(fecha.getFullYear(), fecha.getMonth(), 1).toISOString();
}

export function verificadoEsteMes(verificadoAt: string | null | undefined): boolean {
  return !!verificadoAt && new Date(verificadoAt).getTime() >= new Date(inicioDelMes()).getTime();
}

/**
 * Último bien verificado desde el escáner del levantamiento. La pantalla del
 * departamento lo lee al volver a estar a la vista para mostrar la confirmación.
 */
let ultimoVerificado: { id: number; descripcion: string } | null = null;

export function anotarVerificado(bien: { id: number; descripcion: string }) {
  ultimoVerificado = bien;
}

/** Devuelve el último bien verificado (si hay) y lo olvida. */
export function tomarVerificado() {
  const bien = ultimoVerificado;
  ultimoVerificado = null;
  return bien;
}
