export type CarpoolRouteCategory = 'all' | 'ziyarat' | 'border';
export type CarpoolBorderId = 'all' | 'mehran' | 'shalamcheh' | 'chazabeh' | 'khosravi' | 'other_border';

export interface CarpoolLocationOption {
  value: string;
  label: string;
  group: 'city' | 'border' | 'airport';
  borderId?: Exclude<CarpoolBorderId, 'all'>;
}

export interface MajorBorderInfo {
  id: Exclude<CarpoolBorderId, 'all' | 'other_border'>;
  nameFa: string;
  iraqNameFa: string;
  iranSideFa: string;
  bestForFa: string;
  locationValue: string;
}

export interface CarpoolQuickPreset {
  id: string;
  category: 'ziyarat' | 'border';
  label: string;
  origin: string;
  destination: string;
  sampleDeparture: string;
  borderId?: Exclude<CarpoolBorderId, 'all'>;
}

export const CUSTOM_LOCATION_VALUE = '__custom__';

export const CARPOOL_CITY_LOCATIONS: readonly CarpoolLocationOption[] = [
  { value: 'نجف', label: 'نجف اشرف', group: 'city' },
  { value: 'کربلا', label: 'کربلای معلی', group: 'city' },
  { value: 'کاظمین', label: 'کاظمین', group: 'city' },
  { value: 'سامرا', label: 'سامرا', group: 'city' },
  { value: 'بغداد', label: 'بغداد', group: 'city' },
  { value: 'بصره', label: 'بصره', group: 'city' },
  { value: 'کوفه و مسجد سهله', label: 'کوفه / مسجد سهله', group: 'city' },
  { value: 'حله و بابل', label: 'حله / بابل', group: 'city' },
] as const;

export const CARPOOL_BORDER_LOCATIONS: readonly CarpoolLocationOption[] = [
  { value: 'مرز مهران (زرباطیه)', label: 'مرز مهران (زرباطیه)', group: 'border', borderId: 'mehran' },
  { value: 'مرز شلمچه (سمت بصره)', label: 'مرز شلمچه (سمت بصره / خرمشهر)', group: 'border', borderId: 'shalamcheh' },
  { value: 'مرز چذابه (نزدیک اهواز)', label: 'مرز چذابه / الشیب (نزدیک‌ترین مرز به اهواز)', group: 'border', borderId: 'chazabeh' },
  { value: 'مرز خسروی (منذریه)', label: 'مرز خسروی (منذریه / قصرشیرین)', group: 'border', borderId: 'khosravi' },
  { value: 'مرز پرویزخان', label: 'مرز پرویزخان (قصرشیرین)', group: 'border', borderId: 'other_border' },
  { value: 'مرز باشماق / تمرچین', label: 'مرز باشماق / تمرچین (کردستان)', group: 'border', borderId: 'other_border' },
] as const;

export const CARPOOL_AIRPORT_LOCATIONS: readonly CarpoolLocationOption[] = [
  { value: 'فرودگاه نجف', label: 'فرودگاه بین‌المللی نجف', group: 'airport' },
  { value: 'فرودگاه بغداد', label: 'فرودگاه بین‌المللی بغداد', group: 'airport' },
  { value: 'فرودگاه بصره', label: 'فرودگاه بصره', group: 'airport' },
] as const;

export const ALL_CARPOOL_LOCATIONS: readonly CarpoolLocationOption[] = [
  ...CARPOOL_CITY_LOCATIONS,
  ...CARPOOL_BORDER_LOCATIONS,
  ...CARPOOL_AIRPORT_LOCATIONS,
];

export const MAJOR_BORDERS: readonly MajorBorderInfo[] = [
  {
    id: 'mehran',
    nameFa: 'مرز مهران',
    iraqNameFa: 'زرباطیه',
    iranSideFa: 'استان ایلام',
    bestForFa: 'پرترددترین مرز برای نجف و کربلا (حدود ۲۸۰–۳۰۰ کم تا نجف)',
    locationValue: 'مرز مهران (زرباطیه)',
  },
  {
    id: 'shalamcheh',
    nameFa: 'مرز شلمچه',
    iraqNameFa: 'الشلامچه (سمت بصره)',
    iranSideFa: 'خرمشهر / خوزستان',
    bestForFa: 'مسیر جنوب ایران و بصره؛ مناسب مسافران جنوب و مسیر بصره ↔ نجف',
    locationValue: 'مرز شلمچه (سمت بصره)',
  },
  {
    id: 'chazabeh',
    nameFa: 'مرز چذابه',
    iraqNameFa: 'الشیب (میسان)',
    iranSideFa: 'نزدیک‌ترین مرز به اهواز (بستان)',
    bestForFa: 'حدود ۱۱۰ کم تا اهواز؛ پرتردد برای زائران خوزستان و مسیر العماره ↔ نجف',
    locationValue: 'مرز چذابه (نزدیک اهواز)',
  },
  {
    id: 'khosravi',
    nameFa: 'مرز خسروی',
    iraqNameFa: 'منذریه (دیالی)',
    iranSideFa: 'قصرشیرین / کرمانشاه',
    bestForFa: 'نزدیک‌ترین مرز به کاظمین، بغداد و سامرا (حدود ۱۸۰ کم تا بغداد)',
    locationValue: 'مرز خسروی (منذریه)',
  },
] as const;

