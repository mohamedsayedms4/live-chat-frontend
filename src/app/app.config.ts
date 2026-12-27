import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  provideEnvironmentInitializer,
} from '@angular/core';
import { provideRouter, TitleStrategy, withComponentInputBinding } from '@angular/router';
import { provideLucideConfig } from '@lucide/angular';
import { routes } from './app.routes';
import { authInterceptor } from './core/auth/auth-interceptor';
import { AuthStore } from './core/auth/auth-store';
import { SessionLifecycle } from './core/auth/session-lifecycle';
import { AppTitleStrategy } from './core/config/app-title-strategy';
import { ThemeStore } from './core/theme/theme-store';

const ICON_SIZE_PX = 16;
const ICON_STROKE_WIDTH = 1.75;

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideLucideConfig({ size: ICON_SIZE_PX, strokeWidth: ICON_STROKE_WIDTH }),
    { provide: TitleStrategy, useClass: AppTitleStrategy },
    provideEnvironmentInitializer(() => inject(ThemeStore)),
    provideEnvironmentInitializer(() => inject(SessionLifecycle)),
    provideAppInitializer(() => inject(AuthStore).restoreSession()),
  ],
};
