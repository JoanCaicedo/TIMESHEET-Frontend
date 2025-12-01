import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgClass, NgIf } from '@angular/common';
import { HttpClient, HttpErrorResponse, HttpClientModule } from '@angular/common/http';
import { Router, ActivatedRoute } from '@angular/router';
import { Auth } from '../../services/auth';
import { Traducciones, Traduccion } from '../../services/traducciones';
import { enviroment } from '../../../enviroment/enviroment';
import { InteractionRequiredAuthError } from '@azure/msal-browser';
import { MsalService } from '@azure/msal-angular';
import { SessionTimeoutService } from '../../services/SessionTimeoutService';

declare var bootstrap: any;

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, NgIf, HttpClientModule],
  templateUrl: './wd_login.html',
  styleUrls: ['./login.css']
})
export class Login implements OnInit {
  username: string = '';
  password: string = '';
  passwordFieldType: string = 'password';
  mensajeExito: string = '';
  errorMensaje: string = '';
  loadingSSO: boolean = false;
  returnUrl: string = '/timesheet';

  textos: { [key: string]: string } = {};
  idiomaActual: string = 'LG000001';

  modalCambioPassword: any;
  nuevaPassword: string = '';
  confirmPassword: string = '';

  mapIdiomasDisplay: { [key: string]: { codigo: string; bandera: string } } = {
    'LG000001': { codigo: 'ES', bandera: 'cr' },
    'LG000002': { codigo: 'EN', bandera: 'us' },
    'LG000003': { codigo: 'PT', bandera: 'br' }
  };

  private route = inject(ActivatedRoute);
  private msalService = inject(MsalService);

  constructor(
    private http: HttpClient, 
    private router: Router,
    private authService: Auth,
    private traducciones: Traducciones,
    private timeout: SessionTimeoutService
  ) { }

  ngOnInit() {
    this.cargarTraducciones(this.idiomaActual);
    // this.returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/timesheet';

    // if (this.authService.estaLogueado()) {
    //   console.log('Usuario ya autenticado, redirigiendo...');
    //   this.router.navigate([this.returnUrl]);
    // }
  }

  cargarTraducciones(idIdioma: string) {
    this.traducciones.obtenerTraducciones(idIdioma, 'login').subscribe({
      next: (listaTraducciones: Traduccion[]) => {
        console.log('Traducciones recibidas:', listaTraducciones);
        this.textos = {};
        listaTraducciones.forEach((t) => {
          this.textos[t.atr_IdEtiqueta] = t.atr_Texto;
        });
      },
      error: () => {
        console.error('Error al cargar traducciones');
      }
    });
  }

  cambiarIdioma(codigo: string) {
    console.log('Idioma cambiado a:', codigo);
    const mapIdiomas: { [key: string]: string } = {
      ES: 'LG000001',
      EN: 'LG000002',
      PT: 'LG000003'
    };
    const nuevoIdioma = mapIdiomas[codigo.toUpperCase()] || 'LG000001';
    this.idiomaActual = nuevoIdioma;
    this.cargarTraducciones(nuevoIdioma);
  }

  /*loginConMicrosoft() {
    this.loadingSSO = true;
    this.errorMensaje = '';
    
    this.authService.loginConMicrosoft().subscribe({
      next: (result) => {
        console.log('Login SSO exitoso, redirigiendo...');

        const claims: any = result.idTokenClaims;
        this.username = claims?.preferred_username;

         console.log('preferred_username recibido:', this.username);

        // Guardar usuario en tu servicio de auth (igual que antes)
        this.authService.guardarUsuario({ username: this.username });
        const token = result.idToken;
        this.authService.guardarToken(token);
        console.log('token recibido:', token);


        // Llamar flujo de roles/permisos igual que el login viejo
        this.obtenerDatosRolesPermisos();

      },
      error: (error) => {
        console.error('Error en login SSO:', error);

        if (error.errorCode === 'user_cancelled') {
          this.errorMensaje = 'Inicio de sesión cancelado';
        } else if (error.errorCode === 'popup_window_error' || error.errorCode === 'popup_blocked') {
          this.errorMensaje = 'El navegador bloqueó la ventana emergente. Por favor, permite popups para este sitio.';
        } else {
          this.errorMensaje = 'No se pudo iniciar sesión con Microsoft. Intenta de nuevo.';
        }

        this.loadingSSO = false;
      }
    });
  }*/


loginConMicrosoft() {
  this.loadingSSO = true;
  this.errorMensaje = '';
  const env = enviroment;

  // 1) Si no hay sesión, inicia login pidiendo solo openid/profile (id_token)
  this.msalService.instance.setActiveAccount(null);

  const doLogin = this.authService.loginConMicrosoft({
    scopes: ['openid', 'profile', 'email'],
    prompt: 'select_account'
  }).toPromise();

  doLogin
    .then(() => {
      const acc = this.msalService.instance.getActiveAccount()
              || this.msalService.instance.getAllAccounts()[0];
      if (!acc) throw new Error('No hay cuenta activa tras el login');

      // 2) Pedir el ACCESS TOKEN para TU API con el scope
      return this.msalService.acquireTokenSilent({
        account: acc,
        scopes: [env.apiScope], // <-- scope de tu API
      }).toPromise()
      .catch((err: any) => {
        // Si falla en silent, intenta popup
        if (err instanceof InteractionRequiredAuthError) {
          return this.msalService.acquireTokenPopup({
            scopes: [env.apiScope],
            account: acc,
          }).toPromise();
        }
        throw err;
      });
    })
    .then((result: any) => {
      // result.accessToken es el QUE VA AL BACKEND
      const accessToken = result?.accessToken;
      const idTokenClaims: any = result?.idTokenClaims || {};

      this.username = idTokenClaims?.preferred_username || idTokenClaims?.email;
      this.authService.guardarUsuario({ username: this.username });

      // ⚠️ Guarda el access token, NO el id_token
      this.authService.guardarToken(accessToken);

      console.log('preferred_username:', this.username);
      console.log('ACCESS TOKEN (aud debe ser tu API, y debe traer scp):', accessToken);

        // ----- CAMBIO: validar usuario activo en el backend -----
        this.http.post(`${env.apiBase}/usuario/validar`, null, {
          headers: { Authorization: `Bearer ${accessToken}` }
        }).toPromise()
          .then((backendResponse: any) => {
            // Usuario activo → continuar flujo
            this.authService.guardarUsuario(backendResponse.usuario);
            console.log('Usuario válido y activo:', backendResponse.usuario);
            this.obtenerDatosRolesPermisos();

            this.timeout.startAbsoluteTimer(); // guarda ts en localStorage y agenda el setTimeout

          })
          .catch((backendError: any) => {
            if (backendError.status === 403) {
              this.errorMensaje = 'Usuario deshabilitado';
            } else if (backendError.status === 401) {
              this.errorMensaje = 'Token inválido o expirado';
            } else {
              this.errorMensaje = 'Error al validar el usuario';
            }
          });
      })
      .catch((error: { errorCode: string; }) => {
        console.error('Error en login/token:', error);
        if (error.errorCode === 'user_cancelled') {
          this.errorMensaje = 'Inicio de sesión cancelado';
        } else if (error.errorCode === 'popup_window_error' || error.errorCode === 'popup_blocked') {
          this.errorMensaje = 'El navegador bloqueó la ventana emergente. Permite popups.';
        } else {
          this.errorMensaje = 'No se pudo iniciar sesión con Microsoft. Intenta de nuevo.';
        }
      })
      .finally(() => {
        this.loadingSSO = false;
      });
  }
  
