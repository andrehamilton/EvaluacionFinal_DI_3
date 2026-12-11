import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AulasService } from '../../core/services/aulas.service';
import { UsuariosService } from '../../core/services/usuarios.service';
import { AuthService } from '../../core/services/auth.service';
import { Aula, AulaDetalle, ComponenteNota, NotasAlumno } from '../../core/models/aula.model';
import { Usuario } from '../../core/models/usuario.model';

@Component({
  selector: 'app-aulas',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './aulas.component.html',
  styleUrl: './aulas.component.css',
})
export class AulasComponent {
  private readonly api = inject(AulasService);
  private readonly usuariosApi = inject(UsuariosService);
  private readonly auth = inject(AuthService);
  readonly aulas = signal<Aula[]>([]);
  readonly aulaActiva = signal<AulaDetalle | null>(null);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly modal = signal(false);
  readonly seleccionado = signal<Aula | null>(null);
  readonly docentes = signal<Usuario[]>([]);
  readonly estudiantes = signal<Usuario[]>([]);
  readonly alumnoSeleccionado = signal<{ id: number; nombre: string } | null>(null);
  readonly notas = signal<NotasAlumno[]>([]);
  readonly tiposNota: { key: ComponenteNota; label: string }[] = [
    { key: 'practicas', label: 'Prácticas calificadas' },
    { key: 'nota', label: 'Evaluación bimestral' },
  ];
  formulario: { nombre: string; nivel: string; tutorId: number | null } = {
    nombre: '',
    nivel: '',
    tutorId: null,
  };
  alumnosSeleccionados: number[] = [];

  constructor() {
    this.cargar();
    this.usuariosApi.obtenerTodos().subscribe({
      next: (usuarios) => {
        this.docentes.set(usuarios.filter((u) => u.rol === 'profesor' && u.activo !== false));
        this.estudiantes.set(usuarios.filter((u) => u.rol === 'estudiante' && u.activo !== false));
      },
      error: () => this.error.set('No se pudieron cargar los docentes y alumnos.'),
    });
  }

  esAdmin(): boolean {
    return this.auth.tieneRol(['admin']);
  }
  puedeEditarNotas(): boolean {
    return this.auth.tieneRol(['admin', 'profesor']);
  }
  puedeVerNotas(alumnoId: number): boolean {
    return (
      this.auth.tieneRol(['admin', 'profesor']) || Number(this.auth.usuario()?.id) === alumnoId
    );
  }

  cargar(): void {
    this.cargando.set(true);
    this.api.obtenerTodos().subscribe({
      next: (data) => {
        this.aulas.set(data);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set('No se pudieron cargar las aulas. Comprueba que la API esté activa.');
        this.cargando.set(false);
      },
    });
  }

  abrir(aula: Aula): void {
    this.api.obtenerPorId(aula.id).subscribe({
      next: (data) => {
        this.aulaActiva.set(data);
        this.error.set('');
      },
      error: () => this.error.set('No se pudo abrir el aula.'),
    });
  }
  nueva(): void {
    this.seleccionado.set(null);
    this.formulario = { nombre: '', nivel: '', tutorId: null };
    this.alumnosSeleccionados = [];
    this.modal.set(true);
  }
  editar(aula: Aula): void {
    this.seleccionado.set(aula);
    this.formulario = { nombre: aula.nombre, nivel: aula.nivel, tutorId: aula.tutorId ?? null };
    this.api.obtenerPorId(aula.id).subscribe({
      next: (detalle) => {
        this.alumnosSeleccionados = detalle.alumnos.map((a) => a.id);
        this.modal.set(true);
      },
      error: () => this.error.set('No se pudo cargar la lista de alumnos del aula.'),
    });
  }
  guardarAula(): void {
    const actual = this.seleccionado();
    const solicitud = actual
      ? this.api.actualizar(actual.id, this.formulario)
      : this.api.crear(this.formulario);
    solicitud.subscribe({
      next: (aula) => {
        const id = actual?.id ?? aula.id;
        this.api.asignarAlumnos(id, this.alumnosSeleccionados).subscribe({
          next: () => {
            this.modal.set(false);
            this.cargar();
          },
          error: () =>
            this.error.set('El aula se guardó, pero no se pudieron asignar sus alumnos.'),
        });
      },
      error: (err) =>
        this.error.set(
          err.error?.error || 'No se pudo guardar el aula. Revisa el nombre y el tutor.',
        ),
    });
  }
  eliminar(aula: Aula): void {
    if (confirm(`¿Eliminar el aula ${aula.nombre}?`))
      this.api
        .eliminar(aula.id)
        .subscribe({
          next: () => this.cargar(),
          error: () => this.error.set('No se pudo eliminar el aula.'),
        });
  }
  verNotas(alumno: { id: number; nombre: string }): void {
    this.alumnoSeleccionado.set(alumno);
    this.api
      .obtenerNotas(this.aulaActiva()!.id, alumno.id)
      .subscribe({
        next: (data) => this.notas.set(data),
        error: () => this.error.set('No se pudieron cargar las notas.'),
      });
  }
  valor(fila: NotasAlumno, bimestre: number, componente: ComponenteNota): number | null {
    if (componente === 'participacion') return fila.participacion;
    const campo = componente === 'nota' ? `bimestre${bimestre}` : `${componente}${bimestre}`;
    return fila[campo as keyof NotasAlumno] as number | null;
  }
  promedioBimestre(fila: NotasAlumno, bimestre: number): string | null {
    const valores = this.tiposNota
      .map((tipo) => this.valor(fila, bimestre, tipo.key))
      .filter((valor): valor is number => valor !== null && valor !== undefined);
    return valores.length
      ? (valores.reduce((total, valor) => total + Number(valor), 0) / valores.length).toFixed(2)
      : null;
  }
  promedioCurso(fila: NotasAlumno): string | null {
    const valores: number[] = [];
    for (const bimestre of [1, 2, 3, 4]) {
      for (const tipo of this.tiposNota) {
        const valor = this.valor(fila, bimestre, tipo.key);
        if (valor !== null && valor !== undefined) valores.push(Number(valor));
      }
    }
    if (fila.participacion !== null && fila.participacion !== undefined)
      valores.push(Number(fila.participacion));
    return valores.length
      ? (valores.reduce((total, valor) => total + valor, 0) / valores.length).toFixed(2)
      : null;
  }
  guardarNota(
    fila: NotasAlumno,
    bimestre: number,
    componente: ComponenteNota,
    valor: number | null,
  ): void {
    const nota =
      valor === null || valor === undefined || Number.isNaN(Number(valor)) ? null : Number(valor);
    if (nota !== null && (nota < 0 || nota > 20)) return;
    const alumno = this.alumnoSeleccionado();
    if (!alumno) return;
    const campo =
      componente === 'participacion'
        ? 'participacion'
        : componente === 'nota'
          ? `bimestre${bimestre}`
          : `${componente}${bimestre}`;
    fila[campo as keyof NotasAlumno] = nota as never;
    this.notas.update((items) => [...items]);
    this.api
      .guardarNota(this.aulaActiva()!.id, alumno.id, fila.cursoId, bimestre, componente, nota)
      .subscribe({ error: () => this.error.set('No se pudo guardar la nota.') });
  }
}
