import { useState, type ReactNode, type Ref } from 'react';
import { Text, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';

import { crearEstilos, useColores } from '@/theme';

type Props = TextInputProps & {
  etiqueta: string;
  accesorio?: ReactNode;
  ref?: Ref<TextInputInstance>;
};

/**
 * Campo de texto con etiqueta visible y borde que se resalta al enfocarlo.
 */
export function CampoTexto({ etiqueta, accesorio, onFocus, onBlur, style, ref, ...props }: Props) {
  const styles = useEstilos();
  const colores = useColores();
  const [enfocado, setEnfocado] = useState(false);

  return (
    <View style={styles.contenedor}>
      <Text style={styles.etiqueta}>{etiqueta}</Text>
      <View style={[styles.caja, props.multiline && styles.cajaMultilinea, enfocado && styles.cajaEnfocada]}>
        <TextInput
          ref={ref}
          accessibilityLabel={etiqueta}
          placeholderTextColor={colores.textoSuave}
          style={[styles.input, style]}
          onFocus={(evento) => {
            setEnfocado(true);
            onFocus?.(evento);
          }}
          onBlur={(evento) => {
            setEnfocado(false);
            onBlur?.(evento);
          }}
          {...props}
        />
        {accesorio}
      </View>
    </View>
  );
}

const useEstilos = crearEstilos((colores) => ({
  contenedor: {
    gap: 6,
  },
  etiqueta: {
    fontSize: 14,
    fontWeight: '500',
    color: colores.texto,
  },
  caja: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colores.borde,
    backgroundColor: colores.superficie,
  },
  cajaMultilinea: {
    height: undefined,
    minHeight: 96,
    alignItems: 'flex-start',
  },
  cajaEnfocada: {
    borderColor: colores.azul,
    backgroundColor: colores.fondo,
  },
  input: {
    flex: 1,
    height: '100%',
    paddingHorizontal: 16,
    fontSize: 16,
    color: colores.texto,
  },
}));
