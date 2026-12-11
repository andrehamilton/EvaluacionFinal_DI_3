import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],

  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly cargando = signal(false);
  readonly error = signal('');
  readonly modoRegistro = signal(false);
  readonly mostrarPassword = signal(false);
  readonly mostrarPasswordRegistro = signal(false);
  readonly mostrarConfirmacion = signal(false);
  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });
  readonly registroForm = this.fb.nonNullable.group({
    nombre: [
      '',
      [
        Validators.required,
        Validators.minLength(2),
        Validators.maxLength(60),
        Validators.pattern(/^[A-Za-zÀ-ÿ]+(?:[ '-][A-Za-zÀ-ÿ]+)*$/),
      ],
    ],
    apellido: [
      '',
      [
        Validators.required,
        Validators.minLength(2),
        Validators.maxLength(60),
        Validators.pattern(/^[A-Za-zÀ-ÿ]+(?:[ '-][A-Za-zÀ-ÿ]+)*$/),
      ],
    ],
    email: [
      '',
      [
        Validators.required,
        Validators.email,
        Validators.maxLength(150),
        Validators.pattern(/^[^\s@]+@aulanova\.edu\.pe$/i),
      ],
    ],
    password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
    confirmarPassword: [
      '',
      [Validators.required, Validators.minLength(8), Validators.maxLength(72)],
    ],
  });

  passwordsCoinciden(): boolean {
    const { password, confirmarPassword } = this.registroForm.getRawValue();
    return password.length > 0 && password === confirmarPassword;
  }

  alternarModo(): void {
    this.error.set('');
    this.modoRegistro.update((modo) => !modo);
  }

  entrar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.error.set('');
    this.cargando.set(true);
    this.auth.iniciarSesion(this.form.getRawValue()).subscribe({
      next: () => {
        this.cargando.set(false);
        void this.router.navigateByUrl(
          this.route.snapshot.queryParamMap.get('returnUrl') || '/dashboard',
        );
      },
      error: (err) => {
        this.cargando.set(false);
        this.error.set(
          err.status === 0
            ? 'No se pudo conectar con la API. Verifica que el servidor esté activo.'
            : 'No se pudo iniciar sesión. Revisa tus credenciales.',
        );
      },
    });
  }

  registrar(): void {
    if (this.registroForm.invalid) {
      this.registroForm.markAllAsTouched();
      return;
    }
    const { nombre, apellido, email, password, confirmarPassword } =
      this.registroForm.getRawValue();
    if (password !== confirmarPassword) {
      this.error.set('Las contraseñas no coinciden.');
      return;
    }
    this.error.set('');
    this.cargando.set(true);
    this.auth.registrar({ nombre, apellido, email, password }).subscribe({
      next: () => {
        this.cargando.set(false);
        void this.router.navigateByUrl('/dashboard');
      },
      error: (err) => {
        this.cargando.set(false);
        this.error.set(
          err.status === 0
            ? 'No se pudo conectar con la API.'
            : err.status === 409
              ? 'Ya existe una cuenta con ese correo.'
              : err.error?.error || 'No se pudo crear la cuenta. Revisa los datos ingresados.',
        );
      },
    });
  }
}
