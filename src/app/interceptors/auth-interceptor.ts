import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from '../services/auth/auth-service';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const baseUrl = environment.apiUrl.replace(/\/$/, '');
  const uploadBaseUrl = environment.catalogImageUploadApiUrl.replace(/\/$/, '');
  const uploadPath = request.url.split('?')[0].slice(uploadBaseUrl.length);
  const isCatalogImageUpload =
    request.method === 'PUT' &&
    request.url.startsWith(uploadBaseUrl) &&
    /^\/admin\/catalog\/model-images\/(?:cars\/)?\d+$/.test(uploadPath);
  const isCarImageUpdate =
    request.method === 'PATCH' && request.url === `${uploadBaseUrl}/car`;
  const reportUrl = environment.telegramReportApiUrl.replace(/\/$/, '') + '/admin/telegram/results';
  const isTelegramReport = request.method === 'GET' && request.url === reportUrl;
  const catalogUrl = environment.adminCatalogApiUrl.replace(/\/$/, '') + '/admin/catalog';
  const isAdminCatalog = request.method === 'GET' && (request.url === catalogUrl || request.url.startsWith(`${catalogUrl}/model-images`));
  const isApiRequest =
    request.url === baseUrl || request.url.startsWith(`${baseUrl}/`) || isCatalogImageUpload || isCarImageUpdate || isTelegramReport || isAdminCatalog;
  const isPublicCarRead = request.method === 'GET' && [baseUrl, environment.publicCatalogApiUrl].some(base => /^\/car\/(references|filters|GetCarDetail\/\d+)$/i.test(request.url.slice(base.length)) && request.url.startsWith(base + '/'));
  const token = isApiRequest && !isPublicCarRead ? auth.getToken() : null;
  const authenticatedRequest = token
    ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : request;

  return next(authenticatedRequest).pipe(
    catchError((error: HttpErrorResponse) => {
      if (
        isApiRequest &&
        error.status === 401 &&
        token &&
        auth.clearRejectedToken(token)
      ) {
        void router.navigate(['/login'], {
          queryParams: { returnUrl: router.url, reason: 'session-expired' },
        });
      }

      return throwError(() => error);
    }),
  );
};
