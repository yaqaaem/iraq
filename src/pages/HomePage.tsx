import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Bookmark,
  BookOpen,
  Building2,
  Car,
  Clock,
  Coins,
  Compass,
  FileText,
  Heart,
  HeartHandshake,
  Home,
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
  Users,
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

interface ServiceHubDef {
  id: string;
  title: string;
  subtitle: string;
  catKey: string;
  categoryIds: string[];
  icon: React.ComponentType<{ className?: string }>;
}

const SERVICE_HUBS: ServiceHubDef[] = [
  {
    id: 'hub-economy',
    title: 'اقتصاد، ارز و بازار',
    subtitle: 'مبدل چهارارزی، رجیستری گوشی، طلا، مولّده، اسکناس و دنگ‌حساب',
    catKey: 'yellow',
    categoryIds: ['cat-01'],
    icon: Coins,
  },
  {
    id: 'hub-living',
    title: 'زندگی، اسکان و سلامت',
    subtitle: 'مسیر ورود، اجاره خانه، بودجه، فحص الوافدین و درمانگاه‌ها',
    catKey: 'mint',
    categoryIds: ['cat-04', 'cat-06'],
    icon: Home,
  },
  {
    id: 'hub-admin',
    title: 'اقامت، بانک، مدارس و نهادها',
    subtitle: 'کارت سکن، گواهینامه، بانک، آی‌پی ایران، مدارس و نمایندگی‌ها',
    catKey: 'cyan',
    categoryIds: ['cat-07', 'cat-05'],
    icon: Building2,
  },
  {
    id: 'hub-hawza',
    title: 'حوزه، تقویم و ابزار شرعی',
    subtitle: 'ساعت و تعطیلات دوکشوری، اوقات شرعی، دروس و شهریه، اوزان فقهی و خمس',
    catKey: 'lavender',
    categoryIds: ['cat-02', 'cat-03', 'cat-12'],
    icon: BookOpen,
  },
  {
    id: 'hub-travel',
    title: 'سفر، مرز و خودرو',
    subtitle: 'بلیط لحظه‌آخری نجف، کاپوتاژ خودرو، سفر زمینی/هوایی و یادآور گذرنامه',
    catKey: 'acid',
    categoryIds: ['cat-08'],
    icon: Plane,
  },
  {
    id: 'hub-community',
    title: 'جامعه و همیاری ایرانیان',
    subtitle: 'زیارت رایگان کربلا، مترجم، نیازمندی‌ها، دیوار مهربانی و پیوندکده‌ها',
    catKey: 'rose',
    categoryIds: ['cat-09'],
    icon: Users,
  },
  {
    id: 'hub-docs',
    title: 'اسناد، PDF و نامه‌نگاری',
    subtitle: 'تبدیل آفلاین PDF و عکس، واترمارک امن مدارک و الگوهای نامه عربی',
    catKey: 'blue',
    categoryIds: ['cat-11'],
    icon: FileText,
  },
  {
    id: 'hub-daily',
    title: 'سیم‌کارت و ارتباطات روزمره',
    subtitle: 'کدهای زین، آسیاسل و کورک، شماره‌های اضطراری، مکالمه عراقی و کارت تاکسی',
    catKey: 'orange',
    categoryIds: ['cat-10'],
    icon: Smartphone,
  },
];

const QUICK_ACTIONS = [
  { id: '1', title: 'مبدل چهارارزی بازار', route: '#/tool/1', catKey: 'yellow', icon: Coins },
  { id: '8', title: 'طلای ۲۱ عراق ↔ ۱۸ تهران', route: '#/tool/8', catKey: 'yellow', icon: Scale },
  { id: '62', title: 'بلیط لحظه‌آخری نجف', route: '#/tool/62', catKey: 'acid', icon: Plane },
  { id: '63', title: 'کاپوتاژ خودرو ایران↔عراق', route: '#/tool/63', catKey: 'acid', icon: Car },
  { id: '2', title: 'محاسبه رجیستری گوشی', route: '#/tool/2', catKey: 'yellow', icon: Smartphone },
  { id: '49', title: 'کدهای زین و آسیاسل', route: '#/tool/49', catKey: 'mint', icon: Smartphone },
];

