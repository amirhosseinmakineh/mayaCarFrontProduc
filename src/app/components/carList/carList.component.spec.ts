import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { CarService } from '../../services/car/car.service';
import { CarListComponent } from './carList.component';

describe('CarListComponent vehicle images', () => {
  const photoPath = '/images/cars/car-1.jpg';
  let photo: HTMLImageElement;
  let fixture: any;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CarListComponent],
      providers: [
        provideRouter([]),
        {
          provide: CarService,
          useValue: {
            getAllCarsWithFilter: () => of({ items: [{ id: 1, name: 'پژو ۲۰۷', imageName: photoPath, color: 'سفید', colorSource: 'DefaultWhite' }] }),
            getReferenceFilters: () => of({ companies: [], models: [] }),
          },
        },
      ],
    });

    fixture = TestBed.createComponent(CarListComponent);
    fixture.detectChanges();
    photo = fixture.nativeElement.querySelector('.card-image img');
  });

  it('shows the saved body color in the vehicle card', () => {
    expect(photo.closest('.car-card')?.textContent).toContain('رنگ بدنه:');
    expect(photo.closest('.car-card')?.textContent).toContain('سفید');
  });

  it('lists every observed body color instead of choosing one arbitrarily', () => {
    fixture.componentInstance.cars.set([{
      id: 2, name: 'مزدا EZ60', color: 'چند رنگ', colorSource: 'MultipleColors',
      availableColors: ['بادمجانی', 'سفید']
    }]);
    fixture.detectChanges();
    const card = fixture.nativeElement.querySelector('.car-card');
    expect(card.textContent).toContain('بادمجانی، سفید');
  });

  it('renders separate prices for identical names with different conditions and only evidenced mileage', () => {
    fixture.componentInstance.cars.set([
      { id: 2, name: 'دنا', condition: 'Zero', marketPrice: 5000000000 },
      { id: 3, name: 'دنا', condition: 'Used', marketPrice: 3500000000, minMileage: 10000, maxMileage: 20000 },
      { id: 4, name: 'دنا', condition: 'Unknown', marketPrice: 4400000000 }
    ]);
    fixture.detectChanges();
    const cards = Array.from(fixture.nativeElement.querySelectorAll('.car-card')) as HTMLElement[];
    expect(cards.length).toBe(3);
    expect(cards[0].querySelector('.car-condition')?.textContent).toContain('صفر');
    expect(cards[1].querySelector('.car-condition')?.textContent).toContain('کارکرده');
    expect(cards[1].querySelector('.car-mileage')?.textContent).toContain('کیلومتر');
    expect(cards[1].querySelector('.car-mileage')?.textContent).toContain((10000).toLocaleString('fa-IR'));
    expect(cards[2].querySelector('.car-condition')?.textContent).toContain('نامشخص');
    expect(cards[0].querySelector('.car-mileage')).toBeNull();
    expect(cards[2].querySelector('.car-mileage')).toBeNull();
    expect(cards[0].querySelector('.price-list')?.textContent).not.toEqual(cards[1].querySelector('.price-list')?.textContent);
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
