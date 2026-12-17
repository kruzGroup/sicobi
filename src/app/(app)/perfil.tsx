import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Boton } from '@/components/boton';
import { CampoTexto } from '@/components/campo-texto';
import { useDialogo } from '@/components/dialogo';
import { FilaMenu, GrupoMenu } from '@/components/fila-menu';
import { InsigniaRol } from '@/components/insignia';
import { MensajeError } from '@/components/mensaje-error';
import { useSesion } from '@/lib/sesion';
import { supabase } from '@/lib/supabase';
import { crearEstilos } from '@/theme';

export default function MiPerfil() {
  const styles = useEstilos();
  const { perfil } = useSesion();
  const { exito } = useDialogo();
  const [nueva, setNueva] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cambiarContrasena = async () => {
    if (nueva.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (nueva !== confirmacion) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setError(null);
    setGuardando(true);
    const { error: errorAlGuardar } = await supabase.auth.updateUser({ password: nueva });
    setGuardando(false);

    if (errorAlGuardar) {
      setError(
        errorAlGuardar.code === 'same_password'
          ? 'La nueva contraseña debe ser distinta de la actual.'
          : 'No se pudo cambiar la contraseña. Inténtalo de nuevo.',
      );
      return;
    }

    setNueva('');
    setConfirmacion('');
    exito({ titulo: 'Contraseña cambiada', mensaje: 'Úsala la próxima vez que entres a SICOBI.' });
  };

  if (!perfil) {
    return null;
  }

  return (
    <KeyboardAvoidingView
      style={styles.pantalla}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
    >
      <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled">
        <GrupoMenu titulo="Datos">
          <FilaMenu titulo="Nombre" subtitulo={perfil.nombre} />
          <FilaMenu titulo="Usuario" subtitulo={`@${perfil.usuario}`} />
          <FilaMenu titulo="Correo" subtitulo={perfil.correo} />
          <FilaMenu titulo="Rol" derecha={<InsigniaRol rol={perfil.rol} />} ultima />
        </GrupoMenu>

        <View style={styles.seccion}>
          <Text style={styles.tituloSeccion}>CAMBIAR CONTRASEÑA</Text>
          <View style={styles.tarjeta}>
            <CampoTexto
              etiqueta="Nueva contraseña"
              value={nueva}
              onChangeText={setNueva}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              placeholder="Mínimo 8 caracteres"
              editable={!guardando}
            />
            <CampoTexto
              etiqueta="Confirmar contraseña"
              value={confirmacion}
              onChangeText={setConfirmacion}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="done"
              onSubmitEditing={cambiarContrasena}
              editable={!guardando}
            />
            <MensajeError mensaje={error} />
            <Boton titulo="Cambiar contraseña" onPress={cambiarContrasena} cargando={guardando} />
          </View>
        </View>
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
    gap: 24,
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
  tarjeta: {
    gap: 16,
    padding: 16,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colores.borde,
    backgroundColor: colores.fondo,
  },
}));
