import Ionicons from '@expo/vector-icons/Ionicons';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Modal, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnimacionExito } from '@/components/animacion-exito';
import { Presionable } from '@/components/presionable';
import { useReducirMovimiento } from '@/lib/use-reducir-movimiento';
import { crearEstilos, movimiento, useColores, useTemaOscuro, type Colores } from '@/theme';

type Tono = 'peligro' | 'aviso' | 'exito' | 'info';

export type OpcionesDialogo = {
  titulo: string;
  mensaje?: string;
  /** Texto del botón principal. Por defecto "Aceptar" al confirmar y "Listo" al avisar. */
  confirmar?: string;
  /** Texto del botón para cancelar. Por defecto "Cancelar". */
  cancelar?: string;
  /** Color del icono y del botón principal. `peligro` pinta el botón de rojo. Por defecto `info`. */
  tono?: Tono;
  /** Icono de Ionicons; por defecto, uno según el tono. */
  icono?: keyof typeof Ionicons.glyphMap;
};

type Dialogos = {
  /** Pregunta con dos botones. Resuelve `true` si se eligió el botón principal. */
  confirmar: (opciones: OpcionesDialogo) => Promise<boolean>;
  /** Aviso con un solo botón. Resuelve al cerrarlo. */
  avisar: (opciones: OpcionesDialogo) => Promise<void>;
  /**
   * Tarjeta de éxito con la animación de tarea completada, sin botones: se
   * cierra sola. Para guardar, crear o editar. Resuelve al cerrarse.
   */
  exito: (opciones: Pick<OpcionesDialogo, 'titulo' | 'mensaje'>) => Promise<void>;
};

type Actual = OpcionesDialogo & {
  id: number;
  forma: 'hoja' | 'exito';
  conCancelar: boolean;
  resolver: (aceptado: boolean) => void;
};

const ICONOS: Record<Tono, keyof typeof Ionicons.glyphMap> = {
  peligro: 'alert-circle-outline',
  aviso: 'warning-outline',
  exito: 'checkmark-circle-outline',
  info: 'information-circle-outline',
};

function coloresDeTono(tono: Tono, colores: Colores) {
  switch (tono) {
    case 'peligro':
      return { icono: colores.error, fondo: colores.errorFondo };
    case 'aviso':
      return { icono: colores.naranjaTexto, fondo: colores.naranjaFondo };
    case 'exito':
      return { icono: colores.verdeTexto, fondo: colores.verdeFondo };
    default:
      return { icono: colores.azul, fondo: colores.azulFondo };
  }
}

const ContextoDialogo = createContext<Dialogos | null>(null);

/** Da acceso a `confirmar` y `avisar`, que muestran la hoja de diálogo de la app. */
export function useDialogo(): Dialogos {
  const dialogos = useContext(ContextoDialogo);
  if (!dialogos) throw new Error('useDialogo debe usarse dentro de <DialogoProvider>.');
  return dialogos;
}

/**
 * Hoja de diálogo que reemplaza a `Alert.alert`: sube desde abajo sobre un
 * velo, con un icono según el tono, título, mensaje y los botones al alcance
 * del pulgar. Tocar el velo o el botón atrás de Android cancela.
 */
export function DialogoProvider({ children }: { children: ReactNode }) {
  const [actual, setActual] = useState<Actual | null>(null);
  const siguienteId = useRef(0);

  const abrir = useCallback((opciones: OpcionesDialogo, conCancelar: boolean, forma: Actual['forma'] = 'hoja') => {
    return new Promise<boolean>((resolver) => {
      siguienteId.current += 1;
      setActual((anterior) => {
        // Si ya había uno abierto, se da por cancelado.
        anterior?.resolver(false);
        return { ...opciones, id: siguienteId.current, forma, conCancelar, resolver };
      });
    });
  }, []);

  const dialogos = useMemo<Dialogos>(
    () => ({
      confirmar: (opciones) => abrir(opciones, true),
      avisar: async (opciones) => {
        await abrir(opciones, false);
      },
      exito: async (opciones) => {
        await abrir({ ...opciones, tono: 'exito' }, false, 'exito');
      },
    }),
    [abrir],
  );

  // Al terminar de cerrarse, se quita solo si no se abrió otro mientras tanto.
  const alCerrarse = useCallback((id: number) => {
    setActual((vigente) => (vigente?.id === id ? null : vigente));
  }, []);

  return (
    <ContextoDialogo.Provider value={dialogos}>
      {children}
      {actual?.forma === 'hoja' && <HojaDialogo key={actual.id} dialogo={actual} onCerrado={alCerrarse} />}
      {actual?.forma === 'exito' && <TarjetaExito key={actual.id} dialogo={actual} onCerrado={alCerrarse} />}
    </ContextoDialogo.Provider>
  );
}

