import { RolUsuario } from './usuario.model';

export interface PerfilUsuario {
  id: number;
  nombre: string;
  email: string;
  correoPersonal: string | null;
  edad: number | null;
  fechaNacimiento?: string | null;
  rol: RolUsuario;
  aulas: { id: number; nombre: string; nivel: string; tutor: string | null }[];
}

export type ActualizarPerfil = Partial<Pick<PerfilUsuario, 'nombre' | 'correoPersonal' | 'edad'>> & { fechaNacimiento?: string | null };
