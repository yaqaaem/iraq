import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import {
  parseCharterBoardPrice,
  parseMrBilitApiPrice,
  parsePatehApiPrice,
  parsePatehSsrPrice,
  parseRespinaSsrPrice,
  parseSafarmarketApiPrice,
  selectBestFlightQuote,
  type FlightProviderQuote,
} from './src/lib/flightParsers';
import { isValidDossierId } from './src/data/validDossiers';
import { findSeoEntryByCleanPath, STATIC_SEO_REGISTRY } from './src/lib/seoRegistry';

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
  priceType?: string;
  bookingUrl?: string;
  quotedProvidersFa?: string[];
  providerQuotes?: Array<{ provider: string; priceToman: number; url: string }>;
  alternativeLinks?: Array<{ label: string; url: string }>;
}

interface FlightDealsPayload {
  ok: true;
  deals: FlightDealItem[];
  pricedRoutesCount?: number;
  liveRoutesCount?: number;
  totalRoutesCount?: number;
  activeProviders?: string[];
  checkedProvidersCount?: number;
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
  originIata: string;
  destIata: string;
  patehOrigin: string;
  patehDest: string;
  patehUrl: string;
  respinaUrl: string;
  charterSlug: string;
  charterUrl: string;
  kishzoomUrl: string;
  alibabaUrl: string;
  mrbilitUrl: string;
  sepehrUrl: string;
  safarmarketUrl: string;
}> = [
  {
    code: 'THR-NJF',
    routeTitleFa: 'تهران ← نجف',
    originFa: 'تهران',
    destinationFa: 'نجف',
    originIata: 'THR',
    destIata: 'NJF',
    patehOrigin: 'IKA',
    patehDest: 'NJF',
    patehUrl: 'https://www.pateh.com/flight/int-ika-njf/',
    respinaUrl: 'https://respina24.ir/flight/IKA-NJF',
    charterSlug: 'Ticket-Tehran-Najaf.html',
    charterUrl: 'https://kish4.ir/Ticket-Tehran-Najaf.html',
    kishzoomUrl: 'https://kishzoom.com/Ticket-Tehran-Najaf.html',
    alibabaUrl: 'https://www.alibaba.ir/international/THR-NJF',
    mrbilitUrl: 'https://mrbilit.com/flights/THR-NJF',
    sepehrUrl: 'https://sepehr360.ir/fa/flight/THR-NJF',
    safarmarketUrl: 'https://safarmarket.com/flights/thr-njf',
  },
  {
    code: 'NJF-THR',
    routeTitleFa: 'نجف ← تهران',
    originFa: 'نجف',
    destinationFa: 'تهران',
    originIata: 'NJF',
    destIata: 'THR',
    patehOrigin: 'NJF',
    patehDest: 'IKA',
    patehUrl: 'https://www.pateh.com/flight/int-njf-ika/',
    respinaUrl: 'https://respina24.ir/flight/NJF-IKA',
    charterSlug: 'Ticket-Najaf-Tehran.html',
    charterUrl: 'https://kish4.ir/Ticket-Najaf-Tehran.html',
    kishzoomUrl: 'https://kishzoom.com/Ticket-Najaf-Tehran.html',
    alibabaUrl: 'https://www.alibaba.ir/international/NJF-THR',
    mrbilitUrl: 'https://mrbilit.com/flights/NJF-THR',
    sepehrUrl: 'https://sepehr360.ir/fa/flight/NJF-THR',
    safarmarketUrl: 'https://safarmarket.com/flights/njf-thr',
  },
  {
    code: 'MHD-NJF',
    routeTitleFa: 'مشهد ← نجف',
    originFa: 'مشهد',
    destinationFa: 'نجف',
    originIata: 'MHD',
    destIata: 'NJF',
    patehOrigin: 'MHD',
    patehDest: 'NJF',
    patehUrl: 'https://www.pateh.com/flight/int-mhd-njf/',
    respinaUrl: 'https://respina24.ir/flight/MHD-NJF',
    charterSlug: 'Ticket-Mashhad-Najaf.html',
    charterUrl: 'https://kish4.ir/Ticket-Mashhad-Najaf.html',
    kishzoomUrl: 'https://kishzoom.com/Ticket-Mashhad-Najaf.html',
    alibabaUrl: 'https://www.alibaba.ir/international/MHD-NJF',
    mrbilitUrl: 'https://mrbilit.com/flights/MHD-NJF',
    sepehrUrl: 'https://sepehr360.ir/fa/flight/MHD-NJF',
    safarmarketUrl: 'https://safarmarket.com/flights/mhd-njf',
  },
  {
    code: 'NJF-MHD',
    routeTitleFa: 'نجف ← مشهد',
    originFa: 'نجف',
    destinationFa: 'مشهد',
    originIata: 'NJF',
    destIata: 'MHD',
    patehOrigin: 'NJF',
    patehDest: 'MHD',
    patehUrl: 'https://www.pateh.com/flight/int-njf-mhd/',
    respinaUrl: 'https://respina24.ir/flight/NJF-MHD',
    charterSlug: 'Ticket-Najaf-Mashhad.html',
    charterUrl: 'https://kish4.ir/Ticket-Najaf-Mashhad.html',
    kishzoomUrl: 'https://kishzoom.com/Ticket-Najaf-Mashhad.html',
    alibabaUrl: 'https://www.alibaba.ir/international/NJF-MHD',
    mrbilitUrl: 'https://mrbilit.com/flights/NJF-MHD',
    sepehrUrl: 'https://sepehr360.ir/fa/flight/NJF-MHD',
    safarmarketUrl: 'https://safarmarket.com/flights/njf-mhd',
  },
];

