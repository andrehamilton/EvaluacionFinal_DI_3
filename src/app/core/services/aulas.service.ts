import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Aula, AulaDetalle, ComponenteNota, NotasAlumno } from '../models/aula.model';

@Injectable({ providedIn: 'root' })
export class AulasService {
  private readonly url = `${environment.apiUrl}/aulas`;
  constructor(private readonly http: HttpClient) {}

  obtenerTodos(): Observable<Aula[]> { return this.http.get<Aula[]>(this.url); }
  obtenerPorId(id: number): Observable<AulaDetalle> { return this.http.get<AulaDetalle>(`${this.url}/${id}`); }
  crear(datos: Partial<Aula>): Observable<Aula> { return this.http.post<Aula>(this.url, datos); }
  actualizar(id: number, datos: Partial<Aula>): Observable<Aula> { return this.http.put<Aula>(`${this.url}/${id}`, datos); }
  asignarAlumnos(id: number, alumnoIds: number[]): Observable<unknown> {
    return this.http.put(`${this.url}/${id}/alumnos`, { alumnoIds });
  }
  obtenerNotas(aulaId: number, alumnoId: number): Observable<NotasAlumno[]> {
    return this.http.get<NotasAlumno[]>(`${this.url}/${aulaId}/alumnos/${alumnoId}/notas`);
  }
  guardarNota(aulaId: number, alumnoId: number, cursoId: number, bimestre: number, componente: ComponenteNota, valor: number | null): Observable<unknown> {
    return this.http.put(`${this.url}/${aulaId}/alumnos/${alumnoId}/notas`, { cursoId, bimestre, [componente]: valor });
  }
  eliminar(id: number): Observable<void> { return this.http.delete<void>(`${this.url}/${id}`); }
}
