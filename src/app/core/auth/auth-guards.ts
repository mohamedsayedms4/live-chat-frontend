import { inject } from '@angular/core';
import { CanActivateFn, CanMatchFn, RedirectFunction, Router } from '@angular/router';
import { AuthStore } from './auth-store';
import { UserRole } from './auth.models';

/** Sends signed-in users away from the sign-in and register pages. */
export const guestGuard: CanActivateFn = () => {
  const store = inject(AuthStore);
  return store.isAuthenticated() ? inject(Router).parseUrl(store.homeUrl()) : true;
};

/** Lets signed-in users into the app shell; everyone else falls through to the sign-in redirect. */
export const authGuard: CanMatchFn = () => inject(AuthStore).isAuthenticated();

/** Lets only the given role load a feature; everyone else goes to their own home. */
export function roleGuard(role: UserRole): CanMatchFn {
  return () => {
    const store = inject(AuthStore);
    return store.role() === role ? true : inject(Router).parseUrl(store.homeUrl());
  };
}

export const redirectToHome: RedirectFunction = () => inject(AuthStore).homeUrl();
