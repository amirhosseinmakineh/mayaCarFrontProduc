import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { CarService, CarFamily } from '../../services/car/car.service';
import { HomeComponent } from './home.component';
import { Car } from '../../models/car/car';
import { cleanVehicleLabel, colorLabel, gearboxLabel, needsPurchaseContact, vehicleYearLabel, vehicleCompanyName, vehicleMarket } from '../../models/car/vehicle-display';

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

describe('Production catalog title regression cases (28 December 2026)', () => {
  // Phone-like examples are synthetic; never put actual contact numbers in tests.
  const cases: ReadonlyArray<readonly [string, string]> = [
    ["جک t9 سر کاپوت لیسه جزیی", "جک t9"],
    ["جک t9 سر کاپوت لیسه جزئی", "جک t9"],
    ["جک t9 با لوازم", "جک t9"],
    ["جک t8 فول لوازم", "جک t8"],
    ["جک j7 بیتوضیح", "جک j7"],
    ["جک j7 جی7", "جک j7"],
    ["جک sr3 اخر", "جک sr3"],
    ["جک x5 مدارک", "جک x5"],
    ["جک x5 تریلی", "جک x5"],
    ["جک ایکس 5 kmc x5", "جک x5"],
    ["ساینا s اس", "ساینا s"],
    ["ساینا s اس با 9", "ساینا s"],
    ["ساینا s تکسوز ظبط", "ساینا s تکسوز"],
    ["ساینا s تکسوز ضبط", "ساینا s تکسوز"],
    ["ساینا s رو با", "ساینا s"],
    ["ساینا s ضبط", "ساینا s"],
    ["ساینا اس باضبط", "ساینا s"],
    ["ساینا اس با", "ساینا s"],
    ["ساینا دوگانه gx با", "ساینا دوگانه gx"],
    ["سایپا کوییک gx با ضبط", "کوییک gx"],
    ["نیسان دوگانه ex با باربند شرکتی", "نیسان دوگانه ex"],
    ["نیسان دوگانه exخاکستری", "نیسان دوگانه ex"],
    ["نیسان دوگانه اپشنال", "نیسان دوگانه اپشنال"],
    ["نیسان دوگانه اکسند", "نیسان دوگانه اکستند"],
    ["نیسان دوگانه سوزه اپشنال", "نیسان دوگانه اپشنال"],
    ["نیسان التیما التیما", "نیسان التیما"],
    ["نیسان التیما کارتکس", "نیسان التیما"],
    ["نیسان تکسوز اکستند ex اداره تحویلی", "نیسان تکسوز اکستند ex"],
    ["بهمن فیدلیتی 7 الیت", "فیدلیتی الیت 7 نفره"],
    ["فیدلیتی الیت 7 10", "فیدلیتی الیت 7 نفره"],
    ["فیدلیتی الیت 7 نفره 10پر", "فیدلیتی الیت 7 نفره"],
    ["فیدلیتی الیت 7 نفره رینگ 10", "فیدلیتی الیت 7 نفره"],
    ["فیدلیتی الیت 7 نفره 10", "فیدلیتی الیت 7 نفره"],
    ["فیدلیتی الیت 7", "فیدلیتی الیت 7 نفره"],
    ["فیدلیتی پرستیز 7 داخل", "فیدلیتی پرستیژ 7"],
    ["ایران تارا v1 دنده", "تارا v1 دنده"],
    ["ایران تارا v4", "تارا v4"],
    ["ایران تارا v4 توربو", "تارا v4 توربو"],
    ["ایران تارا توربو", "تارا توربو"],
    ["تارا v1 وی 1", "تارا v1"],
    ["تارا وی1 v1 دنده", "تارا v1 دنده"],
    ["تارا v4 وی 4 توربو", "تارا v4 توربو"],
    ["تارا اتوماتیک وی 4 v4", "تارا اتوماتیک v4"],
    ["تارا وی یک", "تارا v1"],
    ["دنا 6 6 سرعته", "دنا 6 سرعته"],
    ["دنا 6دنده مشکى دنده", "دنا 6 دنده"],
    ["دنا اتوماتیک اپشنال اپشنال", "دنا اتوماتیک اپشنال"],
    ["دنا شش سرعته لیسه جزیی", "دنا شش سرعته"],
    ["دنا 6 سرعته 6 سرعته بدون رینگ", "دنا 6 سرعته بدون رینگ"],
    ["دنا 6 سرعته دنده دنا 6 سرعته دنده رینگ", "دنا 6 سرعته دنده رینگ"],
    ["دنا 6دنده مشکى اپکویى رفته 09120000000 دنده", "دنا 6 دنده"],
    ["دنا اتوماتیک بیمه یسال", "دنا اتوماتیک"],
    ["دنا اپشنال ر وز نمایشگاه گل میخ", "دنا اپشنال"],
    ["دنا اتوماتیک اپشنال تریلی", "دنا اتوماتیک اپشنال"],
    ["دنا پلاس 6 سرعته کالج", "دنا پلاس 6 سرعته"],
    ["دنا پلاس 6 سرعته 6 دنده", "دنا پلاس 6 سرعته"],
    ["اریزو 6 جی تی اریزو 6 gt", "اریزو 6 gt"],
    ["ریرا ری را", "ریرا"],
    ["ری را ریرا", "ریرا"],
    ["رانا دیسک با کارشناسی", "رانا دیسک"],
    ["رانا دیسک مالیات عوارض پرداخت شده", "رانا دیسک"],
    ["سورن موتور tu5 فرداباکفی ب شرط گل لاستیک موجود 09120000000", "سورن موتور tu5"],
    ["سورن موتور پارس 7 6هزار", "سورن موتور پارس"],
    ["سورن موتور پارس 8هزار", "سورن موتور پارس"],
    ["سورن موتور پارس با میخ لاستیک", "سورن موتور پارس"],
    ["سورن پارس 9", "سورن پارس"],
    ["سورن دوگانه مخزن کوچک برقی مخزن کوچیک", "سورن دوگانه مخزن کوچک برقی"],
    ["شاهین g جی با سانروف فول", "شاهین g با سانروف فول"],
    ["شاهین g دنده با سانروف با 850", "شاهین g دنده با سانروف"],
    ["شاهین اتوماتیک cvt با سانروف بدون غروب با بر", "شاهین اتوماتیک cvt با سانروف"],
    ["شاهین gl بدون سانروف بدون", "شاهین gl بدون سانروف"],
    ["شاهین اتوماتcvt با", "شاهین اتوماتیک cvt"],
    ["شاهین اتوماتیک پلاس با فعال", "شاهین اتوماتیک پلاس"],
    ["اطلس بدون سانروف صبح", "اطلس بدون سانروف"],
    ["سورن tu5 باطلا", "سورن tu5"],
    ["سورن پلاس موتور پارس سیمی بیمه", "سورن پلاس موتور پارس سیمی"],
    ["پژو 207 اتوماتیک پانوراما و 9", "پژو 207 اتوماتیک پانوراما"],
    ["پژو 207 دنده پانوراما دستگاه دوم 09120000000", "پژو 207 دنده پانوراما"],
    ["پراید وانت gx پاششی مدارک اماده", "پراید وانت gx پاششی"],
    ["هونگچی h5 تریم", "هونگچی h5"],
    ["a3 09120000000", "a3"],
    ["لاماری اکو ناردوگری", "لاماری اکو"],
    ["لوکانو l8 سنداماده", "لوکانو l8"],
    ["پژو 207 دنده پانوراما ارتقا بدون رینگ", "پژو 207 دنده پانوراما ارتقا بدون رینگ"],
    ["اریسان با مولتی مدیا", "اریسان با مولتی مدیا"],
    ["اریسان بدون مولتی مدیا", "اریسان بدون مولتی مدیا"],
    ["شاهین g با سانروف فول", "شاهین g با سانروف فول"],
    ["پراید وانت 151 gx دیلایت بدون لاینر", "پراید وانت 151 gx دیلایت بدون لاینر"],
    ["تارا V4 اتوماتیک", "تارا V4 اتوماتیک"],
    ["فیدلیتی پرایم", "فیدلیتی پرایم"],
    ["فیدلیتی پرستیژ", "فیدلیتی پرستیژ"],
    ["نیسان دوگانه ex", "نیسان دوگانه ex"],
    ["سورن دوگانه مخزن کوچک برقی", "سورن دوگانه مخزن کوچک برقی"],
    ["چانگان cs55 مونتاژی", "چانگان cs55 مونتاژی"],
    ["جک t9 صفر", "جک t9 صفر"],
    ["پژو 207 دنده tu3", "پژو 207 دنده tu3"],
    ["اکستریم lx sx", "اکستریم lx sx"],
    ["فیدلیتی الیت", "فیدلیتی الیت"],
  ];
  for (const [raw, expected] of cases) {
    it('normalizes and remains stable: ' + raw, () => {
      const actual = cleanVehicleLabel(raw);
      expect(actual).toBe(expected);
      expect(cleanVehicleLabel(actual)).toBe(actual);
    });
  }

  it('uses explicit title color only when the structured archive color is missing/defaulted', () => {
    const car = { id: 1, name: 'نیسان دوگانه exخاکستری' };
    expect(colorLabel(car)).toBe('خاکستری');
    expect(colorLabel({ ...car, color: 'سفید', colorSource: 'DefaultWhite', availableColors: ['سفید'] })).toBe('خاکستری');
    expect(colorLabel({ ...car, color: 'قرمز', colorSource: 'ArchiveEvidence' })).toBe('قرمز');
    expect(colorLabel({ id: 2, name: 'ساینا s ضبط' })).toBe('سفید');
    expect(colorLabel({ id: 3, name: 'دنا 6دنده مشکى دنده' })).toBe('مشکی');
  });
});