const INTENT_EXAMPLES = [
  { label: 'رجیستری گوشی', query: 'رجیستری' },
  { label: 'فحص الوافدین', query: 'آزمایش اقامت' },
  { label: 'بطاقة السكن', query: 'بطاقة السكن' },
  { label: 'کد زین و آسیاسل', query: 'زین' },
  { label: 'طلای ۲۱ عیار', query: 'طلا' },
  { label: 'مثقال شرعی', query: 'مثقال شرعی' },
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
    q: 'آیا برای استفاده از ابزارهای عراقیار نیاز به ثبت‌نام است؟',
    a: 'برای ۵۰+ ابزار محاسباتی، راهنماها، چک‌لیست‌ها و ابزارهای PDF هیچ ثبت‌نامی لازم نیست و پردازش روی مرورگر خودتان انجام می‌شود. تنها برای ثبت آگهی یا اعلامیه در بخش‌های تعاملی جامعه، ورود اختیاری با حساب کاربری در دسترس است.',
  },
  {
    q: 'هزینه رجیستری گوشی مسافری چگونه محاسبه می‌شود؟',
    a: 'ارزش گوشی بر اساس نرخ روز به یورو تبدیل می‌شود و تعرفه ۵ پله‌ای ۱۴۰۵ (۶٪ گوشی هوشمند زیر ۶۰۰ یورو، ۱۶٪ گوشی ساده زیر ۱۵۰ یورو، ۱۷٪ دقیقاً ۶۰۰ یورو، ۲۵٪ بین ۶۰۰ تا ۹۰۰ یورو و ۴۰٪ بالای ۹۰۰ یورو) همراه با ۱۰٪ ارزش افزوده، ۱٪ هلال‌احمر و گزینه‌های پسماند/ماده ۲۸ محاسبه می‌گردد. مبنای نهایی گمرک نرخ یوروی سنا و جدول TSC است.',
  },
  {
    q: 'نرخ ارز دینار، دلار و طلا چگونه به‌روزرسانی می‌شود؟',
    a: 'نرخ‌های مرجع روزانه روی سایت به‌روزرسانی می‌شوند و در عین حال در مبدل ارز و مقایسه طلا همیشه می‌توانید نرخ صرافی یا طلافروشی محله خود را دستی وارد کنید.',
  },
  {
    q: 'آیا می‌توانم از چک‌لیست‌ها و نشان‌شده‌های خودم پشتیبان بگیرم؟',
    a: 'بله؛ همه تنظیمات، یادآورها و چک‌لیست‌های شخصی روی مرورگر دستگاه شما ذخیره می‌شوند و از بخش «تنظیمات» می‌توانید فایل پشتیبان دریافت یا روی گوشی جدید بازیابی کنید.',
  },
];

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
  const [activeHubId, setActiveHubId] = useState<string>('hub-economy');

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

  const selectedCategoryView = useMemo(() => {
    if (activeCategory === 'all') return null;
    return activeCategories.find((c) => c.id === activeCategory) ?? null;
  }, [activeCategories, activeCategory]);

  const hubsWithItems = useMemo(
    () =>
      SERVICE_HUBS.map((hub) => ({
        ...hub,
        items: ACTIVE_ITEMS.filter((i) => hub.categoryIds.includes(i.categoryId)),
      })),
    []
  );

  const activeHub = useMemo(
    () => hubsWithItems.find((h) => h.id === activeHubId) ?? hubsWithItems[0],
    [hubsWithItems, activeHubId]
  );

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

  const totalClicksRecorded = useMemo(
    () => Object.values(clickStats).reduce((s, n) => s + (Number(n) || 0), 0),
    [clickStats]
  );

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
    <div className="flex flex-col gap-10 md:gap-14 pb-6">
      {/* =====================================================================
          SECTION 0: Compact v5 Hero + Intent Search Bar | Live Today Card
         ===================================================================== */}
      {activeCategory === 'all' && (
        <section
          aria-label="عراقیار — همه چیز برای زندگی در عراق"
          className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-8"
        >
          {/* Start Column: Focused Headline + Intent Bar + Primary CTAs */}
          <div className="anim-rise flex flex-col justify-between gap-5">
            <div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] font-bold text-[var(--ink-3)]">
                <span>{formatFaNumber(ACTIVE_ITEMS.length)} ابزار و راهنمای فعال</span>
                <span aria-hidden="true">·</span>
                <span>شهر فعال: {city}</span>
                <span aria-hidden="true">·</span>
                <span>قابل نصب روی گوشی</span>
              </div>

              <h1 className="mt-3 text-[30px] leading-[1.12] font-black tracking-tight sm:text-[42px] lg:text-[46px] text-balance">
                <span className="mb-1.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1 text-[0.52em] font-black">
                  <span>عراقیار</span>
                  <span className="text-[13px] font-bold text-[var(--ink-3)]">
                    · راهنما و ابزارهای زندگی ایرانیان و طلاب در عراق
                  </span>
                </span>
                چه کاری در عراق دارید؟
                <span className="block mt-1 text-[0.62em] font-extrabold text-[var(--ink-2)]">
                  از{' '}
                  <span data-cat="yellow" className="jk-mark px-2 text-[var(--ink)]">
                    ارز و رجیستری
                  </span>{' '}
                  تا اقامت، حوزه و سفر.
                </span>
              </h1>

              {/* Primary Intent Search Field */}
              <div className="relative mt-5 max-w-xl">
                <Search
                  className="size-4 text-[var(--ink-3)] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={inlineQuery}
                  onChange={(e) => setInlineQuery(e.target.value)}
                  placeholder="جست‌وجو: رجیستری، دینار، بطاقة السكن، فحص، مولده، کد زین، PDF..."
                  className="jk-field w-full h-12 pr-10 pl-10 text-[14px] font-medium placeholder:text-[var(--ink-3)] shadow-[var(--sh-sm)]"
                />
                {inlineQuery && (
                  <button
                    type="button"
                    onClick={() => setInlineQuery('')}
                    aria-label="پاک‌کردن جست‌وجو"
                    className="absolute left-1.5 top-1/2 -translate-y-1/2 flex size-9 items-center justify-center rounded-md text-[var(--ink-3)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>

              {/* Quick Intent Example Chips */}
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-[var(--ink-3)]">پیشنهادها:</span>
                {INTENT_EXAMPLES.map((ex) => (
                  <button
                    key={ex.label}
                    type="button"
                    onClick={() => setInlineQuery(ex.query)}
                    className="rounded-md border border-[var(--edge)] bg-[var(--surface)] px-2 py-1 text-[11.5px] font-bold text-[var(--ink-2)] hover:border-[var(--edge-strong)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    {ex.label}
                  </button>
                ))}
              </div>

              {/* Primary Task CTAs */}
              <div className="mt-5 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate('#/newcomer')}
                  className="jk-btn jk-btn-gold h-11 px-4 text-[13.5px]"
                >
                  <Compass className="size-4" aria-hidden="true" />
                  <span>تازه وارد عراق شده‌ام</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('#/tool/2')}
                  className="jk-press inline-flex h-11 items-center gap-2 rounded-md border border-[var(--edge)] bg-[var(--surface)] px-4 text-[13.5px] font-extrabold text-[var(--ink)] shadow-[var(--sh-sm)] cursor-pointer"
                >
                  <Smartphone className="size-4" aria-hidden="true" />
                  <span>محاسبه رجیستری گوشی</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('#/tool/49')}
                  className="jk-press inline-flex h-11 items-center gap-2 rounded-md border border-[var(--edge)] bg-[var(--surface)] px-4 text-[13.5px] font-extrabold text-[var(--ink)] shadow-[var(--sh-sm)] cursor-pointer"
                >
                  <MessageSquare className="size-4" aria-hidden="true" />
                  <span>کدهای سیم‌کارت و اضطراری</span>
                </button>
              </div>
            </div>
          </div>

          {/* End Column: Live Today Summary Card */}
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
          INLINE SEARCH RESULTS (Shown immediately when typing)
         ===================================================================== */}
      {isSearching && (
        <section aria-label="نتایج جست‌وجو" className="space-y-4 anim-fade">
          <div className="flex items-end gap-4">
            <h2 className="text-[20px] sm:text-[22px] leading-none font-black tracking-tight">
              نتایج جست‌وجو ({formatFaNumber(searchResults.length)})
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
          CATEGORY VIEW (When a specific category is selected from Sidebar)
         ===================================================================== */}
      {!isSearching && selectedCategoryView && (
        <section
          data-cat={selectedCategoryView.theme.catKey}
          aria-labelledby={`sec-${selectedCategoryView.id}`}
          className="space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="jk-label flex items-center gap-2">
                <span className="rounded-[4px] border border-[var(--edge-strong)] bg-[var(--cat)] px-1.5 py-0.5 font-mono text-[11px] font-black text-[#111]">
                  {selectedCategoryView.theme.number}
                </span>
                <span>{selectedCategoryView.shortTitle}</span>
              </p>
              <h2
                id={`sec-${selectedCategoryView.id}`}
                className="mt-2 text-[26px] leading-[1.08] font-black tracking-tight md:text-[34px]"
              >
                {selectedCategoryView.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className="jk-chip"
            >
              <LayoutGrid className="size-3.5" aria-hidden="true" />
              <span>نمایش صفحه اصلی و همه هاب‌ها</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {selectedCategoryView.items.map((item) => {
              const Icon = getItemIcon(item.id, selectedCategoryView.id);
              const isSaved = bookmarks.includes(String(item.id));
              return (
                <div
                  key={item.id}
                  data-cat={selectedCategoryView.theme.catKey}
                  className="jk-card jk-press group flex flex-col justify-between p-4 gap-3"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => onNavigate(item.route)}
                      className="flex items-start gap-3 text-right flex-1 min-w-0 cursor-pointer"
                    >
                      <span
                        data-cat={selectedCategoryView.theme.catKey}
                        aria-hidden="true"
                        className="flex size-10 shrink-0 items-center justify-center rounded-[6px] border-2 border-[var(--edge-strong)] bg-[var(--cat)] text-[#111]"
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
                      <ArrowLeft className="size-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* =====================================================================
          SECTION 1: Quick Access Strip (6 Most-Needed Instant Actions)
         ===================================================================== */}
      {!isSearching && activeCategory === 'all' && (
        <section aria-labelledby="quick-h">
          <div className="mb-3.5 flex items-end gap-4">
            <h2 id="quick-h" className="text-[20px] sm:text-[22px] leading-none font-black tracking-tight">
              دسترسی فوری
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
                    className="jk-press group flex h-full min-h-[58px] w-[198px] md:w-full items-center gap-2.5 rounded-[var(--r)] border border-[var(--edge)] bg-[var(--surface)] p-2 pe-3 text-right shadow-[var(--sh-sm)] cursor-pointer"
                  >
                    <span
                      data-cat={qa.catKey}
                      aria-hidden="true"
                      className="flex size-9 shrink-0 items-center justify-center rounded-[6px] border-2 border-[var(--edge-strong)] bg-[var(--cat)] text-[#111] transition-transform duration-[var(--dur-fast)] group-hover:rotate-[-6deg]"
                    >
                      <Icon className="size-4" />
                    </span>
                    <span className="text-[13px] leading-tight font-black text-[var(--ink)]">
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
          SECTION 2: 8 Service Hubs (All 53 Tools Organized Cleanly Without Clutter)
         ===================================================================== */}
      {!isSearching && activeCategory === 'all' && (
        <section aria-labelledby="hubs-h" className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex items-end gap-4 flex-1 min-w-[200px]">
              <h2 id="hubs-h" className="text-[22px] sm:text-[26px] leading-none font-black tracking-tight">
                ۸ محور خدمات عراقیار
              </h2>
              <span className="jk-rule-expand flex-1" aria-hidden="true" />
            </div>
            <button
              type="button"
              onClick={() => onNavigate('#/dossiers')}
              className="jk-chip !min-h-[34px] !text-xs"
            >
              <BookOpen className="size-3.5" aria-hidden="true" />
              <span>کتابخانه راهنماها و پرونده‌ها</span>
            </button>
          </div>

          {/* 8 Hub Selector Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {hubsWithItems.map((hub) => {
              const Icon = hub.icon;
              const isSelected = hub.id === activeHub.id;
              return (
                <button
                  key={hub.id}
                  type="button"
                  data-cat={hub.catKey}
                  onClick={() => setActiveHubId(hub.id)}
                  className={`jk-press text-right rounded-[var(--r-lg)] border-2 p-3.5 flex flex-col justify-between gap-2.5 cursor-pointer transition-all ${
                    isSelected
                      ? 'border-[var(--edge-strong)] bg-[var(--cat-tint)] shadow-[var(--sh)]'
                      : 'border-[var(--edge)] bg-[var(--surface)] hover:border-[var(--edge-strong)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      data-cat={hub.catKey}
                      className="flex size-9 shrink-0 items-center justify-center rounded-[6px] border-2 border-[var(--edge-strong)] bg-[var(--cat)] text-[#111]"
                    >
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-[11px] font-black text-[var(--ink-3)] tabular-nums">
                      {formatFaNumber(hub.items.length)} ابزار
                    </span>
                  </div>
                  <div>
                    <div className="text-[13.5px] sm:text-[14.5px] font-black text-[var(--ink)] leading-snug">
                      {hub.title}
                    </div>
                    <p className="mt-1 text-[11.5px] text-[var(--ink-2)] leading-relaxed line-clamp-2">
                      {hub.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Hub Tools Grid */}
          <div
            data-cat={activeHub.catKey}
            className="jk-card p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--line-soft)]">
              <div>
                <h3 className="text-base sm:text-lg font-black text-[var(--ink)]">
                  {activeHub.title}
                </h3>
                <p className="text-xs text-[var(--ink-2)] mt-0.5">{activeHub.subtitle}</p>
              </div>
              <span className="rounded-md border border-[var(--edge)] bg-[var(--paper-2)] px-2.5 py-1 text-xs font-extrabold tabular-nums">
                {formatFaNumber(activeHub.items.length)} ابزار و راهنما
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {activeHub.items.map((item) => {
                const theme = getCategoryTheme(item.categoryId);
                const Icon = getItemIcon(item.id, item.categoryId);
                const isSaved = bookmarks.includes(String(item.id));
                return (
                  <div
                    key={item.id}
                    data-cat={theme.catKey}
                    className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)]/70 hover:bg-[var(--surface)] hover:border-[var(--edge-strong)] p-3.5 flex flex-col justify-between gap-3 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <button
                        type="button"
                        onClick={() => onNavigate(item.route)}
                        className="flex items-start gap-2.5 text-right flex-1 min-w-0 cursor-pointer"
                      >
                        <span
                          data-cat={theme.catKey}
                          aria-hidden="true"
                          className="flex size-9 shrink-0 items-center justify-center rounded-[6px] border-2 border-[var(--edge-strong)] bg-[var(--cat)] text-[#111]"
                        >
                          <Icon className="size-4" />
                        </span>
                        <div className="min-w-0">
                          <h4 className="text-[13.5px] font-black leading-snug text-[var(--ink)]">
                            {item.outcomeTitle}
                          </h4>
                          <p className="mt-1 text-[12px] text-[var(--ink-2)] line-clamp-2 leading-relaxed">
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
                        <Bookmark className="size-3.5" fill={isSaved ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-[var(--line-soft)] text-[11px] font-bold text-[var(--ink-3)]">
                      <span className="truncate">{item.title}</span>
                      <button
                        type="button"
                        onClick={() => onNavigate(item.route)}
                        className="inline-flex items-center gap-1 text-[var(--ink)] hover:underline shrink-0 cursor-pointer"
                      >
                        <span>ورود</span>
                        <ArrowLeft className="size-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* =====================================================================
          SECTION 3: Direct Non-AI Last-Minute Flight Deals Showcase
         ===================================================================== */}
      {!isSearching && activeCategory === 'all' && (
        <FlightDealsStrip
          iqdToman={effectiveIqdToman}
          compact
          onNavigate={onNavigate}
        />
      )}

      {/* =====================================================================
          SECTION 4: Interactive Community Platforms Hub
         ===================================================================== */}
      {!isSearching && activeCategory === 'all' && (
        <section aria-labelledby="comm-h" className="space-y-4">
          <div className="flex items-end gap-4">
            <h2 id="comm-h" className="text-[20px] sm:text-[22px] leading-none font-black tracking-tight">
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
          SECTION 5: Interactive Iraq Cities & Live Prayer Map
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
          SECTION 6: My Services (Recent + Bookmarks)
         ===================================================================== */}
      {!isSearching && activeCategory === 'all' && (
        <section aria-label="خدمات من" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <div className="mb-3 flex items-end gap-4">
              <h2 className="text-[18px] sm:text-[20px] leading-none font-black tracking-tight">
                آخرین ابزارهای بازشده
              </h2>
              <span className="h-px flex-1 bg-[var(--edge)]" aria-hidden="true" />
            </div>

            {recentItems.length === 0 ? (
              <div className="jk-card-flat flex min-h-[112px] flex-col items-start justify-center gap-1.5 border-dashed p-5">
                <div className="flex items-center gap-2 text-[14px] font-black text-[var(--ink)]">
                  <Clock className="size-4 text-[var(--ink-3)]" />
                  <span>هنوز ابزاری باز نکرده‌اید</span>
                </div>
                <p className="text-[12.5px] text-[var(--ink-3)] leading-relaxed">
                  هر ابزار یا راهنمایی که باز کنید روی همین دستگاه ذخیره می‌شود تا دفعه بعد سریع‌تر به آن برگردید.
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

          <div>
            <div className="mb-3 flex items-end gap-4">
              <h2 className="text-[18px] sm:text-[20px] leading-none font-black tracking-tight">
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
              <div className="jk-card flex min-h-[112px] flex-col items-start justify-center gap-1.5 p-5">
                <div className="flex items-center gap-2 text-[14px] font-black text-[var(--ink)]">
                  <Bookmark className="size-4 text-[var(--ink-3)]" />
                  <span>ابزارهای محبوبتان را پین کنید</span>
                </div>
                <p className="text-[12.5px] text-[var(--ink-3)] leading-relaxed">
                  روی آیکون نشان کنار هر ابزار بزنید تا همیشه اینجا و در منوی کناری در دسترس باشد.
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
          SECTION 7: Popular / Recommended Tools Showcase (Honest Ranking Label)
         ===================================================================== */}
      {!isSearching && activeCategory === 'all' && (
        <section
          aria-labelledby="most-h"
          className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-8"
        >
          <div>
            <p className="jk-label">
              {totalClicksRecorded > 0 ? 'بر اساس استفاده تجمیعی کاربران' : 'پیشنهادهای پرکاربرد'}
            </p>
            <h2
              id="most-h"
              className="mt-2 text-[28px] leading-[1.06] font-black tracking-tight md:text-[36px]"
            >
              {totalClicksRecorded > 0 ? 'بیشترین درخواست‌ها' : 'ابزارهای پرکاربرد'}
            </h2>
            <p className="mt-3 max-w-xs text-[13.5px] font-medium text-[var(--ink-2)] leading-relaxed">
              {totalClicksRecorded > 0
                ? 'رتبه‌بندی ابزارها بر اساس شمارش ناشناس و تجمیعی بازدید کاربران.'
                : 'مهم‌ترین ابزارهایی که مسافران، مقیمان و طلاب نجف بیش از همه به آن نیاز دارند.'}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('#/popular')}
              className="mt-4 jk-btn !min-h-[38px] !text-xs"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>مشاهده جدول کامل</span>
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
                    <span className="w-7 shrink-0 font-mono text-[17px] leading-none font-black text-[var(--ink-3)] tabular-nums group-hover:text-[var(--ink)]">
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
                      <span className="block truncate text-[13.5px] font-black text-[var(--ink)]">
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
          SECTION 8: Honest Privacy & Local-First Showcase
         ===================================================================== */}
      {!isSearching && activeCategory === 'all' && (
        <section aria-labelledby="sec-privacy" data-cat="cyan">
          <div className="jk-card-ink overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.85fr)]">
              <div className="p-6 md:p-9 lg:border-e border-[var(--paper)]/20">
                <p className="flex items-center gap-2 text-[12px] font-bold text-[var(--paper)]/80">
                  <span className="rounded-[4px] border-2 border-[var(--paper)] bg-[var(--cyan)] px-1.5 py-0.5 font-mono text-[11px] font-black text-[#111]">
                    حریم خصوصی شفاف
                  </span>
                  <span>محاسبات و مدارک روی دستگاه شما</span>
                </p>

                <h2
                  id="sec-privacy"
                  className="mt-3 text-[28px] leading-[1.12] font-black tracking-tight md:text-[40px]"
                >
                  اسناد و محاسبات شخصی شما{' '}
                  <span className="jk-mark rotate-[-1.5deg] bg-[var(--cyan)] text-[#111] px-2">
                    محلی
                  </span>{' '}
                  می‌مانند.
                </h2>

                <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <li className="flex gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-md border-2 border-[var(--paper)] bg-[var(--cyan)] text-[#111]">
                      <ShieldCheck className="size-4" />
                    </span>
                    <span>
                      <span className="block font-extrabold">بدون آپلود فایل و مدرک</span>
                      <span className="block text-[12.5px] opacity-80">
                        تبدیل PDF، واترمارک گذرنامه، بودجه و یادآورها کاملاً داخل مرورگر شما پردازش می‌شوند.
                      </span>
                    </span>
                  </li>
                  <li className="flex gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-md border-2 border-[var(--paper)] bg-[var(--cyan)] text-[#111]">
                      <Users className="size-4" />
                    </span>
                    <span>
                      <span className="block font-extrabold">حساب کاربری فقط در بخش جامعه</span>
                      <span className="block text-[12.5px] opacity-80">
                        تنها در صورت ثبت آگهی یا اعلامیه در بخش جامعه، اطلاعات آگهی با ورود اختیاری ذخیره می‌شود.
                      </span>
                    </span>
                  </li>
                  <li className="flex gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-md border-2 border-[var(--paper)] bg-[var(--cyan)] text-[#111]">
                      <WifiOff className="size-4" />
                    </span>
                    <span>
                      <span className="block font-extrabold">سبک و قابل نصب (PWA)</span>
                      <span className="block text-[12.5px] opacity-80">
                        مناسب اینترنت ضعیف و قابل افزودن به صفحه اصلی گوشی برای دسترسی سریع.
                      </span>
                    </span>
                  </li>
                  <li className="flex gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-md border-2 border-[var(--paper)] bg-[var(--cyan)] text-[#111]">
                      <Coins className="size-4" />
                    </span>
                    <span>
                      <span className="block font-extrabold">نرخ روز + اختیار نرخ دستی</span>
                      <span className="block text-[12.5px] opacity-80">
                        نمایش نرخ روز بازار همراه با امکان وارد کردن نرخ صرافی محله در هر زمان.
                      </span>
                    </span>
                  </li>
                </ul>
              </div>

              <div className="p-6 md:p-9 flex flex-col justify-between gap-6 bg-black/15">
                <div className="space-y-3">
                  <div className="text-[13px] font-bold opacity-80">پشتیبان‌گیری یک‌کلیکی</div>
                  <p className="text-[14.5px] leading-relaxed font-medium">
                    می‌توانید تمام چک‌لیست‌ها، بودجه‌های اسکان، یادآور مدارک و نشان‌شده‌های خود را در یک فایل پشتیبان ذخیره و روی گوشی جدید بازیابی کنید.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => onNavigate('#/settings')}
                    className="jk-press inline-flex h-11 items-center gap-2 rounded-md border-2 border-[var(--paper)] bg-[var(--cyan)] px-4 text-[13.5px] font-black text-[#111] cursor-pointer"
                  >
                    <span>تنظیمات و پشتیبان‌گیری</span>
                    <ArrowLeft className="size-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* =====================================================================
          FAQ SECTION
         ===================================================================== */}
      {!isSearching && activeCategory === 'all' && (
        <section aria-labelledby="faq-h">
          <div className="mb-4 flex items-end gap-4">
            <h2 id="faq-h" className="text-[20px] sm:text-[22px] leading-none font-black tracking-tight">
              پرسش‌های پرتکرار
            </h2>
            <span className="h-px flex-1 bg-[var(--edge)]" aria-hidden="true" />
          </div>

          <dl className="flex flex-col divide-y divide-[var(--line-soft)] border-y border-[var(--edge)]">
            {FAQ_ITEMS.map((faq) => (
              <div key={faq.q} className="py-4">
                <dt className="text-[15px] font-black text-[var(--ink)]">{faq.q}</dt>
                <dd className="mt-1.5 max-w-[75ch] text-[13.5px] leading-relaxed text-[var(--ink-2)]">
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
