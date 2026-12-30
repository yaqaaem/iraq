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
  iraq21kMithqalIqd: number | null;
  summaryFa: string;
  fetchedAt: string;
  sources: GroundedSource[];
  confidence?: string;
  cached: boolean;
  stale?: boolean;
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
}

let flightCache: { data: FlightDealsPayload; expiresAt: number; lastForceAt: number } | null = null;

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

function readGoldFromRatesJson(): LiveGoldPayload | null {
  try {
    const ratesPath = path.resolve(process.cwd(), 'public/data/rates.json');
    if (!fs.existsSync(ratesPath)) return null;
    const raw = fs.readFileSync(ratesPath, 'utf-8');
    const data = JSON.parse(raw) as Record<string, unknown>;
    const gram18k = toPositiveNumber(data.tehranGold18kToman);
    const mesghal = toPositiveNumber(data.tehranGoldMesghalToman);
    const coin = toPositiveNumber(data.tehranEmamiCoinToman);
    const ounce = toPositiveNumber(data.globalGoldOunceUsd);
    const iraqMithqal = toPositiveNumber(data.iraqGold21kMithqalEstimatedIqd);
    if (!gram18k && !mesghal) return null;

    const updatedDate = typeof data.updatedAt === 'string' ? data.updatedAt.trim() : '';
    const updatedTime = typeof data.updatedAtTime === 'string' ? data.updatedAtTime.trim() : '';
    const stampText = [updatedDate, updatedTime ? `ساعت ${updatedTime}` : ''].filter(Boolean).join(' ');
    const stat = fs.statSync(ratesPath);

    return {
      ok: true,
      iran18kGramToman: gram18k ? Math.round(gram18k) : mesghal ? Math.round(mesghal / 4.3318) : null,
      iranMesghalToman: mesghal ? Math.round(mesghal) : null,
      iranEmamiCoinToman: coin ? Math.round(coin) : null,
      globalGoldOunceUsd: ounce ? Math.round(ounce * 100) / 100 : null,
      iraq21kMithqalIqd: iraqMithqal ? Math.round(iraqMithqal) : null,
      summaryFa: `نرخ روز طلای ۱۸ عیار، مثقال و سکه تهران از جدول نرخ‌های به‌روزرسانی‌شده دریافت شد${
        stampText ? ` (${stampText}).` : '.'
      }`,
      fetchedAt: stat.mtime.toISOString(),
      sources: [{ url: 'https://www.tgju.org/', title: 'شبکه اطلاع‌رسانی طلا و ارز' }],
      confidence: 'direct_rates_feed',
      cached: true,
      stale: false,
    };
  } catch {
    return null;
  }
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
  // API 1: Zero-AI Live Gold Lookup (reads public/data/rates.json directly)
  // =========================================================================
  app.get('/api/gold-live', (_req, res) => {
    const goldFromFile = readGoldFromRatesJson();
    if (goldFromFile) {
      res.json(goldFromFile);
      return;
    }
    res.status(503).json({
      ok: false,
      error: 'نرخ روز طلا در دسترس نیست؛ می‌توانید قیمت گرم ۱۸ عیار تهران را به‌صورت دستی وارد کنید.',
    });
  });

  // =========================================================================
  // API 2: Zero-AI Direct Flight Fare Lookup (Charter724 HTML + Direct Links)
  // =========================================================================
  app.get('/api/flight-deals', async (req, res) => {
    const force = req.query.refresh === '1';
    const now = Date.now();

    if (flightCache && !force && now < flightCache.expiresAt) {
      res.json({ ...flightCache.data, cached: true, stale: false });
      return;
    }
    if (flightCache && force && now - flightCache.lastForceAt < 25_000) {
      res.json({ ...flightCache.data, cached: true, stale: false });
      return;
    }

    let html = '';
    let fetchOk = false;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12_000);
      const response = await fetch('https://www.charter724.com/', {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; IraqYar/5.0; +https://emam.my)',
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'fa-IR,fa;q=0.9,en;q=0.8',
        },
      });
      clearTimeout(timer);
      if (response.ok) {
        html = await response.text();
        fetchOk = html.length > 500;
      }
    } catch {
      fetchOk = false;
    }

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
    const deals: FlightDealItem[] = FLIGHT_ROUTES.map((route) => {
      const foundPrice = fetchOk ? extractCharterRoutePrice(html, route.charterSlug) : null;
      if (foundPrice !== null) foundCount += 1;

      const prevRef = prevBaselines.get(route.code) ?? null;
      const normalPrice =
        foundPrice !== null && prevRef !== null
          ? Math.round(prevRef * 0.7 + foundPrice * 0.3)
          : null;

      const { discountPercent, tier } = classifyDealTier(foundPrice, normalPrice);

      return {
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
      };
    });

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
        expiresAt: now + 30 * 60 * 1000,
        lastForceAt: now,
      };
    }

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
    res.json({
      ok: true,
      runtime: 'node-dev',
      goldMode: 'direct_rates_feed',
      flightMode: 'direct_charter_board',
      ratesJsonPresent: fs.existsSync(path.resolve(process.cwd(), 'public/data/rates.json')),
      flightCache: flightCache ? (Date.now() < flightCache.expiresAt ? 'fresh' : 'stale_available') : 'empty',
      serverTimeUtc: new Date().toISOString(),
    });
  });

  // =========================================================================
  // Vite Middleware (dev) or Static Dist (prod)
  // =========================================================================
  if (!IS_PROD) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[IraqYar server] running on http://0.0.0.0:${PORT} (${IS_PROD ? 'prod' : 'dev'})`);
  });
}

void createApp();
