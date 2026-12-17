import Ionicons from '@expo/vector-icons/Ionicons';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  type TextInputInstance,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Aparecer } from '@/components/aparecer';
import { Boton } from '@/components/boton';
import { CampoTexto } from '@/components/campo-texto';
import { MensajeError } from '@/components/mensaje-error';
import { iniciarSesion, mensajeDeErrorDeLogin } from '@/lib/autenticacion';
import { useReducirMovimiento } from '@/lib/use-reducir-movimiento';
import { crearEstilos, movimiento, useColores } from '@/theme';

/** Sobre el panel azul va siempre el logo blanco. */
const LOGO_BLANCO = require('../../assets/logo-blanco.png');

export default function Login() {
  const styles = useEstilos();
  const colores = useColores();
  const { top, bottom } = useSafeAreaInsets();
  const reducirMovimiento = useReducirMovimiento();
  // La hoja del formulario sube 24 px al abrir la pantalla.
  const [hoja] = useState(() => new Animated.Value(0));
  const subidaHoja = hoja.interpolate({ inputRange: [0, 1], outputRange: [reducirMovimiento ? 0 : 24, 0] });

  useEffect(() => {
    Animated.timing(hoja, {
      toValue: 1,
      duration: movimiento.hoja,
      easing: movimiento.easeHoja,
      useNativeDriver: true,
    }).start();
  }, [hoja]);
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
    <View style={styles.pantalla}>
      {/* Iconos claros sobre el panel azul, en los dos temas. */}
      <StatusBar style="light" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.contenido}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <View style={[styles.panel, { paddingTop: top + 32 }]}>
            <Aparecer orden={0}>
              <Image
                source={LOGO_BLANCO}
                style={styles.logo}
                resizeMode="contain"
                accessibilityIgnoresInvertColors
                accessibilityLabel="Logo de SICOBI"
              />
            </Aparecer>
          </View>

          <Animated.View
            style={[styles.hoja, { paddingBottom: bottom + 32, transform: [{ translateY: subidaHoja }] }]}
          >
            <Aparecer orden={1} style={styles.formulario}>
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
                    <Ionicons
                      name={mostrarContrasena ? 'eye-off-outline' : 'eye-outline'}
                      size={22}
                      color={colores.textoSuave}
                    />
                  </Pressable>
                }
              />

              <MensajeError mensaje={error} />

              <View style={styles.accion}>
                <Boton titulo="Ingresar" onPress={ingresar} cargando={cargando} />
              </View>
            </Aparecer>

            <Aparecer orden={2}>
              <Text style={styles.ayuda}>¿Olvidaste tu contraseña? Pídele a un administrador que la restablezca.</Text>
            </Aparecer>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const useEstilos = crearEstilos((colores) => ({
  pantalla: {
    flex: 1,
    backgroundColor: colores.marca,
  },
  flex: {
    flex: 1,
  },
  contenido: {
    flexGrow: 1,
  },
  panel: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingBottom: 32,
  },
  logo: {
    width: 196,
    height: 196,
  },
  hoja: {
    gap: 24,
    paddingTop: 28,
    paddingHorizontal: 24,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: colores.fondo,
  },
  formulario: {
    gap: 16,
  },
  mostrar: {
    width: 48,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  accion: {
    marginTop: 8,
  },
  ayuda: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    color: colores.textoSuave,
  },
}));
