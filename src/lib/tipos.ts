export type Rol = 'superadmin' | 'admin' | 'usuario' | 'consulta';

export type Perfil = {
  id: string;
  nombre: string;
  correo: string;
  usuario: string;
  rol: Rol;
  activo: boolean;
};

export type Parametro = {
  clave: string;
  etiqueta: string;
  valor: string;
  descripcion: string | null;
  orden: number;
};

/** Columnas de `perfiles` que usa la app. */
export const COLUMNAS_PERFIL = 'id, nombre, correo, usuario, rol, activo';

export const ROLES: { valor: Rol; etiqueta: string; descripcion: string }[] = [
  {
    valor: 'superadmin',
    etiqueta: 'Superadmin',
    descripcion: 'Todo lo del administrador y, además, gestiona a otros superadmin.',
  },
  { valor: 'admin', etiqueta: 'Administrador', descripcion: 'Acceso total, incluidos usuarios y parámetros.' },
  { valor: 'usuario', etiqueta: 'Usuario', descripcion: 'Puede registrar, editar y verificar bienes.' },
  { valor: 'consulta', etiqueta: 'Consulta', descripcion: 'Solo puede ver la información.' },
];

export function etiquetaDeRol(rol: Rol): string {
  return ROLES.find((opcion) => opcion.valor === rol)?.etiqueta ?? rol;
}

export function esRolAdministrativo(rol: Rol | undefined): boolean {
  return rol === 'superadmin' || rol === 'admin';
}

/** Mismo formato que valida la base de datos. */
export const FORMATO_NOMBRE_DE_USUARIO = /^[a-z0-9][a-z0-9._]{2,29}$/;

/** Sugiere un nombre de usuario: "María Fernanda López" → "maria.lopez". */
export function sugerirNombreDeUsuario(nombre: string): string {
  const partes = nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, '')
    .split(' ')
    .filter(Boolean);

  if (partes.length === 0) {
    return '';
  }

  const apellido = partes.length >= 3 ? partes[2] : partes[1];
  return (apellido ? `${partes[0]}.${apellido}` : partes[0]).slice(0, 30);
}

/** Limpia lo que se escribe en el campo de nombre de usuario. */
export function limpiarNombreDeUsuario(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '')
    .slice(0, 30);
}
