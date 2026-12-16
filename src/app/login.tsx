import { useRef, useState } from 'react';
import {
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  type TextInputInstance,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Aparecer } from '@/components/aparecer';
import { Boton } from '@/components/boton';
import { CampoTexto } from '@/components/campo-texto';
import { MensajeError } from '@/components/mensaje-error';
import { iniciarSesion, mensajeDeErrorDeLogin } from '@/lib/autenticacion';
import { colores } from '@/theme';

export default function Login() {
  const [identificador, setIdentificador] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const campoContrasena = useRef<TextInputInstance>(null);

  const ingresar = async () => {
    if (cargando) {
      return;
    }

    if (!identificador.trim() || !contrasena) {
      setError('Escribe tu usuario o correo y tu contraseña.');
      return;
    }

    Keyboard.dismiss();
    setError(null);
    setCargando(true);

    try {
      await iniciarSesion(identificador, contrasena);
    } catch (excepcion) {
      setError(mensajeDeErrorDeLogin(excepcion));
    } finally {
      setCargando(false);
    }
  };

  return (
    <SafeAreaView style={styles.pantalla}>
      <KeyboardAvoidingView
        style={styles.pantalla}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.contenido}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Aparecer orden={0} style={styles.encabezado}>
            <Image
              source={require('../../assets/logo.png')}
              style={styles.logo}
              resizeMode="contain"
              accessibilityIgnoresInvertColors
              accessibilityLabel="Logo de SICOBI"
            />
          </Aparecer>

          <Aparecer orden={1} style={styles.encabezado}>
            <Text style={styles.titulo}>SICOBI</Text>
            <Text style={styles.subtitulo}>Control de Bienes</Text>
          </Aparecer>

          <Aparecer orden={2} style={styles.formulario}>
            <CampoTexto
              etiqueta="Usuario o correo"
              value={identificador}
              onChangeText={setIdentificador}
              placeholder="maria.lopez o maria@institucion.gob"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              textContentType="username"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => campoContrasena.current?.focus()}
              editable={!cargando}
            />

            <CampoTexto
              ref={campoContrasena}
              etiqueta="Contraseña"
              value={contrasena}
              onChangeText={setContrasena}
              placeholder="Tu contraseña"
              secureTextEntry={!mostrarContrasena}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={ingresar}
              editable={!cargando}
              accesorio={
                <Pressable
                  onPress={() => setMostrarContrasena((valor) => !valor)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={mostrarContrasena ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  style={styles.mostrar}
                >
                  <Text style={styles.mostrarTexto}>{mostrarContrasena ? 'Ocultar' : 'Mostrar'}</Text>
                </Pressable>
              }
            />

            <MensajeError mensaje={error} />

            <View style={styles.accion}>
              <Boton titulo="Ingresar" onPress={ingresar} cargando={cargando} />
            </View>
          </Aparecer>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  pantalla: {
    flex: 1,
    backgroundColor: colores.fondo,
  },
  contenido: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  encabezado: {
    alignItems: 'center',
  },
  logo: {
    width: 148,
    height: 148,
  },
  titulo: {
    marginTop: 8,
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: 0.5,
    color: colores.azul,
  },
  subtitulo: {
    marginTop: 2,
    fontSize: 16,
    color: colores.textoSuave,
  },
  formulario: {
    marginTop: 32,
    gap: 16,
  },
  mostrar: {
    paddingHorizontal: 14,
    height: '100%',
    justifyContent: 'center',
  },
  mostrarTexto: {
    fontSize: 14,
    fontWeight: '600',
    color: colores.azul,
  },
  accion: {
    marginTop: 8,
  },
});
