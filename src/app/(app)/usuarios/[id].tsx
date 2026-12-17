import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Boton } from '@/components/boton';
import { CampoTexto } from '@/components/campo-texto';
import { FilaMenu, GrupoMenu } from '@/components/fila-menu';
import { Insignia } from '@/components/insignia';
import { MensajeError } from '@/components/mensaje-error';
import { SelectorRol } from '@/components/selector-rol';
import { useSesion } from '@/lib/sesion';
import { supabase } from '@/lib/supabase';
import {
  COLUMNAS_PERFIL,
  FORMATO_NOMBRE_DE_USUARIO,
  limpiarNombreDeUsuario,
  type Perfil,
  type Rol,
} from '@/lib/tipos';
import { generarContrasenaTemporal, gestionarUsuario } from '@/lib/usuarios';
import { crearEstilos, useColores } from '@/theme';

export default function DetalleUsuario() {
  const styles = useEstilos();
  const colores = useColores();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { perfil: miPerfil, esSuperadmin, recargarPerfil } = useSesion();
  const esUnoMismo = miPerfil?.id === id;

  const [usuario, setUsuario] = useState<Perfil | null>(null);
  const [nombre, setNombre] = useState('');
  const [nombreDeUsuario, setNombreDeUsuario] = useState('');
  const [rol, setRol] = useState<Rol>('usuario');
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    const { data } = await supabase
      .from('perfiles')
      .select(COLUMNAS_PERFIL)
      .eq('id', id)
      .maybeSingle();

    setUsuario(data);
    if (data) {
      setNombre(data.nombre);
      setNombreDeUsuario(data.usuario);
      setRol(data.rol);
    }
    setCargando(false);
  }, [id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  if (cargando) {
    return <ActivityIndicator color={colores.azul} style={styles.cargando} />;
  }

  if (!usuario) {
    return <Text style={styles.noEncontrado}>Este usuario no existe.</Text>;
  }

  // Solo un superadmin puede modificar a otro superadmin.
  const protegido = usuario.rol === 'superadmin' && !esSuperadmin;
  const cambioUsuario = nombreDeUsuario !== usuario.usuario;
  const hayCambios = nombre.trim() !== usuario.nombre || cambioUsuario || rol !== usuario.rol;

  const guardar = async () => {
    if (!nombre.trim()) {
      setError('El nombre no puede quedar vacío.');
      return;
    }
    if (!FORMATO_NOMBRE_DE_USUARIO.test(nombreDeUsuario)) {
      setError('El nombre de usuario debe tener de 3 a 30 caracteres: letras, números, punto o guion bajo.');
      return;
    }

    setError(null);
    setGuardando(true);
    try {
      await gestionarUsuario({
        accion: 'actualizar',
        id: usuario.id,
        nombre: nombre.trim(),
        rol,
        ...(cambioUsuario ? { usuario: nombreDeUsuario } : {}),
      });
      await cargar();
      if (esUnoMismo) {
        await recargarPerfil();
      }
    } catch (excepcion) {
      setError((excepcion as Error).message);
    } finally {
      setGuardando(false);
    }
  };

  const restablecerContrasena = () => {
    const nueva = generarContrasenaTemporal();

    Alert.alert(
      'Restablecer contraseña',
      `Se asignará una contraseña temporal nueva a ${usuario.nombre}. La actual dejará de funcionar.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Restablecer',
          onPress: async () => {
            setOcupado(true);
            try {
              await gestionarUsuario({ accion: 'restablecer_contrasena', id: usuario.id, contrasena: nueva });
              Alert.alert(
                'Contraseña restablecida',
                `Entrégale a ${usuario.nombre} su nueva contraseña:\n\n${nueva}`,
              );
            } catch (excepcion) {
              setError((excepcion as Error).message);
            } finally {
              setOcupado(false);
            }
          },
        },
      ],
    );
  };

  const cambiarEstado = () => {
    const activar = !usuario.activo;

    Alert.alert(
      activar ? 'Activar usuario' : 'Desactivar usuario',
      activar
        ? `${usuario.nombre} podrá volver a entrar a SICOBI.`
        : `${usuario.nombre} no podrá entrar ni ver información hasta que lo actives de nuevo.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: activar ? 'Activar' : 'Desactivar',
          style: activar ? 'default' : 'destructive',
          onPress: async () => {
            setOcupado(true);
            try {
              await gestionarUsuario({ accion: 'cambiar_estado', id: usuario.id, activo: activar });
              await cargar();
            } catch (excepcion) {
              setError((excepcion as Error).message);
            } finally {
              setOcupado(false);
            }
          },
        },
      ],
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.pantalla}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
    >
      <Stack.Screen options={{ title: usuario.nombre }} />

      <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled">
        <View style={styles.encabezado}>
          <Text style={styles.correo}>{usuario.correo}</Text>
          {usuario.activo ? <Insignia texto="Activo" tono="verde" /> : <Insignia texto="Inactivo" tono="gris" />}
        </View>

        {protegido && (
          <Text style={styles.aviso}>
            Este usuario es superadmin. Solo otro superadmin puede modificarlo.
          </Text>
        )}

        <View style={styles.tarjeta}>
          <CampoTexto
            etiqueta="Nombre completo"
            value={nombre}
            onChangeText={setNombre}
            autoCapitalize="words"
            editable={!guardando && !protegido}
          />
          <CampoTexto
            etiqueta="Nombre de usuario"
            value={nombreDeUsuario}
            onChangeText={(texto) => setNombreDeUsuario(limpiarNombreDeUsuario(texto))}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            textContentType="none"
            editable={!guardando && !protegido}
          />
        </View>

        <View style={styles.seccion}>
          <Text style={styles.tituloSeccion}>ROL</Text>
          <SelectorRol
            valor={rol}
            onCambiar={setRol}
            deshabilitado={guardando || esUnoMismo || protegido}
            incluirSuperadmin={esSuperadmin}
          />
          {esUnoMismo && <Text style={styles.nota}>No puedes cambiar tu propio rol.</Text>}
        </View>

        <MensajeError mensaje={error} />

        {hayCambios && !protegido && (
          <Boton titulo="Guardar cambios" onPress={guardar} cargando={guardando} />
        )}

        {!protegido && (
          <GrupoMenu titulo="Acceso">
            <FilaMenu
              icono="key-outline"
              titulo="Restablecer contraseña"
              subtitulo="Genera una contraseña temporal nueva"
              ultima={esUnoMismo}
              onPress={ocupado ? undefined : restablecerContrasena}
            />
            {!esUnoMismo && (
              <FilaMenu
                icono={usuario.activo ? 'ban-outline' : 'checkmark-circle-outline'}
                titulo={usuario.activo ? 'Desactivar usuario' : 'Activar usuario'}
                peligro={usuario.activo}
                ultima
                onPress={ocupado ? undefined : cambiarEstado}
              />
            )}
          </GrupoMenu>
        )}

        {ocupado && <ActivityIndicator color={colores.azul} />}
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
  cargando: {
    marginTop: 48,
  },
  noEncontrado: {
    marginTop: 48,
    textAlign: 'center',
    fontSize: 15,
    color: colores.textoSuave,
  },
  encabezado: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 4,
  },
  correo: {
    flex: 1,
    fontSize: 15,
    color: colores.textoSuave,
  },
  aviso: {
    padding: 12,
    borderRadius: 12,
    fontSize: 14,
    lineHeight: 20,
    color: colores.moradoTexto,
    backgroundColor: colores.moradoFondo,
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
  nota: {
    marginLeft: 4,
    fontSize: 13,
    color: colores.textoSuave,
  },
}));
