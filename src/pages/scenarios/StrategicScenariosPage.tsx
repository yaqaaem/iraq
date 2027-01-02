import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BookOpen,
  Building2,
  Car,
  CheckCircle2,
  Coins,
  Compass,
  ExternalLink,
  FileCheck2,
  HeartHandshake,
  HelpCircle,
  MapPin,
  Plane,
  QrCode,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { ACTIVE_ITEMS, CITIES } from '../../data/catalog';
import { calculateSettlementBudget } from '../../lib/finance';
import { resolveFxRates } from '../../lib/fxEngine';
import { compareLandVsAirTravel } from '../../lib/iraqV4Extras';
import { formatFaNumber } from '../../lib/text';
import {
  GENERATOR_DISTRICT_SAMPLES,
  GROUNDED_FAQS,
  NEIGHBORHOOD_PROFILES,
} from '../../lib/v5Data';
import { answerGroundedQuestion, computeIraqOfficeStatuses } from '../../lib/v5Engines';
import type { AppUserState, CityId, LoadedDataset } from '../../types/data';

export type ScenarioSlug =
  | 'my-iraqyar'
  | 'economy-hub'
  | 'assistant'
  | 'atlas'
  | 'community-hub'
  | 'hawza-hub'
  | 'admin-desk'
  | 'travel-hub';

interface StrategicScenariosPageProps {
  slug: ScenarioSlug;
  userState: AppUserState;
  dataset: LoadedDataset;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onSelectCity: (city: CityId) => void;
  onNavigate: (route: string) => void;
  onBack: () => void;
}

const SCENARIO_TABS: Array<{ slug: ScenarioSlug; title: string; route: string }> = [
  { slug: 'my-iraqyar', title: 'عراقیار من', route: '#/scenario/my-iraqyar' },
  { slug: 'economy-hub', title: 'رصدخانه اقتصادی', route: '#/scenario/economy-hub' },
  { slug: 'assistant', title: 'دستیار مستند و FAQ', route: '#/scenario/assistant' },
  { slug: 'atlas', title: 'اطلس زندگی', route: '#/scenario/atlas' },
  { slug: 'community-hub', title: 'شبکه جامعه', route: '#/scenario/community-hub' },
  { slug: 'hawza-hub', title: 'حوزه‌یار نجف', route: '#/scenario/hawza-hub' },
  { slug: 'admin-desk', title: 'میز اداری', route: '#/scenario/admin-desk' },
  { slug: 'travel-hub', title: 'همراه سفر', route: '#/scenario/travel-hub' },
];

type PersonaKey = 'talabeh' | 'family' | 'traveler' | 'resident';

const PERSONA_STORAGE_KEY = 'iraqyar_persona_v5';

