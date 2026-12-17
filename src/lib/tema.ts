import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { Appearance } from 'react-native';

/**
 * Preferencia de tema (Menú → Apariencia). Encendido, la app sigue el tema
 * del dispositivo, claro u oscuro; apagado, la app siempre se ve en claro.
 * Se aplica con `Appearance.setColorScheme`, así `useColorScheme` y los
 * componentes nativos (diálogos, calendario) cambian juntos.
 */

const CLAVE = 'sicobi.temaOscuro';

let automatico = true;
const oyentes = new Set<() => void>();

function aplicar(valor: boolean) {
  automatico = valor;
  Appearance.setColorScheme(valor ? 'auto' : 'light');
  oyentes.forEach((oyente) => oyente());
}

/** Lee la preferencia guardada; se llama una vez al abrir la app. */
export async function cargarPreferenciaDeTema(): Promise<void> {
  const guardada = await AsyncStorage.getItem(CLAVE);
  if (guardada === 'no') aplicar(false);
}

export async function guardarTemaOscuro(valor: boolean): Promise<void> {
  aplicar(valor);
  await AsyncStorage.setItem(CLAVE, valor ? 'si' : 'no');
}

function suscribir(oyente: () => void) {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

/** `true` si el tema oscuro está habilitado (sigue al dispositivo). */
export function useTemaOscuroHabilitado(): boolean {
  return useSyncExternalStore(suscribir, () => automatico);
}
