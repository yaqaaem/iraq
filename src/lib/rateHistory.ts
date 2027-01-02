/**
 * 30-Day Rate History, Anomaly Guard & Price Alert Engine (IraqYar v7.0)
 * - Fetches /api/rates-history?days=30 (PHP SQLite backend / dev server)
 * - Falls back seamlessly to local browser daily snapshots
 * - Detects abnormal single-step spikes (>12%) to protect against broken scrapers
 * - Evaluates user-defined threshold alerts for Iraq USD/IQD, IQD/Toman, USD/Toman
 */

import type { RateAlertRule, RatesFile } from '../types/data';

export interface RateHistoryPoint {
  date: string; // YYYY-MM-DD
  dateFa?: string;
  iqdToman: number | null;
  usdToman: number | null;
  eurToman: number | null;
  iraqParallelPer100Usd: number | null;
  cbiOfficialPerUsd: number | null;
  tehran18kGramToman: number | null;
  divergencePct: number | null;
}

export interface AnomalyCheckResult {
  isAnomalous: boolean;
  changePct: number | null;
  reasonFa?: string;
}

const LOCAL_HISTORY_KEY = 'iraqyar_rate_history_v7';

export function detectRateAnomaly(
  previousRate: number | null,
  candidateRate: number | null,
  maxJumpPct = 12
): AnomalyCheckResult {
  if (!candidateRate || !Number.isFinite(candidateRate) || candidateRate <= 0) {
    return { isAnomalous: true, changePct: null, reasonFa: 'مقدار نرخ نامعتبر یا صفر است.' };
  }
  if (!previousRate || !Number.isFinite(previousRate) || previousRate <= 0) {
    return { isAnomalous: false, changePct: null };
  }
  const pct = ((candidateRate - previousRate) / previousRate) * 100;
  const rounded = Math.round(pct * 100) / 100;
  if (Math.abs(rounded) > maxJumpPct) {
    return {
      isAnomalous: true,
      changePct: rounded,
      reasonFa: `جهش غیرعادی ${Math.abs(rounded)}٪ نسبت به نرخ قبلی شناسایی و قرنطینه شد.`,
    };
  }
  return { isAnomalous: false, changePct: rounded };
}

export function extractHistoryPointFromRates(rates: RatesFile): RateHistoryPoint | null {
  const iqdToman = rates.records.find((r) => r.currency === 'IQD')?.tomanPerUnit ?? null;
  const usdToman = rates.records.find((r) => r.currency === 'USD')?.tomanPerUnit ?? null;
  const eurToman = rates.records.find((r) => r.currency === 'EUR')?.tomanPerUnit ?? null;
  const parallel100 =
    rates.pairs?.usd_iqd_parallel?.per100 ??
    (rates.pairs?.usd_iqd_parallel?.rate ? Math.round(rates.pairs.usd_iqd_parallel.rate * 100) : null);
  const cbi = rates.pairs?.usd_iqd_official?.rate ?? null;
  const gram18k = rates.gold?.tehran18kGramToman ?? null;

  if (!iqdToman && !usdToman && !parallel100) return null;

  const isoSource = rates.fetchedAtUtc || rates.storedAtUtc || new Date().toISOString();
  const date = isoSource.slice(0, 10);
  const divergencePct = rates.divergence?.deltaPct ?? null;

  return {
    date,
    dateFa: rates.updatedAt || undefined,
    iqdToman,
    usdToman,
    eurToman,
    iraqParallelPer100Usd: parallel100,
    cbiOfficialPerUsd: cbi,
    tehran18kGramToman: gram18k,
    divergencePct,
  };
}

export function recordLocalRateSnapshot(rates: RatesFile | null): RateHistoryPoint[] {
  if (!rates) return loadLocalRateHistory();
  const point = extractHistoryPointFromRates(rates);
  if (!point) return loadLocalRateHistory();

  const existing = loadLocalRateHistory();
  const filtered = existing.filter((p) => p.date !== point.date);
  const next = [...filtered, point]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-45);
  try {
    localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota
  }
  return next;
}

export function loadLocalRateHistory(): RateHistoryPoint[] {
  try {
    const raw = localStorage.getItem(LOCAL_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RateHistoryPoint[]) : [];
  } catch {
    return [];
  }
}

export async function fetchRateHistory(
  days = 30,
  currentRates?: RatesFile | null
): Promise<{ points: RateHistoryPoint[]; source: 'server' | 'local' }> {
  const localPoints = recordLocalRateSnapshot(currentRates ?? null);
  try {
    const res = await fetch(`/api/rates-history?days=${Math.max(7, Math.min(90, days))}`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const json = (await res.json()) as { ok?: boolean; points?: RateHistoryPoint[] };
      if (json.ok && Array.isArray(json.points) && json.points.length > 0) {
        // Merge server history with today's live point if newer
        const map = new Map<string, RateHistoryPoint>();
        for (const p of json.points) map.set(p.date, p);
        for (const p of localPoints) {
          if (!map.has(p.date)) map.set(p.date, p);
        }
        const merged = Array.from(map.values())
          .sort((a, b) => a.date.localeCompare(b.date))
          .slice(-days);
        return { points: merged, source: 'server' };
      }
    }
  } catch {
    // fallback to local snapshots
  }
  return { points: localPoints, source: 'local' };
}

export interface TriggeredAlert {
  rule: RateAlertRule;
  currentValue: number;
  messageFa: string;
}

export function evaluateRateAlerts(
  alerts: RateAlertRule[],
  rates: RatesFile | null
): TriggeredAlert[] {
  if (!rates || !alerts.length) return [];
  const iqdToman = rates.records.find((r) => r.currency === 'IQD')?.tomanPerUnit ?? null;
  const usdToman = rates.records.find((r) => r.currency === 'USD')?.tomanPerUnit ?? null;
  const parallel100 =
    rates.pairs?.usd_iqd_parallel?.per100 ??
    (rates.pairs?.usd_iqd_parallel?.rate ? Math.round(rates.pairs.usd_iqd_parallel.rate * 100) : null);
  const divPct = rates.divergence?.deltaPct ?? null;

  const metricValue = (metric: RateAlertRule['metric']): number | null => {
    switch (metric) {
      case 'iraq_100usd_iqd':
        return parallel100;
      case 'iqd_1000_toman':
        return iqdToman ? Math.round(iqdToman * 1000) : null;
      case 'usd_toman':
        return usdToman;
      case 'divergence_pct':
        return divPct !== null ? Math.abs(divPct) : null;
      default:
        return null;
    }
  };

  const metricLabel: Record<RateAlertRule['metric'], string> = {
    iraq_100usd_iqd: 'هر ۱۰۰ دلار بازار آزاد عراق (دینار)',
    iqd_1000_toman: 'هر ۱٬۰۰۰ دینار (تومان)',
    usd_toman: 'هر ۱ دلار ایران (تومان)',
    divergence_pct: 'شکاف بازار ایران و عراق (درصد)',
  };

  const triggered: TriggeredAlert[] = [];
  for (const rule of alerts) {
    if (!rule.enabled) continue;
    const val = metricValue(rule.metric);
    if (val === null) continue;
    const hit = rule.direction === 'above' ? val >= rule.threshold : val <= rule.threshold;
    if (hit) {
      triggered.push({
        rule,
        currentValue: val,
        messageFa: `${metricLabel[rule.metric]} به ${val.toLocaleString('fa-IR')} رسید (آستانه ${
          rule.direction === 'above' ? 'بالاتر از' : 'پایین‌تر از'
        } ${rule.threshold.toLocaleString('fa-IR')}).`,
      });
    }
  }
  return triggered;
}
