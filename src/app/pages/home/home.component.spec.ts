import { HomeComponent } from './home.component';
import { Car } from '../../models/car/car';

describe('HomeComponent gearbox evidence', () => {
  const label = (name: string, tipName = '') =>
    HomeComponent.prototype.gearboxLabel({ id: 1, name, tipName } as Car);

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
