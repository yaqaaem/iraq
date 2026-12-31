import { isSafeHttpUrl, parsePositiveRate } from './text';
import type { RateRecord } from '../types/data';

export interface ParsedFeedResult {
  ok: boolean;
  records: RateRecord[];
  error?: string;
}

function readPositiveField(obj: Record<string, unknown>, keys: string[]): number | null {
  for (const key of keys) {
    if (!(key in obj)) continue;
    const val = obj[key];
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) return val;
    if (typeof val === 'string') {
      const parsed = parsePositiveRate(val);
      if (parsed !== null) return parsed;
    }
  }
  return null;
}

function readStringField(obj: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim()) return val.trim();
  }
  return '';
}

/**
 * Normalizes both the native emam.my `rates.json` schema (`records[]`) and
 * common external flat/nested JSON schemas (such as `zaer-iqd-rate.json` with
 * `tomanPerDinar`, `tomanPer100Dinar`, `tomanPer1000Dinar`, `tomanPerDollar`, etc.).
 * All output rates are normalized strictly to Toman per 1 unit of currency.
 */
export function parseExternalRatesFeed(payload: unknown, feedUrl = ''): ParsedFeedResult {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, records: [], error: 'خروجی فید یک شیء JSON معتبر نیست.' };
  }

  const root = payload as Record<string, unknown>;
  const container: Record<string, unknown> =
    root.rates && typeof root.rates === 'object' && !Array.isArray(root.rates)
      ? { ...root, ...(root.rates as Record<string, unknown>) }
      : root.data && typeof root.data === 'object' && !Array.isArray(root.data)
      ? { ...root, ...(root.data as Record<string, unknown>) }
      : root;

  const nowIso = new Date().toISOString();
  const checkedAt =
    readStringField(container, ['checkedAt', 'updatedAt', 'updated_at', 'timestamp', 'date']) || nowIso;
  const validUntil = readStringField(container, ['validUntil', 'valid_until', 'expiresAt']);
  const sourceName =
    readStringField(container, ['sourceName', 'source_name', 'source', 'provider', 'note', 'notes']) ||
    (isSafeHttpUrl(feedUrl) ? new URL(feedUrl).hostname : 'فایل نرخ emam.my');
  const sourceUrl =
    readStringField(container, ['sourceUrl', 'source_url', 'url']) ||
    (isSafeHttpUrl(feedUrl) ? feedUrl : '');
  const scopeLabel =
    feedUrl === './data/rates.json' ? 'نرخ روزانه emam.my' : 'فید نرخ ارز';

  // 1. Native `records[]` format
  if (Array.isArray(container.records)) {
    const validRecords: RateRecord[] = [];
    for (const entry of container.records) {
      if (!entry || typeof entry !== 'object') continue;
      const e = entry as Record<string, unknown>;
      const currency = String(e.currency ?? '').toUpperCase();
      if (currency !== 'IQD' && currency !== 'USD' && currency !== 'EUR') continue;
      const rateVal = readPositiveField(e, ['tomanPerUnit', 'rate', 'value', 'price']);
      if (rateVal === null) continue;
      validRecords.push({
        id: readStringField(e, ['id']) || `feed-${currency.toLowerCase()}`,
        title: readStringField(e, ['title']) || `نرخ ${currency} به تومان`,
        city: readStringField(e, ['city']) || 'نجف',
        scope: readStringField(e, ['scope']) || scopeLabel,
        sourceName: readStringField(e, ['sourceName']) || sourceName,
        sourceUrl: readStringField(e, ['sourceUrl']) || sourceUrl,
        checkedAt: readStringField(e, ['checkedAt']) || checkedAt,
        validUntil: readStringField(e, ['validUntil']) || validUntil,
        status: e.status === 'expired' ? 'expired' : 'verified',
        currency: currency as 'IQD' | 'USD' | 'EUR',
        tomanPerUnit: rateVal,
      });
    }
    if (validRecords.length > 0) {
      return { ok: true, records: validRecords };
    }
  }

  // 2. Flexible flat or nested object format (e.g. zaer-iqd-rate.json)

  const records: RateRecord[] = [];

  // IQD detection: 1 dinar, 100 dinar, or 1000 dinar
  let iqdPerUnit = readPositiveField(container, [
    'tomanPerDinar',
    'toman_per_dinar',
    'tomanPerIqd',
    'toman_per_iqd',
    'iqdToman',
    'iqd_toman',
    'iqdToToman',
    'dinarToman',
    'dinar_toman',
    'iqd',
    'IQD',
  ]);
  if (iqdPerUnit === null) {
    const per100 = readPositiveField(container, [
      'tomanPer100Dinar',
      'toman_per_100_dinar',
      'tomanPer100Iqd',
      'iqd100Toman',
      'iqd100_toman',
      'dinar100',
      'per100Dinar',
    ]);
    if (per100 !== null) iqdPerUnit = per100 / 100;
  }
  if (iqdPerUnit === null) {
    const per1000 = readPositiveField(container, [
      'tomanPer1000Dinar',
      'toman_per_1000_dinar',
      'tomanPer1000Iqd',
      'iqd1000Toman',
      'iqd1000_toman',
      'dinar1000',
      'per1000Dinar',
    ]);
    if (per1000 !== null) iqdPerUnit = per1000 / 1000;
  }
  // Support nested { iqd: { tomanPerUnit | tomanPer1000 | rate } }
  if (iqdPerUnit === null && container.iqd && typeof container.iqd === 'object') {
    const nested = container.iqd as Record<string, unknown>;
    iqdPerUnit =
      readPositiveField(nested, ['tomanPerUnit', 'tomanPerDinar', 'rate', 'value']) ??
      (() => {
        const p1000 = readPositiveField(nested, ['tomanPer1000', 'per1000']);
        return p1000 !== null ? p1000 / 1000 : null;
      })() ??
      (() => {
        const p100 = readPositiveField(nested, ['tomanPer100', 'per100']);
        return p100 !== null ? p100 / 100 : null;
      })();
  }

  if (iqdPerUnit !== null) {
    records.push({
      id: 'feed-iqd-toman',
      title: 'نرخ دینار عراق به تومان',
      city: readStringField(container, ['city']) || 'نجف',
      scope: scopeLabel,
      sourceName,
      sourceUrl,
      checkedAt,
      validUntil,
      status: 'verified',
      currency: 'IQD',
      tomanPerUnit: iqdPerUnit,
    });
  }

  // USD detection
  let usdPerUnit = readPositiveField(container, [
    'tomanPerDollar',
    'toman_per_dollar',
    'tomanPerUsd',
    'toman_per_usd',
    'usdToman',
    'usd_toman',
    'usdToToman',
    'dollarToman',
    'dollar_toman',
    'usd',
    'USD',
  ]);
  if (usdPerUnit === null && container.usd && typeof container.usd === 'object') {
    usdPerUnit = readPositiveField(container.usd as Record<string, unknown>, [
      'tomanPerUnit',
      'tomanPerDollar',
      'rate',
      'value',
    ]);
  }
  if (usdPerUnit !== null) {
    records.push({
      id: 'feed-usd-toman',
      title: 'نرخ دلار آمریکا به تومان',
      city: readStringField(container, ['city']) || 'نجف',
      scope: scopeLabel,
      sourceName,
      sourceUrl,
      checkedAt,
      validUntil,
      status: 'verified',
      currency: 'USD',
      tomanPerUnit: usdPerUnit,
    });
  }

  // EUR detection
  let eurPerUnit = readPositiveField(container, [
    'tomanPerEuro',
    'toman_per_euro',
    'tomanPerEur',
    'toman_per_eur',
    'eurToman',
    'eur_toman',
    'eurToToman',
    'euroToman',
    'eur',
    'EUR',
  ]);
  if (eurPerUnit === null && container.eur && typeof container.eur === 'object') {
    eurPerUnit = readPositiveField(container.eur as Record<string, unknown>, [
      'tomanPerUnit',
      'tomanPerEuro',
      'rate',
      'value',
    ]);
  }
  if (eurPerUnit !== null) {
    records.push({
      id: 'feed-eur-toman',
      title: 'نرخ یورو به تومان',
      city: readStringField(container, ['city']) || 'تهران',
      scope: scopeLabel,
      sourceName,
      sourceUrl,
      checkedAt,
      validUntil,
      status: 'verified',
      currency: 'EUR',
      tomanPerUnit: eurPerUnit,
    });
  }

  if (records.length === 0) {
    return {
      ok: false,
      records: [],
      error:
        'ساختار JSON دریافتی با فیلدهای شناخته‌شده نرخ ارز (مانند records یا tomanPerDinar / tomanPer1000Dinar / tomanPerDollar) منطبق نبود.',
    };
  }

  return { ok: true, records };
}

export function isAllowedFeedUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('./') || trimmed.startsWith('/')) return true;
  return isSafeHttpUrl(trimmed);
}

export async function fetchExternalRatesFeed(feedUrl: string): Promise<ParsedFeedResult> {
  if (!isAllowedFeedUrl(feedUrl)) {
    return {
      ok: false,
      records: [],
      error: 'نشانی فید باید با https:// یا http:// (یا مسیر نسبی محلی) شروع شود.',
    };
  }
  try {
    const res = await fetch(feedUrl.trim(), { cache: 'no-store' });
    if (!res.ok) {
      return {
        ok: false,
        records: [],
        error: `دریافت فید ناموفق بود (کد وضعیت ${res.status}).`,
      };
    }
    const json = await res.json();
    return parseExternalRatesFeed(json, feedUrl.trim());
  } catch {
    return {
      ok: false,
      records: [],
      error: 'اتصال به فید نرخ برقرار نشد (ممکن است محدودیت CORS یا قطع شبکه باشد). حالت نرخ دستی همچنان فعال است.',
    };
  }
}
