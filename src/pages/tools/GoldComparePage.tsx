import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  RefreshCw,
  Scale,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import { resolveFxRates } from '../../lib/fxEngine';
import {
  convertIraqIranGold,
  IRAN_SAYRAFI_MITHQAL_GRAMS,
  IRAQI_MITHQAL_GRAMS,
  type GoldCurrency,
  type GoldKarat,
  type GoldWeightUnit,
} from '../../lib/iraqV3Extras';
import { evaluateRateFreshness } from '../../lib/rateFreshness';
import { formatFaNumber, parseLocalizedNumber } from '../../lib/text';
import type { LoadedDataset, ManualRates } from '../../types/data';

interface GoldComparePageProps {
  dataset: LoadedDataset;
  manualRates: ManualRates;
  onRatesSynced?: (raw: Record<string, unknown>) => void;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onBack: () => void;
}

interface LiveGoldResponse {
  ok: boolean;
  iran18kGramToman?: number | null;
  iranMesghalToman?: number | null;
  iranEmamiCoinToman?: number | null;
  globalGoldOunceUsd?: number | null;
  iraq21kGramEstimatedIqd?: number | null;
  iraq21kMithqalIqd?: number | null;
  iraqGoldEstimateBasis?: string;
  iraqParallelIqdPer100Usd?: number | null;
  summaryFa?: string;
  updatedAt?: string;
  updatedAtTime?: string;
  fetchedAt?: string;
  storedAt?: string;
  servedAt?: string;
  freshness?: string;
  sources?: Array<{ url: string; title?: string }>;
  cached?: boolean;
  refreshed?: boolean;
  cooldownRemainingSec?: number;
  stale?: boolean;
  isSeedFallback?: boolean;
  staleNoticeFa?: string | null;
  refreshErrorFa?: string | null;
  confidence?: string;
  error?: string;
}

const fmtToman = (n: number) => `${formatFaNumber(Math.round(n), 0)} تومان`;

