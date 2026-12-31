import {
  formatHijriDateFa,
  formatJalaaliDateFa,
  gregorianToHijriCalculated,
  gregorianToJalaali,
  GREGORIAN_MONTHS_FA,
} from './calendar';

export const IRAQI_MITHQAL_GRAMS = 5.0;
export const IRAN_SAYRAFI_MITHQAL_GRAMS = 4.608;
export const SHARIA_MITHQAL_GRAMS = 3.456;

export type GoldWeightUnit = 'gram' | 'iraqi_mithqal' | 'sayrafi_mithqal';
export type GoldKarat = 18 | 21 | 22 | 24;
export type GoldCurrency = 'IQD' | 'USD' | 'TOMAN';

export interface GoldConvertInput {
  amount: number;
  unit: GoldWeightUnit;
  karat: GoldKarat;
  unitPrice?: number | null;
  priceCurrency?: GoldCurrency;
  iqdToman: number | null;
  usdToman: number | null;
  /** Optional direct Iraq USD -> IQD rate (IQD per 1 USD) to avoid Toman-pivot distortion */
  usdToIqd?: number | null;
  iran18kGramToman?: number | null;
}

export interface GoldConvertResult {
  gramsRaw: number;
  pure24kGrams: number;
  equivalent18kGrams: number;
  equivalent21kGrams: number;
  equivalentIraqiMithqal21k: number;
  equivalentSayrafiMithqal18k: number;
  totalPriceIqd: number | null;
  totalPriceToman: number | null;
  totalPriceUsd: number | null;
  implied18kGramToman: number | null;
  iranEquivalentTotalToman: number | null;
  diffVsIranToman: number | null;
  diffVsIranPct: number | null;
}

export function convertIraqIranGold(input: GoldConvertInput): GoldConvertResult {
  const safeAmount = Math.max(0, Number.isFinite(input.amount) ? input.amount : 0);
  const unitFactor =
    input.unit === 'iraqi_mithqal'
      ? IRAQI_MITHQAL_GRAMS
      : input.unit === 'sayrafi_mithqal'
        ? IRAN_SAYRAFI_MITHQAL_GRAMS
        : 1;

  const gramsRaw = safeAmount * unitFactor;
  const pure24kGrams = gramsRaw * (input.karat / 24);
  const equivalent18kGrams = pure24kGrams / (18 / 24);
  const equivalent21kGrams = pure24kGrams / (21 / 24);
  const equivalentIraqiMithqal21k = equivalent21kGrams / IRAQI_MITHQAL_GRAMS;
  const equivalentSayrafiMithqal18k = equivalent18kGrams / IRAN_SAYRAFI_MITHQAL_GRAMS;

  let totalPriceToman: number | null = null;
  let totalPriceIqd: number | null = null;
  let totalPriceUsd: number | null = null;

  const hasPrice =
    input.unitPrice !== null &&
    input.unitPrice !== undefined &&
    Number.isFinite(input.unitPrice) &&
    input.unitPrice > 0 &&
    safeAmount > 0;

  const directUsdToIqd =
    typeof input.usdToIqd === 'number' && Number.isFinite(input.usdToIqd) && input.usdToIqd > 0
      ? input.usdToIqd
      : null;

  if (hasPrice) {
    const rawTotal = safeAmount * (input.unitPrice as number);
    const cur = input.priceCurrency ?? 'IQD';
    if (cur === 'IQD') {
      totalPriceIqd = rawTotal;
      if (input.iqdToman && input.iqdToman > 0) {
        totalPriceToman = rawTotal * input.iqdToman;
      }
      if (directUsdToIqd) {
        totalPriceUsd = rawTotal / directUsdToIqd;
      } else if (totalPriceToman !== null && input.usdToman && input.usdToman > 0) {
        totalPriceUsd = totalPriceToman / input.usdToman;
      }
    } else if (cur === 'USD') {
      totalPriceUsd = rawTotal;
      if (input.usdToman && input.usdToman > 0) {
        totalPriceToman = rawTotal * input.usdToman;
      }
      if (directUsdToIqd) {
        totalPriceIqd = rawTotal * directUsdToIqd;
      } else if (totalPriceToman !== null && input.iqdToman && input.iqdToman > 0) {
        totalPriceIqd = totalPriceToman / input.iqdToman;
      }
    } else {
      totalPriceToman = rawTotal;
      if (input.iqdToman && input.iqdToman > 0) {
        totalPriceIqd = rawTotal / input.iqdToman;
      }
      if (input.usdToman && input.usdToman > 0) {
        totalPriceUsd = rawTotal / input.usdToman;
      }
    }
  }

  const implied18kGramToman =
    totalPriceToman !== null && equivalent18kGrams > 0
      ? totalPriceToman / equivalent18kGrams
      : null;

  const iranEquivalentTotalToman =
    input.iran18kGramToman && input.iran18kGramToman > 0 && equivalent18kGrams > 0
      ? equivalent18kGrams * input.iran18kGramToman
      : null;

  const diffVsIranToman =
    totalPriceToman !== null && iranEquivalentTotalToman !== null
      ? totalPriceToman - iranEquivalentTotalToman
      : null;

  const diffVsIranPct =
    diffVsIranToman !== null && iranEquivalentTotalToman && iranEquivalentTotalToman > 0
      ? (diffVsIranToman / iranEquivalentTotalToman) * 100
      : null;

  return {
    gramsRaw,
    pure24kGrams,
    equivalent18kGrams,
    equivalent21kGrams,
    equivalentIraqiMithqal21k,
    equivalentSayrafiMithqal18k,
    totalPriceIqd,
    totalPriceToman,
    totalPriceUsd,
    implied18kGramToman,
    iranEquivalentTotalToman,
    diffVsIranToman,
    diffVsIranPct,
  };
}

