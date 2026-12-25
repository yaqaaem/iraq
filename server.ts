import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { GoogleGenAI } from '@google/genai';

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

// In-memory TTL caches for Gemini grounded lookups
interface GroundedSource {
  url: string;
  title?: string;
}

interface LiveGoldPayload {
  ok: true;
  iran18kGramToman: number | null;
  iranMesghalToman: number | null;
  iraq21kMithqalIqd: number | null;
  summaryFa: string;
  fetchedAt: string;
  sources: GroundedSource[];
  cached: boolean;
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
}

interface FlightDealsPayload {
  ok: true;
  deals: FlightDealItem[];
  summaryFa: string;
  fetchedAt: string;
  sources: GroundedSource[];
  cached: boolean;
}

let goldCache: { data: LiveGoldPayload; expiresAt: number; lastForceAt: number } | null = null;
let flightCache: { data: FlightDealsPayload; expiresAt: number; lastForceAt: number } | null = null;

function getGenAIClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function isSafeHttpsUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function extractUrlCitations(interaction: unknown): GroundedSource[] {
  const sources: GroundedSource[] = [];
  const seen = new Set<string>();
  const steps = (interaction as { steps?: Array<Record<string, unknown>> })?.steps ?? [];

  for (const step of steps) {
    if (step.type === 'model_output' && Array.isArray(step.content)) {
      for (const block of step.content as Array<Record<string, unknown>>) {
        if (block.type === 'text' && Array.isArray(block.annotations)) {
          for (const ann of block.annotations as Array<Record<string, unknown>>) {
            if (ann.type === 'url_citation' && isSafeHttpsUrl(ann.url) && !seen.has(ann.url)) {
              seen.add(ann.url);
              sources.push({
                url: ann.url,
                title: typeof ann.title === 'string' ? ann.title.slice(0, 120) : undefined,
              });
            }
          }
        }
      }
    }
  }
  return sources.slice(0, 10);
}