const FLIGHT_BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
  'Accept-Language': 'fa-IR,fa;q=0.9,en;q=0.8',
};

async function fetchFlightText(url: string, timeoutMs = 8_500): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: FLIGHT_BROWSER_HEADERS,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

async function fetchFlightJson(
  url: string,
  options: { method?: 'GET' | 'POST'; body?: unknown; extraHeaders?: Record<string, string>; timeoutMs?: number } = {},
): Promise<unknown | null> {
  try {
    const res = await fetch(url, {
      method: options.method ?? 'GET',
      headers: {
        ...FLIGHT_BROWSER_HEADERS,
        Accept: 'application/json, text/plain, */*',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.extraHeaders ?? {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: AbortSignal.timeout(options.timeoutMs ?? 9_000),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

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
  // API 0.5: 30-Day Rate History (v7.0.0)
  // =========================================================================
  app.get('/api/rates-history', (req, res) => {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    const rawDays = Number(req.query.days ?? 30);
    const days = Number.isFinite(rawDays) ? Math.max(1, Math.min(180, Math.round(rawDays))) : 30;
    const historyFile = path.join(STATS_DIR, 'rates-history.json');
    let points: Array<Record<string, unknown>> = [];
    try {
      if (fs.existsSync(historyFile)) {
        const parsed = JSON.parse(fs.readFileSync(historyFile, 'utf-8'));
        if (Array.isArray(parsed)) points = parsed;
      }
    } catch {
      points = [];
    }

    const active = loadRatesRecord();
    if (active) {
      const d = active.data;
      const iqd = toPositiveNumber(d.tomanPerDinar);
      const usd = toPositiveNumber(d.tomanPerDollar);
      if (iqd && usd) {
        const pairs = (d.pairs && typeof d.pairs === 'object' ? d.pairs : {}) as Record<string, Record<string, unknown>>;
        const div = (d.divergence && typeof d.divergence === 'object' ? d.divergence : null) as Record<string, unknown> | null;
        const today = new Date().toISOString().slice(0, 10);
        const todayPoint = {
          date: today,
          jalaliDate: typeof d.updatedAt === 'string' ? d.updatedAt : '',
          iqd1000Toman: Math.round(iqd * 1000),
          usdToman: Math.round(usd),
          iraqParallelPer100Usd: toPositiveNumber(pairs.usd_iqd_parallel?.per100),
          cbiOfficialPerUsd: toPositiveNumber(pairs.usd_iqd_official?.rate),
          divergencePct: typeof div?.deltaPct === 'number' ? div.deltaPct : null,
          gold18kToman: toPositiveNumber(d.tehranGold18kToman),
        };
        const existingIdx = points.findIndex((p) => p.date === today);
        if (existingIdx >= 0) points[existingIdx] = todayPoint;
        else points.push(todayPoint);
        points = points.slice(-180);
        try {
          if (!fs.existsSync(STATS_DIR)) fs.mkdirSync(STATS_DIR, { recursive: true });
          fs.writeFileSync(historyFile, JSON.stringify(points, null, 2), 'utf-8');
        } catch {
          // non-fatal
        }
      }
    }

    const sliced = points.slice(-days);
    res.json({
      ok: true,
      days,
      count: sliced.length,
      points: sliced,
      serverTimeUtc: new Date().toISOString(),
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
  // API 2: Resilient 6-Source Concurrent Flight Fare Lookup (v7.1.0)
  // =========================================================================
  app.get('/api/flight-deals', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    const force = req.query.refresh === '1';
    const now = Date.now();

    if (flightCache && !force && now < flightCache.expiresAt && (flightCache.data.pricedRoutesCount ?? 0) > 0) {
      res.json({ ...flightCache.data, cached: true, stale: false });
      return;
    }
    if (flightCache && force && (flightCache.data.pricedRoutesCount ?? 0) > 0 && now - flightCache.lastForceAt < 25_000) {
      res.json({
        ...flightCache.data,
        cached: true,
        stale: false,
        cooldownNoticeFa: 'تابلوی پروازها همین لحظه بررسی شده است؛ لطفاً چند ثانیه بعد دوباره بزنید.',
      });
      return;
    }

    const depDate = new Date(now + 2 * 86_400_000).toISOString().slice(0, 10);
    const quotesByRoute = new Map<FlightDealItem['routeCode'], FlightProviderQuote[]>();
    for (const r of FLIGHT_ROUTES) quotesByRoute.set(r.code, []);
    const activeProviders = new Set<string>();

    // Phase 1: Concurrent multi-provider fetch across 5 independent sources (direct 200 canonical URLs)
    const [c724Html, kzHtml, ...routeResults] = await Promise.all([
      fetchFlightText('https://kish4.ir/', 8_000).then((html) => html ?? fetchFlightText('https://www.charter724.com/', 6_000)),
      fetchFlightText('https://kishzoom.com/', 8_000),
      ...FLIGHT_ROUTES.map(async (route) => {
        const [patehHtml, respinaHtml, mrbilitJson] = await Promise.all([
          fetchFlightText(route.patehUrl, 8_000),
          fetchFlightText(route.respinaUrl, 8_000),
          fetchFlightJson('https://flight.atighgasht.com/api/Flights', {
            method: 'POST',
            timeoutMs: 9_000,
            body: {
              AdultCount: 1,
              ChildCount: 0,
              InfantCount: 0,
              CabinClass: 'All',
              Routes: [{ OriginCode: route.originIata, DestinationCode: route.destIata, DepartureDate: depDate }],
              BilitType: 'All',
              IncludeClosed: false,
            },
          }),
        ]);
        return { route, patehHtml, respinaHtml, mrbilitJson };
      }),
    ]);

    for (const { route, patehHtml, respinaHtml, mrbilitJson } of routeResults) {
      const bucket = quotesByRoute.get(route.code)!;
      if (c724Html) {
        const p = parseCharterBoardPrice(c724Html, route.charterSlug);
        if (p !== null) {
          bucket.push({
            providerId: 'charter724',
            providerLabelFa: 'چارتر۷۲۴',
            priceToman: p,
            dateHintFa: 'کف نرخ تابلوی چارتر روزهای نزدیک',
            bookingUrl: route.charterUrl,
            kind: 'calendar_floor',
          });
          activeProviders.add('چارتر۷۲۴');
        }
      }
      if (kzHtml) {
        const p = parseCharterBoardPrice(kzHtml, route.charterSlug);
        if (p !== null) {
          bucket.push({
            providerId: 'kishzoom',
            providerLabelFa: 'کیش‌زوم',
            priceToman: p,
            dateHintFa: 'کف نرخ تابلوی چارتر روزهای نزدیک',
            bookingUrl: route.kishzoomUrl,
            kind: 'calendar_floor',
          });
          activeProviders.add('کیش‌زوم');
        }
      }
      if (patehHtml) {
        const p = parsePatehSsrPrice(patehHtml);
        if (p !== null) {
          bucket.push({
            providerId: 'pateh',
            providerLabelFa: 'پته',
            priceToman: p,
            dateHintFa: 'کمترین نرخ تقویم پروازهای نزدیک',
            bookingUrl: route.patehUrl,
            kind: 'calendar_floor',
          });
          activeProviders.add('پته');
        }
      }
      if (respinaHtml) {
        const p = parseRespinaSsrPrice(respinaHtml);
        if (p !== null) {
          bucket.push({
            providerId: 'respina24',
            providerLabelFa: 'رسپینا۲۴',
            priceToman: p,
            dateHintFa: 'کمترین نرخ تقویم روزهای نزدیک',
            bookingUrl: route.respinaUrl,
            kind: 'calendar_floor',
          });
          activeProviders.add('رسپینا۲۴');
        }
      }
      if (mrbilitJson) {
        const parsed = parseMrBilitApiPrice(mrbilitJson);
        if (parsed !== null) {
          bucket.push({
            providerId: 'mrbilit',
            providerLabelFa: 'مستربلیط',
            priceToman: parsed.priceToman,
            airlineFa: parsed.airlineFa,
            dateHintFa: `نرخ زنده پرواز نزدیک (${depDate})`,
            bookingUrl: route.mrbilitUrl,
            kind: 'live_search',
          });
          activeProviders.add('مستربلیط');
        }
      }
    }

    // Phase 2: Safarmarket Meta-Search API + Pateh Live Bridge API for any route with < 2 quotes
    const routesNeedingBackup = FLIGHT_ROUTES.filter((r) => (quotesByRoute.get(r.code)?.length ?? 0) < 2);
    if (routesNeedingBackup.length > 0) {
      await Promise.all(
        routesNeedingBackup.map(async (route) => {
          const bucket = quotesByRoute.get(route.code)!;
          const [smJson, patehApiJson] = await Promise.all([
            fetchFlightJson('https://safarmarket.com/api/flight/v3/search', {
              method: 'POST',
              timeoutMs: 9_000,
              extraHeaders: { Origin: 'https://safarmarket.com', Referer: 'https://safarmarket.com/' },
              body: {
                platform: 'WEB_DESKTOP',
                productType: 'IFLI',
                searchFilter: {
                  sourceAirportCode: route.originIata,
                  targetAirportCode: route.destIata,
                  leaveDate: depDate,
                  adultCount: 1,
                  childCount: 0,
                  infantCount: 0,
                  economy: true,
                  business: false,
                },
              },
            }),
            bucket.length === 0
              ? fetchFlightJson(
                  `https://api.pateh.com/gateway/api/v2/bridge/flight/search?origin=${route.patehOrigin}&destination=${route.patehDest}&departure_date=${depDate}&adult_count=1&child_count=0&infant_count=0&group_offers=true`,
                  {
                    timeoutMs: 9_000,
                    extraHeaders: { Origin: 'https://www.pateh.com', Referer: 'https://www.pateh.com/' },
                  },
                )
              : Promise.resolve(null),
          ]);

          if (smJson) {
            const parsed = parseSafarmarketApiPrice(smJson);
            if (parsed) {
              bucket.push({
                providerId: 'safarmarket',
                providerLabelFa: 'سفرمارکت',
                priceToman: parsed.priceToman,
                dateHintFa: `نرخ زنده متاسرچ (${depDate})`,
                bookingUrl: route.safarmarketUrl,
                kind: 'live_search',
              });
              activeProviders.add('سفرمارکت');
            }
          }
          if (patehApiJson) {
            const parsed = parsePatehApiPrice(patehApiJson);
            if (parsed) {
              bucket.push({
                providerId: 'pateh_api',
                providerLabelFa: 'پته (API زنده)',
                priceToman: parsed.priceToman,
                airlineFa: parsed.airlineFa,
                dateHintFa: `نرخ زنده پرواز نزدیک (${depDate})`,
                bookingUrl: route.patehUrl,
                kind: 'live_search',
              });
              activeProviders.add('پته');
            }
          }
        }),
      );
    }

    const prevBaselines = new Map<string, number>();
    const prevDealsByCode = new Map<string, FlightDealItem>();
    if (flightCache) {
      for (const prev of flightCache.data.deals) {
        const ref = prev.normalDailyPriceToman ?? prev.foundPriceToman;
        if (ref && ref > 0) prevBaselines.set(prev.routeCode, ref);
        if (prev.foundPriceToman && prev.foundPriceToman > 0) {
          prevDealsByCode.set(prev.routeCode, prev);
        }
      }
    }

    let liveFoundCount = 0;
    let totalPricedCount = 0;
    const deals: FlightDealItem[] = [];

    for (const route of FLIGHT_ROUTES) {
      const { best, validQuotes } = selectBestFlightQuote(quotesByRoute.get(route.code) ?? []);
      let foundPrice: number | null = null;
      let priceType = 'unavailable';
      let airlineOrProvider = 'جست‌وجوی مستقیم در سامانه‌های فروش';
      let dateHint = 'درج‌نشده در تابلو — بررسی تاریخ دلخواه';
      let aiNoteFa = 'قیمت عددی این مسیر در این نوبت از منابع فعال دریافت نشد؛ از پیوندهای مستقیم زیر نرخ روز را بررسی کنید.';
      let bookingUrl = route.patehUrl;
      const quotedProvidersFa: string[] = [];
      const providerQuotes: Array<{ provider: string; priceToman: number; url: string }> = [];

      if (best) {
        foundPrice = best.priceToman;
        liveFoundCount += 1;
        totalPricedCount += 1;
        priceType = validQuotes.length >= 2 ? 'multisource_verified' : 'observed_board';
        bookingUrl = best.bookingUrl;

        const seen = new Set<string>();
        for (const q of validQuotes) {
          if (!seen.has(q.providerLabelFa)) {
            seen.add(q.providerLabelFa);
            quotedProvidersFa.push(q.providerLabelFa);
            providerQuotes.push({
              provider: q.providerLabelFa,
              priceToman: q.priceToman,
              url: q.bookingUrl,
            });
          }
        }

        const toFa = (n: number) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
        const baseLabel = best.airlineFa ? `${best.providerLabelFa} (${best.airlineFa})` : best.providerLabelFa;
        airlineOrProvider =
          quotedProvidersFa.length > 1 ? `${baseLabel} · کفِ ${toFa(quotedProvidersFa.length)} منبع` : baseLabel;
        dateHint = best.dateHintFa;
        aiNoteFa =
          quotedProvidersFa.length > 1
            ? `کمترین نرخ مقایسه‌شده میان ${quotedProvidersFa.join('، ')} است؛ پیش از خرید، ظرفیت لحظه‌ای و بار مجاز را بررسی کنید.`
            : `کف نرخ دریافت‌شده از ${best.providerLabelFa} است؛ پیش از خرید، ظرفیت لحظه‌ای و بار مجاز را در صفحه فروشنده بررسی کنید.`;
      } else {
        const prev = prevDealsByCode.get(route.code);
        if (prev && prev.foundPriceToman) {
          foundPrice = prev.foundPriceToman;
          totalPricedCount += 1;
          priceType = 'cached_fallback';
          airlineOrProvider = prev.airlineOrProvider;
          dateHint = 'آخرین نرخ معتبر ذخیره‌شده (در انتظار پاسخ تازه)';
          aiNoteFa = 'در این نوبت نرخ تازه برای این مسیر دریافت نشد؛ آخرین نرخ معتبر ذخیره‌شده نمایش داده شده است.';
          bookingUrl = prev.bookingUrl ?? route.patehUrl;
        }
      }

      const prevRef = prevBaselines.get(route.code) ?? null;
      const normalPrice =
        foundPrice !== null && prevRef !== null && priceType !== 'cached_fallback'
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
        priceType,
        airlineOrProvider,
        dateHint,
        aiNoteFa,
        bookingUrl,
        quotedProvidersFa,
        providerQuotes,
        alternativeLinks: [
          { label: 'پته', url: route.patehUrl },
          { label: 'مستربلیط', url: route.mrbilitUrl },
          { label: 'چارتر۷۲۴', url: route.charterUrl },
          { label: 'رسپینا۲۴', url: route.respinaUrl },
          { label: 'علی‌بابا', url: route.alibabaUrl },
          { label: 'سپهر۳۶۰', url: route.sepehrUrl },
        ],
      });
    }

    if (liveFoundCount === 0 && flightCache && (flightCache.data.pricedRoutesCount ?? 0) > 0) {
      res.json({
        ...flightCache.data,
        cached: true,
        stale: true,
        staleNoticeFa: 'اتصال لحظه‌ای به سامانه‌های پرواز در این نوبت کامل نشد؛ آخرین نرخ‌های معتبر ذخیره‌شده نمایش داده می‌شود.',
      });
      return;
    }

    const tierWeight = { green: 0, yellow: 1, normal: 2 };
    deals.sort((a, b) => {
      const aHas = a.foundPriceToman !== null ? 0 : 1;
      const bHas = b.foundPriceToman !== null ? 0 : 1;
      if (aHas !== bHas) return aHas - bHas;
      if (tierWeight[a.tier] !== tierWeight[b.tier]) return tierWeight[a.tier] - tierWeight[b.tier];
      return b.discountPercent - a.discountPercent;
    });

    const toFaNum = (n: number) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
    const activeList = Array.from(activeProviders);
    const payload: FlightDealsPayload = {
      ok: true,
      deals,
      pricedRoutesCount: totalPricedCount,
      liveRoutesCount: liveFoundCount,
      totalRoutesCount: FLIGHT_ROUTES.length,
      activeProviders: activeList,
      checkedProvidersCount: routesNeedingBackup.length > 0 ? 6 : 5,
      summaryFa:
        liveFoundCount > 0
          ? `کمترین نرخ معتبر برای ${toFaNum(totalPricedCount)} از ${toFaNum(FLIGHT_ROUTES.length)} مسیر از پایش هم‌زمان ${toFaNum(activeList.length)} منبع فعال (${activeList.join('، ')}) دریافت شد.`
          : 'در این لحظه نرخ عددی از منابع برخط دریافت نشد؛ از پیوندهای مستقیم پته، مستربلیط، چارتر۷۲۴، رسپینا۲۴، علی‌بابا و سپهر۳۶۰ نرخ روز را بررسی کنید.',
      fetchedAt: new Date().toISOString(),
      sources: [
        { url: 'https://www.pateh.com/', title: 'پته (تقویم و نرخ لحظه‌ای)' },
        { url: 'https://mrbilit.com/', title: 'مستربلیط (پرواز نجف)' },
        { url: 'https://www.charter724.com/', title: 'چارتر۷۲۴ (تابلوی چارتر)' },
        { url: 'https://respina24.ir/', title: 'رسپینا۲۴ (تقویم پروازی)' },
        { url: 'https://safarmarket.com/', title: 'سفرمارکت (مقایسه آژانس‌ها)' },
        { url: 'https://www.alibaba.ir/', title: 'علی‌بابا (پروازهای خارجی)' },
        { url: 'https://sepehr360.ir/', title: 'سپهر۳۶۰ (مقایسه پروازها)' },
      ],
      confidence: liveFoundCount > 0 ? 'multisource_live_parsed' : 'direct_links_only',
      cached: false,
      stale: false,
    };

    if (liveFoundCount > 0) {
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

  const readCurrentBuildMeta = (): { version: string; buildNumber: number; builtAtFa: string } => {
    try {
      const metaRaw = fs.readFileSync(path.resolve(process.cwd(), 'src/build-meta.json'), 'utf-8');
      const parsed = JSON.parse(metaRaw) as { version?: string; buildNumber?: number; builtAtFa?: string };
      return {
        version: typeof parsed.version === 'string' && parsed.version.trim() ? parsed.version.trim() : '1.0.2',
        buildNumber: typeof parsed.buildNumber === 'number' ? parsed.buildNumber : 0,
        builtAtFa: typeof parsed.builtAtFa === 'string' ? parsed.builtAtFa : '',
      };
    } catch {
      return { version: '1.0.2', buildNumber: 0, builtAtFa: '' };
    }
  };

  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    const meta = readCurrentBuildMeta();
    const active = loadRatesRecord();
    const freshMeta = active
      ? computeFreshnessMeta(active.data, active.isSeedFallback)
      : { freshness: 'seed' as const, stale: true, freshnessLabelFa: 'ناموجود', ageSeconds: null };
    const pairs = (active?.data.pairs ?? {}) as Record<string, Record<string, unknown>>;
    res.json({
      ok: true,
      version: meta.version,
      buildNumber: meta.buildNumber,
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
  // Preview-Only Build Archive Download Endpoints (never deployed to PHP prod)
  // =========================================================================
  const ALLOWED_DEV_BUNDLES: Record<
    string,
    {
      file: string;
      labelFa: string;
      targetPathFa: string;
      downloadPrefix: string;
      ext: string;
      contentType: string;
      fixedFilename?: string;
    }
  > = {
    'public_html.zip': {
      file: 'public_html.zip',
      labelFa: 'بسته اصلی سایت (public_html)',
      targetPathFa: 'استخراج توسط اسکریپت انتشار خارج از public_html',
      downloadPrefix: 'public_html',
      ext: '.zip',
      contentType: 'application/zip',
    },
    'public_html.zip.sha256': {
      file: 'public_html.zip.sha256',
      labelFa: 'امضای SHA-256 بسته اصلی',
      targetPathFa: 'در کنار public_html.zip (خارج از public_html)',
      downloadPrefix: 'public_html',
      ext: '.zip.sha256',
      contentType: 'text/plain; charset=utf-8',
      fixedFilename: 'public_html.zip.sha256',
    },
    'deployment-manifest.json': {
      file: 'deployment-manifest.json',
      labelFa: 'مانیفست نسخه‌دار انتشار (SHA-256 فایل‌ها)',
      targetPathFa: 'در کنار public_html.zip (خارج از public_html)',
      downloadPrefix: 'deployment-manifest',
      ext: '.json',
      contentType: 'application/json; charset=utf-8',
      fixedFilename: 'deployment-manifest.json',
    },
    'directadmin-deployment-tools.zip': {
      file: 'directadmin-deployment-tools.zip',
      labelFa: 'بسته ابزار انتشار ایمن PHP CLI (دایرکت‌ادمین)',
      targetPathFa: 'خارج از public_html (مثلاً ~/iraqyar-deploy/)',
      downloadPrefix: 'directadmin-deployment-tools',
      ext: '.zip',
      contentType: 'application/zip',
    },
    'cron-jobs-emam-my.zip': {
      file: 'cron-jobs-emam-my.zip',
      labelFa: 'فایل‌های کرون‌جاب سرور (ارز و پرواز)',
      targetPathFa: 'استخراج در پوشه cron خارج از public_html',
      downloadPrefix: 'cron-jobs-emam-my',
      ext: '.zip',
      contentType: 'application/zip',
    },
    'directadmin-private-setup.zip': {
      file: 'directadmin-private-setup.zip',
      labelFa: 'راهنما و اسکریپت بررسی سلامت (اختیاری)',
      targetPathFa: 'خارج از public_html (بدون بازنویسی config.php)',
      downloadPrefix: 'directadmin-private-setup',
      ext: '.zip',
      contentType: 'application/zip',
    },
  };

  app.get('/api/dev-export/status', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    const meta = readCurrentBuildMeta();
    const bundles = Object.entries(ALLOWED_DEV_BUNDLES).map(([key, info]) => {
      const fullPath = path.resolve(process.cwd(), info.file);
      let exists = false;
      let sizeBytes = 0;
      let mtimeIso = '';
      try {
        const st = fs.statSync(fullPath);
        if (st.isFile()) {
          exists = true;
          sizeBytes = st.size;
          mtimeIso = st.mtime.toISOString();
        }
      } catch {
        exists = false;
      }
      return {
        key,
        labelFa: info.labelFa,
        targetPathFa: info.targetPathFa,
        downloadName: info.fixedFilename ?? `${info.downloadPrefix}-v${meta.version}${info.ext}`,
        url: `/api/dev-export/${encodeURIComponent(key)}?v=${encodeURIComponent(meta.version)}&b=${meta.buildNumber}`,
        exists,
        sizeBytes,
        mtimeIso,
      };
    });
    res.json({
      ok: true,
      version: meta.version,
      buildNumber: meta.buildNumber,
      builtAtFa: meta.builtAtFa,
      bundles,
    });
  });

  app.get('/api/dev-export/:bundle', (req, res) => {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    const key = String(req.params.bundle || '');
    const info = ALLOWED_DEV_BUNDLES[key];
    if (!info) {
      res.status(404).json({ ok: false, error: 'Bundle not found' });
      return;
    }
    const fullPath = path.resolve(process.cwd(), info.file);
    if (!fs.existsSync(fullPath)) {
      res.status(404).json({ ok: false, error: 'Archive not built yet' });
      return;
    }
    const meta = readCurrentBuildMeta();
    const downloadName = info.fixedFilename ?? `${info.downloadPrefix}-v${meta.version}${info.ext}`;
    res.setHeader('Content-Type', info.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${downloadName}"`);
    res.sendFile(fullPath);
  });

  // =========================================================================
  // Legacy /p/* 301 Permanent Redirects (mirrors DirectAdmin .htaccess rules)
  // =========================================================================
  app.get('/p/dossiers', (_req, res) => {
    res.redirect(301, '/dossiers/');
  });
  app.get('/p/dossiers/', (_req, res) => {
    res.redirect(301, '/dossiers/');
  });
  app.get('/p/dossiers/:id.html', (req, res) => {
    const safeId = String(req.params.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (!safeId) {
      res.status(404).send('Not Found');
      return;
    }
    const qs = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
    if (!isValidDossierId(safeId)) {
      const notFoundHtml = path.resolve(process.cwd(), 'dist/404.html');
      res.status(404);
      if (IS_PROD && fs.existsSync(notFoundHtml)) {
        res.sendFile(notFoundHtml);
      } else {
        res.send('404 Not Found');
      }
      return;
    }
    res.redirect(301, `/dossiers/${safeId.toLowerCase()}/${qs}`);
  });
  app.get('/p/services/:id.html', (req, res) => {
    const id = Number(req.params.id);
    const entry = STATIC_SEO_REGISTRY.find((e) => e.catalogId === id);
    const qs = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
    if (entry) {
      res.redirect(301, `${entry.cleanPath}${qs}`);
      return;
    }
    const notFoundHtml = path.resolve(process.cwd(), 'dist/404.html');
    res.status(404);
    if (IS_PROD && fs.existsSync(notFoundHtml)) {
      res.sendFile(notFoundHtml);
    } else {
      res.send('404 Not Found');
    }
  });

  // =========================================================================
  // Vite Middleware (dev) or Static Dist (prod)
  // =========================================================================
  if (!IS_PROD) {
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(`
const sheetsMap = new Map();
if ("document" in globalThis) {
  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {
    sheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
}
const cspNonce = "document" in globalThis ? document.querySelector("meta[property=csp-nonce]")?.nonce : void 0;
let lastInsertedStyle;
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    if (cspNonce) style.setAttribute("nonce", cspNonce);
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = void 0; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement("afterend", style);
    }
    lastInsertedStyle = style;
  } else {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== "." && url[0] !== "/") return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return pathname + "?" + queryToInject + (search ? "&" + search.slice(1) : "") + (hash || "");
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay extends (globalThis.HTMLElement || class {}) {
  close() {
    this.parentNode?.removeChild(this);
  }
}
`);
    });

    const { createServer } = await import('vite');
    const vite = await createServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');

    // Enforce X-Robots-Tag noindex, nofollow on private routes in Node prod server too
    app.use((req, res, next) => {
      if (/^\/(admin|vault|bookmarks|settings)(\/|$)/i.test(req.path)) {
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      }
      next();
    });

    // Enforce trailing slash 301 on clean directories so canonicals match exactly
    app.use((req, res, next) => {
      if (
        req.method === 'GET' &&
        req.path.length > 1 &&
        !req.path.endsWith('/') &&
        !path.extname(req.path) &&
        findSeoEntryByCleanPath(`${req.path}/`)
      ) {
        const qs = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
        res.redirect(301, `${req.path}/${qs}`);
        return;
      }
      next();
    });

    app.use(express.static(distDir, { extensions: ['html'] }));

    // Real HTTP 404 (never return 200 index.html for unknown paths — zero Soft 404)
    app.use((_req, res) => {
      const notFoundHtml = path.join(distDir, '404.html');
      res.status(404);
      if (fs.existsSync(notFoundHtml)) {
        res.sendFile(notFoundHtml);
      } else {
        res.send('404 Not Found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[IraqYar server] running on http://0.0.0.0:${PORT} (${IS_PROD ? 'prod' : 'dev'})`);
  });
}

void createApp();
