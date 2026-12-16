import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Aparecer } from '@/components/aparecer';
import { FilaMenu, GrupoMenu } from '@/components/fila-menu';
import { InsigniaRol } from '@/components/insignia';
import { iniciales } from '@/components/tarjeta-usuario';
import { useSesion } from '@/lib/sesion';
import { supabase } from '@/lib/supabase';
import { colores } from '@/theme';

export default function Menu() {
  const { perfil, esAdmin, recargarPerfil } = useSesion();
  const puedeEditar = !!perfil && perfil.activo && perfil.rol !== 'consulta';

  useFocusEffect(
    useCallback(() => {
      recargarPerfil();
    }, [recargarPerfil]),
  );

  const confirmarCierre = () => {
    Alert.alert('Cerrar sesión', '¿Seguro que quieres salir de SICOBI?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Cerrar sesión', style: 'destructive', onPress: () => supabase.auth.signOut() },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={styles.contenido}>
      {perfil && (
        <Aparecer orden={0} style={styles.cabecera}>
          <View style={styles.avatar}>
            <Text style={styles.avatarTexto}>{iniciales(perfil.nombre)}</Text>
          </View>
          <View style={styles.datos}>
            <Text style={styles.nombre} numberOfLines={1}>
              {perfil.nombre}
            </Text>
            <Text style={styles.correo} numberOfLines={1}>
              @{perfil.usuario}
            </Text>
          </View>
          <InsigniaRol rol={perfil.rol} />
        </Aparecer>
      )}

      <Aparecer orden={1}>
        <GrupoMenu titulo="Cuenta">
          <FilaMenu
            icono="person-outline"
            titulo="Mi perfil"
            subtitulo="Tus datos y tu contraseña"
            ultima
            onPress={() => router.push('/perfil')}
          />
        </GrupoMenu>
      </Aparecer>

      {puedeEditar && (
        <Aparecer orden={2}>
          <GrupoMenu titulo="Inventario">
            <FilaMenu
              icono="print-outline"
              titulo="Impresora de etiquetas"
              subtitulo="Bluetooth · etiqueta de 50 × 25 mm"
              ultima
              onPress={() => router.push('/impresora')}
            />
          </GrupoMenu>
        </Aparecer>
      )}

      {esAdmin && (
        <Aparecer orden={3}>
          <GrupoMenu titulo="Administración">
            <FilaMenu
              icono="people-outline"
              titulo="Usuarios"
              subtitulo="Altas, roles y accesos"
              onPress={() => router.push('/usuarios')}
            />
            <FilaMenu
              icono="options-outline"
              titulo="Parámetros"
              subtitulo="Configuración general del sistema"
              ultima
              onPress={() => router.push('/parametros')}
            />
          </GrupoMenu>
        </Aparecer>
      )}

      <Aparecer orden={4}>
        <GrupoMenu>
          <FilaMenu
            icono="log-out-outline"
            titulo="Cerrar sesión"
            peligro
            ultima
            onPress={confirmarCierre}
          />
        </GrupoMenu>
      </Aparecer>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  contenido: {
    padding: 16,
    gap: 24,
  },
  cabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colores.borde,
    backgroundColor: colores.fondo,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colores.azul,
  },
  avatarTexto: {
    fontSize: 17,
    fontWeight: '700',
    color: colores.fondo,
  },
  datos: {
    flex: 1,
    gap: 2,
  },
  nombre: {
    fontSize: 17,
    fontWeight: '600',
    color: colores.texto,
  },
  correo: {
    fontSize: 14,
    color: colores.textoSuave,
  },
});
