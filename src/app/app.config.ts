import { 
  ApplicationConfig, 
  provideBrowserGlobalErrorListeners, 
  provideZoneChangeDetection,
  importProvidersFrom,
  APP_INITIALIZER
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HTTP_INTERCEPTORS } from '@angular/common/http';

// Importaciones MSAL
import { 
  IPublicClientApplication, 
  PublicClientApplication,
  InteractionType,
  BrowserCacheLocation,
  LogLevel
} from '@azure/msal-browser';
import { 
  MsalGuard,
  MsalInterceptor,
  MsalBroadcastService,
  MsalService,
  MSAL_GUARD_CONFIG,
  MSAL_INSTANCE,
  MSAL_INTERCEPTOR_CONFIG,
  MsalGuardConfiguration,
  MsalInterceptorConfiguration
} from '@azure/msal-angular';

import { routes } from './app.routes';
import { enviroment } from '../enviroment/enviroment';

// Función helper para obtener la base URL
function getBaseUrl(): string {
  // Debe coincidir exactamente con el redirect URI registrado en Entra ID
  return enviroment.urlFrontEnd;
}

// Factory para crear la instancia de MSAL
export function MSALInstanceFactory(): IPublicClientApplication {
  const baseUrl = getBaseUrl();
  const env = enviroment;
  
  return new PublicClientApplication({
    auth: {
      clientId: 'bf0ce4af-15c3-48d2-b638-2f8e85cde67c',
      authority: `https://login.microsoftonline.com/${env.msTenantId}`,
      redirectUri: baseUrl,
      postLogoutRedirectUri: baseUrl
    },
    cache: {
      cacheLocation: BrowserCacheLocation.LocalStorage,
      storeAuthStateInCookie: false
    },
    system: {
      loggerOptions: {
        loggerCallback: (level: LogLevel, message: string, containsPii: boolean) => {
          if (containsPii) return;
          switch (level) {
            case LogLevel.Error: console.error('MSAL Error:', message); return;
            case LogLevel.Info: console.info('MSAL Info:', message); return;
            case LogLevel.Verbose: console.debug('MSAL Verbose:', message); return;
            case LogLevel.Warning: console.warn('MSAL Warning:', message); return;
          }
        },
        logLevel: LogLevel.Info,
        piiLoggingEnabled: false
      }
    }
  });
}

// Configuración del Guard
export function MSALGuardConfigFactory(): MsalGuardConfiguration {
  return {
    interactionType: InteractionType.Popup,
    authRequest: {
      scopes: ['openid', 'profile', 'email'] // Solo login básico, no necesita admin
    },
    loginFailedRoute: '/login'
  };
}

// Configuración del Interceptor
export function MSALInterceptorConfigFactory(): MsalInterceptorConfiguration {
  const protectedResourceMap = new Map<string, Array<string>>();
  const env = enviroment;

  // Solo protegiendo tu backend local, sin Graph ni permisos que requieran admin
  protectedResourceMap.set(enviroment.urlBackends + '/api/*', ['openid', 'profile', 'email']);
  
  return {
    interactionType: InteractionType.Popup,
    protectedResourceMap: new Map<string, Array<string>>([
      [env.urlBackends, [env.apiScope]],
    ])
  };
}

// Inicializar MSAL antes de la aplicación
export function initializeMsal(msalService: MsalService): () => Promise<void> {
  return () => {
    return msalService.instance.initialize().then(() => {
      return msalService.instance.handleRedirectPromise().then(result => {
        if (result) {
          msalService.instance.setActiveAccount(result.account);
        } else {
          // const accounts = msalService.instance.getAllAccounts();
          // if (accounts.length > 0) {
          //   console.log('Cuenta encontrada en caché:', accounts[0].name);
          //   msalService.instance.setActiveAccount(accounts[0]);
          // }
        }
      }).catch(error => {
        console.error('Error manejando redirect:', error);
      });
    });
  };
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    importProvidersFrom(FormsModule),
    
    // MSAL Instance
    { provide: MSAL_INSTANCE, useFactory: MSALInstanceFactory },
    
    // MSAL Guard Config
    { provide: MSAL_GUARD_CONFIG, useFactory: MSALGuardConfigFactory },
    
    // MSAL Interceptor Config
    { provide: MSAL_INTERCEPTOR_CONFIG, useFactory: MSALInterceptorConfigFactory },
    
    // MSAL Interceptor
    { provide: HTTP_INTERCEPTORS, useClass: MsalInterceptor, multi: true },
    
    // MSAL Services
    MsalService,
    MsalGuard,
    MsalBroadcastService,
    
    // Inicializar MSAL antes de arrancar la app
    {
      provide: APP_INITIALIZER,
      useFactory: initializeMsal,
      deps: [MsalService],
      multi: true
    }
  ]
};
