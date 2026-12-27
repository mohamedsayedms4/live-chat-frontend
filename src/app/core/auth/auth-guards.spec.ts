import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  CanMatchFn,
  PartialMatchRouteSnapshot,
  provideRouter,
  RouterStateSnapshot,
} from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './auth-guards';
import { AuthStore } from './auth-store';
import { UserRole } from './auth.models';

function setUp(role: UserRole | null): void {
  const homeUrl = role === 'Admin' ? '/admin' : role === 'User' ? '/chat' : '/login';
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      {
        provide: AuthStore,
        useValue: {
          isAuthenticated: signal(role !== null),
          role: signal(role),
          homeUrl: signal(homeUrl),
        },
      },
    ],
  });
}

function runCanMatch(guard: CanMatchFn): unknown {
  return TestBed.runInInjectionContext(() => guard({}, [], {} as PartialMatchRouteSnapshot));
}

function runCanActivate(guard: CanActivateFn): unknown {
  return TestBed.runInInjectionContext(() =>
    guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
  );
}

describe('roleGuard', () => {
  it('sends anonymous visitors to the sign-in page', () => {
    setUp(null);

    expect(String(runCanMatch(roleGuard('Admin')))).toBe('/login');
  });

  it('lets the matching role through', () => {
    setUp('Admin');

    expect(runCanMatch(roleGuard('Admin'))).toBe(true);
  });

  it('sends other roles to their own home', () => {
    setUp('User');

    expect(String(runCanMatch(roleGuard('Admin')))).toBe('/chat');
  });
});

describe('guestGuard', () => {
  it('lets anonymous visitors reach the auth pages', () => {
    setUp(null);

    expect(runCanActivate(guestGuard)).toBe(true);
  });

  it('sends signed-in users to their home', () => {
    setUp('Admin');

    expect(String(runCanActivate(guestGuard))).toBe('/admin');
  });
});

describe('authGuard', () => {
  it('lets signed-in users into the app shell', () => {
    setUp('User');

    expect(runCanMatch(authGuard)).toBe(true);
  });

  it('lets anonymous visitors fall through to the sign-in redirect', () => {
    setUp(null);

    expect(runCanMatch(authGuard)).toBe(false);
  });
});
