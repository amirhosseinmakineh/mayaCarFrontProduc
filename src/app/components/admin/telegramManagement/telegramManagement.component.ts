import { CommonModule } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subscription, catchError, expand, of, switchMap, throwError, timeout, timer } from 'rxjs';

interface ScanReference {
  Name: string; CarName?: string; CompanyName?: string; ModelName?: string; TipName?: string; Year: string; AdvertisementCount?: number;
  ReferencePriceBillion: number; ComparedPricesBillion?: number[];
}
interface RejectedReference {
  CarId?: number; Name?: string; Year: string; Status: string; Reason: string;
  CandidatePricesBillion: number[]; AdvertisementCount: number;
}
interface ValidationRow { ArchiveId: number; ChannelUsername: string; TelegramMessageId: number; VehicleIndex: number; Model: string; Trim: string; Year: number | null; RawPrice: string | null; Condition: string | null; Mileage: number | null; Reason: string; }
interface ValidationReport { Total: number; Eligible: number; ByReason: Record<string, number>; Items: ValidationRow[]; }
interface ScanResults {
  validationReport?: ValidationReport;
  Status?: string; ParsedCars?: number; ReferenceCount?: number;
  SavedCars?: number; ChannelErrors?: Record<string, string>;
  activeReferenceCars?: number; insertedCars?: number;
  RejectedReferences?: RejectedReference[]; References?: ScanReference[];
}
interface ScanStatus {
  status?: string; startedAt?: string; finishedAt?: string;
  totalChannels?: number; completedChannels?: number;
  failedChannels?: number; messagesProcessed?: number;
  parsedCars?: number; referenceCount?: number; savedCars?: number;
  channelErrors?: Record<string, string>; error?: string;
  results?: ScanResults;
}

