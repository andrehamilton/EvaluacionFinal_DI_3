import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AulasService } from '../../core/services/aulas.service';
import { Aula } from '../../core/models/aula.model';
import { RolUsuario, Usuario } from '../../core/models/usuario.model';
import { UsuariosService } from '../../core/services/usuarios.service';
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
  private readonly aulasApi = inject(AulasService);
  readonly usuarios = signal<Usuario[]>([]);
  readonly aulas = signal<Aula[]>([]);
  readonly cargando = signal(true);
  readonly cargandoAulas = signal(false);
  readonly asignacionAulaCargada = signal(true);
  readonly guardando = signal(false);
  readonly modal = signal(false);
  readonly seleccionado = signal<Usuario | null>(null);
  readonly error = signal('');
  readonly errorFormulario = signal('');
  busqueda = '';
  formulario: {
    nombre: string;
    email: string;
    password: string;
    rol: RolUsuario;
    activo: boolean;
    aulaId: number | null;
  } = { nombre: '', email: '', password: '', rol: 'estudiante', activo: true, aulaId: null };
  constructor() {
    this.cargar();
    this.cargarAulas();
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
        this.error.set('No se pudo cargar la información. Comprueba que la API esté activa.');
        this.cargando.set(false);
      },
    });
  }
  cargarAulas() {
    this.cargandoAulas.set(true);
    this.aulasApi.obtenerTodos().subscribe({
      next: (aulas) => {
        this.aulas.set(aulas);
        this.cargandoAulas.set(false);
      },
      error: () => {
        this.error.set('No se pudieron cargar las aulas para asignar al estudiante.');
        this.cargandoAulas.set(false);
      },
    });
  }
  nuevo() {
    this.seleccionado.set(null);
    this.errorFormulario.set('');
    this.asignacionAulaCargada.set(true);
    this.formulario = {
      nombre: '',
      email: '',
      password: '',
      rol: 'estudiante',
      activo: true,
      aulaId: null,
    };
    this.modal.set(true);
  }
  editar(u: Usuario) {
    this.seleccionado.set(u);
    this.errorFormulario.set('');
    this.asignacionAulaCargada.set(!['estudiante', 'profesor'].includes(u.rol));
    this.formulario = {
      nombre: u.nombre,
      email: u.email,
      password: '',
      rol: u.rol,
      activo: u.activo !== false,
      aulaId: null,
    };
    if (u.rol === 'estudiante' || u.rol === 'profesor') {
      this.api.obtenerAula(u.id).subscribe({
        next: ({ aulaId }) => {
          this.formulario.aulaId = aulaId;
          this.asignacionAulaCargada.set(true);
          this.modal.set(true);
        },
        error: () => {
          this.errorFormulario.set('No se pudo cargar el aula actual del estudiante.');
          this.asignacionAulaCargada.set(false);
          this.modal.set(true);
        },
      });
      return;
    }
    this.modal.set(true);
  }
  cambiarRol(rol: RolUsuario) {
    this.formulario.rol = rol;
    if (rol !== 'estudiante' && rol !== 'profesor') {
      this.formulario.aulaId = null;
      this.asignacionAulaCargada.set(true);
    }
  }
  aulaTieneOtroTutor(aula: Aula): boolean {
    const docenteActual = this.seleccionado();
    return (
      aula.tutorId !== null &&
      aula.tutorId !== undefined &&
      String(aula.tutorId) !== String(docenteActual?.id)
    );
  }
  guardar() {
    if (this.guardando()) return;
    const u = this.seleccionado();
    const { aulaId, password, ...datosSinContrasena } = this.formulario;
    const datosUsuario = password ? { ...datosSinContrasena, password } : datosSinContrasena;
    const req = u ? this.api.actualizar(u.id, datosUsuario) : this.api.crear(datosUsuario);
    this.errorFormulario.set('');
    this.guardando.set(true);
    req.subscribe({
      next: (usuario) => {
        const aulaAsignada = ['estudiante', 'profesor'].includes(datosUsuario.rol) ? aulaId : null;
        this.api.asignarAula(usuario.id, aulaAsignada).subscribe({
          next: () => {
            this.guardando.set(false);
            this.modal.set(false);
            this.cargar();
          },
          error: (err) => {
            this.guardando.set(false);
            this.errorFormulario.set(
              err.error?.error || 'El usuario se guardó, pero no se pudo actualizar su aula.',
            );
            this.cargar();
          },
        });
      },
      error: (err) => {
        this.guardando.set(false);
        this.errorFormulario.set(
          err.error?.error || 'No se pudo guardar el usuario. Verifica la API y tus permisos.',
        );
      },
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
