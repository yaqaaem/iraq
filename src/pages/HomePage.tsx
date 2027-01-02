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
  MapPin,
  Megaphone,
  MessageSquare,
  Plane,
  Scale,
  ScrollText,
  Search,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { ACTIVE_ITEMS, CATEGORIES } from '../data/catalog';
import { FlightDealsStrip } from '../components/FlightDealsStrip';
import { IraqCitiesMap } from '../components/IraqCitiesMap';
import { RecommendSiteModal } from '../components/RecommendSiteModal';
import { TodaySummary } from '../components/TodaySummary';
import { getCategoryTheme, getItemIcon } from '../lib/catTheme';
import { formatFaNumber, normalizeSearchText } from '../lib/text';
import { Lock } from 'lucide-react';
import type { SharePresetId } from '../lib/recommendSite';
import type { VisualThemeId } from '../lib/themeManager';
import type { CityId, LoadedDataset, ManualRates, UserPersona } from '../types/data';

interface HomePageProps {
  city: CityId;
  onSelectCity: (city: CityId) => void;
  activeCategory: string;
  onSelectCategory: (catId: string) => void;
  dataset: LoadedDataset;
  manualRates: ManualRates;
  persona?: UserPersona;
  onSelectPersona?: (persona: UserPersona) => void;
  visualTheme?: VisualThemeId;
  bookmarks: string[];
  recentIds: string[];
  clickStats: Record<string, number>;
  onToggleBookmark: (itemId: string) => void;
  onNavigate: (route: string) => void;
}

interface ServiceHubDef {
  id: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  categoryIds: string[];
  icon: React.ComponentType<{ className?: string }>;
}

const SERVICE_HUBS: ServiceHubDef[] = [
  {
    id: 'hub-economy',
    title: 'اقتصاد، ارز و بازار',
    shortTitle: 'ارز و بازار',
    subtitle: 'مبدل چهارارزی، رجیستری گوشی، طلا، مولّده، اسکناس و دنگ‌حساب',
    categoryIds: ['cat-01'],
    icon: Coins,
  },
  {
    id: 'hub-living',
    title: 'زندگی، اسکان و سلامت',
    shortTitle: 'اسکان و سلامت',
    subtitle: 'مسیر ورود، اجاره خانه، بودجه، فحص الوافدین و درمانگاه‌ها',
    categoryIds: ['cat-04', 'cat-06'],
    icon: Home,
  },
  {
    id: 'hub-admin',
    title: 'اقامت، بانک، مدارس و نهادها',
    shortTitle: 'اقامت و اداری',
    subtitle: 'کارت سکن، گواهینامه، بانک، آی‌پی ایران، مدارس و نمایندگی‌ها',
    categoryIds: ['cat-07', 'cat-05'],
    icon: Building2,
  },
  {
    id: 'hub-hawza',
    title: 'حوزه، تقویم و ابزار شرعی',
    shortTitle: 'حوزه و شرعی',
    subtitle: 'ساعت و تعطیلات دوکشوری، اوقات شرعی، دروس و شهریه، اوزان فقهی و خمس',
    categoryIds: ['cat-02', 'cat-03', 'cat-12'],
    icon: BookOpen,
  },
  {
    id: 'hub-travel',
    title: 'سفر، مرز و خودرو',
    shortTitle: 'سفر و مرز',
    subtitle: 'بلیط لحظه‌آخری نجف، کاپوتاژ خودرو، سفر زمینی/هوایی و یادآور گذرنامه',
    categoryIds: ['cat-08'],
    icon: Plane,
  },
  {
    id: 'hub-community',
    title: 'جامعه و همیاری ایرانیان',
    shortTitle: 'جامعه و همیاری',
    subtitle: 'هم‌سفری رایگان عتبات و مرزها، مترجم، نیازمندی‌ها، دیوار مهربانی و پیوندکده‌ها',
    categoryIds: ['cat-09'],
    icon: Users,
  },
  {
    id: 'hub-docs',
    title: 'اسناد، PDF و نامه‌نگاری',
    shortTitle: 'PDF و اسناد',
    subtitle: 'تبدیل آفلاین PDF و عکس، واترمارک امن مدارک و الگوهای نامه عربی',
    categoryIds: ['cat-11'],
    icon: FileText,
  },
  {
    id: 'hub-daily',
    title: 'سیم‌کارت و ارتباطات روزمره',
    shortTitle: 'سیم‌کارت و تماس',
    subtitle: 'کدهای زین، آسیاسل و کورک، شماره‌های اضطراری، مکالمه عراقی و کارت تاکسی',
    categoryIds: ['cat-10'],
    icon: Smartphone,
  },
];

const QUICK_ACTIONS = [
  { id: '65', title: 'هم‌سفری رایگان عتبات و مرزها', route: '#/community/ziyarat', icon: HeartHandshake, featured: true },
  { id: '1', title: 'مبدل چهارارزی بازار', route: '#/tool/1', icon: Coins, featured: false },
  { id: '8', title: 'طلای ۲۱ عراق ↔ ۱۸ تهران', route: '#/tool/8', icon: Scale, featured: false },
  { id: '62', title: 'بلیط لحظه‌آخری نجف', route: '#/tool/62', icon: Plane, featured: false },
  { id: '2', title: 'محاسبه رجیستری گوشی', route: '#/tool/2', icon: Smartphone, featured: false },
  { id: '49', title: 'کدهای زین و آسیاسل', route: '#/tool/49', icon: Smartphone, featured: false },
];

