import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CursosService } from '../../core/services/cursos.service';
import { UsuariosService } from '../../core/services/usuarios.service';
import { Curso } from '../../core/models/curso.model';
import { Usuario } from '../../core/models/usuario.model';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css',
})
export class DashboardComponent {
  private readonly cursosApi = inject(CursosService);
  private readonly usuariosApi = inject(UsuariosService);
  private readonly auth = inject(AuthService);
  esAdmin(): boolean { return this.auth.tieneRol(['admin']); }
  readonly cursos = signal<Curso[]>([]);
  readonly usuarios = signal<Usuario[]>([]);
  readonly activos = () => this.cursos().filter((c) => c.estado !== 'inactivo').length;
  constructor() {
    this.cursosApi
      .obtenerTodos()
      .subscribe({ next: (data) => this.cursos.set(data), error: () => {} });
    this.usuariosApi
      .obtenerTodos()
      .subscribe({ next: (data) => this.usuarios.set(data), error: () => {} });
  }
}
