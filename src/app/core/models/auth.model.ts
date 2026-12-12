import { RolUsuario, Usuario } from './usuario.model';

export interface CredencialesLogin {
  email: string;
  password: string;
}

export interface DatosRegistro extends CredencialesLogin {
  nombre: string;
  apellido: string;
}

export interface RespuestaLogin {
  token: string;
  usuario: Usuario;
}

export interface UsuarioToken {
  sub?: string | number;
  id?: string | number;
  email?: string;
  nombre?: string;
  rol?: RolUsuario;
  exp?: number;
  correoPersonal?: string | null;
  edad?: number | null;
  fechaNacimiento?: string | null;
}
