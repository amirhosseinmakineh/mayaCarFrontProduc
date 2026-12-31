import { CommonModule } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { exhaustMap, finalize, switchMap, take, takeWhile, timer } from 'rxjs';
import { environment } from '../../../environments/environment';

interface LivePriceRow {
  model: string; trim: string; year: number; persianYear: number;
  priceToman: number; sampleCount: number; independentSources: number; company?: string;
}
interface LivePriceResult {
  checkedAt: string; successfulChannels: number; failedChannels: number; prices: LivePriceRow[];
}
interface Status { status: 'running' | 'completed' | 'failed'; result?: LivePriceResult; }

@Component({
  selector: 'app-live-price',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="lookup" dir="rtl">
      <h1>استعلام لحظه‌ای قیمت خودرو</h1>
      <p>قیمت مرجع از پیام‌های تازه تلگرام در ۲۴ ساعت اخیر محاسبه می‌شود.</p>
      <form (ngSubmit)="search()" class="search">
        <label for="vehicle-name">نام خودرو</label>
        <div class="controls">
          <input id="vehicle-name" name="vehicleName" [(ngModel)]="name" maxlength="100" required
            placeholder="مثلاً پژو ۲۰۷ اتوماتیک" [disabled]="loading()">
          <button type="submit" [disabled]="loading() || name.trim().length < 2">استعلام قیمت</button>
        </div>
      </form>
      @if (loading()) { <p role="status">در حال دریافت و مقایسه پیام‌های تازه تلگرام؛ ممکن است چند دقیقه طول بکشد.</p> }
      @if (error()) { <p role="alert" class="error">{{error()}}</p> }
      @if (result(); as data) {
        <p class="meta">زمان استعلام: {{data.checkedAt | date:'medium'}} · {{data.successfulChannels}} کانال بررسی شد</p>
        @if (data.failedChannels > 0) { <p role="status">{{data.failedChannels}} کانال در دسترس نبود؛ نتیجه بر اساس کانال‌های پاسخ‌گو است.</p> }
        @if (!data.prices.length) { <p role="status">قیمت قابل تأیید برای این خودرو پیدا نشد. نام یا تیپ دیگری را امتحان کنید.</p> }
        @for (row of data.prices; track $index) {
          <article class="result">
            <div><h2>{{row.model}} {{row.trim}}</h2>
              <p>سال میلادی: {{row.year}} · شمسی: {{row.persianYear}} · {{row.sampleCount}} آگهی معتبر · {{row.independentSources}} منبع مستقل</p>
            </div>
            <a routerLink="/installment" [queryParams]="{price:row.priceToman}" aria-label="محاسبه اقساط با قیمت مرجع">{{row.priceToman | number:'1.0-0'}} تومان</a>
          </article>
        }
        <p class="meta">قیمت‌ها برآورد بازار بر اساس آگهی‌ها هستند، نه پیشنهاد قطعی فروش.</p>
      }
    </main>`,
  styles: [`
    .lookup{max-width:900px;margin:32px auto;padding:24px;color:var(--maya-text);font-family:var(--maya-font)}
    h1{font-size:clamp(22px,4vw,36px);margin:0 0 16px} p{line-height:1.75}
    .search,.result{border:1px solid var(--maya-border);border-radius:14px;padding:18px;margin:16px 0;background:var(--maya-surface-raised)}
    label{display:block;font-weight:700;margin-bottom:8px}.controls{display:flex;gap:12px;flex-wrap:wrap}
    input{flex:1;min-width:180px;padding:12px;border:1px solid var(--maya-border);border-radius:8px;background:var(--maya-bg);color:var(--maya-text);font:inherit}
    button{padding:12px 20px;border:0;border-radius:8px;background:var(--maya-primary);color:var(--maya-bg);font:inherit;font-weight:700;cursor:pointer}button:disabled{opacity:.55;cursor:not-allowed}
    .result{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}.result h2{font-size:18px;margin:0}.result p{margin:6px 0;color:var(--maya-muted)}
    .result a{font-weight:800;color:var(--maya-primary-light);text-underline-offset:4px}.meta{color:var(--maya-muted)}.error{color:#d94747}
  `]
})
export class LivePriceComponent {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  private readonly url = environment.apiUrl + '/telegram/live-price';
  name = '';
  readonly loading = signal(false);
  readonly result = signal<LivePriceResult | null>(null);
  readonly error = signal('');

  search(): void {
    const name = this.name.trim();
    if (this.loading() || name.length < 2 || name.length > 100) return;
    this.loading.set(true);
    this.result.set(null);
    this.error.set('');
    this.http.post<{id:string}>(this.url, {name}).pipe(
      switchMap(({id}) => timer(0, 2000).pipe(
        exhaustMap(() => this.http.get<Status>(this.url + '/' + encodeURIComponent(id))),
        take(160), takeWhile(state => state.status === 'running', true))),
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loading.set(false))
    ).subscribe({
      next: state => {
        if (state.status === 'completed' && state.result) this.result.set(state.result);
        if (state.status === 'failed') this.error.set('استعلام تلگرام ناموفق بود. دوباره تلاش کنید.');
      },
      error: (err: HttpErrorResponse) => this.error.set(err.status === 429
        ? 'استعلام دیگری در حال انجام است؛ کمی بعد دوباره تلاش کنید.'
        : 'استعلام قیمت در دسترس نیست. دوباره تلاش کنید.'),
      complete: () => { if (!this.result() && !this.error()) this.error.set('مهلت استعلام پایان یافت. دوباره تلاش کنید.'); }
    });
  }
}