  // login() {
  //   const loginPayload = {
  //     username: this.username,
  //     password: this.password
  //   };

  //   this.http.post<any>(enviroment.urlBackend + '/api/usuario/login', loginPayload).subscribe({
  //     next: (response) => {
  //       console.log('Respuesta completa del login:', response);
  //       const token = response.token;
  //       const primerInicio = response.primerInicio;
  //       const ultimaConexion = response.ultimaConexion;
  //       if (token) {
  //         this.authService.guardarToken(token);
  //         this.authService.guardarUsuario({ username: this.username }); 
  //         if (ultimaConexion) {
  //           this.authService.guardarUltimaConexion(ultimaConexion); 
  //         }

  //         console.log('Token guardado:', this.authService.obtenerToken());
  //         console.log('Usuario guardado:', this.authService.obtenerUsuario());
  //         console.log('Última conexión guardada:', this.authService.obtenerUltimaConexion());

  //         if (primerInicio) {
  //           this.abrirModalCambioPassword();
  //         } else {
  //           this.obtenerDatosRolesPermisos();
  //         }
  //       } else {
  //         this.errorMensaje = response.message || this.textos['ET000006'] || 'Usuario o clave inválidos';
  //       }
  //     },
  //     error: (errorResponse) => {
  //       if (errorResponse.error && errorResponse.error.error) {
  //         this.errorMensaje = errorResponse.error.error;
  //       } else {
  //         this.errorMensaje = 'Error al conectar con el servidor';
  //       }
  //     }
  //   });
  // }

  obtenerDatosRolesPermisos() {
    this.http.post<any>(enviroment.apiBase + '/usuario/datos', { usuario: this.username }).subscribe({
      next: (dataUsuario) => {
        this.authService.guardarUsuario(dataUsuario);

        this.http.post<any>(enviroment.apiBase + '/roles/usuario', { usuario: this.username }).subscribe({
          next: (roles) => {
            this.authService.guardarRoles(roles);

            this.http.post<any>(enviroment.apiBase + '/permisos/usuario', { usuario: this.username }).subscribe({
              next: (permisos) => {
                this.authService.guardarPermisos(permisos);
                this.router.navigate([this.returnUrl]);
              },
              error: () => this.router.navigate([this.returnUrl])
            });
          },
          error: () => this.router.navigate([this.returnUrl])
        });
      },
      error: () => this.router.navigate([this.returnUrl])
    });
  }

  abrirModalCambioPassword() {
    this.errorMensaje = '';
    this.nuevaPassword = '';
    this.confirmPassword = '';
    const modalElement = document.getElementById('modalCambioPassword');
    if (!modalElement) {
      console.error('Modal no encontrado');
      return;
    }

    if (!this.modalCambioPassword) {
      this.modalCambioPassword = new bootstrap.Modal(modalElement, {
        backdrop: 'static',
        keyboard: false
      });
    }

    this.modalCambioPassword.show();
  }

  confirmarCambioPassword() {
    if (!this.nuevaPassword || !this.confirmPassword) {
      this.errorMensaje = 'Debe ingresar la nueva contraseña y confirmarla';
      return;
    }

    if (this.nuevaPassword !== this.confirmPassword) {
      this.errorMensaje = 'Las contraseñas no coinciden';

      setTimeout(() => {
        this.errorMensaje = '';
      }, 3000);

      return;
    }

    const payload = { username: this.username, nuevaPassword: this.nuevaPassword };

    this.http.post<any>(enviroment.apiBase + '/usuario/change-password', payload).subscribe({
      next: (res) => {
        this.mensajeExito = res.mensaje;

        setTimeout(() => {
          this.mensajeExito = '';
          this.obtenerDatosRolesPermisos();
          if (this.modalCambioPassword) this.modalCambioPassword.hide();
        }, 2000);
      },
      error: (err) => {
        this.errorMensaje = err?.error?.error || 'Error al cambiar la contraseña';
      }
    });
  }
}