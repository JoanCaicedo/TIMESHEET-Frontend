import { Routes } from '@angular/router';

// Páginas
import { Login } from './pages/login/login';
import { Timesheet } from './pages/timesheet/timesheet';
import { Aprobacion } from './pages/aprobacion/aprobacion';
import { Reportes } from './pages/reportes/reportes';
import { Usuarios } from './pages/usuarios/usuarios';

// Guard
import { authGuard } from './guards/auth-guard';
import { ShellLayoutComponent } from './layout/shellLayout/shell-layout.component';

// Layout con sidebar (standalone)

export const routes: Routes = [
  // Sin sidebar
  { path: 'login', component: Login },

  // Con sidebar (todas las internas)
  {
    path: '',
    component: ShellLayoutComponent,       // <<-- contiene <ts-sidebar> + <router-outlet>
    canActivate: [authGuard],              // <<-- guard a nivel contenedor
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'timesheet' },

      { path: 'timesheet', component: Timesheet },
      { path: 'aprobacion', component: Aprobacion },

      // Reportes (misma página con "tipo" por data)
      { path: 'reportes', component: Reportes }, // si quieres una vista por defecto
      { path: 'reportes/cliente', component: Reportes, data: { tipo: 'cliente' } },
      { path: 'reportes/fecha', component: Reportes, data: { tipo: 'fecha' } },
      { path: 'reportes/consultor', component: Reportes, data: { tipo: 'consultor' } },
      { path: 'reportes/aprobadores', component: Reportes, data: { tipo: 'aprobador' } },

      { path: 'usuarios', component: Usuarios }
    ]
  },

  // Redirecciones
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: '**', redirectTo: 'login' }
];
