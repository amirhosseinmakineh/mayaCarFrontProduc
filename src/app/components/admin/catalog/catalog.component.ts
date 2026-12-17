import { CommonModule } from '@angular/common';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription, TimeoutError } from 'rxjs';
import { AdminService } from '../../../services/admin/admin.service';
import { apiErrorMessage } from '../../../services/api-error-message';
import { ModelImagePickerComponent } from '../model-image-picker/model-image-picker.component';
import { environment } from '../../../../environments/environment';

interface ImageDiagnosticEntry { name:string; bytes:number; extension:string; }
interface ImageDiagnosticSample { name:string; bytes:number; diskMs:number; url:string; }
interface ImageDiagnostics { directoryExists:boolean; count:number; totalBytes:number; averageBytes:number; minBytes:number; maxBytes:number; over100Kb:number; over500Kb:number; over1Mb:number; formats:{extension:string;count:number;bytes:number}[]; largest:ImageDiagnosticEntry[]; samples:ImageDiagnosticSample[]; }
interface ModelImage { id: number; name: string; imageName: string | null; }
interface ModelCar { id: number; name: string; imageName: string | null; isReferenceApproved: boolean; tip: string | null; }
interface CatalogCar {
  id: number;
  imageName?: string;
  name: string;
  companyId: number | null;
  company: string | null;
  carModelId: number | null;
  model: string | null;
  tipId: number | null;
  tip: string | null;
  eligibleForTelegramComparison: boolean;
}
interface CatalogResponse {
  totalCars: number;
  eligibleCars: number;
  excludedCars: number;
  missingCompany: number;
  filteredCount: number;
  pageNumber: number;
  pageSize: number;
  items: CatalogCar[];
}

