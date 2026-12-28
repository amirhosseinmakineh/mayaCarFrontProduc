import { Car } from './car';

export type VehicleMarket = 'domestic' | 'foreign' | null;

// Public display only. Do not use these rules for scan identity, grouping, or pricing.
// Longer, explicit advertising fragments first. Keep real trim/option codes intact.
const advertisementNoise: RegExp[] = [
  /(?<![\p{L}\p{N}])(?:گل[\s\u200c\u200d-]*ها|سند[\s\u200c\u200d-]*[آا]ماده|فعال|غیرفعال|تحویل[\s\u200c\u200d-]*فوری|قابل[\s\u200c\u200d-]*تحویل|[آا]ماده[\s\u200c\u200d-]*تحویل|پلاک[\s\u200c\u200d-]*شده|با[\s\u200c\u200d-]*پلاک|فردا[\s\u200c\u200d-]*با[\s\u200c\u200d-]*کفی|با[\s\u200c\u200d-]*کفی|فردایی)(?![\p{L}\p{N}])/gu,
  /(?<![\p{L}\p{N}])(?:سر[\s\u200c-]*کاپوت[\s\u200c-]*لیسه[\s\u200c-]*جز[یئ]ی|لیسه[\s\u200c-]*جز[یئ]ی|سر[\s\u200c-]*کاپوت|با[\s\u200c-]*لوازم|فول[\s\u200c-]*لوازم|(?:با[\s\u200c-]*)?[ضظ]بط|مدارک(?:[\s\u200c-]*[آا]ماده)?|کارتکس|اداره[\s\u200c-]*تحویلی|دستگاه[\s\u200c-]*دوم|با[\s\u200c-]*کارشناسی|مالیات[\s\u200c-]*عوارض[\s\u200c-]*پرداخت[\s\u200c-]*شده|بیمه(?:[\s\u200c-]*(?:یک[\s\u200c-]*سال|یسال))?|بیتوضیح|بی[\s\u200c-]*توضیح|تریلی|نمایشگاه[\s\u200c-]*گل[\s\u200c-]*میخ|(?:ب[ه]?[\s\u200c-]*شرط[\s\u200c-]*)?گل[\s\u200c-]*لاستیک(?:[\s\u200c-]*موجود)?|با[\s\u200c-]*میخ[\s\u200c-]*لاستیک|با[\s\u200c-]*باربند[\s\u200c-]*شرکتی)(?![\p{L}\p{N}])/gu,
  /(?<![\p{L}\p{N}])(?:\+?98|0098|0)9[0-9۰-۹٠-٩]{9}(?![\p{L}\p{N}])/gu,
];

