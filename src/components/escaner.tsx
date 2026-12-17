import Ionicons from '@expo/vector-icons/Ionicons';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Aparecer } from '@/components/aparecer';
import { Boton } from '@/components/boton';
import { CampoTexto } from '@/components/campo-texto';
import { Presionable } from '@/components/presionable';
import { useSesion } from '@/lib/sesion';
import { supabase } from '@/lib/supabase';
import { crearEstilos, useColores } from '@/theme';

export type Resultado =
  | { tipo: 'buscando'; codigo: string }
  | { tipo: 'no-encontrado'; codigo: string }
  | { tipo: 'error'; codigo: string }
  /** Mensaje propio de quien usa el escáner (p. ej. el bien es de otro departamento). */
  | { tipo: 'aviso'; codigo: string; titulo: string; texto: string };

type PropsEscaner = {
  /**
   * Qué hacer con el código leído. Devuelve el resultado que se muestra en la
   * tarjeta, o `null` si ya se atendió (p. ej. navegó a otra pantalla).
   * Por defecto busca el bien y abre su ficha.
   */
  procesar?: (codigo: string) => Promise<Resultado | null>;
  /** Texto bajo el visor. */
  indicacion?: string;
};

/** Busca el bien por su código y abre su ficha. */
async function abrirFicha(codigo: string): Promise<Resultado | null> {
  const { data, error } = await supabase.from('bienes').select('id').eq('codigo', codigo).maybeSingle();
  if (error) return { tipo: 'error', codigo };
  if (!data) return { tipo: 'no-encontrado', codigo };
  router.push({ pathname: '/bienes/[id]', params: { id: String(data.id) } });
  return null;
}

const TAMANO_VISOR = 240;

/** El QR de la etiqueta lleva solo el código del bien. */
function leerCodigo(texto: string): string {
  return texto.trim().toUpperCase();
}

/**
 * Escanea el QR de la etiqueta de un bien y hace lo que indique `procesar`
 * (por defecto, abrir su ficha). También permite escribir el código a mano
 * cuando la etiqueta está dañada.
 */
