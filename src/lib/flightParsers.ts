/**
 * Pure multi-source flight fare parsers & consensus selector (v7.1.0).
 * Used by server.ts (/api/flight-deals) and unit-tested directly via Vitest.
 * Mirrors public/api/lib/flight_engine.php 1-to-1 for zero drift between dev and DirectAdmin production.
 */

export const FLIGHT_MIN_TOMAN = 2_000_000;
export const FLIGHT_MAX_TOMAN = 60_000_000;

export type FlightPriceUnitHint = 'auto' | 'rial' | 'toman' | 'thousands_toman';

export interface FlightProviderQuote {
  providerId: string;
  providerLabelFa: string;
  priceToman: number;
  airlineFa?: string;
  dateHintFa: string;
  bookingUrl: string;
  kind: 'calendar_floor' | 'live_search';
}

const PERSIAN_ARABIC_DIGITS: Record<string, string> = {
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
};

export function normalizeFlightPriceToman(
  raw: unknown,
  unitHint: FlightPriceUnitHint = 'auto',
): number | null {
  let val = 0;
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 0) return null;
    val = Math.round(raw);
  } else if (typeof raw === 'string') {
    const ascii = raw.replace(/[۰-۹٠-٩]/g, (ch) => PERSIAN_ARABIC_DIGITS[ch] ?? ch);
    const digits = ascii.replace(/[^\d]/g, '');
    if (!digits || digits.length > 12) return null;
    val = Number(digits);
    if (!Number.isFinite(val) || val <= 0) return null;
  } else {
    return null;
  }

  let toman: number;
  if (unitHint === 'rial') {
    toman = Math.round(val / 10);
  } else if (unitHint === 'thousands_toman') {
    toman = val >= 1000 && val <= 60_000 ? val * 1000 : val;
  } else if (unitHint === 'toman') {
    toman = val;
  } else {
    if (val >= 2000 && val <= 60_000) {
      toman = val * 1000;
    } else if (val >= FLIGHT_MIN_TOMAN && val <= FLIGHT_MAX_TOMAN) {
      toman = val;
    } else if (val > FLIGHT_MAX_TOMAN && val <= FLIGHT_MAX_TOMAN * 10) {
      toman = Math.round(val / 10);
    } else {
      return null;
    }
  }

  if (toman < FLIGHT_MIN_TOMAN || toman > FLIGHT_MAX_TOMAN) {
    return null;
  }
  return toman;
}

/**
 * Parser 1: Charter724 / KishZoom charter board homepage HTML.
 * Correctly handles nested <span class="charteri"></span> inside <span class="price">.
 */
export function parseCharterBoardPrice(html: string, slug: string): number | null {
  const escaped = slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const anchorRe = new RegExp(`<a[^>]+href=["'][^"']*${escaped}["'][^>]*>([\\s\\S]{0,900}?)<\\/a>`, 'gi');
  const prices: number[] = [];
  let match: RegExpExecArray | null;
  while ((match = anchorRe.exec(html)) !== null) {
    const inner = match[1];
    const priceMatch = inner.match(/<span[^>]*class=["'][^"']*price[^"']*["'][^>]*>([\s\S]{1,160}?)(?:<\/span>|<span)/i);
    if (priceMatch) {
      const stripped = priceMatch[1].replace(/<[^>]+>/g, '').trim();
      const parsed = normalizeFlightPriceToman(stripped, 'thousands_toman');
      if (parsed !== null) prices.push(parsed);
    }
  }
  return prices.length > 0 ? Math.min(...prices) : null;
}

/**
 * Parser 2: Pateh SSR route page Schema.org AggregateOffer lowPrice (Rial -> Toman).
 */
export function parsePatehSsrPrice(html: string): number | null {
  const prices: number[] = [];
  const re = /"lowPrice"\s*:\s*"?(\d{7,10})"?/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) {
    const parsed = normalizeFlightPriceToman(match[1], 'rial');
    if (parsed !== null) prices.push(parsed);
  }
  return prices.length > 0 ? Math.min(...prices) : null;
}

/**
 * Parser 3: Respina24 SSR embedded calendar min_price JSON (Rial -> Toman).
 */
export function parseRespinaSsrPrice(html: string): number | null {
  const prices: number[] = [];
  const re = /"min_price"\s*:\s*"?(\d{7,10})"?/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) {
    const parsed = normalizeFlightPriceToman(match[1], 'rial');
    if (parsed !== null) prices.push(parsed);
  }
  return prices.length > 0 ? Math.min(...prices) : null;
}

/**
 * Parser 4: MrBilit public flight JSON API (flight.atighgasht.com/api/Flights).
 */