function extractJsonObject(text: string): Record<string, unknown> | null {
  if (!text) return null;
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : text.trim();
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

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

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  // =========================================================================
  // API 1: Live Tehran 18K Gold & Iraq 21K Gold Lookup (Gemini + Google Search)
  // =========================================================================
  app.get('/api/gold-live', async (req, res) => {
    const force = req.query.refresh === '1';
    const now = Date.now();

    if (goldCache && !force && now < goldCache.expiresAt) {
      res.json({ ...goldCache.data, cached: true });
      return;
    }
    if (goldCache && force && now - goldCache.lastForceAt < 25_000) {
      res.json({ ...goldCache.data, cached: true });
      return;
    }

    const ai = getGenAIClient();
    if (!ai) {
      res.status(503).json({
        ok: false,
        error: 'کلید هوش مصنوعی روی سرور تنظیم نشده است. می‌توانید نرخ طلای ۱۸ عیار تهران را به‌صورت دستی وارد کنید.',
      });
      return;
    }

    try {
      const prompt = [
        'با استفاده از جستجوی گوگل، قیمت روز و لحظه‌ای امروز طلای ۱۸ عیار تهران (هر گرم به تومان)، قیمت مثقال طلا در بازار تهران (به تومان) و در صورت وجود قیمت امروز مثقال طلای ۲۱ عیار عراق (۵ گرمی به دینار عراق در بازار بغداد/نجف) را از سایت‌های معتبر مانند tgju.org، tala.ir یا خبرگزاری‌های معتبر پیدا کن.',
        'نکته بسیار مهم: قیمت‌ها را دقیقاً به **تومان** (نه ریال؛ اگر منبع به ریال بود بر ۱۰ تقسیم کن) گزارش کن.',
        'خروجی را فقط به صورت یک آبجکت JSON معتبر با ساختار زیر برگردان (بدون متن اضافه):',
        '{',
        '  "iran18kGramToman": number | null,',
        '  "iranMesghalToman": number | null,',
        '  "iraq21kMithqalIqd": number | null,',
        '  "summaryFa": "توضیح کوتاه فارسی درباره نرخ پیدا شده و زمان آن"',
        '}',
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        tools: [{ type: 'google_search' }],
        store: false,
      });

      const outputText = interaction.output_text ?? '';
      const parsed = extractJsonObject(outputText);
      const sources = extractUrlCitations(interaction);

      // Normalize if model accidentally returned Rials for Iran 18K (> 100M is almost certainly Rial)
      let gram18k = toPositiveNumber(parsed?.iran18kGramToman);
      if (gram18k && gram18k > 100_000_000) {
        gram18k = Math.round(gram18k / 10);
      }
      let mesghal = toPositiveNumber(parsed?.iranMesghalToman);
      if (mesghal && mesghal > 500_000_000) {
        mesghal = Math.round(mesghal / 10);
      }
      const iraq21k = toPositiveNumber(parsed?.iraq21kMithqalIqd);

      if (!gram18k && !mesghal) {
        res.status(502).json({
          ok: false,
          error: 'نرخ عددی معتبر طلای امروز از منابع وب دریافت نشد. لطفاً لحظاتی دیگر مجدداً تلاش کنید یا نرخ را دستی وارد نمایید.',
        });
        return;
      }

      const payload: LiveGoldPayload = {
        ok: true,
        iran18kGramToman: gram18k ?? (mesghal ? Math.round(mesghal / 4.3318) : null),
        iranMesghalToman: mesghal,
        iraq21kMithqalIqd: iraq21k,
        summaryFa:
          typeof parsed?.summaryFa === 'string' && parsed.summaryFa.trim().length > 0
            ? parsed.summaryFa.trim().slice(0, 400)
            : 'نرخ زنده طلای ۱۸ عیار تهران از منابع وب استخراج شد.',
        fetchedAt: new Date().toISOString(),
        sources,
        cached: false,
      };

      goldCache = {
        data: payload,
        expiresAt: now + 15 * 60 * 1000,
        lastForceAt: now,
      };

      res.json(payload);
    } catch (err) {
      console.error('[api/gold-live] error:', err instanceof Error ? err.message : err);
      res.status(502).json({
        ok: false,
        error: 'ارتباط با سرویس استعلام زنده طلا برقرار نشد. لطفاً نرخ تهران را دستی وارد کنید یا دوباره تلاش نمایید.',
      });
    }
  });

  // =========================================================================
  // API 2: AI Last-Minute Flight Deal Finder (Tehran↔Najaf & Mashhad↔Najaf)
  // =========================================================================
  app.get('/api/flight-deals', async (req, res) => {
    const force = req.query.refresh === '1';
    const now = Date.now();

    if (flightCache && !force && now < flightCache.expiresAt) {
      res.json({ ...flightCache.data, cached: true });
      return;
    }
    if (flightCache && force && now - flightCache.lastForceAt < 25_000) {
      res.json({ ...flightCache.data, cached: true });
      return;
    }

    const ai = getGenAIClient();
    if (!ai) {
      res.status(503).json({
        ok: false,
        error: 'سرویس هوش مصنوعی بررسی بلیط‌های لحظه آخری روی سرور فعال نیست.',
      });
      return;
    }

    try {
      const prompt = [
        'با استفاده از جستجوی گوگل در سایت‌های معتبر فروش بلیط هواپیما و چارتر ایران (مانند علی‌بابا، مستربلیط، سپهر۳۶۰، فلایتیو، چارتر۷۲۴، قاصدک۲۴ و ...)، کمترین قیمت بلیط لحظه آخری / روزهای نزدیک و همچنین میانگین قیمت عادی روزانه (به تومان) را برای این ۴ مسیر بررسی کن:',
        '1. تهران به نجف (THR-NJF)',
        '2. نجف به تهران (NJF-THR)',
        '3. مشهد به نجف (MHD-NJF)',
        '4. نجف به مشهد (NJF-MHD)',
        'تمام قیمت‌ها را دقیقاً به **تومان** بنویس (اگر منبعی به ریال بود بر ۱۰ تقسیم کن).',
        'با تحلیل هوشمند مقایسه کن که آیا بلیط پیدا شده از قیمت عادی روزانه آن مسیر پایین‌تر است یا نه، تا طلاب و زائران بتوانند از تخفیف‌ها و بلیط‌های ارزان‌تر استفاده کنند.',
        'خروجی را فقط به صورت یک JSON معتبر با ساختار زیر برگردان:',
        '{',
        '  "summaryFa": "جمع‌بندی کوتاه فارسی از وضعیت امروز قیمت بلیط‌های نجف",',
        '  "deals": [',
        '    {',
        '      "routeCode": "THR-NJF" | "NJF-THR" | "MHD-NJF" | "NJF-MHD",',
        '      "foundPriceToman": number | null,',
        '      "normalDailyPriceToman": number | null,',
        '      "airlineOrProvider": "نام ایرلاین یا مرجع پیدا شده",',
        '      "dateHint": "بازه زمانی یا تاریخ تقریبی پرواز ارزان",',
        '      "aiNoteFa": "تحلیل کوتاه فارسی ارزش خرید برای طلاب و زائران",',
        '      "bookingUrl": "https://... (در صورت وجود لینک معتبر)"',
        '    }',
        '  ]',
        '}',
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        tools: [{ type: 'google_search' }],
        store: false,
      });

      const parsed = extractJsonObject(interaction.output_text ?? '');
      const sources = extractUrlCitations(interaction);

      const routeMeta: Record<
        FlightDealItem['routeCode'],
        { routeTitleFa: string; originFa: string; destinationFa: string }
      > = {
        'THR-NJF': { routeTitleFa: 'تهران ← نجف', originFa: 'تهران', destinationFa: 'نجف' },
        'NJF-THR': { routeTitleFa: 'نجف ← تهران', originFa: 'نجف', destinationFa: 'تهران' },
        'MHD-NJF': { routeTitleFa: 'مشهد ← نجف', originFa: 'مشهد', destinationFa: 'نجف' },
        'NJF-MHD': { routeTitleFa: 'نجف ← مشهد', originFa: 'نجف', destinationFa: 'مشهد' },
      };

      const rawDeals = Array.isArray(parsed?.deals)
        ? (parsed.deals as Array<Record<string, unknown>>)
        : [];

      const normalizedDeals: FlightDealItem[] = [];
      for (const code of ['THR-NJF', 'NJF-THR', 'MHD-NJF', 'NJF-MHD'] as const) {
        const entry = rawDeals.find((d) => d.routeCode === code);
        let foundPrice = toPositiveNumber(entry?.foundPriceToman);
        let normalPrice = toPositiveNumber(entry?.normalDailyPriceToman);
        // Normalize accidental Rials (> 50M Toman for a single Najaf flight is almost certainly Rial)
        if (foundPrice && foundPrice > 50_000_000) foundPrice = Math.round(foundPrice / 10);
        if (normalPrice && normalPrice > 50_000_000) normalPrice = Math.round(normalPrice / 10);

        const { discountPercent, tier } = classifyDealTier(foundPrice, normalPrice);
        const meta = routeMeta[code];

        normalizedDeals.push({
          id: code,
          routeCode: code,
          routeTitleFa: meta.routeTitleFa,
          originFa: meta.originFa,
          destinationFa: meta.destinationFa,
          foundPriceToman: foundPrice,
          normalDailyPriceToman: normalPrice,
          discountPercent,
          tier,
          airlineOrProvider:
            typeof entry?.airlineOrProvider === 'string' && entry.airlineOrProvider.trim()
              ? entry.airlineOrProvider.trim().slice(0, 80)
              : 'مقایسه سایت‌های چارتر و ایرلاین‌ها',
          dateHint:
            typeof entry?.dateHint === 'string' && entry.dateHint.trim()
              ? entry.dateHint.trim().slice(0, 80)
              : 'پروازهای روزهای نزدیک',
          aiNoteFa:
            typeof entry?.aiNoteFa === 'string' && entry.aiNoteFa.trim()
              ? entry.aiNoteFa.trim().slice(0, 260)
              : 'برای اطمینان از ظرفیت لحظه‌ای پیش از خرید، سایت‌های مرجع را بررسی کنید.',
          bookingUrl: isSafeHttpsUrl(entry?.bookingUrl) ? entry.bookingUrl : undefined,
        });
      }

      if (normalizedDeals.every((d) => d.foundPriceToman === null)) {
        res.status(502).json({
          ok: false,
          error: 'در این لحظه قیمت عددی معتبری از سایت‌های پرواز دریافت نشد. لطفاً لحظاتی دیگر دکمه بررسی مجدد را بزنید.',
        });
        return;
      }

      // Sort deals so green & yellow discounts appear first
      const tierWeight = { green: 0, yellow: 1, normal: 2 };
      normalizedDeals.sort((a, b) => {
        if (tierWeight[a.tier] !== tierWeight[b.tier]) return tierWeight[a.tier] - tierWeight[b.tier];
        return b.discountPercent - a.discountPercent;
      });

      const payload: FlightDealsPayload = {
        ok: true,
        deals: normalizedDeals,
        summaryFa:
          typeof parsed?.summaryFa === 'string' && parsed.summaryFa.trim()
            ? parsed.summaryFa.trim().slice(0, 400)
            : 'قیمت بلیط‌های لحظه آخری مسیرهای تهران و مشهد به نجف با میانگین روزانه مقایسه شد.',
        fetchedAt: new Date().toISOString(),
        sources,
        cached: false,
      };

      flightCache = {
        data: payload,
        expiresAt: now + 20 * 60 * 1000,
        lastForceAt: now,
      };

      res.json(payload);
    } catch (err) {
      console.error('[api/flight-deals] error:', err instanceof Error ? err.message : err);
      res.status(502).json({
        ok: false,
        error: 'امکان استعلام هوشمند بلیط‌های لحظه آخری در این لحظه وجود ندارد. لطفاً دوباره تلاش کنید.',
      });
    }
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