const PERSONA_DEFS: {
  id: UserPersona;
  label: string;
  actions: Array<{
    id: string;
    title: string;
    route: string;
    icon: React.ComponentType<{ className?: string }>;
    featured?: boolean;
  }>;
}[] = [
  { id: 'all', label: 'همه خدمات', actions: QUICK_ACTIONS },
  {
    id: 'pilgrim',
    label: 'زائر عتبات',
    actions: [
      { id: '65', title: 'هم‌سفری رایگان عتبات و مرزها', route: '#/community/ziyarat', icon: HeartHandshake },
      { id: '1', title: 'مبدل دینار و تومان', route: '#/tool/1', icon: Coins },
      { id: '52', title: 'مکالمه و کارت تاکسی', route: '#/tool/52', icon: Languages },
      { id: '49', title: 'کدهای زین و آسیاسل', route: '#/tool/49', icon: Smartphone },
      { id: '62', title: 'بلیط لحظه‌آخری نجف', route: '#/tool/62', icon: Plane },
      { id: 'vault', title: 'گاوصندوق گذرنامه', route: '#/vault', icon: Lock },
    ],
  },
  {
    id: 'talabeh',
    label: 'طلبه نجف',
    actions: [
      { id: '75', title: 'حوزه‌یار نجف', route: '#/scenario/hawza-hub', icon: BookOpen },
      { id: '69', title: 'اعلامیه‌های طلاب', route: '#/community/talabeh', icon: ScrollText },
      { id: '1', title: 'مبدل چهارارزی بازار', route: '#/tool/1', icon: Coins },
      { id: '56', title: 'الگوهای نامه عربی', route: '#/tool/56', icon: FileText },
      { id: '47', title: 'یادآور اقامت و گذرنامه', route: '#/tool/47', icon: ShieldCheck },
      { id: 'vault', title: 'گاوصندوق مدارک', route: '#/vault', icon: Lock },
    ],
  },
  {
    id: 'family',
    label: 'خانواده مقیم',
    actions: [
      { id: 'nc', title: 'چک‌لیست تازه‌وارد', route: '#/newcomer', icon: Compass },
      { id: '1', title: 'مبدل چهارارزی بازار', route: '#/tool/1', icon: Coins },
      { id: '47', title: 'یادآور اقامت خانواده', route: '#/tool/47', icon: ShieldCheck },
      { id: '67', title: 'نیازمندی‌ها و مسکن', route: '#/community/needs', icon: Megaphone },
      { id: '8', title: 'طلای ۲۱ عراق ↔ تهران', route: '#/tool/8', icon: Scale },
      { id: 'vault', title: 'گاوصندوق مدارک', route: '#/vault', icon: Lock },
    ],
  },
  {
    id: 'traveler',
    label: 'مسافر و مرز',
    actions: [
      { id: '65', title: 'هم‌سفری رایگان مرزها', route: '#/community/ziyarat', icon: HeartHandshake },
      { id: '62', title: 'بلیط لحظه‌آخری نجف', route: '#/tool/62', icon: Plane },
      { id: '63', title: 'کاپوتاژ خودرو', route: '#/tool/63', icon: Car },
      { id: '2', title: 'رجیستری گوشی ۱۴۰۵', route: '#/tool/2', icon: Smartphone },
      { id: '1', title: 'نرخ ارز ایران و عراق', route: '#/tool/1', icon: Coins },
      { id: 'vault', title: 'گاوصندوق مدارک', route: '#/vault', icon: Lock },
    ],
  },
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
    title: 'هم‌سفری رایگان عتبات و مرزها',
    desc: 'نجف، کربلا، کاظمین، سامرا و مرزهای مهران، شلمچه، چذابه (اهواز) و خسروی',
    route: '#/community/ziyarat',
    icon: HeartHandshake,
  },
  {
    id: '66',
    title: 'درخواست و معرفی مترجم',
    desc: 'بیمارستان، اداره اقامت، مسکن و امور حقوقی',
    route: '#/community/translators',
    icon: Languages,
  },
  {
    id: '67',
    title: 'نیازمندی‌های ایرانیان عراق',
    desc: 'مسکن، هم‌خانه، لوازم منزل، کتاب و خدمات',
    route: '#/community/needs',
    icon: Megaphone,
  },
  {
    id: '68',
    title: 'دیوار مهربانی',
    desc: 'اهدای رایگان لوازم و کتاب یا ثبت نیاز محترمانه',
    route: '#/community/kindness',
    icon: Heart,
  },
  {
    id: '69',
    title: 'اعلامیه‌های طلاب',
    desc: 'ثبت اعلامیه درس، مباحثه، همایش و اسکان با ایمیل',
    route: '#/community/talabeh',
    icon: ScrollText,
  },
];

const STRATEGIC_SCENARIOS = [
  { id: '70', title: 'عراقیار من', desc: 'میز کار شخصی مقیم، طلبه، خانواده و زائر', route: '#/scenario/my-iraqyar', icon: Home },
  { id: '71', title: 'رصدخانه اقتصادی', desc: 'ارز، طلا، رجیستری، مولّده و دفتر هزینه', route: '#/scenario/economy-hub', icon: Coins },
  { id: '72', title: 'دستیار هوشمند مستند', desc: 'پاسخ منبع‌دار بدون حدس + پرسش‌های پرتکرار', route: '#/scenario/assistant', icon: Sparkles },
  { id: '73', title: 'اطلس زندگی شهرمحور', desc: 'محله‌ها، مدارس، درمان و مراکز هر شهر', route: '#/scenario/atlas', icon: MapPin },
  { id: '74', title: 'شبکه جامعه و همیاری', desc: 'هم‌سفری رایگان عتبات و مرزها، مترجم، نیازمندی‌ها و کتاب‌یار', route: '#/scenario/community-hub', icon: HeartHandshake },
  { id: '75', title: 'حوزه‌یار نجف', desc: 'دروس، شهریه، کتابخانه‌ها، مباحثه و واژه‌نامه', route: '#/scenario/hawza-hub', icon: BookOpen },
  { id: '76', title: 'میز خدمات اداری', desc: 'تصمیم‌یار اقامت، فحص، سکن و جلد پرونده', route: '#/scenario/admin-desk', icon: ShieldCheck },
  { id: '77', title: 'همراه سفر ایران↔عراق', desc: 'بلیط نجف، مرزها، کاپوتاژ و حمل کتاب', route: '#/scenario/travel-hub', icon: Plane },
];

const MOST_USED_IDS = [1, 2, 8, 62, 63, 49, 52, 65];

