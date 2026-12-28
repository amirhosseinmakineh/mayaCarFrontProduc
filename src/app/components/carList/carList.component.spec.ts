import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { CarService } from '../../services/car/car.service';
import { CarListComponent } from './carList.component';
import { HomeComponent } from '../../pages/home/home.component';
import { Car } from '../../models/car/car';

describe('CarListComponent vehicle images', () => {
  const photoPath = '/images/cars/car-1.jpg';
  let photo: HTMLImageElement;
  let fixture: any;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CarListComponent, HomeComponent],
      providers: [
        provideRouter([]),
        {
          provide: CarService,
          useValue: {
            getAllCarsWithFilter: () => of({ items: [{ id: 1, name: 'پژو ۲۰۷', imageName: photoPath, color: 'سفید', colorSource: 'DefaultWhite' }] }),
            getReferenceFilters: () => of({ companies: [], models: [] }),
            getFamilies: () => of([]),
          },
        },
      ],
    });

    fixture = TestBed.createComponent(CarListComponent);
    fixture.detectChanges();
    photo = fixture.nativeElement.querySelector('.market-card img');
  });

  it('shows the saved body color in the vehicle card', () => {
    expect(photo.closest('.market-card')?.textContent).toContain('رنگ:');
    expect(photo.closest('.market-card')?.textContent).toContain('سفید');
  });

  it('lists every observed body color instead of choosing one arbitrarily', () => {
    fixture.componentInstance.cars.set([{
      id: 2, name: 'مزدا EZ60', color: 'چند رنگ', colorSource: 'MultipleColors',
      availableColors: ['بادمجانی', 'سفید']
    }]);
    fixture.detectChanges();
    const card = fixture.nativeElement.querySelector('.market-card');
    expect(card.textContent).toContain('بادمجانی، سفید');
  });

  it('renders separate prices for identical names with different conditions and only evidenced mileage', () => {
    fixture.componentInstance.cars.set([
      { id: 2, name: 'دنا', condition: 'Zero', marketPrice: 5000000000 },
      { id: 3, name: 'دنا', condition: 'Used', marketPrice: 3500000000, minMileage: 10000, maxMileage: 20000 },
      { id: 4, name: 'دنا', condition: 'Unknown', marketPrice: 4400000000 }
    ]);
    fixture.detectChanges();
    const cards = Array.from(fixture.nativeElement.querySelectorAll('.market-card')) as HTMLElement[];
    expect(cards.length).toBe(3);
    expect(cards[0].querySelector('.card-condition')?.textContent).toContain('صفر');
    expect(cards[1].querySelector('.card-condition')?.textContent).toContain('کارکرده');
    expect(cards[1].querySelector('.card-mileage')?.textContent).toContain('کیلومتر');
    expect(cards[1].querySelector('.card-mileage')?.textContent).toContain((10000).toLocaleString('fa-IR'));
    expect(cards[2].querySelector('.card-condition')?.textContent).toContain('نامشخص');
    expect(cards[0].querySelector('.card-mileage')).toBeNull();
    expect(cards[2].querySelector('.card-mileage')).toBeNull();
    expect(cards[0].querySelector('.market-price')?.textContent).not.toEqual(cards[1].querySelector('.market-price')?.textContent);
  });

  it('uses the exact same card and fields in the list and homepage (including foreign action)', () => {
    const car: Car = {
      id: 8, name: 'مزدا EZ60 گلها سنداماده فعال', startDate: '2026', companyName: 'مزدا',
      marketPrice: 5550000000, condition: 'Used', transmission: 'Automatic',
      availableColors: ['سفید', 'مشکی'], minMileage: 10000, maxMileage: 20000,
      imageName: photoPath
    };
    fixture.componentInstance.category = 'foreign';
    fixture.componentInstance.cars.set([car]);
    fixture.detectChanges();

    const home = TestBed.createComponent(HomeComponent);
    home.detectChanges();
    const market = home.componentInstance.markets[1];
    market.groups.set([{
      key: 'mazda', modelIds: [1], title: 'مزدا', company: 'مزدا', cars: [car], companyId: 2
    }]);
    market.loading.set(false);
    home.detectChanges();

    const listCard: HTMLElement = fixture.nativeElement.querySelector('.market-card');
    const homeCard: HTMLElement = home.nativeElement.querySelector('.market-card');
    expect(homeCard).not.toBeNull();
    expect(listCard.textContent?.trim()).toEqual(homeCard.textContent?.trim());
    expect(listCard.querySelector('h3')?.textContent?.trim()).toBe('مزدا EZ60');
    expect(listCard.textContent).not.toContain('گلها');
    expect(listCard.textContent).not.toContain('سنداماده');
    expect(listCard.textContent).not.toContain('فعال');
    expect(listCard.querySelector('.purchase')?.getAttribute('href')).toBe('/contact-us');
    expect(homeCard.querySelector('.purchase')?.getAttribute('href')).toBe('/contact-us');
    expect(listCard.querySelector('.detail-arrow')).toBeNull();
    expect(car.name).toBe('مزدا EZ60 گلها سنداماده فعال');
  });

  it('cleans production names consistently without merging independent records or changing prices', () => {
    const cars: Car[] = [
      { id: 11, name: 'جک t9 سر کاپوت لیسه جزیی', marketPrice: 8800000000, startDate: '2024' },
      { id: 12, name: 'جک t9 با لوازم', marketPrice: 9350000000, startDate: '2025' },
      { id: 13, name: 'نیسان دوگانه exخاکستری', color: 'سفید', colorSource: 'DefaultWhite' }
    ];
    fixture.componentInstance.category = 'foreign';
    fixture.componentInstance.cars.set(cars);
    fixture.componentInstance.modelList.set([{ id: 10, name: 'جک t9 با لوازم' }]);
    fixture.detectChanges();
    const cardList = (element: HTMLElement) => Array.from(element.querySelectorAll<HTMLElement>('.market-card'));
    const cardsInList = cardList(fixture.nativeElement);
    expect(cardsInList.length).toBe(3);
    expect(cardsInList.map(card => card.querySelector('h3')?.textContent?.trim())).toEqual(['جک t9', 'جک t9', 'نیسان دوگانه ex']);
    expect(cardsInList[0].querySelector('.market-price')?.textContent).toContain('8,800,000,000');
    expect(cardsInList[1].querySelector('.market-price')?.textContent).toContain('9,350,000,000');
    expect(cardsInList[2].querySelector('.card-color')?.textContent).toContain('خاکستری');
    expect(cardsInList[0].querySelector('.card-color')?.textContent).toContain('سفید');
    expect(Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('option')).some(option => option.textContent?.trim() === 'جک t9')).toBeTrue();
    const home = TestBed.createComponent(HomeComponent);
    home.detectChanges();
    const market = home.componentInstance.markets[1];
    market.groups.set([{ key: 'jac', title: 'جک t9 با لوازم', modelIds: [10], companyId: 1, company: 'جک', cars }]);
    market.loading.set(false);
    home.detectChanges();
    expect(home.nativeElement.querySelector('.model-heading h3')?.textContent?.trim()).toBe('جک t9');
    expect(cardList(home.nativeElement).map(card => card.textContent?.trim())).toEqual(cardsInList.map(card => card.textContent?.trim()));
    expect(cars[0].name).toBe('جک t9 سر کاپوت لیسه جزیی');
    expect(cars[1].marketPrice).toBe(9350000000);
  });

  it('shows default white when color is missing without inferring gearbox from a trim code', () => {
    fixture.componentInstance.cars.set([{ id: 9, name: 'تارا V4' }]);
    fixture.detectChanges();
    const card = fixture.nativeElement.querySelector('.market-card');
    expect(card.querySelector('.card-color')?.textContent).toContain('سفید');
    expect(card.querySelector('.card-color')?.textContent).not.toContain('اعلام نشده');
    expect(card.querySelector('.card-gearbox')).toBeNull();
  });

  it('hides unknown gearbox, retains known gearbox and shows the same Solar years on list and home', () => {
    const cars: Car[] = [
      { id: 21, name: 'ساینا s', companyName: 'سایپا', startDate: '2026', transmission: 'Unknown', marketPrice: 1990000000 },
      { id: 22, name: 'سهند', companyName: 'پارس خودرو', startDate: '2025', transmission: 'Manual', marketPrice: 2300000000 },
      { id: 23, name: 'جک t9', companyName: 'جک', startDate: '2024', transmission: 'Automatic', marketPrice: 8800000000 }
    ];
    fixture.componentInstance.category = null;
    fixture.componentInstance.cars.set(cars);
    fixture.detectChanges();
    const cardList = (element: HTMLElement) => Array.from(element.querySelectorAll<HTMLElement>('.market-card'));
    const cardsInList = cardList(fixture.nativeElement);
    expect(cardsInList[0].querySelector('.card-gearbox')).toBeNull();
    expect(cardsInList[1].querySelector('.card-gearbox')?.textContent).toContain('دنده‌ای');
    expect(cardsInList[2].querySelector('.card-gearbox')?.textContent).toContain('اتوماتیک');
    expect(cardsInList.map(card => card.querySelector('.card-year')?.textContent?.trim())).toEqual(['سال مدل: ۱۴۰۵', 'سال مدل: ۱۴۰۴', 'سال مدل: 2024']);
    expect(cardsInList[0].querySelector('.detail-arrow')).not.toBeNull();
    expect(cardsInList[1].querySelector('.detail-arrow')).not.toBeNull();
    expect(cardsInList[2].querySelector('.purchase')).not.toBeNull();
    expect(cardsInList[0].querySelector('.card-color')?.textContent).toContain('سفید');
    expect(cardsInList[0].querySelector('.market-price')?.textContent).toContain('1,990,000,000');
    const home = TestBed.createComponent(HomeComponent);
    home.detectChanges();
    const [domestic, foreign] = home.componentInstance.markets;
    domestic.groups.set([{ key: 'domestic', modelIds: [1,2], title: 'ایرانی', company: 'سایپا', companyId: 1, cars: cars.slice(0,2) }]);
    foreign.groups.set([{ key: 'foreign', modelIds: [3], title: 'جک', company: 'جک', companyId: 2, cars: cars.slice(2) }]);
    domestic.loading.set(false);
    foreign.loading.set(false);
    home.detectChanges();
    expect(cardList(home.nativeElement).map(card => card.textContent?.trim())).toEqual(cardsInList.map(card => card.textContent?.trim()));
    expect(cars.map(car => car.startDate)).toEqual(['2026','2025','2024']);
  });

  it('starts loading the card image without waiting for the viewport', () => {
    expect(photo.getAttribute('src')).toBe('https://api.mayakhodro.com' + photoPath);
    expect(photo.getAttribute('loading')).not.toBe('lazy');
  });

  it('tries the site origin and then the local placeholder if the photo fails', () => {
    photo.dispatchEvent(new Event('error'));
    expect(photo.getAttribute('src')).toBe(photoPath);

    photo.dispatchEvent(new Event('error'));
    expect(photo.getAttribute('src')).toBe('/assets/images/car-placeholder.svg');

    photo.dispatchEvent(new Event('error'));
    expect(photo.getAttribute('src')).toBe('/assets/images/car-placeholder.svg');
  });
});
