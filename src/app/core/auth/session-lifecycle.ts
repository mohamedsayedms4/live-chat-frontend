import { DOCUMENT } from '@angular/common';
import { DestroyRef, effect, inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { AppPaths } from '../config/app-paths';
import { ToastOptions, ToastService } from '../notifications/toast-service';
import { AuthStore } from './auth-store';
import { isSessionStorageEvent, readSession } from './session-storage';

/** Browsers fire a timeout immediately when its delay is above this (about 24.8 days). */
const MAX_TIMER_DELAY_MS = 2_147_483_647;

const SESSION_EXPIRED: ToastOptions = {
  tone: 'warning',
  title: 'Session expired',
  message: 'Please sign in again.',
};

const SIGNED_OUT_ELSEWHERE: ToastOptions = {
  tone: 'info',
  title: 'Signed out',
  message: 'You signed out in another tab.',
};

/**
 * Ends the session when it expires or the server rejects it, and keeps every open tab on the same
 * account: a sign-out in one tab signs the others out, a sign-in elsewhere reloads them.
 */
@Injectable({ providedIn: 'root' })
export class SessionLifecycle {
  private readonly store = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);
  private readonly document = inject(DOCUMENT);

  constructor() {
    effect((onCleanup) => {
      const expiresAt = this.store.expiresAt();
      if (!this.store.isAuthenticated() || !expiresAt) {
        return;
      }

      const delayMs = Math.min(Math.max(Date.parse(expiresAt) - Date.now(), 0), MAX_TIMER_DELAY_MS);
      const timer = setTimeout(() => this.expire(), delayMs);
      onCleanup(() => clearTimeout(timer));
    });

    const view = this.document.defaultView;
    const onStorage = (event: StorageEvent): void => this.followOtherTabs(event);
    view?.addEventListener('storage', onStorage);
    inject(DestroyRef).onDestroy(() => view?.removeEventListener('storage', onStorage));
  }

  /** Ends a session that can no longer be used and sends the user to sign in. */
  expire(): void {
    this.leave(SESSION_EXPIRED);
  }

  private followOtherTabs(event: StorageEvent): void {
    if (!isSessionStorageEvent(event)) {
      return;
    }

    const storedToken = readSession()?.accessToken ?? null;
    if (storedToken === this.store.accessToken()) {
      return;
    }

    if (storedToken === null) {
      this.leave(SIGNED_OUT_ELSEWHERE);
      return;
    }

    this.document.location.reload();
  }

  private leave(toast: ToastOptions): void {
    this.store.endSession();
    this.toasts.show(toast);
    void this.router.navigateByUrl(AppPaths.login);
  }
}
