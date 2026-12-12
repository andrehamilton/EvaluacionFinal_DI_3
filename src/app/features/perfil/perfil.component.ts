import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { PerfilService } from '../../core/services/perfil.service';
import { PerfilUsuario } from '../../core/models/perfil.model';

@Component({
  selector: 'app-perfil',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './perfil.component.html',
  styleUrl: './perfil.component.css',
})
export class PerfilComponent {
  private readonly api = inject(PerfilService);
  private readonly auth = inject(AuthService);
  readonly perfil = signal<PerfilUsuario | null>(null);
  readonly cargando = signal(true);
  readonly guardando = signal(false);
  readonly error = signal('');
  readonly exito = signal('');
  formulario: { nombre: string; correoPersonal: string; fechaNacimiento: string | null } = {
    nombre: '',
    correoPersonal: '',
    fechaNacimiento: null,
  };

  constructor() {
    this.api.obtener().subscribe({
      next: (perfil) => {
        this.perfil.set(perfil);
        this.formulario = {
          nombre: perfil.nombre,
          correoPersonal: perfil.correoPersonal || '',
          fechaNacimiento: perfil.fechaNacimiento || null,
        };
        this.cargando.set(false);
      },
      error: () => {
        this.error.set('No se pudo cargar tu perfil. Intenta volver a iniciar sesión.');
        this.cargando.set(false);
      },
    });
  }

  inicial(): string {
    return (this.perfil()?.nombre || 'U').slice(0, 1).toUpperCase();
  }

  puedeEditarPerfil(): boolean {
    return this.auth.tieneRol(['admin']);
  }

  edadCalculada(): number | null {
    const fecha = this.formulario.fechaNacimiento;
    if (!fecha) return null;
    const nacimiento = new Date(`${fecha}T00:00:00`);
    if (Number.isNaN(nacimiento.getTime())) return null;
    const hoy = new Date();
    let edad = hoy.getFullYear() - nacimiento.getFullYear();
    if (hoy.getMonth() < nacimiento.getMonth() || (hoy.getMonth() === nacimiento.getMonth() && hoy.getDate() < nacimiento.getDate())) edad--;
    return edad >= 0 ? edad : null;
  }

  guardar(): void {
    const puedeEditarDatos = this.puedeEditarPerfil();
    if (!puedeEditarDatos && this.perfil()?.rol !== 'estudiante') return;
    this.error.set('');
    this.exito.set('');
    const nombre = this.formulario.nombre.trim();
    const correoPersonal = this.formulario.correoPersonal.trim();
    if (puedeEditarDatos && (nombre.length < 2 || nombre.length > 120)) {
      this.error.set('El nombre debe tener entre 2 y 120 caracteres.');
      return;
    }
    if (
      puedeEditarDatos && correoPersonal &&
      (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correoPersonal) ||
        correoPersonal.toLowerCase().endsWith('@aulanova.edu.pe'))
    ) {
      this.error.set('Ingresa un correo personal válido, distinto al institucional.');
      return;
    }
    const fechaNacimiento = this.formulario.fechaNacimiento || null;
    const edadCalculada = this.edadCalculada();
    if (fechaNacimiento && (edadCalculada === null || edadCalculada > 120)) {
      this.error.set('Ingresa una fecha de nacimiento válida y no futura.');
      return;
    }
    this.guardando.set(true);
    const cambios = puedeEditarDatos
      ? { nombre, correoPersonal: correoPersonal || null, fechaNacimiento }
      : { fechaNacimiento };
    this.api.actualizar(cambios)
      .subscribe({
        next: (perfil) => {
          this.perfil.set(perfil);
          this.formulario = {
            nombre: perfil.nombre,
            correoPersonal: perfil.correoPersonal || '',
            fechaNacimiento: perfil.fechaNacimiento || null,
          };
          this.auth.actualizarDatosUsuario({
            nombre: perfil.nombre,
            correoPersonal: perfil.correoPersonal,
            fechaNacimiento: perfil.fechaNacimiento || null,
          });
          this.exito.set('Tus datos se guardaron correctamente.');
          this.guardando.set(false);
        },
        error: (err) => {
          this.error.set(err.error?.error || 'No se pudieron guardar tus datos.');
          this.guardando.set(false);
        },
      });
  }
}
