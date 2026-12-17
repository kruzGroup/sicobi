import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Aparecer } from '@/components/aparecer';
import { InsigniaRol } from '@/components/insignia';
import { useSesion } from '@/lib/sesion';
import { crearEstilos, useTemaOscuro } from '@/theme';

/** Logo a color para el tema claro y en blanco para el oscuro. */
const LOGO = require('../../../../assets/logo.png');
const LOGO_BLANCO = require('../../../../assets/logo-blanco.png');

export default function Inicio() {
  const styles = useEstilos();
  const oscuro = useTemaOscuro();
  const { perfil } = useSesion();

  return (
    <ScrollView contentContainerStyle={styles.contenido}>
      <Aparecer orden={0} style={styles.tarjeta}>
        <Image
          source={oscuro ? LOGO_BLANCO : LOGO}
          style={styles.logo}
          resizeMode="contain"
          accessibilityIgnoresInvertColors
          accessibilityLabel="Logo de SICOBI"
        />
        <View style={styles.textos}>
          <Text style={styles.saludo}>Hola{perfil ? `, ${perfil.nombre.split(' ')[0]}` : ''}</Text>
          <Text style={styles.sistema}>SICOBI · Control de Bienes</Text>
          {perfil && (
            <View style={styles.rol}>
              <InsigniaRol rol={perfil.rol} />
            </View>
          )}
        </View>
      </Aparecer>
    </ScrollView>
  );
}

const useEstilos = crearEstilos((colores) => ({
  contenido: {
    padding: 16,
  },
  tarjeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 16,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colores.borde,
    backgroundColor: colores.fondo,
  },
  logo: {
    width: 64,
    height: 64,
  },
  textos: {
    flex: 1,
    gap: 2,
  },
  saludo: {
    fontSize: 20,
    fontWeight: '700',
    color: colores.texto,
  },
  sistema: {
    fontSize: 14,
    color: colores.textoSuave,
  },
  rol: {
    flexDirection: 'row',
    marginTop: 6,
  },
}));
