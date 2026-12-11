import { RolUsuario } from './usuario.model';

export interface PerfilUsuario {
  id: number;
  nombre: string;
  email: string;
  correoPersonal: string | null;
  edad: number | null;
  rol: RolUsuario;
  aulas: { id: number; nombre: string; nivel: string; tutor: string | null }[];
}

export type ActualizarPerfil = Pick<PerfilUsuario, 'nombre' | 'correoPersonal' | 'edad'>;
