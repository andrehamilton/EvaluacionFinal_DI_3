import { Injectable, computed, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CredencialesLogin, DatosRegistro, RespuestaLogin, UsuarioToken } from '../models/auth.model';
import { Usuario } from '../models/usuario.model';

const TOKEN_KEY = 'gestion_academica_token';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly usuarioActual = signal<UsuarioToken | null>(this.leerUsuarioToken());
  readonly usuario = this.usuarioActual.asReadonly();
  readonly autenticado = computed(() => {
    const usuario = this.usuarioActual();
    const token = this.obtenerToken();
    if (!usuario || !token) return false;
    const payload = this.decodificarToken(token);
    return !!payload && (!payload.exp || payload.exp * 1000 > Date.now());
  });

  constructor(private readonly http: HttpClient) {}

  iniciarSesion(credenciales: CredencialesLogin): Observable<RespuestaLogin> {
    return this.http.post<RespuestaLogin>(`${environment.apiUrl}/auth/login`, credenciales).pipe(
      tap((respuesta) => this.guardarSesion(respuesta)),
    );
  }

  registrar(datos: DatosRegistro): Observable<RespuestaLogin> {
    return this.http.post<RespuestaLogin>(`${environment.apiUrl}/auth/register`, datos).pipe(
      tap((respuesta) => this.guardarSesion(respuesta)),
    );
  }

  cerrarSesion(): void {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(TOKEN_KEY);
    this.usuarioActual.set(null);
  }

  obtenerToken(): string | null {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(TOKEN_KEY);
  }

  tieneTokenValido(): boolean {
    const token = this.obtenerToken();
    if (!token) return false;
    const payload = this.decodificarToken(token);
    return !!payload && (!payload.exp || payload.exp * 1000 > Date.now());
  }

  tieneRol(roles: string[]): boolean {
    const rol = this.usuarioActual()?.rol;
    return !!rol && roles.includes(rol);
  }

  actualizarDatosUsuario(datos: Partial<UsuarioToken>): void {
    const usuario = this.usuarioActual();
    if (usuario) this.usuarioActual.set({ ...usuario, ...datos });
  }

  private guardarSesion(respuesta: RespuestaLogin): void {
    if (typeof localStorage !== 'undefined') localStorage.setItem(TOKEN_KEY, respuesta.token);
    const payload = this.decodificarToken(respuesta.token);
    this.usuarioActual.set({ ...payload, ...respuesta.usuario, id: respuesta.usuario.id });
  }

  private leerUsuarioToken(): UsuarioToken | null {
    const token = typeof localStorage === 'undefined' ? null : localStorage.getItem(TOKEN_KEY);
    return token ? this.decodificarToken(token) : null;
  }

  private decodificarToken(token: string): UsuarioToken | null {
    try {
      const payload = token.split('.')[1];
      if (!payload) return null;
      const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
      return JSON.parse(atob(base64)) as UsuarioToken;
    } catch {
      return null;
    }
  }
}
