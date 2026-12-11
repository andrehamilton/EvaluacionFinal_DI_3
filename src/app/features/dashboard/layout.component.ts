import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { RolUsuarioPipe } from '../../shared/pipes/rol-usuario.pipe';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, RolUsuarioPipe],
  templateUrl: './layout.component.html',
  styleUrl: './layout.component.css',
})
export class LayoutComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly menuAbierto = signal(false);
  readonly nombre = () => this.auth.usuario()?.nombre || this.auth.usuario()?.email || 'Usuario';
  readonly inicial = () => this.nombre().slice(0, 1).toUpperCase();

  salir(): void {
    this.auth.cerrarSesion();
    void this.router.navigate(['/login']);
  }
}