describe('Public market and model year labels', () => {
  const car = (name: string, companyName: string, startDate: string): Car => ({ id: 1, name, companyName, startDate });

  it('classifies Persian and Latin Pars Khodro company spellings as domestic', () => {
    for (const brand of ['پارس خودرو', 'پارس‌خودرو', 'پارس خودرو', 'Pars Khodro', 'PARSKHODRO']) {
      const row = car('سهند', brand, '2026');
      expect(vehicleMarket(row)).toBe('domestic');
      expect(needsPurchaseContact(row, null)).toBeFalse();
      expect(vehicleYearLabel(row)).toBe('۱۴۰۵');
    }
  });

  it('recognizes Saina as Saipa even if the old public response attributed it to another brand', () => {
    for (const name of ['ساینا s', 'ساينا اس', 'سایپا ساینا دوگانه', 'SAIPA SAINA S']) {
      const row = car(name, 'پارس خودرو', '2025');
      expect(vehicleCompanyName(row)).toBe('سایپا');
      expect(vehicleMarket(row)).toBe('domestic');
      expect(vehicleYearLabel(row)).toBe('۱۴۰۴');
      expect(row.companyName).toBe('پارس خودرو');
    }
    const foreign = car('سراتو', 'کیا', '2026');
    expect(vehicleCompanyName(foreign)).toBe('کیا');
    expect(vehicleMarket(foreign)).toBe('foreign');
  });

  it('shows the Solar model year for Iranian cars without modifying the source year', () => {
    const row = car('تارا', 'ایران خودرو', '2026');
    expect(vehicleYearLabel(row)).toBe('۱۴۰۵');
    expect(vehicleYearLabel({ ...row, startDate: '2024' })).toBe('۱۴۰۳');
    expect(vehicleYearLabel({ ...row, startDate: '1405' })).toBe('۱۴۰۵');
    expect(vehicleYearLabel({ ...row, startDate: '۱۴۰۵' })).toBe('۱۴۰۵');
    expect(vehicleYearLabel({ ...row, startDate: '٢٠٢٥' })).toBe('۱۴۰۴');
    expect(row.startDate).toBe('2026');
  });

  it('keeps foreign Gregorian model years and existing missing-year behavior', () => {
    expect(vehicleYearLabel(car('فیدلیتی', 'بهمن موتور', '2026'))).toBe('2026');
    expect(vehicleYearLabel({ id: 1, name: 'جک t9', startDate: '2025' }, 'foreign')).toBe('2025');
    expect(vehicleYearLabel({ id: 1, name: 'تارا', startDate: '2025' }, 'domestic')).toBe('۱۴۰۴');
    expect(vehicleYearLabel({ id: 1, name: 'تارا', companyName: 'ایران خودرو' })).toBe('اعلام نشده');
    expect(vehicleYearLabel(car('تارا', 'ایران خودرو', 'نامشخص'))).toBe('نامشخص');
  });
});
