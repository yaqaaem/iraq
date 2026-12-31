import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Bell,
  CloudSun,
  Download,
  ExternalLink,
  Plus,
  RefreshCw,
  ShoppingCart,
  Trash2,
  Wifi,
  Wind,
  Zap,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import { CITIES } from '../../data/catalog';
import { getEffectiveFxNumbers } from '../../lib/fxEngine';
import { formatFaNumber, parseLocalizedNumber } from '../../lib/text';
import {
  GENERATOR_DISTRICT_SAMPLES,
  HOME_INTERNET_OPTIONS,
  IRAQ_APPLIANCES,
  IRAQ_ONLINE_SHOPS,
} from '../../lib/v5Data';
import {
  compareTelecomBundles,
  compareTransferMethods,
  estimateApplianceAmperes,
  evaluatePriceAlerts,
  summarizeLedger,
  type LedgerTransaction,
  type PriceAlertRule,
} from '../../lib/v5Engines';
import type { CityId, LoadedDataset, ManualRates } from '../../types/data';

export type EconomyUtilityToolId = 4 | 50 | 51 | 53 | 83 | 84 | 86;

interface EconomyAndUtilitySuitePageProps {
  toolId: EconomyUtilityToolId;
  city: CityId;
  dataset: LoadedDataset;
  manualRates: ManualRates;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onNavigate: (route: string) => void;
  onBack: () => void;
}

interface WeatherApiPayload {
  ok: boolean;
  city: string;
  cityLabel: string;
  temperatureC: number | null;
  apparentTempC: number | null;
  humidityPct: number | null;
  windKmh: number | null;
  pm10: number | null;
  pm25: number | null;
  dustUgM3: number | null;
  aqi: number | null;
  dustLevel: 'normal' | 'moderate' | 'severe' | 'heat';
  advisoryFa: string;
  forecast: Array<{ date: string; maxC: number | null; minC: number | null }>;
  source: string;
  fetchedAt: string;
  stale?: boolean;
  staleNoticeFa?: string;
}

interface LocalUtilityBill {
  id: string;
  month: string;
  kind: 'مولّده' | 'برق وطنی' | 'اینترنت' | 'آب/گاز';
  amountIqd: number;
  note: string;
}

const BILLS_KEY = 'iraqyar_utility_bills_v5';
const LEDGER_KEY = 'iraqyar_ledger_v5';
const ALERTS_KEY = 'iraqyar_price_alerts_v5';

