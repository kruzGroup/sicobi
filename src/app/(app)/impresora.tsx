import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ViewInstance } from 'react-native';

import { Boton } from '@/components/boton';
import { VistaEtiqueta } from '@/components/vista-etiqueta';
import { MensajeError } from '@/components/mensaje-error';
import { LENGUAJES, type Lenguaje } from '@/lib/etiqueta';
import {
  capturaDe,
  EN_EXPO_GO,
  ErrorDeImpresion,
  AVANCE_CORTE,
  guardarImpresora,
  imprimirEtiquetas,
  leerImpresora,
  listarImpresorasVinculadas,
  type ImpresoraEncontrada,
  type ImpresoraGuardada,
} from '@/lib/impresora';
import { useSesion } from '@/lib/sesion';
import { crearEstilos, useColores } from '@/theme';

function mensajeDe(error: unknown): string {
  return error instanceof ErrorDeImpresion ? error.message : 'Ocurrió un error con el Bluetooth. Intenta de nuevo.';
}

export default function Impresora() {
  const styles = useEstilos();
  const colores = useColores();
  const [guardada, setGuardada] = useState<ImpresoraGuardada | null>(null);
  const [lenguaje, setLenguaje] = useState<Lenguaje>('escpos');
  const [encontradas, setEncontradas] = useState<ImpresoraEncontrada[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [imprimiendo, setImprimiendo] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const vista = useRef<ViewInstance>(null);
  const { width } = useWindowDimensions();
  const { perfil } = useSesion();
  const muestra = {
    codigo: '112501231230-00',
    descripcion: 'Etiqueta de prueba',
    distrito: 'Usulután',
    usuario: perfil?.usuario ?? 'usuario',
  };

  useEffect(() => {
    leerImpresora().then((impresora) => {
      setGuardada(impresora);
      if (impresora) setLenguaje(impresora.lenguaje);
    });
  }, []);

  const buscar = async () => {
    setError(null);
    setAviso(null);
    setEncontradas([]);
    setBuscando(true);
    try {
      const vinculadas = await listarImpresorasVinculadas();
      setEncontradas(vinculadas);
      if (vinculadas.length === 0) {
        setError('No hay dispositivos vinculados. Vincula la impresora en los ajustes de Bluetooth de Android.');
      }
    } catch (excepcion) {
      setError(mensajeDe(excepcion));
    }
    setBuscando(false);
  };

  const elegir = async (impresora: ImpresoraEncontrada) => {
    const nueva = { ...impresora, lenguaje };
    await guardarImpresora(nueva);
    setGuardada(nueva);
    setEncontradas([]);
    setAviso(`${impresora.nombre} quedó como impresora de etiquetas.`);
  };

  const cambiarLenguaje = async (valor: Lenguaje) => {
    setLenguaje(valor);
    if (guardada) {
      const actualizada = { ...guardada, lenguaje: valor };
      await guardarImpresora(actualizada);
      setGuardada(actualizada);
    }
  };

  const avanceCorte = guardada?.avanceCorte ?? AVANCE_CORTE.porDefecto;

  const cambiarAvance = async (cambio: number) => {
    if (!guardada) return;
    const valor = Math.min(AVANCE_CORTE.maximo, Math.max(AVANCE_CORTE.minimo, avanceCorte + cambio));
    const actualizada = { ...guardada, avanceCorte: valor };
    await guardarImpresora(actualizada);
    setGuardada(actualizada);
  };

  const imprimirPrueba = async () => {
    if (!guardada) return;
    setError(null);
    setAviso(null);
    setImprimiendo(true);
    try {
      await imprimirEtiquetas(guardada, [muestra], capturaDe(vista));
      setAviso('Etiqueta de prueba enviada. Si sale en blanco o con símbolos raros, prueba otro tipo de impresora.');
    } catch (excepcion) {
      setError(mensajeDe(excepcion));
    }
    setImprimiendo(false);
  };

  const olvidar = async () => {
    await guardarImpresora(null);
    setGuardada(null);
    setAviso(null);
  };

  return (
    <ScrollView contentContainerStyle={styles.contenido}>
      {EN_EXPO_GO && (
        <View style={styles.avisoExpoGo}>
          <Ionicons name="information-circle" size={22} color={colores.naranjaTexto} />
          <Text style={styles.avisoExpoGoTexto}>
            Estás usando Expo Go, que no incluye Bluetooth. Para imprimir, instala la versión de SICOBI para tu
            celular (development build). Puedes dejar todo configurado igualmente.
          </Text>
        </View>
      )}

      <View style={styles.grupo}>
        <Text style={styles.tituloGrupo}>Etiqueta de prueba</Text>
        <View style={styles.vista}>
          <VistaEtiqueta ref={vista} datos={muestra} ancho={Math.min(width - 64, 340)} />
          <Text style={styles.detalle}>2⅛ × 1 in · vista a escala</Text>
        </View>
      </View>

      <View style={styles.grupo}>
        <Text style={styles.tituloGrupo}>Impresora</Text>
        {guardada ? (
          <View style={styles.tarjeta}>
            <View style={styles.iconoImpresora}>
              <Ionicons name="print-outline" size={22} color={colores.azul} />
            </View>
            <View style={styles.textos}>
              <Text style={styles.nombre}>{guardada.nombre}</Text>
              <Text style={styles.detalle}>Etiqueta de 2⅛ × 1 in</Text>
            </View>
            <Pressable onPress={olvidar} hitSlop={10} accessibilityRole="button" accessibilityLabel="Quitar impresora">
              <Text style={styles.quitar}>Quitar</Text>
            </Pressable>
          </View>
        ) : (
          <Text style={styles.ayuda}>Vincula la impresora en los ajustes de Bluetooth de Android y luego elígela aquí.</Text>
        )}

        {guardada && (
          <Boton titulo="Imprimir etiqueta de prueba" onPress={imprimirPrueba} cargando={imprimiendo} />
        )}
        <Boton
          titulo={buscando ? 'Buscando…' : guardada ? 'Elegir otra impresora' : 'Elegir impresora vinculada'}
          variante={guardada ? 'secundario' : 'primario'}
          onPress={buscar}
          cargando={buscando}
        />

        {(buscando || encontradas.length > 0) && (
          <View style={styles.lista}>
            {encontradas.map((impresora, indice) => (
              <Pressable
                key={impresora.id}
                onPress={() => elegir(impresora)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.fila, indice > 0 && styles.separador, pressed && styles.presionada]}
              >
                <Ionicons name="bluetooth" size={18} color={colores.azul} />
                <Text style={styles.filaTexto}>{impresora.nombre}</Text>
                <Ionicons name="chevron-forward" size={18} color={colores.textoSuave} />
              </Pressable>
            ))}
            {buscando && (
              <View style={[styles.fila, encontradas.length > 0 && styles.separador]}>
                <ActivityIndicator color={colores.azul} />
                <Text style={styles.ayuda}>Leyendo dispositivos vinculados…</Text>
              </View>
            )}
          </View>
        )}
      </View>

      <MensajeError mensaje={error} />
      {!!aviso && <Text style={styles.exito}>{aviso}</Text>}

      <View style={styles.grupo}>
        <Text style={styles.tituloGrupo}>Tipo de impresora</Text>
        <View style={styles.lista} accessibilityRole="radiogroup">
          {LENGUAJES.map((opcion, indice) => {
            const elegido = opcion.valor === lenguaje;
            return (
              <Pressable
                key={opcion.valor}
                onPress={() => cambiarLenguaje(opcion.valor)}
                accessibilityRole="radio"
                accessibilityState={{ checked: elegido }}
                style={({ pressed }) => [styles.opcion, indice > 0 && styles.separador, pressed && styles.presionada]}
              >
                <View style={styles.textos}>
                  <Text style={[styles.nombre, elegido && styles.elegido]}>{opcion.etiqueta}</Text>
                  <Text style={styles.detalle}>{opcion.descripcion}</Text>
                </View>
                <Ionicons
                  name={elegido ? 'checkmark-circle' : 'ellipse-outline'}
                  size={22}
                  color={elegido ? colores.azul : colores.borde}
                />
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.ayuda}>
          Si no sabes cuál es, imprime la etiqueta de prueba con cada opción: la correcta sale con el QR y el texto.
        </Text>
      </View>

      {guardada && lenguaje === 'escpos' && (
        <View style={styles.grupo}>
          <Text style={styles.tituloGrupo}>Avance para cortar</Text>
          <View style={styles.tarjeta}>
            <View style={styles.textos}>
              <Text style={styles.nombre}>Papel después de cada etiqueta</Text>
              <Text style={styles.detalle}>Para que el corte no caiga sobre lo impreso</Text>
            </View>
            <View style={styles.contador}>
              <Pressable
                onPress={() => cambiarAvance(-AVANCE_CORTE.paso)}
                disabled={avanceCorte <= AVANCE_CORTE.minimo}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Menos avance"
                style={[styles.botonContador, avanceCorte <= AVANCE_CORTE.minimo && styles.deshabilitado]}
              >
                <Ionicons name="remove" size={20} color={colores.azul} />
              </Pressable>
              <Text style={styles.valorContador} accessibilityLiveRegion="polite">
                {avanceCorte} mm
              </Text>
              <Pressable
                onPress={() => cambiarAvance(AVANCE_CORTE.paso)}
                disabled={avanceCorte >= AVANCE_CORTE.maximo}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Más avance"
                style={[styles.botonContador, avanceCorte >= AVANCE_CORTE.maximo && styles.deshabilitado]}
              >
                <Ionicons name="add" size={20} color={colores.azul} />
              </Pressable>
            </View>
          </View>
          <Text style={styles.ayuda}>
            Imprime la etiqueta de prueba: si todavía tienes que halar el papel para cortarla, sube el avance; si queda
            mucho papel en blanco, bájalo.
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const useEstilos = crearEstilos((colores) => ({
  contenido: {
    padding: 16,
    gap: 20,
  },
  avisoExpoGo: {
    flexDirection: 'row',
    gap: 10,
    padding: 14,
    borderRadius: 14,
    backgroundColor: colores.naranjaFondo,
    borderWidth: 1,
    borderColor: colores.naranjaBorde,
  },
  avisoExpoGoTexto: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    color: colores.naranjaTextoFuerte,
  },
  grupo: {
    gap: 10,
  },
  vista: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 18,
    borderRadius: 16,
    backgroundColor: colores.fondo,
    borderWidth: 1,
    borderColor: colores.bordeSuave,
  },
  tituloGrupo: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: colores.textoSuave,
    marginLeft: 4,
  },
  contador: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  botonContador: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colores.azulFondo,
  },
  deshabilitado: {
    opacity: 0.4,
  },
  valorContador: {
    minWidth: 52,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    color: colores.texto,
  },
  tarjeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colores.bordeSuave,
    backgroundColor: colores.fondo,
  },
  iconoImpresora: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colores.azulFondo,
  },
  textos: {
    flex: 1,
    gap: 2,
  },
  nombre: {
    fontSize: 16,
    fontWeight: '600',
    color: colores.texto,
  },
  elegido: {
    color: colores.azul,
  },
  detalle: {
    fontSize: 13,
    color: colores.textoSuave,
  },
  quitar: {
    fontSize: 15,
    fontWeight: '600',
    color: colores.error,
  },
  ayuda: {
    fontSize: 14,
    color: colores.textoSuave,
    marginHorizontal: 4,
  },
  lista: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colores.bordeSuave,
    backgroundColor: colores.fondo,
    overflow: 'hidden',
  },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 14,
  },
  filaTexto: {
    flex: 1,
    fontSize: 16,
    color: colores.texto,
  },
  opcion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  separador: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colores.borde,
  },
  presionada: {
    backgroundColor: colores.superficie,
  },
  exito: {
    fontSize: 14,
    color: colores.verdeTexto,
    marginHorizontal: 4,
  },
}));
