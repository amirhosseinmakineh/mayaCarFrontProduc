import { Car } from './car';

export type VehicleMarket = 'domestic' | 'foreign' | null;

// Remove only promotional/status tokens, never a partial word or a valid model/trim.
// Allow pasted Telegram spellings with spaces, ZWNJ, hyphens or no separator.
const advertisementNoise = /(?<![\p{L}\p{N}])(?:گل[\s\u200c\u200d-]*ها|سند[\s\u200c\u200d-]*[آا]ماده|فعال|غ[یي]رفعال|تحو[یي]ل[\s\u200c\u200d-]*فور[یي]|قابل[\s\u200c\u200d-]*تحو[یي]ل|[آا]ماده[\s\u200c\u200d-]*تحو[یي]ل|پلاک[\s\u200c\u200d-]*شده|با[\s\u200c\u200d-]*پلاک|با[\s\u200c\u200d-]*کف[یي]|فردا[یي][یي])(?![\p{L}\p{N}])/gu;

export function cleanVehicleLabel(value: string | null | undefined): string {
  const original = value ?? '';
  const cleaned = original.replace(advertisementNoise, ' ');
  return (cleaned === original ? cleaned : cleaned.replace(/^[\s,،;؛|/–—-]+|[\s,،;؛|/–—-]+$/g, ''))
    .replace(/\s+/g, ' ')
    .trim();
}

export function vehicleName(car: Car): string {
  return cleanVehicleLabel(car.name) || 'نام خودرو اعلام نشده';
}

function realColor(value: string | null | undefined): string {
  const color = value?.trim() ?? '';
  const normalized = color.replace(/[\s\u200c\u200d]/g, '').toLowerCase();
  return ['', 'نامشخص', 'اعلامنشده', 'unknown', 'null', 'چندرنگ', '-'].includes(normalized) ? '' : color;
}

export function colorLabel(car: Car): string {
  const colors = (car.availableColors ?? []).map(realColor).filter(Boolean);
  return colors.length ? [...new Set(colors)].join('، ') : realColor(car.color) || 'سفید';
}

export function needsPurchaseContact(car: Car, category: VehicleMarket): boolean {
  if (category !== null) return category === 'foreign';
  const brand = (car.companyName || car.company || '').normalize('NFKC')
    .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[\s\u200c\u200d-]/g, '').toLowerCase();
  return !!brand && !['ایرانخودرو', 'سایپا', 'ikco', 'irankhodro', 'saipa', 'برندثبتنشده'].includes(brand);
}

export function gearboxLabel(car: Car): string {
    // The scan's structured evidence is authoritative, including explicit Unknown.
    switch (car.transmission) {
      case 'Automatic': return 'اتوماتیک';
      case 'Manual': return 'دنده‌ای';
      case 'SingleSpeed': return 'تک‌سرعته برقی';
      case 'Unknown': return 'گیربکس نامشخص';
    }
    // Backward compatibility for responses generated before 21.5.
    // Codes such as V4 do not prove the gearbox.
    const identity = [car.name, car.tipName].filter(Boolean).join(' ')
      .replace(/ي/g, 'ی').replace(/ك/g, 'ک').toLowerCase();
    const automatic = /(?:^|\s)(?:اتومات(?:یک)?|اتو|cvt|dct|automatic|at)(?=\s|$)/i.test(identity);
    const manual = /(?:^|\s)(?:دنده(?:\s*ای)?|دستی|manual|mt)(?=\s|$)/i.test(identity);
    if (automatic === manual) return 'گیربکس نامشخص';
    return automatic ? 'اتوماتیک' : 'دنده‌ای';
  }

export function vehicleImageUrl(car:Car):string {
    try {const value=car.imageName?.trim() || car.details?.imageUrl?.trim();if(!value)return '/assets/images/car-placeholder.svg';const url=new URL(value,'https://api.mayakhodro.com');return ['https:','http:'].includes(url.protocol)?url.href:'/assets/images/car-placeholder.svg';}catch{return '/assets/images/car-placeholder.svg';}
  }
export function recoverVehicleImage(event:Event):void {
    const img = event.currentTarget as HTMLImageElement;
    const source = img.getAttribute('src');
    const placeholder = '/assets/images/car-placeholder.svg';
    if (!source || source === placeholder) return;
    try {
      const url = new URL(source, 'https://api.mayakhodro.com');
      if (url.origin === 'https://api.mayakhodro.com' && source.startsWith('https://api.mayakhodro.com/') && url.pathname.startsWith('/images/cars/')) {
        img.src = url.pathname + url.search;
        return;
      }
    } catch { /* Invalid source: use local placeholder. */ }
    img.src = placeholder;
  }
