import fs from 'node:fs';
import path from 'node:path';
import express from 'express';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Persistent local store for anonymous + global tool click analytics (never touches public/data)
const STATS_DIR = path.resolve(process.cwd(), '.data');
const STATS_FILE = path.join(STATS_DIR, 'tool-stats.json');

interface StoredToolStat {
  clicks: number;
  lastClickedAt: string;
}

type ToolStatsMap = Record<string, StoredToolStat>;

function loadStatsFromDisk(): ToolStatsMap {
  try {
    if (!fs.existsSync(STATS_FILE)) return {};
    const raw = fs.readFileSync(STATS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as ToolStatsMap;
  } catch {
    return {};
  }
}

function saveStatsToDisk(stats: ToolStatsMap) {
  try {
    if (!fs.existsSync(STATS_DIR)) {
      fs.mkdirSync(STATS_DIR, { recursive: true });
    }
    fs.writeFileSync(STATS_FILE, JSON.stringify(stats, null, 2), 'utf-8');
  } catch {
    // Non-fatal in read-only environments
  }
}

const toolStatsCache: ToolStatsMap = loadStatsFromDisk();
const clickCooldowns = new Map<string, number>();

interface GroundedSource {
  url: string;
  title?: string;
}

interface LiveGoldPayload {
  ok: true;
  iran18kGramToman: number | null;
  iranMesghalToman: number | null;
  iranEmamiCoinToman?: number | null;
  globalGoldOunceUsd?: number | null;
  iraq21kGramIqd?: number | null;
  iraq21kMithqalIqd: number | null;
  iraqGoldEstimateBasis?: string | null;
  iraqParallelIqdPer100Usd?: number | null;
  cbiOfficialIqdPerUsd?: number | null;
  pairs?: Record<string, unknown>;
  divergence?: Record<string, unknown> | null;
  updatedAt?: string;
  updatedAtTime?: string;
  summaryFa: string;
  fetchedAt: string | null;
  storedAt?: string | null;
  sources: GroundedSource[];
  confidence?: string;
  cached: boolean;
  stale: boolean;
  isSeedFallback: boolean;
  freshness: 'fresh' | 'aging' | 'stale' | 'seed';
  freshnessLabelFa: string;
  staleNoticeFa?: string;
}

export interface FlightDealItem {
  id: string;
  routeCode: 'THR-NJF' | 'NJF-THR' | 'MHD-NJF' | 'NJF-MHD';
  routeTitleFa: string;
  originFa: string;
  destinationFa: string;
  foundPriceToman: number | null;
  normalDailyPriceToman: number | null;
  discountPercent: number;
  tier: 'green' | 'yellow' | 'normal';
  airlineOrProvider: string;
  dateHint: string;
  aiNoteFa: string;
  bookingUrl?: string;
  alternativeLinks?: Array<{ label: string; url: string }>;
}

interface FlightDealsPayload {
  ok: true;
  deals: FlightDealItem[];
  summaryFa: string;
  fetchedAt: string;
  sources: GroundedSource[];
  confidence?: string;
  cached: boolean;
  stale?: boolean;
  staleNoticeFa?: string;
  cooldownNoticeFa?: string;
}

let flightCache: { data: FlightDealsPayload; expiresAt: number; lastForceAt: number } | null = null;
let liveRatesMemory: { data: Record<string, unknown>; lastForceAt: number } | null = null;

function toPositiveNumber(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val) && val > 0) return val;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[^\d.]/g, '');
    const n = Number(cleaned);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return null;
}

function parseCharterThousands(raw: string): number | null {
  const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
  const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
  let ascii = '';
  for (const ch of raw) {
    const pIdx = persianDigits.indexOf(ch);
    const aIdx = arabicDigits.indexOf(ch);
    if (pIdx >= 0) ascii += String(pIdx);
    else if (aIdx >= 0) ascii += String(aIdx);
    else ascii += ch;
  }
  const digits = ascii.replace(/[^\d]/g, '');
  if (!digits) return null;
  const val = Number(digits);
  if (!Number.isFinite(val) || val <= 0) return null;
  if (val >= 500 && val <= 60_000) return val * 1000;
  if (val >= 500_000 && val <= 60_000_000) return val;
  if (val > 60_000_000 && val <= 600_000_000) return Math.round(val / 10);
  return null;
}

