import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CursosService } from '../../core/services/cursos.service';
import { UsuariosService } from '../../core/services/usuarios.service';
import { Curso } from '../../core/models/curso.model';
import { Usuario } from '../../core/models/usuario.model';

@Component({ selector: 'app-dashboard', standalone: true, imports: [RouterLink], template: `
  <div class="page-heading"><div><p class="eyebrow">RESUMEN GENERAL</p><h1>Panel de control</h1><p class="muted">Aquí tienes una vista rápida de la actividad académica.</p></div><span class="date-chip">✦ &nbsp; Ciclo académico</span></div>
  <section class="stats-grid"><article class="stat-card"><span class="stat-icon violet">▤</span><span class="stat-label">Cursos registrados</span><strong>{{ cursos().length }}</strong><span class="stat-foot">En toda la institución</span></article><article class="stat-card"><span class="stat-icon blue">♙</span><span class="stat-label">Usuarios activos</span><strong>{{ usuarios().length }}</strong><span class="stat-foot">Docentes y estudiantes</span></article><article class="stat-card"><span class="stat-icon green">◷</span><span class="stat-label">Cursos activos</span><strong>{{ activos() }}</strong><span class="stat-foot">Disponibles actualmente</span></article><article class="stat-card accent-card"><span class="stat-label">Gestión académica</span><strong>En orden.</strong><span class="stat-foot">Administra todo desde aquí</span></article></section>
  <section class="dashboard-grid"><article class="panel"><div class="panel-head"><div><h2>Cursos recientes</h2><p>Últimos cursos registrados</p></div><a class="text-link" routerLink="/cursos">Ver todos →</a></div>@if (cursos().length) { <div class="course-list">@for (curso of cursos().slice(0,4); track curso.id) {<div class="course-row"><span class="course-avatar">{{ curso.nombre.slice(0,1) }}</span><div class="course-info"><strong>{{ curso.nombre }}</strong><span>{{ curso.profesor || 'Sin docente asignado' }}</span></div><span class="badge" [class.badge-green]="curso.estado !== 'inactivo'">{{ curso.estado || 'activo' }}</span></div>}</div> } @else {<div class="empty-state"><span>▤</span><strong>Sin cursos para mostrar</strong><p>Conecta la API para cargar los cursos.</p></div>}</article><article class="welcome-panel"><span class="welcome-icon">✳</span><p class="eyebrow">AULANOVA</p><h2>La educación<br>se construye<br><em>en comunidad.</em></h2><p>Gestiona cursos, acompaña a tus estudiantes y haz crecer cada experiencia de aprendizaje.</p><a routerLink="/cursos" class="button light-button">Explorar cursos <span>→</span></a><div class="welcome-decoration">✳</div></article></section>
  <section class="quick-links"><h2>Accesos rápidos</h2><a routerLink="/cursos"><span class="quick-icon">▤</span><span><strong>Gestionar cursos</strong><small>Crear, editar y organizar</small></span><b>→</b></a><a routerLink="/usuarios"><span class="quick-icon blue">♙</span><span><strong>Gestionar usuarios</strong><small>Administrar la comunidad</small></span><b>→</b></a></section>
` })
export class DashboardComponent {
  private readonly cursosApi = inject(CursosService); private readonly usuariosApi = inject(UsuariosService);
  readonly cursos = signal<Curso[]>([]); readonly usuarios = signal<Usuario[]>([]);
  readonly activos = () => this.cursos().filter(c => c.estado !== 'inactivo').length;
  constructor() { this.cursosApi.obtenerTodos().subscribe({ next: data => this.cursos.set(data), error: () => {} }); this.usuariosApi.obtenerTodos().subscribe({ next: data => this.usuarios.set(data), error: () => {} }); }
}