@Component({
  selector: 'app-telegram-management',
  standalone: true,
  imports: [CommonModule],
  template: `
  <section class="telegram-admin" dir="rtl">
    <header class="hero">
      <div><span class="eyebrow">مرکز کنترل منابع قیمت</span>
        <h1>مدیریت اسکن تلگرام</h1>
        <p>اجرای اسکن فقط با دستور مدیر است. تأیید مرجع قیمت توسط الگوریتم انجام می‌شود و نیازی به تأیید دستی قیمت نیست.</p>
      </div>
      <div class="actions">
        <button class="secondary" type="button" (click)="downloadReport()" [disabled]="exporting">{{exporting ? "در حال دریافت…" : "دانلود گزارش JSON"}}</button>
        <button class="secondary" type="button" (click)="refresh()" [disabled]="loading || referencesLoading">↻ بروزرسانی گزارش</button>
        <button class="primary" type="button" (click)="startScan()" [disabled]="loading || starting || isRunning">
          {{ starting ? 'در حال ارسال درخواست…' : isRunning ? 'اسکن در حال اجراست' : '▶ شروع اسکن دستی' }}
        </button>
      </div>
    </header>

    <div class="notice" *ngIf="error" role="alert">{{ error }}</div>
    <div class="notice info" *ngIf="detailsError" role="alert">{{ detailsError }}</div>
    <div class="notice info" *ngIf="!error && !scan && !loading">هنوز گزارشی دریافت نشده است. برای مشاهده وضعیت، بروزرسانی گزارش را بزنید.</div>
    <div class="summary" *ngIf="scan">
      <div class="summary-head">
        <span class="status" [class.running]="isRunning" [class.warn]="scan.status === 'PartialSuccess'">
          {{ statusLabel(scan.status) }}
        </span>
        <span>شروع: {{ formatDate(scan.startedAt) }} · پایان: {{ formatDate(scan.finishedAt) }}</span>
      </div>
      <div class="metrics">
        <article><small>پیام‌های دریافت‌شده</small><strong>{{ scan.messagesProcessed ?? '—' }}</strong><span>مجموع پیام‌های پردازش‌شده</span></article>
        <article><small>آگهی‌های استخراج‌شده</small><strong>{{ scan.parsedCars ?? results?.ParsedCars ?? '—' }}</strong><span>قبل از ارزیابی مرجع</span></article>
        <article><small>گروه‌های مرجع معتبر</small><strong>{{ scan.referenceCount ?? results?.ReferenceCount ?? '—' }}</strong><span>به تفکیک خودرو و سال</span></article>
        <article><small>خودروهای مرجع فعال</small><strong>{{ activeReferenceCount ?? '—' }}</strong><span>کل خودروهای فعال پس از اسکن اخیر</span></article>
        <article><small>خودروهای جدید درج‌شده</small><strong>{{ insertedCarCount ?? '—' }}</strong><span>فقط رکوردهای جدید؛ بدون خودروهای مرجع موجود</span></article>
        <article><small>قیمت‌های ردشده</small><strong>{{ rejected.length }}</strong><span>نیازمند بررسی علت رد</span></article>
        <article><small>کانال‌های ناموفق</small><strong>{{ channelErrors.length }}</strong><span>عدم دسترسی یا خطای خواندن</span></article>
      </div>
    </div>

    <div class="explain">
      <h2>اسکن چه مراحلی دارد؟</h2>
      <div class="steps">
        <div><b>۱</b><span>خواندن آرشیو ذخیره‌شده</span></div>
        <div><b>۲</b><span>شناسایی آگهی خودروی صفر</span></div>
        <div><b>۳</b><span>تطبیق مدل، تیپ و سال</span></div>
        <div><b>۴</b><span>مقایسه و تأیید سیستمی قیمت</span></div>
        <div><b>۵</b><span>نمایش فقط مراجع تأییدشده</span></div>
      </div>
      <p>این مراحل، منطق سیستم را نشان می‌دهند؛ گزارش لحظه‌ای هر مرحله تنها پس از پشتیبانی API قابل نمایش است.</p>
    </div>

    <nav class="tabs" aria-label="گزارش‌های اسکن">
      <button *ngFor="let item of tabs" type="button" [class.selected]="tab === item.id" [attr.aria-pressed]="tab === item.id" (click)="tab = item.id">{{ item.label }}</button>
    </nav>

    <div class="panel" *ngIf="tab === 'overview'">
      <h2>خلاصه وضعیت</h2>
      <p *ngIf="!scan">داده‌ای برای نمایش وجود ندارد.</p>
      <ng-container *ngIf="scan">
        <p>وضعیت فعلی: <strong>{{ statusLabel(scan.status) }}</strong></p>
        <p *ngIf="scan.error" class="bad">خطای اجرای اسکن: {{ scan.error }}</p>
        <p *ngIf="channelErrors.length">برخی کانال‌ها قابل خواندن نیستند. این خطا به‌تنهایی به معنی ردشدن همه قیمت‌های مرجع نیست.</p>
        <p>مرجع معتبر فقط برای خودروی صفر و پس از تأیید الگوریتم قابل انتشار است؛ تأیید مدیر لازم نیست.</p>
      </ng-container>
    </div>

    <div class="panel" *ngIf="tab === 'approved'">
      <h2>قیمت‌های مرجع تولیدشده <span *ngIf="references !== null">({{ references.length }})</span></h2>
      <p *ngIf="referencesLoading" role="status">
        {{ references?.length ? 'در حال دریافت ادامهٔ فهرست…' : 'در حال دریافت مراجع تأییدشده…' }}
      </p>
      <div *ngIf="referencesError" role="alert">
        <p>{{ referencesError }}</p>
        <button type="button" class="secondary" (click)="loadReferences()">تلاش دوباره</button>
      </div>
      <p *ngIf="references?.length === 0 && !referencesLoading && !referencesError">مرجع قیمتی تأییدشده‌ای ثبت نشده است.</p>
      <div class="table-wrap" *ngIf="references?.length"><table><thead><tr><th>شرکت</th><th>نام خودرو</th><th>مدل</th><th>تیپ</th><th>سال</th><th>تعداد آگهی</th><th>قیمت مرجع (میلیارد تومان)</th><th>قیمت‌های مقایسه‌شده</th></tr></thead>
        <tbody><tr *ngFor="let item of references"><td>{{ item.CompanyName || '—' }}</td><td>{{ item.CarName || item.Name }}</td><td>{{ item.ModelName || '—' }}</td><td>{{ item.TipName || '—' }}</td><td>{{ item.Year }}</td><td>{{ item.AdvertisementCount ?? '—' }}</td><td><strong>{{ item.ReferencePriceBillion }}</strong></td><td>{{ (item.ComparedPricesBillion ?? []).join('، ') || '—' }}</td></tr></tbody></table></div>
    </div>

    <div class="panel" *ngIf="tab === 'validation'">
      <h2>گزارش اعتبارسنجی پیش از مقایسه</h2>
      <p *ngIf="!results?.validationReport">پس از اجرای اسکن با نسخه جدید، گزارش نمایش داده می‌شود.</p>
      <ng-container *ngIf="results?.validationReport as report">
        <p>کل: {{ report.Total }} | مجاز: {{ report.Eligible }} | کنار گذاشته‌شده: {{ report.Total - report.Eligible }}</p>
        <button class="secondary" type="button" (click)="downloadValidation()">دانلود گزارش اعتبارسنجی JSON</button>
        <div *ngFor="let entry of report.ByReason | keyvalue"><button class="secondary" type="button" (click)="validationReason = entry.key; validationPage = 0">{{ entry.key }}: {{ entry.value }}</button></div>
        <button class="secondary" type="button" (click)="validationReason = ''; validationPage = 0">همه موارد</button>
        <p>فیلتر: {{ validationReason || 'همه' }}</p>
        <div style="overflow:auto"><table><thead><tr><th>پیام</th><th>خودرو</th><th>سال</th><th>قیمت خام</th><th>کارکرد</th><th>دلیل</th></tr></thead><tbody>
          <tr *ngFor="let item of validationRows.slice(validationPage * 50, (validationPage + 1) * 50)"><td><a [href]="'https://t.me/' + item.ChannelUsername + '/' + item.TelegramMessageId" target="_blank" rel="noopener noreferrer">{{ item.ChannelUsername }}/{{ item.TelegramMessageId }}</a></td><td>{{ item.Model }} {{ item.Trim }}</td><td>{{ item.Year ?? '—' }}</td><td>{{ item.RawPrice ?? '—' }}</td><td>{{ item.Condition }} / {{ item.Mileage ?? '—' }}</td><td>{{ item.Reason }}</td></tr>
        </tbody></table></div>
        <button class="secondary" (click)="validationPage = validationPage - 1" [disabled]="validationPage === 0">قبلی</button>
        <button class="secondary" (click)="validationPage = validationPage + 1" [disabled]="(validationPage + 1) * 50 >= validationRows.length">بعدی</button>
      </ng-container>
    </div>
    <div class="panel" *ngIf="tab === 'rejected'">
      <h2>گروه‌های قیمت ردشده <span>({{ rejected.length }})</span></h2>
      <p *ngIf="!results">جزئیات رد قیمت در پاسخ API موجود نیست.</p>
      <p *ngIf="results && !rejected.length">گروه ردشده‌ای در این گزارش ثبت نشده است.</p>
      <div class="rejection" *ngFor="let item of rejected">
        <div><strong>خودرو {{ item.Name || item.CarId }} · سال {{ item.Year }} · وضعیت {{ item.Status || 'نامشخص' }}</strong><span class="pill">نیازمند بررسی</span></div>
        <p>قیمت‌های بررسی‌شده: {{ (item.CandidatePricesBillion ?? []).join('، ') || '—' }} میلیارد تومان</p>
        <small>علت: {{ item.Reason || 'علت رد توسط API مشخص نشده است' }}</small>
      </div>
    </div>

    <div class="panel" *ngIf="tab === 'channels'">
      <h2>خطاهای کانال‌ها <span>({{ channelErrors.length }})</span></h2>
      <p *ngIf="!channelErrors.length">خطای کانالی در آخرین گزارش ثبت نشده است.</p>
      <div class="channel" *ngFor="let item of channelErrors">
        <strong dir="ltr">{{ item.name }}</strong><span>{{ item.reason }}</span>
      </div>
      <p class="hint">این گزارش خطای دریافت را نشان می‌دهد؛ خصوصی‌بودن کانال بدون بررسی مستقل قطعی نیست.</p>
    </div>

  </section>`,
  styles: [`
    :host{display:block;font-family:inherit;color:#483a21}.telegram-admin{max-width:1450px;margin:auto}
    .hero{display:flex;align-items:center;justify-content:space-between;gap:20px;flex-wrap:wrap;background:linear-gradient(120deg,#fff,#fff7df);border:1px solid #ecdcb0;border-radius:22px;padding:26px}
    .eyebrow{color:#a17b22;font-weight:800;font-size:12px}.hero h1{font-size:26px;margin:8px 0}.hero p{margin:0;max-width:650px;line-height:2;color:#76674e}
    .actions{display:flex;flex-wrap:wrap;gap:10px}button{cursor:pointer;font-family:inherit;font-weight:800;border-radius:12px;padding:12px 18px;border:1px solid #e5d5a7}
    button:disabled{opacity:.55;cursor:not-allowed}.primary{background:#a98127;color:white;border-color:#a98127}.secondary{background:white;color:#745617}
    .notice{margin-top:16px;padding:14px 18px;border-radius:12px;background:#fff0ef;color:#a52e2e}.notice.info{background:#f8f3e7;color:#705b34}
    .summary,.explain,.panel{background:#fff;border:1px solid #eee3c8;border-radius:20px;padding:20px;margin-top:18px}
    .summary-head{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;color:#82765f;font-size:13px;margin-bottom:16px}
    .status{background:#e7f7ed;color:#167342;padding:7px 12px;border-radius:999px;font-weight:800}.status.warn{background:#fff1d5;color:#9b6500}.status.running{background:#e7f0ff;color:#235bb3}
    .metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.metrics article{border-radius:14px;background:#fbf8f1;padding:18px;display:flex;flex-direction:column;gap:7px}
    .metrics small,.metrics span{color:#87765c}.metrics strong{font-size:29px;color:#624913}.metrics span{font-size:12px}
    h2{font-size:18px;margin:0 0 16px}.steps{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}.steps div{background:#fbf8f1;border-radius:12px;padding:12px;display:flex;align-items:center;gap:9px;font-size:13px}
    .steps b{background:#e5c777;color:#624913;padding:5px 9px;border-radius:9px}.explain p,.hint{color:#82765f;font-size:13px;line-height:2}
    .tabs{display:flex;gap:8px;flex-wrap:wrap;margin-top:18px}.tabs button{background:#fff;color:#765f30}.tabs button.selected{background:#a98127;color:#fff}
    .panel{min-height:180px}.panel h2 span{font-size:13px;color:#a98127}.table-wrap{overflow-x:auto}table{width:100%;border-collapse:collapse;min-width:680px;text-align:right}
    th,td{padding:13px;border-bottom:1px solid #f0e8d6;font-size:13px}th{background:#fbf6e9}.rejection{padding:15px;border:1px solid #f2d9d2;border-radius:13px;margin:10px 0;background:#fffaf8}
    .rejection>div{display:flex;justify-content:space-between;gap:12px}.rejection p{margin:10px 0}.rejection small{color:#9b6555}.pill{background:#ffebe6;color:#a23d2a;border-radius:30px;padding:4px 9px;font-size:12px}
    .channel{display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;padding:14px;border-bottom:1px solid #eee3c8}.channel span{color:#967454;font-size:12px;max-width:70%}
    .bad{color:#ac2929}footer{font-size:12px;color:#8c7e66;margin:18px 0}
    @media(max-width:900px){.metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.steps{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media(max-width:540px){.hero{padding:17px}.hero h1{font-size:21px}.actions{width:100%}.actions button{flex:1}.metrics{gap:8px}.metrics article{padding:12px}.metrics strong{font-size:23px}.steps{grid-template-columns:1fr}.channel span{max-width:100%}}

:host{color:var(--maya-text)}.hero,.summary,.explain,.panel{background:var(--maya-surface);border-color:var(--maya-border)}.hero{background:radial-gradient(ellipse at top right,#382c18,transparent 65%),var(--maya-surface)}.eyebrow,.metrics strong,.panel h2 span{color:var(--maya-primary-light)}.hero p,.summary-head,.metrics small,.metrics span,.explain p,.hint,.channel span,footer{color:var(--maya-muted)}.metrics article,.steps div,th{background:var(--maya-surface-raised)}.steps b,.primary,.tabs button.selected{background:var(--maya-primary);color:var(--maya-bg)}button,.secondary,.tabs button{border-color:var(--maya-border);min-height:44px}.secondary,.tabs button:not(.selected){background:var(--maya-surface-raised);color:var(--maya-primary-light)}.notice,.rejection{background:var(--maya-surface-raised);color:var(--maya-danger);border:1px solid var(--maya-border)}.notice.info,.rejection small{color:var(--maya-muted)}.status{background:var(--maya-bg);color:var(--maya-success)}.status.warn{background:var(--maya-bg);color:var(--maya-primary-light)}.status.running{background:var(--maya-bg);color:#93c5fd}.pill,.bad{background:var(--maya-bg);color:var(--maya-danger)}th,td,.channel{border-color:var(--maya-border)}th{color:var(--maya-primary-light)}.rejection>div{flex-wrap:wrap}

.panel .table-wrap{border:1px solid var(--maya-border);border-radius:12px}.panel table th{position:sticky;top:0}.panel table td strong{color:var(--maya-primary-light);font-variant-numeric:tabular-nums}.panel table tbody tr:nth-child(even){background:var(--maya-surface-raised)}.panel table td{overflow-wrap:anywhere}.rejection{border-inline-start:3px solid var(--maya-danger);color:var(--maya-text)}.rejection small{display:block;padding:10px;background:var(--maya-bg);border-radius:8px;overflow-wrap:anywhere}.rejection p{line-height:1.9}.panel h2{line-height:1.8}
  `]
})
export class TelegramManagementComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly baseUrl = (environment.apiUrl.endsWith('/') ? environment.apiUrl.slice(0, -1) : environment.apiUrl) + '/admin/telegram';
  private readonly reportUrl = this.baseUrl + '/results';
  exporting = false;
  loading = false;
  starting = false;
  error = '';
  detailsError = '';
  referencesLoading = false;
  referencesError = '';
  references: ScanReference[] | null = null;
  private trackingScan = false;
  private referenceRequest?: Subscription;
  scan: ScanStatus | null = null;
  results: ScanResults | null = null;
  tab: 'overview' | 'approved' | 'rejected' | 'channels' | 'validation' = 'overview';
  readonly tabs: ReadonlyArray<{ id: 'overview' | 'approved' | 'rejected' | 'channels' | 'validation'; label: string }> = [
    { id: 'overview', label: 'نمای کلی' },
    { id: 'approved', label: 'مراجع تأییدشده' },
    { id: 'rejected', label: 'قیمت‌های ردشده' },
    { id: 'channels', label: 'وضعیت کانال‌ها' },
    { id: 'validation', label: 'گزارش اعتبارسنجی' }
  ];

  ngOnInit(): void { this.refresh(); }
  get isRunning(): boolean { return this.trackingScan || this.isActiveScan(this.scan); }

  private isActiveScan(scan: ScanStatus | null): boolean {
    return scan?.status === 'Running' || scan?.status === 'Queued';
  }
  private finishRefresh(): void {
    this.loading = false;
    this.changeDetector.markForCheck();
  }

  // SavedCars is the number of inserted rows, not the total active references.
  // Never substitute approved/inserted counts for the persisted active total.
  private get hasFinishedReport(): boolean {
    return !this.isRunning && (this.scan?.status === 'Completed' || this.scan?.status === 'PartialSuccess');
  }
  get activeReferenceCount(): number | null {
    if (!this.hasFinishedReport || this.referencesLoading || this.referencesError) return null;
    return this.results?.activeReferenceCars ?? null;
  }
  get insertedCarCount(): number | null {
    if (!this.hasFinishedReport) return null;
    if (this.scan?.savedCars != null) return this.scan.savedCars;
    if (this.referencesLoading || this.referencesError) return null;
    return this.results?.insertedCars ?? this.results?.SavedCars ?? null;
  }

  get rejected(): RejectedReference[] { return this.results?.RejectedReferences ?? []; }
  get channelErrors(): { name: string; reason: string }[] {
    const errors = this.results?.ChannelErrors ?? this.scan?.channelErrors ?? {};
    return Object.entries(errors).map(([name, reason]) => ({ name, reason }));
  }

  validationReason = '';
  validationPage = 0;
  get validationRows(): ValidationRow[] {
    const rows = this.results?.validationReport?.Items ?? [];
    return this.validationReason ? rows.filter(x => x.Reason === this.validationReason) : rows;
  }
  downloadValidation(): void {
    const report = this.results?.validationReport;
    if (!report || typeof document === 'undefined') return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], {type:'application/json;charset=utf-8'}));
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = 'telegram-validation-' + new Date().toISOString().replace(/[:.]/g,'-') + '.json';
    document.body.appendChild(anchor);
    try { anchor.click(); } finally { anchor.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); }
  }
  downloadReport(): void {
    if (typeof document === 'undefined' || this.exporting) return;
    this.exporting=true;this.detailsError='';
    this.http.get<ScanStatus | ScanResults>(this.reportUrl).pipe(timeout(45000),takeUntilDestroyed(this.destroyRef)).subscribe({
      next:payload=>{
        try {
          if (!payload || typeof payload !== 'object') throw new Error('Invalid report');
          const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json;charset=utf-8'}));
          const anchor=document.createElement('a');anchor.href=url;anchor.download='telegram-scan-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
          document.body.appendChild(anchor);
          try{anchor.click();}finally{anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
        }catch{this.detailsError='ساخت فایل JSON ناموفق بود.';}
        this.exporting=false;this.changeDetector.markForCheck();
      },
      error:()=>{this.exporting=false;this.detailsError='دریافت خروجی JSON ناموفق بود.';this.changeDetector.markForCheck();}
    });
  }
  loadReferences(): void {
    this.referenceRequest?.unsubscribe();
    this.referencesLoading = true;
    this.referencesError = '';
    this.referenceRequest = this.http.get<ScanStatus | ScanResults>(this.reportUrl).pipe(
      timeout({ first: 15_000 }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: payload => {
        const raw = ('results' in payload ? payload.results : payload) as ScanResults | null;
        const data = raw as (ScanResults & { references?: ScanReference[]; rejectedReferences?: RejectedReference[] }) | null;
        this.references = data?.References ?? data?.references ?? [];
        this.results = data ? { ...data, References: this.references, RejectedReferences: data.RejectedReferences ?? data.rejectedReferences ?? [] } : null;
        this.referencesLoading = false;
        this.changeDetector.markForCheck();
      },
      error: () => {
        this.referencesError = 'دریافت گزارش مراجع اسکن ناموفق بود.';
        this.referencesLoading = false;
        this.changeDetector.markForCheck();
      },
    });
  }

  refresh(): void {
    if (this.loading || this.referencesLoading) return;
    this.loading = true; this.error = ''; this.detailsError = '';
    this.http.get<ScanStatus>(this.baseUrl + '/status').pipe(
      timeout({ first: 12_000 }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: status => {
        this.scan = status;
        if (this.isActiveScan(status)) this.trackScan(status.startedAt, true);
        this.loadReferences();
        this.finishRefresh();
      },
      error: (err: HttpErrorResponse) => {
        this.scan = null;
        this.results = null;
        this.error = err.status === 401 || err.status === 403
          ? 'برای مشاهده گزارش باید با حساب مدیر وارد شوید.'
          : 'دریافت وضعیت اسکن ممکن نشد. مسیر API یا اتصال سرور را بررسی کنید.';
        this.finishRefresh();
      }
    });
  }

  private trackScan(previousStart?: string, observedActive = false): void {
    if (this.trackingScan) return;
    this.trackingScan = true;
    const startedWatching = Date.now();
    const readStatus = () => timer(3_000).pipe(
      switchMap(() => this.http.get<ScanStatus>(this.baseUrl + '/status').pipe(
        timeout({ first: 10_000 }),
        catchError((error: unknown) => {
          if (error instanceof HttpErrorResponse && (error.status === 401 || error.status === 403)) {
            return throwError(() => error);
          }
          return of(null);
        }),
      )),
    );

    readStatus().pipe(
      expand(status => {
        if (status) {
          this.scan = status;
          if (this.isActiveScan(status)) observedActive = true;
          else if (observedActive || (status.startedAt && status.startedAt !== previousStart)) return EMPTY;
          this.changeDetector.markForCheck();
        }
        return Date.now() - startedWatching < 10 * 60_000 ? readStatus() : EMPTY;
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      complete: () => {
        if (this.destroyRef.destroyed) return;
        this.trackingScan = false;
        this.loadReferences();
        this.changeDetector.markForCheck();
      },
      error: () => {
        this.trackingScan = false;
        this.error = 'دریافت وضعیت اسکن ناموفق بود.';
        this.changeDetector.markForCheck();
      },
    });
  }

  startScan(): void {
    if (this.loading || this.isRunning || this.starting || !confirm('اسکن دستی تلگرام شروع شود؟')) return;
    this.starting = true; this.error = '';
    this.http.post(this.baseUrl + '/scan', {}).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.starting = false;
        this.trackScan(this.scan?.startedAt);
        this.changeDetector.markForCheck();
      },
      error: (err: HttpErrorResponse) => {
        this.starting = false;
        this.error = err.status === 409 ? 'یک اسکن دیگر در حال اجراست.' :
          'درخواست اجرای اسکن پذیرفته نشد. مسیر API اجرای دستی را بررسی کنید.';
        this.changeDetector.markForCheck();
      }
    });
  }
  statusLabel(status?: string): string {
    return ({ Running: 'در حال اجرا', Queued: 'در صف', Completed: 'تکمیل‌شده',
      PartialSuccess: 'تکمیل با هشدار', Failed: 'ناموفق', Pending: 'هنوز اجرا نشده' } as Record<string, string>)[status ?? ''] ?? 'نامشخص';
  }
  formatDate(value?: string): string {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('fa-IR');
  }
}
