import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { CardetailComponent } from './cardetail.component';
import { CarService } from '../../services/car/car.service';
import { Car } from '../../models/car/car';

describe('CardetailComponent public brand and year', () => {
  let fixture: ComponentFixture<CardetailComponent>;

  function load(car: Car) {
    TestBed.configureTestingModule({
      imports: [CardetailComponent],
      providers: [
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ carId: String(car.id) })) } },
        { provide: CarService, useValue: { getCarDetail: () => of({ data: car }) } }
      ]
    });
    fixture = TestBed.createComponent(CardetailComponent);
    fixture.detectChanges();
    fixture.detectChanges();
  }

  function year(): string {
    return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.spec-item'))
      .find(el => el.querySelector('label')?.textContent?.trim() === 'سال ساخت')
      ?.querySelector('span')?.textContent?.trim() ?? '';
  }

  it('shows Saina as Saipa with its Solar model year', () => {
    load({ id: 1, name: 'ساینا s', companyName: 'پارس خودرو', startDate: '2026', transmission: 'Unknown' });
    expect(fixture.nativeElement.querySelector('.brand-name').textContent.trim()).toBe('سایپا');
    expect(year()).toBe('۱۴۰۵');
    expect(fixture.nativeElement.textContent).not.toContain('گیربکس نامشخص');
  });

  it('uses the Solar year for Pars Khodro models', () => {
    load({ id: 2, name: 'سهند', companyName: 'پارس خودرو', startDate: '2025' });
    expect(year()).toBe('۱۴۰۴');
  });

  it('keeps the original Gregorian model year for foreign vehicles', () => {
    load({ id: 3, name: 'سراتو', companyName: 'کیا', startDate: '2024' });
    expect(year()).toBe('2024');
  });
});
