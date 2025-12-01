import { Injectable } from '@angular/core';
import { HttpEvent, HttpHandler, HttpInterceptor, HttpRequest, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { SessionTimeoutService } from '../services/SessionTimeoutService';

@Injectable()
export class Auth401Interceptor implements HttpInterceptor {
  constructor(private timeout: SessionTimeoutService /*, private auth: Auth, private router: Router */) {}

  intercept(req: HttpRequest<any>, next: HttpHandler) {
    return next.handle(req).pipe(
      catchError(err => {
        if (err.status === 401) {
          this.timeout.forceExpire(); // dispara onExpire$ en TODAS las pestañas
          // (el App se suscribió y hará logout + navigate)
        }
        return throwError(() => err);
      })
    );
  }
}
