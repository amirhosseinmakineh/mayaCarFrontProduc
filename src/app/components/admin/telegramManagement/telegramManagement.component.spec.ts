import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TelegramManagementComponent } from './telegramManagement.component';

describe('Telegram scan dashboard counters', () => {
  let fixture: ComponentFixture<TelegramManagementComponent>;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TelegramManagementComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(TelegramManagementComponent);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const statusRequest = () => http.expectOne(req => req.method === 'GET' && req.url.endsWith('/admin/telegram/status'));
  const reportRequest = () => http.expectOne(req => req.method === 'GET' && req.url.endsWith('/admin/telegram/results'));

  function load(status: object, results: object | null): void {
    fixture.detectChanges();
    statusRequest().flush(status);
    reportRequest().flush({ status: 'Completed', results });
    fixture.detectChanges();
  }

  function metric(label: string): string {
    const elements = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.metrics article'));
    const article = elements.find(el => el.querySelector('small')?.textContent?.trim() === label);
    if (!article) throw new Error('Metric not found: ' + label);
    return article.querySelector('strong')?.textContent?.trim() ?? '';
  }

  it('renders 379 active references and 45 new inserts as independently labeled counts', () => {
    load({ status: 'Completed', referenceCount: 379, savedCars: 45 },
      { ReferenceCount: 379, SavedCars: 45, activeReferenceCars: 379, insertedCars: 45, References: [] });
    expect(metric('گروه‌های مرجع معتبر')).toBe('379');
    expect(metric('خودروهای مرجع فعال')).toBe('379');
    expect(metric('خودروهای جدید درج‌شده')).toBe('45');
    expect(fixture.nativeElement.textContent).not.toContain('خودروهای به‌روزشده');
  });

  it('does not imply that zero new rows means zero active references', () => {
    load({ status: 'Completed', referenceCount: 379, savedCars: 0 },
      { activeReferenceCars: 379, insertedCars: 0, References: [] });
    expect(metric('خودروهای مرجع فعال')).toBe('379');
    expect(metric('خودروهای جدید درج‌شده')).toBe('0');
  });

  it('shows retained active references when a zero-result refresh is skipped', () => {
    load({ status: 'Completed', referenceCount: 0, savedCars: 0 },
      { ReferenceCount: 0, activeReferenceCars: 379, insertedCars: 0, refreshSkipped: true, References: [] });
    expect(metric('گروه‌های مرجع معتبر')).toBe('0');
    expect(metric('خودروهای مرجع فعال')).toBe('379');
    expect(metric('خودروهای جدید درج‌شده')).toBe('0');
  });

  it('keeps the active total unknown for legacy reports without the persisted active count', () => {
    load({ status: 'Completed', referenceCount: 379, savedCars: 45 },
      { ReferenceCount: 379, SavedCars: 45, References: [] });
    expect(metric('خودروهای مرجع فعال')).toBe('—');
    expect(metric('خودروهای جدید درج‌شده')).toBe('45');
  });

  it('uses the report insertedCars when the status does not include SavedCars', () => {
    load({ status: 'PartialSuccess', referenceCount: 379 },
      { activeReferenceCars: 379, insertedCars: 45, References: [] });
    expect(metric('خودروهای مرجع فعال')).toBe('379');
    expect(metric('خودروهای جدید درج‌شده')).toBe('45');
  });

  it('does not show stale completed totals while another scan is running', () => {
    load({ status: 'Completed', referenceCount: 379, savedCars: 45 },
      { activeReferenceCars: 379, insertedCars: 45, References: [] });
    fixture.componentInstance.scan = { status: 'Running', referenceCount: 0, savedCars: 0 };
    fixture.detectChanges();
    expect(metric('خودروهای مرجع فعال')).toBe('—');
    expect(metric('خودروهای جدید درج‌شده')).toBe('—');
  });

  it('does not show a stale active total during report loading or after a report failure', () => {
    fixture.detectChanges();
    statusRequest().flush({ status: 'Completed', referenceCount: 379, savedCars: 45 });
    fixture.detectChanges();
    expect(metric('خودروهای مرجع فعال')).toBe('—');
    reportRequest().flush('Unavailable', { status: 503, statusText: 'Unavailable' });
    fixture.detectChanges();
    expect(metric('خودروهای مرجع فعال')).toBe('—');
    expect(metric('خودروهای جدید درج‌شده')).toBe('45');
  });
});