export const CARPOOL_QUICK_PRESETS: readonly CarpoolQuickPreset[] = [
  {
    id: 'najaf-karbala',
    category: 'ziyarat',
    label: 'نجف ← کربلا',
    origin: 'نجف',
    destination: 'کربلا',
    sampleDeparture: 'پنج‌شنبه ساعت ۱۶ از میدان ثورة العشرین، برگشت جمعه صبح',
  },
  {
    id: 'karbala-najaf',
    category: 'ziyarat',
    label: 'کربلا ← نجف',
    origin: 'کربلا',
    destination: 'نجف',
    sampleDeparture: 'جمعه ساعت ۰۹:۰۰ از شارع قبله امام حسین (ع)',
  },
  {
    id: 'najaf-kazemeyn-samarra',
    category: 'ziyarat',
    label: 'نجف ← کاظمین و سامرا',
    origin: 'نجف',
    destination: 'کاظمین و سامرا',
    sampleDeparture: 'صبح زود ساعت ۰۶:۰۰ رفت‌وبرگشت یک‌روزه زیارتی',
  },
  {
    id: 'karbala-samarra',
    category: 'ziyarat',
    label: 'کربلا ← سامرا',
    origin: 'کربلا',
    destination: 'سامرا',
    sampleDeparture: 'ساعت ۰۷:۰۰ حرکت از ورودی کربلا، توقف کوتاه در کاظمین',
  },
  {
    id: 'baghdad-kazemeyn-samarra',
    category: 'ziyarat',
    label: 'کاظمین / بغداد ← سامرا',
    origin: 'کاظمین',
    destination: 'سامرا',
    sampleDeparture: 'ساعت ۰۸:۰۰ از اطراف صحن کاظمین به سمت حرم عسکریین (ع)',
  },
  {
    id: 'najaf-mehran',
    category: 'border',
    label: 'نجف ← مرز مهران',
    origin: 'نجف',
    destination: 'مرز مهران (زرباطیه)',
    sampleDeparture: 'صبح ساعت ۰۷:۰۰ از نجف به سمت پایانه مرزی زرباطیه / مهران',
    borderId: 'mehran',
  },
  {
    id: 'mehran-najaf',
    category: 'border',
    label: 'مرز مهران ← نجف',
    origin: 'مرز مهران (زرباطیه)',
    destination: 'نجف',
    sampleDeparture: 'ساعت ۱۱:۰۰ بعد از خروج از گیت عراقی مرز مهران (زرباطیه)',
    borderId: 'mehran',
  },
  {
    id: 'najaf-shalamcheh',
    category: 'border',
    label: 'نجف ← مرز شلمچه (بصره)',
    origin: 'نجف',
    destination: 'مرز شلمچه (سمت بصره)',
    sampleDeparture: 'ساعت ۰۶:۳۰ از نجف به سمت بصره و مرز شلمچه',
    borderId: 'shalamcheh',
  },
  {
    id: 'shalamcheh-najaf',
    category: 'border',
    label: 'مرز شلمچه (بصره) ← نجف',
    origin: 'مرز شلمچه (سمت بصره)',
    destination: 'نجف',
    sampleDeparture: 'ساعت ۱۰:۰۰ از پایانه عراقی شلمچه (سمت بصره) به سمت نجف',
    borderId: 'shalamcheh',
  },
  {
    id: 'najaf-chazabeh',
    category: 'border',
    label: 'نجف ← مرز چذابه (اهواز)',
    origin: 'نجف',
    destination: 'مرز چذابه (نزدیک اهواز)',
    sampleDeparture: 'ساعت ۰۷:۰۰ از نجف از مسیر العماره به سمت مرز چذابه (الشیب)',
    borderId: 'chazabeh',
  },
  {
    id: 'chazabeh-najaf',
    category: 'border',
    label: 'مرز چذابه (اهواز) ← نجف',
    origin: 'مرز چذابه (نزدیک اهواز)',
    destination: 'نجف',
    sampleDeparture: 'ساعت ۱۰:۳۰ از سمت عراقی مرز چذابه / الشیب به مقصد نجف',
    borderId: 'chazabeh',
  },
  {
    id: 'kazemeyn-khosravi',
    category: 'border',
    label: 'کاظمین / بغداد ← مرز خسروی',
    origin: 'کاظمین',
    destination: 'مرز خسروی (منذریه)',
    sampleDeparture: 'ساعت ۰۸:۰۰ از کاظمین به سمت مرز منذریه / خسروی',
    borderId: 'khosravi',
  },
  {
    id: 'khosravi-karbala',
    category: 'border',
    label: 'مرز خسروی ← کاظمین / کربلا',
    origin: 'مرز خسروی (منذریه)',
    destination: 'کربلا',
    sampleDeparture: 'ساعت ۰۹:۳۰ از پایانه منذریه (مرز خسروی) با توقف در کاظمین',
    borderId: 'khosravi',
  },
] as const;

