import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ToastService } from '../notifications/toast-service';
import { AuthStore } from './auth-store';
import { SessionLifecycle } from './session-lifecycle';
import { writeSession } from './session-storage';

const SESSION_KEY = 'lc.session';
const MINUTE_MS = 60_000;

describe('SessionLifecycle', () => {
  const endSession = vi.fn();
  const isAuthenticated = signal(true);
  const accessToken = signal<string | null>('token-1');
  const expiresAt = signal<string | null>(null);

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    endSession.mockReset();
    isAuthenticated.set(true);
    accessToken.set('token-1');
    expiresAt.set(new Date(Date.now() + MINUTE_MS).toISOString());

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthStore, useValue: { isAuthenticated, accessToken, expiresAt, endSession } },
      ],
    });
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    TestBed.inject(SessionLifecycle);
    TestBed.tick();
  });

  afterEach(() => vi.useRealTimers());

  function navigatedTo(): unknown {
    return vi.mocked(TestBed.inject(Router).navigateByUrl).mock.calls.at(-1)?.[0];
  }

  function titles(): string[] {
    return TestBed.inject(ToastService)
      .toasts()
      .map((toast) => toast.title);
  }

  it('signs the user out when the session expires', () => {
    vi.advanceTimersByTime(MINUTE_MS);

    expect(endSession).toHaveBeenCalledOnce();
    expect(navigatedTo()).toBe('/login');
    expect(titles()).toEqual(['Session expired']);
  });

  it('does not sign out before the session expires', () => {
    vi.advanceTimersByTime(MINUTE_MS - 1);

    expect(endSession).not.toHaveBeenCalled();
  });

  it('follows a sign-out in another tab', () => {
    window.dispatchEvent(new StorageEvent('storage', { key: SESSION_KEY, newValue: null }));

    expect(endSession).toHaveBeenCalledOnce();
    expect(navigatedTo()).toBe('/login');
    expect(titles()).toEqual(['Signed out']);
  });

  it('ignores storage changes that keep the same session', () => {
    writeSession({ accessToken: 'token-1', expiresAt: expiresAt() ?? '' });

    window.dispatchEvent(new StorageEvent('storage', { key: SESSION_KEY }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'lc.theme' }));

    expect(endSession).not.toHaveBeenCalled();
  });
});
