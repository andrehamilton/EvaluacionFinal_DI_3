import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CursosService } from '../../core/services/cursos.service';
import { AuthService } from '../../core/services/auth.service';
import { Curso } from '../../core/models/curso.model';
import { Usuario } from '../../core/models/usuario.model';
import { UsuariosService } from '../../core/services/usuarios.service';

@Component({
  selector: 'app-cursos',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './cursos.component.html',
  styleUrl: './cursos.component.css',
})
export class CursosComponent {
  private readonly api = inject(CursosService);
  private readonly auth = inject(AuthService);
  private readonly usuariosApi = inject(UsuariosService);
  esAdmin(): boolean { return this.auth.tieneRol(['admin']); }
  readonly cursos = signal<Curso[]>([]);
  readonly docentes = signal<Usuario[]>([]);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly modal = signal(false);
  readonly seleccionado = signal<Curso | null>(null);
  busqueda = '';
  formulario: { nombre: string; descripcion: string; profesorId: number | null; estado: 'activo' | 'inactivo' } = { nombre: '', descripcion: '', profesorId: null, estado: 'activo' };
  constructor() {
    this.cargar();
    this.usuariosApi.obtenerTodos().subscribe({
      next: (usuarios) => this.docentes.set(usuarios.filter((usuario) => usuario.rol === 'profesor' && usuario.activo !== false)),
      error: () => this.error.set('No se pudieron cargar los docentes disponibles.'),
    });
  }
  filtrados() {
    const q = this.busqueda.toLowerCase();
    return this.cursos().filter(
      (c) => c.nombre.toLowerCase().includes(q) || (c.profesor || '').toLowerCase().includes(q),
    );
  }
  cargar() {
    this.cargando.set(true);
    this.api.obtenerTodos().subscribe({
      next: (d) => {
        this.cursos.set(d);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set('No se pudo cargar la información. Comprueba que la API esté activa.');
        this.cargando.set(false);
      },
    });
  }
  nuevo() {
    if (!this.esAdmin()) return;
    this.seleccionado.set(null);
    this.formulario = { nombre: '', descripcion: '', profesorId: null, estado: 'activo' };
    this.modal.set(true);
  }
  editar(c: Curso) {
    if (!this.esAdmin()) return;
    this.seleccionado.set(c);
    this.formulario = { nombre: c.nombre, descripcion: c.descripcion || '', profesorId: c.profesorId == null ? null : Number(c.profesorId), estado: c.estado || 'activo' };
    this.modal.set(true);
  }
  guardar() {
    if (!this.esAdmin()) return;
    const actual = this.seleccionado();
    const req = actual
      ? this.api.actualizar(actual.id, this.formulario)
      : this.api.crear(this.formulario);
    req.subscribe({
      next: () => {
        this.modal.set(false);
        this.cargar();
      },
      error: () => this.error.set('No se pudo guardar el curso. Verifica la API y tus permisos.'),
    });
  }
  eliminar(c: Curso) {
    if (!this.esAdmin()) return;
    if (confirm(`¿Eliminar el curso «${c.nombre}»?`))
      this.api
        .eliminar(c.id)
        .subscribe({
          next: () => this.cargar(),
          error: () => this.error.set('No se pudo eliminar el curso.'),
        });
  }
}