export const StrategicScenariosPage: React.FC<StrategicScenariosPageProps> = ({
  slug,
  userState,
  dataset,
  isBookmarked,
  onToggleBookmark,
  onSelectCity,
  onNavigate,
  onBack,
}) => {
  const resolvedFx = useMemo(
    () => resolveFxRates(dataset.rates, userState.manualRates),
    [dataset.rates, userState.manualRates]
  );
  const iqdToman = resolvedFx.iqdToman?.rate ?? 186.3;
  const usdToman = resolvedFx.usdToman?.rate ?? 289710;
  const eurToman = resolvedFx.eurToman?.rate ?? 311220;
  const usdToIqdRate = resolvedFx.usdToIqd?.rate ?? (usdToman / iqdToman);
  const eurToIqdRate = resolvedFx.eurToIqd?.rate ?? (eurToman / iqdToman);
  const iraqUsdMarketLabel = resolvedFx.usdToIqd?.badgeFa ?? 'متقاطع تخمینی';

  // S1: My IraqYar persona
  const [persona, setPersona] = useState<PersonaKey>(() => {
    try {
      const saved = localStorage.getItem(PERSONA_STORAGE_KEY);
      if (saved === 'talabeh' || saved === 'family' || saved === 'traveler' || saved === 'resident') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'talabeh';
  });

  const handleSelectPersona = (next: PersonaKey) => {
    setPersona(next);
    try {
      localStorage.setItem(PERSONA_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  // S2: Economy hub quick spread simulator
  const [spreadPct, setSpreadPct] = useState(1.5);
  const [simDinar, setSimDinar] = useState(100000);

  // S3: Grounded assistant + FAQ filter
  const [assistantQuery, setAssistantQuery] = useState('');
  const [faqCategory, setFaqCategory] = useState<string>('همه');
  const assistantResult = useMemo(
    () => answerGroundedQuestion(assistantQuery, dataset, userState.city),
    [assistantQuery, dataset, userState.city]
  );

  // S4: Atlas filter
  const [atlasCity, setAtlasCity] = useState<CityId>(userState.city);
  const [atlasFilter, setAtlasFilter] = useState<'all' | 'medical' | 'schools' | 'official' | 'neighborhoods'>('all');

  // S7: Admin Desk case wizard
  const [adminCaseItem, setAdminCaseItem] = useState<number>(24);
  const [adminChecks, setAdminChecks] = useState<Record<string, boolean>>({});

  // S8: Travel Hub quick door-to-door simulator
  const [tripPassengers, setTripPassengers] = useState(1);
  const [tripWeightKg, setTripWeightKg] = useState(25);
  const [tripTicketToman, setTripTicketToman] = useState(9500000);

  const budgetSummary = useMemo(
    () => calculateSettlementBudget(userState.budgetRows, userState.budgetMembers),
    [userState.budgetRows, userState.budgetMembers]
  );

  const officeStatuses = useMemo(() => computeIraqOfficeStatuses(), []);

  const tripComparison = useMemo(
    () =>
      compareLandVsAirTravel({
        passengers: tripPassengers,
        airTicketOneWayToman: tripTicketToman,
        airTransferIqd: 20000,
        freeBaggageKgPerPerson: 20,
        totalLuggageKg: tripWeightKg,
        excessFeePerKgToman: 320000,
        landIranLegToman: 1600000,
        landBorderFeeToman: 600000,
        landIraqLegIqd: 22000,
        landMealsToman: 450000,
        iqdToman,
      }),
    [tripPassengers, tripTicketToman, tripWeightKg, iqdToman]
  );

  const metaBySlug: Record<ScenarioSlug, { title: string; subtitle: string }> = {
    'my-iraqyar': {
      title: 'عراقیار من — میز کار شخصی زندگی در عراق',
      subtitle: 'نمایش یکپارچه شهر فعال، نقش کاربری، یادآور مدارک، بودجه، نشان‌شده‌ها و ابزارهای متناسب با وضعیت شما.',
    },
    'economy-hub': {
      title: 'رصدخانه اقتصادی عراق و ایران',
      subtitle: 'نرخ روز ارزها، اختلاف خرید/فروش صرافی، طلا، رجیستری گوشی، بازه اجاره و نرخ مولّده در یک نما.',
    },
    assistant: {
      title: 'پرسش‌های پرتکرار مستند',
      subtitle: 'پاسخ‌های آماده و راهنماهای مرتبط؛ در نبود تطبیق، منبع اصلی را بررسی کنید.',
    },
    atlas: {
      title: 'اطلس زندگی شهرمحور عراق',
      subtitle: 'مراکز رسمی، مدارس، حوزه‌ها، مراکز درمانی، محله‌ها و وضعیت ساعات کاری به تفکیک شهر با پیوند نقشه.',
    },
    'community-hub': {
      title: 'شبکه جامعه و همیاری ایرانیان عراق',
      subtitle: 'دسترسی متمرکز به هم‌سفری رایگان عتبات و مرزها، مترجم، نیازمندی‌ها، دیوار مهربانی، کتاب‌یار و خدمات فارسی‌زبان.',
    },
    'hawza-hub': {
      title: 'حوزه‌یار نجف — مرکز جامع طلاب',
      subtitle: 'وضعیت دروس، شهریه دفاتر مراجع، اطلاعیه‌ها، کتابخانه‌ها، برنامه‌ریز مباحثه، واژه‌نامه و بودجه طلاب.',
    },
    'admin-desk': {
      title: 'میز خدمات اداری و تصمیم‌یار پرونده',
      subtitle: 'انتخاب شهر و نوع کار اداری برای دریافت مدارک واقعی، چک‌لیست اقدام، نامه عربی و جلد پرونده آماده چاپ.',
    },
    'travel-hub': {
      title: 'همراه سفر ایران ↔ عراق (برنامه‌ریز درب‌به‌درب)',
      subtitle: 'مقایسه مسیر زمینی و هوایی، وضعیت مرزها، پروازهای لحظه‌آخری، کاپوتاژ، بار کتاب و آب‌وهوای مقصد.',
    },
  };

  const activeMeta = metaBySlug[slug];
  const bookmarkedItems = ACTIVE_ITEMS.filter((i) => userState.bookmarks.includes(String(i.id)));
  const pendingNewcomerCount = Math.max(
    0,
    17 - Object.values(userState.newcomerTasks).filter((s) => s === 'done').length
  );

  const selectedGuide =
    dataset.guides?.guides.find((g) => g.itemNumber === adminCaseItem) ?? dataset.guides?.guides[0];

  const personaRecommendations: Record<PersonaKey, Array<{ title: string; route: string; desc: string }>> = {
    talabeh: [
      { title: 'حوزه‌یار نجف (دروس و شهریه)', route: '#/scenario/hawza-hub', desc: 'تابلوی دروس، شهریه و کتابخانه‌ها' },
      { title: 'بودجه تخصصی طلاب و دفتر هزینه', route: '#/tool/83', desc: 'تنظیم دخل و خرج ماهانه چندارزی' },
      { title: 'برنامه‌ریز مباحثه و ارجاع‌ساز', route: '#/tool/22', desc: 'ثبت ساعات مباحثه و منابع درسی' },
      { title: 'واژه‌نامه حوزوی و اداری', route: '#/tool/91', desc: 'اصطلاحات درس، مدرسه و اقامت' },
    ],
    family: [
      { title: 'مسیر جامع خانواده ایرانی در عراق', route: '#/tool/89', desc: 'مدرسه، مسکن، درمان و اقامت همراهان' },
      { title: 'مقایسه مدارس ایرانی و عراقی', route: '#/tool/90', desc: 'پایه، زبان، شهر و مدارک ثبت‌نام' },
      { title: 'مقایسه محله‌ها و بانک اجاره‌بها', route: '#/tool/82', desc: 'بازه اجاره و دسترسی خانوادگی' },
      { title: 'دفتر هزینه خانوار چندارزی', route: '#/tool/83', desc: 'گزارش ماهانه خرج خانه' },
    ],
    traveler: [
      { title: 'همراه سفر ایران↔عراق', route: '#/scenario/travel-hub', desc: 'مقایسه زمینی و هوایی + مرزها' },
      { title: 'پایش بلیط لحظه‌آخری نجف', route: '#/tool/62', desc: 'نرخ مستقیم چارتر و پرتال‌ها' },
      { title: 'تابلوی گذرگاه‌های مرزی', route: '#/tool/40', desc: 'مهران، شلمچه، چذابه و خسروی' },
      { title: 'پایشگر آب‌وهوا و گردوغبار', route: '#/tool/51', desc: 'دما و شاخص گردوغبار مقصد' },
    ],
    resident: [
      { title: 'رصدخانه اقتصادی', route: '#/scenario/economy-hub', desc: 'نرخ ارز، طلا، مولّده و سبد کالا' },
      { title: 'برآورد آمپر، مولّده و دفتر قبوض', route: '#/tool/53', desc: 'کنترل قبض برق و مصرف وسایل' },
      { title: 'یادآور گذرنامه و اقامت', route: '#/tool/39', desc: 'هشدار تاریخ انقضا بدون ذخیره حساس' },
      { title: 'ساعات کاری ادارات و بانک‌ها', route: '#/tool/43', desc: 'وضعیت باز یا بسته بودن مراکز' },
    ],
  };

  const atlasItems = useMemo(() => {
    const dir = (dataset.directory?.items ?? []).filter((d) => d.city === atlasCity);
    return {
      medical: dir.filter((d) => [32, 33, 34, 35].includes(d.itemNumber)),
      schools: dir.filter((d) => [29, 30].includes(d.itemNumber)),
      official: dir.filter((d) => d.itemNumber === 31),
      neighborhoods: NEIGHBORHOOD_PROFILES.filter((n) => n.city === atlasCity),
    };
  }, [dataset.directory, atlasCity]);

  return (
    <div className="space-y-5">
      <PageHeader
        title={activeMeta.title}
        subtitle={activeMeta.subtitle}
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      {/* 8 Strategic Scenario Switcher Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {SCENARIO_TABS.map((t) => (
          <button
            key={t.slug}
            type="button"
            onClick={() => onNavigate(t.route)}
            className={`jk-chip !min-h-[40px] !px-3 whitespace-nowrap ${
              slug === t.slug ? 'jk-chip-on' : ''
            }`}
          >
            {t.title}
          </button>
        ))}
      </div>

      {/* =====================================================================
          SCENARIO 1: MY IRAQYAR (عراقیار من)
         ===================================================================== */}
      {slug === 'my-iraqyar' && (
        <div className="space-y-5">
          <section className="jk-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-black flex items-center gap-2">
                  <UserCheck className="size-4 text-[var(--accent)]" />
                  <span>پروفایل محلی شما (ذخیره فقط روی همین دستگاه)</span>
                </h2>
                <p className="text-xs text-[var(--ink-2)] mt-1">
                  شهر و نقش خود را انتخاب کنید تا ابزارها و یادآورهای متناسب برای شما مرتب شوند.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CITIES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => onSelectCity(c)}
                    className={`jk-chip !min-h-[34px] !text-xs ${userState.city === c ? 'jk-chip-on' : ''}`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(
                [
                  { id: 'talabeh', label: 'طلبه حوزه نجف/کربلا' },
                  { id: 'family', label: 'خانواده ایرانی مقیم' },
                  { id: 'traveler', label: 'زائر و مسافر ایران↔عراق' },
                  { id: 'resident', label: 'مقیم چندساله / شاغل' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectPersona(p.id)}
                  className={`rounded-xl border-2 p-3 text-right text-xs font-black cursor-pointer transition-all ${
                    persona === p.id
                      ? 'border-[var(--edge-strong)] bg-[var(--yellow)]/35 shadow-[var(--sh-sm)]'
                      : 'border-[var(--edge)] bg-[var(--paper-2)] hover:border-[var(--edge-strong)]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </section>

          {/* Personal KPI Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="jk-card p-4 space-y-1">
              <div className="text-xs font-bold text-[var(--ink-3)]">یادآور مدارک ثبت‌شده</div>
              <div className="text-2xl font-black tabular-nums">
                {formatFaNumber(userState.documentReminders.length)} مورد
              </div>
              <button
                type="button"
                onClick={() => onNavigate('#/tool/39')}
                className="text-xs font-extrabold underline cursor-pointer"
              >
                مدیریت گذرنامه و اقامت ←
              </button>
            </div>
            <div className="jk-card p-4 space-y-1">
              <div className="text-xs font-bold text-[var(--ink-3)]">مراحل باقی‌مانده ورود</div>
              <div className="text-2xl font-black tabular-nums">
                {formatFaNumber(pendingNewcomerCount)} گام
              </div>
              <button
                type="button"
                onClick={() => onNavigate('#/newcomer')}
                className="text-xs font-extrabold underline cursor-pointer"
              >
                ادامه چک‌لیست تازه‌وارد ←
              </button>
            </div>
            <div className="jk-card p-4 space-y-1">
              <div className="text-xs font-bold text-[var(--ink-3)]">برآورد خرج ماهانه فعلی</div>
              <div className="text-xl font-black tabular-nums">
                {formatFaNumber(Math.round(budgetSummary.monthlyExpense))} {userState.budgetCurrency}
              </div>
              <button
                type="button"
                onClick={() => onNavigate('#/tool/83')}
                className="text-xs font-extrabold underline cursor-pointer"
              >
                دفتر هزینه و بودجه طلاب ←
              </button>
            </div>
            <div className="jk-card p-4 space-y-1">
              <div className="text-xs font-bold text-[var(--ink-3)]">ابزارهای نشان‌شده</div>
              <div className="text-2xl font-black tabular-nums">
                {formatFaNumber(bookmarkedItems.length)} ابزار
              </div>
              <button
                type="button"
                onClick={() => onNavigate('#/bookmarks')}
                className="text-xs font-extrabold underline cursor-pointer"
              >
                مشاهده نشان‌شده‌ها ←
              </button>
            </div>
          </div>

          {/* Personalized Actions */}
          <section className="jk-card p-5 space-y-3">
            <h3 className="text-sm font-black">مسیر پیشنهادی برای نقش انتخابی شما در {userState.city}</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {personaRecommendations[persona].map((rec) => (
                <button
                  key={rec.route}
                  type="button"
                  onClick={() => onNavigate(rec.route)}
                  className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] hover:border-[var(--edge-strong)] p-3.5 text-right flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div>
                    <div className="text-sm font-black">{rec.title}</div>
                    <div className="text-xs text-[var(--ink-2)] mt-0.5">{rec.desc}</div>
                  </div>
                  <ArrowLeft className="size-4 shrink-0" />
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* =====================================================================
          SCENARIO 2: ECONOMY OBSERVATORY (رصدخانه اقتصادی)
         ===================================================================== */}
      {slug === 'economy-hub' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
            <div className="jk-card p-4 space-y-1">
              <div className="text-xs font-bold text-[var(--ink-3)]">هر ۱٬۰۰۰ دینار (بازار ایران)</div>
              <div className="text-2xl font-black">{formatFaNumber(Math.round(iqdToman * 1000))} تومان</div>
              <div className="text-[11px] text-[var(--ink-2)]">هر ۱ دینار ≈ {formatFaNumber(iqdToman, 1)} تومان</div>
            </div>
            <div className="jk-card p-4 space-y-1">
              <div className="text-xs font-bold text-[var(--ink-3)]">هر ۱۰۰ دلار ({iraqUsdMarketLabel})</div>
              <div className="text-2xl font-black">
                {formatFaNumber(Math.round(usdToIqdRate * 100))} دینار
              </div>
              <div className="text-[11px] text-[var(--ink-2)]">
                هر ۱ دلار ≈ {formatFaNumber(Math.round(usdToIqdRate))} دینار
              </div>
            </div>
            <div className="jk-card p-4 space-y-1">
              <div className="text-xs font-bold text-[var(--ink-3)]">دلار آمریکا (بازار ایران)</div>
              <div className="text-2xl font-black">{formatFaNumber(Math.round(usdToman))} تومان</div>
              <div className="text-[11px] text-[var(--ink-2)]">
                {resolvedFx.divergence.deltaPct !== null
                  ? `اختلاف با نرخ متقاطع تومانی: ${formatFaNumber(Math.abs(resolvedFx.divergence.deltaPct), 1)}٪`
                  : 'نرخ مرجع بازار آزاد تهران'}
              </div>
            </div>
            <div className="jk-card p-4 space-y-1">
              <div className="text-xs font-bold text-[var(--ink-3)]">یورو بازار</div>
              <div className="text-2xl font-black">{formatFaNumber(Math.round(eurToman))} تومان</div>
              <div className="text-[11px] text-[var(--ink-2)]">
                ≈ {formatFaNumber(Math.round(eurToIqdRate))} دینار (بازار عراق)
              </div>
            </div>
          </div>

          {/* Buy/Sell Spread Simulator */}
          <section className="jk-card p-5 space-y-4">
            <h2 className="text-sm font-black flex items-center gap-2">
              <Coins className="size-4 text-[var(--accent)]" />
              <span>برآورد اختلاف نرخ خرید و فروش صرافی (اسپرد)</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">مبلغ به دینار عراقی</label>
                <input
                  type="number"
                  dir="ltr"
                  value={simDinar}
                  onChange={(e) => setSimDinar(Math.max(0, Number(e.target.value) || 0))}
                  className="jk-field w-full min-h-[42px] px-3 text-sm font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">اختلاف خرید/فروش صرافی ({formatFaNumber(spreadPct, 1)}٪)</label>
                <input
                  type="range"
                  min={0.5}
                  max={5}
                  step={0.5}
                  value={spreadPct}
                  onChange={(e) => setSpreadPct(Number(e.target.value))}
                  className="w-full mt-2"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs tabular-nums">
              <div className="rounded-xl bg-[var(--paper-2)] border border-[var(--edge)] p-3">
                <div className="text-[var(--ink-3)]">نرخ میانه بازار</div>
                <div className="text-base font-black mt-1">{formatFaNumber(Math.round(simDinar * iqdToman))} تومان</div>
              </div>
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-600/30 p-3">
                <div className="text-emerald-800 dark:text-emerald-300">برآورد فروش شما به صرافی</div>
                <div className="text-base font-black mt-1">
                  {formatFaNumber(Math.round(simDinar * iqdToman * (1 - spreadPct / 100)))} تومان
                </div>
              </div>
              <div className="rounded-xl bg-amber-500/10 border border-amber-600/30 p-3">
                <div className="text-amber-900 dark:text-amber-300">برآورد خرید از صرافی</div>
                <div className="text-base font-black mt-1">
                  {formatFaNumber(Math.round(simDinar * iqdToman * (1 + spreadPct / 100)))} تومان
                </div>
              </div>
            </div>
          </section>

          {/* Connected Economic Tools */}
          <section className="jk-card p-5 space-y-3">
            <h2 className="text-sm font-black">ابزارهای تخصصی رصدخانه اقتصادی</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[
                { title: 'مبدل چهارارزی و جدول بازار', route: '#/tool/1' },
                { title: 'مقایسه طلای ۲۱ عراق ↔ ۱۸ تهران', route: '#/tool/8' },
                { title: 'محاسبه رجیستری گوشی ۱۴۰۵', route: '#/tool/2' },
                { title: 'مقایسه کارمزد انتقال پول قانونی', route: '#/tool/4' },
                { title: 'سبد قیمت کالا و واحد خرید', route: '#/tool/9' },
                { title: 'بازه اجاره‌بها و مقایسه محله', route: '#/tool/82' },
                { title: 'برآورد آمپر و رصد نرخ مولّده', route: '#/tool/53' },
                { title: 'دفتر هزینه خانوار و طلاب', route: '#/tool/83' },
                { title: 'هشدار شخصی نرخ ارز و پرواز', route: '#/tool/84' },
              ].map((link) => (
                <button
                  key={link.route}
                  type="button"
                  onClick={() => onNavigate(link.route)}
                  className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] hover:border-[var(--edge-strong)] p-3 text-right text-xs font-black flex items-center justify-between cursor-pointer"
                >
                  <span>{link.title}</span>
                  <ArrowLeft className="size-3.5 shrink-0" />
                </button>
              ))}
            </div>
          </section>

          <section className="jk-card p-5 space-y-2">
            <h3 className="text-sm font-black">نمای سریع بازه نرخ مولّده محله‌ها (برآوردی)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              {GENERATOR_DISTRICT_SAMPLES.slice(0, 3).map((g) => (
                <div key={g.district} className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 space-y-1">
                  <div className="font-black">{g.city} — {g.district}</div>
                  <div className="tabular-nums text-[var(--ink-2)]">
                    تابستان: {formatFaNumber(g.summerRangeIqd[0])} تا {formatFaNumber(g.summerRangeIqd[1])} دینار/آمپر
                  </div>
                  <div className="text-[11px] text-[var(--ink-3)]">{g.serviceType}</div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* =====================================================================
          SCENARIO 3: GROUNDED ASSISTANT & FAQ (دستیار هوشمند مستند)
         ===================================================================== */}
      {slug === 'assistant' && (
        <div className="space-y-5">
          <section className="jk-card p-5 space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-600/30 bg-emerald-500/10 p-3 text-xs text-[var(--ink)]">
              <ShieldCheck className="size-4 shrink-0 text-emerald-700 dark:text-emerald-400 mt-0.5" />
              <span>
                این دستیار صرفاً از پایگاه داده بازبینی‌شده عراقیار پاسخ می‌دهد؛ بدون مصرف اینترنت اضافه و بدون تولید عدد، فتوا یا شماره جعلی. اگر منبع کافی وجود نداشته باشد صریحاً اعلام می‌شود.
              </span>
            </div>

            <div className="relative">
              <Search className="size-4 text-[var(--ink-3)] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={assistantQuery}
                onChange={(e) => setAssistantQuery(e.target.value)}
                placeholder="سوال خود را به فارسی یا عربی بنویسید: مثلاً تعرفه رجیستری ۱۴۰۵، بطاقة السكن، مثقال شرعی، فحص..."
                className="jk-field w-full min-h-[48px] pr-10 pl-4 text-sm font-semibold"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {['رجیستری گوشی ۱۴۰۵', 'بطاقة السكن', 'فحص الوافدین', 'مثقال شرعی', 'نرخ دینار', 'شماره اضطراری', 'آی‌پی ایران'].map(
                (sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setAssistantQuery(sample)}
                    className="jk-chip !min-h-[32px] !text-xs"
                  >
                    {sample}
                  </button>
                )
              )}
            </div>

            {assistantQuery.trim().length > 0 && (
              <div
                className={`rounded-2xl border-2 p-4 space-y-3 ${
                  assistantResult.found
                    ? 'border-[var(--edge-strong)] bg-[var(--surface)]'
                    : 'border-amber-600/50 bg-amber-500/10'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-black">
                    <Sparkles className="size-4" />
                    <span>
                      {assistantResult.found ? 'پاسخ مستند از پایگاه داده عراقیار' : 'عدم وجود سند کافی'}
                    </span>
                  </span>
                  <span className="rounded-md border border-[var(--edge)] bg-[var(--paper-2)] px-2 py-0.5 text-[11px] font-bold">
                    منبع: {assistantResult.sourceLabel} ({assistantResult.checkedAtLabel})
                  </span>
                </div>
                <p className="text-sm font-semibold leading-relaxed text-[var(--ink)]">
                  {assistantResult.shortAnswer}
                </p>
                <div className="rounded-xl bg-[var(--paper-2)] p-3 text-xs text-[var(--ink-2)]">
                  <strong>اقدام پیشنهادی بعد: </strong>
                  {assistantResult.nextAction}
                </div>
                {assistantResult.matchedTools.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {assistantResult.matchedTools.map((t) => (
                      <button
                        key={t.route}
                        type="button"
                        onClick={() => onNavigate(t.route)}
                        className="jk-btn jk-btn-gold !min-h-[36px] !text-xs"
                      >
                        <span>{t.title}</span>
                        <ArrowLeft className="size-3.5" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Categorized Grounded FAQs (Brief #39) */}
          <section className="jk-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-black flex items-center gap-2">
                <HelpCircle className="size-4 text-[var(--accent)]" />
                <span>بانک پرسش‌های پرتکرار مستند</span>
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {['همه', 'ارز و رجیستری', 'اقامت و اداری', 'حوزه و تحصیل', 'سفر و مرز', 'زندگی و درمان'].map(
                  (cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setFaqCategory(cat)}
                      className={`jk-chip !min-h-[32px] !text-xs ${faqCategory === cat ? 'jk-chip-on' : ''}`}
                    >
                      {cat}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {GROUNDED_FAQS.filter((f) => faqCategory === 'همه' || f.category === faqCategory).map(
                (faq) => (
                  <article
                    key={faq.id}
                    className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <span className="inline-block rounded bg-[var(--surface)] border border-[var(--edge)] px-2 py-0.5 text-[10.5px] font-bold">
                        {faq.category}
                      </span>
                      <h3 className="text-sm font-black leading-snug">{faq.question}</h3>
                      <p className="text-xs text-[var(--ink-2)] leading-relaxed">{faq.shortAnswer}</p>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--line-soft)] text-[11px]">
                      <span className="text-[var(--ink-3)] truncate">{faq.sourceLabel}</span>
                      <button
                        type="button"
                        onClick={() => onNavigate(faq.route)}
                        className="font-black text-[var(--ink)] hover:underline shrink-0 cursor-pointer"
                      >
                        باز کردن ابزار ←
                      </button>
                    </div>
                  </article>
                )
              )}
            </div>
          </section>
        </div>
      )}

      {/* =====================================================================
          SCENARIO 4: CITY ATLAS (اطلس زندگی شهرمحور)
         ===================================================================== */}
      {slug === 'atlas' && (
        <div className="space-y-5">
          <section className="jk-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {CITIES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setAtlasCity(c)}
                    className={`jk-chip !min-h-[38px] !text-xs ${atlasCity === c ? 'jk-chip-on' : ''}`}
                  >
                    <MapPin className="size-3.5" />
                    <span>{c}</span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onNavigate('#/tool/57')}
                className="jk-btn jk-btn-gold !min-h-[38px] !text-xs"
              >
                <QrCode className="size-4" />
                <span>ساخت کارت نشانی عربی + QR</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'همه لایه‌ها' },
                  { id: 'official', label: 'نهادها و کنسولگری' },
                  { id: 'schools', label: 'مدارس و حوزه‌ها' },
                  { id: 'medical', label: 'درمانی و بیمارستان' },
                  { id: 'neighborhoods', label: 'محله‌های سکونت' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAtlasFilter(tab.id)}
                  className={`jk-chip !min-h-[34px] !text-xs ${atlasFilter === tab.id ? 'jk-chip-on' : ''}`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(atlasFilter === 'all' || atlasFilter === 'official') &&
              atlasItems.official.map((item) => (
                <div key={item.id} className="jk-card p-4 space-y-2">
                  <div className="text-xs font-bold text-[var(--ink-3)]">نهاد رسمی · {item.city}</div>
                  <div className="text-sm font-black">{item.title}</div>
                  <div className="text-xs text-[var(--ink-2)]">{item.scope}</div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onNavigate(`#/directory/${item.itemNumber}`)}
                      className="jk-btn !min-h-[34px] !text-xs"
                    >
                      جزئیات و وضعیت اعتبار
                    </button>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.arabicName || item.title} ${item.city} Iraq`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="jk-btn !min-h-[34px] !text-xs"
                    >
                      <ExternalLink className="size-3.5" />
                      <span>نقشه گوگل</span>
                    </a>
                  </div>
                </div>
              ))}

            {(atlasFilter === 'all' || atlasFilter === 'schools') &&
              atlasItems.schools.map((item) => (
                <div key={item.id} className="jk-card p-4 space-y-2">
                  <div className="text-xs font-bold text-[var(--ink-3)]">آموزش و حوزه · {item.city}</div>
                  <div className="text-sm font-black">{item.title}</div>
                  <div className="text-xs text-[var(--ink-2)]">{item.scope}</div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onNavigate(`#/directory/${item.itemNumber}`)}
                      className="jk-btn !min-h-[34px] !text-xs"
                    >
                      مشاهده مشخصات
                    </button>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.arabicName || item.title} ${item.city} Iraq`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="jk-btn !min-h-[34px] !text-xs"
                    >
                      <ExternalLink className="size-3.5" />
                      <span>مسیریابی</span>
                    </a>
                  </div>
                </div>
              ))}

            {(atlasFilter === 'all' || atlasFilter === 'medical') &&
              atlasItems.medical.map((item) => (
                <div key={item.id} className="jk-card p-4 space-y-2">
                  <div className="text-xs font-bold text-rose-700 dark:text-rose-400">درمانی · {item.city}</div>
                  <div className="text-sm font-black">{item.title}</div>
                  <div className="text-xs text-[var(--ink-2)]">{item.scope}</div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onNavigate('#/tool/88')}
                      className="jk-btn !min-h-[34px] !text-xs"
                    >
                      نقشه درمانی و داروخانه
                    </button>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.arabicName || item.title} ${item.city} Iraq`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="jk-btn !min-h-[34px] !text-xs"
                    >
                      <ExternalLink className="size-3.5" />
                      <span>نقشه گوگل</span>
                    </a>
                  </div>
                </div>
              ))}

            {(atlasFilter === 'all' || atlasFilter === 'neighborhoods') &&
              atlasItems.neighborhoods.map((n) => (
                <div key={n.id} className="jk-card p-4 space-y-2">
                  <div className="text-xs font-bold text-[var(--ink-3)]">محله مسکونی · {n.city}</div>
                  <div className="text-sm font-black">{n.nameFa}</div>
                  <div className="text-xs font-bold text-[var(--ink-2)]">{n.nameAr}</div>
                  <div className="text-xs text-[var(--ink-2)]">{n.servicesScore}</div>
                  <button
                    type="button"
                    onClick={() => onNavigate('#/tool/82')}
                    className="jk-btn !min-h-[34px] !text-xs"
                  >
                    مقایسه محله و اجاره‌بها ←
                  </button>
                </div>
              ))}
          </div>

          <section className="jk-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[var(--ink-2)]">
              ساعت فعلی عراق: <strong className="tabular-nums">{officeStatuses[0]?.iraqTimeLabel}</strong> — وضعیت باز یا بسته بودن ادارات و بانک‌ها را چک کنید.
            </div>
            <button
              type="button"
              onClick={() => onNavigate('#/tool/43')}
              className="jk-btn !min-h-[36px] !text-xs"
            >
              ساعات کاری ادارات و مراکز عراق ←
            </button>
          </section>
        </div>
      )}

      {/* =====================================================================
          SCENARIO 5: COMMUNITY HUB (شبکه جامعه و همیاری)
         ===================================================================== */}
      {slug === 'community-hub' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { title: 'هم‌سفری رایگان عتبات و مرزها', desc: 'نجف، کربلا، کاظمین، سامرا و مرزهای مهران، شلمچه، چذابه (اهواز) و خسروی', route: '#/community/ziyarat', badge: 'آنلاین' },
              { title: 'درخواست و معرفی مترجم عربی↔فارسی', desc: 'مترجم بیمارستان، اداره اقامت، مسکن و حقوقی (جهادی یا حق‌الزحمه‌ای)', route: '#/community/translators', badge: 'آنلاین' },
              { title: 'نیازمندی‌ها، مسکن و هم‌خانه', desc: 'آگهی‌های مسکن، هم‌خانه، لوازم منزل و خدمات در شهرهای عراق', route: '#/community/needs', badge: 'آنلاین' },
              { title: 'دیوار مهربانی ایرانیان عراق', desc: 'اهدای رایگان لوازم و کتاب یا ثبت محترمانه نیاز', route: '#/community/kindness', badge: 'آنلاین' },
              { title: 'اعلامیه‌های طلاب نجف و عتبات', desc: 'دروس، حلقه‌های مباحثه، همایش‌ها و فراخوان‌ها با حساب کاربری', route: '#/community/talabeh', badge: 'آنلاین' },
              { title: 'کتاب‌یار، امانت کتاب و فرصت تدریس', desc: 'مدیریت امانت کتاب درسی و ضوابط انتشار فرصت‌های همکاری', route: '#/tool/48', badge: 'محلی + جامعه' },
              { title: 'خدمات فارسی‌زبان و تعمیرات منزل', desc: 'فهرست خدمات فنی، عبارات عربی تعمیرکار و گزارش لینک', route: '#/tool/47', badge: 'دایرکتوری' },
              { title: 'پیوندکده گروه‌ها و کانال‌های ایرانیان', desc: 'گروه‌های شهری و کانال‌های تخصصی با بررسی اصالت', route: '#/links/44', badge: 'پیوندها' },
            ].map((card) => (
              <button
                key={card.route}
                type="button"
                onClick={() => onNavigate(card.route)}
                className="jk-card jk-press p-4 text-right flex flex-col justify-between gap-3 cursor-pointer"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-black">{card.title}</span>
                    <span className="rounded bg-[var(--paper-2)] border border-[var(--edge)] px-2 py-0.5 text-[10.5px] font-bold">
                      {card.badge}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ink-2)] leading-relaxed">{card.desc}</p>
                </div>
                <span className="text-xs font-extrabold inline-flex items-center gap-1">
                  <span>ورود به بخش</span>
                  <ArrowLeft className="size-3.5" />
                </span>
              </button>
            ))}
          </div>

          <section className="jk-card p-5 space-y-2 border-amber-600/40 bg-amber-500/5">
            <h3 className="text-sm font-black flex items-center gap-2">
              <AlertTriangle className="size-4 text-amber-700 dark:text-amber-400" />
              <span>اصول امنیت تماس و معامله در شبکه جامعه</span>
            </h3>
            <ul className="list-disc pr-5 text-xs text-[var(--ink-2)] space-y-1 leading-relaxed">
              <li>هرگز پیش از بازدید حضوری و دریافت رسید معتبر، بیعانه یا پول پیش به حساب افراد ناشناس واریز نکنید.</li>
              <li>تصویر گذرنامه، شماره کارت بانکی یا نشانی دقیق منزل را در آگهی عمومی منتشر نکنید.</li>
              <li>در هم‌سفری‌های زیارتی، اطلاعات خودرو و ساعت حرکت را با یکی از نزدیکان در میان بگذارید.</li>
            </ul>
          </section>
        </div>
      )}

      {/* =====================================================================
          SCENARIO 6: HAWZA-YAR NAJAF (حوزه‌یار نجف)
         ===================================================================== */}
      {slug === 'hawza-hub' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => onNavigate('#/tool/17')}
              className="jk-card jk-press p-4 text-right space-y-1 cursor-pointer"
            >
              <div className="text-xs font-bold text-[var(--ink-3)]">تابلوی دروس نجف</div>
              <div className="text-lg font-black tabular-nums">
                {formatFaNumber(dataset.notices?.lessonStatuses.length ?? 0)} رکورد ثبت‌شده
              </div>
              <div className="text-xs text-[var(--ink-2)]">وضعیت دایر یا تعطیلی با منبع</div>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('#/tool/18')}
              className="jk-card jk-press p-4 text-right space-y-1 cursor-pointer"
            >
              <div className="text-xs font-bold text-[var(--ink-3)]">شهریه دفاتر مراجع</div>
              <div className="text-lg font-black tabular-nums">
                {formatFaNumber(dataset.notices?.shahriyeh.length ?? 0)} دفتر ثبت‌شده
              </div>
              <div className="text-xs text-[var(--ink-2)]">بازه اعلامی و پیوند مرجع</div>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('#/community/talabeh')}
              className="jk-card jk-press p-4 text-right space-y-1 cursor-pointer"
            >
              <div className="text-xs font-bold text-[var(--ink-3)]">اعلامیه‌های تعاملی طلاب</div>
              <div className="text-lg font-black">ثبت و پیگیری با ایمیل</div>
              <div className="text-xs text-[var(--ink-2)]">حلقه‌های مباحثه، همایش و اسکان</div>
            </button>
          </div>

          <section className="jk-card p-5 space-y-3">
            <h2 className="text-sm font-black flex items-center gap-2">
              <BookOpen className="size-4 text-[var(--accent)]" />
              <span>ابزارهای تخصصی طلبه نجف</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[
                { title: 'تقویم آموزشی و فهرست دروس نجف', route: '#/tool/20' },
                { title: 'کتابخانه‌های نجف و فراخوان‌های علمی', route: '#/tool/21' },
                { title: 'برنامه‌ریز مباحثه و ارجاع‌ساز پژوهشی', route: '#/tool/22' },
                { title: 'واژه‌نامه تخصصی حوزوی و اداری', route: '#/tool/91' },
                { title: 'بودجه تخصصی طلاب (شهریه و مسکن)', route: '#/tool/83' },
                { title: 'تحلیل‌گر اطلاعیه‌های عربی حوزوی', route: '#/tool/80' },
                { title: 'حمل کتاب و اضافه‌بار طلاب', route: '#/tool/85' },
                { title: 'اوزان فقهی و خمس چندارزی', route: '#/tool/58' },
                { title: 'طراح دعوت‌نامه و اطلاعیه درس دوزبانه', route: '#/tool/93' },
              ].map((x) => (
                <button
                  key={x.route}
                  type="button"
                  onClick={() => onNavigate(x.route)}
                  className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] hover:border-[var(--edge-strong)] p-3 text-right text-xs font-black flex items-center justify-between cursor-pointer"
                >
                  <span>{x.title}</span>
                  <ArrowLeft className="size-3.5 shrink-0" />
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* =====================================================================
          SCENARIO 7: ADMINISTRATIVE SERVICE DESK (میز خدمات اداری)
         ===================================================================== */}
      {slug === 'admin-desk' && (
        <div className="space-y-5">
          <section className="jk-card p-5 space-y-4">
            <h2 className="text-sm font-black flex items-center gap-2">
              <Building2 className="size-4 text-[var(--accent)]" />
              <span>۱. پرونده اداری مورد نظر را انتخاب کنید</span>
            </h2>
            <div className="flex flex-wrap gap-2">
              {[
                { id: 23, label: 'ورود و ویزا' },
                { id: 24, label: 'اقامت حوزوی و تمدید' },
                { id: 28, label: 'فحص الوافدین' },
                { id: 38, label: 'بطاقة السكن / مختار' },
                { id: 36, label: 'گواهینامه و IDP' },
                { id: 37, label: 'حساب بانکی و کارت' },
              ].map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setAdminCaseItem(c.id)}
                  className={`jk-chip !min-h-[38px] !text-xs ${adminCaseItem === c.id ? 'jk-chip-on' : ''}`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            {selectedGuide && (
              <div className="rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)] p-4 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-black">{selectedGuide.title}</h3>
                    <div className="text-xs font-bold text-[var(--ink-2)] mt-0.5">
                      {selectedGuide.arabicServiceName} · مرجع: {selectedGuide.authority}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(`#/guide/${selectedGuide.itemNumber}`)}
                    className="jk-btn jk-btn-gold !min-h-[36px] !text-xs"
                  >
                    <span>مطالعه راهنمای کامل</span>
                    <ArrowLeft className="size-3.5" />
                  </button>
                </div>

                {selectedGuide.discrepancyNotice && (
                  <div className="rounded-xl border border-amber-600/40 bg-amber-500/10 p-3 text-xs text-[var(--ink)]">
                    <strong>تذکر اختلاف رویه: </strong>
                    {selectedGuide.discrepancyNotice}
                  </div>
                )}

                <div>
                  <div className="text-xs font-black mb-2">چک‌لیست مدارک واقعی پرونده:</div>
                  <div className="space-y-1.5">
                    {selectedGuide.verifiedDocuments.map((doc, idx) => {
                      const key = `${selectedGuide.itemNumber}-${idx}`;
                      const checked = Boolean(adminChecks[key]);
                      return (
                        <label
                          key={key}
                          className="flex items-start gap-2 rounded-lg border border-[var(--edge)] bg-[var(--surface)] px-3 py-2 text-xs cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setAdminChecks((prev) => ({ ...prev, [key]: !prev[key] }))
                            }
                            className="mt-0.5"
                          />
                          <span className={checked ? 'line-through opacity-60' : 'font-semibold'}>
                            {doc}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onNavigate('#/tool/56')}
                    className="jk-btn !min-h-[38px] !text-xs"
                  >
                    الگوی نامه عربی (مختار/اقامت)
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('#/tool/15')}
                    className="jk-btn !min-h-[38px] !text-xs"
                  >
                    محاسبه مهلت ۱۰/۱۵/۳۰ روزه
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('#/tool/94')}
                    className="jk-btn !min-h-[38px] !text-xs"
                  >
                    <FileCheck2 className="size-3.5" />
                    <span>ساخت جلد پرونده آماده چاپ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('#/tool/92')}
                    className="jk-btn !min-h-[38px] !text-xs"
                  >
                    تغییرات مقررات و تجربه مراجعه
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* =====================================================================
          SCENARIO 8: TRAVEL COMPANION (همراه سفر ایران↔عراق)
         ===================================================================== */}
      {slug === 'travel-hub' && (
        <div className="space-y-5">
          <section className="jk-card p-5 space-y-4">
            <h2 className="text-sm font-black flex items-center gap-2">
              <Plane className="size-4 text-[var(--accent)]" />
              <span>محاسبه سریع درب‌به‌درب سفر (زمینی در برابر پرواز)</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">تعداد نفرات</label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  dir="ltr"
                  value={tripPassengers}
                  onChange={(e) => setTripPassengers(Math.max(1, Number(e.target.value) || 1))}
                  className="jk-field w-full min-h-[40px] px-3 text-sm font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">وزن کل بار و کتاب (کیلوگرم)</label>
                <input
                  type="number"
                  min={0}
                  max={300}
                  dir="ltr"
                  value={tripWeightKg}
                  onChange={(e) => setTripWeightKg(Math.max(0, Number(e.target.value) || 0))}
                  className="jk-field w-full min-h-[40px] px-3 text-sm font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">نرخ تقریبی بلیط یک‌طرفه (تومان)</label>
                <input
                  type="number"
                  step={500000}
                  dir="ltr"
                  value={tripTicketToman}
                  onChange={(e) => setTripTicketToman(Math.max(0, Number(e.target.value) || 0))}
                  className="jk-field w-full min-h-[40px] px-3 text-sm font-bold tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 tabular-nums">
              <div
                className={`rounded-xl border-2 p-4 ${
                  tripComparison.cheaperMode === 'land'
                    ? 'border-emerald-600 bg-emerald-500/10'
                    : 'border-[var(--edge)] bg-[var(--paper-2)]'
                }`}
              >
                <div className="text-xs font-bold text-[var(--ink-3)]">سفر زمینی (مهران / شلمچه)</div>
                <div className="text-xl font-black mt-1">
                  {formatFaNumber(Math.round(tripComparison.landTotalToman))} تومان
                </div>
              </div>
              <div
                className={`rounded-xl border-2 p-4 ${
                  tripComparison.cheaperMode === 'air'
                    ? 'border-emerald-600 bg-emerald-500/10'
                    : 'border-[var(--edge)] bg-[var(--paper-2)]'
                }`}
              >
                <div className="text-xs font-bold text-[var(--ink-3)]">
                  سفر هوایی (اضافه‌بار: {formatFaNumber(tripComparison.airExcessKg)} کیلو)
                </div>
                <div className="text-xl font-black mt-1">
                  {formatFaNumber(Math.round(tripComparison.airTotalToman))} تومان
                </div>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              { title: 'پایش آنلاین بلیط لحظه‌آخری نجف', route: '#/tool/62', icon: Plane },
              { title: 'تابلوی گذرگاه‌های مرزی (مهران/شلمچه/خسروی)', route: '#/tool/40', icon: Compass },
              { title: 'چک‌لیست سفر و خدمات کنسولی', route: '#/tool/42', icon: CheckCircle2 },
              { title: 'کاپوتاژ خودرو ایران↔عراق', route: '#/tool/63', icon: Car },
              { title: 'حمل کتاب، بسته و لوازم منزل', route: '#/tool/85', icon: Users },
              { title: 'دنگ‌حساب سفر گروهی', route: '#/tool/5', icon: HeartHandshake },
              { title: 'آب‌وهوا و گردوغبار مقصد', route: '#/tool/51', icon: Bell },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => onNavigate(item.route)}
                  className="jk-card jk-press p-3.5 text-right flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 text-xs font-black">
                    <Icon className="size-4 text-[var(--accent)] shrink-0" />
                    <span>{item.title}</span>
                  </span>
                  <ArrowLeft className="size-3.5 shrink-0" />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