export interface DeadlineResult {
  isoDate: string;
  gregorianLabel: string;
  jalaaliLabel: string;
  hijriCalculatedLabel: string;
  weekdayFa: string;
  daysFromToday: number;
}

const WEEKDAYS_FA = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'];

export function calculateDateDeadline(
  startIso: string,
  offsetDays: number,
  todayIso?: string
): DeadlineResult | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startIso)) return null;
  const base = new Date(`${startIso}T00:00:00Z`);
  if (Number.isNaN(base.getTime())) return null;

  const targetMs = base.getTime() + Math.round(offsetDays) * 86400000;
  const target = new Date(targetMs);
  const gy = target.getUTCFullYear();
  const gm = target.getUTCMonth() + 1;
  const gd = target.getUTCDate();
  const pad = (n: number) => String(n).padStart(2, '0');
  const isoDate = `${gy}-${pad(gm)}-${pad(gd)}`;

  const j = gregorianToJalaali(gy, gm, gd);
  const h = gregorianToHijriCalculated(gy, gm, gd);
  const weekdayFa = WEEKDAYS_FA[target.getUTCDay()] ?? '';

  const refIso =
    todayIso && /^\d{4}-\d{2}-\d{2}$/.test(todayIso)
      ? todayIso
      : new Date().toISOString().slice(0, 10);
  const refMs = new Date(`${refIso}T00:00:00Z`).getTime();
  const daysFromToday = Math.round((targetMs - refMs) / 86400000);

  return {
    isoDate,
    gregorianLabel: `${gd} ${GREGORIAN_MONTHS_FA[gm - 1] ?? gm} ${gy}`,
    jalaaliLabel: formatJalaaliDateFa(j),
    hijriCalculatedLabel: formatHijriDateFa(h),
    weekdayFa,
    daysFromToday,
  };
}

export interface DateRangeDetails {
  totalDays: number;
  absDays: number;
  weeks: number;
  remainingDays: number;
  approxMonths: number;
  iraqWorkingDays: number; // Sun-Thu
  iranWorkingDays: number; // Sat-Wed
}

