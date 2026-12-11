import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CursosService } from '../../core/services/cursos.service';
import { Curso } from '../../core/models/curso.model';

@Component({
  selector: 'app-cursos',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './cursos.component.html',
  styleUrl: './cursos.component.css',
})
export class CursosComponent {
  private readonly api = inject(CursosService);
  readonly cursos = signal<Curso[]>([]);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly modal = signal(false);
  readonly seleccionado = signal<Curso | null>(null);
  busqueda = '';
  formulario: any = { nombre: '', descripcion: '', profesor: '', estado: 'activo' };
  constructor() {
    this.cargar();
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
    this.seleccionado.set(null);
    this.formulario = { nombre: '', descripcion: '', profesor: '', estado: 'activo' };
    this.modal.set(true);
  }
  editar(c: Curso) {
    this.seleccionado.set(c);
    this.formulario = { ...c };
    this.modal.set(true);
  }
  guardar() {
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
    if (confirm(`¿Eliminar el curso «${c.nombre}»?`))
      this.api
        .eliminar(c.id)
        .subscribe({
          next: () => this.cargar(),
          error: () => this.error.set('No se pudo eliminar el curso.'),
        });
  }
}
