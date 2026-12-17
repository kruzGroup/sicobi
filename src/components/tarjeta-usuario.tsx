import { Text, View } from 'react-native';

import { InsigniaRol } from '@/components/insignia';
import { Presionable } from '@/components/presionable';
import type { Perfil, Rol } from '@/lib/tipos';
import { etiquetaDeRol } from '@/lib/tipos';
import { crearEstilos, useColores, type Colores } from '@/theme';

/** Avatar lleno con iniciales blancas; el de consulta y el inactivo siguen el tema. */
function colorDeAvatar(rol: Rol, colores: Colores): { fondo: string; texto: string } {
  switch (rol) {
    case 'superadmin':
      return { fondo: '#5b2ea6', texto: '#ffffff' };
    case 'admin':
      return { fondo: colores.primario, texto: colores.sobreColor };
    case 'usuario':
      return { fondo: '#0f7a4e', texto: '#ffffff' };
    case 'consulta':
      return { fondo: colores.naranjaFondo, texto: colores.naranjaTexto };
  }
}

export function iniciales(nombre: string): string {
  return nombre
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0]?.toUpperCase())
    .join('');
}

/** "María Fernanda López García" → "María López". */
function nombreCorto(nombre: string): string {
  const partes = nombre.split(' ').filter(Boolean);
  return partes.length >= 3 ? `${partes[0]} ${partes[2]}` : nombre;
}

type Props = {
  usuario: Perfil;
  onPress: () => void;
};

/**
 * Tarjeta de usuario para la cuadrícula: avatar con iniciales en el color
 * del rol, punto de estado, nombre corto y rol.
 */
export function TarjetaUsuario({ usuario, onPress }: Props) {
  const styles = useEstilos();
  const colores = useColores();
  const avatar = usuario.activo
    ? colorDeAvatar(usuario.rol, colores)
    : { fondo: colores.grisFondo, texto: colores.textoMedio };
  const estado = usuario.activo ? 'Activo' : 'Inactivo';

  return (
    <Presionable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${usuario.nombre}, usuario ${usuario.usuario}, ${etiquetaDeRol(usuario.rol)}, ${estado}`}
      style={styles.tarjeta}
    >
      <View>
        <View style={[styles.avatar, { backgroundColor: avatar.fondo }, !usuario.activo && styles.atenuado]}>
          <Text style={[styles.iniciales, { color: avatar.texto }]}>{iniciales(usuario.nombre)}</Text>
        </View>
        <View
          style={[
            styles.punto,
            { backgroundColor: usuario.activo ? '#16a34a' : '#94a3b8' },
          ]}
        />
      </View>

      <View style={styles.textos}>
        <Text style={[styles.nombre, !usuario.activo && styles.atenuado]} numberOfLines={1}>
          {nombreCorto(usuario.nombre)}
        </Text>
        <Text style={styles.estado} numberOfLines={1}>
          @{usuario.usuario}
        </Text>
      </View>

      <InsigniaRol rol={usuario.rol} apagada={!usuario.activo} />
    </Presionable>
  );
}

const useEstilos = crearEstilos((colores) => ({
  tarjeta: {
    alignItems: 'center',
    gap: 10,
    paddingTop: 20,
    paddingBottom: 16,
    paddingHorizontal: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colores.bordeSuave,
    backgroundColor: colores.fondo,
    shadowColor: colores.sombra,
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iniciales: {
    fontSize: 20,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  punto: {
    position: 'absolute',
    right: 1,
    bottom: 1,
    width: 15,
    height: 15,
    borderRadius: 8,
    borderWidth: 2.5,
    borderColor: colores.fondo,
  },
  textos: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: 2,
  },
  nombre: {
    fontSize: 15,
    fontWeight: '600',
    color: colores.texto,
  },
  estado: {
    fontSize: 12,
    color: colores.textoSuave,
  },
  atenuado: {
    opacity: 0.6,
  },
}));
