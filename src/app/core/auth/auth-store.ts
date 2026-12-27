import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, map, Observable, timeout } from 'rxjs';
import { AppPaths } from '../config/app-paths';
import { AuthApi } from './auth-api';
import { AuthResponse, CurrentUser, LoginRequest, RegisterRequest, UserRole } from './auth.models';
import {
  clearSession,
  isSessionExpired,
  readSession,
  Session,
  writeSession,
} from './session-storage';

/** How long app start waits for /me before showing the app without a restored user. */
const SESSION_RESTORE_TIMEOUT_MS = 10_000;

const HOME_BY_ROLE: Readonly<Record<UserRole, string>> = {
  Admin: AppPaths.admin,
  User: AppPaths.userChat,
};

@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly api = inject(AuthApi);
  private readonly session = signal<Session | null>(readSession());
  private readonly currentUser = signal<CurrentUser | null>(null);

  readonly user = this.currentUser.asReadonly();
  readonly accessToken = computed(() => this.session()?.accessToken ?? null);
  readonly expiresAt = computed(() => this.session()?.expiresAt ?? null);
  readonly isAuthenticated = computed(() => this.currentUser() !== null);
  readonly role = computed(() => this.currentUser()?.role ?? null);
  readonly homeUrl = computed(() => {
    const role = this.role();
    return role ? HOME_BY_ROLE[role] : AppPaths.login;
  });

  login(request: LoginRequest): Observable<CurrentUser> {
    return this.api.login(request).pipe(map((response) => this.startSession(response)));
  }

  register(request: RegisterRequest): Observable<CurrentUser> {
    return this.api.register(request).pipe(map((response) => this.startSession(response)));
  }

  async restoreSession(): Promise<void> {
    const session = this.session();
    if (!session) {
      return;
    }

    if (isSessionExpired(session)) {
      this.endSession();
      return;
    }

    try {
      this.currentUser.set(
        await firstValueFrom(this.api.me().pipe(timeout(SESSION_RESTORE_TIMEOUT_MS))),
      );
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === HttpStatusCode.Unauthorized) {
        this.endSession();
      }
    }
  }

  endSession(): void {
    clearSession();
    this.session.set(null);
    this.currentUser.set(null);
  }

  private startSession(response: AuthResponse): CurrentUser {
    const session: Session = { accessToken: response.accessToken, expiresAt: response.expiresAt };
    writeSession(session);
    this.session.set(session);
    this.currentUser.set(response.user);
    return response.user;
  }
}
