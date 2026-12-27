import { Car } from './car';

export function conditionLabel(car: Car): string {
  switch (car.condition) {
    case 'Zero': return 'صفر';
    case 'Used': return 'کارکرده';
    default: return 'نامشخص';
  }
}

// A range reflects reported odometers, not a fabricated odometer for the reference.
export function mileageLabel(car: Car): string | null {
  const min = car.minMileage;
  const max = car.maxMileage;
  if (car.condition !== 'Used' || min == null || max == null ||
      !Number.isInteger(min) || !Number.isInteger(max) || min <= 0 || max < min) return null;
  const format = (km: number) => km.toLocaleString('fa-IR');
  return (min === max ? format(min) : format(min) + ' تا ' + format(max)) + ' کیلومتر';
}
