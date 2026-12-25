import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  Loader2,
  Plane,
  RefreshCw,
  Sparkles,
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
}

export interface FlightDealsResponse {
  ok: boolean;
  deals?: FlightDealItem[];
  summaryFa?: string;
  fetchedAt?: string;
  sources?: Array<{ url: string; title?: string }>;
  cached?: boolean;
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
    label: 'تخفیف عالی — مناسب طلاب',
  },
  yellow: {
    card: 'border-2 border-amber-500 bg-amber-400/15',
    badge: 'bg-amber-400 text-[#111] border-amber-700',
    label: 'ارزان‌تر از نرمال روزانه',
  },
  normal: {
    card: 'border border-[var(--edge)] bg-[var(--surface)]',
    badge: 'bg-[var(--paper-2)] text-[var(--ink-2)] border-[var(--edge)]',
    label: 'نرخ عادی روزانه',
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
  const [filterTier, setFilterTier] = useState<'all' | 'deals'>('all');

  const loadDeals = useCallback(async (force = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/flight-deals${force ? '?refresh=1' : ''}`, {
        cache: 'no-store',
      });
      const json = (await res.json()) as FlightDealsResponse;
      if (!res.ok || !json.ok) {
        setError(json.error || 'خطا در بررسی هوشمند قیمت بلیط‌ها');
        return;
      }
      setData(json);
    } catch {
      setError('ارتباط با سامانه پایش هوشمند بلیط‌های لحظه آخری برقرار نشد.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDeals(false);
  }, [loadDeals]);

  const allDeals = data?.deals ?? [];
  const discountedCount = allDeals.filter((d) => d.tier === 'green' || d.tier === 'yellow').length;
  const visibleDeals =
    filterTier === 'deals'
      ? allDeals.filter((d) => d.tier === 'green' || d.tier === 'yellow')
      : allDeals;

  return (
    <section aria-label="شکارچی هوشمند بلیط‌های لحظه آخری نجف" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="jk-label flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>پایش هوشمند پروازهای ایران ↔ نجف</span>
          </p>
          <h2 className="mt-1 text-[22px] sm:text-[26px] leading-tight font-black tracking-tight">
            بلیط‌های لحظه آخری ارزان‌تر از نرخ عادی روز
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!compact && allDeals.length > 0 && (
            <div className="inline-flex rounded-md border border-[var(--edge)] bg-[var(--paper-2)] p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setFilterTier('all')}
                className={`px-2.5 py-1 rounded cursor-pointer ${
                  filterTier === 'all' ? 'bg-[var(--ink)] text-[var(--paper)]' : 'text-[var(--ink-2)]'
                }`}
              >
                همه ۴ مسیر
              </button>
              <button
                type="button"
                onClick={() => setFilterTier('deals')}
                className={`px-2.5 py-1 rounded cursor-pointer ${
                  filterTier === 'deals' ? 'bg-emerald-600 text-white' : 'text-[var(--ink-2)]'
                }`}
              >
                فقط سبز و زرد ({formatFaNumber(discountedCount)})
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
            <span>به‌روزرسانی هوشمند</span>
          </button>

          {compact && onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('#/tool/62')}
              className="jk-btn jk-btn-primary !min-h-[36px] !px-3 !text-xs"
            >
              <span>نمای کامل و منابع</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Loading State */}
      {loading && !data && (
        <div className="jk-card p-6 flex items-center justify-center gap-3 text-xs font-bold text-[var(--ink-2)]">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>در حال جست‌وجوی وب و مقایسه قیمت بلیط‌های تهران↔نجف و مشهد↔نجف با میانگین روزانه...</span>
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
          {data.summaryFa && (
            <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] px-4 py-2.5 text-xs font-semibold text-[var(--ink-2)] flex flex-wrap items-center justify-between gap-2">
              <span>{data.summaryFa}</span>
              <span className="text-[11px] font-bold text-[var(--ink-3)]">
                سبز: بالای ۱۲٪ ارزان‌تر · زرد: ۴ تا ۱۲٪ ارزان‌تر از میانگین روز
              </span>
            </div>
          )}

          {visibleDeals.length === 0 ? (
            <div className="jk-card p-6 text-center text-xs font-bold text-[var(--ink-2)]">
              در این لحظه پرواز با تخفیف ویژه (سبز یا زرد) گزارش نشده است؛ می‌توانید همه ۴ مسیر را مشاهده کنید.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {visibleDeals.map((deal) => {
                const st = TIER_STYLES[deal.tier];
                const iqdApprox =
                  deal.foundPriceToman && iqdToman && iqdToman > 0
                    ? Math.round(deal.foundPriceToman / iqdToman)
                    : null;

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
                            : st.label}
                        </span>
                      </div>

                      <div className="text-[11px] font-extrabold text-[var(--ink-2)]">{st.label}</div>

                      <div className="pt-1 space-y-0.5">
                        <div className="text-lg font-black text-[var(--ink)] tabular-nums">
                          {deal.foundPriceToman
                            ? `${formatFaNumber(Math.round(deal.foundPriceToman), 0)} تومان`
                            : 'نامشخص'}
                        </div>
                        {iqdApprox && (
                          <div className="text-[11px] font-bold text-[var(--ink-2)] tabular-nums">
                            ≈ {formatFaNumber(iqdApprox, 0)} دینار (rates.json)
                          </div>
                        )}
                        {deal.normalDailyPriceToman && (
                          <div className="text-[11px] text-[var(--ink-3)] tabular-nums flex items-center gap-1">
                            <TrendingDown className="w-3 h-3" />
                            <span>
                              میانگین روزانه: {formatFaNumber(Math.round(deal.normalDailyPriceToman), 0)} تومان
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="text-[11px] text-[var(--ink-2)] leading-relaxed border-t border-[var(--line-soft)] pt-2">
                        <div>
                          <strong>مرجع:</strong> {deal.airlineOrProvider}
                        </div>
                        <div>
                          <strong>بازه:</strong> {deal.dateHint}
                        </div>
                        {!compact && <p className="mt-1">{deal.aiNoteFa}</p>}
                      </div>
                    </div>

                    {deal.bookingUrl && (
                      <a
                        href={deal.bookingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="jk-btn !min-h-[34px] !text-xs w-full justify-center"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>بررسی در سایت فروشنده</span>
                      </a>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {!compact && data.sources && data.sources.length > 0 && (
            <div className="jk-card p-4 space-y-2">
              <div className="text-xs font-extrabold text-[var(--ink)]">
                منابع بررسی‌شده توسط هوش مصنوعی در وب:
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
                    <span className="max-w-[220px] truncate">{s.title || new URL(s.url).hostname}</span>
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
