import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Bookmark,
  Calendar,
  Car,
  Clock,
  Coins,
  Compass,
  Heart,
  HeartHandshake,
  Languages,
  LayoutGrid,
  Megaphone,
  MessageSquare,
  Plane,
  Scale,
  ScrollText,
  Search,
  ShieldCheck,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { ACTIVE_ITEMS, CATEGORIES } from '../data/catalog';
import { FlightDealsStrip } from '../components/FlightDealsStrip';
import { IraqCitiesMap } from '../components/IraqCitiesMap';
import { TodaySummary } from '../components/TodaySummary';
import { getCategoryTheme, getItemIcon } from '../lib/catTheme';
import { formatFaNumber, normalizeSearchText } from '../lib/text';
import type { CityId, LoadedDataset, ManualRates } from '../types/data';

interface HomePageProps {
  city: CityId;
  onSelectCity: (city: CityId) => void;
  activeCategory: string;
  onSelectCategory: (catId: string) => void;
  dataset: LoadedDataset;
  manualRates: ManualRates;
  bookmarks: string[];
  recentIds: string[];
  clickStats: Record<string, number>;
  onToggleBookmark: (itemId: string) => void;
  onNavigate: (route: string) => void;
}

const QUICK_ACTIONS = [
  { id: '1', title: 'مبدل ۴ ارزی بازار', route: '#/tool/1', catKey: 'yellow', icon: Coins },
  { id: '8', title: 'طلای ۲۱ عراق ↔ ۱۸ تهران', route: '#/tool/8', catKey: 'yellow', icon: Scale },
  { id: '62', title: 'بلیط لحظه آخری نجف', route: '#/tool/62', catKey: 'acid', icon: Plane },
  { id: '63', title: 'کاپوتاژ خودرو ایران↔عراق', route: '#/tool/63', catKey: 'acid', icon: Car },
  { id: '2', title: 'محاسبه رجیستری گوشی', route: '#/tool/2', catKey: 'yellow', icon: Smartphone },
  { id: '49', title: 'کدهای زین و آسیاسل', route: '#/tool/49', catKey: 'mint', icon: Smartphone },
];

const COMMUNITY_CARDS = [
  {
    id: '65',
    title: 'زیارت رایگان شب جمعه کربلا',
    desc: 'هم‌سفری صلواتی خودرویی برای زائران امام حسین (ع)',
    route: '#/community/ziyarat',
    catKey: 'mint',
    icon: HeartHandshake,
  },
  {
    id: '66',
    title: 'سامانه درخواست و معرفی مترجم',
    desc: 'بیمارستان، اداره اقامت، مسکن و امور حقوقی',
    route: '#/community/translators',
    catKey: 'cyan',
    icon: Languages,
  },
  {
    id: '67',
    title: 'نیازمندی‌های ایرانیان عراق',
    desc: 'مسکن، هم‌خانه، لوازم منزل، کتاب و خدمات',
    route: '#/community/needs',
    catKey: 'yellow',
    icon: Megaphone,
  },
  {
    id: '68',
    title: 'دیوار مهربانی',
    desc: 'اهدای رایگان لوازم و کتاب یا ثبت نیاز محترمانه',
    route: '#/community/kindness',
    catKey: 'rose',
    icon: Heart,
  },
  {
    id: '69',
    title: 'اعلامیه‌های طلاب (حساب کاربری)',
    desc: 'ثبت اعلامیه درس، مباحثه، همایش و اسکان با ایمیل',
    route: '#/community/talabeh',
    catKey: 'lavender',
    icon: ScrollText,
  },
];

const MOST_USED_IDS = [1, 2, 8, 62, 63, 49, 52, 65];

const FAQ_ITEMS = [
  {
    q: 'آیا برای استفاده از ابزارهای عراقیار نیاز به ثبت‌نام یا ارسال مدارک است؟',
    a: 'خیر. تمامی محاسبات، چک‌لیست‌ها، بودجه‌بندی و ابزارهای PDF کاملاً روی مرورگر دستگاه خودتان اجرا می‌شوند و هیچ فایل یا داده شخصی به سرور ارسال نمی‌شود.',
  },
  {
    q: 'هزینه رجیستری موبایل با قیمت دینار عراقی چگونه محاسبه می‌شود؟',
    a: 'قیمت گوشی از دینار (یا دلار/یورو) بر مبنای نرخ روز rates.json به ارزش یورویی تبدیل می‌شود و سپس حقوق ورودی پلکانی مسافری ۱۴۰۵ (۶٪ زیر ۶۰۰ یورو، ۱۷٪ دقیقاً ۶۰۰ یورو، ۲۵٪ بین ۶۰۰ تا ۹۰۰ یورو و ۴۰٪ بالای ۹۰۰ یورو)، ۱۰٪ ارزش افزوده، ۱٪ هلال‌احمر و ۰٫۰۵٪ پسماند محاسبه می‌گردد.',
  },
  {
    q: 'نرخ ارز دینار و دلار از کجا خوانده می‌شود؟',
    a: 'برنامه مستقیماً فایل نرخ خودمیزبان data/rates.json روی دامنه emam.my را می‌خواند (قابل به‌روزرسانی خودکار با کرون‌جاب DirectAdmin) و در عین حال همیشه می‌توانید نرخ صرافی محله را دستی وارد کنید.',
  },
  {
    q: 'آیا اطلاعات ذخیره شده (چک‌لیست و نشان‌شده‌ها) در گوشی خودم می‌ماند؟',
    a: 'بله، همه تنظیمات و چک‌لیست‌ها در حافظه محلی مرورگر ذخیره می‌شوند و از بخش «تنظیمات» می‌توانید در هر زمان فایل پشتیبان JSON دریافت یا بازیابی کنید.',
  },
];

