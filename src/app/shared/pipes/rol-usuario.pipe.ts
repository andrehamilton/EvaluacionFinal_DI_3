import { Pipe, PipeTransform } from '@angular/core';
import { RolUsuario } from '../../core/models/usuario.model';

@Pipe({ name: 'rolUsuario', standalone: true })
export class RolUsuarioPipe implements PipeTransform {
  transform(rol: RolUsuario | string | null | undefined): string {
    switch (rol) {
      case 'admin': return 'Administrador';
      case 'profesor': return 'Docente';
      case 'estudiante': return 'Estudiante';
      default: return rol || 'Usuario';
    }
  }
}