// Clear known title contamination without treating arbitrary numbers as prices or
// stripping identifiers such as T9, 207, V4, GX, EX, or legitimate fuel/options.
const modelCorrections: ReadonlyArray<readonly [RegExp, string]> = [
  [/^ایران\s+(?=تارا|دنا|رانا|سورن|اریسان|آریسان)/u, ''],
  [/^سایپا\s+(?=ساینا|اطلس|شاهین|کوییک|پراید)/u, ''],
  [/^بهمن\s+(?=فیدلیتی)/u, ''],
  [/^(تارا(?:\s+اتوماتیک)?\s+)v([14])\s+(?:وی\s*[14۴۱]|v[14])(?=\s|$)/iu, '$1v$2'],
  [/^(تارا(?:\s+اتوماتیک)?\s+)وی\s*([14۴۱]|یک)(?:\s+v[14])?(?=\s|$)/iu, '$1v$2'],
  [/^(تارا(?:\s+اتوماتیک)?\s+)vیک(?=\s|$)/iu, '$1v1'],
  [/^تارا(.*?)v۱(?=\s|$)/iu, 'تارا$1v1'],
  [/^تارا(.*?)v۴(?=\s|$)/iu, 'تارا$1v4'],
  [/^(ساینا\s+s)\s+اس(?=\s|$)/iu, '$1'],
  [/^ساینا\s+اس(?=\s|$)/u, 'ساینا s'],
  [/^(ساینا(?:\s+s)?)\s+رو\s+با$/iu, '$1'],
  [/^(ساینا(?:\s+s)?|پژو\s+207(?:\s+اتوماتیک\s+پانوراما)?)\s+(?:با|و)\s+[9۹]$/iu, '$1'],
  [/^(شاهین.*?)\s+با\s+[8۸][5۵][0۰]$/u, '$1'],
  [/^(شاهین.*?)\s+بدون\s+غروب\s+با\s+بر$/u, '$1'],
  [/^(شاهین\s+g)\s+جی(?=\s|$)/iu, '$1'],
  [/^شاهین\s+اتوماتcvt(?=\s|$)/iu, 'شاهین اتوماتیک cvt'],
  [/^(فیدلیتی)\s+([7۷])\s+الیت(?=\s|$)/u, '$1 الیت $2 نفره'],
  [/^(فیدلیتی\s+الیت\s+[7۷])(?:\s+نفره)?(?:\s+(?:رینگ\s*)?[1۱][0۰](?:\s*پر)?)?$/u, '$1 نفره'],
  [/^فیدلیتی\s+پرستیز(?=\s|$)/u, 'فیدلیتی پرستیژ'],
  [/^(فیدلیتی\s+پرستیژ\s+[7۷])\s+داخل$/u, '$1'],
  [/^(نیسان\s+دوگانه)\s+سوزه(?=\s|$)/u, '$1'],
  [/^(نیسان\s+دوگانه)\s+اکسند$/u, '$1 اکستند'],
  [/^(نیسان\s+التیما)\s+التیما$/u, '$1'],
  [/^(جک\s+j7)\s+جی\s*7$/iu, '$1'],
  [/^(جک\s+sr3)\s+[آا]خر$/iu, '$1'],
  [/^جک\s+ایکس\s*5\s+kmc\s+x5$/iu, 'جک x5'],
  [/^اریزو\s+6\s+جی\s+تی\s+اریزو\s+6\s+gt$/iu, 'اریزو 6 gt'],
  [/^(?:ریرا\s+ری\s*را|ری\s*را\s+ریرا)$/u, 'ریرا'],
  [/^(دنا(?:\s+پلاس)?\s+)([6۶])\s*\2\s+سرعته(?=\s|$)/u, '$1$2 سرعته'],
  [/^(دنا(?:\s+پلاس)?\s+[6۶]\s*سرعته)\s+[6۶]\s*(?:سرعته|دنده)(?=\s|$)/u, '$1'],
  [/^(دنا\s+[6۶]\s*سرعته\s+دنده)\s+دنا\s+[6۶]\s*سرعته\s+دنده(?=\s|$)/u, '$1'],
  [/^(دنا\s+[6۶])دنده(?:\s+اپکویی\s+رفته)?\s+دنده$/u, '$1 دنده'],
  [/^(دنا(?:\s+پلاس)?\s+[6۶]\s*سرعته)\s+کالج$/u, '$1'],
  [/^(دنا.*?)\s+ابشنال(?=\s|$)/u, '$1 اپشنال'],
  [/^دنا\s+ابشنال$/u, 'دنا اپشنال'],
  [/^(دنا\s+اپشنال)\s+ر\s*وز$/u, '$1'],
  [/^(دنا\s+اتو)\s+خشک$/u, '$1'],
  [/^(اطلس.*?بدون\s+سانروف)\s+صبح$/u, '$1'],
  [/^(سورن\s+tu5)\s+باطلا$/iu, '$1'],
  [/^(سورن\s+یک)$/u, 'سورن'],
  [/^(سورن\s+موتور\s+پارس)\s+(?:[7۷]\s+)?[0-9۰-۹]+\s*هزار$/u, '$1'],
  [/^(سورن\s+پارس)\s+[9۹]$/u, '$1'],
  [/^(سورن\s+دوگانه\s+مخزن\s+کوچک\s+برقی)\s+مخزن\s+کوچیک$/u, '$1'],
  [/^(هونگچی\s+h5)\s+تریم$/iu, '$1'],
];

