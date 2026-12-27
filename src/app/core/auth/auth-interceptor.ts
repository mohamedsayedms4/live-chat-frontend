import { HttpErrorResponse, HttpInterceptorFn, HttpStatusCode } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { API_BASE_URL } from '../config/app-config';
import { AuthStore } from './auth-store';
import { SessionLifecycle } from './session-lifecycle';

/**
 * Sends the access token to our API only, and ends the session when the API rejects it. A 401 while
 * signed out (a wrong password, say) is left to the caller.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const store = inject(AuthStore);
  const sessionLifecycle = inject(SessionLifecycle);
  const apiPrefix = `${inject(API_BASE_URL)}/api/`;
  const token = store.accessToken();

  const outgoing =
    token && request.url.startsWith(apiPrefix)
      ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : request;

  return next(outgoing).pipe(
    catchError((error: unknown) => {
      const sessionRejected =
        error instanceof HttpErrorResponse &&
        error.status === HttpStatusCode.Unauthorized &&
        store.isAuthenticated();

      if (sessionRejected) {
        sessionLifecycle.expire();
      }

      return throwError(() => error);
    }),
  );
};