const FAQ_ITEMS = [
  {
    q: 'آیا برای استفاده از ابزارهای عراقیار نیاز به ثبت‌نام است؟',
    a: 'برای بیش از ۹۰ ابزار محاسباتی، راهنماها، چک‌لیست‌ها، سناریوهای راهبردی و ابزارهای PDF هیچ ثبت‌نامی لازم نیست و پردازش روی مرورگر خودتان انجام می‌شود. تنها برای ثبت آگهی یا اعلامیه در بخش‌های تعاملی جامعه، ورود اختیاری با حساب کاربری در دسترس است.',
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
  persona = 'all',
  onSelectPersona,
  visualTheme = 'najaf',
  bookmarks,
  recentIds,
  clickStats,
  onToggleBookmark,
  onNavigate,
}) => {
  const [inlineQuery, setInlineQuery] = useState('');
  const [activeHubId, setActiveHubId] = useState<string>('hub-economy');
  const [recommendOpen, setRecommendOpen] = useState(false);
  const [recommendPreset, setRecommendPreset] = useState<SharePresetId>('general');

  const openRecommendModal = (preset: SharePresetId = 'general') => {
    setRecommendPreset(preset);
    setRecommendOpen(true);
  };
  const isFintech = visualTheme === 'fintech';
  const isMesopotamia = visualTheme === 'mesopotamia';

  const activePersonaDef = useMemo(
    () => PERSONA_DEFS.find((p) => p.id === persona) ?? PERSONA_DEFS[0],
    [persona]
  );

  const fileIqd = dataset.rates?.records.find((r) => r.currency === 'IQD')?.tomanPerUnit ?? null;
  const fileUsd = dataset.rates?.records.find((r) => r.currency === 'USD')?.tomanPerUnit ?? null;
  const effectiveIqdToman = manualRates.iqdToman ?? fileIqd;
  const effectiveUsdToman = manualRates.usdToman ?? fileUsd;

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
    <div
      className={`flex flex-col pb-6 ${
        isFintech ? 'gap-8 md:gap-10' : isMesopotamia ? 'gap-14 md:gap-18' : 'gap-12 md:gap-16'
      }`}
    >
      {/* =====================================================================
          THEME B (`fintech`): Live Compact Command Ticker Strip
         ===================================================================== */}
      {activeCategory === 'all' && isFintech && (
        <div
          aria-label="نوار خلاصه لحظه‌ای ترمینال"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--r)] border border-[var(--edge)] bg-[var(--surface)] px-3.5 py-2 text-[12px] tabular-nums"
        >
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[var(--ink-2)]">
            <span className="font-bold text-[var(--ink)]">ترمینال عراقیار</span>
            <span className="h-3.5 w-px bg-[var(--edge)]" aria-hidden="true" />
            <span>
              شهر فعال: <strong className="text-[var(--ink)]">{city}</strong>
            </span>
            {effectiveIqdToman !== null && (
              <>
                <span className="h-3.5 w-px bg-[var(--edge)]" aria-hidden="true" />
                <span>
                  ۱٬۰۰۰ دینار:{' '}
                  <strong className="text-[var(--accent)]">
                    {formatFaNumber(Math.round(effectiveIqdToman * 1000))} تومان
                  </strong>
                </span>
              </>
            )}
            {effectiveUsdToman !== null && (
              <>
                <span className="h-3.5 w-px bg-[var(--edge)]" aria-hidden="true" />
                <span>
                  دلار تهران:{' '}
                  <strong className="text-[var(--accent-secondary)]">
                    {formatFaNumber(Math.round(effectiveUsdToman))} تومان
                  </strong>
                </span>
              </>
            )}
            <span className="h-3.5 w-px bg-[var(--edge)] hidden sm:inline-block" aria-hidden="true" />
            <span className="hidden sm:inline">
              {formatFaNumber(ACTIVE_ITEMS.length)} ابزار و راهنمای فعال
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('#/tool/1')}
              className="text-[11.5px] font-bold text-[var(--accent)] hover:underline cursor-pointer"
            >
              مبدل ارز ←
            </button>
            <span className="text-[var(--edge-strong)]" aria-hidden="true">|</span>
            <button
              type="button"
              onClick={() => onNavigate('#/tool/62')}
              className="text-[11.5px] font-bold text-[var(--accent-secondary)] hover:underline cursor-pointer"
            >
              تابلو پرواز نجف ←
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
          SECTION 0: Theme-Specific Hero Architecture
            - Najaf (`najaf`): Asymmetric 2-Col Warm Editorial Split
            - Fintech (`fintech`): Dense Command Panel + Docked Metrics Card
            - Mesopotamia (`mesopotamia`): Centered Calligraphic Gallery Hero + Full-Width Summary
         ===================================================================== */}
      {activeCategory === 'all' && isMesopotamia && (
        <section
          aria-label="عراقیار — نگارخانه خدمات زندگی در عراق"
          className="space-y-6"
        >
          <div className="jk-card anim-rise relative overflow-hidden px-5 py-8 sm:px-10 sm:py-11 text-center">
            <div className="mx-auto max-w-3xl space-y-5">
              <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[12px] font-semibold text-[var(--ink-3)] tabular-nums">
                <span>{formatFaNumber(ACTIVE_ITEMS.length)} خدمت و راهنمای فعال</span>
                <span aria-hidden="true">·</span>
                <span>شهر فعال: {city}</span>
                <span aria-hidden="true">·</span>
                <span>پردازش امن در مرورگر</span>
              </div>

              <h1 className="text-[32px] leading-[1.25] font-bold sm:text-[44px] lg:text-[50px] text-[var(--ink)] text-balance">
                چه کاری در عراق دارید؟
                <span className="block mt-2 text-[0.52em] font-semibold text-[var(--ink-2)] leading-[1.6] font-sans">
                  از{' '}
                  <span className="jk-mark jk-hero-accent">ارز و رجیستری</span>{' '}
                  تا اقامت، حوزه نجف و سفرهای ایران و عراق.
                </span>
              </h1>

              {/* Centered Large Capsule Search */}
              <div className="relative mx-auto max-w-2xl">
                <Search
                  className="size-4.5 text-[var(--accent)] absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.85}
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={inlineQuery}
                  onChange={(e) => setInlineQuery(e.target.value)}
                  placeholder="جست‌وجو: رجیستری، دینار، بطاقة السكن، فحص، مولده، کد زین، PDF..."
                  aria-label="جست‌وجوی مستقیم در ابزارها و راهنماها"
                  className="jk-field w-full h-14 !rounded-full pr-12 pl-12 text-[14.5px] shadow-[var(--sh)] placeholder:text-[var(--ink-3)]"
                />
                {inlineQuery && (
                  <button
                    type="button"
                    onClick={() => setInlineQuery('')}
                    aria-label="پاک‌کردن جست‌وجو"
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 flex size-9 items-center justify-center rounded-full text-[var(--ink-3)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    <X className="size-4" strokeWidth={1.75} />
                  </button>
                )}
              </div>

              {/* Centered Capsule Suggestions */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                {INTENT_EXAMPLES.map((ex) => (
                  <button
                    key={ex.label}
                    type="button"
                    onClick={() => setInlineQuery(ex.query)}
                    className="rounded-full border border-[var(--edge)] bg-[var(--paper-2)]/80 px-3.5 py-1.5 text-[11.5px] font-semibold text-[var(--ink-2)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                  >
                    {ex.label}
                  </button>
                ))}
              </div>

              {/* Centered Tactile Pill CTAs */}
              <div className="pt-1 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate('#/newcomer')}
                  className="jk-btn jk-btn-primary h-11 text-[13.5px]"
                >
                  <Compass className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>تازه وارد عراق شده‌ام</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('#/tool/1')}
                  className="jk-btn h-11 text-[13px]"
                >
                  <Coins className="size-4 text-[var(--accent)] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>مبدل چهارارزی</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('#/tool/62')}
                  className="jk-btn h-11 text-[13px]"
                >
                  <Plane className="size-4 text-[var(--accent-secondary)] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>پروازهای نجف</span>
                </button>
                <button
                  type="button"
                  onClick={() => openRecommendModal('general')}
                  className="jk-btn h-11 text-[13px] !border-[var(--accent)]/40 !bg-[var(--accent-soft)]/70 !text-[var(--accent)] hover:!bg-[var(--accent)] hover:!text-[var(--accent-fg)]"
                >
                  <Share2 className="size-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                  <span>ما را به دوستانتان معرفی کنید</span>
                </button>
              </div>
            </div>
          </div>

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

      {activeCategory === 'all' && !isMesopotamia && (
        <section
          aria-label="عراقیار — همه چیز برای زندگی در عراق"
          className={`grid grid-cols-1 items-stretch ${
            isFintech
              ? 'gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]'
              : 'gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-8'
          }`}
        >
          {/* Start Column: Headline + Search + One Primary CTA */}
          <div
            className={`anim-rise flex flex-col justify-between gap-4 ${
              isFintech ? 'jk-card p-5' : 'py-1'
            }`}
          >
            <div>
              {!isFintech && (
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] font-medium text-[var(--ink-3)] tabular-nums">
                  <span>{formatFaNumber(ACTIVE_ITEMS.length)} ابزار و راهنمای فعال</span>
                  <span aria-hidden="true">·</span>
                  <span>شهر فعال: {city}</span>
                  <span aria-hidden="true">·</span>
                  <span>پردازش محلی در مرورگر</span>
                </div>
              )}

              <h1
                className={`font-extrabold tracking-tight text-[var(--ink)] text-balance ${
                  isFintech
                    ? 'text-[24px] sm:text-[30px] leading-[1.2]'
                    : 'mt-3 text-[28px] leading-[1.2] sm:text-[38px] lg:text-[42px]'
                }`}
              >
                چه کاری در عراق دارید؟
                <span className="block mt-1.5 text-[0.58em] font-semibold text-[var(--ink-2)] leading-[1.5]">
                  از{' '}
                  <span className="jk-mark jk-hero-accent">ارز و رجیستری</span>{' '}
                  تا اقامت، حوزه نجف و سفرهای ایران و عراق.
                </span>
              </h1>

              {/* Primary Intent Search Field */}
              <div className={`relative ${isFintech ? 'mt-4' : 'mt-5 max-w-xl'}`}>
                <Search
                  className="size-4 text-[var(--ink-3)] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={inlineQuery}
                  onChange={(e) => setInlineQuery(e.target.value)}
                  placeholder="جست‌وجو: رجیستری، دینار، بطاقة السكن، فحص، مولده، کد زین، PDF..."
                  aria-label="جست‌وجوی مستقیم در ابزارها و راهنماها"
                  className={`jk-field w-full pr-10 pl-10 text-[13.5px] font-normal placeholder:text-[var(--ink-3)] ${
                    isFintech ? 'h-10.5' : 'h-12 text-[14px]'
                  }`}
                />
                {inlineQuery && (
                  <button
                    type="button"
                    onClick={() => setInlineQuery('')}
                    aria-label="پاک‌کردن جست‌وجو"
                    className="absolute left-1.5 top-1/2 -translate-y-1/2 flex size-8 items-center justify-center rounded-[var(--r-sm)] text-[var(--ink-3)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    <X className="size-4" strokeWidth={1.75} />
                  </button>
                )}
              </div>

              {/* Quiet Intent Suggestions */}
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <span className="text-[11.5px] font-medium text-[var(--ink-3)]">پیشنهادها:</span>
                {INTENT_EXAMPLES.map((ex) => (
                  <button
                    key={ex.label}
                    type="button"
                    onClick={() => setInlineQuery(ex.query)}
                    className="rounded-[var(--r-sm)] border border-[var(--edge)] bg-[var(--surface)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--ink-2)] hover:border-[var(--edge-strong)] hover:text-[var(--ink)] transition-colors cursor-pointer"
                  >
                    {ex.label}
                  </button>
                ))}
              </div>

              {/* One Clear Primary CTA + Two Calm Secondary Actions */}
              <div className={`${isFintech ? 'mt-4' : 'mt-5'} grid grid-cols-2 sm:flex sm:flex-wrap gap-2`}>
                <button
                  type="button"
                  onClick={() => onNavigate('#/newcomer')}
                  className={`jk-btn jk-btn-primary col-span-2 sm:col-span-1 ${
                    isFintech ? 'h-9.5 px-3.5 text-[12.5px]' : 'h-11 px-4 text-[13.5px]'
                  }`}
                >
                  <Compass className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>تازه وارد عراق شده‌ام</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('#/tool/1')}
                  className={`jk-btn ${
                    isFintech ? 'h-9.5 px-3 text-[12.5px]' : 'h-11 px-3 sm:px-4 text-[12.5px] sm:text-[13.5px]'
                  }`}
                >
                  <Coins className="size-4 text-[var(--accent)] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="truncate">مبدل چهارارزی</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('#/tool/49')}
                  className={`jk-btn ${
                    isFintech ? 'h-9.5 px-3 text-[12.5px]' : 'h-11 px-3 sm:px-4 text-[12.5px] sm:text-[13.5px]'
                  }`}
                >
                  <MessageSquare className="size-4 text-[var(--ink-2)] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="truncate">کدهای سیم‌کارت</span>
                </button>
                <button
                  type="button"
                  onClick={() => openRecommendModal('general')}
                  className={`jk-btn col-span-2 sm:col-span-1 !border-[var(--accent)]/40 !bg-[var(--accent-soft)]/70 !text-[var(--accent)] hover:!bg-[var(--accent)] hover:!text-[var(--accent-fg)] ${
                    isFintech ? 'h-9.5 px-3 text-[12.5px]' : 'h-11 px-3.5 sm:px-4 text-[12.5px] sm:text-[13.5px]'
                  }`}
                >
                  <Share2 className="size-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                  <span>ما را به دوستانتان معرفی کنید</span>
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
          <div className="flex items-center gap-4">
            <h2 className="text-[19px] sm:text-[21px] leading-none font-bold tracking-tight text-[var(--ink)] tabular-nums">
              نتایج جست‌وجو ({formatFaNumber(searchResults.length)})
            </h2>
            <span className="h-px flex-1 bg-[var(--edge)]" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setInlineQuery('')}
              className="jk-chip !min-h-[34px] !text-xs"
            >
              پاک‌کردن فیلتر
            </button>
          </div>

          {searchResults.length === 0 ? (
            <div className="jk-card-flat p-8 text-center text-[14px] text-[var(--ink-2)]">
              موردی مطابق «{inlineQuery}» پیدا نشد. عبارت کوتاه‌تر یا اصطلاح عربی آن را امتحان کنید.
            </div>
          ) : (
            <div className="jk-card overflow-hidden divide-y divide-[var(--line-soft)]">
              {searchResults.map((item) => {
                const Icon = getItemIcon(item.id, item.categoryId);
                const isSaved = bookmarks.includes(String(item.id));
                const cat = CATEGORIES.find((c) => c.id === item.categoryId);
                return (
                  <div
                    key={item.id}
                    className="group flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-[var(--paper-2)] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onNavigate(item.route)}
                      className="flex items-start gap-3 text-right flex-1 min-w-0 cursor-pointer"
                    >
                      <span className="iy-icon-badge size-9 shrink-0 mt-0.5" aria-hidden="true">
                        <Icon className="size-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <h3 className="text-[14px] font-bold text-[var(--ink)]">
                            {item.outcomeTitle}
                          </h3>
                          <span className="text-[11px] font-medium text-[var(--ink-3)]">
                            {cat?.shortTitle}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[12.5px] text-[var(--ink-2)] line-clamp-1 leading-relaxed">
                          {item.summary}
                        </p>
                      </div>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleBookmark(String(item.id))}
                        aria-label={isSaved ? 'حذف از نشان‌شده‌ها' : 'افزودن به نشان‌شده‌ها'}
                        className={`flex size-8 items-center justify-center rounded-[var(--r-sm)] cursor-pointer ${
                          isSaved
                            ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'text-[var(--ink-3)] hover:bg-[var(--hover)] hover:text-[var(--ink)]'
                        }`}
                      >
                        <Bookmark className="size-4" strokeWidth={1.75} fill={isSaved ? 'currentColor' : 'none'} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate(item.route)}
                        aria-label={`باز کردن ${item.outcomeTitle}`}
                        className="flex size-8 items-center justify-center rounded-[var(--r-sm)] text-[var(--ink-3)] group-hover:text-[var(--accent)] cursor-pointer"
                      >
                        <ArrowLeft className="size-4" strokeWidth={1.75} />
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
          aria-labelledby={`sec-${selectedCategoryView.id}`}
          className="space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--edge)]">
            <div>
              <p className="jk-label">{selectedCategoryView.shortTitle}</p>
              <h2
                id={`sec-${selectedCategoryView.id}`}
                className="mt-1 text-[24px] leading-tight font-extrabold tracking-tight text-[var(--ink)] md:text-[30px]"
              >
                {selectedCategoryView.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className="jk-btn !min-h-[36px] !text-xs"
            >
              <LayoutGrid className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>بازگشت به صفحه اصلی</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {selectedCategoryView.items.map((item) => {
              const Icon = getItemIcon(item.id, selectedCategoryView.id);
              const isSaved = bookmarks.includes(String(item.id));
              return (
                <div
                  key={item.id}
                  className="jk-card jk-press group flex flex-col justify-between p-4 gap-3"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => onNavigate(item.route)}
                      className="flex items-start gap-3 text-right flex-1 min-w-0 cursor-pointer"
                    >
                      <span aria-hidden="true" className="iy-icon-badge size-9 shrink-0">
                        <Icon className="size-4" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-[14px] font-bold leading-snug text-[var(--ink)]">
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
                      className={`flex size-8 shrink-0 items-center justify-center rounded-[var(--r-sm)] cursor-pointer ${
                        isSaved
                          ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'text-[var(--ink-3)] hover:bg-[var(--hover)] hover:text-[var(--ink)]'
                      }`}
                    >
                      <Bookmark className="size-4" strokeWidth={1.75} fill={isSaved ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                  <div className="flex items-center justify-between border-t border-[var(--line-soft)] pt-2.5 text-[11.5px] text-[var(--ink-3)]">
                    <span className="truncate">{item.title}</span>
                    <button
                      type="button"
                      onClick={() => onNavigate(item.route)}
                      className="inline-flex items-center gap-1 font-semibold text-[var(--accent)] hover:underline shrink-0 cursor-pointer"
                    >
                      <span>باز کردن</span>
                      <ArrowLeft className="size-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* =====================================================================
          SECTION 1: Role-Adaptive Quick Access Rail + v7 Vault/Offline Strip
         ===================================================================== */}
      {!isSearching && activeCategory === 'all' && (
        <section aria-labelledby="quick-h" className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 id="quick-h" className="text-[15px] font-bold tracking-tight text-[var(--ink)]">
                دسترسی فوری
              </h2>
              <div
                className="inline-flex flex-wrap items-center gap-1 rounded-[var(--r-sm)] border border-[var(--edge)] bg-[var(--paper-2)] p-0.5"
                role="tablist"
                aria-label="شخصی‌سازی بر اساس نقش کاربر"
              >
                {PERSONA_DEFS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    role="tab"
                    aria-selected={persona === p.id}
                    onClick={() => onSelectPersona?.(p.id)}
                    className={`rounded px-2.5 py-1 text-[11.5px] font-bold transition-colors cursor-pointer ${
                      persona === p.id
                        ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                        : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('#/vault')}
                className="jk-btn !min-h-[32px] !px-2.5 !text-[11.5px]"
              >
                <Lock className="size-3.5 text-[var(--accent)]" aria-hidden="true" />
                <span>گاوصندوق مدارک</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('#/settings')}
                className="jk-btn !min-h-[32px] !px-2.5 !text-[11.5px]"
              >
                <WifiOff className="size-3.5 text-[var(--accent)]" aria-hidden="true" />
                <span>بسته آفلاین مرزی</span>
              </button>
            </div>
          </div>

          <ul className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 xl:grid-cols-6">
            {activePersonaDef.actions.map((qa) => {
              const Icon = qa.icon;
              const isCarpool = qa.id === '65' || qa.featured;
              return (
                <li key={`${persona}-${qa.id}`} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => onNavigate(qa.route)}
                    className={`jk-press group flex h-full min-h-[54px] w-[196px] md:w-full items-center gap-2.5 rounded-[var(--r)] border px-3 py-2 text-right cursor-pointer ${
                      isCarpool
                        ? 'border-[var(--accent)]/45 bg-[var(--accent-soft)]/45 hover:border-[var(--accent)]'
                        : 'border-[var(--edge)] bg-[var(--surface)]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`iy-icon-badge size-8 shrink-0 ${
                        isCarpool ? '!bg-[var(--accent)] !text-[var(--accent-fg)]' : ''
                      }`}
                    >
                      <Icon className="size-4" />
                    </span>
                    <span className="text-[12.5px] leading-snug font-semibold text-[var(--ink)]">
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
          FEATURED SPOTLIGHT: Free Carpool for Atabat & Iran-Iraq Borders
         ===================================================================== */}
      {!isSearching && activeCategory === 'all' && (
        <section aria-labelledby="carpool-spotlight-h">
          <div
            className={`relative overflow-hidden border border-[var(--accent)]/35 bg-gradient-to-l from-[var(--accent-soft)]/70 via-[var(--surface)] to-[var(--surface)] shadow-[var(--sh-sm)] ${
              isMesopotamia
                ? 'rounded-[24px] p-5 sm:p-6'
                : isFintech
                ? 'rounded-[var(--r)] p-4 sm:p-5'
                : 'rounded-[var(--r-lg)] p-5 sm:p-6'
            }`}
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-2 max-w-3xl">
                <div className="inline-flex flex-wrap items-center gap-2 text-[11.5px] font-bold text-[var(--accent)]">
                  <span className="inline-flex items-center gap-1.5">
                    <HeartHandshake className="size-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />
                    <span>سرویس ویژه و کاملاً رایگان همیاری</span>
                  </span>
                  <span aria-hidden="true" className="opacity-50">·</span>
                  <span className="text-[var(--ink-2)] font-semibold">بدون واسطه و بدون هزینه</span>
                </div>

                <h2
                  id="carpool-spotlight-h"
                  className="text-[18px] sm:text-[21px] leading-snug font-extrabold tracking-tight text-[var(--ink)]"
                >
                  هم‌سفری رایگان عتبات و مرزهای ایران و عراق
                </h2>

                <p className="text-[13px] sm:text-[13.5px] leading-relaxed text-[var(--ink-2)]">
                  صندلی خالی ماشین خود را با زائران و ایرانیان مقیم شریک شوید یا برای مسیر خود هم‌سفر مطمئن پیدا کنید — از شهرهای زیارتی تا مرزهای پرتردد.
                </p>

                <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11.5px] font-semibold text-[var(--ink-2)]">
                  {[
                    'نجف ↔ کربلا',
                    'کاظمین و سامرا',
                    'بغداد و بصره',
                    'مرز مهران',
                    'شلمچه و چذابه (اهواز)',
                    'مرز خسروی',
                  ].map((routeLabel) => (
                    <span
                      key={routeLabel}
                      className="rounded-[var(--r-sm)] border border-[var(--edge)] bg-[var(--surface)]/90 px-2.5 py-0.5 text-[var(--ink)]"
                    >
                      {routeLabel}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap sm:flex-nowrap lg:flex-col items-stretch gap-2 shrink-0 lg:min-w-[225px]">
                <button
                  type="button"
                  onClick={() => onNavigate('#/community/ziyarat')}
                  className="jk-btn jk-btn-primary h-11 px-4 text-[13px] flex-1 lg:flex-none justify-center"
                >
                  <Car className="size-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                  <span>ورود به تابلو هم‌سفری رایگان</span>
                  <ArrowLeft className="size-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => openRecommendModal('pilgrim')}
                  className="jk-btn h-10 px-3.5 text-[12px] justify-center"
                >
                  <Share2 className="size-3.5 text-[var(--accent)] shrink-0" strokeWidth={1.85} aria-hidden="true" />
                  <span>معرفی این سرویس به دوستان</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* =====================================================================
          SECTION 2: 8 Service Hubs — Structurally Distinct per Theme:
            - Najaf (`najaf`): Horizontal Editorial Tabs + 3-Col Hairline Directory
            - Fintech (`fintech`): Crisp Underline Bar + Dense 4-Column Tool Matrix
            - Mesopotamia (`mesopotamia`): Split Vertical Index Rail + Airy 2-Col Gallery Cards
         ===================================================================== */}
      {!isSearching && activeCategory === 'all' && (
        <section aria-labelledby="hubs-h" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-1 min-w-[200px]">
              <h2 id="hubs-h" className="text-[20px] sm:text-[24px] leading-tight font-extrabold tracking-tight text-[var(--ink)]">
                ۸ محور خدمات عراقیار
              </h2>
              <span className="h-px flex-1 bg-[var(--edge)]" aria-hidden="true" />
            </div>
            <button
              type="button"
              onClick={() => onNavigate('#/dossiers')}
              className="jk-btn !min-h-[34px] !px-3.5 !text-xs"
            >
              <BookOpen className="size-3.5 text-[var(--accent)]" strokeWidth={1.75} aria-hidden="true" />
              <span>کتابخانه راهنماها و پرونده‌ها</span>
            </button>
          </div>

          {isMesopotamia ? (
            /* Theme C (`mesopotamia`): 2-Column Split Vertical Hub Explorer */
            <div className="grid grid-cols-1 lg:grid-cols-[270px_minmax(0,1fr)] gap-5 items-start">
              <div
                role="tablist"
                aria-label="محورهای هشت‌گانه خدمات"
                aria-orientation="vertical"
                className="jk-card p-2 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible"
              >
                {hubsWithItems.map((hub) => {
                  const Icon = hub.icon;
                  const isSelected = hub.id === activeHub.id;
                  return (
                    <button
                      key={hub.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => setActiveHubId(hub.id)}
                      className={`shrink-0 flex items-center gap-2.5 rounded-full lg:rounded-[16px] px-3.5 py-2.5 text-right text-[13px] transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-bold shadow-[var(--sh-sm)]'
                          : 'text-[var(--ink-2)] font-semibold hover:bg-[var(--paper-2)] hover:text-[var(--ink)]'
                      }`}
                    >
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      <span className="truncate lg:flex-1">{hub.shortTitle}</span>
                      <span
                        className={`text-[11px] tabular-nums ${
                          isSelected ? 'opacity-85' : 'text-[var(--ink-3)]'
                        }`}
                      >
                        {formatFaNumber(hub.items.length)}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-4">
                <div className="jk-card px-5 py-4 flex flex-wrap items-center justify-between gap-2 bg-[var(--paper-2)]/60">
                  <div>
                    <h3 className="text-[18px] font-bold text-[var(--ink)] font-arabic-motto">
                      {activeHub.title}
                    </h3>
                    <p className="text-[12.5px] text-[var(--ink-2)] mt-0.5">{activeHub.subtitle}</p>
                  </div>
                  <span className="text-[12px] font-bold text-[var(--accent)] tabular-nums">
                    {formatFaNumber(activeHub.items.length)} خدمت فعال
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {activeHub.items.map((item) => {
                    const Icon = getItemIcon(item.id, item.categoryId);
                    const isSaved = bookmarks.includes(String(item.id));
                    return (
                      <div
                        key={item.id}
                        className="jk-card jk-press group p-5 flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => onNavigate(item.route)}
                            className="flex items-start gap-3.5 text-right flex-1 min-w-0 cursor-pointer"
                          >
                            <span aria-hidden="true" className="iy-icon-badge size-10 shrink-0">
                              <Icon className="size-4.5" />
                            </span>
                            <div className="min-w-0">
                              <h4 className="text-[14.5px] font-bold leading-snug text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors">
                                {item.outcomeTitle}
                              </h4>
                              <p className="mt-1.5 text-[12.5px] text-[var(--ink-2)] line-clamp-2 leading-relaxed">
                                {item.summary}
                              </p>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleBookmark(String(item.id))}
                            aria-label={isSaved ? 'حذف از نشان‌شده‌ها' : 'افزودن به نشان‌شده‌ها'}
                            className={`flex size-8 shrink-0 items-center justify-center rounded-full cursor-pointer ${
                              isSaved
                                ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                                : 'text-[var(--ink-3)] hover:bg-[var(--hover)] hover:text-[var(--ink)]'
                            }`}
                          >
                            <Bookmark className="size-3.5" strokeWidth={1.75} fill={isSaved ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            /* Theme A (`najaf`) Editorial 3-Col OR Theme B (`fintech`) Underline + Dense 4-Col Matrix */
            <>
              <div
                role="tablist"
                aria-label="محورهای هشت‌گانه خدمات"
                className={
                  isFintech
                    ? 'flex items-center gap-1 overflow-x-auto border-b border-[var(--edge)]'
                    : 'flex flex-wrap gap-1.5 border-b border-[var(--edge)] pb-3'
                }
              >
                {hubsWithItems.map((hub) => {
                  const Icon = hub.icon;
                  const isSelected = hub.id === activeHub.id;
                  return (
                    <button
                      key={hub.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => setActiveHubId(hub.id)}
                      className={
                        isFintech
                          ? `shrink-0 inline-flex items-center gap-1.5 px-3 py-2.5 text-[12.5px] border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                              isSelected
                                ? 'border-[var(--accent)] text-[var(--accent)] font-bold bg-[var(--accent-soft)]/50'
                                : 'border-transparent text-[var(--ink-2)] font-medium hover:text-[var(--ink)]'
                            }`
                          : `inline-flex items-center gap-2 rounded-[var(--r)] border px-3 py-2 text-[12.5px] transition-colors cursor-pointer ${
                              isSelected
                                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)] font-bold'
                                : 'border-[var(--edge)] bg-[var(--surface)] text-[var(--ink-2)] font-medium hover:border-[var(--edge-strong)] hover:text-[var(--ink)]'
                            }`
                      }
                    >
                      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                      <span>{hub.shortTitle}</span>
                      <span
                        className={`text-[11px] tabular-nums ${
                          isSelected && !isFintech ? 'opacity-85' : 'text-[var(--ink-3)]'
                        }`}
                      >
                        {formatFaNumber(hub.items.length)}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="jk-card overflow-hidden">
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 bg-[var(--paper-2)] border-b border-[var(--edge)] ${
                    isFintech ? 'px-4 py-2.5' : 'px-4 sm:px-5 py-3.5'
                  }`}
                >
                  <div>
                    <h3 className={`font-bold text-[var(--ink)] ${isFintech ? 'text-[14px]' : 'text-[15.5px]'}`}>
                      {activeHub.title}
                    </h3>
                    <p className="text-[12px] text-[var(--ink-2)] mt-0.5">{activeHub.subtitle}</p>
                  </div>
                  <span className="text-[12px] font-semibold text-[var(--ink-3)] tabular-nums">
                    {formatFaNumber(activeHub.items.length)} خدمت فعال
                  </span>
                </div>

                <div
                  className={`grid grid-cols-1 md:grid-cols-2 gap-px bg-[var(--edge)] ${
                    isFintech ? 'lg:grid-cols-3 xl:grid-cols-4' : 'xl:grid-cols-3'
                  }`}
                >
                  {activeHub.items.map((item) => {
                    const Icon = getItemIcon(item.id, item.categoryId);
                    const isSaved = bookmarks.includes(String(item.id));
                    return (
                      <div
                        key={item.id}
                        className={`group bg-[var(--surface)] hover:bg-[var(--paper-2)]/70 flex flex-col justify-between gap-2.5 transition-colors ${
                          isFintech ? 'p-3' : 'p-4'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onNavigate(item.route)}
                            className="flex items-start gap-2.5 text-right flex-1 min-w-0 cursor-pointer"
                          >
                            <span
                              aria-hidden="true"
                              className={`iy-icon-badge shrink-0 mt-0.5 ${isFintech ? 'size-7' : 'size-8'}`}
                            >
                              <Icon className={isFintech ? 'size-3.5' : 'size-4'} />
                            </span>
                            <div className="min-w-0">
                              <h4
                                className={`font-bold leading-snug text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors ${
                                  isFintech ? 'text-[13px]' : 'text-[13.5px]'
                                }`}
                              >
                                {item.outcomeTitle}
                              </h4>
                              <p
                                className={`mt-1 text-[var(--ink-2)] line-clamp-2 leading-relaxed ${
                                  isFintech ? 'text-[11.5px]' : 'text-[12px]'
                                }`}
                              >
                                {item.summary}
                              </p>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleBookmark(String(item.id))}
                            aria-label={isSaved ? 'حذف از نشان‌شده‌ها' : 'افزودن به نشان‌شده‌ها'}
                            className={`flex size-7 shrink-0 items-center justify-center rounded-[var(--r-sm)] cursor-pointer ${
                              isSaved
                                ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                                : 'text-[var(--ink-3)] hover:bg-[var(--hover)] hover:text-[var(--ink)]'
                            }`}
                          >
                            <Bookmark className="size-3.5" strokeWidth={1.75} fill={isSaved ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </section>
      )}

      {/* =====================================================================
          SECTION 3: 8 Strategic Scenario Workspaces
         ===================================================================== */}
      {!isSearching && activeCategory === 'all' && (
        <section aria-labelledby="scenarios-h" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-1 min-w-[200px]">
              <h2 id="scenarios-h" className="text-[19px] sm:text-[22px] leading-tight font-extrabold tracking-tight text-[var(--ink)]">
                ۸ سناریوی راهبردی
              </h2>
              <span className="h-px flex-1 bg-[var(--edge)]" aria-hidden="true" />
            </div>
            <button
              type="button"
              onClick={() => onNavigate('#/scenario/assistant')}
              className="jk-btn !min-h-[34px] !px-3 !text-xs"
            >
              <Sparkles className="size-3.5 text-[var(--accent)]" strokeWidth={1.75} aria-hidden="true" />
              <span>دستیار هوشمند مستند</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {STRATEGIC_SCENARIOS.map((sc) => {
              const Icon = sc.icon;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onNavigate(sc.route)}
                  className="jk-card jk-press group p-4 text-right flex items-start gap-3 cursor-pointer"
                >
                  <span aria-hidden="true" className="iy-icon-badge size-9 shrink-0">
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13.5px] font-bold text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors leading-snug">
                      {sc.title}
                    </div>
                    <p className="mt-1 text-[11.5px] text-[var(--ink-2)] leading-relaxed line-clamp-2">
                      {sc.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* =====================================================================
          SECTION 4: Direct Last-Minute Flight Deals Strip
         ===================================================================== */}
      {!isSearching && activeCategory === 'all' && (
        <FlightDealsStrip
          iqdToman={effectiveIqdToman}
          compact
          onNavigate={onNavigate}
        />
      )}

      {/* =====================================================================
          SECTION 5: 5 Community Platforms — Distinct Open Hairline Strip
         ===================================================================== */}
      {!isSearching && activeCategory === 'all' && (
        <section aria-labelledby="comm-h" className="space-y-4">
          <div className="flex items-center gap-3">
            <h2 id="comm-h" className="text-[19px] sm:text-[22px] leading-tight font-extrabold tracking-tight text-[var(--ink)]">
              تابلوهای تعاملی جامعه ایرانیان عراق
            </h2>
            <span className="h-px flex-1 bg-[var(--edge)]" aria-hidden="true" />
          </div>

          <div className="jk-card overflow-hidden grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-px bg-[var(--edge)]">
            {COMMUNITY_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => onNavigate(card.route)}
                  className="group bg-[var(--surface)] hover:bg-[var(--paper-2)] p-4 text-right flex flex-col justify-between gap-3 transition-colors cursor-pointer"
                >
                  <div className="space-y-2.5">
                    <span className="iy-icon-badge size-8" aria-hidden="true">
                      <Icon className="size-4" />
                    </span>
                    <div className="text-[13.5px] font-bold leading-snug text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors">
                      {card.title}
                    </div>
                  </div>
                  <p className="text-[11.5px] text-[var(--ink-2)] leading-relaxed">{card.desc}</p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* =====================================================================
          SECTION 6: Interactive Iraq Cities & Live Prayer Atlas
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
          SECTION 7: Personal Workspace (Recent + Bookmarks)
         ===================================================================== */}
      {!isSearching && activeCategory === 'all' && (
        <section aria-label="خدمات من" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <div className="mb-3 flex items-center gap-3">
              <h2 className="text-[16px] font-bold text-[var(--ink)]">آخرین ابزارهای بازشده</h2>
              <span className="h-px flex-1 bg-[var(--edge)]" aria-hidden="true" />
            </div>

            {recentItems.length === 0 ? (
              <div className="jk-card-flat flex min-h-[108px] flex-col items-start justify-center gap-1 border-dashed p-5">
                <div className="flex items-center gap-2 text-[13.5px] font-bold text-[var(--ink)]">
                  <Clock className="size-4 text-[var(--ink-3)]" strokeWidth={1.75} />
                  <span>هنوز ابزاری باز نکرده‌اید</span>
                </div>
                <p className="text-[12.5px] text-[var(--ink-3)] leading-relaxed">
                  هر ابزار یا راهنمایی که باز کنید روی همین دستگاه ذخیره می‌شود تا سریع‌تر به آن برگردید.
                </p>
              </div>
            ) : (
              <div className="jk-card divide-y divide-[var(--line-soft)] overflow-hidden">
                {recentItems.map((item) => {
                  const Icon = getItemIcon(item.id, item.categoryId);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onNavigate(item.route)}
                      className="group flex w-full items-center gap-3 px-3.5 py-2.5 text-right hover:bg-[var(--paper-2)] transition-colors cursor-pointer"
                    >
                      <span className="iy-icon-badge size-8 shrink-0" aria-hidden="true">
                        <Icon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-bold text-[var(--ink)]">
                          {item.outcomeTitle}
                        </span>
                        <span className="block truncate text-[11px] text-[var(--ink-3)]">
                          {item.title}
                        </span>
                      </span>
                      <ArrowLeft className="size-3.5 text-[var(--ink-3)] group-hover:text-[var(--accent)]" strokeWidth={1.75} />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <div className="mb-3 flex items-center gap-3">
              <h2 className="text-[16px] font-bold text-[var(--ink)]">نشان‌شده‌های شما</h2>
              <span className="h-px flex-1 bg-[var(--edge)]" aria-hidden="true" />
              {bookmarkedItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => onNavigate('#/bookmarks')}
                  className="text-[12px] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                >
                  مدیریت همه
                </button>
              )}
            </div>

            {bookmarkedItems.length === 0 ? (
              <div className="jk-card-flat flex min-h-[108px] flex-col items-start justify-center gap-1 p-5">
                <div className="flex items-center gap-2 text-[13.5px] font-bold text-[var(--ink)]">
                  <Bookmark className="size-4 text-[var(--ink-3)]" strokeWidth={1.75} />
                  <span>ابزارهای پرکاربردتان را نشان کنید</span>
                </div>
                <p className="text-[12.5px] text-[var(--ink-3)] leading-relaxed">
                  روی آیکون نشان کنار هر ابزار بزنید تا همیشه اینجا و در منوی کناری در دسترس باشد.
                </p>
              </div>
            ) : (
              <div className="jk-card divide-y divide-[var(--line-soft)] overflow-hidden">
                {bookmarkedItems.slice(0, 4).map((item) => {
                  const Icon = getItemIcon(item.id, item.categoryId);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onNavigate(item.route)}
                      className="group flex w-full items-center gap-3 px-3.5 py-2.5 text-right hover:bg-[var(--paper-2)] transition-colors cursor-pointer"
                    >
                      <span className="iy-icon-badge size-8 shrink-0" aria-hidden="true">
                        <Icon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-bold text-[var(--ink)]">
                          {item.outcomeTitle}
                        </span>
                        <span className="block truncate text-[11px] text-[var(--ink-3)]">
                          {item.title}
                        </span>
                      </span>
                      <ArrowLeft className="size-3.5 text-[var(--ink-3)] group-hover:text-[var(--accent)]" strokeWidth={1.75} />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* =====================================================================
          SECTION 8: Popular / Recommended Tools (Open Numbered Persian List)
         ===================================================================== */}
      {!isSearching && activeCategory === 'all' && (
        <section
          aria-labelledby="most-h"
          className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10"
        >
          <div>
            <p className="jk-label">
              {totalClicksRecorded > 0 ? 'بر اساس استفاده تجمیعی کاربران' : 'پیشنهادهای پرکاربرد'}
            </p>
            <h2
              id="most-h"
              className="mt-1.5 text-[24px] leading-tight font-extrabold tracking-tight text-[var(--ink)] md:text-[28px]"
            >
              {totalClicksRecorded > 0 ? 'بیشترین درخواست‌ها' : 'ابزارهای پرکاربرد'}
            </h2>
            <p className="mt-2.5 max-w-xs text-[13px] text-[var(--ink-2)] leading-relaxed">
              {totalClicksRecorded > 0
                ? 'رتبه‌بندی ابزارها بر اساس شمارش ناشناس و تجمیعی بازدید کاربران.'
                : 'مهم‌ترین ابزارهایی که مسافران، مقیمان و طلاب نجف بیش از همه به آن نیاز دارند.'}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('#/popular')}
              className="mt-4 jk-btn !min-h-[36px] !text-xs"
            >
              <BarChart3 className="size-3.5" strokeWidth={1.75} />
              <span>مشاهده جدول کامل</span>
            </button>
          </div>

          <ol className="grid grid-cols-1 gap-x-8 border-y border-[var(--edge)] sm:grid-cols-2">
            {mostUsedItems.map((item, index) => {
              const Icon = getItemIcon(item.id, item.categoryId);
              const cat = CATEGORIES.find((c) => c.id === item.categoryId);
              const clicks = clickStats[String(item.id)] ?? 0;
              return (
                <li
                  key={item.id}
                  className="border-b border-[var(--line-soft)] last:border-b-0 sm:nth-last-2:border-b-0"
                >
                  <button
                    type="button"
                    onClick={() => onNavigate(item.route)}
                    className="group flex w-full items-center gap-3 py-3 px-1.5 text-right hover:bg-[var(--hover)] transition-colors cursor-pointer"
                  >
                    <span className="w-6 shrink-0 text-[13px] font-bold text-[var(--ink-3)] tabular-nums group-hover:text-[var(--accent)]">
                      {formatFaNumber(index + 1)}
                    </span>
                    <Icon
                      className="size-4 shrink-0 text-[var(--ink-3)] group-hover:text-[var(--accent)]"
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-bold text-[var(--ink)]">
                        {item.outcomeTitle}
                      </span>
                      <span className="block truncate text-[11.5px] text-[var(--ink-3)]">
                        {cat?.shortTitle}
                      </span>
                    </span>
                    {clicks > 0 && (
                      <span className="text-[11px] font-semibold text-[var(--ink-3)] tabular-nums shrink-0">
                        {formatFaNumber(clicks)}
                      </span>
                    )}
                    <ArrowLeft
                      className="size-3.5 shrink-0 text-[var(--ink-3)] group-hover:text-[var(--accent)]"
                      strokeWidth={1.75}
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
          SECTION 9: Honest Privacy & Local-First Showcase (Theme-Harmonized)
         ===================================================================== */}
      {!isSearching && activeCategory === 'all' && (
        <section aria-labelledby="sec-privacy">
          <div className="jk-card-ink overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.8fr)]">
              <div className="p-6 md:p-8 lg:border-e border-[var(--showcase-border)]">
                <div className="text-[12px] font-semibold text-[var(--showcase-accent)]">
                  حریم خصوصی شفاف · پردازش محلی
                </div>

                <h2
                  id="sec-privacy"
                  className="mt-2 text-[24px] leading-tight font-extrabold tracking-tight text-[var(--showcase-ink)] md:text-[32px]"
                >
                  اسناد و محاسبات شخصی شما روی دستگاه خودتان می‌ماند.
                </h2>

                <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <li className="flex gap-3">
                    <ShieldCheck
                      className="size-5 shrink-0 text-[var(--showcase-accent)] mt-0.5"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <div>
                      <div className="text-[13.5px] font-bold text-[var(--showcase-ink)]">
                        بدون آپلود فایل و مدرک
                      </div>
                      <p className="mt-0.5 text-[12px] text-[var(--showcase-ink-muted)] leading-relaxed">
                        تبدیل PDF، واترمارک گذرنامه، بودجه و یادآورها کاملاً داخل مرورگر شما پردازش می‌شوند.
                      </p>
                    </div>
                  </li>
                  <li className="flex gap-3">
                    <Users
                      className="size-5 shrink-0 text-[var(--showcase-accent)] mt-0.5"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <div>
                      <div className="text-[13.5px] font-bold text-[var(--showcase-ink)]">
                        حساب کاربری فقط در بخش جامعه
                      </div>
                      <p className="mt-0.5 text-[12px] text-[var(--showcase-ink-muted)] leading-relaxed">
                        تنها در صورت ثبت آگهی یا اعلامیه در بخش جامعه، اطلاعات آگهی با ورود اختیاری ذخیره می‌شود.
                      </p>
                    </div>
                  </li>
                  <li className="flex gap-3">
                    <WifiOff
                      className="size-5 shrink-0 text-[var(--showcase-accent)] mt-0.5"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <div>
                      <div className="text-[13.5px] font-bold text-[var(--showcase-ink)]">
                        سبک و قابل نصب (PWA)
                      </div>
                      <p className="mt-0.5 text-[12px] text-[var(--showcase-ink-muted)] leading-relaxed">
                        مناسب اینترنت ضعیف و قابل افزودن به صفحه اصلی گوشی برای دسترسی سریع.
                      </p>
                    </div>
                  </li>
                  <li className="flex gap-3">
                    <Coins
                      className="size-5 shrink-0 text-[var(--showcase-accent)] mt-0.5"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <div>
                      <div className="text-[13.5px] font-bold text-[var(--showcase-ink)]">
                        نرخ روز + اختیار نرخ دستی
                      </div>
                      <p className="mt-0.5 text-[12px] text-[var(--showcase-ink-muted)] leading-relaxed">
                        نمایش نرخ روز بازار همراه با امکان وارد کردن نرخ صرافی محله در هر زمان.
                      </p>
                    </div>
                  </li>
                </ul>
              </div>

              <div className="p-6 md:p-8 flex flex-col justify-between gap-6 bg-[var(--showcase-surface)]">
                <div className="space-y-2.5">
                  <div className="text-[12px] font-semibold text-[var(--showcase-accent)]">
                    پشتیبان‌گیری یک‌کلیکی
                  </div>
                  <p className="text-[13.5px] leading-relaxed text-[var(--showcase-ink)]">
                    می‌توانید تمام چک‌لیست‌ها، بودجه‌های اسکان، یادآور مدارک و نشان‌شده‌های خود را در یک فایل پشتیبان ذخیره و روی گوشی جدید بازیابی کنید.
                  </p>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => onNavigate('#/settings')}
                    className="jk-btn jk-btn-gold h-10 px-4 text-[13px]"
                  >
                    <span>تنظیمات و پشتیبان‌گیری</span>
                    <ArrowLeft className="size-4" strokeWidth={1.75} />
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
          <div className="mb-4 flex items-center gap-3">
            <h2 id="faq-h" className="text-[19px] sm:text-[21px] leading-none font-extrabold tracking-tight text-[var(--ink)]">
              پرسش‌های پرتکرار
            </h2>
            <span className="h-px flex-1 bg-[var(--edge)]" aria-hidden="true" />
          </div>

          <dl className="flex flex-col divide-y divide-[var(--line-soft)] border-y border-[var(--edge)]">
            {FAQ_ITEMS.map((faq) => (
              <div key={faq.q} className="py-4">
                <dt className="text-[14.5px] font-bold text-[var(--ink)]">{faq.q}</dt>
                <dd className="mt-1.5 max-w-[75ch] text-[13.5px] leading-relaxed text-[var(--ink-2)]">
                  {faq.a}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <RecommendSiteModal
        open={recommendOpen}
        onClose={() => setRecommendOpen(false)}
        initialPreset={recommendPreset}
      />
    </div>
  );
};