// Only known literal body colors, not trim words or guessed colors.
// The special joined EX spelling is a production parsing artifact.
const joinedNissanColor = /^(نیسان\s+دوگانه\s+ex)(خاکستری)(?=\s|$)/iu;
const colorToken = /(?<![\p{L}\p{N}])(?:سفید|مشکی|خاکستری|ناردوگری)(?![\p{L}\p{N}])/gu;
function colorFromName(value: string | null | undefined): string[] {
  const name = (value ?? '').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')
    .replace(joinedNissanColor, '$1 $2');
  return [...new Set(name.match(colorToken) ?? [])];
}

export function cleanVehicleLabel(value: string | null | undefined): string {
  let label = (value ?? '').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')
    .replace(joinedNissanColor, '$1 $2').replace(colorToken, ' ');
  for (const noise of advertisementNoise) label = label.replace(noise, ' ');
  label = label.replace(/\s+/g, ' ').trim();
  for (const [pattern, replacement] of modelCorrections) label = label.replace(pattern, replacement);
  // Repeated options and truncated prepositions appear when ad text spills past its title.
  label = label.replace(/(?<![\p{L}\p{N}])((?:اپشنال|دنده|اتوماتیک|فول|رینگ))(?:\s+\1)+(?![\p{L}\p{N}])/gu, '$1');
  return label.replace(/(?:[\s,،;؛|/–—-]+(?:با|بدون|و|رو))+[\s,،;؛|/–—-]*$/u, '')
    .replace(/^[\s,،;؛|/–—-]+|[\s,،;؛|/–—-]+$/g, '').replace(/\s+/g, ' ').trim();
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
  const explicit = colors.length ? [...new Set(colors)] : [realColor(car.color)].filter(Boolean);
  if (explicit.length && (car.colorSource !== 'DefaultWhite' || explicit.some(color => color !== 'سفید'))) return explicit.join('، ');
  const nameColors = colorFromName(car.name);
  return nameColors.length ? nameColors.join('، ') : explicit.join('، ') || 'سفید';
}

function publicBrandKey(value: string): string {
  return value.normalize('NFKC').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')
    .replace(/[\s\u200c\u200d-]/g, '').toLowerCase();
}

function isSainaModel(car: Car): boolean {
  return [car.name, car.carModeName].some(value =>
    /^(?:(?:سایپا|saipa|پارس\s*خودرو|pars\s*khodro)\s*)?(?:ساینا|saina)(?:\s|$)/iu
      .test((value ?? '').normalize('NFKC').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')
        .replace(/[\s\u200c\u200d-]+/g, ' ').trim()));
}

export function vehicleCompanyName(car: Car): string {
  return isSainaModel(car) ? 'سایپا' : (car.companyName || car.company || '').trim();
}

export function vehicleMarket(car: Car, category: VehicleMarket = null): VehicleMarket {
  const brand = publicBrandKey(vehicleCompanyName(car));
  if (['ایرانخودرو', 'سایپا', 'پارسخودرو', 'ikco', 'irankhodro', 'saipa', 'parskhodro'].includes(brand)) return 'domestic';
  if (category !== null) return category;
  return brand && brand !== 'برندثبتنشده' ? 'foreign' : null;
}

export function needsPurchaseContact(car: Car, category: VehicleMarket): boolean {
  return vehicleMarket(car, category) === 'foreign';
}

// The archive uses Gregorian model-year identity with PersianYear = Year - 621.
// Convert the label only; never change Car.startDate or the scan identity.
export function vehicleYearLabel(car: Car, category: VehicleMarket = null): string {
  const raw = car.startDate?.trim() || '';
  if (!raw) return 'اعلام نشده';
  if (vehicleMarket(car, category) !== 'domestic') return raw;
  const ascii = raw.replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
  if (!/^[0-9]{4}$/.test(ascii)) return raw;
  const year = Number(ascii);
  const solar = year >= 1900 && year <= 2099 ? year - 621 : year >= 1300 && year <= 1499 ? year : null;
  return solar === null ? raw : String(solar).replace(/[0-9]/g, digit => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);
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
