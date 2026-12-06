import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CursosService } from '../../core/services/cursos.service';
import { Curso } from '../../core/models/curso.model';

@Component({ selector: 'app-cursos', standalone: true, imports: [FormsModule], template: `
<div class="page-heading"><div><p class="eyebrow">OFERTA ACADÉMICA</p><h1>Cursos</h1><p class="muted">Organiza y administra los cursos de tu institución.</p></div><button class="button primary" (click)="nuevo()">＋ &nbsp; Nuevo curso</button></div>
<section class="panel table-panel"><div class="table-toolbar"><div class="search-box"><span>⌕</span><input [(ngModel)]="busqueda" placeholder="Buscar curso…"></div><span class="count-label">{{ filtrados().length }} cursos</span></div>
@if (error()) {<p class="alert">{{ error() }}</p>}
<div class="table-scroll"><table><thead><tr><th>CURSO</th><th>DOCENTE</th><th>ESTADO</th><th class="align-right">ACCIONES</th></tr></thead><tbody>@for (curso of filtrados(); track curso.id) {<tr><td><strong>{{ curso.nombre }}</strong><small class="table-sub">{{ curso.descripcion || 'Sin descripción' }}</small></td><td>{{ curso.profesor || 'Por asignar' }}</td><td><span class="badge" [class.badge-muted]="curso.estado === 'inactivo'">{{ curso.estado || 'activo' }}</span></td><td class="align-right"><button class="icon-button" aria-label="Editar" (click)="editar(curso)">✎</button><button class="icon-button danger-text" aria-label="Eliminar" (click)="eliminar(curso)">⌫</button></td></tr>} @empty {<tr><td colspan="4"><div class="empty-state"><span>▤</span><strong>{{ cargando() ? 'Cargando cursos…' : 'No hay cursos registrados' }}</strong><p>{{ cargando() ? '' : 'Agrega un curso para comenzar.' }}</p></div></td></tr>}</tbody></table></div></section>
@if (modal()) {<div class="modal-backdrop" (click)="modal.set(false)"><section class="modal-card" (click)="$event.stopPropagation()"><div class="panel-head"><div><p class="eyebrow">GESTIÓN ACADÉMICA</p><h2>{{ seleccionado() ? 'Editar curso' : 'Nuevo curso' }}</h2></div><button class="icon-button" (click)="modal.set(false)">×</button></div><form (ngSubmit)="guardar()"><label>Nombre del curso<input name="nombre" [(ngModel)]="formulario.nombre" required></label><label>Descripción<textarea name="descripcion" [(ngModel)]="formulario.descripcion" rows="3"></textarea></label><label>Docente<input name="profesor" [(ngModel)]="formulario.profesor"></label><label>Estado<select name="estado" [(ngModel)]="formulario.estado"><option value="activo">Activo</option><option value="inactivo">Inactivo</option></select></label><div class="modal-actions"><button type="button" class="button secondary" (click)="modal.set(false)">Cancelar</button><button class="button primary">Guardar curso</button></div></form></section></div> }
` })
export class CursosComponent {
 private readonly api=inject(CursosService); readonly cursos=signal<Curso[]>([]); readonly cargando=signal(true); readonly error=signal(''); readonly modal=signal(false); readonly seleccionado=signal<Curso|null>(null); busqueda=''; formulario: any={nombre:'',descripcion:'',profesor:'',estado:'activo'};
 constructor(){this.cargar()}
 filtrados(){const q=this.busqueda.toLowerCase();return this.cursos().filter(c=>c.nombre.toLowerCase().includes(q)||(c.profesor||'').toLowerCase().includes(q))}
 cargar(){this.cargando.set(true);this.api.obtenerTodos().subscribe({next:d=>{this.cursos.set(d);this.cargando.set(false)},error:()=>{this.error.set('No se pudo cargar la información. Comprueba que la API esté activa.');this.cargando.set(false)}})}
 nuevo(){this.seleccionado.set(null);this.formulario={nombre:'',descripcion:'',profesor:'',estado:'activo'};this.modal.set(true)}
 editar(c:Curso){this.seleccionado.set(c);this.formulario={...c};this.modal.set(true)}
 guardar(){const actual=this.seleccionado();const req=actual?this.api.actualizar(actual.id,this.formulario):this.api.crear(this.formulario);req.subscribe({next:()=>{this.modal.set(false);this.cargar()},error:()=>this.error.set('No se pudo guardar el curso. Verifica la API y tus permisos.')})}
 eliminar(c:Curso){if(confirm(`¿Eliminar el curso «${c.nombre}»?`))this.api.eliminar(c.id).subscribe({next:()=>this.cargar(),error:()=>this.error.set('No se pudo eliminar el curso.')})}
}
