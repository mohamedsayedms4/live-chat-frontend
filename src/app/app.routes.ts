import { Routes } from '@angular/router';
import { authGuard, guestGuard, redirectToHome, roleGuard } from './core/auth/auth-guards';
import { AUTH_ROUTES } from './features/auth/auth.routes';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: redirectToHome },
  {
    path: '',
    canActivateChild: [guestGuard],
    loadComponent: () =>
      import('./features/auth/auth-layout/auth-layout').then((m) => m.AuthLayout),
    children: AUTH_ROUTES,
  },
  {
    path: 'styleguide',
    title: 'Design system',
    loadComponent: () =>
      import('./features/styleguide/styleguide-page').then((m) => m.StyleguidePage),
  },
  {
    path: '',
    canMatch: [authGuard],
    loadComponent: () => import('./features/shell/app-shell').then((m) => m.AppShell),
    children: [
      {
        path: 'chat',
        canMatch: [roleGuard('User')],
        loadChildren: () =>
          import('./features/user-chat/user-chat.routes').then((m) => m.USER_CHAT_ROUTES),
      },
      {
        path: 'admin',
        canMatch: [roleGuard('Admin')],
        loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
      },
    ],
  },
  { path: '**', redirectTo: redirectToHome },
];
