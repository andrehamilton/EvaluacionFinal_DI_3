import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ActualizarPerfil, PerfilUsuario } from '../models/perfil.model';

@Injectable({ providedIn: 'root' })
export class PerfilService {
  private readonly url = `${environment.apiUrl}/perfil`;
  constructor(private readonly http: HttpClient) {}

  obtener(): Observable<PerfilUsuario> { return this.http.get<PerfilUsuario>(this.url); }
  actualizar(datos: ActualizarPerfil): Observable<PerfilUsuario> { return this.http.put<PerfilUsuario>(this.url, datos); }
}
