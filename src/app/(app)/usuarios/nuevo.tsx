import { router } from 'expo-router';
import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type TextInputInstance,
} from 'react-native';

import { Boton } from '@/components/boton';
import { CampoTexto } from '@/components/campo-texto';
import { useDialogo } from '@/components/dialogo';
import { MensajeError } from '@/components/mensaje-error';
import { SelectorRol } from '@/components/selector-rol';
import { useSesion } from '@/lib/sesion';
import {
  FORMATO_NOMBRE_DE_USUARIO,
  limpiarNombreDeUsuario,
  sugerirNombreDeUsuario,
  type Rol,
} from '@/lib/tipos';
import { generarContrasenaTemporal, gestionarUsuario } from '@/lib/usuarios';
import { crearEstilos } from '@/theme';

export default function NuevoUsuario() {
  const styles = useEstilos();
  const { esSuperadmin } = useSesion();
  const { avisar } = useDialogo();
  const [nombre, setNombre] = useState('');
  const [usuario, setUsuario] = useState('');
  const [usuarioEditado, setUsuarioEditado] = useState(false);
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState(generarContrasenaTemporal);
  const [rol, setRol] = useState<Rol>('usuario');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const campoCorreo = useRef<TextInputInstance>(null);

  const cambiarNombre = (texto: string) => {
    setNombre(texto);
    if (!usuarioEditado) {
      setUsuario(sugerirNombreDeUsuario(texto));
    }
  };

  const crear = async () => {
    if (!nombre.trim() || !correo.trim() || !usuario) {
      setError('Escribe el nombre, el nombre de usuario y el correo.');
      return;
    }
    if (!FORMATO_NOMBRE_DE_USUARIO.test(usuario)) {
      setError('El nombre de usuario debe tener de 3 a 30 caracteres: letras, números, punto o guion bajo.');
      return;
    }
    if (contrasena.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }

    setError(null);
    setGuardando(true);

    try {
      await gestionarUsuario({
        accion: 'crear',
        nombre: nombre.trim(),
        correo: correo.trim(),
        usuario,
        contrasena,
        rol,
      });

      avisar({
        titulo: 'Usuario creado',
        mensaje: `Entrégale estos datos a ${nombre.trim()}:\n\nUsuario: ${usuario}\nCorreo: ${correo.trim().toLowerCase()}\nContraseña: ${contrasena}\n\nPuede entrar con el usuario o con el correo, y cambiar la contraseña en Menú → Mi perfil.`,
        tono: 'exito',
        icono: 'person-add-outline',
      }).then(() => router.back());
    } catch (excepcion) {
      setError((excepcion as Error).message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.pantalla}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 60 : 0}
    >
      <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled">
        <View style={styles.tarjeta}>
          <CampoTexto
            etiqueta="Nombre completo"
            value={nombre}
            onChangeText={cambiarNombre}
            placeholder="Ej. María López"
            autoCapitalize="words"
            autoComplete="off"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => campoCorreo.current?.focus()}
            editable={!guardando}
          />
          <CampoTexto
            etiqueta="Nombre de usuario"
            value={usuario}
            onChangeText={(texto) => {
              setUsuarioEditado(true);
              setUsuario(limpiarNombreDeUsuario(texto));
            }}
            placeholder="maria.lopez"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            textContentType="none"
            editable={!guardando}
          />
          <CampoTexto
            ref={campoCorreo}
            etiqueta="Correo"
            value={correo}
            onChangeText={setCorreo}
            placeholder="nombre@institucion.gob"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            textContentType="none"
            editable={!guardando}
          />
          <CampoTexto
            etiqueta="Contraseña temporal"
            value={contrasena}
            onChangeText={setContrasena}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            textContentType="none"
            editable={!guardando}
            accesorio={
              <Pressable
                onPress={() => setContrasena(generarContrasenaTemporal())}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Generar otra contraseña"
                style={styles.generar}
              >
                <Text style={styles.generarTexto}>Generar</Text>
              </Pressable>
            }
          />
        </View>

        <View style={styles.seccion}>
          <Text style={styles.tituloSeccion}>ROL</Text>
          <SelectorRol
            valor={rol}
            onCambiar={setRol}
            deshabilitado={guardando}
            incluirSuperadmin={esSuperadmin}
          />
        </View>

        <MensajeError mensaje={error} />
        <Boton titulo="Crear usuario" onPress={crear} cargando={guardando} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const useEstilos = crearEstilos((colores) => ({
  pantalla: {
    flex: 1,
  },
  contenido: {
    padding: 16,
    gap: 20,
  },
  tarjeta: {
    gap: 16,
    padding: 16,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colores.borde,
    backgroundColor: colores.fondo,
  },
  seccion: {
    gap: 8,
  },
  tituloSeccion: {
    marginLeft: 4,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.4,
    color: colores.textoSuave,
  },
  generar: {
    paddingHorizontal: 14,
    height: '100%',
    justifyContent: 'center',
  },
  generarTexto: {
    fontSize: 14,
    fontWeight: '600',
    color: colores.azul,
  },
}));