export const GoldComparePage: React.FC<GoldComparePageProps> = ({
  dataset,
  manualRates,
  onRatesSynced,
  isBookmarked,
  onToggleBookmark,
  onBack,
}) => {
  const { showToast } = useToast();

  const resolvedFx = useMemo(
    () => resolveFxRates(dataset.rates, manualRates),
    [dataset.rates, manualRates]
  );
  const freshness = useMemo(() => evaluateRateFreshness(dataset.rates), [dataset.rates]);

  const iqdToman = resolvedFx.iqdToman?.rate ?? null;
  const usdToman = resolvedFx.usdToman?.rate ?? null;
  const usdToIqd = resolvedFx.usdToIqd?.rate ?? null;
  const fileGold = dataset.rates?.gold;

  const [amountStr, setAmountStr] = useState('1');
  const [unit, setUnit] = useState<GoldWeightUnit>('iraqi_mithqal');
  const [karat, setKarat] = useState<GoldKarat>(21);
  const [unitPriceStr, setUnitPriceStr] = useState(() =>
    fileGold?.iraq21kMithqalEstimatedIqd
      ? String(Math.round(fileGold.iraq21kMithqalEstimatedIqd))
      : ''
  );
  const [priceCurrency, setPriceCurrency] = useState<GoldCurrency>('IQD');
  const [iran18kGramStr, setIran18kGramStr] = useState(() =>
    fileGold?.tehran18kGramToman ? String(Math.round(fileGold.tehran18kGramToman)) : ''
  );

  useEffect(() => {
    if (!iran18kGramStr && fileGold?.tehran18kGramToman) {
      setIran18kGramStr(String(Math.round(fileGold.tehran18kGramToman)));
    }
    if (!unitPriceStr && fileGold?.iraq21kMithqalEstimatedIqd && unit === 'iraqi_mithqal' && karat === 21 && priceCurrency === 'IQD') {
      setUnitPriceStr(String(Math.round(fileGold.iraq21kMithqalEstimatedIqd)));
    }
  }, [fileGold, iran18kGramStr, unitPriceStr, unit, karat, priceCurrency]);

  // Live gold fetch state (single unified /api/gold-live?refresh=1 endpoint)
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [liveInfo, setLiveInfo] = useState<LiveGoldResponse | null>(null);

  const amount = parseLocalizedNumber(amountStr) ?? 0;
  const unitPrice = parseLocalizedNumber(unitPriceStr);
  const iran18kGramToman = parseLocalizedNumber(iran18kGramStr);

  const result = useMemo(
    () =>
      convertIraqIranGold({
        amount,
        unit,
        karat,
        unitPrice,
        priceCurrency,
        iqdToman,
        usdToman,
        usdToIqd,
        iran18kGramToman,
      }),
    [amount, unit, karat, unitPrice, priceCurrency, iqdToman, usdToman, usdToIqd, iran18kGramToman]
  );

  const fetchLiveGold = async (forceRefresh = true) => {
    setLiveLoading(true);
    setLiveError(null);
    try {
      const res = await fetch(`/api/gold-live${forceRefresh ? '?refresh=1' : ''}`, {
        cache: 'no-store',
      });
      const data = (await res.json()) as LiveGoldResponse & Record<string, unknown>;
      if (!res.ok || !data.ok) {
        setLiveError(data.error || 'خطا در استعلام زنده قیمت طلای تهران');
        return;
      }
      setLiveInfo(data);
      onRatesSynced?.(data);
      if (data.iran18kGramToman) {
        setIran18kGramStr(String(Math.round(data.iran18kGramToman)));
      }
      if (data.iraq21kMithqalIqd && unit === 'iraqi_mithqal' && karat === 21 && priceCurrency === 'IQD') {
        setUnitPriceStr(String(Math.round(data.iraq21kMithqalIqd)));
      }
      if (data.refreshErrorFa) {
        setLiveError(data.refreshErrorFa);
      } else if (data.refreshed) {
        showToast('نرخ جدید طلا و ارز با موفقیت دریافت و اعمال شد');
      } else if (data.cooldownRemainingSec && data.cooldownRemainingSec > 0) {
        showToast(`آخرین نرخ زنده هم‌اکنون فعال است (استعلام بعدی تا ${Math.ceil(data.cooldownRemainingSec / 60)} دقیقه دیگر)`);
      } else {
        showToast('آخرین نرخ ثبت‌شده روی سرور بارگذاری شد');
      }
    } catch {
      setLiveError('ارتباط با سرویس استعلام طلا برقرار نشد. می‌توانید نرخ تهران را دستی وارد کنید.');
    } finally {
      setLiveLoading(false);
    }
  };

  const applyPreset = (
    nextAmount: string,
    nextUnit: GoldWeightUnit,
    nextKarat: GoldKarat,
    nextCurrency: GoldCurrency
  ) => {
    setAmountStr(nextAmount);
    setUnit(nextUnit);
    setKarat(nextKarat);
    setPriceCurrency(nextCurrency);
  };

  const copySummary = async () => {
    const unitLabel =
      unit === 'iraqi_mithqal'
        ? 'مثقال عراقی (۵ گرم)'
        : unit === 'sayrafi_mithqal'
          ? 'مثقال صیرفی ایران (۴٫۶۰۸ گرم)'
          : 'گرم';
    const lines = [
      `گزارش تبدیل و مقایسه طلا — عراقیار`,
      `مقدار: ${formatFaNumber(amount, 3)} ${unitLabel} با عیار ${formatFaNumber(karat)}`,
      `وزن خالص (۲۴ عیار): ${formatFaNumber(result.pure24kGrams, 3)} گرم`,
      `معادل طلای ۱۸ عیار ایران: ${formatFaNumber(result.equivalent18kGrams, 3)} گرم (${formatFaNumber(result.equivalentSayrafiMithqal18k, 3)} مثقال صیرفی)`,
      `معادل طلای ۲۱ عیار عراق: ${formatFaNumber(result.equivalent21kGrams, 3)} گرم (${formatFaNumber(result.equivalentIraqiMithqal21k, 3)} مثقال عراقی)`,
    ];
    if (result.totalPriceToman !== null) {
      lines.push(`ارزش تومانی (نرخ روز): ${fmtToman(result.totalPriceToman)}`);
    }
    if (result.implied18kGramToman !== null) {
      lines.push(`قیمت تمام‌شده هر گرم معادل ۱۸ عیار: ${fmtToman(result.implied18kGramToman)}`);
    }
    if (result.diffVsIranToman !== null) {
      lines.push(
        `اختلاف نسبت به نرخ تهران: ${result.diffVsIranToman > 0 ? '+' : ''}${fmtToman(result.diffVsIranToman)} (${result.diffVsIranPct !== null ? `${result.diffVsIranPct > 0 ? '+' : ''}${formatFaNumber(result.diffVsIranPct, 1)}٪` : ''})`
      );
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      showToast('گزارش تبدیل طلا کپی شد');
    } catch {
      showToast('امکان کپی خودکار در این مرورگر نیست');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="مقایسه زنده طلای ۲۱ عیار عراق ↔ ۱۸ عیار تهران"
        subtitle="تبدیل دقیق مثقال ۵ گرمی و عیار ۲۱ عراق به گرم و مثقال ۱۸ عیار ایران با مقایسه مستقیم با نرخ روز تهران و دینار"
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      {/* Daily Gold & Coin Reference Bar */}
      <div className="jk-card p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-sm font-black text-[var(--ink)]">
              <Globe className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span>نرخ طلای تهران، اونس جهانی و برآورد ۲۱ عیار عراق</span>
            </div>
            <p className="text-xs text-[var(--ink-2)] tabular-nums">
              دینار ایران: {iqdToman ? formatFaNumber(iqdToman, 1) : '—'} تومان
              {usdToIqd ? ` · ۱۰۰ دلار بازار عراق: ${formatFaNumber(usdToIqd * 100, 0)} دینار` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={liveLoading}
              onClick={() => void fetchLiveGold(true)}
              className="jk-btn jk-btn-gold !min-h-[40px] !px-4 !text-xs"
            >
              {liveLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              <span>{liveLoading ? 'در حال استعلام...' : 'استعلام نرخ جدید'}</span>
            </button>
          </div>
        </div>

        {/* Honest Staleness / Seed Banner */}
        {freshness.detailFa && (
          <div className="rounded-lg border border-amber-500/45 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{freshness.detailFa}</span>
          </div>
        )}

        {/* Daily Gold Snapshot */}
        {fileGold && (
          <div
            className={`rounded-[var(--r)] border p-3 space-y-1.5 text-xs ${
              freshness.stale
                ? 'border-amber-500/40 bg-amber-500/5'
                : 'border-emerald-600/30 bg-emerald-500/5'
            }`}
          >
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <span
                className={`inline-flex items-center gap-1.5 font-extrabold ${
                  freshness.stale
                    ? 'text-amber-800 dark:text-amber-300'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {freshness.stale ? (
                  <AlertTriangle className="w-3.5 h-3.5" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                {freshness.badgeFa}:
              </span>
              {fileGold.tehran18kGramToman && (
                <span className="font-bold text-[var(--ink)] tabular-nums">
                  گرم ۱۸ عیار تهران: <strong>{fmtToman(fileGold.tehran18kGramToman)}</strong>
                </span>
              )}
              {fileGold.tehranMesghalToman && (
                <span className="font-bold text-[var(--ink)] tabular-nums">
                  مثقال تهران: <strong>{fmtToman(fileGold.tehranMesghalToman)}</strong>
                </span>
              )}
              {fileGold.tehranEmamiCoinToman && (
                <span className="font-bold text-[var(--ink)] tabular-nums">
                  سکه امامی: <strong>{fmtToman(fileGold.tehranEmamiCoinToman)}</strong>
                </span>
              )}
              {fileGold.globalOunceUsd && (
                <span className="font-bold text-[var(--ink)] tabular-nums">
                  اونس جهانی: <strong>{formatFaNumber(fileGold.globalOunceUsd, 2)} دلار</strong>
                </span>
              )}
              {fileGold.iraq21kMithqalEstimatedIqd && (
                <span className="font-bold text-[var(--ink)] tabular-nums">
                  مثقال ۲۱ عراق{' '}
                  <span className="rounded border border-amber-500/40 bg-amber-500/10 px-1 py-0.5 text-[10px] font-bold text-amber-900 dark:text-amber-200">
                    تخمینی بدون اجرت
                  </span>
                  : <strong>{formatFaNumber(fileGold.iraq21kMithqalEstimatedIqd, 0)} دینار</strong>
                </span>
              )}
            </div>
            {(fileGold.updatedAt || fileGold.updatedAtTime) && (
              <div className="text-[11px] font-semibold text-[var(--ink-3)] tabular-nums">
                زمان واقعی نرخ: {fileGold.updatedAt || '—'}
                {fileGold.updatedAtTime ? ` ساعت ${fileGold.updatedAtTime}` : ''}
              </div>
            )}
          </div>
        )}

        {liveError && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-700 dark:text-rose-300">
            {liveError}
          </div>
        )}

        {liveInfo?.ok && (
          <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-3 space-y-2 text-xs">
            {liveInfo.stale && (
              <div className="rounded-md border border-amber-500/50 bg-amber-500/10 px-2.5 py-1.5 text-[11.5px] font-bold text-amber-800 dark:text-amber-300">
                {liveInfo.staleNoticeFa ||
                  'ارتباط زنده موقتاً برقرار نشد؛ آخرین نرخ معتبر ذخیره‌شده نمایش داده می‌شود.'}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <span className="inline-flex items-center gap-1.5 font-extrabold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {liveInfo.stale ? 'آخرین نرخ معتبر ذخیره‌شده:' : 'نرخ دریافتی:'}
              </span>
              {liveInfo.iran18kGramToman && (
                <span className="font-bold text-[var(--ink)] tabular-nums">
                  گرم ۱۸ عیار تهران: <strong>{fmtToman(liveInfo.iran18kGramToman)}</strong>
                </span>
              )}
              {liveInfo.iranMesghalToman && (
                <span className="font-bold text-[var(--ink)] tabular-nums">
                  مثقال تهران: <strong>{fmtToman(liveInfo.iranMesghalToman)}</strong>
                </span>
              )}
              {liveInfo.iraq21kMithqalIqd && (
                <span className="font-bold text-[var(--ink)] tabular-nums">
                  برآورد مثقال ۲۱ عراق: <strong>{formatFaNumber(liveInfo.iraq21kMithqalIqd, 0)} دینار</strong>
                </span>
              )}
              {liveInfo.fetchedAt && (
                <span className="text-[11px] font-semibold text-[var(--ink-3)] tabular-nums">
                  زمان بررسی: {new Date(liveInfo.fetchedAt).toLocaleString('fa-IR')}
                </span>
              )}
            </div>
            {liveInfo.summaryFa && <p className="text-[var(--ink-2)]">{liveInfo.summaryFa}</p>}
            {liveInfo.sources && liveInfo.sources.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-[11px] font-bold text-[var(--ink-3)]">منبع:</span>
                {liveInfo.sources.slice(0, 4).map((s) => (
                  <a
                    key={s.url}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded border border-[var(--edge)] bg-[var(--surface)] px-2 py-0.5 text-[11px] font-bold text-[var(--ink)] hover:underline"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span className="max-w-[200px] truncate">{s.title || new URL(s.url).hostname}</span>
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Quick Presets */}
      <div className="jk-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[var(--ink)]">
            <Sparkles className="w-4 h-4 text-[var(--ink)]" />
            الگوهای سریع بازار عراق و ایران
          </div>
          <span className="text-[11px] font-bold text-[var(--ink-2)]">
            نرخ مبنا: هر دینار {iqdToman ? formatFaNumber(iqdToman, 1) : '—'} تومان
            {dataset.rates?.updatedAt ? ` (${dataset.rates.updatedAt})` : ''}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => applyPreset('1', 'iraqi_mithqal', 21, 'IQD')}
            className="jk-chip !min-h-[36px] !text-xs"
          >
            ۱ مثقال عراقی ۲۱ عیار (۵ گرم)
          </button>
          <button
            type="button"
            onClick={() => applyPreset('1', 'gram', 21, 'IQD')}
            className="jk-chip !min-h-[36px] !text-xs"
          >
            ۱ گرم ۲۱ عیار بازار نجف
          </button>
          <button
            type="button"
            onClick={() => applyPreset('1', 'sayrafi_mithqal', 18, 'TOMAN')}
            className="jk-chip !min-h-[36px] !text-xs"
          >
            ۱ مثقال صیرفی ۱۸ عیار ایران (۴٫۶۰۸ گرم)
          </button>
          <button
            type="button"
            onClick={() => applyPreset('10', 'gram', 18, 'TOMAN')}
            className="jk-chip !min-h-[36px] !text-xs"
          >
            ۱۰ گرم طلای ۱۸ عیار ایران
          </button>
        </div>
      </div>

      {/* Inputs + Output Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 jk-card p-5 space-y-4">
          <h2 className="text-sm font-black text-[var(--ink)] flex items-center gap-2">
            <Scale className="w-4 h-4" />
            مشخصات طلای ورودی
          </h2>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-extrabold text-[var(--ink)] mb-1">مقدار</label>
              <input
                type="text"
                inputMode="decimal"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                dir="ltr"
                className="jk-field w-full min-h-[42px] px-3 text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-[var(--ink)] mb-1">واحد وزن</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as GoldWeightUnit)}
                className="jk-field w-full min-h-[42px] px-3 text-xs font-bold cursor-pointer"
              >
                <option value="iraqi_mithqal">مثقال عراقی (۵ گرم)</option>
                <option value="gram">گرم</option>
                <option value="sayrafi_mithqal">مثقال صیرفی ایران (۴٫۶۰۸ گرم)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-extrabold text-[var(--ink)] mb-1.5">عیار طلا</label>
            <div className="grid grid-cols-4 gap-2">
              {([18, 21, 22, 24] as GoldKarat[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKarat(k)}
                  className={`rounded-xl border py-2 text-xs font-black transition cursor-pointer ${
                    karat === k
                      ? 'bg-[var(--ink)] text-[var(--paper)] border-[var(--ink)]'
                      : 'bg-[var(--surface)] text-[var(--ink)] border-[var(--edge)] hover:bg-[var(--paper-2)]'
                  }`}
                >
                  عیار {formatFaNumber(k)}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="block text-xs font-extrabold text-[var(--ink)] mb-1">
                قیمت هر واحد در عراق/بازار (شامل یا بدون اجرت)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={unitPriceStr}
                onChange={(e) => setUnitPriceStr(e.target.value)}
                dir="ltr"
                placeholder="مثلاً 680000"
                className="jk-field w-full min-h-[42px] px-3 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold text-[var(--ink)] mb-1">ارز قیمت</label>
              <select
                value={priceCurrency}
                onChange={(e) => setPriceCurrency(e.target.value as GoldCurrency)}
                className="jk-field w-full min-h-[42px] px-2.5 text-xs font-bold cursor-pointer"
              >
                <option value="IQD">دینار عراق</option>
                <option value="TOMAN">تومان</option>
                <option value="USD">دلار</option>
              </select>
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--line-soft)]">
            <label className="block text-xs font-extrabold text-[var(--ink)] mb-1">
              نرخ روز هر گرم ۱۸ عیار تهران (تومان)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={iran18kGramStr}
              onChange={(e) => setIran18kGramStr(e.target.value)}
              dir="ltr"
              placeholder="با دکمه بالا خودکار پر می‌شود یا دستی وارد کنید"
              className="jk-field w-full min-h-[42px] px-3 text-sm font-bold"
            />
            <p className="mt-1 text-[11px] text-[var(--ink-2)]">
              پس از ورود نرخ تهران، اختلاف حسابی مشخص می‌شود؛ اجرت، مالیات، هزینه تبدیل ارز و شرایط خرید و فروش مجدد ممکن است نتیجه واقعی را تغییر دهند.
            </p>
          </div>
        </div>

        {/* Results Panel */}
        <div className="lg:col-span-7 space-y-4">
          {/* Verdict Banner when Tehran rate is entered */}
          {result.diffVsIranToman !== null && result.iranEquivalentTotalToman !== null && (
            <div
              className={`jk-card p-4 sm:p-5 border-2 ${
                result.diffVsIranToman <= 0
                  ? 'border-emerald-600 bg-emerald-500/10'
                  : 'border-rose-600 bg-rose-500/10'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm sm:text-base font-black text-[var(--ink)]">
                    {result.diffVsIranToman <= 0 ? (
                      <TrendingDown className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                    ) : (
                      <TrendingUp className="w-5 h-5 text-rose-700 dark:text-rose-400" />
                    )}
                    <span>
                      {result.diffVsIranToman <= 0
                        ? 'با ارقام واردشده، قیمت معادل طلای عراق کمتر از نرخ مرجع تهران است'
                        : 'با ارقام واردشده، قیمت معادل طلای عراق بیشتر از نرخ مرجع تهران است'}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ink-2)] leading-relaxed">
                    همین مقدار طلای خالص پس از تبدیل عیار ۲۱ به ۱۸ در تهران{' '}
                    <strong className="text-[var(--ink)] tabular-nums">
                      {fmtToman(result.iranEquivalentTotalToman)}
                    </strong>{' '}
                    می‌ارزد و اختلاف آن{' '}
                    <strong className="text-[var(--ink)] tabular-nums">
                      {fmtToman(Math.abs(result.diffVsIranToman))} (
                      {result.diffVsIranPct !== null
                        ? `${formatFaNumber(Math.abs(result.diffVsIranPct), 1)}٪`
                        : '—'}
                      )
                    </strong>{' '}
                    است.
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="jk-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-black text-[var(--ink)]">نتیجه تبدیل وزن و عیار</h2>
              <button
                type="button"
                onClick={copySummary}
                className="jk-btn !min-h-[36px] !px-3 !text-xs"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>کپی گزارش</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-3">
                <div className="text-[11px] font-bold text-[var(--ink-2)]">وزن خام</div>
                <div className="mt-1 text-base font-black text-[var(--ink)] tabular-nums">
                  {formatFaNumber(result.gramsRaw, 3)} <span className="text-xs font-bold">گرم</span>
                </div>
              </div>
              <div className="rounded-[var(--r)] border border-[var(--edge-strong)] bg-[var(--yellow)]/35 p-3">
                <div className="text-[11px] font-bold text-[var(--ink)]/80">خالص ۲۴ عیار</div>
                <div className="mt-1 text-base font-black text-[var(--ink)] tabular-nums">
                  {formatFaNumber(result.pure24kGrams, 3)} <span className="text-xs font-bold">گرم</span>
                </div>
              </div>
              <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-3">
                <div className="text-[11px] font-bold text-[var(--ink-2)]">معادل ۱۸ عیار ایران</div>
                <div className="mt-1 text-base font-black text-[var(--ink)] tabular-nums">
                  {formatFaNumber(result.equivalent18kGrams, 3)} <span className="text-xs font-bold">گرم</span>
                </div>
                <div className="text-[10px] text-[var(--ink-2)] mt-0.5 tabular-nums">
                  {formatFaNumber(result.equivalentSayrafiMithqal18k, 3)} مثقال صیرفی
                </div>
              </div>
              <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-3">
                <div className="text-[11px] font-bold text-[var(--ink-2)]">معادل ۲۱ عیار عراق</div>
                <div className="mt-1 text-base font-black text-[var(--ink)] tabular-nums">
                  {formatFaNumber(result.equivalent21kGrams, 3)} <span className="text-xs font-bold">گرم</span>
                </div>
                <div className="text-[10px] text-[var(--ink-2)] mt-0.5 tabular-nums">
                  {formatFaNumber(result.equivalentIraqiMithqal21k, 3)} مثقال عراقی
                </div>
              </div>
            </div>

            {result.totalPriceToman !== null && (
              <div className="rounded-[var(--r-lg)] border border-[var(--edge)] bg-[var(--paper-2)] p-4 space-y-2.5">
                <div className="text-xs font-extrabold text-[var(--ink-2)]">برآورد ریالی و ارزی</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <div className="text-[11px] text-[var(--ink-2)]">ارزش کل (تومان)</div>
                    <div className="text-lg font-black text-[var(--ink)] tabular-nums">
                      {fmtToman(result.totalPriceToman)}
                    </div>
                  </div>
                  {result.totalPriceIqd !== null && (
                    <div>
                      <div className="text-[11px] text-[var(--ink-2)]">معادل دینار عراق</div>
                      <div className="text-base font-black text-[var(--ink)] tabular-nums">
                        {formatFaNumber(result.totalPriceIqd, 0)} دینار
                      </div>
                    </div>
                  )}
                  {result.totalPriceUsd !== null && (
                    <div>
                      <div className="text-[11px] text-[var(--ink-2)]">معادل دلار</div>
                      <div className="text-base font-black text-[var(--ink)] tabular-nums">
                        {formatFaNumber(result.totalPriceUsd, 2)} دلار
                      </div>
                    </div>
                  )}
                </div>

                {result.implied18kGramToman !== null && (
                  <div className="pt-2.5 border-t border-[var(--line-soft)] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[var(--ink-2)]">
                      قیمت تمام‌شده هر گرم معادل ۱۸ عیار (با نرخ روز):
                    </span>
                    <span className="font-black text-[var(--ink)] tabular-nums">
                      {fmtToman(result.implied18kGramToman)}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="jk-card p-4 text-xs text-[var(--ink-2)] leading-6 space-y-1">
            <div className="font-extrabold text-[var(--ink)]">نکات مهم بازار طلای عراق و ایران</div>
            <p>
              • در بازار عراق (نجف، کربلا، بغداد) معیار رایج، <strong>مثقال عراقی برابر با {formatFaNumber(IRAQI_MITHQAL_GRAMS, 0)} گرم</strong> و عیار معمول طلای زینتی <strong>۲۱ عیار</strong> (خلوص ۸۷٫۵٪) است.
            </p>
            <p>
              • در بازار ایران، طلای زینتی معمولاً <strong>۱۸ عیار</strong> (خلوص ۷۵٪) و مثقال صیرفی برابر با <strong>{formatFaNumber(IRAN_SAYRAFI_MITHQAL_GRAMS, 3)} گرم</strong> است؛ بنابراین هر ۱ گرم طلای ۲۱ عیار معادل ۱٫۱۶۷ گرم طلای ۱۸ عیار است.
            </p>
            <p>
              • هنگام خرید حضوری در عراق، حتماً پیش از پرداخت، «اجرت ساخت» (صیاغة) را جدا از نرخ خام مثقال بپرسید و رسید ممهور طلافروشی را نگه دارید.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
