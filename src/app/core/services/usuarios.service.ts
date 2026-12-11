import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ActualizarUsuario, CrearUsuario, Usuario } from '../models/usuario.model';

export interface AsignacionAula {
  aulaId: number | null;
}

@Injectable({ providedIn: 'root' })
export class UsuariosService {
  private readonly url = `${environment.apiUrl}/usuarios`;
  constructor(private readonly http: HttpClient) {}

  obtenerTodos(): Observable<Usuario[]> {
    return this.http.get<Usuario[]>(this.url);
  }
  obtenerPorId(id: number | string): Observable<Usuario> {
    return this.http.get<Usuario>(`${this.url}/${id}`);
  }
  obtenerAula(id: number | string): Observable<AsignacionAula> {
    return this.http.get<AsignacionAula>(`${this.url}/${id}/aula`);
  }
  asignarAula(id: number | string, aulaId: number | null): Observable<AsignacionAula> {
    return this.http.put<AsignacionAula>(`${this.url}/${id}/aula`, { aulaId });
  }
  crear(usuario: CrearUsuario): Observable<Usuario> {
    return this.http.post<Usuario>(this.url, usuario);
  }
  actualizar(id: number | string, cambios: ActualizarUsuario): Observable<Usuario> {
    return this.http.put<Usuario>(`${this.url}/${id}`, cambios);
  }
  eliminar(id: number | string): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
