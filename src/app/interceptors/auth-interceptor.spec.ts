import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  provideHttpClient,
  HttpClient,
  withInterceptors,
} from '@angular/common/http';
import {
  provideHttpClientTesting,
  HttpTestingController,
} from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from '../services/auth/auth-service';
import { AdminService } from '../services/admin/admin.service';
import { environment } from '../../environments/environment';
import { authInterceptor } from './auth-interceptor';

describe('authInterceptor HTTP behavior', () => {
  let auth: AuthService;
  let http: HttpClient;
  let requests: HttpTestingController;
  let token: string;
  let navigate: jasmine.Spy;

  beforeEach(() => {
    localStorage.removeItem('token');
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpClient);
    requests = TestBed.inject(HttpTestingController);
    navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    token = `header.${btoa(JSON.stringify({ exp: Date.now() / 1000 + 600, role: 'Admin' }))}.signature`;
    auth.setToken(token);
  });

  afterEach(() => {
    requests.verify();
    localStorage.removeItem('token');
  });

  it('attaches Bearer to the protected Telegram endpoint', () => {
    const url = `${environment.apiUrl}/admin/telegram-channels/capabilities`;
    http.get(url).subscribe();
    const request = requests.expectOne(url);
    expect(request.request.headers.get('Authorization')).toBe(
      `Bearer ${token}`,
    );
    request.flush({});
  });

  it('loads admin catalog pages directly and sends credentials only to the configured catalog API', () => {
    const admin = TestBed.inject(AdminService);
    admin.getCars('تارا', 1, 50, true).subscribe();
    const direct = requests.expectOne(request => request.url === `${environment.adminCatalogApiUrl}/admin/catalog`);
    expect(direct.request.method).toBe('GET');
    expect(direct.request.params.get('pageNumber')).toBe('1');
    expect(direct.request.params.get('pageSize')).toBe('50');
    expect(direct.request.params.get('search')).toBe('تارا');
    expect(direct.request.params.get('referenceOnly')).toBe('true');
    expect(direct.request.headers.get('Authorization')).toBe(`Bearer ${token}`);
    direct.flush({});

    const external = 'https://external.example/api/admin/catalog';
    http.get(external).subscribe();
    const request = requests.expectOne(external);
    expect(request.request.headers.has('Authorization')).toBeFalse();
    request.flush({});
  });

  it('authenticates direct catalog uploads and preserves multipart headers', () => {
    const base = environment.catalogImageUploadApiUrl;
    for (const suffix of ['72373', 'cars/78639']) {
      const url = `${base}/admin/catalog/model-images/${suffix}`;
      const body = new FormData();
      body.append('image', new Blob(['image'], { type: 'image/png' }), 'car.png');
      http.put(url, body, { headers: { 'X-Request-Id': 'test-request' } }).subscribe();

      const request = requests.expectOne(url);
      expect(request.request.headers.get('Authorization')).toBe(`Bearer ${token}`);
      expect(request.request.headers.get('X-Request-Id')).toBe('test-request');
      expect(request.request.headers.has('Content-Type')).toBeFalse();
      expect(request.request.body).toBe(body);
      request.flush({});
    }

    const external = 'https://external.example/api/admin/catalog/model-images/cars/78639';
    http.put(external, new FormData()).subscribe();
    const request = requests.expectOne(external);
    expect(request.request.headers.has('Authorization')).toBeFalse();
    request.flush({});
  });

  it('copies image bytes and sends catalog model and car uploads through the same direct API', async () => {
    const admin = TestBed.inject(AdminService);
    const file = new File(['image'], 'photo.png', { type: 'image/png' });
    const readFile = spyOn(file, 'arrayBuffer').and.resolveTo(new Uint8Array([1, 2, 3]).buffer);
    admin.uploadCatalogModelImage(72373, file, 'model-request').subscribe();
    admin.uploadCatalogCarImage(78639, file, 'car-request').subscribe();
    await new Promise<void>(resolve => setTimeout(resolve, 0));

    for (const [path, requestId] of [['72373', 'model-request'], ['cars/78639', 'car-request']]) {
      const request = requests.expectOne(`${environment.catalogImageUploadApiUrl}/admin/catalog/model-images/${path}`);
      expect(request.request.method).toBe('PUT');
      expect(request.request.headers.get('Authorization')).toBe(`Bearer ${token}`);
      expect(request.request.headers.get('X-Request-Id')).toBe(requestId);
      expect(request.request.headers.has('Content-Type')).toBeFalse();
      const image = (request.request.body as FormData).get('image') as File;
      expect(image.name).toBe('photo.png');
      expect(image.size).toBe(3);
      request.flush({ imageName: '/images/cars/photo.png' });
    }
    expect(readFile).toHaveBeenCalledTimes(2);
  });

  it('sends image edits to the direct car API and keeps detail-only edits on the proxy', () => {
    const admin = TestBed.inject(AdminService);
    const body = new FormData();
    body.append('Id', '78639');
    body.append('Image', new Blob(['image'], { type: 'image/png' }), 'car.png');
    admin.updateCar(body, 'test-request').subscribe();

    const direct = requests.expectOne(`${environment.catalogImageUploadApiUrl}/car`);
    expect(direct.request.method).toBe('PATCH');
    expect(direct.request.headers.get('Authorization')).toBe(`Bearer ${token}`);
    expect(direct.request.headers.get('X-Request-Id')).toBe('test-request');
    expect(direct.request.headers.has('Content-Type')).toBeFalse();
    expect(direct.request.body).toBe(body);
    direct.flush({});

    const details = new FormData();
    details.append('Id', '78639');
    admin.updateCar(details).subscribe();
    requests.expectOne(`${environment.apiUrl}/car`).flush({});

    const external = 'https://external.example/api/car';
    http.patch(external, body).subscribe();
    const request = requests.expectOne(external);
    expect(request.request.headers.has('Authorization')).toBeFalse();
    request.flush({});
  });

  it('clears a rejected session and requests login on 401', () => {
    const url = `${environment.apiUrl}/admin/telegram-channels/capabilities`;
    http.get(url).subscribe({ error: () => undefined });
    requests
      .expectOne(url)
      .flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(auth.getToken()).toBeNull();
    expect(navigate).toHaveBeenCalled();
  });

  it('preserves the session on 403 and never sends its token to another origin', () => {
    const url = `${environment.apiUrl}/admin/telegram-channels`;
    http.get(url).subscribe({ error: () => undefined });
    requests.expectOne(url).flush({}, { status: 403, statusText: 'Forbidden' });
    expect(auth.getToken()).toBe(token);
    expect(navigate).not.toHaveBeenCalled();
    http.get('https://external.example/data').subscribe();
    const request = requests.expectOne('https://external.example/data');
    expect(request.request.headers.has('Authorization')).toBeFalse();
    request.flush({});
  });

  it('does not clear a newer login when an old request returns 401', () => {
    const url = `${environment.apiUrl}/admin/telegram-channels`;
    http.get(url).subscribe({ error: () => undefined });
    const request = requests.expectOne(url);
    const newer = `header.${btoa(JSON.stringify({ exp: Date.now() / 1000 + 1200, role: 'Admin' }))}.signature`;
    auth.setToken(newer);
    request.flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(auth.getToken()).toBe(newer);
    expect(navigate).not.toHaveBeenCalled();
  });
});
