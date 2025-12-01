/// <reference types="@angular/localize" />

import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { appConfig } from './app/app.config';
import { importProvidersFrom } from '@angular/core';
import { HTTP_INTERCEPTORS, HttpClientModule } from '@angular/common/http';
import { APP_BASE_HREF } from '@angular/common';
import { Auth401Interceptor } from './app/guards/auth-401.interceptor';

bootstrapApplication(App, {
  ...appConfig,
  providers: [
    ...(appConfig.providers || []),
    importProvidersFrom(HttpClientModule),

    // 🔧 Base del router para servir bajo /timesheet-dev/
    {
      provide: APP_BASE_HREF,
      useFactory: () => {
        const href = document.querySelector('base')?.getAttribute('href') || '/timesheet-dev/';
        return href.endsWith('/') ? href : href + '/';
      },
    },
    { provide: HTTP_INTERCEPTORS, useClass: Auth401Interceptor, multi: true }
  ]
}).catch((err) => console.error(err));
