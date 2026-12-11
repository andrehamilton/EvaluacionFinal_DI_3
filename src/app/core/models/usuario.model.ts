export type RolUsuario = 'admin' | 'profesor' | 'estudiante';

export interface Usuario {
  id: number | string;
  nombre: string;
  email: string;
  rol: RolUsuario;
  activo?: boolean;
  aulaId?: number | null;
}

export type CrearUsuario = Omit<Usuario, 'id'> & { password?: string };
export type ActualizarUsuario = Partial<CrearUsuario>;