function HojaDialogo({ dialogo, onCerrado }: { dialogo: Actual; onCerrado: (id: number) => void }) {
  const styles = useEstilos();
  const colores = useColores();
  const oscuro = useTemaOscuro();
  const reducirMovimiento = useReducirMovimiento();
  const { bottom } = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [progreso] = useState(() => new Animated.Value(0));
  const [respondido, setRespondido] = useState(false);

  const tono = dialogo.tono ?? 'info';
  const deTono = coloresDeTono(tono, colores);
  const peligro = tono === 'peligro';

  // Entrada: el velo aparece y la hoja sube con la curva de cajón de iOS.
  useEffect(() => {
    Animated.timing(progreso, {
      toValue: 1,
      duration: movimiento.hoja,
      easing: movimiento.easeHoja,
      useNativeDriver: true,
    }).start();
  }, [progreso]);

  // Responde en el acto (la acción empieza ya) y la salida, más rápida, va en paralelo.
  const responder = (aceptado: boolean) => {
    if (respondido) return;
    setRespondido(true);
    dialogo.resolver(aceptado);
    Animated.timing(progreso, {
      toValue: 0,
      duration: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => onCerrado(dialogo.id));
  };

  const cancelar = () => responder(false);

  const desplazamiento = reducirMovimiento
    ? 0
    : progreso.interpolate({ inputRange: [0, 1], outputRange: [height, 0] });

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={cancelar}>
      <Animated.View style={[styles.velo, { opacity: progreso }]}>
        <Pressable
          style={styles.relleno}
          onPress={dialogo.conCancelar ? cancelar : () => responder(true)}
          accessibilityLabel="Cerrar"
        />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        accessibilityRole="alert"
        style={[
          styles.hoja,
          { paddingBottom: bottom + 24 },
          reducirMovimiento ? { opacity: progreso } : { transform: [{ translateY: desplazamiento }] },
        ]}
      >
        <View style={styles.asa} />

        <View style={styles.encabezado}>
          <View style={[styles.icono, { backgroundColor: deTono.fondo }]}>
            <Ionicons name={dialogo.icono ?? ICONOS[tono]} size={24} color={deTono.icono} />
          </View>
          <View style={styles.textos}>
            <Text style={styles.titulo} accessibilityRole="header">
              {dialogo.titulo}
            </Text>
            {!!dialogo.mensaje && (
              <Text style={styles.mensaje} selectable>
                {dialogo.mensaje}
              </Text>
            )}
          </View>
        </View>

        <View style={styles.botones}>
          <Presionable
            onPress={() => responder(true)}
            accessibilityRole="button"
            style={[styles.boton, { backgroundColor: peligro ? colores.error : colores.primario }]}
          >
            <Text style={[styles.textoBoton, { color: peligro && oscuro ? colores.fondo : colores.sobreColor }]}>
              {dialogo.confirmar ?? (dialogo.conCancelar ? 'Aceptar' : 'Listo')}
            </Text>
          </Presionable>
          {dialogo.conCancelar && (
            <Presionable onPress={cancelar} accessibilityRole="button" style={[styles.boton, styles.botonCancelar]}>
              <Text style={[styles.textoBoton, styles.textoCancelar]}>{dialogo.cancelar ?? 'Cancelar'}</Text>
            </Presionable>
          )}
        </View>
      </Animated.View>
    </Modal>
  );
}