export function parseMrBilitApiPrice(data: unknown): { priceToman: number; airlineFa: string } | null {
  if (!data || typeof data !== 'object') return null;
  const flights = (data as { Flights?: unknown }).Flights;
  if (!Array.isArray(flights)) return null;

  let bestPrice: number | null = null;
  let bestAirline = '';

  for (const flight of flights) {
    if (!flight || typeof flight !== 'object') continue;
    const fObj = flight as {
      Segments?: Array<{ Legs?: Array<{ Airline?: { PersianTitle?: string }; AirlineCode?: string }> }>;
      Prices?: Array<{ PassengerFares?: Array<{ TotalFare?: unknown }>; TotalFare?: unknown; Price?: unknown }>;
    };
    const leg0 = fObj.Segments?.[0]?.Legs?.[0];
    const airline = (leg0?.Airline?.PersianTitle || leg0?.AirlineCode || '').trim();
    const priceEntries = Array.isArray(fObj.Prices) ? fObj.Prices : [];
    for (const entry of priceEntries) {
      if (!entry || typeof entry !== 'object') continue;
      const raw = entry.PassengerFares?.[0]?.TotalFare ?? entry.TotalFare ?? entry.Price;
      const toman = normalizeFlightPriceToman(raw, 'rial');
      if (toman !== null && (bestPrice === null || toman < bestPrice)) {
        bestPrice = toman;
        bestAirline = airline;
      }
    }
  }

  return bestPrice !== null ? { priceToman: bestPrice, airlineFa: bestAirline } : null;
}

/**
 * Parser 5: Safarmarket meta-search JSON API (safarmarket.com/api/flight/v3/search).
 */
export function parseSafarmarketApiPrice(data: unknown): { priceToman: number; providersCount: number } | null {
  if (!data || typeof data !== 'object') return null;
  const flights = (data as { result?: { flights?: unknown } }).result?.flights;
  if (!Array.isArray(flights)) return null;

  let bestPrice: number | null = null;
  let providersCount = 0;

  for (const flight of flights) {
    if (!flight || typeof flight !== 'object') continue;
    const providers = (flight as { providers?: unknown }).providers;
    if (!Array.isArray(providers)) continue;
    for (const prov of providers) {
      if (!prov || typeof prov !== 'object') continue;
      const toman = normalizeFlightPriceToman((prov as { price?: unknown }).price, 'rial');
      if (toman !== null) {
        providersCount += 1;
        if (bestPrice === null || toman < bestPrice) {
          bestPrice = toman;
        }
      }
    }
  }

  return bestPrice !== null ? { priceToman: bestPrice, providersCount } : null;
}

/**
 * Parser 6: Pateh live bridge JSON API (api.pateh.com/gateway/api/v2/bridge/flight/search).
 */
export function parsePatehApiPrice(data: unknown): { priceToman: number; airlineFa: string } | null {
  if (!data || typeof data !== 'object') return null;
  const items = (data as { items?: unknown }).items;
  if (!Array.isArray(items)) return null;

  let bestPrice: number | null = null;
  let bestAirline = '';

  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    const it = item as {
      is_sold_out?: boolean;
      fare?: unknown;
      price?: unknown;
      total_price?: unknown;
      depart?: Array<{ airline_info?: { name?: string } }>;
    };
    if (it.is_sold_out) continue;
    let rawFare = it.fare ?? it.price ?? it.total_price;
    if (rawFare && typeof rawFare === 'object') {
      const f = rawFare as { total?: unknown; adult?: unknown; price?: unknown };
      rawFare = f.total ?? f.adult ?? f.price;
    }
    const toman = normalizeFlightPriceToman(rawFare, 'rial');
    if (toman !== null && (bestPrice === null || toman < bestPrice)) {
      bestPrice = toman;
      bestAirline = (it.depart?.[0]?.airline_info?.name ?? '').trim();
    }
  }

  return bestPrice !== null ? { priceToman: bestPrice, airlineFa: bestAirline } : null;
}

/**
 * Picks the lowest verified quote across providers, rejecting extreme low anomalies
 * (< 40% of median) when at least 3 independent quotes exist.
 */
export function selectBestFlightQuote(quotes: FlightProviderQuote[]): {
  best: FlightProviderQuote | null;
  validQuotes: FlightProviderQuote[];
} {
  let valid = quotes
    .filter((q) => q.priceToman >= FLIGHT_MIN_TOMAN && q.priceToman <= FLIGHT_MAX_TOMAN)
    .sort((a, b) => a.priceToman - b.priceToman);

  if (valid.length === 0) {
    return { best: null, validQuotes: [] };
  }

  if (valid.length >= 3) {
    const median = valid[Math.floor(valid.length / 2)].priceToman;
    const filtered = valid.filter((q) => q.priceToman >= Math.round(median * 0.4));
    if (filtered.length > 0) {
      valid = filtered;
    }
  }

  return { best: valid[0], validQuotes: valid };
}
