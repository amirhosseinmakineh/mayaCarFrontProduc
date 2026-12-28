import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { CarService, CarFamily } from '../../services/car/car.service';
import { HomeComponent } from './home.component';
import { Car } from '../../models/car/car';
import { cleanVehicleLabel, colorLabel, gearboxLabel } from '../../models/car/vehicle-display';

describe('HomeComponent gearbox evidence', () => {
  const label = (name: string, tipName = '') =>
    gearboxLabel({ id: 1, name, tipName } as Car);

  it('uses the API gearbox when the public name has no gearbox marker', () => {
    expect(gearboxLabel({ id: 1, name: 'آریزو 8', transmission: 'Automatic' })).toBe('اتوماتیک');
    expect(gearboxLabel({ id: 1, name: 'کی ام سی T8', transmission: 'Manual' })).toBe('دنده‌ای');
    expect(gearboxLabel({ id: 1, name: 'فونیکس FX برقی', transmission: 'SingleSpeed' })).toBe('تک‌سرعته برقی');
  });

  it('does not override an authoritative unknown with a name heuristic', () => {
    expect(gearboxLabel({ id: 1, name: 'النترا اتوماتیک', transmission: 'Unknown', transmissionSource: 'Conflict' })).toBe('گیربکس نامشخص');
  });

  it('identifies an explicitly automatic Tara', () => {
    expect(label('تارا v4 اتوماتیک')).toBe('اتوماتیک');
  });

  it('identifies an explicitly manual Tara', () => {
    expect(label('تارا v4', 'دنده ای')).toBe('دنده‌ای');
  });

  it('does not infer gearbox from V4 trim code', () => {
    expect(label('تارا v4')).toBe('گیربکس نامشخص');
  });

  it('does not guess when automatic and manual evidence conflict', () => {
    expect(label('تارا v4 اتومات دنده')).toBe('گیربکس نامشخص');
  });
});

describe('HomeComponent market price cards', () => {
  let fixture: ComponentFixture<HomeComponent>;
  const domestic: CarFamily[] = [{
    companyId: 1, company: 'ایران خودرو', title: 'تارا', modelIds: [1], count: 1,
    cars: [{ id: 1, name: 'تارا', condition: 'Zero', marketPrice: 1250000000 }]
  }];
  const foreign: CarFamily[] = [{
    companyId: 2, company: 'بهمن موتور', title: 'فیدلیتی', modelIds: [2], count: 5,
    cars: [
      { id: 2, name: 'فیدلیتی پرایم', condition: 'Used', minMileage: 10000, maxMileage: 20000, transmission: 'Automatic', availableColors: ['قرمز', 'مشکی'], marketPrice: 2500000000, price: 2400000000 },
      { id: 3, name: 'فیدلیتی پرستیژ', price: 3200000000 },
      { id: 4, name: 'فیدلیتی بدون قیمت' },
      { id: 5, name: 'فیدلیتی قیمت صفر', marketPrice: 0 },
      { id: 6, name: 'فیدلیتی قیمت نامعتبر', marketPrice: -1 }
    ]
  }];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [
        provideRouter([]),
        { provide: CarService, useValue: {
          getFamilies: (category: 'domestic' | 'foreign') => of(category === 'domestic' ? domestic : foreign)
        }}
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(HomeComponent);
    fixture.componentInstance.markets.forEach(market => fixture.componentInstance.load(market));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  function card(name: string): HTMLElement {
    const element = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('.market-card'))
      .find(item => item.querySelector('h3')?.textContent?.trim() === name);
    if (!element) throw new Error('Card not rendered: ' + name);
    return element;
  }

  it('renders the foreign market price rather than hiding it behind the contact link', () => {
    const element = card('فیدلیتی پرایم');
    expect(element.querySelector('.card-gearbox')?.textContent).toContain('اتوماتیک');
    expect(element.querySelector('.market-price')?.textContent).toContain('2,500,000,000 تومان');
    expect(element.querySelector('.market-price')?.textContent).not.toContain('2,400,000,000');
    expect(element.querySelector('.purchase')?.getAttribute('href')).toBe('/contact-us');
  });

  it('shows zero, used and unknown conditions without guessing from vehicle names', () => {
    expect(card('تارا').querySelector('.card-condition')?.textContent).toContain('صفر');
    expect(card('فیدلیتی پرایم').querySelector('.card-condition')?.textContent).toContain('کارکرده');
    expect(card('فیدلیتی پرستیژ').querySelector('.card-condition')?.textContent).toContain('نامشخص');
  });

  it('uses the legacy price when the foreign marketPrice is absent', () => {
    expect(card('فیدلیتی پرستیژ').querySelector('.market-price')?.textContent).toContain('3,200,000,000 تومان');
  });

  it('shows an unavailable price instead of a fabricated amount for missing, zero, or negative prices', () => {
    for (const name of ['فیدلیتی بدون قیمت', 'فیدلیتی قیمت صفر', 'فیدلیتی قیمت نامعتبر']) {
      const element = card(name);
      const price = element.querySelector('.market-price')?.textContent;
      expect(price).toContain('قیمت اعلام نشده');
      expect(price).not.toContain('تومان');
      expect(element.querySelector('.purchase')).not.toBeNull();
    }
  });

  it('uses white only as a default and preserves actual colors and evidenced mileage', () => {
    expect(card('تارا').querySelector('.card-color')?.textContent).toContain('سفید');
    expect(card('فیدلیتی پرایم').querySelector('.card-color')?.textContent).toContain('قرمز، مشکی');
    expect(card('فیدلیتی پرایم').querySelector('.card-mileage')?.textContent).toContain('کیلومتر');
  });

  it('continues displaying domestic prices and the details link', () => {
    const element = card('تارا');
    expect(element.querySelector('.market-price')?.textContent).toContain('1,250,000,000 تومان');
    expect(element.querySelector('.detail-arrow')?.getAttribute('href')).toBe('/carDetail/1');
    expect(element.querySelector('.purchase')).toBeNull();
  });
});

