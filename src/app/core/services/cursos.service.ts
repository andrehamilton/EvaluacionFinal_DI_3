import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ActualizarCurso, CrearCurso, Curso } from '../models/curso.model';

@Injectable({ providedIn: 'root' })
export class CursosService {
  private readonly url = `${environment.apiUrl}/cursos`;
  constructor(private readonly http: HttpClient) {}

  obtenerTodos(): Observable<Curso[]> { return this.http.get<Curso[]>(this.url); }
  obtenerPorId(id: number | string): Observable<Curso> { return this.http.get<Curso>(`${this.url}/${id}`); }
  crear(curso: CrearCurso): Observable<Curso> { return this.http.post<Curso>(this.url, curso); }
  actualizar(id: number | string, cambios: ActualizarCurso): Observable<Curso> {
    return this.http.put<Curso>(`${this.url}/${id}`, cambios);
  }
  eliminar(id: number | string): Observable<void> { return this.http.delete<void>(`${this.url}/${id}`); }
}
