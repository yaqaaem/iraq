import type { RatesFile } from '../types/data';

export type DataFreshnessLevel = 'fresh' | 'aging' | 'stale' | 'seed' | 'unknown';

export interface FreshnessEvaluation {
  level: DataFreshnessLevel;
  stale: boolean;
  isSeed: boolean;
  ageMinutes: number | null;
  effectiveTimestampMs: number | null;
  badgeFa: string;
  detailFa: string | null;
  jalaliStamp: string;
}

const RATES_FRESH_MS = 6 * 60 * 60 * 1000; // 6 hours
const RATES_STALE_MS = 18 * 60 * 60 * 1000; // 18 hours
const FLIGHT_FRESH_MS = 4 * 60 * 60 * 1000; // 4 hours
const FLIGHT_STALE_MS = 12 * 60 * 60 * 1000; // 12 hours

/**
 * Converts Jalali (jy, jm, jd) to Gregorian [gy, gm, gd].
 */
export function jalaliToGregorian(jyInput: number, jm: number, jd: number): [number, number, number] {
  const jy = jyInput + 1595;
  let days =
    -355668 +
    365 * jy +
    Math.trunc(jy / 33) * 8 +
    Math.trunc(((jy % 33) + 3) / 4) +
    jd +
    (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);

  let gy = 400 * Math.trunc(days / 146097);
  days %= 146097;
  if (days > 36524) {
    days--;
    gy += 100 * Math.trunc(days / 36524);
    days %= 36524;
    if (days >= 365) days++;
  }
  gy += 4 * Math.trunc(days / 1461);
  days %= 1461;
  if (days > 365) {
    gy += Math.trunc((days - 1) / 365);
    days = (days - 1) % 365;
  }
  let gd = days + 1;
  const isLeap = (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0;
  const salA = [0, 31, isLeap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let gm = 1;
  for (let i = 1; i <= 12; i++) {
    if (gd <= salA[i]) {
      gm = i;
      break;
    }
    gd -= salA[i];
  }
  return [gy, gm, gd];
}

/**
 * Parses Jalali date ("1405-10-10" or "1405/10/10") + optional Tehran HH:MM into UTC epoch ms.
 * Tehran standard offset is UTC+03:30 (210 minutes; Iran abolished DST in 2022).
 */
export function parseJalaliTehranToMs(jalaliDate?: string | null, tehranTime?: string | null): number | null {
  if (!jalaliDate || typeof jalaliDate !== 'string') return null;
  const norm = jalaliDate.trim().replace(/\//g, '-');
  const m = norm.match(/^(1[34]\d{2})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return null;
  const jy = Number(m[1]);
  const jm = Number(m[2]);
  const jd = Number(m[3]);
  if (jm < 1 || jm > 12 || jd < 1 || jd > 31) return null;

  const [gy, gm, gd] = jalaliToGregorian(jy, jm, jd);
  let hour = 12;
  let minute = 0;
  if (tehranTime && typeof tehranTime === 'string') {
    const tm = tehranTime.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    if (tm) {
      hour = Math.min(23, Math.max(0, Number(tm[1])));
      minute = Math.min(59, Math.max(0, Number(tm[2])));
    }
  }
  // Convert Asia/Tehran (+03:30) wall time to UTC epoch ms
  return Date.UTC(gy, gm - 1, gd, hour, minute, 0) - 210 * 60 * 1000;
}

export function parseIsoToMs(iso?: string | null): number | null {
  if (!iso || typeof iso !== 'string' || !iso.trim()) return null;
  const ms = Date.parse(iso.trim());
  return Number.isFinite(ms) && ms > Date.UTC(2020, 0, 1) ? ms : null;
}

export function formatAgeFa(ageMinutes: number | null): string {
  if (ageMinutes === null || !Number.isFinite(ageMinutes) || ageMinutes < 0) return 'نامشخص';
  if (ageMinutes < 2) return 'هم‌اکنون';
  if (ageMinutes < 60) return `${Math.round(ageMinutes).toLocaleString('fa-IR')} دقیقه پیش`;
  const hours = Math.floor(ageMinutes / 60);
  if (hours < 24) return `${hours.toLocaleString('fa-IR')} ساعت پیش`;
  const days = Math.floor(hours / 24);
  return `${days.toLocaleString('fa-IR')} روز پیش`;
}

export function evaluateRateFreshness(
  rates: Pick<RatesFile, 'updatedAt' | 'updatedAtTime' | 'fetchedAtUtc' | 'storedAtUtc' | 'isSeedFallback'> | null | undefined,
  nowMs = Date.now()
): FreshnessEvaluation {
  if (!rates) {
    return {
      level: 'unknown',
      stale: true,
      isSeed: false,
      ageMinutes: null,
      effectiveTimestampMs: null,
      badgeFa: 'نرخ در دسترس نیست',
      detailFa: 'فایل نرخ دریافت نشد؛ می‌توانید نرخ صرافی محله را دستی وارد کنید.',
      jalaliStamp: '',
    };
  }

  const jalaliStamp = [rates.updatedAt, rates.updatedAtTime ? `ساعت ${rates.updatedAtTime}` : '']
    .filter(Boolean)
    .join(' — ');

  const effectiveMs =
    parseIsoToMs(rates.fetchedAtUtc) ??
    parseJalaliTehranToMs(rates.updatedAt, rates.updatedAtTime) ??
    parseIsoToMs(rates.updatedAt) ??
    parseIsoToMs(rates.storedAtUtc);

  const ageMs = effectiveMs !== null ? Math.max(0, nowMs - effectiveMs) : null;
  const ageMinutes = ageMs !== null ? Math.floor(ageMs / 60000) : null;

  if (rates.isSeedFallback) {
    return {
      level: 'seed',
      stale: true,
      isSeed: true,
      ageMinutes,
      effectiveTimestampMs: effectiveMs,
      badgeFa: 'نمونه اولیه (نیاز به استعلام)',
      detailFa:
        'فایل نرخ زنده هنوز روی سرور ساخته نشده است؛ دکمه «استعلام نرخ جدید» را بزنید یا نرخ صرافی محله را دستی وارد کنید.',
      jalaliStamp,
    };
  }

  if (ageMs === null || ageMs > RATES_STALE_MS) {
    return {
      level: 'stale',
      stale: true,
      isSeed: false,
      ageMinutes,
      effectiveTimestampMs: effectiveMs,
      badgeFa: ageMinutes !== null ? `نیاز به بروزرسانی (${formatAgeFa(ageMinutes)})` : 'نیاز به بروزرسانی',
      detailFa: `این نرخ متعلق به ${jalaliStamp || 'زمان قبلی'}${
        ageMinutes !== null ? ` (${formatAgeFa(ageMinutes)})` : ''
      } است و به‌روز نیست؛ دکمه «استعلام نرخ جدید» را بزنید یا نرخ محله را دستی وارد کنید.`,
      jalaliStamp,
    };
  }

  if (ageMs <= RATES_FRESH_MS) {
    return {
      level: 'fresh',
      stale: false,
      isSeed: false,
      ageMinutes,
      effectiveTimestampMs: effectiveMs,
      badgeFa: 'نرخ تازه بازار',
      detailFa: null,
      jalaliStamp,
    };
  }

  return {
    level: 'aging',
    stale: false,
    isSeed: false,
    ageMinutes,
    effectiveTimestampMs: effectiveMs,
    badgeFa: `بروزرسانی ${formatAgeFa(ageMinutes)}`,
    detailFa: null,
    jalaliStamp,
  };
}

export function evaluateFlightFreshness(
  fetchedAtIso?: string | null,
  nowMs = Date.now()
): { level: DataFreshnessLevel; stale: boolean; ageMinutes: number | null; badgeFa: string } {
  const ts = parseIsoToMs(fetchedAtIso);
  if (ts === null) {
    return { level: 'unknown', stale: true, ageMinutes: null, badgeFa: 'زمان استعلام نامشخص' };
  }
  const ageMs = Math.max(0, nowMs - ts);
  const ageMinutes = Math.floor(ageMs / 60000);
  if (ageMs > FLIGHT_STALE_MS) {
    return {
      level: 'stale',
      stale: true,
      ageMinutes,
      badgeFa: `قدیمی (${formatAgeFa(ageMinutes)})`,
    };
  }
  if (ageMs <= FLIGHT_FRESH_MS) {
    return { level: 'fresh', stale: false, ageMinutes, badgeFa: `تازه (${formatAgeFa(ageMinutes)})` };
  }
  return { level: 'aging', stale: false, ageMinutes, badgeFa: `بروزرسانی ${formatAgeFa(ageMinutes)}` };
}
