import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login', standalone: true, imports: [ReactiveFormsModule, RouterLink],
  template: `
    <main class="login-page"><section class="login-card">
      <a class="brand" routerLink="/login"><span class="brand-mark">A</span><span>Aula<span class="brand-light">Nova</span></span></a>
      <p class="eyebrow">PLATAFORMA ACADÉMICA</p><h1>Bienvenido de nuevo</h1>
      <p class="muted">Ingresa tus datos para acceder a tu espacio de trabajo.</p>
      <form [formGroup]="form" (ngSubmit)="entrar()">
        <label for="email">Correo electrónico</label><input id="email" type="email" formControlName="email" placeholder="nombre@institucion.edu" autocomplete="username">
        @if (form.controls.email.touched && form.controls.email.invalid) { <small class="field-error">Ingresa un correo válido.</small> }
        <label for="password">Contraseña</label><input id="password" type="password" formControlName="password" placeholder="Tu contraseña" autocomplete="current-password">
        @if (error()) { <p class="alert">{{ error() }}</p> }
        <button class="button primary full" [disabled]="form.invalid || cargando()">{{ cargando() ? 'Ingresando…' : 'Iniciar sesión' }} <span>→</span></button>
      </form>
      <div class="login-note"><span>⌁</span> Acceso seguro para la comunidad educativa</div>
      <p class="demo-note">Requiere API en <code>{{ apiUrl }}</code></p>
    </section><aside class="login-art"><div class="art-top"><span>✳</span> APRENDER · ENSEÑAR · CRECER</div><div class="art-copy"><span class="art-tag">Tu comunidad, conectada</span><h2>Todo el aprendizaje<br>en un solo lugar.</h2><p>Una experiencia pensada para que enseñar y aprender sea más simple.</p><div class="art-stats"><div><strong>01</strong><span>Gestiona cursos</span></div><div><strong>02</strong><span>Conecta personas</span></div><div><strong>03</strong><span>Avanza cada día</span></div></div></div><div class="art-orb"></div><div class="art-footer">AULANOVA <span>•</span> GESTIÓN ACADÉMICA</div></aside></main>
  `
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly apiUrl = (window as any).__API_URL__ || 'http://localhost:3000/api';
  readonly cargando = signal(false);
  readonly error = signal('');
  readonly form = this.fb.nonNullable.group({ email: ['', [Validators.required, Validators.email]], password: ['', Validators.required] });

  entrar(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.error.set(''); this.cargando.set(true);
    this.auth.iniciarSesion(this.form.getRawValue()).subscribe({
      next: () => { this.cargando.set(false); void this.router.navigateByUrl(this.route.snapshot.queryParamMap.get('returnUrl') || '/dashboard'); },
      error: (err) => { this.cargando.set(false); this.error.set(err.status === 0 ? 'No se pudo conectar con la API. Verifica que el servidor esté activo.' : 'No se pudo iniciar sesión. Revisa tus credenciales.'); },
    });
  }
}
