import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  provideHttpClientTesting,
  HttpTestingController,
} from '@angular/common/http/testing';
import { AuthService } from './auth-service';
import { environment } from '../../../environments/environment';

function tokenWith(claims: object): string {
  return `header.${btoa(JSON.stringify(claims))}.signature`;
}

describe('AuthService session validity', () => {
  let service: AuthService;

  beforeEach(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('authClockOffsetMs');
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(AuthService);
  });

  afterEach(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('authClockOffsetMs');
    TestBed.inject(HttpTestingController).verify();
  });

  it('rejects expired and malformed tokens', () => {
    service.setToken(tokenWith({ exp: Date.now() / 1000 - 10, role: 'Admin' }));
    expect(service.getToken()).toBeNull();
    expect(service.hasRole('Admin')).toBeFalse();
    service.setToken('not-a-jwt');
    expect(service.getToken()).toBeNull();
  });

  it('accepts valid lifetime and multiple roles', () => {
    const token = tokenWith({
      exp: Date.now() / 1000 + 600,
      role: ['Customer', 'Admin'],
    });
    service.setToken(token);
    expect(service.getToken()).toBe(token);
    expect(service.hasRole('Admin')).toBeTrue();
    service.logout();
    expect(service.getToken()).toBeNull();
    expect(localStorage.getItem('token')).toBeNull();
  });

  it('rejects future nbf and missing expiry', () => {
    service.setToken(
      tokenWith({ exp: Date.now() / 1000 + 600, nbf: Date.now() / 1000 + 300 }),
    );
    expect(service.getToken()).toBeNull();
    service.setToken(tokenWith({ role: 'Admin' }));
    expect(service.getToken()).toBeNull();
  });

  it('validates a newly issued token using the login response clock', () => {
    const serverTime = Math.floor(Date.now() / 1000) + 3600;
    const token = tokenWith({ nbf: serverTime, exp: serverTime + 600, role: 'Admin' });
    service.loginUser({ mobileNumber: '09123456789', password: 'example' })
      .subscribe(response => service.setToken(response.data!.token!, response.serverDate));
    TestBed.inject(HttpTestingController).expectOne(`${environment.apiUrl}/user/login`).flush(
      { isSuccess: true, data: { token } },
      { headers: { Date: new Date(serverTime * 1000).toUTCString() } },
    );

    expect(service.getToken()).toBe(token);
    expect(service.hasRole('Admin')).toBeTrue();
    const restored = TestBed.runInInjectionContext(() => new AuthService());
    expect(restored.getToken()).toBe(token);
    service.logout();
    expect(localStorage.getItem('authClockOffsetMs')).toBeNull();
  });

  it('uses the issuer timestamp when the proxy clock differs by three and a half hours', () => {
    const deviceTime = Math.floor(Date.now() / 1000);
    const issuerTime = deviceTime + 3.5 * 3600;
    const token = tokenWith({ nbf: issuerTime, exp: issuerTime + 60 });
    service.loginUser({ mobileNumber: '09123456789', password: 'example' })
      .subscribe(response => service.setToken(response.data!.token!, response.serverDate));
    TestBed.inject(HttpTestingController).expectOne(`${environment.apiUrl}/user/login`).flush(
      { isSuccess: true, data: { token, serverTimeUtc: new Date(issuerTime * 1000).toISOString() } },
      { headers: { Date: new Date(deviceTime * 1000).toUTCString() } },
    );
    expect(service.getToken()).toBe(token);
  });

  it('rejects a token already expired according to server time', () => {
    const serverTime = Math.floor(Date.now() / 1000) + 3600;
    service.setToken(tokenWith({ exp: serverTime - 10 }), new Date(serverTime * 1000).toUTCString());
    expect(service.getToken()).toBeNull();
  });

  it('uses the configured API for login', () => {
    service
      .loginUser({ mobileNumber: '09123456789', password: 'example' })
      .subscribe();
    const request = TestBed.inject(HttpTestingController).expectOne(
      `${environment.apiUrl}/user/login`,
    );
    expect(request.request.method).toBe('POST');
    request.flush({});
  });
});
