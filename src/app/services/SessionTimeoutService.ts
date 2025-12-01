import { Injectable, NgZone } from '@angular/core';
import { Router } from '@angular/router';
import { Subject, timer, Subscription } from 'rxjs';

const LS_KEY = 'ts.abs.exp';      // epoch millis de expiración
const DURATION_MS = 15 * 60 * 1000;  // 900000 ms

@Injectable({ providedIn: 'root' })
export class SessionTimeoutService {
  private timeoutHandle: any = null;
  private tickerSub?: Subscription;
  /** emite cuando vamos a expirar: 'absolute' | '401' | 'manual' */
  public onExpire$ = new Subject<'absolute'|'401'|'manual'>();

  constructor(private router: Router, private zone: NgZone) {
    // Escucha cambios entre pestañas
    window.addEventListener('storage', (ev) => {
      if (ev.key === LS_KEY) {
        const ts = this.getExpiry();
        this.schedule(ts);
      }
    });
  }

  /** Llamar justo después de login exitoso */
  startAbsoluteTimer(): void {
    const ts = Date.now() + DURATION_MS;
    localStorage.setItem(LS_KEY, String(ts));
    this.schedule(ts);
  }

  /** Reinicia el deadline a 40m desde ahora (si quieres “extender”) */
  extend(): void {
    const ts = Date.now() + DURATION_MS;
    localStorage.setItem(LS_KEY, String(ts));
    this.schedule(ts);
  }

  /** Limpia timers (logout manual) */
  clear(reason: 'manual' = 'manual'): void {
    localStorage.removeItem(LS_KEY);
    if (this.timeoutHandle) { clearTimeout(this.timeoutHandle); this.timeoutHandle = null; }
    if (this.tickerSub) { this.tickerSub.unsubscribe(); this.tickerSub = undefined; }
    this.onExpire$.next(reason);
  }

  /** Forzar expiración inmediata (p.ej., 401) */
  forceExpire(): void {
    localStorage.setItem(LS_KEY, String(Date.now())); // sincroniza con otras pestañas
    this.schedule(Date.now());
  }

  private getExpiry(): number | null {
    const v = localStorage.getItem(LS_KEY);
    if (!v) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  private schedule(ts: number | null): void {
    if (this.timeoutHandle) { clearTimeout(this.timeoutHandle); this.timeoutHandle = null; }
    if (this.tickerSub) { this.tickerSub.unsubscribe(); this.tickerSub = undefined; }

    if (!ts) return;

    const ms = Math.max(0, ts - Date.now());
    // usar NgZone para que el timeout no se pierda por zonas
    this.zone.runOutsideAngular(() => {
      this.timeoutHandle = setTimeout(() => {
        this.zone.run(() => {
          this.onExpire$.next('absolute');
        });
      }, ms);
    });

    // opcional: ticker de “quedan X min” (útil si quieres UI)
    this.tickerSub = timer(ms + 1000).subscribe(); // placeholder
  }
}