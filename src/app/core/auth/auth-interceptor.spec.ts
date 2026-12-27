import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../config/app-config';
import { authInterceptor } from './auth-interceptor';
import { AuthStore } from './auth-store';
import { SessionLifecycle } from './session-lifecycle';

const BASE_URL = 'http://api.test';

describe('authInterceptor', () => {
  const expire = vi.fn();
  const isAuthenticated = signal(true);
  let http: HttpClient;
  let backend: HttpTestingController;

  beforeEach(() => {
    expire.mockReset();
    isAuthenticated.set(true);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: BASE_URL },
        { provide: AuthStore, useValue: { accessToken: signal('token-1'), isAuthenticated } },
        { provide: SessionLifecycle, useValue: { expire } },
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  function respondUnauthorized(url: string): void {
    http.get(url).subscribe({ error: () => undefined });
    backend.expectOne(url).flush(null, { status: 401, statusText: 'Unauthorized' });
  }

  it('adds the bearer token to API requests', () => {
    http.get(`${BASE_URL}/api/conversations`).subscribe();

    const request = backend.expectOne(`${BASE_URL}/api/conversations`);
    expect(request.request.headers.get('Authorization')).toBe('Bearer token-1');
    request.flush([]);
  });

  it('does not send the token to other origins', () => {
    http.get('https://cdn.example.com/file.png').subscribe();

    const request = backend.expectOne('https://cdn.example.com/file.png');
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush(null);
  });

  it('ends the session when the API rejects the token', () => {
    respondUnauthorized(`${BASE_URL}/api/auth/me`);

    expect(expire).toHaveBeenCalledOnce();
  });

  it('leaves a 401 to the caller while signed out, such as a wrong password', () => {
    isAuthenticated.set(false);

    respondUnauthorized(`${BASE_URL}/api/auth/login`);

    expect(expire).not.toHaveBeenCalled();
  });
});