function normalizeFaText(text: string): string {
  return text
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\u200c/g, ' ')
    .trim()
    .toLowerCase();
}

export function detectBorderTag(originCity: string, destination: string): Exclude<CarpoolBorderId, 'all'> | null {
  const combined = normalizeFaText(`${originCity} ${destination}`);
  if (/مهران|زرباطی|زرباطيه/.test(combined)) return 'mehran';
  if (/شلمچ|شلامچ|خرمشهر/.test(combined)) return 'shalamcheh';
  if (/چذاب|جذاب|چزاب|شيب|شیب|بستان|اهواز/.test(combined)) return 'chazabeh';
  if (/خسرو|منذری|قصرشیرین|قصر شیرین/.test(combined)) return 'khosravi';
  if (/مرز|پایانه|پرویزخان|باشماق|تمرچین|سومار/.test(combined)) return 'other_border';
  return null;
}

export function classifyCarpoolRoute(originCity: string, destination: string): 'border' | 'ziyarat' {
  return detectBorderTag(originCity, destination) !== null ? 'border' : 'ziyarat';
}

export function getBorderDisplayLabel(borderId: Exclude<CarpoolBorderId, 'all'>): string {
  switch (borderId) {
    case 'mehran':
      return 'مرز مهران (زرباطیه)';
    case 'shalamcheh':
      return 'مرز شلمچه (سمت بصره)';
    case 'chazabeh':
      return 'مرز چذابه (نزدیک اهواز)';
    case 'khosravi':
      return 'مرز خسروی (منذریه)';
    default:
      return 'مسیر مرزی ایران ↔ عراق';
  }
}

export function isKnownCarpoolLocation(value: string): boolean {
  return ALL_CARPOOL_LOCATIONS.some((loc) => loc.value === value);
}

export interface CarpoolFilterInput {
  routeCategory: CarpoolRouteCategory;
  borderFilter: CarpoolBorderId;
  originFilter: string;
  destinationFilter: string;
  audienceFilter: string;
  searchQuery: string;
}

export interface CarpoolFilterableRide {
  originCity: string;
  destination: string;
  departureText: string;
  audience: string;
  carInfo: string;
  notes: string;
  authorName: string;
}

export function matchesCarpoolFilters(ride: CarpoolFilterableRide, filters: CarpoolFilterInput): boolean {
  const category = classifyCarpoolRoute(ride.originCity, ride.destination);
  const borderTag = detectBorderTag(ride.originCity, ride.destination);

  if (filters.routeCategory !== 'all' && category !== filters.routeCategory) {
    return false;
  }

  if (filters.borderFilter !== 'all' && borderTag !== filters.borderFilter) {
    return false;
  }

  if (filters.originFilter !== 'همه') {
    const target = normalizeFaText(filters.originFilter);
    const actual = normalizeFaText(ride.originCity);
    if (!actual.includes(target) && !target.includes(actual)) {
      return false;
    }
  }

  if (filters.destinationFilter !== 'همه') {
    const target = normalizeFaText(filters.destinationFilter);
    const actual = normalizeFaText(ride.destination);
    if (!actual.includes(target) && !target.includes(actual)) {
      return false;
    }
  }

  if (filters.audienceFilter !== 'all_filter' && ride.audience !== filters.audienceFilter) {
    return false;
  }

  const q = normalizeFaText(filters.searchQuery);
  if (q.length > 0) {
    const haystack = normalizeFaText(
      `${ride.originCity} ${ride.destination} ${ride.departureText} ${ride.carInfo} ${ride.notes} ${ride.authorName}`
    );
    if (!haystack.includes(q)) {
      return false;
    }
  }

  return true;
}