describe('Public vehicle display normalization', () => {
  it('removes the exact advertisement words from the reported production titles', () => {
    expect(cleanVehicleLabel('اریزو 8 سنداماده')).toBe('اریزو 8');
    expect(cleanVehicleLabel('النترا هرمس فعال')).toBe('النترا هرمس');
    expect(cleanVehicleLabel('اریزو 8 پرو')).toBe('اریزو 8 پرو');
  });

  it('handles spaced, joined and half-spaced promotional variants and adjacent terms', () => {
    expect(cleanVehicleLabel('تارا سند آماده فعال')).toBe('تارا');
    expect(cleanVehicleLabel('تارا سند‌آماده گل‌ها')).toBe('تارا');
    expect(cleanVehicleLabel('تارا گلها سنداماده')).toBe('تارا');
    expect(cleanVehicleLabel('تارا V4 - تحویل فوری')).toBe('تارا V4');
    expect(cleanVehicleLabel('تارا V4 قابل تحویل')).toBe('تارا V4');
    expect(cleanVehicleLabel('النترا هرمس با پلاک')).toBe('النترا هرمس');
  });

  it('preserves real model/trim names and does not remove a partial word', () => {
    for (const name of ['تارا V4 اتوماتیک', 'آریزو 8 پرو', 'فیدلیتی پرایم', 'النترا هرمس', 'KMC T8', 'فعالیت']) {
      expect(cleanVehicleLabel(name)).toBe(name);
    }
  });

  it('defaults to white only when no real color is supplied', () => {
    const car = { id: 1, name: 'تارا' };
    expect(colorLabel(car)).toBe('سفید');
    expect(colorLabel({ ...car, color: null, availableColors: [] })).toBe('سفید');
    expect(colorLabel({ ...car, color: 'نامشخص', availableColors: [' ', 'اعلام نشده'] })).toBe('سفید');
    expect(colorLabel({ ...car, color: 'مشکی' })).toBe('مشکی');
    expect(colorLabel({ ...car, color: 'سفید', availableColors: ['قرمز', 'مشکی', 'قرمز'] })).toBe('قرمز، مشکی');
  });
});
