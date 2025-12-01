import { Injectable, inject } from '@angular/core';
// Servicio de MSAL para autenticación Microsoft
import { MsalService } from '@azure/msal-angular';
// Tipos de MSAL
import { AuthenticationResult, PopupRequest, AccountInfo } from '@azure/msal-browser';
// RxJS para manejar observables
import { Observable, from, throwError } from 'rxjs';
import { tap, catchError, switchMap } from 'rxjs/operators';
// Cliente HTTP de Angular
import { HttpClient } from '@angular/common/http';
import { enviroment } from '../../enviroment/enviroment';

@Injectable({
  providedIn: 'root' // Hace que el servicio esté disponible en toda la app
})
export class Auth {

  // Claves para almacenar información en localStorage
  private readonly storageKeyUsuario = 'usuario';
  private readonly storageKeyToken = 'token';
  private readonly storageKeyRoles = 'roles';
  private readonly storageKeyPermisos = 'permisos';
  private readonly storageKeyUltimaConexion = 'ultimaConexion';
  private readonly storageKeyMsalAccount = 'msalAccount';

  // Inyección de servicios usando inject() (Angular 17+)
  private msalService = inject(MsalService);
  private http = inject(HttpClient);

  // URL base del backend protegido
  private backendUrl = enviroment.urlBackend + '/api';

  constructor() {} // Constructor vacío porque usamos inject()

  /** Inicia login con Microsoft usando popup */
  loginConMicrosoft(loginRequest?: PopupRequest): Observable<AuthenticationResult> {
    const request: PopupRequest = loginRequest || {
      scopes: ['openid', 'profile', 'email'], // Solicita permisos básicos de login
      prompt: 'select_account'
    };

    console.log('Iniciando login con Microsoft SSO...');

    return from(this.msalService.loginPopup(request)).pipe(
      tap((result: AuthenticationResult) => {
        // Login exitoso
        console.log('Login SSO exitoso:', result.account?.name);
        // Establece la cuenta activa en MSAL
        this.msalService.instance.setActiveAccount(result.account);

        // Guarda información de la cuenta en localStorage
        if (result.account) {
          this.guardarCuentaMicrosoft(result.account);
        }
      }),
      catchError((error) => {
        // Manejo de errores de login
        console.error('Error en login SSO:', error);
        return throwError(() => error);
      })
    );
  }

  /** Cierra sesión de Microsoft usando popup */
  logoutMicrosoft(): Observable<void> {
    console.log('Cerrando sesión de Microsoft...');
    this.logout(); // Limpia localStorage
    //this.inactividad.finalizarSesionManual();
    const baseUrl = this.getBaseUrl(); // Obtiene base URL de la app
    return from(
      this.msalService.logoutPopup({
        mainWindowRedirectUri: baseUrl // Redirige a base URL después del logout
      })
    );
  }

  /** Obtiene la cuenta activa de MSAL */
  obtenerCuentaMicrosoft(): AccountInfo | null {
    return this.msalService.instance.getActiveAccount();
  }

  /** Comprueba si hay alguna sesión de Microsoft activa */
  estaLogueadoConMicrosoft(): boolean {
    return this.msalService.instance.getAllAccounts().length > 0;
  }

  /** Obtiene el nombre del usuario logueado */
  obtenerNombreMicrosoft(): string {
    const account = this.obtenerCuentaMicrosoft();
    return account?.name || '';
  }

  /** Obtiene el correo del usuario logueado */
  obtenerEmailMicrosoft(): string {
    const account = this.obtenerCuentaMicrosoft();
    return account?.username || '';
  }

