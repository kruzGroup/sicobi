import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { Aparecer } from '@/components/aparecer';
import { useDialogo } from '@/components/dialogo';
import { FilaMenu, GrupoMenu } from '@/components/fila-menu';
import { InsigniaRol } from '@/components/insignia';
import { iniciales } from '@/components/tarjeta-usuario';
import { useSesion } from '@/lib/sesion';
import { supabase } from '@/lib/supabase';
import { guardarTemaOscuro, useTemaOscuroHabilitado } from '@/lib/tema';
import { crearEstilos, useColores } from '@/theme';

export default function Menu() {
  const styles = useEstilos();
  const colores = useColores();
  const temaOscuro = useTemaOscuroHabilitado();
  const { perfil, esAdmin, recargarPerfil } = useSesion();
  const { confirmar } = useDialogo();
  const puedeEditar = !!perfil && perfil.activo && perfil.rol !== 'consulta';

  useFocusEffect(
    useCallback(() => {
      recargarPerfil();
    }, [recargarPerfil]),
  );

  const confirmarCierre = async () => {
    const salir = await confirmar({
      titulo: '¿Cerrar sesión?',
      mensaje: '¿Seguro que quieres salir de SICOBI?',
      confirmar: 'Cerrar sesión',
      tono: 'peligro',
      icono: 'log-out-outline',
    });
    if (salir) supabase.auth.signOut();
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

      <Aparecer orden={2}>
        <GrupoMenu titulo="Apariencia">
          <FilaMenu
            icono="moon-outline"
            titulo="Tema oscuro"
            subtitulo={temaOscuro ? 'Sigue el tema del dispositivo' : 'Siempre en tema claro'}
            ultima
            derecha={
              <Switch
                value={temaOscuro}
                onValueChange={guardarTemaOscuro}
                accessibilityLabel="Tema oscuro"
                trackColor={{ false: colores.bordeFuerte, true: colores.primario }}
                thumbColor={colores.sobreColor}
              />
            }
          />
        </GrupoMenu>
      </Aparecer>

      {puedeEditar && (
        <Aparecer orden={3}>
          <GrupoMenu titulo="Inventario">
            <FilaMenu
              icono="clipboard-outline"
              titulo="Levantamiento"
              subtitulo="Verificar los bienes por departamento"
              onPress={() => router.push('/levantamiento')}
            />
            <FilaMenu
              icono="print-outline"
              titulo="Impresora de etiquetas"
              subtitulo="Bluetooth · etiqueta de 2⅛ × 1 in"
              ultima
              onPress={() => router.push('/impresora')}
            />
          </GrupoMenu>
        </Aparecer>
      )}

      {esAdmin && (
        <Aparecer orden={4}>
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

      <Aparecer orden={5}>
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

const useEstilos = crearEstilos((colores) => ({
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
    backgroundColor: colores.primario,
  },
  avatarTexto: {
    fontSize: 17,
    fontWeight: '700',
    color: colores.sobreColor,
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
}));