/** La animación dura 1.1 s; la tarjeta se queda un momento más con la palomita completa. */
const DURACION_EXITO = 1900;
/** Con lector de pantalla se deja más tiempo, para que alcance a leerse. */
const DURACION_EXITO_LECTOR = 4000;

/**
 * Tarjeta centrada con la animación de tarea completada, título y mensaje.
 * Entra creciendo de 0.95 a 1 y se cierra sola; tocar el velo la cierra antes.
 */
function TarjetaExito({ dialogo, onCerrado }: { dialogo: Actual; onCerrado: (id: number) => void }) {
  const styles = useEstilos();
  const reducirMovimiento = useReducirMovimiento();
  const [progreso] = useState(() => new Animated.Value(0));
  const cerrada = useRef(false);

  const cerrar = useCallback(() => {
    if (cerrada.current) return;
    cerrada.current = true;
    dialogo.resolver(true);
    Animated.timing(progreso, {
      toValue: 0,
      duration: 160,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => onCerrado(dialogo.id));
  }, [dialogo, onCerrado, progreso]);

  useEffect(() => {
    Animated.timing(progreso, {
      toValue: 1,
      duration: 200,
      easing: movimiento.easeOut,
      useNativeDriver: true,
    }).start();

    let temporizador: ReturnType<typeof setTimeout> | undefined;
    AccessibilityInfo.isScreenReaderEnabled().then((lector) => {
      if (lector) AccessibilityInfo.announceForAccessibility([dialogo.titulo, dialogo.mensaje].filter(Boolean).join('. '));
      temporizador = setTimeout(cerrar, lector ? DURACION_EXITO_LECTOR : DURACION_EXITO);
    });
    return () => clearTimeout(temporizador);
  }, [cerrar, dialogo.mensaje, dialogo.titulo, progreso]);

  const escala = progreso.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1] });

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={cerrar}>
      <Animated.View style={[styles.velo, styles.centro, { opacity: progreso }]}>
        <Pressable style={styles.cubrir} onPress={cerrar} accessibilityLabel="Cerrar" />
        <Animated.View
          accessibilityViewIsModal
          accessibilityRole="alert"
          style={[styles.tarjeta, reducirMovimiento ? null : { transform: [{ scale: escala }] }]}
        >
          <AnimacionExito />
          <Text style={[styles.titulo, styles.centrado]} accessibilityRole="header">
            {dialogo.titulo}
          </Text>
          {!!dialogo.mensaje && <Text style={[styles.mensaje, styles.centrado]}>{dialogo.mensaje}</Text>}
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const useEstilos = crearEstilos((colores) => ({
  centro: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  tarjeta: {
    width: '100%',
    maxWidth: 300,
    alignItems: 'center',
    gap: 6,
    paddingTop: 20,
    paddingBottom: 28,
    paddingHorizontal: 24,
    borderRadius: 24,
    backgroundColor: colores.fondo,
    shadowColor: colores.sombra,
    shadowOpacity: 0.2,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
  },
  centrado: {
    textAlign: 'center',
  },
  velo: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: colores.velo,
  },
  relleno: {
    flex: 1,
  },
  cubrir: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  hoja: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colores.fondo,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 12,
    paddingHorizontal: 24,
    gap: 24,
  },
  asa: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: colores.bordeFuerte,
  },
  encabezado: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  icono: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textos: {
    flex: 1,
    gap: 4,
    paddingTop: 2,
  },
  titulo: {
    fontSize: 19,
    fontWeight: '700',
    color: colores.texto,
  },
  mensaje: {
    fontSize: 15,
    lineHeight: 21,
    color: colores.textoMedio,
  },
  botones: {
    gap: 10,
  },
  boton: {
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonCancelar: {
    backgroundColor: colores.grisFondo,
  },
  textoBoton: {
    fontSize: 16,
    fontWeight: '600',
  },
  textoCancelar: {
    color: colores.texto,
  },
}));
