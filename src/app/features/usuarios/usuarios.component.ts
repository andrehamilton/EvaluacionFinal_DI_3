import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { UsuariosService } from '../../core/services/usuarios.service';
import { Usuario } from '../../core/models/usuario.model';
import { RolUsuarioPipe } from '../../shared/pipes/rol-usuario.pipe';

@Component({
  selector: 'app-usuarios',
  standalone: true,
  imports: [FormsModule, RolUsuarioPipe],
  templateUrl: './usuarios.component.html',
  styleUrl: './usuarios.component.css',
})
export class UsuariosComponent {
  private readonly api = inject(UsuariosService);
  readonly usuarios = signal<Usuario[]>([]);
  readonly cargando = signal(true);
  readonly modal = signal(false);
  readonly seleccionado = signal<Usuario | null>(null);
  readonly error = signal('');
  busqueda = '';
  formulario: any = { nombre: '', email: '', password: '', rol: 'estudiante', activo: true };
  constructor() {
    this.cargar();
  }
  filtrados() {
    const q = this.busqueda.toLowerCase();
    return this.usuarios().filter(
      (u) => u.nombre.toLowerCase().includes(q) || u.email.toLowerCase().includes(q),
    );
  }
  cargar() {
    this.cargando.set(true);
    this.api.obtenerTodos().subscribe({
      next: (d) => {
        this.usuarios.set(d);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set('No se pudo cargar la informacion. Comprueba que la API este activa.');
        this.cargando.set(false);
      },
    });
  }
  nuevo() {
    this.seleccionado.set(null);
    this.formulario = { nombre: '', email: '', password: '', rol: 'estudiante', activo: true };
    this.modal.set(true);
  }
  editar(u: Usuario) {
    this.seleccionado.set(u);
    this.formulario = { ...u };
    this.modal.set(true);
  }
  guardar() {
    const u = this.seleccionado();
    const data = { ...this.formulario };
    if (!data.password) delete data.password;
    const req = u ? this.api.actualizar(u.id, data) : this.api.crear(data);
    req.subscribe({
      next: () => {
        this.modal.set(false);
        this.cargar();
      },
      error: () => this.error.set('No se pudo guardar el usuario. Verifica la API y tus permisos.'),
    });
  }
  eliminar(u: Usuario) {
    if (confirm(`Eliminar a ${u.nombre}?`))
      this.api.eliminar(u.id).subscribe({
        next: () => this.cargar(),
        error: () => this.error.set('No se pudo eliminar el usuario.'),
      });
  }
}
