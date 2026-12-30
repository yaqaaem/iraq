import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  Loader2,
  Plane,
  RefreshCw,
  TrendingDown,
} from 'lucide-react';
import { formatFaNumber } from '../lib/text';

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

export interface FlightDealsResponse {
  ok: boolean;
  deals?: FlightDealItem[];
  summaryFa?: string;
  fetchedAt?: string;
  sources?: Array<{ url: string; title?: string }>;
  cached?: boolean;
  stale?: boolean;
  staleNoticeFa?: string;
  confidence?: string;
  error?: string;
}

interface FlightDealsStripProps {
  iqdToman: number | null;
  compact?: boolean;
  onNavigate?: (route: string) => void;
}

const TIER_STYLES = {
  green: {
    card: 'border-2 border-emerald-600 bg-emerald-500/10',
    badge: 'bg-emerald-600 text-white border-emerald-800',
    label: 'افت نرخ چشمگیر نسبت به بررسی قبل',
  },
  yellow: {
    card: 'border-2 border-amber-500 bg-amber-400/15',
    badge: 'bg-amber-400 text-[#111] border-amber-700',
    label: 'ارزان‌تر از بررسی قبل',
  },
  normal: {
    card: 'border border-[var(--edge)] bg-[var(--surface)]',
    badge: 'bg-[var(--paper-2)] text-[var(--ink-2)] border-[var(--edge)]',
    label: 'نرخ تابلوی چارتر',
  },
};

