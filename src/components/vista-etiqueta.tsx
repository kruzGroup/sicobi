import type { Ref } from 'react';
import { Platform, Text, View, type ViewInstance } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { altoCodigo, celdaQr, contenidoEtiqueta, MEDIDAS, posiciones, trazadoQr, type DatosEtiqueta } from '@/lib/etiqueta';
import { crearEstilos } from '@/theme';

const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });

type Props = {
  datos: DatosEtiqueta;
  /** Ancho en pantalla; el alto sigue la proporción de la etiqueta (2⅛ × 1 in). */
  ancho?: number;
  /** Área de la etiqueta sin el borde, para capturarla como imagen e imprimirla. */
  ref?: Ref<ViewInstance>;
};

/**
 * Vista previa a escala de la etiqueta de 2⅛ × 1 in, con las mismas
 * posiciones y cortes de línea que se envían a la impresora.
 */
export function VistaEtiqueta({ datos, ancho = 300, ref }: Props) {
  const styles = useEstilos();
  const { codigo, distrito, descripcion, usuario } = contenidoEtiqueta(datos);
  const qr = trazadoQr(codigo);
  const escala = ancho / MEDIDAS.ancho;
  const puntos = (valor: number) => valor * escala;

  const { yDistrito, yLinea, yCodigo, yDescripcion, yUsuario } = posiciones(distrito, codigo, descripcion, usuario);
  const celda = celdaQr(qr.tamano);
  const margenQr = Math.floor((MEDIDAS.ladoQr - qr.tamano * celda) / 2);
  const ladoQr = puntos(qr.tamano * celda);
  const alto = puntos(MEDIDAS.alto);

  // Texto alineado a la columna de la derecha, un renglón por elemento.
  const renglon = (top: number, alturaRenglon: number) => ({
    left: puntos(MEDIDAS.xTexto),
    width: puntos(MEDIDAS.anchoTexto),
    top: puntos(top),
    height: puntos(alturaRenglon),
    lineHeight: puntos(alturaRenglon),
  });
  const letraCodigo = altoCodigo(codigo);

  return (
    <View
      style={[styles.etiqueta, { width: ancho + 2 * BORDE, height: alto + 2 * BORDE }]}
      accessible
      accessibilityLabel={`Vista previa de la etiqueta: ${distrito.length ? `${distrito.join(' ')}, ` : ''}${codigo}, ${descripcion.join(' ')}${usuario ? `, ${usuario}` : ''}`}
    >
      <View ref={ref} collapsable={false} style={[styles.area, { width: ancho, height: alto }]}>
        <Svg
          width={ladoQr}
          height={ladoQr}
          viewBox={`0 0 ${qr.tamano} ${qr.tamano}`}
          style={{ position: 'absolute', left: puntos(MEDIDAS.xQr + margenQr), top: puntos(MEDIDAS.yQr + margenQr) }}
        >
          <Path d={qr.trazado} fill="#000000" />
        </Svg>

        {distrito.map((linea, indice) => (
          <Text
            key={`d${indice}`}
            numberOfLines={1}
            style={[
              styles.texto,
              styles.distrito,
              { fontSize: puntos(11) },
              renglon(yDistrito + indice * MEDIDAS.renglonDistrito, MEDIDAS.renglonDistrito),
            ]}
          >
            {linea}
          </Text>
        ))}
        {distrito.length > 0 && (
          <View
            style={[
              styles.linea,
              {
                left: puntos(MEDIDAS.xTexto),
                width: puntos(MEDIDAS.anchoTexto),
                top: puntos(yLinea),
                height: Math.max(1, puntos(MEDIDAS.linea.grueso)),
              },
            ]}
          />
        )}

        <Text
          numberOfLines={1}
          style={[styles.texto, styles.codigo, { fontSize: puntos(letraCodigo) }, renglon(yCodigo, letraCodigo)]}
        >
          {codigo}
        </Text>

        {descripcion.map((linea, indice) => (
          <Text
            key={`s${indice}`}
            numberOfLines={1}
            style={[
              styles.texto,
              styles.descripcion,
              { fontSize: puntos(MEDIDAS.letraDescripcion.alto - 1) },
              renglon(yDescripcion + indice * MEDIDAS.renglonDescripcion, MEDIDAS.renglonDescripcion),
            ]}
          >
            {linea}
          </Text>
        ))}
        {!!usuario && (
          <Text
            numberOfLines={1}
            style={[styles.texto, styles.usuario, { fontSize: puntos(MEDIDAS.letraUsuario.alto - 1) }, renglon(yUsuario, MEDIDAS.letraUsuario.alto)]}
          >
            {usuario}
          </Text>
        )}
      </View>
    </View>
  );
}

const BORDE = 1;

const useEstilos = crearEstilos((colores) => ({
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
    color: '#000000',
    includeFontPadding: false,
  },
  distrito: {
    fontWeight: '800',
  },
  linea: {
    position: 'absolute',
    backgroundColor: '#000000',
  },
  codigo: {
    fontFamily: MONO,
    fontWeight: '800',
  },
  descripcion: {
    fontWeight: '600',
  },
  usuario: {
    fontWeight: '500',
    textAlign: 'right',
  },
}));
