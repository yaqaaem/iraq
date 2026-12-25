import type { PrayerCity, PrayerMethod } from '../types/data';

export interface SimpleDate {
  year: number;
  month: number;
  day: number;
}

export const JALAALI_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

export const HIJRI_MONTHS = [
  'محرم',
  'صفر',
  'ربیع‌الاول',
  'ربیع‌الثانی',
  'جمادی‌الاول',
  'جمادی‌الثانی',
  'رجب',
  'شعبان',
  'رمضان',
  'شوال',
  'ذی‌القعده',
  'ذی‌الحجه',
];

export const GREGORIAN_MONTHS_FA = [
  'ژانویه',
  'فوریه',
  'مارس',
  'آوریل',
  'مه',
  'ژوئن',
  'ژوئیه',
  'اوت',
  'سپتامبر',
  'اکتبر',
  'نوامبر',
  'دسامبر',
];

export function gregorianToJulianDay(gy: number, gm: number, gd: number): number {
  const a = Math.floor((14 - gm) / 12);
  const y = gy + 4800 - a;
  const m = gm + 12 * a - 3;
  return (
    gd +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

export function julianDayToGregorian(jd: number): SimpleDate {
  const a = jd + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * Math.floor(m / 10);
  const year = 100 * b + d - 4800 + Math.floor(m / 10);
  return { year, month, day };
}

// Borkowski Jalaali algorithm (exact for modern eras)
export function gregorianToJalaali(gy: number, gm: number, gd: number): SimpleDate {
  const gdm = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  const gy2 = gm > 2 ? gy + 1 : gy;
  let days =
    355666 +
    365 * gy +
    Math.floor((gy2 + 3) / 4) -
    Math.floor((gy2 + 99) / 100) +
    Math.floor((gy2 + 399) / 400) +
    gd +
    gdm[gm - 1];
  let jy = -1595 + 33 * Math.floor(days / 12053);
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    jy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  const jm = days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
  const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
  return { year: jy, month: jm, day: jd };
}

export function jalaaliToGregorian(jy: number, jm: number, jd: number): SimpleDate {
  const jyAdj = jy + 1595;
  let days =
    -355668 +
    365 * jyAdj +
    Math.floor(jyAdj / 33) * 8 +
    Math.floor(((jyAdj % 33) + 3) / 4) +
    jd +
    (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
  let gy = 400 * Math.floor(days / 146097);
  days %= 146097;
  if (days > 36524) {
    gy += 100 * Math.floor(--days / 36524);
    days %= 36524;
    if (days >= 365) days++;
  }
  gy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    gy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  let gd = days + 1;
  const salA = [0, 31, (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let gm = 0;
  for (gm = 1; gm <= 12 && gd > salA[gm]; gm++) {
    gd -= salA[gm];
  }
  return { year: gy, month: gm, day: gd };
}

// Algorithmic (Tabular / Kuwaiti) Islamic Hijri conversion — always labeled as calculated!
export function gregorianToHijriCalculated(gy: number, gm: number, gd: number): SimpleDate {
  const jd = gregorianToJulianDay(gy, gm, gd);
  const l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  const l2 = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - l2) / 5316) * Math.floor((50 * l2) / 17719) +
    Math.floor(l2 / 5670) * Math.floor((43 * l2) / 15238);
  const l3 =
    l2 -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const month = Math.floor((24 * l3) / 709);
  const day = l3 - Math.floor((709 * month) / 24);
  const year = 30 * n + j - 30;
  return { year, month, day };
}

export function hijriCalculatedToGregorian(hy: number, hm: number, hd: number): SimpleDate {
  const jd =
    Math.floor((11 * hy + 3) / 30) +
    354 * hy +
    30 * hm -
    Math.floor((hm - 1) / 2) +
    hd +
    1948440 -
    385;
  return julianDayToGregorian(jd);
}

export function getZonedParts(date: Date, timeZone: string): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekdayIndex: number; // 0=Sun..6=Sat
  isoDate: string;
  timeText: string;
  weekdayFa: string;
} {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
    weekday: 'short',
  });
  const parts = fmt.formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '0';
  const year = Number(get('year'));
  const month = Number(get('month'));
  const day = Number(get('day'));
  const hour = Number(get('hour'));
  const minute = Number(get('minute'));
  const second = Number(get('second'));
  const wdMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const weekdayIndex = wdMap[get('weekday')] ?? 0;

  const weekdayFa = new Intl.DateTimeFormat('fa-IR', { timeZone, weekday: 'long' }).format(date);
  const pad = (n: number) => String(n).padStart(2, '0');

  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    weekdayIndex,
    isoDate: `${year}-${pad(month)}-${pad(day)}`,
    timeText: `${pad(hour)}:${pad(minute)}:${pad(second)}`,
    weekdayFa,
  };
}

