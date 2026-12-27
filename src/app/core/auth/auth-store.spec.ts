import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '../config/app-config';
import { AuthStore } from './auth-store';
import { AuthResponse, CurrentUser } from './auth.models';
import { readSession, writeSession } from './session-storage';

const BASE_URL = 'http://api.test';
const ME_URL = `${BASE_URL}/api/auth/me`;
const HOUR_MS = 60 * 60 * 1000;

const customer: CurrentUser = {
  id: 'u-1',
  fullName: 'Sara Ali',
  email: 'sara@example.com',
  role: 'User',
};
const agent: CurrentUser = {
  id: 'a-1',
  fullName: 'Support Agent',
  email: 'admin@livechat.test',
  role: 'Admin',
};

function futureDate(): string {
  return new Date(Date.now() + HOUR_MS).toISOString();
}

describe('AuthStore', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: BASE_URL },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('starts a session on login and sends admins to the admin area', async () => {
    const store = TestBed.inject(AuthStore);
    const response: AuthResponse = { accessToken: 'token-1', expiresAt: futureDate(), user: agent };

    const login = firstValueFrom(store.login({ email: agent.email, password: 'Admin@12345' }));
    http.expectOne(`${BASE_URL}/api/auth/login`).flush(response);
    await login;

    expect(store.isAuthenticated()).toBe(true);
    expect(store.accessToken()).toBe('token-1');
    expect(store.homeUrl()).toBe('/admin');
    expect(readSession()?.accessToken).toBe('token-1');
  });

  it('restores the user from /me when a valid session is stored', async () => {
    writeSession({ accessToken: 'token-1', expiresAt: futureDate() });
    const store = TestBed.inject(AuthStore);

    const restore = store.restoreSession();
    http.expectOne(ME_URL).flush(customer);
    await restore;

    expect(store.user()).toEqual(customer);
    expect(store.homeUrl()).toBe('/chat');
  });

  it('drops an expired session without calling the API', async () => {
    writeSession({ accessToken: 'stale', expiresAt: new Date(Date.now() - HOUR_MS).toISOString() });
    const store = TestBed.inject(AuthStore);

    await store.restoreSession();

    http.expectNone(ME_URL);
    expect(store.accessToken()).toBeNull();
    expect(readSession()).toBeNull();
  });

  it('drops the session when the server rejects the token', async () => {
    writeSession({ accessToken: 'revoked', expiresAt: futureDate() });
    const store = TestBed.inject(AuthStore);

    const restore = store.restoreSession();
    http.expectOne(ME_URL).flush(null, { status: 401, statusText: 'Unauthorized' });
    await restore;

    expect(store.isAuthenticated()).toBe(false);
    expect(readSession()).toBeNull();
  });

  it('keeps the session when the server is unreachable', async () => {
    writeSession({ accessToken: 'token-1', expiresAt: futureDate() });
    const store = TestBed.inject(AuthStore);

    const restore = store.restoreSession();
    http.expectOne(ME_URL).error(new ProgressEvent('error'));
    await restore;

    expect(store.isAuthenticated()).toBe(false);
    expect(readSession()?.accessToken).toBe('token-1');
  });

  it('clears everything on endSession', () => {
    writeSession({ accessToken: 'token-1', expiresAt: futureDate() });
    const store = TestBed.inject(AuthStore);

    store.endSession();

    expect(store.accessToken()).toBeNull();
    expect(readSession()).toBeNull();
  });
});