export function calculateDateRangeDetails(
  startIso: string,
  endIso: string
): DateRangeDetails | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startIso) || !/^\d{4}-\d{2}-\d{2}$/.test(endIso)) {
    return null;
  }
  const a = new Date(`${startIso}T00:00:00Z`).getTime();
  const b = new Date(`${endIso}T00:00:00Z`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return null;

  const totalDays = Math.round((b - a) / 86400000);
  const absDays = Math.abs(totalDays);
  const weeks = Math.floor(absDays / 7);
  const remainingDays = absDays % 7;
  const approxMonths = Math.round((absDays / 30.4375) * 10) / 10;

  let iraqWorkingDays = 0;
  let iranWorkingDays = 0;
  const minMs = Math.min(a, b);
  // Cap iteration safely for huge ranges (> 10 years)
  if (absDays <= 3660) {
    for (let i = 0; i < absDays; i++) {
      const wd = new Date(minMs + i * 86400000).getUTCDay(); // 0=Sun..6=Sat
      if (wd !== 5 && wd !== 6) iraqWorkingDays++; // Iraq weekend: Fri(5), Sat(6)
      if (wd !== 4 && wd !== 5) iranWorkingDays++; // Iran weekend: Thu(4), Fri(5)
    }
  } else {
    iraqWorkingDays = Math.round((absDays * 5) / 7);
    iranWorkingDays = Math.round((absDays * 5) / 7);
  }

  return {
    totalDays,
    absDays,
    weeks,
    remainingDays,
    approxMonths,
    iraqWorkingDays,
    iranWorkingDays,
  };
}

/**
 * Great-circle initial bearing from (lat, lon) to the Kaaba in Mecca (21.4225° N, 39.8262° E).
 * Returns degrees clockwise from True North [0, 360) and Persian compass direction label.
 */
export function calculateQiblaBearing(
  lat: number,
  lon: number
): { degrees: number; compassFa: string } {
  const KAABA_LAT = 21.4225;
  const KAABA_LON = 39.8262;
  const toRad = Math.PI / 180;
  const toDeg = 180 / Math.PI;

  const phi1 = lat * toRad;
  const phi2 = KAABA_LAT * toRad;
  const dLambda = (KAABA_LON - lon) * toRad;

  const y = Math.sin(dLambda);
  const x = Math.cos(phi1) * Math.tan(phi2) - Math.sin(phi1) * Math.cos(dLambda);
  let deg = Math.atan2(y, x) * toDeg;
  deg = ((deg % 360) + 360) % 360;
  const rounded = Math.round(deg * 10) / 10;

  const dirs = [
    'شمال',
    'شمال‌شرقی',
    'شرق',
    'جنوب‌شرقی',
    'جنوب',
    'جنوب‌غربی',
    'غرب',
    'شمال‌غربی',
  ];
  const idx = Math.round(rounded / 45) % 8;
  return { degrees: rounded, compassFa: dirs[idx] };
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export function buildOccasionIcs(
  title: string,
  isoDate: string,
  description: string
): string {
  const cleanDate = isoDate.replace(/-/g, '');
  const nextDateObj = new Date(`${isoDate}T00:00:00Z`);
  nextDateObj.setUTCDate(nextDateObj.getUTCDate() + 1);
  const nextDate = nextDateObj.toISOString().slice(0, 10).replace(/-/g, '');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const uid = `iraqyar-${cleanDate}-${Math.abs(title.length * 7919)}@emam.my`;

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//IraqYar emam.my//Calendar v3//FA',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${cleanDate}`,
    `DTEND;VALUE=DATE:${nextDate}`,
    `SUMMARY:${escapeIcsText(title)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function downloadIcsFile(filename: string, icsContent: string): void {
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.ics') ? filename : `${filename}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
