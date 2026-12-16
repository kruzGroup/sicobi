import { create } from 'qrcode';
import { useMemo, type Ref } from 'react';
import { Platform, StyleSheet, Text, View, type ViewInstance } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { contenidoEtiqueta, MEDIDAS, posiciones, type DatosEtiqueta } from '@/lib/etiqueta';
import { colores } from '@/theme';

const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });
// En una fuente monoespaciada, cada carácter mide ~0.6 veces el tamaño de letra.
const PROPORCION_MONO = 0.6;

type Props = {
  datos: DatosEtiqueta;
  /** Ancho en pantalla; el alto es la mitad (50 × 25 mm). */
  ancho?: number;
  /** Área de la etiqueta sin el borde, para capturarla como imagen e imprimirla. */
  ref?: Ref<ViewInstance>;
};

/** Trazado SVG del QR: un cuadrado por módulo oscuro. */
function trazadoQr(texto: string) {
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

/**
 * Vista previa a escala de la etiqueta de 50 × 25 mm, con las mismas
 * posiciones y cortes de línea que se envían a la impresora.
 */
export function VistaEtiqueta({ datos, ancho = 300, ref }: Props) {
  const { codigo, institucion, descripcion, usuario } = contenidoEtiqueta(datos);
  const qr = useMemo(() => trazadoQr(codigo), [codigo]);
  const escala = ancho / MEDIDAS.ancho;
  const puntos = (valor: number) => valor * escala;

  // Fuentes de la impresora: "1" = 8 × 12 puntos, "2" = 12 × 20 puntos.
  const fuente = (anchoCaracter: number, altoCaracter: number) => ({
    fontFamily: MONO,
    fontSize: puntos(anchoCaracter / PROPORCION_MONO),
    lineHeight: puntos(altoCaracter),
    height: puntos(altoCaracter),
  });
  const codigoGrande = codigo.length * 12 <= MEDIDAS.ancho - MEDIDAS.xTexto - 12;
  const { yCodigo, yDescripcion, yUsuario } = posiciones(institucion, descripcion);
  const ladoQr = puntos(qr.tamano * MEDIDAS.celdaQr);

  return (
    <View
      style={[styles.etiqueta, { width: ancho + 2 * BORDE, height: puntos(MEDIDAS.alto) + 2 * BORDE }]}
      accessible
      accessibilityLabel={`Vista previa de la etiqueta: ${codigo}, ${descripcion.join(' ')}${usuario ? `, ${usuario}` : ''}`}
    >
      <View ref={ref} collapsable={false} style={[styles.area, { width: ancho, height: puntos(MEDIDAS.alto) }]}>
        <Svg
          width={ladoQr}
          height={ladoQr}
          viewBox={`0 0 ${qr.tamano} ${qr.tamano}`}
          style={{ position: 'absolute', left: puntos(MEDIDAS.xQr), top: puntos(MEDIDAS.yQr) }}
        >
          <Path d={qr.trazado} fill="#111111" />
        </Svg>

        {institucion.map((linea, indice) => (
          <Text
            key={`i${indice}`}
            numberOfLines={1}
            style={[styles.texto, fuente(8, 12), { left: puntos(MEDIDAS.xTexto), top: puntos(22 + indice * 14) }]}
          >
            {linea}
          </Text>
        ))}
        <Text
          numberOfLines={1}
          style={[
            styles.texto,
            styles.codigo,
            codigoGrande ? fuente(12, 20) : { ...fuente(8, 24), transform: [{ scaleY: 2 }] },
            { left: puntos(MEDIDAS.xTexto), top: puntos(yCodigo) },
          ]}
        >
          {codigo}
        </Text>
        {descripcion.map((linea, indice) => (
          <Text
            key={`d${indice}`}
            numberOfLines={1}
            style={[styles.texto, fuente(8, 12), { left: puntos(MEDIDAS.xTexto), top: puntos(yDescripcion + indice * 16) }]}
          >
            {linea}
          </Text>
        ))}
        {!!usuario && (
          <Text
            numberOfLines={1}
            style={[styles.texto, fuente(8, 12), { left: puntos(MEDIDAS.xTexto), top: puntos(yUsuario) }]}
          >
            {usuario}
          </Text>
        )}
      </View>
    </View>
  );
}

const BORDE = 1;

const styles = StyleSheet.create({
  area: {
    backgroundColor: '#ffffff',
  },
  etiqueta: {
    alignSelf: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 6,
    borderWidth: BORDE,
    borderColor: colores.borde,
    overflow: 'hidden',
    shadowColor: '#0f172a',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  texto: {
    position: 'absolute',
    color: '#111111',
    includeFontPadding: false,
  },
  codigo: {
    fontWeight: '700',
  },
});