/** Visual decorative mini-widget inside Jellykit's featured striped category card */
const FeaturedCardVisual: React.FC<{ catId: string; icon: React.ComponentType<{ className?: string }> }> = ({
  catId,
  icon: Icon,
}) => {
  if (catId === 'cat-01') {
    return (
      <div className="flex items-center gap-2.5" dir="ltr">
        <div className="rounded-[6px] border-2 border-[var(--edge-strong)] bg-[var(--surface)] px-3 py-2 text-center shadow-[var(--sh-sm)]">
          <div className="font-mono text-[10px] font-bold text-[var(--ink-3)]">IQD</div>
          <div className="font-mono text-[14px] font-black text-[var(--ink)]">200,000</div>
        </div>
        <span className="font-mono text-[14px] font-black text-[var(--ink)]">→</span>
        <div className="rounded-[6px] border-2 border-[var(--edge-strong)] bg-[var(--cat)] px-3 py-2 text-center shadow-[var(--sh-sm)] text-[#111]">
          <div className="font-mono text-[10px] font-bold opacity-80">IRR / EUR</div>
          <div className="font-mono text-[14px] font-black">گمرک + ارز</div>
        </div>
      </div>
    );
  }
  if (catId === 'cat-02') {
    return (
      <div className="flex items-end gap-2" dir="ltr">
        <div className="flex h-16 w-14 flex-col items-center justify-center rounded-[6px] border-2 border-[var(--edge-strong)] bg-[var(--surface)] shadow-[var(--sh-sm)]">
          <span className="font-mono text-[9px] font-bold text-[var(--ink-3)]">IQ</span>
          <span className="font-mono text-[18px] font-black">نجف</span>
        </div>
        <div className="flex h-20 w-16 flex-col items-center justify-center rounded-[6px] border-2 border-[var(--edge-strong)] bg-[var(--cat)] text-[#111] shadow-[var(--sh-sm)]">
          <span className="font-mono text-[9px] font-bold opacity-80">HIJRI</span>
          <Calendar className="size-6 mt-1" />
        </div>
        <div className="flex h-16 w-14 flex-col items-center justify-center rounded-[6px] border-2 border-[var(--edge-strong)] bg-[var(--surface)] shadow-[var(--sh-sm)]">
          <span className="font-mono text-[9px] font-bold text-[var(--ink-3)]">IR</span>
          <span className="font-mono text-[18px] font-black">تهران</span>
        </div>
      </div>
    );
  }
  if (catId === 'cat-11') {
    return (
      <div className="flex items-center gap-2" dir="ltr">
        <div className="flex h-16 w-12 items-end justify-start rounded-[5px] border-2 border-[var(--edge-strong)] bg-[var(--surface)] p-1.5 font-mono text-[10px] font-black shadow-[var(--sh-sm)]">
          JPG
        </div>
        <span className="font-mono text-[13px] font-black">+</span>
        <div className="flex h-16 w-12 items-end justify-start rounded-[5px] border-2 border-[var(--edge-strong)] bg-[var(--cat)] p-1.5 font-mono text-[10px] font-black text-[#111] shadow-[var(--sh-sm)]">
          PDF
        </div>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-3">
      <span className="flex size-16 items-center justify-center rounded-[10px] border-2 border-[var(--edge-strong)] bg-[var(--cat)] text-[#111] shadow-[var(--sh)] transition-transform duration-[var(--dur)] group-hover:rotate-[-6deg]">
        <Icon className="size-8" />
      </span>
    </div>
  );
};

export const HomePage: React.FC<HomePageProps> = ({
  city,
  onSelectCity,
  activeCategory,
  onSelectCategory,
  dataset,
  manualRates,
  bookmarks,
  recentIds,
  clickStats,
  onToggleBookmark,
  onNavigate,
}) => {
  const [inlineQuery, setInlineQuery] = useState('');
  const fileIqd = dataset.rates?.records.find((r) => r.currency === 'IQD')?.tomanPerUnit ?? null;
  const effectiveIqdToman = manualRates.iqdToman ?? fileIqd;

  const activeCategories = useMemo(
    () =>
      CATEGORIES.map((cat) => ({
        ...cat,
        theme: getCategoryTheme(cat.id),
        items: ACTIVE_ITEMS.filter((i) => i.categoryId === cat.id),
      })).filter((c) => c.items.length > 0),
    []
  );

  const visibleCategories = useMemo(() => {
    if (activeCategory === 'all') return activeCategories;
    return activeCategories.filter((c) => c.id === activeCategory);
  }, [activeCategories, activeCategory]);

  const searchResults = useMemo(() => {
    const q = normalizeSearchText(inlineQuery);
    if (!q) return [];
    return ACTIVE_ITEMS.filter((item) => {
      if (activeCategory !== 'all' && item.categoryId !== activeCategory) return false;
      const hay = normalizeSearchText(
        `${item.title} ${item.outcomeTitle} ${item.summary} ${(item.arabicTerms ?? []).join(' ')} ${(item.synonyms ?? []).join(' ')} ${(item.cities ?? []).join(' ')}`
      );
      return q.split(' ').filter(Boolean).every((t) => hay.includes(t));
    });
  }, [activeCategory, inlineQuery]);

  const bookmarkedItems = ACTIVE_ITEMS.filter((i) => bookmarks.includes(String(i.id)));
  const recentItems = recentIds
    .map((id) => ACTIVE_ITEMS.find((i) => String(i.id) === id))
    .filter((i): i is (typeof ACTIVE_ITEMS)[number] => Boolean(i))
    .slice(0, 4);

  // Dynamically rank by real user clicks first, falling back to curated default order
  const mostUsedItems = useMemo(() => {
    const defaultRank = new Map(MOST_USED_IDS.map((id, idx) => [id, idx]));
    return [...ACTIVE_ITEMS]
      .sort((a, b) => {
        const ca = clickStats[String(a.id)] ?? 0;
        const cb = clickStats[String(b.id)] ?? 0;
        if (cb !== ca) return cb - ca;
        const ra = defaultRank.has(a.id) ? defaultRank.get(a.id)! : 999;
        const rb = defaultRank.has(b.id) ? defaultRank.get(b.id)! : 999;
        if (ra !== rb) return ra - rb;
        return a.id - b.id;
      })
      .slice(0, 8);
  }, [clickStats]);

  const isSearching = inlineQuery.trim().length > 0;

  return (
    <div className="flex flex-col gap-12 md:gap-16 pb-6">
      {/* =====================================================================
          SECTION 0: Jellykit Split Hero (Headline + Actions | Live Today Card)
         ===================================================================== */}
      {activeCategory === 'all' && (
        <section
          aria-label="عراقیار — همه چیز برای زندگی در عراق"
          className="grid grid-cols-1 items-stretch gap-7 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-10"
        >
          {/* Start Column: Expressive Display Hero + Search + Press CTAs */}
          <div className="anim-rise flex flex-col justify-between gap-6">
            <div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] font-bold text-[var(--ink-3)]">
                <span>اجرا مستقیم روی مرورگر شما</span>
                <span aria-hidden="true">·</span>
                <span>{ACTIVE_ITEMS.length} ابزار و راهنمای فعال</span>
                <span aria-hidden="true">·</span>
                <span>شهر فعال: {city}</span>
              </div>

              <h1 className="mt-4 text-[34px] leading-[1.08] font-black tracking-tight sm:text-[46px] lg:text-[52px] text-balance">
                <span className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[0.58em] font-black">
                  <span>عراقیار</span>
                  <span className="text-[13px] sm:text-[14px] font-bold text-[var(--ink-3)]">
                    · همراه ایرانیان مقیم عراق و طلاب نجف
                  </span>
                </span>
                همه چیز برای زندگی در عراق،
                <br />
                <span className="text-[0.68em] font-extrabold">
                  یک‌جا و روی{' '}
                  <span data-cat="yellow" className="jk-mark mt-1 px-2">
                    مرورگر شما.
                  </span>
                </span>
              </h1>

              <p className="mt-4 max-w-[36rem] text-[15px] leading-relaxed font-medium text-[var(--ink-2)] md:text-[16px]">
                مبدل ارز دینار، دلار و یورو، محاسبه دقیق رجیستری گوشی، تقویم دوکشوری ایران و عراق، دروس و شهریه حوزه نجف، راهنمای اسکان و ابزار آفلاین PDF —{' '}
                <strong className="font-extrabold text-[var(--ink)]">
                  بدون ثبت‌نام و بدون ارسال اطلاعات به سرور.
                </strong>
              </p>

              {/* Inline Search Field */}
              <div className="relative mt-5 max-w-xl">
                <Search
                  className="size-4 text-[var(--ink-3)] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={inlineQuery}
                  onChange={(e) => setInlineQuery(e.target.value)}
                  placeholder="جست‌وجوی مستقیم: رجیستری، ۲۰۰ هزار دینار، بطاقة السكن، مولده، PDF..."
                  className="jk-field w-full h-11 pr-10 pl-10 text-[14px] font-medium placeholder:text-[var(--ink-3)] shadow-[var(--sh-sm)]"
                />
                {inlineQuery && (
                  <button
                    type="button"
                    onClick={() => setInlineQuery('')}
                    aria-label="پاک‌کردن جست‌وجو"
                    className="absolute left-1.5 top-1/2 -translate-y-1/2 flex size-8 items-center justify-center rounded-md text-[var(--ink-3)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>

              {/* Signature Tactile Gold-Sheen & Press CTA Buttons */}
              <div className="mt-5 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate('#/newcomer')}
                  className="jk-btn jk-btn-gold h-11 px-4 text-[14px]"
                >
                  <Compass className="size-4" aria-hidden="true" />
                  <span>تازه وارد عراق شده‌ام</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('#/tool/2')}
                  className="jk-press inline-flex h-11 items-center gap-2 rounded-md border border-[var(--edge)] bg-[var(--surface)] px-4 text-[14px] font-extrabold text-[var(--ink)] shadow-[var(--sh-sm)] cursor-pointer"
                >
                  <Smartphone className="size-4" aria-hidden="true" />
                  <span>محاسبه رجیستری گوشی</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('#/tool/49')}
                  className="jk-press inline-flex h-11 items-center gap-2 rounded-md border border-[var(--edge)] bg-[var(--surface)] px-4 text-[14px] font-extrabold text-[var(--ink)] shadow-[var(--sh-sm)] cursor-pointer"
                >
                  <MessageSquare className="size-4" aria-hidden="true" />
                  <span>کدهای سیم‌کارت و اضطراری</span>
                </button>
              </div>
            </div>
          </div>

          {/* End Column: Live Today Summary Showcase Card */}
          <div className="anim-rise">
            <TodaySummary
              city={city}
              dataset={dataset}
              manualRates={manualRates}
              onNavigate={onNavigate}
            />
          </div>
        </section>
      )}

      {/* =====================================================================
          INLINE SEARCH RESULTS (Shown immediately when typing in hero search)
         ===================================================================== */}
      {isSearching && (
        <section aria-label="نتایج جست‌وجو" className="space-y-4 anim-fade">
          <div className="flex items-end gap-4">
            <h2 className="text-[22px] leading-none font-black tracking-tight">
              نتایج جست‌وجو ({searchResults.length})
            </h2>
            <span className="h-px flex-1 bg-[var(--edge)]" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setInlineQuery('')}
              className="jk-chip"
            >
              پاک‌کردن فیلتر
            </button>
          </div>

          {searchResults.length === 0 ? (
            <div className="jk-card p-8 text-center text-[14px] font-medium text-[var(--ink-2)]">
              موردی مطابق «{inlineQuery}» پیدا نشد. عبارت کوتاه‌تر یا اصطلاح عربی آن را امتحان کنید.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {searchResults.map((item) => {
                const theme = getCategoryTheme(item.categoryId);
                const Icon = getItemIcon(item.id, item.categoryId);
                const isSaved = bookmarks.includes(String(item.id));
                const cat = CATEGORIES.find((c) => c.id === item.categoryId);
                return (
                  <div
                    key={item.id}
                    data-cat={theme.catKey}
                    className="jk-card jk-press group flex flex-col justify-between p-4 gap-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onNavigate(item.route)}
                        className="flex items-start gap-3 text-right flex-1 min-w-0 cursor-pointer"
                      >
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-[6px] border-2 border-[var(--edge-strong)] bg-[var(--cat)] text-[#111] transition-transform group-hover:rotate-[-6deg]">
                          <Icon className="size-5" />
                        </span>
                        <div className="min-w-0">
                          <h3 className="text-[14.5px] font-black leading-snug text-[var(--ink)]">
                            {item.outcomeTitle}
                          </h3>
                          <p className="mt-1 text-[12.5px] text-[var(--ink-2)] line-clamp-2 leading-relaxed">
                            {item.summary}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleBookmark(String(item.id))}
                        aria-label={isSaved ? 'حذف از نشان‌شده‌ها' : 'افزودن به نشان‌شده‌ها'}
                        className="flex size-8 shrink-0 items-center justify-center rounded-md text-[var(--ink-3)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
                      >
                        <Bookmark className="size-4" fill={isSaved ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                    <div className="flex items-center justify-between border-t border-[var(--line-soft)] pt-2.5 text-[11.5px] font-bold text-[var(--ink-3)]">
                      <span>{cat?.shortTitle}</span>
                      <button
                        type="button"
                        onClick={() => onNavigate(item.route)}
                        className="inline-flex items-center gap-1 text-[var(--ink)] hover:underline cursor-pointer"
                      >
                        <span>باز کردن</span>
                        <ArrowLeft className="size-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* =====================================================================
          SECTION 1: Jellykit Quick Actions (Rotating Pastel Icon Tiles)
         ===================================================================== */}
      {!isSearching && activeCategory === 'all' && (
        <section aria-labelledby="quick-h">
          <div className="mb-4 flex items-end gap-4">
            <h2 id="quick-h" className="text-[22px] sm:text-[24px] leading-none font-black tracking-tight">
              دسترسی سریع
            </h2>
            <span className="jk-rule-expand flex-1" aria-hidden="true" />
          </div>

          <ul className="-mx-4 flex gap-3 overflow-x-auto px-4 pt-1 pb-2 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 xl:grid-cols-6">
            {QUICK_ACTIONS.map((qa) => {
              const Icon = qa.icon;
              return (
                <li key={qa.id} data-cat={qa.catKey} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => onNavigate(qa.route)}
                    className="jk-press group flex h-full min-h-[60px] w-[205px] md:w-full items-center gap-3 rounded-[var(--r)] border border-[var(--edge)] bg-[var(--surface)] p-2 pe-3 text-right shadow-[var(--sh-sm)] cursor-pointer"
                  >
                    <span
                      data-cat={qa.catKey}
                      aria-hidden="true"
                      className="flex size-10 shrink-0 items-center justify-center rounded-[6px] border-2 border-[var(--edge-strong)] bg-[var(--cat)] text-[#111] transition-transform duration-[var(--dur-fast)] group-hover:rotate-[-6deg]"
                    >
                      <Icon className="size-5" />
                    </span>
                    <span className="text-[13.5px] leading-tight font-black text-[var(--ink)]">
                      {qa.title}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* =====================================================================
          SECTION 1.2: AI Last-Minute Flight Deals Showcase (Homepage Highlight)
         ===================================================================== */}
      {!isSearching && activeCategory === 'all' && (
        <FlightDealsStrip
          iqdToman={effectiveIqdToman}
          compact
          onNavigate={onNavigate}
        />
      )}

      {/* =====================================================================
          SECTION 1.3: Interactive Community Platforms Hub
         ===================================================================== */}
      {!isSearching && activeCategory === 'all' && (
        <section aria-labelledby="comm-h" className="space-y-4">
          <div className="flex items-end gap-4">
            <h2 id="comm-h" className="text-[22px] sm:text-[24px] leading-none font-black tracking-tight">
              سامانه‌های تعاملی جامعه ایرانیان عراق
            </h2>
            <span className="jk-rule-expand flex-1" aria-hidden="true" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {COMMUNITY_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.id}
                  type="button"
                  data-cat={card.catKey}
                  onClick={() => onNavigate(card.route)}
                  className="jk-card jk-press group p-3.5 text-right flex flex-col justify-between gap-2.5 cursor-pointer"
                >
                  <div className="flex items-start gap-2.5">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-[6px] border-2 border-[var(--edge-strong)] bg-[var(--cat)] text-[#111] transition-transform group-hover:rotate-[-6deg]">
                      <Icon className="size-4" />
                    </span>
                    <span className="text-[13.5px] font-black leading-snug text-[var(--ink)]">
                      {card.title}
                    </span>
                  </div>
                  <span className="text-[11.5px] text-[var(--ink-2)] leading-relaxed">{card.desc}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* =====================================================================
          SECTION 1.5: Interactive Iraq Cities & Live Prayer Map (Inspired by hawzat.html)
         ===================================================================== */}
      {!isSearching && activeCategory === 'all' && (
        <IraqCitiesMap
          activeCity={city}
          onSelectCity={onSelectCity}
          dataset={dataset}
          onNavigate={onNavigate}
        />
      )}

      {/* =====================================================================
          SECTION 2: Recent & Your Pinned Tools (Jellykit 2-Column Split)
         ===================================================================== */}
      {!isSearching && activeCategory === 'all' && (
        <section aria-label="اخیر و نشان‌شده‌ها" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Recent */}
          <div>
            <div className="mb-3.5 flex items-end gap-4">
              <h2 className="text-[20px] sm:text-[22px] leading-none font-black tracking-tight">
                آخرین ابزارهای بازشده
              </h2>
              <span className="h-px flex-1 bg-[var(--edge)]" aria-hidden="true" />
            </div>

            {recentItems.length === 0 ? (
              <div className="jk-card-flat flex min-h-[124px] flex-col items-start justify-center gap-1.5 border-dashed p-5">
                <div className="flex items-center gap-2 text-[15px] font-black text-[var(--ink)]">
                  <Clock className="size-4 text-[var(--ink-3)]" />
                  <span>هنوز ابزاری باز نکرده‌اید</span>
                </div>
                <p className="text-[13px] text-[var(--ink-3)] leading-relaxed">
                  هر ابزار یا راهنمایی که باز کنید این‌جا ثبت می‌شود تا دفعه بعد با یک کلیک به آن برگردید. فقط در همین مرورگر ذخیره می‌شود.
                </p>
              </div>
            ) : (
              <div className="jk-card p-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {recentItems.map((item) => {
                  const theme = getCategoryTheme(item.categoryId);
                  const Icon = getItemIcon(item.id, item.categoryId);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-cat={theme.catKey}
                      onClick={() => onNavigate(item.route)}
                      className="group flex items-center gap-2.5 rounded-md px-2.5 py-2 text-right hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
                    >
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-[5px] border-2 border-[var(--edge-strong)] bg-[var(--cat)] text-[#111]">
                        <Icon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-black">{item.outcomeTitle}</span>
                        <span className="block truncate text-[11px] text-[var(--ink-3)]">{item.title}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bookmarks */}
          <div>
            <div className="mb-3.5 flex items-end gap-4">
              <h2 className="text-[20px] sm:text-[22px] leading-none font-black tracking-tight">
                نشان‌شده‌های شما
              </h2>
              <span className="h-px flex-1 bg-[var(--edge)]" aria-hidden="true" />
              {bookmarkedItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => onNavigate('#/bookmarks')}
                  className="jk-label hover:text-[var(--ink)] hover:underline cursor-pointer"
                >
                  مدیریت همه
                </button>
              )}
            </div>

            {bookmarkedItems.length === 0 ? (
              <div className="jk-card flex min-h-[124px] flex-col items-start justify-center gap-1.5 p-5">
                <div className="flex items-center gap-2 text-[15px] font-black text-[var(--ink)]">
                  <Bookmark className="size-4 text-[var(--ink-3)]" />
                  <span>ابزارهای محبوبتان را پین کنید</span>
                </div>
                <p className="text-[13px] text-[var(--ink-3)] leading-relaxed">
                  روی آیکون نشان کنار هر ابزار کلیک کنید تا همیشه این‌جا و در منوی کناری در دسترس شما بماند.
                </p>
              </div>
            ) : (
              <div className="jk-card p-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {bookmarkedItems.slice(0, 4).map((item) => {
                  const theme = getCategoryTheme(item.categoryId);
                  const Icon = getItemIcon(item.id, item.categoryId);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-cat={theme.catKey}
                      onClick={() => onNavigate(item.route)}
                      className="group flex items-center gap-2.5 rounded-md px-2.5 py-2 text-right hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
                    >
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-[5px] border-2 border-[var(--edge-strong)] bg-[var(--cat)] text-[#111]">
                        <Icon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-black">{item.outcomeTitle}</span>
                        <span className="block truncate text-[11px] text-[var(--ink-3)]">{item.title}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* =====================================================================
          SECTION 3: Live Click-Ranked "Most Requested" Showcase (01..08)
         ===================================================================== */}
      {!isSearching && activeCategory === 'all' && (
        <section
          aria-labelledby="most-h"
          className="grid gap-6 lg:grid-cols-[270px_minmax(0,1fr)] lg:gap-8"
        >
          <div>
            <p className="jk-label">بر اساس کلیک کاربران</p>
            <h2
              id="most-h"
              className="mt-2 text-[32px] leading-[1.02] font-black tracking-tight md:text-[42px]"
            >
              بیشترین درخواست‌ها
            </h2>
            <p className="mt-3 max-w-xs text-[14px] font-medium text-[var(--ink-2)] leading-relaxed">
              رتبه‌بندی زنده ابزارها و سامانه‌های عراقیار بر اساس تعداد کلیک و استفاده واقعی کاربران.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('#/popular')}
              className="mt-4 jk-btn !min-h-[38px] !text-xs"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>جدول کامل آمار کلیک‌ها</span>
            </button>
          </div>

          <ol className="jk-card grid grid-cols-1 gap-x-6 p-2 sm:grid-cols-2">
            {mostUsedItems.map((item, index) => {
              const theme = getCategoryTheme(item.categoryId);
              const Icon = getItemIcon(item.id, item.categoryId);
              const cat = CATEGORIES.find((c) => c.id === item.categoryId);
              const clicks = clickStats[String(item.id)] ?? 0;
              return (
                <li
                  key={item.id}
                  data-cat={theme.catKey}
                  className="border-b border-[var(--line-soft)] last:border-b-0 sm:nth-last-2:border-b-0"
                >
                  <button
                    type="button"
                    onClick={() => onNavigate(item.route)}
                    className="group flex w-full items-center gap-3 rounded-md px-2 py-2.5 text-right hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
                  >
                    <span className="w-7 shrink-0 font-mono text-[18px] leading-none font-black text-[var(--ink-3)] tabular-nums group-hover:text-[var(--ink)]">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span
                      data-cat={theme.catKey}
                      aria-hidden="true"
                      className="flex size-8 shrink-0 items-center justify-center rounded-[5px] border-2 border-[var(--edge-strong)] bg-[var(--cat)] text-[#111] transition-transform group-hover:rotate-[-6deg]"
                    >
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-black text-[var(--ink)]">
                        {item.outcomeTitle}
                      </span>
                      <span className="block truncate text-[11.5px] font-semibold text-[var(--ink-3)]">
                        {cat?.shortTitle}
                      </span>
                    </span>
                    {clicks > 0 && (
                      <span className="rounded border border-[var(--edge)] bg-[var(--paper-2)] px-1.5 py-0.5 font-mono text-[10.5px] font-black text-[var(--ink-2)] tabular-nums shrink-0">
                        {formatFaNumber(clicks)}
                      </span>
                    )}
                    <ArrowLeft
                      className="size-4 shrink-0 text-[var(--ink-3)] transition-transform group-hover:-translate-x-1"
                      aria-hidden="true"
                    />
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {/* =====================================================================
          CATEGORY FILTER BAR (Tactile Jellykit Chips)
         ===================================================================== */}
      {!isSearching && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1.5 pt-0.5">
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className={`jk-chip ${activeCategory === 'all' ? 'jk-chip-on' : ''}`}
            >
              <LayoutGrid className="size-3.5" aria-hidden="true" />
              <span>همه دسته‌ها ({ACTIVE_ITEMS.length})</span>
            </button>
            {activeCategories.map((cat) => {
              const Icon = cat.theme.icon;
              const selected = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  data-cat={cat.theme.catKey}
                  onClick={() => onSelectCategory(cat.id)}
                  className={`jk-chip ${selected ? 'jk-chip-on' : ''}`}
                >
                  <span
                    className={`flex size-4 items-center justify-center rounded-[3px] border border-[var(--edge-strong)] bg-[var(--cat)] text-[#111]`}
                    aria-hidden="true"
                  >
                    <Icon className="size-2.5" />
                  </span>
                  <span>{cat.shortTitle}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* =====================================================================
          CATEGORY SHOWCASE SECTIONS (Jellykit Editorial Numbered Sections)
         ===================================================================== */}
      {!isSearching &&
        visibleCategories.map((cat) => {
          const [featured, ...rest] = cat.items;
          const FeaturedIcon = getItemIcon(featured.id, cat.id);

          return (
            <section
              key={cat.id}
              data-cat={cat.theme.catKey}
              aria-labelledby={`sec-${cat.id}`}
              className="scroll-mt-6 space-y-5"
            >
              {/* Jellykit Category Section Header */}
              <header className="flex flex-wrap items-end gap-x-8 gap-y-3">
                <div className="min-w-0 flex-1">
                  <p className="jk-label flex items-center gap-2">
                    <span className="rounded-[4px] border border-[var(--edge-strong)] bg-[var(--cat)] px-1.5 py-0.5 font-mono text-[11px] font-black text-[#111]">
                      {cat.theme.number}
                    </span>
                    <span>{cat.shortTitle}</span>
                  </p>
                  <h2
                    id={`sec-${cat.id}`}
                    className="mt-2 text-[28px] leading-[1.05] font-black tracking-tight md:text-[38px]"
                  >
                    {cat.title}
                  </h2>
                  <p className="mt-1.5 max-w-xl text-[14.5px] leading-snug font-medium text-[var(--ink-2)]">
                    {cat.badgeText}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectCategory(activeCategory === cat.id ? 'all' : cat.id)}
                  className="group flex items-end gap-3 cursor-pointer"
                  aria-label={`نمایش ابزارهای ${cat.shortTitle}`}
                >
                  <span className="text-left">
                    <span className="block font-mono text-[34px] leading-none font-black tracking-tight tabular-nums">
                      {cat.items.length}
                    </span>
                    <span className="jk-label">ابزار</span>
                  </span>
                  <span className="mb-1 flex size-10 items-center justify-center rounded-md border border-[var(--edge)] bg-[var(--surface)] text-[var(--ink)] shadow-[var(--sh)] transition-transform group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 group-active:translate-y-0.5">
                    <ArrowLeft className="size-4" aria-hidden="true" />
                  </span>
                </button>
              </header>

              {/* Jellykit Bento Showcase: Tall Striped Featured Card + Companion Press Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {/* Featured Tool Card (Spans 2 rows on xl when companion cards exist) */}
                <div
                  data-cat={cat.theme.catKey}
                  className={`jk-card jk-press jk-press-lg group flex flex-col overflow-hidden ${
                    rest.length >= 2 ? 'xl:row-span-2 min-h-[268px]' : 'min-h-[220px]'
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-[var(--edge)] px-4 py-2.5">
                    <span className="jk-label">{cat.shortTitle}</span>
                    <div className="flex items-center gap-2">
                      <span className="jk-label">برگزیده</span>
                      <button
                        type="button"
                        onClick={() => onToggleBookmark(String(featured.id))}
                        aria-label={
                          bookmarks.includes(String(featured.id))
                            ? 'حذف از نشان‌شده‌ها'
                            : 'افزودن به نشان‌شده‌ها'
                        }
                        className="flex size-7 items-center justify-center rounded-md text-[var(--ink-3)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
                      >
                        <Bookmark
                          className="size-3.5"
                          fill={bookmarks.includes(String(featured.id)) ? 'currentColor' : 'none'}
                        />
                      </button>
                    </div>
                  </div>

                  {/* Jellykit Striped Visual Area */}
                  <button
                    type="button"
                    onClick={() => onNavigate(featured.route)}
                    className="flex flex-1 flex-col text-right cursor-pointer"
                  >
                    <div className="jk-stripes flex min-h-[120px] flex-1 items-center justify-center border-b border-[var(--edge)] bg-[var(--cat-soft)] px-6 py-5">
                      <FeaturedCardVisual catId={cat.id} icon={FeaturedIcon} />
                    </div>
                    <div className="p-4 space-y-1.5 bg-[var(--surface)]">
                      <h3 className="text-[16px] font-black text-[var(--ink)] leading-snug">
                        {featured.outcomeTitle}
                      </h3>
                      <p className="text-[13px] text-[var(--ink-2)] leading-relaxed line-clamp-2">
                        {featured.summary}
                      </p>
                    </div>
                  </button>
                </div>

                {/* Companion Tool Cards */}
                {rest.map((item) => {
                  const Icon = getItemIcon(item.id, cat.id);
                  const isSaved = bookmarks.includes(String(item.id));
                  return (
                    <div
                      key={item.id}
                      data-cat={cat.theme.catKey}
                      className="jk-card jk-press group flex flex-col justify-between p-4 gap-3"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <button
                          type="button"
                          onClick={() => onNavigate(item.route)}
                          className="flex items-start gap-3 text-right flex-1 min-w-0 cursor-pointer"
                        >
                          <span
                            data-cat={cat.theme.catKey}
                            aria-hidden="true"
                            className="flex size-10 shrink-0 items-center justify-center rounded-[6px] border-2 border-[var(--edge-strong)] bg-[var(--cat)] text-[#111] transition-transform duration-[var(--dur-fast)] group-hover:rotate-[-6deg]"
                          >
                            <Icon className="size-5" />
                          </span>
                          <div className="min-w-0">
                            <h3 className="text-[14.5px] font-black leading-snug text-[var(--ink)]">
                              {item.outcomeTitle}
                            </h3>
                            <p className="mt-1 text-[12.5px] text-[var(--ink-2)] line-clamp-2 leading-relaxed">
                              {item.summary}
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => onToggleBookmark(String(item.id))}
                          aria-label={isSaved ? 'حذف از نشان‌شده‌ها' : 'افزودن به نشان‌شده‌ها'}
                          className="flex size-8 shrink-0 items-center justify-center rounded-md text-[var(--ink-3)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
                        >
                          <Bookmark className="size-4" fill={isSaved ? 'currentColor' : 'none'} />
                        </button>
                      </div>

                      <div className="flex items-center justify-between border-t border-[var(--line-soft)] pt-2.5 text-[11.5px] font-bold text-[var(--ink-3)]">
                        <span className="truncate">{item.title}</span>
                        <button
                          type="button"
                          onClick={() => onNavigate(item.route)}
                          className="inline-flex items-center gap-1 text-[var(--ink)] hover:underline shrink-0 cursor-pointer"
                        >
                          <span>باز کردن</span>
                          <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}

      {/* =====================================================================
          SECTION DARK INK CARD: Jellykit Signature Local Privacy Showcase
         ===================================================================== */}
      {!isSearching && activeCategory === 'all' && (
        <section aria-labelledby="sec-privacy" data-cat="cyan">
          <div className="jk-card-ink overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.85fr)]">
              <div className="p-6 md:p-10 lg:border-e border-[var(--paper)]/20">
                <p className="flex items-center gap-2 text-[12px] font-bold text-[var(--paper)]/80">
                  <span className="rounded-[4px] border-2 border-[var(--paper)] bg-[var(--cyan)] px-1.5 py-0.5 font-mono text-[11px] font-black text-[#111]">
                    حریم خصوصی
                  </span>
                  <span>معماری تماماً محلی</span>
                </p>

                <h2
                  id="sec-privacy"
                  className="mt-3 text-[32px] leading-[1.08] font-black tracking-tight md:text-[46px]"
                >
                  فایل‌ها و اطلاعات شما{' '}
                  <span className="jk-mark rotate-[-1.5deg] bg-[var(--cyan)] text-[#111] px-2">
                    محلی
                  </span>{' '}
                  پردازش می‌شوند.
                </h2>

                <ul className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <li className="flex gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-md border-2 border-[var(--paper)] bg-[var(--cyan)] text-[#111]">
                      <ShieldCheck className="size-4" />
                    </span>
                    <span>
                      <span className="block font-extrabold">بدون آپلود فایل</span>
                      <span className="block text-[12.5px] opacity-80">
                        فایل‌های PDF و تصاویر داخل همین تب مرورگر پردازش می‌شوند.
                      </span>
                    </span>
                  </li>
                  <li className="flex gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-md border-2 border-[var(--paper)] bg-[var(--cyan)] text-[#111]">
                      <Compass className="size-4" />
                    </span>
                    <span>
                      <span className="block font-extrabold">بدون نیاز به حساب کاربری</span>
                      <span className="block text-[12.5px] opacity-80">
                        هیچ ثبت‌نام، رمز عبور یا رهگیری کاربری وجود ندارد.
                      </span>
                    </span>
                  </li>
                  <li className="flex gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-md border-2 border-[var(--paper)] bg-[var(--cyan)] text-[#111]">
                      <WifiOff className="size-4" />
                    </span>
                    <span>
                      <span className="block font-extrabold">مناسب اینترنت ضعیف</span>
                      <span className="block text-[12.5px] opacity-80">
                        بسیار سبک با فونت و ابزارهای کاملاً بسته‌بندی‌شده روی هاست emam.my.
                      </span>
                    </span>
                  </li>
                  <li className="flex gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-md border-2 border-[var(--paper)] bg-[var(--cyan)] text-[#111]">
                      <Coins className="size-4" />
                    </span>
                    <span>
                      <span className="block font-extrabold">نرخ ارز خودمیزبان</span>
                      <span className="block text-[12.5px] opacity-80">
                        خواندن مستقیم از data/rates.json روی دامنه خودتان + اولویت نرخ دستی.
                      </span>
                    </span>
                  </li>
                </ul>
              </div>

              <div className="p-6 md:p-10 flex flex-col justify-between gap-6 bg-black/15">
                <div className="space-y-3">
                  <div className="text-[13px] font-bold opacity-80">پشتیبان‌گیری یک‌کلیکی</div>
                  <p className="text-[15px] leading-relaxed font-medium">
                    می‌توانید تمام چک‌لیست‌ها، بودجه‌های اسکان، یادآور مدارک و نشان‌شده‌های خود را در یک فایل JSON خروجی بگیرید و روی گوشی جدید بازیابی کنید.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => onNavigate('#/settings')}
                    className="jk-press inline-flex h-11 items-center gap-2 rounded-md border-2 border-[var(--paper)] bg-[var(--cyan)] px-4 text-[13.5px] font-black text-[#111] cursor-pointer"
                  >
                    <span>مدیریت پشتیبان‌گیری</span>
                    <ArrowLeft className="size-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* =====================================================================
          FAQ SECTION (Jellykit Exact Clean Hairline Definition List)
         ===================================================================== */}
      {!isSearching && activeCategory === 'all' && (
        <section aria-labelledby="faq-h">
          <div className="mb-4 flex items-end gap-4">
            <h2 id="faq-h" className="text-[22px] sm:text-[24px] leading-none font-black tracking-tight">
              پرسش‌های پرتکرار
            </h2>
            <span className="h-px flex-1 bg-[var(--edge)]" aria-hidden="true" />
          </div>

          <dl className="flex flex-col divide-y divide-[var(--line-soft)] border-y border-[var(--edge)]">
            {FAQ_ITEMS.map((faq) => (
              <div key={faq.q} className="py-4">
                <dt className="text-[15.5px] font-black text-[var(--ink)]">{faq.q}</dt>
                <dd className="mt-1.5 max-w-[75ch] text-[14px] leading-relaxed text-[var(--ink-2)]">
                  {faq.a}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </div>
  );
};