  /** Obtiene el access token de Microsoft (silent o popup) */
  obtenerAccessTokenMicrosoft(): Observable<string> {
    const account = this.obtenerCuentaMicrosoft();
    if (!account) {
      return throwError(() => new Error('No hay cuenta activa de Microsoft'));
    }

    // Intenta obtener token silenciosamente
    return from(
      this.msalService.acquireTokenSilent({
        scopes: ['openid', 'profile', 'email', 'api://0b7cdb16-d754-486c-9c99-cb9138b7023c/access_as_user'],
        account: account
      })
    ).pipe(
      switchMap(
        (result: AuthenticationResult) => {
        return from(
          Promise.resolve(
            result.accessToken
          ));
      }),
      catchError(
        (error) => {
        console.error('Error obteniendo access token silenciosamente:', error);
        // Fallback a popup si falla acquireTokenSilent
        return from(
          this.msalService.acquireTokenPopup({
            scopes: ['openid', 'profile', 'email'],
            account: account
          })
        ).pipe(
          switchMap((result: AuthenticationResult) => {
            return from(Promise.resolve(result.accessToken));
          })
        );
      })
    );
  }
      
  /** Guarda información de la cuenta de Microsoft en localStorage */
  private guardarCuentaMicrosoft(account: AccountInfo) {
    localStorage.setItem(this.storageKeyMsalAccount, JSON.stringify({
      name: account.name,
      username: account.username,
      localAccountId: account.localAccountId
    }));
  }

  /** Obtiene la base URL de la aplicación */
  private getBaseUrl(): string {
    const base = document.querySelector('base');
    if (base) {
      const href = base.getAttribute('href') || '/';
      return window.location.origin + (href.endsWith('/') ? href.slice(0, -1) : href);
    }
    return window.location.origin + '/timesheet-dev';
  }

  /** Guarda información del usuario en localStorage */
  guardarUsuario(usuario: any) {
    localStorage.setItem(this.storageKeyUsuario, JSON.stringify(usuario));
  }

  /** Obtiene usuario del localStorage */
  obtenerUsuario(): any | null {
    const usuarioJSON = localStorage.getItem(this.storageKeyUsuario);
    return usuarioJSON ? JSON.parse(usuarioJSON) : null;
  }

  /** Guarda token de la app en localStorage */
  guardarToken(token: string) {
    localStorage.setItem(this.storageKeyToken, token);
  }

  /** Obtiene token de la app del localStorage */
  obtenerToken(): string | null {
    return localStorage.getItem(this.storageKeyToken);
  }

  /** Guarda roles del usuario en localStorage */
  guardarRoles(roles: any[]) {
    localStorage.setItem(this.storageKeyRoles, JSON.stringify(roles));
  }

  /** Obtiene roles del usuario desde localStorage */
  obtenerRoles(): any[] {
    const rolesJSON = localStorage.getItem(this.storageKeyRoles);
    return rolesJSON ? JSON.parse(rolesJSON) : [];
  }

  /** Guarda permisos del usuario en localStorage */
  guardarPermisos(permisos: any[]) {
    localStorage.setItem(this.storageKeyPermisos, JSON.stringify(permisos));
  }

  /** Obtiene permisos del usuario desde localStorage */
  obtenerPermisos(): any[] {
    const permisosJSON = localStorage.getItem(this.storageKeyPermisos);
    return permisosJSON ? JSON.parse(permisosJSON) : [];
  }

  /** Verifica si el usuario tiene un permiso específico */
  tienePermiso(permiso: string): boolean {
    const permisos = this.obtenerPermisos();
    return permisos.some(p => p.atr_Proceso === permiso && p.atr_Valor === 'X');
  }

  /** Comprueba si el usuario está logueado (app o Microsoft) */
  estaLogueado(): boolean {
    return this.obtenerToken() !== null || this.estaLogueadoConMicrosoft();
  }

  /** Limpia todos los datos de usuario en localStorage */
  logout() {
    localStorage.removeItem(this.storageKeyUsuario);
    localStorage.removeItem(this.storageKeyToken);
    localStorage.removeItem(this.storageKeyRoles);
    localStorage.removeItem(this.storageKeyPermisos);
    localStorage.removeItem(this.storageKeyMsalAccount);
  }

  /** Guarda la fecha de última conexión en localStorage */
  guardarUltimaConexion(fecha: string) {
    localStorage.setItem(this.storageKeyUltimaConexion, fecha);
  }

  /** Obtiene la fecha de última conexión */
  obtenerUltimaConexion(): string | null {
    return localStorage.getItem(this.storageKeyUltimaConexion);
  }
}
