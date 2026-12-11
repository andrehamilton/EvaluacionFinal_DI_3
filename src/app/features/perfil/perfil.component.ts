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
  formulario: { nombre: string; correoPersonal: string; edad: number | null } = {
    nombre: '',
    correoPersonal: '',
    edad: null,
  };

  constructor() {
    this.api.obtener().subscribe({
      next: (perfil) => {
        this.perfil.set(perfil);
        this.formulario = {
          nombre: perfil.nombre,
          correoPersonal: perfil.correoPersonal || '',
          edad: perfil.edad,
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

  guardar(): void {
    this.error.set('');
    this.exito.set('');
    const nombre = this.formulario.nombre.trim();
    const correoPersonal = this.formulario.correoPersonal.trim();
    if (nombre.length < 2 || nombre.length > 120) {
      this.error.set('El nombre debe tener entre 2 y 120 caracteres.');
      return;
    }
    if (
      correoPersonal &&
      (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correoPersonal) ||
        correoPersonal.toLowerCase().endsWith('@aulanova.edu.pe'))
    ) {
      this.error.set('Ingresa un correo personal válido, distinto al institucional.');
      return;
    }
    if (
      this.formulario.edad !== null &&
      (!Number.isInteger(Number(this.formulario.edad)) ||
        this.formulario.edad < 5 ||
        this.formulario.edad > 100)
    ) {
      this.error.set('La edad debe ser un número entre 5 y 100 años.');
      return;
    }
    this.guardando.set(true);
    this.api
      .actualizar({ nombre, correoPersonal: correoPersonal || null, edad: this.formulario.edad })
      .subscribe({
        next: (perfil) => {
          this.perfil.set(perfil);
          this.formulario = {
            nombre: perfil.nombre,
            correoPersonal: perfil.correoPersonal || '',
            edad: perfil.edad,
          };
          this.auth.actualizarDatosUsuario({
            nombre: perfil.nombre,
            correoPersonal: perfil.correoPersonal,
            edad: perfil.edad,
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