export const EconomyAndUtilitySuitePage: React.FC<EconomyAndUtilitySuitePageProps> = ({
  toolId,
  city,
  dataset,
  manualRates,
  isBookmarked,
  onToggleBookmark,
  onNavigate,
  onBack,
}) => {
  const { showToast } = useToast();

  const fxNums = useMemo(
    () => getEffectiveFxNumbers(dataset.rates, manualRates),
    [dataset.rates, manualRates]
  );
  const iqdToman = fxNums.iqdToman ?? 186.3;
  const usdToman = fxNums.usdToman ?? 289710;
  const eurToman = fxNums.eurToman ?? 311220;

  // Tool #4: Legal Money Transfer
  const [transferAmountStr, setTransferAmountStr] = useState('50000000');
  const [transferCur, setTransferCur] = useState<'TOMAN' | 'IQD' | 'USD'>('TOMAN');
  const [transferDir, setTransferDir] = useState<'ir_to_iq' | 'iq_to_ir'>('ir_to_iq');
  const transferResults = useMemo(
    () =>
      compareTransferMethods({
        amount: parseLocalizedNumber(transferAmountStr) ?? 0,
        currency: transferCur,
        direction: transferDir,
        iqdToman,
        usdToman,
        usdToIqd: fxNums.usdToIqd ?? undefined,
      }),
    [transferAmountStr, transferCur, transferDir, iqdToman, usdToman, fxNums.usdToIqd]
  );

  // Tool #50: Telecom + Home Internet
  const [telecomTab, setTelecomTab] = useState<'mobile' | 'home'>('mobile');
  const [opFilter, setOpFilter] = useState<'all' | 'Zain' | 'Asiacell' | 'Korek' | 'IranRoaming'>('all');
  const [minGb, setMinGb] = useState(0);
  const telecomRows = useMemo(
    () => compareTelecomBundles(iqdToman, opFilter, minGb),
    [iqdToman, opFilter, minGb]
  );

  // Tool #51: Live Weather & Dust AQI
  const [weatherCity, setWeatherCity] = useState<CityId>(city);
  const [weatherData, setWeatherData] = useState<WeatherApiPayload | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState('');

  const loadWeather = useCallback(async (targetCity: CityId, force = false) => {
    setWeatherLoading(true);
    setWeatherError('');
    try {
      const res = await fetch(
        `./api/weather-aqi?city=${encodeURIComponent(targetCity)}${force ? '&refresh=1' : ''}`
      );
      const data = (await res.json()) as WeatherApiPayload & { error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'خطا در دریافت وضعیت هوا');
      }
      setWeatherData(data);
    } catch (err) {
      setWeatherError(
        err instanceof Error ? err.message : 'دریافت زنده هواشناسی ناموفق بود؛ اتصال اینترنت را بررسی کنید.'
      );
    } finally {
      setWeatherLoading(false);
    }
  }, []);

  useEffect(() => {
    if (toolId === 51) {
      void loadWeather(weatherCity, false);
    }
  }, [toolId, weatherCity, loadWeather]);

  // Tool #53: Appliance Ampere Estimator + Neighborhood Generator Rates + Utility Bills Ledger
  const [ampQtys, setAmpQtys] = useState<Record<string, number>>({
    air_cooler: 1,
    fridge: 1,
    lighting_tv: 1,
    fan: 2,
  });
  const [ampRateIqd, setAmpRateIqd] = useState('12000');
  const [subscribedAmps, setSubscribedAmps] = useState('6');
  const [bills, setBills] = useState<LocalUtilityBill[]>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(BILLS_KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  });
  const [billKind, setBillKind] = useState<LocalUtilityBill['kind']>('مولّده');
  const [billAmt, setBillAmt] = useState('');
  const [billNote, setBillNote] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(BILLS_KEY, JSON.stringify(bills));
    } catch {
      // ignore
    }
  }, [bills]);

  const ampResult = useMemo(
    () =>
      estimateApplianceAmperes(
        ampQtys,
        parseLocalizedNumber(ampRateIqd) ?? 12000,
        iqdToman,
        parseLocalizedNumber(subscribedAmps) ?? undefined
      ),
    [ampQtys, ampRateIqd, iqdToman, subscribedAmps]
  );

  // Tool #83: Household & Talabeh Multi-Currency Ledger
  const [ledgerMode, setLedgerMode] = useState<'all' | 'household' | 'talabeh'>('all');
  const [transactions, setTransactions] = useState<LedgerTransaction[]>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(LEDGER_KEY) || 'null');
      if (Array.isArray(raw)) return raw;
    } catch {
      // ignore
    }
    const today = new Date().toISOString().slice(0, 10);
    return [
      { id: 't-1', date: today, kind: 'income', profile: 'talabeh', category: 'شهریه / درآمد', title: 'شهریه ماهانه نمونه', amount: 300000, currency: 'IQD' },
      { id: 't-2', date: today, kind: 'expense', profile: 'household', category: 'اجاره و مسکن', title: 'سهم اجاره ماهانه', amount: 350000, currency: 'IQD' },
      { id: 't-3', date: today, kind: 'expense', profile: 'talabeh', category: 'کتاب و پژوهش', title: 'خرید کتاب درسی نجف', amount: 25000, currency: 'IQD' },
    ];
  });
  const [txKind, setTxKind] = useState<'expense' | 'income'>('expense');
  const [txProfile, setTxProfile] = useState<'household' | 'talabeh'>('household');
  const [txCategory, setTxCategory] = useState('خواربار و منزل');
  const [txTitle, setTxTitle] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txCurrency, setTxCurrency] = useState<'IQD' | 'TOMAN' | 'USD'>('IQD');

  useEffect(() => {
    try {
      localStorage.setItem(LEDGER_KEY, JSON.stringify(transactions));
    } catch {
      // ignore
    }
  }, [transactions]);

  const ledgerSummary = useMemo(
    () => summarizeLedger(transactions, iqdToman, usdToman, undefined, ledgerMode),
    [transactions, iqdToman, usdToman, ledgerMode]
  );

  const exportLedgerCsv = () => {
    const header = 'date,kind,profile,category,title,amount,currency\n';
    const body = transactions
      .map(
        (t) =>
          `${t.date},${t.kind},${t.profile},"${t.category.replace(/"/g, '""')}","${t.title.replace(/"/g, '""')}",${t.amount},${t.currency}`
      )
      .join('\n');
    const blob = new Blob([`\uFEFF${header}${body}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'iraqyar-ledger.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('فایل CSV دفتر هزینه دانلود شد.');
  };

  // Tool #84: Personal Currency, Gold & Flight Threshold Alerts
  const [alerts, setAlerts] = useState<PriceAlertRule[]>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(ALERTS_KEY) || 'null');
      if (Array.isArray(raw)) return raw;
    } catch {
      // ignore
    }
    return [
      { id: 'al-1', asset: 'IQD', condition: 'below', targetValue: 185, label: 'دینار ارزان‌تر از ۱۸۵ تومان', enabled: true },
      { id: 'al-2', asset: 'FLIGHT_THR_NJF', condition: 'below', targetValue: 8500000, label: 'بلیط تهران–نجف زیر ۸٫۵ میلیون', enabled: true },
    ];
  });
  const [newAlertAsset, setNewAlertAsset] = useState<PriceAlertRule['asset']>('IQD');
  const [newAlertCond, setNewAlertCond] = useState<'below' | 'above'>('below');
  const [newAlertTarget, setNewAlertTarget] = useState('');
  const [liveGold18k, setLiveGold18k] = useState<number | null>(null);
  const [liveFlightMin, setLiveFlightMin] = useState<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(ALERTS_KEY, JSON.stringify(alerts));
    } catch {
      // ignore
    }
  }, [alerts]);

  useEffect(() => {
    if (toolId !== 84) return;
    fetch('./api/gold-live')
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok && typeof d.iran18kGramToman === 'number') setLiveGold18k(d.iran18kGramToman);
      })
      .catch(() => {});
    fetch('./api/flight-deals')
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok && Array.isArray(d.deals)) {
          const thr = d.deals.find((x: { routeCode: string }) => x.routeCode === 'THR-NJF');
          if (typeof thr?.foundPriceToman === 'number') setLiveFlightMin(thr.foundPriceToman);
        }
      })
      .catch(() => {});
  }, [toolId]);

  const evaluatedAlerts = useMemo(
    () =>
      evaluatePriceAlerts(alerts, {
        IQD: iqdToman,
        USD: usdToman,
        EUR: eurToman,
        GOLD18K: liveGold18k,
        FLIGHT_THR_NJF: liveFlightMin,
      }),
    [alerts, iqdToman, usdToman, eurToman, liveGold18k, liveFlightMin]
  );

  const requestBrowserNotification = async () => {
    if (typeof Notification === 'undefined') {
      showToast('مرورگر شما از اعلان سیستمی پشتیبانی نمی‌کند.');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      showToast('اعلان مرورگر فعال شد؛ هنگام رسیدن نرخ به آستانه به شما اطلاع داده می‌شود.');
    } else {
      showToast('اجازه اعلان مرورگر داده نشد.');
    }
  };

  const titles: Record<EconomyUtilityToolId, { title: string; subtitle: string }> = {
    4: {
      title: 'مقایسه‌گر روش‌ها و کارمزد انتقال قانونی پول (ایران ↔ عراق)',
      subtitle: 'برآورد مبلغ خالص دریافتی در صرافی مجاز، حمل نقدی مجاز، کارت عراقی و تهاتر آشنایان با نکات قانونی.',
    },
    50: {
      title: 'مقایسه بسته‌های اینترنت، سیم‌کارت، رومینگ و اینترنت خانگی عراق',
      subtitle: 'مقایسه هزینه هر گیگابایت در زین، آسیاسل، کورک و رومینگ + راهنمای فیبر نوری (FTTH) و اینترنت خانگی.',
    },
    51: {
      title: 'پایشگر زنده آب‌وهوا، گرما و گردوغبار (AQI) شهرهای عراق',
      subtitle: 'دمای لحظه‌ای، شاخص گردوغبار و ذرات معلق (PM10/PM2.5) همراه با هشدار سفر و پیش‌بینی سه‌روزه.',
    },
    53: {
      title: 'برآورد آمپر وسایل برقی، رصد نرخ مولّده محله‌ها و دفتر قبوض',
      subtitle: 'محاسبه آمپر مصرفی وسایل خانه، مقایسه نرخ محله‌ها و ثبت محلی قبوض ماهانه مولّده و برق.',
    },
    83: {
      title: 'دفتر هزینه خانوار چندارزی و بودجه تخصصی طلاب نجف',
      subtitle: 'ثبت دخل و خرج روزانه به دینار، تومان و دلار با تفکیک بودجه خانوار و طلبه، گزارش درصدی و خروجی CSV.',
    },
    84: {
      title: 'هشدار شخصی نرخ ارز، طلا و بلیط نجف',
      subtitle: 'تعریف آستانه و بررسی با داده موجود هنگام استفاده؛ اعلان پس‌زمینه یا دسترسی به نرخ زنده تضمین نیست.',
    },
    86: {
      title: 'راهنمای خرید آنلاین در عراق و بررسی اصالت فروشگاه‌ها',
      subtitle: 'معرفی فروشگاه‌های اینترنتی و روش بررسی اعتبار، شرایط تحویل و پرداخت؛ معرفی به معنی تأیید فروشگاه نیست.',
    },
  };

  const head = titles[toolId];

  return (
    <div className="space-y-5">
      <PageHeader
        title={head.title}
        subtitle={head.subtitle}
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      {/* TOOL #4: LEGAL MONEY TRANSFER COMPARATOR */}
      {toolId === 4 && (
        <div className="space-y-5">
          <section className="jk-card p-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">مبلغ مورد انتقال</label>
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={transferAmountStr}
                onChange={(e) => setTransferAmountStr(e.target.value)}
                className="jk-field w-full min-h-[42px] px-3 text-sm font-bold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">واحد مبلغ</label>
              <select
                value={transferCur}
                onChange={(e) => setTransferCur(e.target.value as 'TOMAN' | 'IQD' | 'USD')}
                className="jk-field w-full min-h-[42px] px-3 text-sm font-bold"
              >
                <option value="TOMAN">تومان</option>
                <option value="IQD">دینار عراق</option>
                <option value="USD">دلار آمریکا</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">مسیر انتقال</label>
              <select
                value={transferDir}
                onChange={(e) => setTransferDir(e.target.value as 'ir_to_iq' | 'iq_to_ir')}
                className="jk-field w-full min-h-[42px] px-3 text-sm font-bold"
              >
                <option value="ir_to_iq">ایران به عراق</option>
                <option value="iq_to_ir">عراق به ایران</option>
              </select>
            </div>
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {transferResults.map((res) => (
              <div
                key={res.id}
                className={`jk-card p-4 space-y-3 ${
                  res.isBestNet ? 'border-2 border-emerald-600 bg-emerald-500/5' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-black flex items-center gap-1.5">
                    <ArrowRightLeft className="size-4 text-[var(--accent)] shrink-0" />
                    <span>{res.name}</span>
                  </h3>
                  <span className="rounded bg-[var(--paper-2)] border border-[var(--edge)] px-2 py-0.5 text-[11px] font-bold shrink-0">
                    اسپرد برآوردی {formatFaNumber(res.effectiveSpreadPct, 1)}٪
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                  <div className="rounded-xl bg-[var(--paper-2)] p-2.5">
                    <div className="text-[var(--ink-3)]">خالص دریافتی (دینار)</div>
                    <div className="text-base font-black mt-0.5">{formatFaNumber(res.netReceivedIqd)} دینار</div>
                  </div>
                  <div className="rounded-xl bg-[var(--paper-2)] p-2.5">
                    <div className="text-[var(--ink-3)]">برآورد هزینه/اختلاف نرخ</div>
                    <div className="text-base font-black text-rose-700 dark:text-rose-400 mt-0.5">
                      {formatFaNumber(res.effectiveFeeToman)} تومان
                    </div>
                  </div>
                </div>
                <div className="text-xs text-[var(--ink-2)]">
                  <strong>سرعت:</strong> {res.speedLabel}
                </div>
                <div className="rounded-lg border border-amber-600/35 bg-amber-500/10 p-2.5 text-[11.5px] leading-relaxed">
                  {res.legalNote}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TOOL #50: TELECOM BUNDLES + ROAMING + HOME INTERNET */}
      {toolId === 50 && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTelecomTab('mobile')}
              className={`jk-chip !min-h-[40px] ${telecomTab === 'mobile' ? 'jk-chip-on' : ''}`}
            >
              مقایسه بسته‌های سیم‌کارت و رومینگ
            </button>
            <button
              type="button"
              onClick={() => setTelecomTab('home')}
              className={`jk-chip !min-h-[40px] ${telecomTab === 'home' ? 'jk-chip-on' : ''}`}
            >
              <Wifi className="size-3.5" />
              <span>راهنمای اینترنت خانگی (FTTH / برجی / 4G)</span>
            </button>
          </div>

          {telecomTab === 'mobile' ? (
            <div className="space-y-4">
              <div className="jk-card p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'همه اپراتورها' },
                      { id: 'Zain', label: 'زین عراق' },
                      { id: 'Asiacell', label: 'آسیاسل' },
                      { id: 'Korek', label: 'کورک' },
                      { id: 'IranRoaming', label: 'رومینگ ایران' },
                    ] as const
                  ).map((op) => (
                    <button
                      key={op.id}
                      type="button"
                      onClick={() => setOpFilter(op.id)}
                      className={`jk-chip !min-h-[34px] !text-xs ${opFilter === op.id ? 'jk-chip-on' : ''}`}
                    >
                      {op.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <label className="font-bold">حداقل حجم (گیگ):</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    dir="ltr"
                    value={minGb}
                    onChange={(e) => setMinGb(Math.max(0, Number(e.target.value) || 0))}
                    className="jk-field w-20 min-h-[34px] px-2 text-center font-bold tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {telecomRows.map((b) => (
                  <div
                    key={b.id}
                    className={`jk-card p-4 space-y-2.5 ${
                      b.isBestPerGb ? 'border-2 border-emerald-600 bg-emerald-500/5' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-black">{b.operatorFa} — {b.title}</span>
                      {b.isBestPerGb && (
                        <span className="rounded bg-emerald-600 px-2 py-0.5 text-[10.5px] font-black text-white">
                          کمترین نرخ هر گیگ
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                      <div className="rounded-lg bg-[var(--paper-2)] p-2">
                        <div className="text-[var(--ink-3)]">حجم / اعتبار</div>
                        <div className="font-black mt-0.5">{formatFaNumber(b.dataGb)} گیگ · {formatFaNumber(b.validityDays)} روز</div>
                      </div>
                      <div className="rounded-lg bg-[var(--paper-2)] p-2">
                        <div className="text-[var(--ink-3)]">هزینه بسته</div>
                        <div className="font-black mt-0.5">{formatFaNumber(b.priceIqd)} د</div>
                        <div className="text-[10.5px] text-[var(--ink-3)]">≈ {formatFaNumber(b.priceToman)} ت</div>
                      </div>
                      <div className="rounded-lg bg-[var(--paper-2)] p-2">
                        <div className="text-[var(--ink-3)]">هر گیگابایت</div>
                        <div className="font-black mt-0.5">{formatFaNumber(b.iqdPerGb)} د</div>
                      </div>
                    </div>
                    <div className="text-xs font-bold text-[var(--ink-2)]">مسیر استعلام و خرید: {b.activationHint}</div>
                    <p className="text-[11.5px] text-[var(--ink-3)] leading-relaxed">{b.note}</p>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onNavigate('#/tool/49')}
                className="jk-btn !min-h-[38px] !text-xs"
              >
                مشاهده کدهای USSD و شارژ سریع زین، آسیاسل و کورک ←
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {HOME_INTERNET_OPTIONS.map((opt) => (
                <div key={opt.id} className="jk-card p-4 space-y-3 flex flex-col justify-between">
                  <div className="space-y-2">
                    <h3 className="text-sm font-black">{opt.type}</h3>
                    <div className="text-xs text-[var(--ink-2)]"><strong>ارائه‌دهندگان:</strong> {opt.providers}</div>
                    <div className="text-xs text-[var(--ink-2)]"><strong>سرعت معمول:</strong> {opt.speedRange}</div>
                    <div className="text-xs text-[var(--ink-2)]"><strong>هزینه ماهانه:</strong> {opt.monthlyIqdRange}</div>
                    <p className="text-xs text-[var(--ink-3)] leading-relaxed">{opt.setupNote}</p>
                  </div>
                  <div className="rounded-xl bg-[var(--paper-2)] border border-[var(--edge)] p-2.5 text-xs">
                    <div className="font-bold text-[var(--ink-3)] mb-1">جمله عربی برای پرس‌وجو از صاحب‌خانه/نماینده:</div>
                    <div className="font-bold leading-relaxed">{opt.arabicQuestion}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TOOL #51: LIVE WEATHER & DUST AQI */}
      {toolId === 51 && (
        <div className="space-y-5">
          <div className="jk-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {CITIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setWeatherCity(c)}
                  className={`jk-chip !min-h-[38px] !text-xs ${weatherCity === c ? 'jk-chip-on' : ''}`}
                >
                  {c}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={weatherLoading}
              onClick={() => void loadWeather(weatherCity, true)}
              className="jk-btn jk-btn-gold !min-h-[38px] !text-xs"
            >
              <RefreshCw className={`size-3.5 ${weatherLoading ? 'animate-spin' : ''}`} />
              <span>به‌روزرسانی زنده</span>
            </button>
          </div>

          {weatherError && (
            <div className="jk-card p-4 border-amber-600/40 bg-amber-500/10 text-xs space-y-1">
              <div className="font-black">دریافت لحظه‌ای ممکن نشد: {weatherError}</div>
              <p className="text-[var(--ink-2)]">
                توصیه فصلی عراق: در ماه‌های گرم (خرداد تا شهریور) دمای نجف و کربلا اغلب بالای ۴۵ درجه است و هنگام وزش بادهای غربی احتمال گردوغبار (عاصفة ترابية) بالاست.
              </p>
            </div>
          )}

          {weatherData && (
            <div className="space-y-4">
              <div
                className={`jk-card p-4 border-2 flex items-start gap-3 ${
                  weatherData.dustLevel === 'severe'
                    ? 'border-rose-600 bg-rose-500/10'
                    : weatherData.dustLevel === 'moderate' || weatherData.dustLevel === 'heat'
                    ? 'border-amber-600 bg-amber-500/10'
                    : 'border-emerald-600 bg-emerald-500/10'
                }`}
              >
                <Wind className="size-5 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="text-sm font-black">وضعیت سفر و سلامت هوای {weatherData.cityLabel}</div>
                  <p className="text-xs leading-relaxed">{weatherData.advisoryFa}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                <div className="jk-card p-4">
                  <div className="text-xs text-[var(--ink-3)] flex items-center gap-1">
                    <CloudSun className="size-3.5" />
                    <span>دمای فعلی</span>
                  </div>
                  <div className="text-2xl font-black mt-1">
                    {weatherData.temperatureC !== null ? `${formatFaNumber(weatherData.temperatureC, 1)}°C` : 'نامشخص'}
                  </div>
                  {weatherData.apparentTempC !== null && (
                    <div className="text-[11px] text-[var(--ink-2)]">دمای حسی: {formatFaNumber(weatherData.apparentTempC, 1)}°</div>
                  )}
                </div>
                <div className="jk-card p-4">
                  <div className="text-xs text-[var(--ink-3)]">شاخص کیفیت هوا (AQI)</div>
                  <div className="text-2xl font-black mt-1">
                    {weatherData.aqi !== null ? formatFaNumber(weatherData.aqi) : 'نامشخص'}
                  </div>
                  <div className="text-[11px] text-[var(--ink-2)]">
                    PM10: {weatherData.pm10 !== null ? formatFaNumber(weatherData.pm10, 1) : '—'}
                  </div>
                </div>
                <div className="jk-card p-4">
                  <div className="text-xs text-[var(--ink-3)]">غلظت گردوغبار (Dust)</div>
                  <div className="text-2xl font-black mt-1">
                    {weatherData.dustUgM3 !== null ? formatFaNumber(weatherData.dustUgM3, 0) : 'نامشخص'}
                  </div>
                  <div className="text-[11px] text-[var(--ink-2)]">میکروگرم بر مترمکعب</div>
                </div>
                <div className="jk-card p-4">
                  <div className="text-xs text-[var(--ink-3)]">باد و رطوبت</div>
                  <div className="text-xl font-black mt-1">
                    {weatherData.windKmh !== null ? `${formatFaNumber(weatherData.windKmh, 0)} کم/س` : '—'}
                  </div>
                  <div className="text-[11px] text-[var(--ink-2)]">
                    رطوبت: {weatherData.humidityPct !== null ? `${formatFaNumber(weatherData.humidityPct)}٪` : '—'}
                  </div>
                </div>
              </div>

              {weatherData.forecast.length > 0 && (
                <div className="jk-card p-4 space-y-2">
                  <div className="text-xs font-black">پیش‌بینی ۳ روز آینده ({weatherData.cityLabel})</div>
                  <div className="grid grid-cols-3 gap-2.5 text-xs tabular-nums">
                    {weatherData.forecast.map((f) => (
                      <div key={f.date} className="rounded-xl bg-[var(--paper-2)] border border-[var(--edge)] p-2.5">
                        <div className="font-mono text-[11px] text-[var(--ink-3)]" dir="ltr">{f.date}</div>
                        <div className="font-black mt-1">
                          بیشینه: {f.maxC !== null ? `${formatFaNumber(f.maxC, 0)}°` : '—'} / کمینه: {f.minC !== null ? `${formatFaNumber(f.minC, 0)}°` : '—'}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="text-[11px] text-[var(--ink-3)]">منبع: {weatherData.source}</div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TOOL #53: APPLIANCE AMPERE ESTIMATOR + GENERATOR RATES + BILLS LEDGER */}
      {toolId === 53 && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] gap-5 items-start">
            <section className="jk-card p-4 sm:p-5 space-y-3">
              <h2 className="text-sm font-black flex items-center gap-2">
                <Zap className="size-4 text-[var(--accent)]" />
                <span>انتخاب وسایل روشن هم‌زمان روی خط مولّده</span>
              </h2>
              <div className="divide-y divide-[var(--line-soft)]">
                {IRAQ_APPLIANCES.map((app) => {
                  const qty = ampQtys[app.id] || 0;
                  return (
                    <div key={app.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-black">{app.name}</div>
                        <div className="text-[11px] text-[var(--ink-3)]">
                          {app.arabicName} · ≈ {formatFaNumber(app.typicalAmps220v, 1)} آمپر · {app.note}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setAmpQtys((p) => ({ ...p, [app.id]: Math.max(0, (p[app.id] || 0) - 1) }))
                          }
                          className="jk-btn !min-h-[34px] !w-[34px] !p-0"
                        >
                          -
                        </button>
                        <span className="w-7 text-center text-xs font-black tabular-nums">{formatFaNumber(qty)}</span>
                        <button
                          type="button"
                          onClick={() => setAmpQtys((p) => ({ ...p, [app.id]: (p[app.id] || 0) + 1 }))}
                          className="jk-btn !min-h-[34px] !w-[34px] !p-0"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <aside className="jk-card-ink p-5 space-y-4">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-[#c6d8d2] mb-1">نرخ هر آمپر محله (دینار)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={ampRateIqd}
                    onChange={(e) => setAmpRateIqd(e.target.value)}
                    className="w-full rounded-lg bg-white/10 border border-white/20 px-2.5 py-2 text-sm font-bold text-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#c6d8d2] mb-1">آمپر اشتراک فعلی شما</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={subscribedAmps}
                    onChange={(e) => setSubscribedAmps(e.target.value)}
                    className="w-full rounded-lg bg-white/10 border border-white/20 px-2.5 py-2 text-sm font-bold text-white tabular-nums"
                  />
                </div>
              </div>

              <div className="space-y-1 tabular-nums">
                <div className="text-xs text-[#c6d8d2]">مجموع جریان مصرفی هم‌زمان</div>
                <div className="text-3xl font-black text-[#ffe48f]">
                  {formatFaNumber(ampResult.runningAmps, 1)} آمپر
                </div>
                <div className="text-xs text-[#7bf3de]">
                  ظرفیت پیشنهادی ایمن (با حاشیه ۱۵٪): {formatFaNumber(ampResult.recommendedBreakerAmps)} آمپر
                </div>
              </div>

              {ampResult.overloadWarning && (
                <div className="rounded-xl border border-rose-400/50 bg-rose-500/20 p-3 text-xs text-rose-100 flex items-start gap-2">
                  <AlertTriangle className="size-4 shrink-0 mt-0.5" />
                  <span>
                    بار انتخابی از اشتراک فعلی ({formatFaNumber(Number(subscribedAmps) || 0)} آمپر) بیشتر است و باعث قطع فیوز جوزه مولّده می‌شود.
                  </span>
                </div>
              )}

              <div className="rounded-xl bg-white/8 p-3 text-xs space-y-1 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-[#c6d8d2]">برآورد قبض ماهانه مولّده:</span>
                  <strong className="text-white">{formatFaNumber(ampResult.monthlyGeneratorIqd)} دینار</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#c6d8d2]">معادل تومان:</span>
                  <strong className="text-[#ffe48f]">{formatFaNumber(ampResult.monthlyGeneratorToman)} تومان</strong>
                </div>
              </div>
            </aside>
          </div>

          {/* Neighborhood Generator Rates Reference */}
          <section className="jk-card p-5 space-y-3">
            <h3 className="text-sm font-black">رصد بازه نرخ مولّده محله‌ها (برآورد فصلی)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {GENERATOR_DISTRICT_SAMPLES.map((g) => (
                <div key={`${g.city}-${g.district}`} className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 space-y-1">
                  <div className="font-black">{g.city} — {g.district}</div>
                  <div className="tabular-nums">تابستان: {formatFaNumber(g.summerRangeIqd[0])} تا {formatFaNumber(g.summerRangeIqd[1])} د/آمپر</div>
                  <div className="tabular-nums">زمستان: {formatFaNumber(g.winterRangeIqd[0])} تا {formatFaNumber(g.winterRangeIqd[1])} د/آمپر</div>
                  <div className="text-[11px] text-[var(--ink-3)]">{g.serviceType} · {g.note}</div>
                </div>
              ))}
            </div>
          </section>

          {/* Local Monthly Utility Bills Ledger */}
          <section className="jk-card p-5 space-y-3">
            <h3 className="text-sm font-black">دفتر محلی قبوض ماهانه منزل</h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <select
                value={billKind}
                onChange={(e) => setBillKind(e.target.value as LocalUtilityBill['kind'])}
                className="jk-field min-h-[40px] px-2.5 text-xs font-bold"
              >
                <option value="مولّده">مولّده</option>
                <option value="برق وطنی">برق وطنی</option>
                <option value="اینترنت">اینترنت</option>
                <option value="آب/گاز">آب و گاز</option>
              </select>
              <input
                type="text"
                dir="ltr"
                value={billAmt}
                onChange={(e) => setBillAmt(e.target.value)}
                placeholder="مبلغ به دینار (مثلاً 75000)"
                className="jk-field min-h-[40px] px-3 text-xs font-bold tabular-nums"
              />
              <input
                type="text"
                value={billNote}
                onChange={(e) => setBillNote(e.target.value)}
                placeholder="توضیح (مثلاً خرداد ۶ آمپر)"
                className="jk-field min-h-[40px] px-3 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  const val = parseLocalizedNumber(billAmt);
                  if (!val || val <= 0) {
                    showToast('مبلغ معتبر وارد کنید.');
                    return;
                  }
                  setBills((prev) => [
                    {
                      id: `b-${Date.now()}`,
                      month: new Date().toISOString().slice(0, 7),
                      kind: billKind,
                      amountIqd: val,
                      note: billNote.trim() || billKind,
                    },
                    ...prev,
                  ]);
                  setBillAmt('');
                  setBillNote('');
                }}
                className="jk-btn jk-btn-primary !min-h-[40px] !text-xs"
              >
                <Plus className="size-3.5" />
                <span>ثبت قبض</span>
              </button>
            </div>
            {bills.length > 0 && (
              <div className="divide-y divide-[var(--line-soft)] pt-2">
                {bills.map((b) => (
                  <div key={b.id} className="py-2 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-black">{b.kind}</span> — {b.note}{' '}
                      <span className="text-[var(--ink-3)] font-mono" dir="ltr">({b.month})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-black tabular-nums">{formatFaNumber(b.amountIqd)} دینار</span>
                      <button
                        type="button"
                        onClick={() => setBills((p) => p.filter((x) => x.id !== b.id))}
                        aria-label="حذف قبض"
                        className="text-rose-700 p-1 cursor-pointer"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TOOL #83: HOUSEHOLD & TALABEH MULTI-CURRENCY LEDGER */}
      {toolId === 83 && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              {(
                [
                  { id: 'all', label: 'کل دفترچه' },
                  { id: 'household', label: 'حالت خانوار' },
                  { id: 'talabeh', label: 'حالت طلبه و شهریه' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setLedgerMode(m.id)}
                  className={`jk-chip !min-h-[36px] !text-xs ${ledgerMode === m.id ? 'jk-chip-on' : ''}`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <button type="button" onClick={exportLedgerCsv} className="jk-btn jk-btn-gold !min-h-[36px] !text-xs">
              <Download className="size-3.5" />
              <span>خروجی اکسل (CSV)</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
            <div className="jk-card p-4">
              <div className="text-xs text-[var(--ink-3)]">جمع درآمد / شهریه</div>
              <div className="text-xl font-black text-emerald-700 dark:text-emerald-400 mt-1">
                {formatFaNumber(ledgerSummary.totalIncomeToman)} تومان
              </div>
            </div>
            <div className="jk-card p-4">
              <div className="text-xs text-[var(--ink-3)]">جمع هزینه‌ها</div>
              <div className="text-xl font-black text-rose-700 dark:text-rose-400 mt-1">
                {formatFaNumber(ledgerSummary.totalExpenseToman)} تومان
              </div>
              <div className="text-[11px] text-[var(--ink-3)]">
                ≈ {formatFaNumber(ledgerSummary.totalExpenseIqd)} دینار
              </div>
            </div>
            <div className="jk-card p-4">
              <div className="text-xs text-[var(--ink-3)]">تراز خالص</div>
              <div className="text-xl font-black mt-1">{formatFaNumber(ledgerSummary.balanceToman)} تومان</div>
            </div>
          </div>

          <section className="jk-card p-5 space-y-3">
            <h2 className="text-sm font-black">ثبت تراکنش جدید (ذخیره کاملاً محلی روی دستگاه شما)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-6 gap-2.5">
              <select
                value={txKind}
                onChange={(e) => setTxKind(e.target.value as 'expense' | 'income')}
                className="jk-field min-h-[40px] px-2 text-xs font-bold"
              >
                <option value="expense">هزینه</option>
                <option value="income">درآمد / شهریه</option>
              </select>
              <select
                value={txProfile}
                onChange={(e) => setTxProfile(e.target.value as 'household' | 'talabeh')}
                className="jk-field min-h-[40px] px-2 text-xs font-bold"
              >
                <option value="household">خانوار</option>
                <option value="talabeh">طلبه</option>
              </select>
              <select
                value={txCategory}
                onChange={(e) => setTxCategory(e.target.value)}
                className="jk-field min-h-[40px] px-2 text-xs font-bold"
              >
                <option value="اجاره و مسکن">اجاره و مسکن</option>
                <option value="خواربار و منزل">خواربار و منزل</option>
                <option value="مولّده و قبوض">مولّده و قبوض</option>
                <option value="کتاب و پژوهش">کتاب و پژوهش</option>
                <option value="رفت‌وآمد و سفر">رفت‌وآمد و سفر</option>
                <option value="درمان و اقامت">درمان و اقامت</option>
                <option value="شهریه / درآمد">شهریه / درآمد</option>
              </select>
              <input
                type="text"
                value={txTitle}
                onChange={(e) => setTxTitle(e.target.value)}
                placeholder="شرح (مثلاً نان و میوه)"
                className="jk-field min-h-[40px] px-2.5 text-xs"
              />
              <input
                type="text"
                dir="ltr"
                value={txAmount}
                onChange={(e) => setTxAmount(e.target.value)}
                placeholder="مبلغ"
                className="jk-field min-h-[40px] px-2.5 text-xs font-bold tabular-nums"
              />
              <div className="flex gap-1.5">
                <select
                  value={txCurrency}
                  onChange={(e) => setTxCurrency(e.target.value as 'IQD' | 'TOMAN' | 'USD')}
                  className="jk-field min-h-[40px] px-2 text-xs font-bold"
                >
                  <option value="IQD">دینار</option>
                  <option value="TOMAN">تومان</option>
                  <option value="USD">دلار</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const val = parseLocalizedNumber(txAmount);
                    if (!txTitle.trim() || !val || val <= 0) {
                      showToast('شرح و مبلغ معتبر وارد کنید.');
                      return;
                    }
                    setTransactions((prev) => [
                      {
                        id: `tx-${Date.now()}`,
                        date: new Date().toISOString().slice(0, 10),
                        kind: txKind,
                        profile: txProfile,
                        category: txCategory,
                        title: txTitle.trim(),
                        amount: val,
                        currency: txCurrency,
                      },
                      ...prev,
                    ]);
                    setTxTitle('');
                    setTxAmount('');
                  }}
                  className="jk-btn jk-btn-primary !min-h-[40px] !px-3 !text-xs"
                >
                  <Plus className="size-4" />
                </button>
              </div>
            </div>

            {ledgerSummary.byCategory.length > 0 && (
              <div className="pt-3 border-t border-[var(--line-soft)] space-y-2">
                <div className="text-xs font-black">سهم دسته‌های هزینه:</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs tabular-nums">
                  {ledgerSummary.byCategory.map((c) => (
                    <div key={c.category} className="rounded-lg bg-[var(--paper-2)] p-2.5 flex justify-between">
                      <span className="font-bold">{c.category}</span>
                      <span>
                        {formatFaNumber(c.toman)} ت ({formatFaNumber(c.pct, 1)}٪)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="divide-y divide-[var(--line-soft)] pt-2">
              {transactions
                .filter((t) => ledgerMode === 'all' || t.profile === ledgerMode)
                .map((t) => (
                  <div key={t.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-black">{t.title}</span>{' '}
                      <span className="text-[var(--ink-3)]">({t.category} · {t.profile === 'talabeh' ? 'طلبه' : 'خانوار'})</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-black tabular-nums ${
                          t.kind === 'income' ? 'text-emerald-700 dark:text-emerald-400' : 'text-[var(--ink)]'
                        }`}
                      >
                        {t.kind === 'income' ? '+' : '-'}
                        {formatFaNumber(t.amount)} {t.currency === 'IQD' ? 'دینار' : t.currency === 'USD' ? 'دلار' : 'تومان'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setTransactions((p) => p.filter((x) => x.id !== t.id))}
                        aria-label="حذف تراکنش"
                        className="text-rose-700 p-1 cursor-pointer"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </section>
        </div>
      )}

      {/* TOOL #84: PRICE & FLIGHT THRESHOLD ALERTS */}
      {toolId === 84 && (
        <div className="space-y-5">
          <section className="jk-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-black flex items-center gap-2">
                <Bell className="size-4 text-[var(--accent)]" />
                <span>افزودن هشدار آستانه نرخ (ذخیره محلی)</span>
              </h2>
              <button type="button" onClick={() => void requestBrowserNotification()} className="jk-btn !min-h-[34px] !text-xs">
                فعال‌سازی اعلان مرورگر (اختیاری)
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <select
                value={newAlertAsset}
                onChange={(e) => setNewAlertAsset(e.target.value as PriceAlertRule['asset'])}
                className="jk-field min-h-[40px] px-2.5 text-xs font-bold"
              >
                <option value="IQD">هر دینار عراق (تومان)</option>
                <option value="USD">دلار آمریکا (تومان)</option>
                <option value="EUR">یورو (تومان)</option>
                <option value="GOLD18K">گرم طلای ۱۸ عیار تهران (تومان)</option>
                <option value="FLIGHT_THR_NJF">کف بلیط تهران–نجف (تومان)</option>
              </select>
              <select
                value={newAlertCond}
                onChange={(e) => setNewAlertCond(e.target.value as 'below' | 'above')}
                className="jk-field min-h-[40px] px-2.5 text-xs font-bold"
              >
                <option value="below">کمتر یا مساوی شد</option>
                <option value="above">بیشتر یا مساوی شد</option>
              </select>
              <input
                type="text"
                dir="ltr"
                value={newAlertTarget}
                onChange={(e) => setNewAlertTarget(e.target.value)}
                placeholder="مقدار آستانه (تومان)"
                className="jk-field min-h-[40px] px-3 text-xs font-bold tabular-nums"
              />
              <button
                type="button"
                onClick={() => {
                  const val = parseLocalizedNumber(newAlertTarget);
                  if (!val || val <= 0) {
                    showToast('عدد معتبر برای آستانه وارد کنید.');
                    return;
                  }
                  setAlerts((prev) => [
                    {
                      id: `al-${Date.now()}`,
                      asset: newAlertAsset,
                      condition: newAlertCond,
                      targetValue: val,
                      label: `${newAlertAsset} ${newAlertCond === 'below' ? '≤' : '≥'} ${formatFaNumber(val)}`,
                      enabled: true,
                    },
                    ...prev,
                  ]);
                  setNewAlertTarget('');
                }}
                className="jk-btn jk-btn-gold !min-h-[40px] !text-xs"
              >
                <Plus className="size-3.5" />
                <span>ثبت هشدار</span>
              </button>
            </div>
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {evaluatedAlerts.map((ev) => (
              <div
                key={ev.rule.id}
                className={`jk-card p-4 space-y-2 ${
                  ev.triggered ? 'border-2 border-emerald-600 bg-emerald-500/10' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-black">{ev.rule.label}</span>
                  <button
                    type="button"
                    onClick={() => setAlerts((p) => p.filter((x) => x.id !== ev.rule.id))}
                    aria-label="حذف هشدار"
                    className="text-rose-700 p-1 cursor-pointer"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
                <div className="text-xs tabular-nums flex flex-wrap gap-3 text-[var(--ink-2)]">
                  <span>آستانه: {formatFaNumber(ev.rule.targetValue)} تومان</span>
                  <span>
                    نرخ فعلی: {ev.currentValue !== null ? `${formatFaNumber(ev.currentValue, 1)} تومان` : 'در دسترس نیست'}
                  </span>
                </div>
                <div className="text-xs font-black">
                  {ev.triggered ? (
                    <span className="text-emerald-700 dark:text-emerald-400">✓ شرط هشدار شما هم‌اکنون محقق شده است!</span>
                  ) : (
                    <span className="text-[var(--ink-3)]">در انتظار رسیدن به آستانه هدف</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TOOL #86: IRAQ ONLINE SHOPPING GUIDE */}
      {toolId === 86 && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {IRAQ_ONLINE_SHOPS.map((shop) => (
              <div key={shop.id} className="jk-card p-4 space-y-2.5 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <h3 className="text-sm font-black flex items-center gap-2">
                    <ShoppingCart className="size-4 text-[var(--accent)]" />
                    <span>{shop.name}</span>
                  </h3>
                  <div className="text-xs text-[var(--ink-2)]"><strong>حوزه:</strong> {shop.category}</div>
                  <div className="text-xs text-[var(--ink-2)]"><strong>پرداخت:</strong> {shop.payment}</div>
                  <div className="text-xs text-[var(--ink-2)]"><strong>ارسال:</strong> {shop.delivery}</div>
                  <div className="rounded-lg border border-amber-600/35 bg-amber-500/10 p-2 text-[11.5px]">
                    {shop.caution}
                  </div>
                </div>
                <a
                  href={shop.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="jk-btn !min-h-[36px] !text-xs w-fit"
                >
                  <ExternalLink className="size-3.5" />
                  <span>مشاهده وب‌سایت رسمی</span>
                </a>
              </div>
            ))}
          </div>

          <section className="jk-card p-5 space-y-2 text-xs text-[var(--ink-2)] leading-relaxed">
            <h3 className="text-sm font-black text-[var(--ink)]">چک‌لیست خرید اینترنتی امن در عراق</h3>
            <ul className="list-disc pr-5 space-y-1">
              <li>در خریدهای نخست ترجیحاً گزینه «الدفع عند الاستلام» (پرداخت نقدی هنگام تحویل) را انتخاب کنید.</li>
              <li>نشانی را با ذکر نام محله، نزدیک‌ترین مسجد/مدرسه/تقاطع (أقرب نقطة دالة) و شماره تماس عراقی ثبت کنید.</li>
              <li>در خریدهای دست‌دوم (السوق المفتوح و پیج‌های اینستاگرامی) هرگز پیش از تحویل حضوری بیعانه واریز نکنید.</li>
            </ul>
          </section>
        </div>
      )}
    </div>
  );
};
