import type { RecordStatus } from '../types/data';

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function toLatinDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (ch) => String(PERSIAN_DIGITS.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String(ARABIC_DIGITS.indexOf(ch)));
}

export function toPersianDigits(input: string): string {
  return input
    .replace(/[0-9]/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d)
    .replace(/[٠-٩]/g, (ch) => PERSIAN_DIGITS[ARABIC_DIGITS.indexOf(ch)] ?? ch);
}

export function normalizeSearchText(input: string): string {
  return toLatinDigits(input)
    .toLowerCase()
    // Arabic / Persian letter unification
    .replace(/[يیئى]/g, 'ی')
    .replace(/[كک]/g, 'ک')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/[ةۀ]/g, 'ه')
    .replace(/ؤ/g, 'و')
    // Remove Arabic diacritics (tashkil) & tatweel
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    // Normalize ZWNJ and whitespace
    .replace(/[\u200C\u200D]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseLocalizedNumber(raw: string): number | null {
  const cleaned = toLatinDigits(raw)
    .replace(/[٬،,\s_]/g, '')
    .replace(/٫/g, '.')
    .trim();
  if (!cleaned) return null;
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function parsePositiveRate(raw: string): number | null {
  const value = parseLocalizedNumber(raw);
  if (value === null || value <= 0) return null;
  return value;
}

export function formatFaNumber(value: number, maxFractionDigits = 0): string {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('fa-IR', {
    maximumFractionDigits: maxFractionDigits,
  }).format(value);
}

export function formatLtrNumber(value: number, maxFractionDigits = 2): string {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: maxFractionDigits,
  }).format(value);
}

export function isSafeHttpUrl(url: string | undefined | null): boolean {
  if (!url || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function extractEmails(raw: string | undefined | null): string[] {
  if (!raw) return [];
  const matches = raw.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g);
  return matches ? Array.from(new Set(matches.map((m) => m.toLowerCase()))) : [];
}

/**
 * Validates and normalizes a phone number for safe `tel:` rendering.
 * Never accepts emails, prose, or placeholder strings.
 */
export function sanitizeDialablePhone(raw: string | undefined | null): string | null {
  if (!raw || !raw.trim()) return null;
  const latin = toLatinDigits(raw).trim();
  // Reject emails or URLs immediately
  if (latin.includes('@') || /^https?:\/\//i.test(latin)) return null;
  // Strip visual formatting characters while preserving leading +
  const hasPlus = latin.startsWith('+');
  const digits = latin.replace(/[^\d]/g, '');
  // Accept emergency/short codes (3-5 digits) or real phone numbers (7-15 digits)
  if (digits.length < 3 || digits.length > 15) return null;
  if (digits.length === 6) return null;
  // Reject repeated dummy digits like 0000000
  if (/^0+$/.test(digits)) return null;
  return hasPlus ? `+${digits}` : digits;
}

/**
 * Extracts all valid dialable phone numbers from a raw contact string (which may contain multiple numbers or mixed text).
 */
export function extractDialablePhones(raw: string | undefined | null): string[] {
  if (!raw || !raw.trim()) return [];
  // Remove emails and URLs before scanning for phone numbers
  const stripped = toLatinDigits(raw)
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, ' ')
    .replace(/https?:\/\/\S+/gi, ' ');

  const candidates = stripped.match(/(?:\+|00)?\d[\d\s\-().]{2,18}\d|\b\d{3,4}\b/g) ?? [];
  const valid: string[] = [];
  const seen = new Set<string>();
  for (const cand of candidates) {
    const clean = sanitizeDialablePhone(cand);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      valid.push(clean);
    }
  }
  return valid;
}

/**
 * Checks whether a USSD code string is clean & directly dialable (no embedded notes or placeholder text).
 */
export function isDialableUssdCode(raw: string | undefined | null): boolean {
  if (!raw) return false;
  const trimmed = toLatinDigits(raw).trim();
  return /^[*#][0-9*#]+#$/.test(trimmed) || /^\d{3,5}$/.test(trimmed);
}

export function isRecordExpired(validUntil: string | undefined | null, now = new Date()): boolean {
  if (!validUntil || !validUntil.trim()) return false;
  const expiry = new Date(validUntil);
  if (Number.isNaN(expiry.getTime())) return false;
  return expiry.getTime() < now.getTime();
}

export function getEffectiveStatus(
  status: string,
  validUntil?: string,
  now = new Date()
): RecordStatus {
  if (status === 'editorial_pending') return 'editorial_pending';
  if (status === 'expired' || isRecordExpired(validUntil, now)) return 'expired';
  if (status === 'verified') return 'verified';
  if (status === 'needs_field_check') return 'needs_field_check';
  if (status === 'conflicting') return 'conflicting';
  if (status === 'estimated') return 'estimated';
  if (status === 'unavailable') return 'unavailable';
  return 'unverified';
}

export function formatIsoDateFa(iso: string | undefined | null): string {
  if (!iso || !iso.trim()) return 'ثبت نشده';
  const trimmed = iso.trim();
  // Detect Persian Jalaali dates such as "1405-10-04" or "1405/10/04"
  const jalaaliMatch = trimmed.match(/^(1[34]\d{2})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (jalaaliMatch) {
    const [, y, m, d] = jalaaliMatch;
    const formatted = `${y}/${m.padStart(2, '0')}/${d.padStart(2, '0')}`;
    return formatted.replace(/\d/g, (ch) => PERSIAN_DIGITS[Number(ch)]);
  }
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) return trimmed;
  try {
    const hasTime = /T\d{2}:\d{2}/.test(trimmed);
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      ...(hasTime ? { hour: '2-digit', minute: '2-digit' } : {}),
    }).format(date);
  } catch {
    return date.toISOString();
  }
}
