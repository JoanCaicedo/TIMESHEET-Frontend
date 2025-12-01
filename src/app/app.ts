import { Component, OnInit, OnDestroy, signal, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CommonModule } from '@angular/common';       // 👈
import { Subscription } from 'rxjs';

import { Auth } from './services/auth';
import { Router } from '@angular/router';
import { SessionTimeoutService } from './services/SessionTimeoutService';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, CommonModule],              // 👈 habilita *ngIf / [ngClass]
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit, OnDestroy {
  protected readonly title = signal('Timesheet-FrontEnd');

  private timeoutSvc = inject(SessionTimeoutService);
  private auth = inject(Auth);
  private router = inject(Router);

  private sub?: Subscription;
  showExpireModal = false;
  expireReason: 'absolute'|'401'|'manual'|null = null;
  private modalAlreadyShown = false;

  ngOnInit(): void {
    this.sub = this.timeoutSvc.onExpire$.subscribe((reason) => {
      if (this.modalAlreadyShown) return;
      this.expireReason = reason;
      this.showExpireModal = true;
      this.modalAlreadyShown = true;
      console.warn('[SESSION] Expirada por:', reason);
    });

    const ts = window.localStorage.getItem('ts.abs.exp');
    if (ts) {
      (this.timeoutSvc as any)['schedule']?.(Number(ts));
    }
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  confirmarCerrarSesion(): void {
    try {
      this.auth.logout();
      this.timeoutSvc.clear('manual');
    } finally {
      this.showExpireModal = false;
      this.router.navigate(['/login']);
      this.modalAlreadyShown = false;
    }
  }
}