export function formatJalaaliDateFa(d: SimpleDate): string {
  return `${d.day} ${JALAALI_MONTHS[d.month - 1] ?? ''} ${d.year}`;
}

export function formatHijriDateFa(d: SimpleDate): string {
  return `${d.day} ${HIJRI_MONTHS[d.month - 1] ?? ''} ${d.year}`;
}

export function daysBetweenIso(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T00:00:00Z`).getTime();
  const b = new Date(`${toIso}T00:00:00Z`).getTime();
  return Math.round((b - a) / 86400000);
}

// Offline Astronomical Prayer Times (NOAA / PrayTimes standard)
const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

function fixAngle(a: number): number {
  return a - 360 * Math.floor(a / 360);
}

function fixHour(h: number): number {
  return h - 24 * Math.floor(h / 24);
}

function sunPosition(jd: number): { decl: number; eqTime: number } {
  const D = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D);
  const q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * Math.sin(g * D2R) + 0.02 * Math.sin(2 * g * D2R));
  const e = 23.439 - 0.00000036 * D;
  const RA = (Math.atan2(Math.cos(e * D2R) * Math.sin(L * D2R), Math.cos(L * D2R)) * R2D) / 15;
  const decl = Math.asin(Math.sin(e * D2R) * Math.sin(L * D2R)) * R2D;
  const eqTime = q / 15 - fixHour(RA);
  return { decl, eqTime };
}

function getTimeZoneOffsetHours(date: Date, timeZone: string): number {
  const utc = new Date(date.toLocaleString('en-US', { timeZone: 'UTC' }));
  const zoned = new Date(date.toLocaleString('en-US', { timeZone }));
  return (zoned.getTime() - utc.getTime()) / 3600000;
}

export interface PrayerTimesResult {
  fajr: number; // hours in local time
  sunrise: number;
  dhuhr: number;
  sunset: number;
  maghrib: number;
  isha: number;
  midnight: number;
}

export function calculatePrayerTimes(
  year: number,
  month: number,
  day: number,
  city: PrayerCity,
  method: PrayerMethod
): PrayerTimesResult {
  const refDate = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const tzOffset = getTimeZoneOffsetHours(refDate, city.timeZone);
  const jd = gregorianToJulianDay(year, month, day) - 0.5 - city.lng / 360;

  const { decl, eqTime } = sunPosition(jd + 0.5);
  const dhuhr = fixHour(12 - eqTime + tzOffset - city.lng / 15);

  const sunAngleTime = (angle: number, isMorning: boolean): number => {
    const num = -Math.sin(angle * D2R) - Math.sin(city.lat * D2R) * Math.sin(decl * D2R);
    const den = Math.cos(city.lat * D2R) * Math.cos(decl * D2R);
    const ratio = Math.max(-1, Math.min(1, num / den));
    const t = (Math.acos(ratio) * R2D) / 15;
    return dhuhr + (isMorning ? -t : t);
  };

  const fajr = sunAngleTime(method.fajrAngle, true);
  const sunrise = sunAngleTime(0.833, true);
  const sunset = sunAngleTime(0.833, false);
  const maghrib = sunAngleTime(method.maghribAngle, false);
  const isha = sunAngleTime(method.ishaAngle, false);
  // Shia midnight: midpoint between sunset and next Fajr
  const nightDuration = fixHour(fajr - sunset);
  const midnight = fixHour(sunset + nightDuration / 2);

  return { fajr, sunrise, dhuhr, sunset, maghrib, isha, midnight };
}

export function formatHourMinute(hours: number): string {
  const totalMinutes = Math.round(fixHour(hours) * 60) % (24 * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