function extractCharterRoutePrice(html: string, slug: string): number | null {
  const escaped = slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`<a[^>]+href=["'][^"']*${escaped}["'][^>]*>([\\s\\S]{0,700}?)<\\/a>`, 'gi');
  const prices: number[] = [];
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) {
    const inner = match[1] ?? '';
    const pm = inner.match(/<span[^>]*class=["'][^"']*price[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
    if (pm?.[1]) {
      const stripped = pm[1].replace(/<[^>]*>/g, '');
      const parsed = parseCharterThousands(stripped);
      if (parsed !== null) prices.push(parsed);
    }
  }
  return prices.length > 0 ? Math.min(...prices) : null;
}

function extractCharterRoutePageMinPrice(html: string): number | null {
  const prices: number[] = [];
  const priceSpanRe = /<span[^>]*class=["'][^"']*(?:price|cost|amount)[^"']*["'][^>]*>([\s\S]*?)<\/span>/gi;
  let m: RegExpExecArray | null;
  while ((m = priceSpanRe.exec(html)) !== null) {
    const stripped = (m[1] ?? '').replace(/<[^>]*>/g, '');
    const parsed = parseCharterThousands(stripped);
    if (parsed !== null && parsed >= 2_000_000 && parsed <= 45_000_000) {
      prices.push(parsed);
    }
  }
  return prices.length > 0 ? Math.min(...prices) : null;
}

function classifyDealTier(
  foundPrice: number | null,
  normalPrice: number | null
): { discountPercent: number; tier: 'green' | 'yellow' | 'normal' } {
  if (!foundPrice || !normalPrice || normalPrice <= 0) {
    return { discountPercent: 0, tier: 'normal' };
  }
  const pct = ((normalPrice - foundPrice) / normalPrice) * 100;
  const rounded = Math.round(pct * 10) / 10;
  if (rounded >= 12) return { discountPercent: rounded, tier: 'green' };
  if (rounded >= 4) return { discountPercent: rounded, tier: 'yellow' };
  return { discountPercent: rounded, tier: 'normal' };
}

function loadRatesRecord(): { data: Record<string, unknown>; isSeedFallback: boolean; storedAt: string } | null {
  if (liveRatesMemory) {
    return {
      data: liveRatesMemory.data,
      isSeedFallback: Boolean(liveRatesMemory.data.isSeed),
      storedAt: String(liveRatesMemory.data.storedAtUtc ?? new Date().toISOString()),
    };
  }
  const livePath = path.resolve(process.cwd(), 'public/data/rates.json');
  const seedPath = path.resolve(process.cwd(), 'public/data/rates.seed.json');
  const chosen = fs.existsSync(livePath) ? livePath : fs.existsSync(seedPath) ? seedPath : null;
  if (!chosen) return null;
  try {
    const raw = fs.readFileSync(chosen, 'utf-8');
    const data = JSON.parse(raw) as Record<string, unknown>;
    const stat = fs.statSync(chosen);
    const isSeedFallback = chosen === seedPath || Boolean(data.isSeed);
    return { data, isSeedFallback, storedAt: stat.mtime.toISOString() };
  } catch {
    return null;
  }
}

function computeFreshnessMeta(data: Record<string, unknown>, isSeedFallback: boolean): {
  freshness: 'fresh' | 'aging' | 'stale' | 'seed';
  stale: boolean;
  freshnessLabelFa: string;
  ageSeconds: number | null;
} {
  if (isSeedFallback || data.isSeed === true) {
    return {
      freshness: 'seed',
      stale: true,
      freshnessLabelFa: 'داده اولیه/نمونه (نیازمند به‌روزرسانی زنده)',
      ageSeconds: null,
    };
  }
  const fetchedIso = typeof data.fetchedAtUtc === 'string' ? data.fetchedAtUtc : null;
  if (!fetchedIso) {
    return {
      freshness: 'stale',
      stale: true,
      freshnessLabelFa: 'تاریخ به‌روزرسانی نامشخص',
      ageSeconds: null,
    };
  }
  const ts = Date.parse(fetchedIso);
  if (!Number.isFinite(ts)) {
    return {
      freshness: 'stale',
      stale: true,
      freshnessLabelFa: 'تاریخ به‌روزرسانی نامشخص',
      ageSeconds: null,
    };
  }
  const ageSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (ageSec <= 21_600) {
    return { freshness: 'fresh', stale: false, freshnessLabelFa: 'به‌روز', ageSeconds: ageSec };
  }
  if (ageSec <= 64_800) {
    return { freshness: 'aging', stale: false, freshnessLabelFa: 'نرخ امروز', ageSeconds: ageSec };
  }
  return {
    freshness: 'stale',
    stale: true,
    freshnessLabelFa: 'نرخ قدیمی (نیاز به استعلام تازه)',
    ageSeconds: ageSec,
  };
}

async function fetchTextWithTimeout(url: string, timeoutMs = 10_000): Promise<string | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; IraqYar/5.0.1; +https://emam.my)',
        Accept: 'text/html,application/json,*/*;q=0.8',
      },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

async function fetchLiveMultiRefRates(previousData: Record<string, unknown> | null): Promise<Record<string, unknown> | null> {
  const tgjuRaw = await fetchTextWithTimeout('https://call1.tgju.org/ajax.json', 10_000);
  if (!tgjuRaw) return null;
  let tgjuJson: Record<string, unknown>;
  try {
    tgjuJson = JSON.parse(tgjuRaw) as Record<string, unknown>;
  } catch {
    return null;
  }
  const current = (tgjuJson.current ?? {}) as Record<string, { p?: string }>;
  const rialToToman = (k: string, divideBy = 10): number | null => {
    const p = toPositiveNumber(current[k]?.p);
    return p ? p / divideBy : null;
  };
  const iqdToman = rialToToman('price_iqd', 1000); // TGJU price_iqd is Rial per 100 IQD -> Toman per 1 IQD
  const usdToman = rialToToman('price_dollar_rl', 10);
  const eurToman = rialToToman('price_eur', 10);
  if (!iqdToman || !usdToman || !eurToman) return null;

  const eurUsdDirect = toPositiveNumber(current['eur-usd-ask']?.p);
  const gram18k = rialToToman('geram18', 10);
  const mesghal = rialToToman('mesghal', 10);
  const emamiCoin = rialToToman('sekee', 10);
  const ounceUsd = toPositiveNumber(current['ons']?.p);

  // Fetch Iraq Parallel Market from Shafaq News EN (non-blocking fallback to previous pair)
  let parallelPair: Record<string, unknown> | null =
    ((previousData?.pairs as Record<string, unknown> | undefined)?.usd_iqd_parallel as Record<string, unknown> | undefined) ?? null;

  const shafaqHtml = await fetchTextWithTimeout('https://shafaq.com/en/Economy', 9_000);
  if (shafaqHtml) {
    const articleMatches = Array.from(
      shafaqHtml.matchAll(/href=["'](\/en\/Economy\/[^"']*(?:dollar|exchange|dinar|baghdad|erbil)[^"']*)["']/gi)
    ).map((m) => `https://shafaq.com${m[1]}`);
    for (const artUrl of articleMatches.slice(0, 3)) {
      const artHtml = await fetchTextWithTimeout(artUrl, 8_000);
      if (!artHtml) continue;
      const plain = artHtml.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/gi, ' ').replace(/\s+/g, ' ');
      const bourseMatch =
        plain.match(/(?:Al-Kifah|Al-Harithiya|Baghdad)[^.]{0,160}?(1[3-9]\d,\d{3})/i) ??
        plain.match(/(1[3-9]\d,\d{3})\s*(?:IQD|dinars?)\s*(?:per|for)\s*\$?100/i);
      if (bourseMatch?.[1]) {
        const per100 = Number(bourseMatch[1].replace(/,/g, ''));
        if (per100 >= 130_000 && per100 <= 250_000) {
          const sellMatch = plain.match(/selling[^.]{0,80}?(1[3-9]\d,\d{3})/i);
          const buyMatch = plain.match(/(?:buying|purchasing)[^.]{0,80}?(1[3-9]\d,\d{3})/i);
          const sell100 = sellMatch ? Number(sellMatch[1].replace(/,/g, '')) : null;
          const buy100 = buyMatch ? Number(buyMatch[1].replace(/,/g, '')) : null;
          const nowUtc = new Date().toISOString();
          parallelPair = {
            base: 'USD',
            quote: 'IQD',
            rate: Math.round((per100 / 100) * 100) / 100,
            per100,
            buy: buy100 ? Math.round((buy100 / 100) * 100) / 100 : null,
            sell: sell100 ? Math.round((sell100 / 100) * 100) / 100 : null,
            buyPer100: buy100,
            sellPer100: sell100,
            marketCity: 'بغداد (بورس الکفاح و الحارثیه)',
            unit: 'iqd_per_1_usd',
            marketType: 'iraq_parallel_market',
            rateType: 'direct',
            source: 'Shafaq News (Baghdad Al-Kifah)',
            sourceUrl: artUrl,
            fetchedAtUtc: nowUtc,
            status: 'fresh',
          };
          break;
        }
      }
    }
  }

  // Fetch CBI Official rate (non-blocking fallback to open.er-api.com -> previous pair)
  let cbiPair: Record<string, unknown> | null =
    ((previousData?.pairs as Record<string, unknown> | undefined)?.usd_iqd_official as Record<string, unknown> | undefined) ?? null;
  const erRaw = await fetchTextWithTimeout('https://open.er-api.com/v6/latest/USD', 7_000);
  if (erRaw) {
    try {
      const erJson = JSON.parse(erRaw) as { rates?: { IQD?: number } };
      const officialUsdIqd = toPositiveNumber(erJson.rates?.IQD);
      if (officialUsdIqd && officialUsdIqd >= 1200 && officialUsdIqd <= 1700) {
        cbiPair = {
          base: 'USD',
          quote: 'IQD',
          rate: Math.round(officialUsdIqd * 100) / 100,
          per100: Math.round(officialUsdIqd * 100),
          buy: null,
          sell: null,
          unit: 'iqd_per_1_usd',
          marketType: 'iraq_official_cbi',
          rateType: 'official',
          source: 'CBI / ExchangeRate-API',
          sourceUrl: 'https://cbi.iq/',
          fetchedAtUtc: new Date().toISOString(),
          status: 'fresh',
        };
      }
    } catch {
      // keep previous
    }
  }

  const nowIso = new Date().toISOString();
  const parallelRate = toPositiveNumber(parallelPair?.rate);
  const cbiRate = toPositiveNumber(cbiPair?.rate);
  const eurUsdVal = eurUsdDirect ?? (eurToman / usdToman);
  const eurIqdParallel = parallelRate ? Math.round(parallelRate * eurUsdVal * 100) / 100 : null;
  const iranImplied = Math.round((usdToman / iqdToman) * 100) / 100;
  const deltaPct =
    parallelRate && iranImplied > 0
      ? Math.round(((parallelRate - iranImplied) / iranImplied) * 10000) / 100
      : null;

  const gold21kGramIqd =
    ounceUsd && parallelRate
      ? Math.round((ounceUsd / 31.1034768) * (21 / 24) * parallelRate)
      : ounceUsd
      ? Math.round((ounceUsd / 31.1034768) * (21 / 24) * iranImplied)
      : null;

  const pairs: Record<string, unknown> = {
    iqd_toman: {
      base: 'IQD',
      quote: 'TOMAN',
      rate: Math.round(iqdToman * 100) / 100,
      unit: 'toman_per_1_iqd',
      marketType: 'iran_free_market',
      rateType: 'direct',
      source: 'TGJU',
      sourceUrl: 'https://www.tgju.org/',
      fetchedAtUtc: nowIso,
      status: 'fresh',
    },
    usd_toman: {
      base: 'USD',
      quote: 'TOMAN',
      rate: Math.round(usdToman),
      unit: 'toman_per_1_usd',
      marketType: 'iran_free_market',
      rateType: 'direct',
      source: 'TGJU',
      sourceUrl: 'https://www.tgju.org/',
      fetchedAtUtc: nowIso,
      status: 'fresh',
    },
    eur_toman: {
      base: 'EUR',
      quote: 'TOMAN',
      rate: Math.round(eurToman),
      unit: 'toman_per_1_eur',
      marketType: 'iran_free_market',
      rateType: 'direct',
      source: 'TGJU',
      sourceUrl: 'https://www.tgju.org/',
      fetchedAtUtc: nowIso,
      status: 'fresh',
    },
    ...(parallelPair ? { usd_iqd_parallel: parallelPair } : {}),
    ...(cbiPair ? { usd_iqd_official: cbiPair } : {}),
    eur_usd: {
      base: 'EUR',
      quote: 'USD',
      rate: Math.round(eurUsdVal * 10000) / 10000,
      unit: 'usd_per_1_eur',
      marketType: eurUsdDirect ? 'global_direct' : 'cross_estimated',
      rateType: eurUsdDirect ? 'direct' : 'cross_estimated',
      source: eurUsdDirect ? 'TGJU (eur-usd-ask)' : 'محاسباتی از یورو/دلار ایران',
      sourceUrl: 'https://www.tgju.org/',
      fetchedAtUtc: nowIso,
      status: 'fresh',
    },
    ...(eurIqdParallel
      ? {
          eur_iqd_parallel: {
            base: 'EUR',
            quote: 'IQD',
            rate: eurIqdParallel,
            per100: Math.round(eurIqdParallel * 100),
            unit: 'iqd_per_1_eur',
            marketType: 'cross_estimated',
            rateType: 'cross_estimated',
            source: 'محاسباتی از دلار بازار آزاد عراق × یورو/دلار جهانی',
            fetchedAtUtc: nowIso,
            status: 'fresh',
          },
        }
      : {}),
  };

  return {
    schemaVersion: 3,
    tomanPerDinar: Math.round(iqdToman * 100) / 100,
    tomanPerDollar: Math.round(usdToman),
    tomanPerEuro: Math.round(eurToman),
    tehranGold18kToman: gram18k ? Math.round(gram18k) : null,
    tehranGoldMesghalToman: mesghal ? Math.round(mesghal) : null,
    tehranEmamiCoinToman: emamiCoin ? Math.round(emamiCoin) : null,
    globalGoldOunceUsd: ounceUsd ? Math.round(ounceUsd * 100) / 100 : null,
    iraqGold21kGramEstimatedIqd: gold21kGramIqd,
    iraqGold21kMithqalEstimatedIqd: gold21kGramIqd ? Math.round(gold21kGramIqd * 5) : null,
    iraqGoldEstimateBasis: parallelRate
      ? 'calculated_from_ounce_and_iraq_parallel_usd_iqd'
      : 'calculated_from_ounce_and_toman_cross_fallback',
    pairs,
    divergence: parallelRate
      ? {
          iranImpliedIqdPerUsd: iranImplied,
          iranImpliedIqdPer100Usd: Math.round(iranImplied * 100),
          iraqParallelIqdPerUsd: parallelRate,
          iraqParallelIqdPer100Usd: Math.round(parallelRate * 100),
          deltaIqdPer100Usd: Math.round((parallelRate - iranImplied) * 100),
          deltaPct: deltaPct ?? 0,
          cbiOfficialIqdPerUsd: cbiRate ?? null,
          cbiOfficialIqdPer100Usd: cbiRate ? Math.round(cbiRate * 100) : null,
          parallelVsCbiPct:
            cbiRate && cbiRate > 0
              ? Math.round(((parallelRate - cbiRate) / cbiRate) * 10000) / 100
              : null,
          hasSignificantDivergence: Math.abs(deltaPct ?? 0) >= 2.5,
          explanationFa:
            'تبدیل دلار به دینار مستقیماً بر پایه نرخ بازار آزاد عراق محاسبه می‌شود و از واسطه تومان استفاده نمی‌کند.',
        }
      : null,
    updatedAt: typeof previousData?.updatedAt === 'string' ? previousData.updatedAt : '',
    updatedAtTime: new Date().toLocaleTimeString('en-GB', {
      timeZone: 'Asia/Tehran',
      hour: '2-digit',
      minute: '2-digit',
    }),
    fetchedAtUtc: nowIso,
    storedAtUtc: nowIso,
    source: 'tgju-live+shafaq+cbi',
    goldSource: 'TGJU',
    isSeed: false,
    note: 'نرخ زنده چندمرجعی (بازار ایران TGJU + بازار آزاد عراق)',
  };
}

function buildGoldPayload(
  data: Record<string, unknown>,
  isSeedFallback: boolean,
  storedAt: string,
  cached: boolean
): LiveGoldPayload | null {
  const gram18k = toPositiveNumber(data.tehranGold18kToman);
  const mesghal = toPositiveNumber(data.tehranGoldMesghalToman);
  const coin = toPositiveNumber(data.tehranEmamiCoinToman);
  const ounce = toPositiveNumber(data.globalGoldOunceUsd);
  const iraqGram = toPositiveNumber(data.iraqGold21kGramEstimatedIqd);
  const iraqMithqal = toPositiveNumber(data.iraqGold21kMithqalEstimatedIqd);
  if (!gram18k && !mesghal) return null;

  const pairs = (data.pairs && typeof data.pairs === 'object' ? data.pairs : {}) as Record<string, Record<string, unknown>>;
  const parallelPer100 = toPositiveNumber(pairs.usd_iqd_parallel?.per100);
  const cbiPerUsd = toPositiveNumber(pairs.usd_iqd_official?.rate);
  const freshMeta = computeFreshnessMeta(data, isSeedFallback);
  const updatedDate = typeof data.updatedAt === 'string' ? data.updatedAt.trim() : '';
  const updatedTime = typeof data.updatedAtTime === 'string' ? data.updatedAtTime.trim() : '';
  const stampText = [updatedDate, updatedTime ? `ساعت ${updatedTime}` : ''].filter(Boolean).join(' ');

  return {
    ok: true,
    iran18kGramToman: gram18k ? Math.round(gram18k) : mesghal ? Math.round(mesghal / 4.3318) : null,
    iranMesghalToman: mesghal ? Math.round(mesghal) : null,
    iranEmamiCoinToman: coin ? Math.round(coin) : null,
    globalGoldOunceUsd: ounce ? Math.round(ounce * 100) / 100 : null,
    iraq21kGramIqd: iraqGram ? Math.round(iraqGram) : iraqMithqal ? Math.round(iraqMithqal / 5) : null,
    iraq21kMithqalIqd: iraqMithqal ? Math.round(iraqMithqal) : null,
    iraqGoldEstimateBasis:
      typeof data.iraqGoldEstimateBasis === 'string' ? data.iraqGoldEstimateBasis : null,
    iraqParallelIqdPer100Usd: parallelPer100 ? Math.round(parallelPer100) : null,
    cbiOfficialIqdPerUsd: cbiPerUsd,
    pairs,
    divergence: (data.divergence as Record<string, unknown> | null) ?? null,
    updatedAt: updatedDate || undefined,
    updatedAtTime: updatedTime || undefined,
    summaryFa: `نرخ روز طلای ۱۸ عیار، مثقال و سکه تهران دریافت شد${stampText ? ` (${stampText}).` : '.'}`,
    fetchedAt: typeof data.fetchedAtUtc === 'string' ? data.fetchedAtUtc : null,
    storedAt,
    sources: [
      { url: 'https://www.tgju.org/', title: 'شبکه اطلاع‌رسانی طلا و ارز (TGJU)' },
      ...(parallelPer100 ? [{ url: 'https://shafaq.com/en/Economy', title: 'نرخ دلار بازار آزاد بغداد (Shafaq)' }] : []),
    ],
    confidence: isSeedFallback ? 'seed_fallback' : 'direct_rates_feed',
    cached,
    stale: freshMeta.stale,
    isSeedFallback,
    freshness: freshMeta.freshness,
    freshnessLabelFa: freshMeta.freshnessLabelFa,
    staleNoticeFa: freshMeta.stale
      ? 'این نرخ ممکن است مربوط به نوبت قبلی باشد؛ برای استعلام زنده دکمه «به‌روزرسانی» را بزنید.'
      : undefined,
  };
}

const FLIGHT_ROUTES: Array<{
  code: FlightDealItem['routeCode'];
  routeTitleFa: string;
  originFa: string;
  destinationFa: string;
  charterSlug: string;
  charterUrl: string;
  alibabaUrl: string;
  mrbilitUrl: string;
  sepehrUrl: string;
}> = [
  {
    code: 'THR-NJF',
    routeTitleFa: 'تهران ← نجف',
    originFa: 'تهران',
    destinationFa: 'نجف',
    charterSlug: 'Ticket-Tehran-Najaf.html',
    charterUrl: 'https://www.charter724.com/Ticket-Tehran-Najaf.html',
    alibabaUrl: 'https://www.alibaba.ir/international/THR-NJF',
    mrbilitUrl: 'https://mrbilit.com/flights/THR-NJF',
    sepehrUrl: 'https://sepehr360.ir/fa/flight/THR-NJF',
  },
  {
    code: 'NJF-THR',
    routeTitleFa: 'نجف ← تهران',
    originFa: 'نجف',
    destinationFa: 'تهران',
    charterSlug: 'Ticket-Najaf-Tehran.html',
    charterUrl: 'https://www.charter724.com/Ticket-Najaf-Tehran.html',
    alibabaUrl: 'https://www.alibaba.ir/international/NJF-THR',
    mrbilitUrl: 'https://mrbilit.com/flights/NJF-THR',
    sepehrUrl: 'https://sepehr360.ir/fa/flight/NJF-THR',
  },
  {
    code: 'MHD-NJF',
    routeTitleFa: 'مشهد ← نجف',
    originFa: 'مشهد',
    destinationFa: 'نجف',
    charterSlug: 'Ticket-Mashhad-Najaf.html',
    charterUrl: 'https://www.charter724.com/Ticket-Mashhad-Najaf.html',
    alibabaUrl: 'https://www.alibaba.ir/international/MHD-NJF',
    mrbilitUrl: 'https://mrbilit.com/flights/MHD-NJF',
    sepehrUrl: 'https://sepehr360.ir/fa/flight/MHD-NJF',
  },
  {
    code: 'NJF-MHD',
    routeTitleFa: 'نجف ← مشهد',
    originFa: 'نجف',
    destinationFa: 'مشهد',
    charterSlug: 'Ticket-Najaf-Mashhad.html',
    charterUrl: 'https://www.charter724.com/Ticket-Najaf-Mashhad.html',
    alibabaUrl: 'https://www.alibaba.ir/international/NJF-MHD',
    mrbilitUrl: 'https://mrbilit.com/flights/NJF-MHD',
    sepehrUrl: 'https://sepehr360.ir/fa/flight/NJF-MHD',
  },
];

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  // =========================================================================
  // API 0: Unified Multi-Reference Rates Endpoint (Schema v3)
  // =========================================================================
  app.get('/api/rates', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    const force = req.query.refresh === '1';
    const currentRecord = loadRatesRecord();
    const now = Date.now();
    let refreshed = false;
    let cooldownNoticeFa: string | undefined;

    if (force) {
      if (liveRatesMemory && now - liveRatesMemory.lastForceAt < 60_000) {
        cooldownNoticeFa = 'نرخ‌ها همین چند لحظه پیش استعلام شده‌اند؛ لطفاً یک دقیقه بعد دوباره تلاش کنید.';
      } else {
        const live = await fetchLiveMultiRefRates(currentRecord?.data ?? null);
        if (live) {
          liveRatesMemory = { data: live, lastForceAt: now };
          refreshed = true;
        }
      }
    }

    const active = loadRatesRecord();
    if (!active) {
      res.status(503).json({ ok: false, error: 'فایل نرخ‌ها در دسترس نیست.' });
      return;
    }
    const freshMeta = computeFreshnessMeta(active.data, active.isSeedFallback);
    const enrichedRates = {
      ...active.data,
      stale: freshMeta.stale,
      isSeedFallback: active.isSeedFallback,
      freshness: freshMeta.freshness,
      freshnessLabelFa: freshMeta.freshnessLabelFa,
      ageSeconds: freshMeta.ageSeconds,
      storedAtUtc: active.storedAt,
    };
    res.json({
      ok: true,
      ...enrichedRates,
      rates: enrichedRates,
      refreshed,
      cached: !refreshed,
      ...(cooldownNoticeFa ? { cooldownNoticeFa } : {}),
    });
  });

  // =========================================================================
  // API 1: Zero-AI Live Gold Lookup (Schema v3 + genuine ?refresh=1)
  // =========================================================================
  app.get('/api/gold-live', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    const force = req.query.refresh === '1';
    const now = Date.now();
    let refreshed = false;
    if (force && (!liveRatesMemory || now - liveRatesMemory.lastForceAt >= 60_000)) {
      const currentRecord = loadRatesRecord();
      const live = await fetchLiveMultiRefRates(currentRecord?.data ?? null);
      if (live) {
        liveRatesMemory = { data: live, lastForceAt: now };
        refreshed = true;
      }
    }

    const active = loadRatesRecord();
    if (active) {
      const payload = buildGoldPayload(active.data, active.isSeedFallback, active.storedAt, !refreshed);
      if (payload) {
        res.json(payload);
        return;
      }
    }
    res.status(503).json({
      ok: false,
      error: 'نرخ روز طلا در دسترس نیست؛ می‌توانید قیمت گرم ۱۸ عیار تهران را به‌صورت دستی وارد کنید.',
    });
  });

  // =========================================================================
  // API 2: Zero-AI Direct Flight Fare Lookup (Charter724 HTML + Route Fallback)
  // =========================================================================
  app.get('/api/flight-deals', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    const force = req.query.refresh === '1';
    const now = Date.now();

    if (flightCache && !force && now < flightCache.expiresAt) {
      res.json({ ...flightCache.data, cached: true, stale: false });
      return;
    }
    if (flightCache && force && now - flightCache.lastForceAt < 25_000) {
      res.json({
        ...flightCache.data,
        cached: true,
        stale: false,
        cooldownNoticeFa: 'تابلوی پروازها همین لحظه بررسی شده است؛ لطفاً چند ثانیه بعد دوباره بزنید.',
      });
      return;
    }

    const html = (await fetchTextWithTimeout('https://www.charter724.com/', 12_000)) ?? '';
    const fetchOk = html.length > 500;

    if (!fetchOk && flightCache) {
      res.json({
        ...flightCache.data,
        cached: true,
        stale: true,
        staleNoticeFa: 'اتصال لحظه‌ای به تابلوی پروازها برقرار نشد؛ آخرین نرخ‌های ذخیره‌شده نمایش داده می‌شود.',
      });
      return;
    }

    const prevBaselines = new Map<string, number>();
    if (flightCache) {
      for (const prev of flightCache.data.deals) {
        const ref = prev.normalDailyPriceToman ?? prev.foundPriceToman;
        if (ref && ref > 0) prevBaselines.set(prev.routeCode, ref);
      }
    }

    let foundCount = 0;
    const deals: FlightDealItem[] = [];
    for (const route of FLIGHT_ROUTES) {
      let foundPrice = fetchOk ? extractCharterRoutePrice(html, route.charterSlug) : null;
      if (foundPrice === null) {
        const routeHtml = await fetchTextWithTimeout(route.charterUrl, 7_000);
        if (routeHtml && routeHtml.length > 500) {
          foundPrice = extractCharterRoutePageMinPrice(routeHtml);
        }
      }
      if (foundPrice !== null) foundCount += 1;

      const prevRef = prevBaselines.get(route.code) ?? null;
      const normalPrice =
        foundPrice !== null && prevRef !== null
          ? Math.round(prevRef * 0.7 + foundPrice * 0.3)
          : null;

      const { discountPercent, tier } = classifyDealTier(foundPrice, normalPrice);

      deals.push({
        id: route.code,
        routeCode: route.code,
        routeTitleFa: route.routeTitleFa,
        originFa: route.originFa,
        destinationFa: route.destinationFa,
        foundPriceToman: foundPrice,
        normalDailyPriceToman: normalPrice,
        discountPercent,
        tier,
        airlineOrProvider: foundPrice !== null ? 'تابلوی لحظه‌ای چارتر۷۲۴' : 'جست‌وجوی مستقیم در سامانه‌های فروش',
        dateHint: foundPrice !== null ? 'کمترین نرخ ثبت‌شده روزهای نزدیک' : 'نیاز به بررسی تاریخ دلخواه',
        aiNoteFa:
          foundPrice !== null
            ? 'کف نرخ ثبت‌شده در تابلوی چارتر۷۲۴ است؛ پیش از خرید، ظرفیت لحظه‌ای و بار مجاز را بررسی کنید.'
            : 'قیمت لحظه‌ای این مسیر در تابلوی اصلی درج نشده است؛ از لینک‌های مستقیم زیر نرخ روز را بررسی کنید.',
        bookingUrl: route.charterUrl,
        alternativeLinks: [
          { label: 'چارتر۷۲۴', url: route.charterUrl },
          { label: 'سپهر۳۶۰', url: route.sepehrUrl },
          { label: 'علی‌بابا', url: route.alibabaUrl },
          { label: 'مستربلیط', url: route.mrbilitUrl },
        ],
      });
    }

    const tierWeight = { green: 0, yellow: 1, normal: 2 };
    deals.sort((a, b) => {
      const aHas = a.foundPriceToman !== null ? 0 : 1;
      const bHas = b.foundPriceToman !== null ? 0 : 1;
      if (aHas !== bHas) return aHas - bHas;
      if (tierWeight[a.tier] !== tierWeight[b.tier]) return tierWeight[a.tier] - tierWeight[b.tier];
      return b.discountPercent - a.discountPercent;
    });

    const payload: FlightDealsPayload = {
      ok: true,
      deals,
      summaryFa:
        foundCount > 0
          ? 'کمترین نرخ ثبت‌شده در تابلوی مستقیم چارتر برای مسیرهای فعال دریافت شد. برای مسیرهای برگشت یا تاریخ مشخص از پیوندهای جست‌وجوی مستقیم استفاده کنید.'
          : 'تابلوی لحظه‌ای در این لحظه قیمت عددی نمایش نداد؛ از پیوندهای مستقیم چارتر۷۲۴، سپهر۳۶۰، علی‌بابا و مستربلیط نرخ روز را بررسی کنید.',
      fetchedAt: new Date().toISOString(),
      sources: [
        { url: 'https://www.charter724.com/', title: 'چارتر۷۲۴ (تابلوی نرخ لحظه‌ای)' },
        { url: 'https://sepehr360.ir/', title: 'سپهر۳۶۰ (مقایسه پروازها)' },
        { url: 'https://www.alibaba.ir/', title: 'علی‌بابا (پروازهای خارجی)' },
        { url: 'https://mrbilit.com/', title: 'مستربلیط (پرواز نجف)' },
      ],
      confidence: foundCount > 0 ? 'direct_board_parsed' : 'direct_links_only',
      cached: false,
      stale: false,
    };

    if (foundCount > 0) {
      flightCache = {
        data: payload,
        expiresAt: now + 4 * 60 * 60 * 1000,
        lastForceAt: now,
      };
    }

    res.json(payload);
  });

  // =========================================================================
  // API 2.5: Zero-AI Live Weather & Dust AQI (Open-Meteo, 30-min cache)
  // =========================================================================
  const weatherCities: Record<string, { slug: string; lat: number; lon: number; label: string }> = {
    'نجف': { slug: 'najaf', lat: 32.0, lon: 44.336, label: 'نجف اشرف' },
    'کربلا': { slug: 'karbala', lat: 32.616, lon: 44.0249, label: 'کربلای معلی' },
    'بغداد': { slug: 'baghdad', lat: 33.3152, lon: 44.3661, label: 'بغداد' },
    'کاظمین': { slug: 'kazemain', lat: 33.379, lon: 44.337, label: 'کاظمین' },
    'سامرا': { slug: 'samarra', lat: 34.1983, lon: 43.8742, label: 'سامرا' },
  };
  const weatherCache = new Map<string, { data: Record<string, unknown>; expiresAt: number }>();

  app.get('/api/weather-aqi', async (req, res) => {
    const rawCity = typeof req.query.city === 'string' ? req.query.city.trim() : 'نجف';
    let selectedKey = weatherCities[rawCity] ? rawCity : 'نجف';
    for (const [k, meta] of Object.entries(weatherCities)) {
      if (rawCity.toLowerCase() === meta.slug) {
        selectedKey = k;
        break;
      }
    }
    const meta = weatherCities[selectedKey];
    const force = req.query.refresh === '1';
    const now = Date.now();
    const cached = weatherCache.get(meta.slug);
    if (cached && !force && now < cached.expiresAt) {
      res.json({ ...cached.data, cached: true, stale: false });
      return;
    }

    const fetchJson = async (url: string): Promise<Record<string, unknown> | null> => {
      try {
        const controller = new AbortController();
        const t = setTimeout(() => controller.abort(), 9000);
        const r = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
        clearTimeout(t);
        if (!r.ok) return null;
        return (await r.json()) as Record<string, unknown>;
      } catch {
        return null;
      }
    };

    const [weather, aqi] = await Promise.all([
      fetchJson(
        `https://api.open-meteo.com/v1/forecast?latitude=${meta.lat}&longitude=${meta.lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=Asia%2FBaghdad&forecast_days=3`
      ),
      fetchJson(
        `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${meta.lat}&longitude=${meta.lon}&current=pm10,pm2_5,dust,european_aqi&timezone=Asia%2FBaghdad`
      ),
    ]);

    if (!weather && !aqi) {
      if (cached) {
        res.json({
          ...cached.data,
          cached: true,
          stale: true,
          staleNoticeFa: 'اتصال لحظه‌ای به سرویس هواشناسی برقرار نشد؛ آخرین داده ذخیره‌شده نمایش داده می‌شود.',
        });
        return;
      }
      res.status(503).json({ ok: false, error: 'دریافت زنده وضعیت هوا و گردوغبار در این لحظه ممکن نیست.' });
      return;
    }

    const cw = (weather?.current ?? {}) as Record<string, unknown>;
    const ca = (aqi?.current ?? {}) as Record<string, unknown>;
    const daily = (weather?.daily ?? {}) as Record<string, unknown[]>;
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 10) / 10 : null);

    const tempC = num(cw.temperature_2m);
    const feelsC = num(cw.apparent_temperature);
    const humidity = typeof cw.relative_humidity_2m === 'number' ? Math.round(cw.relative_humidity_2m) : null;
    const windKmh = num(cw.wind_speed_10m);
    const pm10 = num(ca.pm10);
    const pm25 = num(ca.pm2_5);
    const dust = num(ca.dust);
    const eaqi = typeof ca.european_aqi === 'number' ? Math.round(ca.european_aqi) : null;

    let dustLevel: 'normal' | 'moderate' | 'severe' | 'heat' = 'normal';
    let advisoryFa = 'شرایط هوا برای تردد روزمره و سفر بین‌شهری مناسب است.';
    if ((dust !== null && dust >= 250) || (pm10 !== null && pm10 >= 150) || (eaqi !== null && eaqi >= 100)) {
      dustLevel = 'severe';
      advisoryFa = 'هشدار گردوغبار شدید: ماسک فیلتردار بزنید، از تردد غیرضروری جاده‌ای و حضور بیماران تنفسی در فضای باز خودداری کنید.';
    } else if ((dust !== null && dust >= 90) || (pm10 !== null && pm10 >= 75) || (eaqi !== null && eaqi >= 60)) {
      dustLevel = 'moderate';
      advisoryFa = 'هوای غبارآلود و ناسالم برای گروه‌های حساس: در ترددهای بیرونی و مسیر نجف–کربلا احتیاط کنید و آب کافی بنوشید.';
    } else if (tempC !== null && tempC >= 43) {
      dustLevel = 'heat';
      advisoryFa = 'گرمای شدید هوا: از تردد پیاده بین ساعات ۱۱ تا ۱۶ پرهیز کنید و نوشیدن آب و الکترولیت را جدی بگیرید.';
    }

    const dates = Array.isArray(daily.time) ? daily.time : [];
    const maxs = Array.isArray(daily.temperature_2m_max) ? daily.temperature_2m_max : [];
    const mins = Array.isArray(daily.temperature_2m_min) ? daily.temperature_2m_min : [];
    const forecast = dates.slice(0, 3).map((d, i) => ({
      date: String(d),
      maxC: num(maxs[i]),
      minC: num(mins[i]),
    }));

    const payload = {
      ok: true,
      city: selectedKey,
      cityLabel: meta.label,
      temperatureC: tempC,
      apparentTempC: feelsC,
      humidityPct: humidity,
      windKmh,
      pm10,
      pm25,
      dustUgM3: dust,
      aqi: eaqi,
      dustLevel,
      advisoryFa,
      forecast,
      source: 'Open-Meteo (Weather & Air Quality)',
      fetchedAt: new Date().toISOString(),
      cached: false,
      stale: false,
    };
    weatherCache.set(meta.slug, { data: payload, expiresAt: now + 30 * 60 * 1000 });
    res.json(payload);
  });

  // =========================================================================
  // API 3 & 4: Tool Click Analytics & Most Requested Leaderboard
  // =========================================================================
  app.post('/api/stats/click', (req, res) => {
    const rawId = typeof req.body?.toolId === 'string' ? req.body.toolId.trim() : '';
    if (!/^[a-zA-Z0-9_-]{1,40}$/.test(rawId)) {
      res.status(400).json({ ok: false, error: 'invalid_tool_id' });
      return;
    }

    const clientIp = req.ip || 'unknown';
    const cooldownKey = `${clientIp}:${rawId}`;
    const now = Date.now();
    const lastHit = clickCooldowns.get(cooldownKey) ?? 0;

    if (now - lastHit < 10_000) {
      res.json({ ok: true, toolId: rawId, clicks: toolStatsCache[rawId]?.clicks ?? 0, throttled: true });
      return;
    }
    clickCooldowns.set(cooldownKey, now);
    if (clickCooldowns.size > 5000) {
      clickCooldowns.clear();
    }

    const prev = toolStatsCache[rawId]?.clicks ?? 0;
    const nextClicks = prev + 1;
    toolStatsCache[rawId] = {
      clicks: nextClicks,
      lastClickedAt: new Date().toISOString(),
    };
    saveStatsToDisk(toolStatsCache);

    res.json({ ok: true, toolId: rawId, clicks: nextClicks });
  });

  app.get('/api/stats/popular', (_req, res) => {
    const items = Object.entries(toolStatsCache)
      .map(([toolId, entry]) => ({
        toolId,
        clicks: entry.clicks,
        lastClickedAt: entry.lastClickedAt,
      }))
      .sort((a, b) => b.clicks - a.clicks)
      .slice(0, 100);
    res.json({ ok: true, items });
  });

  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    const active = loadRatesRecord();
    const freshMeta = active
      ? computeFreshnessMeta(active.data, active.isSeedFallback)
      : { freshness: 'seed' as const, stale: true, freshnessLabelFa: 'ناموجود', ageSeconds: null };
    const pairs = (active?.data.pairs ?? {}) as Record<string, Record<string, unknown>>;
    res.json({
      ok: true,
      version: '5.0.1',
      runtime: 'node-dev',
      rates: {
        schemaVersion: active?.data.schemaVersion ?? null,
        freshness: freshMeta.freshness,
        stale: freshMeta.stale,
        isSeedFallback: active?.isSeedFallback ?? true,
        updatedAt: active?.data.updatedAt ?? null,
        updatedAtTime: active?.data.updatedAtTime ?? null,
        iraqParallel: pairs.usd_iqd_parallel
          ? {
              per100Usd: pairs.usd_iqd_parallel.per100 ?? null,
              source: pairs.usd_iqd_parallel.source ?? null,
              status: pairs.usd_iqd_parallel.status ?? null,
            }
          : null,
        cbiOfficial: pairs.usd_iqd_official
          ? {
              perUsd: pairs.usd_iqd_official.rate ?? null,
              source: pairs.usd_iqd_official.source ?? null,
            }
          : null,
      },
      flights: {
        cacheKey: 'flight_deals_direct',
        status: flightCache ? (Date.now() < flightCache.expiresAt ? 'fresh' : 'stale_available') : 'empty',
        fetchedAt: flightCache?.data.fetchedAt ?? null,
      },
      serverTimeUtc: new Date().toISOString(),
    });
  });

  // =========================================================================
  // Vite Middleware (dev) or Static Dist (prod)
  // =========================================================================
  if (!IS_PROD) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[IraqYar server] running on http://0.0.0.0:${PORT} (${IS_PROD ? 'prod' : 'dev'})`);
  });
}

void createApp();