export function Escaner({ procesar = abrirFicha, indicacion = 'Apunta al código QR de la etiqueta' }: PropsEscaner) {
  const styles = useEstilos();
  const colores = useColores();
  const { bottom } = useSafeAreaInsets();
  const { perfil } = useSesion();
  const puedeRegistrar = !!perfil && perfil.activo && perfil.rol !== 'consulta';
  const [permiso, pedirPermiso] = useCameraPermissions();

  // Solo puede haber una cámara activa: se monta solo mientras la pestaña está a la vista.
  const [enfocada, setEnfocada] = useState(false);
  const [linterna, setLinterna] = useState(false);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [manual, setManual] = useState(false);
  const [codigoManual, setCodigoManual] = useState('');
  // La cámara reporta el mismo QR varias veces por segundo: se atiende solo el primero.
  const ocupado = useRef(false);

  useFocusEffect(
    useCallback(() => {
      ocupado.current = false;
      setResultado(null);
      setEnfocada(true);
      return () => {
        setEnfocada(false);
        setLinterna(false);
      };
    }, []),
  );

  const buscar = async (texto: string) => {
    const codigo = leerCodigo(texto);
    if (!codigo || ocupado.current) return;
    ocupado.current = true;
    setManual(false);
    setResultado({ tipo: 'buscando', codigo });

    setResultado(await procesar(codigo));
  };

  const alEscanear = ({ data }: BarcodeScanningResult) => {
    buscar(data);
  };

  const otraVez = () => {
    setResultado(null);
    ocupado.current = false;
  };

  const registrar = (codigo: string) => {
    otraVez();
    router.push({ pathname: '/bienes/nuevo', params: { codigo } });
  };

  if (!permiso) {
    return <ActivityIndicator color={colores.azul} style={styles.cargando} />;
  }

  if (!permiso.granted) {
    return (
      <View style={styles.sinPermiso}>
        <Aparecer style={styles.centro}>
          <View style={styles.circulo}>
            <Ionicons name="camera-outline" size={32} color={colores.azul} />
          </View>
          <Text style={styles.titulo}>Permite usar la cámara</Text>
          <Text style={styles.descripcion}>
            SICOBI la usa para leer el código QR de la etiqueta y abrir el bien al instante.
          </Text>
        </Aparecer>
        <View style={styles.acciones}>
          {permiso.canAskAgain ? (
            <Boton titulo="Permitir cámara" onPress={pedirPermiso} />
          ) : (
            <Boton titulo="Abrir ajustes" onPress={() => Linking.openSettings()} />
          )}
          <Boton titulo="Escribir el código" variante="secundario" onPress={() => setManual(true)} />
        </View>
        <HojaManual
          visible={manual}
          codigo={codigoManual}
          onCambiar={setCodigoManual}
          onBuscar={() => buscar(codigoManual)}
          onCerrar={() => setManual(false)}
        />
      </View>
    );
  }

  return (
    <View style={styles.pantalla}>
      {enfocada && (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={linterna}
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={resultado ? undefined : alEscanear}
        />
      )}

      {/* Velo oscuro con un hueco cuadrado donde va la etiqueta. */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View style={styles.velo} />
        <View style={styles.filaVisor}>
          <View style={styles.velo} />
          <View style={styles.visor}>
            <View style={[styles.esquina, styles.arribaIzquierda]} />
            <View style={[styles.esquina, styles.arribaDerecha]} />
            <View style={[styles.esquina, styles.abajoIzquierda]} />
            <View style={[styles.esquina, styles.abajoDerecha]} />
          </View>
          <View style={styles.velo} />
        </View>
        <View style={[styles.velo, styles.veloInferior]}>
          <Text style={styles.indicacion}>{indicacion}</Text>
        </View>
      </View>

      <View style={[styles.barra, { paddingBottom: bottom + 16 }]}>
        <Presionable
          onPress={() => setLinterna((actual) => !actual)}
          accessibilityRole="switch"
          accessibilityLabel="Linterna"
          accessibilityState={{ checked: linterna }}
          style={[styles.botonRedondo, linterna && styles.botonRedondoActivo]}
        >
          <Ionicons
            name={linterna ? 'flashlight' : 'flashlight-outline'}
            size={22}
            color={linterna ? colores.texto : colores.sobreColor}
          />
        </Presionable>
        <Presionable onPress={() => setManual(true)} accessibilityRole="button" style={styles.botonTexto}>
          <Ionicons name="keypad-outline" size={20} color={colores.sobreColor} />
          <Text style={styles.botonTextoEtiqueta}>Escribir código</Text>
        </Presionable>
      </View>

      {resultado && (
        <Aparecer key={`${resultado.tipo}-${resultado.codigo}`} style={[styles.tarjeta, { bottom: bottom + 96 }]}>
          {resultado.tipo === 'buscando' ? (
            <View style={styles.filaTarjeta}>
              <ActivityIndicator color={colores.azul} />
              <Text style={styles.textoTarjeta}>Buscando {resultado.codigo}…</Text>
            </View>
          ) : (
            <>
              <Text style={styles.tituloTarjeta}>
                {resultado.tipo === 'aviso'
                  ? resultado.titulo
                  : resultado.tipo === 'no-encontrado'
                    ? 'No hay un bien con ese código'
                    : 'No se pudo buscar el bien'}
              </Text>
              <Text style={styles.textoTarjeta}>
                {resultado.tipo === 'aviso'
                  ? resultado.texto
                  : resultado.tipo === 'no-encontrado'
                    ? resultado.codigo
                    : 'Revisa tu conexión e intenta de nuevo.'}
              </Text>
              <View style={styles.accionesTarjeta}>
                {resultado.tipo === 'no-encontrado' && puedeRegistrar && (
                  <Boton titulo="Registrar este bien" onPress={() => registrar(resultado.codigo)} />
                )}
                <Boton titulo="Escanear otra vez" variante="secundario" onPress={otraVez} />
              </View>
            </>
          )}
        </Aparecer>
      )}

      <HojaManual
        visible={manual}
        codigo={codigoManual}
        onCambiar={setCodigoManual}
        onBuscar={() => buscar(codigoManual)}
        onCerrar={() => setManual(false)}
      />
    </View>
  );
}

type PropsHoja = {
  visible: boolean;
  codigo: string;
  onCambiar: (codigo: string) => void;
  onBuscar: () => void;
  onCerrar: () => void;
};

/** Hoja para escribir el código cuando el QR no se puede leer. */
function HojaManual({ visible, codigo, onCambiar, onBuscar, onCerrar }: PropsHoja) {
  const styles = useEstilos();
  const { bottom } = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCerrar}>
      <KeyboardAvoidingView style={styles.raizHoja} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Pressable style={styles.fondoHoja} onPress={onCerrar} accessibilityLabel="Cerrar" />
        <View style={[styles.hoja, { paddingBottom: bottom + 16 }]}>
          <View style={styles.asa} />
          <Text style={styles.tituloHoja}>Escribir código</Text>
          <CampoTexto
            etiqueta="Código del bien"
            value={codigo}
            onChangeText={onCambiar}
            placeholder="Ej.: 112501231230-05"
            autoCapitalize="characters"
            autoCorrect={false}
            autoFocus
            returnKeyType="search"
            onSubmitEditing={onBuscar}
          />
          <Boton titulo="Buscar bien" onPress={onBuscar} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const VELO = 'rgba(15, 23, 42, 0.62)';
const ESQUINA = 28;
const GROSOR = 4;

const useEstilos = crearEstilos((colores) => ({
  cargando: {
    marginTop: 48,
  },
  pantalla: {
    flex: 1,
    backgroundColor: '#000000',
  },
  velo: {
    flex: 1,
    backgroundColor: VELO,
  },
  filaVisor: {
    flexDirection: 'row',
    height: TAMANO_VISOR,
  },
  visor: {
    width: TAMANO_VISOR,
    height: TAMANO_VISOR,
  },
  veloInferior: {
    alignItems: 'center',
    paddingTop: 24,
  },
  indicacion: {
    fontSize: 15,
    fontWeight: '500',
    color: colores.sobreColor,
  },
  esquina: {
    position: 'absolute',
    width: ESQUINA,
    height: ESQUINA,
    borderColor: colores.sobreColor,
  },
  arribaIzquierda: {
    top: 0,
    left: 0,
    borderTopWidth: GROSOR,
    borderLeftWidth: GROSOR,
    borderTopLeftRadius: 16,
  },
  arribaDerecha: {
    top: 0,
    right: 0,
    borderTopWidth: GROSOR,
    borderRightWidth: GROSOR,
    borderTopRightRadius: 16,
  },
  abajoIzquierda: {
    bottom: 0,
    left: 0,
    borderBottomWidth: GROSOR,
    borderLeftWidth: GROSOR,
    borderBottomLeftRadius: 16,
  },
  abajoDerecha: {
    bottom: 0,
    right: 0,
    borderBottomWidth: GROSOR,
    borderRightWidth: GROSOR,
    borderBottomRightRadius: 16,
  },
  barra: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
    paddingTop: 16,
  },
  botonRedondo: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  botonRedondoActivo: {
    backgroundColor: colores.fondo,
  },
  botonTexto: {
    height: 52,
    paddingHorizontal: 20,
    borderRadius: 26,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  botonTextoEtiqueta: {
    fontSize: 15,
    fontWeight: '600',
    color: colores.sobreColor,
  },
  tarjeta: {
    position: 'absolute',
    left: 16,
    right: 16,
    padding: 16,
    gap: 6,
    borderRadius: 18,
    backgroundColor: colores.fondo,
  },
  filaTarjeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  tituloTarjeta: {
    fontSize: 16,
    fontWeight: '700',
    color: colores.texto,
  },
  textoTarjeta: {
    fontSize: 14,
    color: colores.textoSuave,
  },
  accionesTarjeta: {
    gap: 10,
    marginTop: 10,
  },
  sinPermiso: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
    gap: 32,
  },
  centro: {
    alignItems: 'center',
    gap: 10,
  },
  circulo: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colores.azulFondo,
    marginBottom: 6,
  },
  titulo: {
    fontSize: 20,
    fontWeight: '700',
    color: colores.texto,
    textAlign: 'center',
  },
  descripcion: {
    fontSize: 15,
    lineHeight: 22,
    color: colores.textoSuave,
    textAlign: 'center',
  },
  acciones: {
    gap: 10,
  },
  raizHoja: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  fondoHoja: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colores.velo,
  },
  hoja: {
    padding: 20,
    gap: 16,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: colores.fondo,
  },
  asa: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colores.borde,
  },
  tituloHoja: {
    fontSize: 18,
    fontWeight: '700',
    color: colores.texto,
  },
}));
