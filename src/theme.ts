import { Easing } from 'react-native';

/** Paleta tomada del logo de SICOBI. */
export const colores = {
  azul: '#1f3a93',
  azulPresionado: '#182e75',
  verde: '#14935f',
  naranja: '#e08a1e',
  texto: '#0f172a',
  textoSuave: '#64748b',
  borde: '#e2e8f0',
  fondo: '#ffffff',
  superficie: '#f8fafc',
  error: '#b91c1c',
  errorFondo: '#fef2f2',
} as const;

/** Curvas y duraciones de animación (ease-out fuerte, todo bajo 300 ms). */
export const movimiento = {
  easeOut: Easing.bezier(0.23, 1, 0.32, 1),
  presion: 120,
  cambioDeEstado: 160,
  entrada: 280,
  escalonado: 60,
} as const;