@Component({
  selector: 'app-admin-catalog',
  standalone: true,
  imports: [CommonModule, FormsModule, ModelImagePickerComponent],
  template: `
    <section class="catalog" dir="rtl">
      <header class="hero">
        <div><small>مدیریت داده‌های پایه</small><h1>کاتالوگ خودروها</h1>
          <p>خودروهای موجود در دیتابیس؛ مستقل از اینکه در اسکن تلگرام قیمت مرجع دریافت کرده باشند.</p>
        </div>
        <button type="button" (click)="load(); loadModels()" [disabled]="loading">↻ بروزرسانی</button>
      </header>

      <div class="panel">
        <h2>عیب‌یابی سرعت تصاویر</h2>
        <p>گزارش فقط خواندنی حجم فایل‌ها و زمان دریافت تصاویر از مرورگر.</p>
        <button type="button" (click)="runImageDiagnostics()" [disabled]="diagnosticsBusy">اجرای بررسی</button>
        <p *ngIf="diagnosticsBusy" role="status">در حال بررسی…</p>
        <p *ngIf="diagnosticsError" role="alert">{{diagnosticsError}}</p>
        <ng-container *ngIf="diagnostics as d">
          <p *ngIf="!d.directoryExists">مسیر ذخیره‌سازی موجود نیست.</p>
          <div class="metrics">
            <article><span>تعداد تصاویر</span><strong>{{d.count}}</strong></article>
            <article><span>حجم کل (MB)</span><strong>{{d.totalBytes / 1048576 | number:'1.2-2'}}</strong></article>
            <article><span>میانگین / حداقل / حداکثر (KB)</span><strong>{{d.averageBytes/1024 | number:'1.0-1'}} / {{d.minBytes/1024 | number:'1.0-1'}} / {{d.maxBytes/1024 | number:'1.0-1'}}</strong></article>
            <article><span>بیش از ۱۰۰ / ۵۰۰ KB / ۱ MB</span><strong>{{d.over100Kb}} / {{d.over500Kb}} / {{d.over1Mb}}</strong></article>
          </div>
          <p *ngFor="let format of d.formats">{{format.extension}}: {{format.count}} فایل — {{format.bytes/1048576 | number:'1.2-2'}} MB</p>
          <h3>۲۰ تصویر سنگین</h3><div class="table-wrap"><table><thead><tr><th>نام</th><th>حجم KB</th></tr></thead><tbody><tr *ngFor="let item of d.largest"><td>{{item.name}}</td><td>{{item.bytes/1024 | number:'1.0-1'}}</td></tr></tbody></table></div>
          <h3>نمونه زمان خواندن دیسک و دانلود از Proxy (ms)</h3><div class="table-wrap"><table><thead><tr><th>فایل</th><th>دیسک</th><th>HTTP تا دریافت کامل</th></tr></thead><tbody><tr *ngFor="let item of d.samples"><td>{{item.name}}</td><td>{{item.diskMs | number:'1.1-1'}}</td><td>{{diagnosticsHttp[item.name] ?? '—'}}</td></tr></tbody></table></div>
        </ng-container>
      </div>
      <div class="panel image-panel">
        <h2>مدیریت گروهی تصاویر خودرو</h2>
        <p>مدل را انتخاب کنید تا تمام خودروهای آن مدل نمایش داده شوند. عکس اختصاصی هر خودرو را جداگانه یا یک عکس مشترک برای مدل ثبت کنید.</p>
        <app-model-image-picker [models]="models" [selectedModelId]="selectedModelId"
          (selectedModelIdChange)="selectModel($event)" />
        <div *ngIf="selectedModelId" style="margin:14px 0">
          <p>عکس مشترک مدل:</p><p class="upload-hint">JPEG، PNG یا WebP؛ حداکثر ۸ مگابایت</p>
          <img *ngIf="selectedModelImage" [src]="imageUrl(selectedModelImage)" alt="عکس مدل" style="max-width:160px;max-height:120px;object-fit:contain">
          <input type="file" accept="image/jpeg,image/png,image/webp" (change)="uploadModelImage($event)" [disabled]="uploadingId !== null">
        </div>
        <div class="table-wrap" *ngIf="selectedModelId">
          <table>
            <thead><tr><th>نام خودرو</th><th>تیپ</th><th>وضعیت مرجع</th><th>عکس</th><th>آپلود عکس اختصاصی</th></tr></thead>
            <tbody>
              <tr *ngFor="let car of modelCars">
                <td>{{ car.name }}</td><td>{{ car.tip || '—' }}</td>
                <td>{{ car.isReferenceApproved ? 'مرجع شده' : 'مرجع نشده' }}</td>
                <td><img *ngIf="car.imageName" [src]="imageUrl(car.imageName)" alt="عکس خودرو" style="max-width:100px;max-height:80px;object-fit:contain"></td>
                <td><input type="file" accept="image/jpeg,image/png,image/webp" (change)="uploadSelectedCarImage(car,$event)" [disabled]="uploadingId !== null"></td>
              </tr>
              <tr *ngIf="!modelCars.length"><td colspan="5">خودرویی برای این مدل یافت نشد.</td></tr>
            </tbody>
          </table>
        </div>
        <p *ngIf="uploadingId !== null" role="status" class="upload-status">در حال ارسال تصویر…</p><p *ngIf="imageMessage" role="status" class="upload-status">{{ imageMessage }}</p>
      </div>

      <div class="metrics">
        <article><span>کل خودروهای ثبت‌شده</span><strong>{{ data?.totalCars ?? '—' }}</strong></article>
        <article><span>قابل ورود به مقایسه</span><strong>{{ data?.eligibleCars ?? '—' }}</strong></article>
        <article><span>فاقد مدل یا تیپ</span><strong>{{ data?.excludedCars ?? '—' }}</strong></article>
        <article><span>فاقد شرکت</span><strong>{{ data?.missingCompany ?? '—' }}</strong></article>
      </div>

      <div class="panel">
        <div class="toolbar">
          <form (ngSubmit)="searchCars()">
            <input name="search" [(ngModel)]="search" placeholder="جست‌وجو با شناسه، نام، مدل، تیپ یا شرکت" aria-label="جست‌وجوی کاتالوگ">
            <button type="submit" [disabled]="loading">جست‌وجو</button>
          </form>
          <span>{{ data?.filteredCount ?? 0 }} خودرو</span>
        </div>
        <p class="error" *ngIf="error" role="alert">{{ error }}</p>
        <p *ngIf="imageMessage" role="status">{{ imageMessage }}</p>
        <p *ngIf="loading" class="empty">در حال بارگذاری کاتالوگ…</p>
        <div class="table-wrap" *ngIf="!loading">
          <table>
            <thead><tr><th>شناسه</th><th>نام خودرو</th><th>شرکت</th><th>مدل</th><th>تیپ</th><th>وضعیت مقایسه</th><th>عکس خودرو</th></tr></thead>
            <tbody>
              <tr *ngFor="let car of data?.items">
                <td>{{ car.id }}</td><td>{{ car.name || '—' }}</td>
                <td>{{ car.company || 'ثبت نشده' }}</td><td>{{ car.model || 'ثبت نشده' }}</td>
                <td>{{ car.tip || 'ثبت نشده' }}</td>
                <td><span class="pill" [class.warn]="!car.eligibleForTelegramComparison">{{ car.eligibleForTelegramComparison ? 'قابل مقایسه' : 'مدل یا تیپ ناقص' }}</span></td>
                <td>
                  <a *ngIf="car.imageName" [href]="imageUrl(car.imageName)" target="_blank" rel="noopener">مشاهده عکس</a>
                  <label>
                    تغییر عکس
                    <input type="file" accept="image/jpeg,image/png,image/webp"
                      [disabled]="uploadingId !== null" (change)="uploadImage(car, $event)">
                  </label>
                </td>
              </tr>
              <tr *ngIf="!data?.items?.length"><td colspan="7" class="empty">خودرویی برای نمایش وجود ندارد.</td></tr>
            </tbody>
          </table>
        </div>
        <footer>
          <button type="button" (click)="changePage(-1)" [disabled]="loading || page === 0">صفحه قبل</button>
          <span class="page-summary">نمایش {{ firstVisible }} تا {{ lastVisible }} از {{ data?.filteredCount ?? 0 }} خودرو</span>
          <nav class="page-numbers" aria-label="صفحه‌بندی کاتالوگ">
            <button type="button" *ngFor="let number of pageNumbers" (click)="goToPage(number)"
              [class.current]="number === page" [attr.aria-current]="number === page ? 'page' : null"
              [disabled]="loading">{{ number + 1 }}</button>
          </nav>
          <span>صفحه {{ page + 1 }} از {{ totalPages }}</span>
          <button type="button" (click)="changePage(1)" [disabled]="loading || page + 1 >= totalPages">صفحه بعد</button>
        </footer>
      </div>
    </section>
  `,
  styles: [`
    :host{display:block;color:#5f4714}.catalog{max-width:1450px;margin:auto}
    .hero,.panel{background:#fff;border:1px solid #eee3c8;border-radius:20px;padding:22px}
    .hero{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;background:linear-gradient(120deg,#fff,#fff7df)}
    .hero small{color:#a17b22;font-weight:800}.hero h1{font-size:25px;margin:8px 0}.hero p{color:#806d4c;line-height:1.9;margin:0}
    button{font:inherit;font-weight:800;border:1px solid #d9c28c;border-radius:12px;padding:10px 17px;background:#a98127;color:#fff;cursor:pointer}
    button:disabled{opacity:.5;cursor:not-allowed}
    .metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:18px 0}
    .metrics article{background:#fff;border:1px solid #eee3c8;border-radius:16px;padding:18px;display:flex;flex-direction:column;gap:10px}
    .metrics span{color:#806d4c;font-size:13px}.metrics strong{font-size:27px}
    .toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:18px}
    form{display:flex;gap:8px;flex:1;max-width:670px}input{font:inherit;flex:1;min-width:0;border:1px solid #e3d4b2;border-radius:12px;padding:11px 14px}
    .table-wrap{overflow-x:auto}table{width:100%;min-width:740px;border-collapse:collapse;text-align:right}
    th,td{padding:13px;border-bottom:1px solid #f0e8d6;font-size:13px}th{background:#fbf6e9}
    .pill{display:inline-block;padding:6px 11px;border-radius:999px;background:#e7f7ed;color:#167342;font-weight:800}
    .pill.warn{background:#fff1d5;color:#986200}.error{background:#fff0ef;color:#a52e2e;padding:12px;border-radius:10px}
    .empty{text-align:center;padding:26px;color:#806d4c}footer{display:flex;align-items:center;justify-content:center;gap:10px;margin-top:20px;flex-wrap:wrap;border-top:1px solid #f0e8d6;padding-top:20px}
    .page-numbers{display:flex;align-items:center;gap:5px;flex-wrap:wrap;justify-content:center}
    .page-numbers button{min-width:40px;padding:9px 11px;background:#fff;color:#70551b}
    .page-numbers button.current{background:#a98127;color:#fff;border-color:#a98127}
    .page-summary{color:#806d4c;font-size:13px;width:100%;text-align:center}
    @media(max-width:540px){footer{gap:7px}footer>button{flex:1}.page-numbers{order:3;width:100%}}
    @media(max-width:850px){.metrics{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media(max-width:540px){.hero,.panel{padding:15px}.hero h1{font-size:21px}.metrics{gap:8px}.metrics article{padding:12px}.metrics strong{font-size:22px}form{width:100%}}
    :host{color:var(--maya-text)}
    .hero,.panel,.metrics article{background:var(--maya-surface);border-color:var(--maya-border)}
    .hero{background:radial-gradient(ellipse at top right,#382c18,transparent 65%),var(--maya-surface)}
    .hero small,.metrics strong{color:var(--maya-primary-light)}
    .hero p,.metrics span,.empty,.page-summary{color:var(--maya-muted)}
    button{background:var(--maya-primary);color:var(--maya-bg);border-color:var(--maya-border);min-height:44px}
    input,.page-numbers button{background:var(--maya-surface-raised);color:var(--maya-text);border-color:var(--maya-border)}
    .page-numbers button.current{background:var(--maya-primary);color:var(--maya-bg)}
    th{background:var(--maya-surface-raised);color:var(--maya-primary-light)}
    th,td,footer{border-color:var(--maya-border)}
    .pill{background:var(--maya-bg);color:var(--maya-success)}
    .pill.warn{background:var(--maya-bg);color:var(--maya-primary-light)}
    .error{background:var(--maya-bg);color:var(--maya-danger)}
    @media(max-width:540px){form{flex-wrap:wrap}form input{flex-basis:100%}.table-wrap{max-width:100%}}
    .image-panel{margin-top:18px}.image-panel img{display:block;background:var(--maya-bg);border:1px solid var(--maya-border);border-radius:12px;margin:8px 0}.upload-hint{color:var(--maya-muted);font-size:12px}.upload-status{padding:12px;border:1px solid var(--maya-border);border-radius:10px;overflow-wrap:anywhere}input[type=file]{max-width:100%;box-sizing:border-box}input::file-selector-button{background:var(--maya-primary);color:var(--maya-bg);border:0;border-radius:8px;padding:8px;font:inherit}
  `]
})
export class CatalogComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly admin = inject(AdminService);
  private readonly changeDetector = inject(ChangeDetectorRef);
  data: CatalogResponse | null = null;
  models: ModelImage[] = [];
  modelCars: ModelCar[] = [];
  selectedModelId = 0;
  get selectedModelImage(): string | null {
    return this.models.find(x => x.id === this.selectedModelId)?.imageName ?? null;
  }
  loading = false;
  uploadingId: number | null = null;
  imageMessage = '';
  error = '';
  search = '';
  page = 0;
  readonly pageSize = 10;
  private pending?: Subscription;
  private requestSequence = 0;

  get totalPages(): number {
    return Math.max(1, Math.ceil((this.data?.filteredCount ?? 0) / this.pageSize));
  }

  get firstVisible(): number {
    return this.data?.filteredCount ? this.page * this.pageSize + 1 : 0;
  }
  get lastVisible(): number {
    return Math.min((this.page + 1) * this.pageSize, this.data?.filteredCount ?? 0);
  }
  get pageNumbers(): number[] {
    const start = Math.max(0, Math.min(this.page - 2, this.totalPages - 5));
    return Array.from({length: Math.min(5, this.totalPages)}, (_, index) => start + index);
  }

  diagnostics: ImageDiagnostics | null = null;
  diagnosticsBusy = false;
  diagnosticsError = '';
  diagnosticsHttp: Record<string, string> = {};
  runImageDiagnostics(): void {
    if (this.diagnosticsBusy) return;
    this.diagnosticsBusy = true; this.diagnosticsError = ''; this.diagnostics = null; this.diagnosticsHttp = {};
    this.http.get<ImageDiagnostics>(environment.apiUrl + '/admin/image-diagnostics').subscribe({
      next: async result => {
        this.diagnostics = result; this.changeDetector.markForCheck();
        try {
          for (const sample of result.samples) {
            const start = performance.now();
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 20000);
            try {
              const url = new URL(sample.url, location.origin);
              if (url.origin !== location.origin || !url.pathname.startsWith('/images/cars/')) throw new Error('Invalid image path');
              const response = await fetch(url.href, {cache:'no-store',signal:controller.signal});
              if (!response.ok) throw new Error(String(response.status));
              await response.blob();
              this.diagnosticsHttp[sample.name] = (performance.now()-start).toFixed(1);
            } catch { this.diagnosticsHttp[sample.name] = 'ناموفق'; }
            finally { clearTimeout(timer); this.changeDetector.markForCheck(); }
          }
        } finally { this.diagnosticsBusy = false; this.changeDetector.markForCheck(); }
      },
      error: (err: HttpErrorResponse) => { this.diagnosticsBusy = false; this.diagnosticsError = 'دریافت گزارش ناموفق بود. HTTP: ' + err.status; this.changeDetector.markForCheck(); }
    });
  }

  ngOnInit(): void { this.load(); this.loadModels(); }

  loadModels(): void {
    this.http.get<ModelImage[]>(`${environment.adminCatalogApiUrl}/admin/catalog/model-images`).subscribe({
      next: models => { this.models = models; this.changeDetector.markForCheck(); },
      error: () => { this.imageMessage = 'دریافت مدل‌ها ناموفق بود.'; this.changeDetector.markForCheck(); }
    });
  }

  selectModel(id: number): void {
    this.selectedModelId = id;
    this.loadModelCars();
  }

  loadModelCars(): void {
    this.modelCars = [];
    if (!this.selectedModelId) return;
    const modelId = this.selectedModelId;
    this.http.get<ModelCar[]>(`${environment.adminCatalogApiUrl}/admin/catalog/model-images/${modelId}/cars`).subscribe({
      next: cars => { if (this.selectedModelId === modelId) this.modelCars = cars; this.changeDetector.markForCheck(); },
      error: () => { this.imageMessage = 'دریافت خودروهای مدل ناموفق بود.'; this.changeDetector.markForCheck(); }
    });
  }

  uploadModelImage(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0]; input.value = '';
    if (!file || !this.selectedModelId || this.uploadingId !== null) return;
    const modelId = this.selectedModelId;
    const requestId = crypto.randomUUID();
    this.uploadingId = -modelId;
    this.imageMessage = '';
    this.admin.uploadCatalogModelImage(modelId, file, requestId).subscribe({
      next: result => {
        this.uploadingId = null;
        this.imageMessage = `عکس مدل ذخیره شد و ${result.updatedCars} خودروی مرجع به‌روزرسانی شد.`;
        this.models = this.models.map(model =>
          model.id === modelId ? { ...model, imageName: result.imageName } : model);
        if (this.selectedModelId === modelId) this.loadModelCars();
        this.load();
      },
      error: (err: HttpErrorResponse | TimeoutError) => {
        this.uploadingId = null; this.imageMessage = this.uploadError(err, requestId);
        this.changeDetector.markForCheck();
      }
    });
  }

  uploadSelectedCarImage(car: ModelCar, event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0]; input.value = '';
    if (!file || this.uploadingId !== null) return;
    this.saveCarImage(car.id, car.name, file, path => {
      car.imageName = path;
      this.load();
    });
  }

  private uploadError(err: HttpErrorResponse | TimeoutError, sentRequestId: string): string {
    const message = err instanceof TimeoutError || err.status === 504 ? 'سرور در مهلت تعیین‌شده به آپلود پاسخ نداد. پیش از تلاش دوباره، صفحه را به‌روزرسانی کنید.'
      : err.status === 502 ? 'ارتباط سرور سایت با بک‌اند قطع شده است.'
      : err.status === 413 ? 'حجم تصویر بیشتر از حد مجاز است.'
      : err.status === 401 || err.status === 403 ? 'دسترسی آپلود ندارید؛ دوباره وارد پنل شوید.'
      : err.status === 400 ? 'فرمت تصویر نامعتبر است. JPEG، PNG یا WebP تا ۸ مگابایت انتخاب کنید.'
      : apiErrorMessage(err);
    const requestId = (err instanceof HttpErrorResponse ? err.headers.get('X-Request-Id') : null) ?? sentRequestId;
    return `${message} شناسه درخواست: ${requestId}`;
  }

  private saveCarImage(id: number, name: string, file: File, onSaved: (path: string) => void): void {
    const requestId = crypto.randomUUID();
    this.uploadingId = id; this.imageMessage = '';
    this.admin.uploadCatalogCarImage(id, file, requestId).subscribe({
      next: result => {
        this.uploadingId = null;
        onSaved(result.imageName);
        this.imageMessage = `عکس خودرو ${name} ذخیره شد.`;
        this.changeDetector.markForCheck();
      },
      error: (err: HttpErrorResponse | TimeoutError) => {
        this.uploadingId = null;
        this.imageMessage = this.uploadError(err, requestId);
        this.changeDetector.markForCheck();
      }
    });
  }

  searchCars(): void { this.page = 0; this.load(); }

  changePage(direction: number): void {
    const next = this.page + direction;
    if (next < 0 || next >= this.totalPages) return;
    this.page = next;
    this.load();
  }

  goToPage(page: number): void {
    if (this.loading || page === this.page || page < 0 || page >= this.totalPages) return;
    this.page = page;
    this.load();
  }

  imageUrl(path: string): string {
    return /^https?:\/\//i.test(path) ? path : `https://api.mayakhodro.com/${path.replace(/^\//, '')}`;
  }

  uploadImage(car: CatalogCar, event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.uploadingId !== null) return;

    this.saveCarImage(car.id, car.name, file, imageName => { car.imageName = imageName; });

  }

  load(): void {
    this.pending?.unsubscribe();
    const sequence = ++this.requestSequence;
    this.loading = true;
    this.error = '';
    const params = new HttpParams()
      .set('pageNumber', this.page)
      .set('pageSize', this.pageSize)
      .set('search', this.search.trim());
    this.pending = this.http.get<CatalogResponse>(`${environment.adminCatalogApiUrl}/admin/catalog`, { params }).subscribe({
      next: result => {
        if (sequence !== this.requestSequence) return;
        if (this.page >= Math.max(1, Math.ceil(result.filteredCount / this.pageSize))) {
          this.page = Math.max(0, Math.ceil(result.filteredCount / this.pageSize) - 1);
          this.load();
          return;
        }
        this.data = result;
        this.loading = false;
        this.changeDetector.markForCheck();
      },
      error: (err: HttpErrorResponse) => {
        if (sequence !== this.requestSequence) return;
        this.loading = false;
        this.error = err.status === 403 ? 'دسترسی به کاتالوگ مجاز نیست.'
          : err.status === 401 ? 'برای مشاهده کاتالوگ دوباره وارد حساب مدیر شوید.'
          : 'دریافت اطلاعات کاتالوگ ناموفق بود. لطفاً دوباره تلاش کنید.';
        this.changeDetector.markForCheck();
      }
    });
  }
}