export const FlightDealsStrip: React.FC<FlightDealsStripProps> = ({
  iqdToman,
  compact = false,
  onNavigate,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<FlightDealsResponse | null>(null);
  const [filterMode, setFilterMode] = useState<'all' | 'priced'>('all');

  const loadDeals = useCallback(async (force = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/flight-deals${force ? '?refresh=1' : ''}`, {
        cache: 'no-store',
      });
      const json = (await res.json()) as FlightDealsResponse;
      if (!res.ok || !json.ok) {
        setError(json.error || 'امکان دریافت نرخ پروازها در این لحظه وجود ندارد.');
        return;
      }
      setData(json);
    } catch {
      setError('ارتباط با سامانه استعلام قیمت پروازها برقرار نشد.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDeals(false);
  }, [loadDeals]);

  const allDeals = data?.deals ?? [];
  const pricedCount = allDeals.filter((d) => d.foundPriceToman !== null).length;
  const visibleDeals =
    filterMode === 'priced'
      ? allDeals.filter((d) => d.foundPriceToman !== null)
      : allDeals;

  return (
    <section aria-label="استعلام مستقیم نرخ پروازهای ایران و نجف" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="jk-label flex items-center gap-1.5">
            <Plane className="w-3.5 h-3.5" />
            <span>پروازهای ایران ↔ نجف</span>
          </p>
          <h2 className="mt-1 text-[22px] sm:text-[26px] leading-tight font-black tracking-tight">
            نرخ روز بلیط‌های تهران و مشهد به نجف
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!compact && pricedCount > 0 && pricedCount < allDeals.length && (
            <div className="inline-flex rounded-md border border-[var(--edge)] bg-[var(--paper-2)] p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`px-2.5 py-1 rounded cursor-pointer ${
                  filterMode === 'all' ? 'bg-[var(--ink)] text-[var(--paper)]' : 'text-[var(--ink-2)]'
                }`}
              >
                همه ۴ مسیر
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('priced')}
                className={`px-2.5 py-1 rounded cursor-pointer ${
                  filterMode === 'priced' ? 'bg-emerald-600 text-white' : 'text-[var(--ink-2)]'
                }`}
              >
                مسیرهای دارای نرخ ({formatFaNumber(pricedCount)})
              </button>
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadDeals(true)}
            className="jk-btn !min-h-[36px] !px-3 !text-xs"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            <span>به‌روزرسانی نرخ</span>
          </button>

          {compact && onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('#/tool/62')}
              className="jk-btn jk-btn-primary !min-h-[36px] !px-3 !text-xs"
            >
              <span>نمای کامل و مقایسه</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Loading State */}
      {loading && !data && (
        <div className="jk-card p-6 flex items-center justify-center gap-3 text-xs font-bold text-[var(--ink-2)]">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>در حال دریافت کمترین نرخ ثبت‌شده مسیرهای تهران↔نجف و مشهد↔نجف...</span>
        </div>
      )}

      {/* Error State (transparent, never fabricated) */}
      {error && (
        <div className="jk-card p-4 border-rose-500/40 bg-rose-500/5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-bold text-rose-700 dark:text-rose-300">{error}</div>
          <button
            type="button"
            onClick={() => void loadDeals(true)}
            className="jk-btn !min-h-[34px] !px-3 !text-xs"
          >
            تلاش مجدد
          </button>
        </div>
      )}

      {/* Deals Grid */}
      {data?.ok && (
        <>
          {data.stale && (
            <div className="rounded-[var(--r)] border border-amber-500/50 bg-amber-500/10 px-4 py-2 text-xs font-bold text-amber-800 dark:text-amber-300">
              {data.staleNoticeFa ||
                'اتصال لحظه‌ای به تابلوی پروازها برقرار نشد؛ آخرین نرخ‌های ذخیره‌شده نمایش داده می‌شود.'}
            </div>
          )}

          {data.summaryFa && (
            <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] px-4 py-2.5 text-xs font-semibold text-[var(--ink-2)] flex flex-wrap items-center justify-between gap-2">
              <span>{data.summaryFa}</span>
              {data.fetchedAt && (
                <span className="text-[11px] font-bold text-[var(--ink-3)] tabular-nums">
                  آخرین بررسی: {new Date(data.fetchedAt).toLocaleString('fa-IR')}
                </span>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {visibleDeals.map((deal) => {
              const st = TIER_STYLES[deal.tier];
              const iqdApprox =
                deal.foundPriceToman && iqdToman && iqdToman > 0
                  ? Math.round(deal.foundPriceToman / iqdToman)
                  : null;
              const links =
                deal.alternativeLinks && deal.alternativeLinks.length > 0
                  ? deal.alternativeLinks
                  : deal.bookingUrl
                    ? [{ label: 'مشاهده در سایت فروشنده', url: deal.bookingUrl }]
                    : [];

              return (
                <article
                  key={deal.id}
                  className={`rounded-[var(--r)] p-4 shadow-[var(--sh-sm)] flex flex-col justify-between gap-3 ${st.card}`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-black text-[var(--ink)]">
                        <Plane className="w-4 h-4 shrink-0" />
                        <span>{deal.routeTitleFa}</span>
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10.5px] font-black whitespace-nowrap ${st.badge}`}
                      >
                        {deal.discountPercent > 0
                          ? `${formatFaNumber(deal.discountPercent, 0)}٪ ارزان‌تر`
                          : deal.foundPriceToman
                            ? 'نرخ ثبت‌شده'
                            : 'جست‌وجوی دستی'}
                      </span>
                    </div>

                    <div className="pt-1 space-y-0.5">
                      <div className="text-lg font-black text-[var(--ink)] tabular-nums">
                        {deal.foundPriceToman
                          ? `${formatFaNumber(Math.round(deal.foundPriceToman), 0)} تومان`
                          : 'درج‌نشده در تابلو'}
                      </div>
                      {iqdApprox && (
                        <div className="text-[11px] font-bold text-[var(--ink-2)] tabular-nums">
                          ≈ {formatFaNumber(iqdApprox, 0)} دینار عراق
                        </div>
                      )}
                      {deal.normalDailyPriceToman && (
                        <div className="text-[11px] text-[var(--ink-3)] tabular-nums flex items-center gap-1">
                          <TrendingDown className="w-3 h-3" />
                          <span>
                            میانگین بررسی‌های اخیر: {formatFaNumber(Math.round(deal.normalDailyPriceToman), 0)} تومان
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="text-[11px] text-[var(--ink-2)] leading-relaxed border-t border-[var(--line-soft)] pt-2">
                      <div>
                        <strong>منبع:</strong> {deal.airlineOrProvider}
                      </div>
                      <div>
                        <strong>وضعیت:</strong> {deal.dateHint}
                      </div>
                      {!compact && <p className="mt-1">{deal.aiNoteFa}</p>}
                    </div>
                  </div>

                  {links.length > 0 && (
                    <div className="space-y-1.5">
                      <a
                        href={links[0].url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="jk-btn !min-h-[34px] !text-xs w-full justify-center"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>بررسی در {links[0].label}</span>
                      </a>
                      {!compact && links.length > 1 && (
                        <div className="flex flex-wrap gap-1.5">
                          {links.slice(1).map((alt) => (
                            <a
                              key={alt.url}
                              href={alt.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex-1 min-w-[78px] text-center rounded border border-[var(--edge)] bg-[var(--paper-2)] px-2 py-1 text-[11px] font-bold text-[var(--ink-2)] hover:text-[var(--ink)] hover:border-[var(--ink)]"
                            >
                              {alt.label}
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {!compact && data.sources && data.sources.length > 0 && (
            <div className="jk-card p-4 space-y-2">
              <div className="text-xs font-extrabold text-[var(--ink)]">
                سامانه‌های مستقیم مقایسه و خرید بلیط نجف:
              </div>
              <div className="flex flex-wrap gap-2">
                {data.sources.map((s) => (
                  <a
                    key={s.url}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border border-[var(--edge)] bg-[var(--paper-2)] px-2.5 py-1 text-xs font-bold text-[var(--ink)] hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span className="max-w-[240px] truncate">{s.title || new URL(s.url).hostname}</span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
};
