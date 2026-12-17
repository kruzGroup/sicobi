import { Easing, StyleSheet, useColorScheme } from 'react-native';

/**
 * Paletas clara y oscura, tomadas del logo de SICOBI. Las dos tienen los
 * mismos nombres: la app usa la del tema del dispositivo y cambia sola
 * cuando el usuario lo cambia (app.json: "userInterfaceStyle": "automatic").
 */
const claro = {
  /** Azul para texto, iconos y bordes de acento. */
  azul: '#1f3a93',
  /** Fondo de botones y elementos llenos con texto blanco encima. */
  primario: '#1f3a93',
  primarioPresionado: '#182e75',
  /** Texto e iconos sobre `primario`, `verde` u otro color lleno. */
  sobreColor: '#ffffff',
  verde: '#14935f',
  naranja: '#e08a1e',
  naranjaFuerte: '#c27a17',
  texto: '#0f172a',
  textoMedio: '#475569',
  textoSuave: '#64748b',
  borde: '#e2e8f0',
  bordeSuave: '#e8edf3',
  bordeFuerte: '#cbd5e1',
  /** Tarjetas, hojas y campos. */
  fondo: '#ffffff',
  /** Fondo de las pantallas. */
  superficie: '#f8fafc',
  /** Panel de marca (inicio de sesión), con el logo blanco encima. */
  marca: '#1f3a93',
  error: '#b91c1c',
  errorFondo: '#fef2f2',
  azulFondo: '#eef2fb',
  verdeTexto: '#0d6b44',
  verdeOscuro: '#0f7a4e',
  verdeFondo: '#e8f6ef',
  verdeBorde: '#bfe5d2',
  naranjaTexto: '#8a500c',
  naranjaTextoFuerte: '#6b3e09',
  naranjaFondo: '#fdf3e6',
  naranjaBorde: '#f3d9b5',
  moradoTexto: '#5b2ea6',
  moradoFondo: '#f1ecfb',
  turquesaTexto: '#0e6670',
  turquesaFondo: '#e6f4f5',
  grisFondo: '#f1f5f9',
  /** Velo detrás de hojas y diálogos. */
  velo: 'rgba(15, 23, 42, 0.35)',
  sombra: '#0f172a',
};

export type Colores = { [Clave in keyof typeof claro]: string };

const oscuro: Colores = {
  azul: '#8ea8f5',
  primario: '#3d5fd6',
  primarioPresionado: '#3350b8',
  sobreColor: '#ffffff',
  verde: '#14935f',
  naranja: '#e08a1e',
  naranjaFuerte: '#c27a17',
  texto: '#f1f5f9',
  textoMedio: '#cbd5e1',
  textoSuave: '#94a3b8',
  borde: '#334155',
  bordeSuave: '#2a3649',
  bordeFuerte: '#475569',
  fondo: '#1e293b',
  superficie: '#0f172a',
  marca: '#1b2a5e',
  error: '#f87171',
  errorFondo: '#3b1518',
  azulFondo: '#1f2d55',
  verdeTexto: '#6fd3a5',
  verdeOscuro: '#6fd3a5',
  verdeFondo: '#12352a',
  verdeBorde: '#1f5a43',
  naranjaTexto: '#f0b45f',
  naranjaTextoFuerte: '#f5c77e',
  naranjaFondo: '#3a2a12',
  naranjaBorde: '#6b4a1c',
  moradoTexto: '#c4a5f5',
  moradoFondo: '#2e2247',
  turquesaTexto: '#6cd0d8',
  turquesaFondo: '#123a3e',
  grisFondo: '#273449',
  velo: 'rgba(0, 0, 0, 0.6)',
  sombra: '#000000',
};

export const paletas = { claro, oscuro } as const;

/** `true` si el dispositivo está en tema oscuro; se actualiza al cambiarlo. */
export function useTemaOscuro(): boolean {
  return useColorScheme() === 'dark';
}

/** Paleta del tema actual del dispositivo. */
export function useColores(): Colores {
  return useTemaOscuro() ? oscuro : claro;
}

type EstilosBase = Parameters<typeof StyleSheet.create>[0];

/**
 * Como `StyleSheet.create`, pero con los colores del tema: crea los estilos
 * de las dos paletas una sola vez y devuelve un hook que da los del tema actual.
 *
 *   const useEstilos = crearEstilos((colores) => ({ caja: { backgroundColor: colores.fondo } }));
 *   const styles = useEstilos();
 */
export function crearEstilos<S extends EstilosBase>(fabrica: (colores: Colores) => S & EstilosBase): () => Readonly<S> {
  const estilosClaros = StyleSheet.create(fabrica(claro));
  const estilosOscuros = StyleSheet.create(fabrica(oscuro));
  return function useEstilos() {
    return useTemaOscuro() ? estilosOscuros : estilosClaros;
  };
}

/** Curvas y duraciones de animación (ease-out fuerte, todo bajo 300 ms). */
export const movimiento = {
  easeOut: Easing.bezier(0.23, 1, 0.32, 1),
  presion: 120,
  cambioDeEstado: 160,
  entrada: 280,
  escalonado: 60,
  /** Curva tipo iOS para hojas que suben desde abajo. */
  easeHoja: Easing.bezier(0.32, 0.72, 0, 1),
  hoja: 320,
} as const;
