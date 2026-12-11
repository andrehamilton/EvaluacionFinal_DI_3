import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  { path: 'login', canActivate: [guestGuard], loadComponent: () => import('./features/auth/login.component').then(m => m.LoginComponent) },
  {
    path: '', canActivate: [authGuard], loadComponent: () => import('./features/dashboard/layout.component').then(m => m.LayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent) },
      { path: 'cursos', loadComponent: () => import('./features/cursos/cursos.component').then(m => m.CursosComponent) },
      { path: 'aulas', loadComponent: () => import('./features/aulas/aulas.component').then(m => m.AulasComponent) },
      { path: 'perfil', loadComponent: () => import('./features/perfil/perfil.component').then(m => m.PerfilComponent) },
      { path: 'usuarios', canActivate: [roleGuard], data: { roles: ['admin'] }, loadComponent: () => import('./features/usuarios/usuarios.component').then(m => m.UsuariosComponent) },
    ],
  },
  { path: '**', redirectTo: '' },
];
