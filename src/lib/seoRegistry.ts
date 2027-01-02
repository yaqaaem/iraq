import { ACTIVE_ITEMS, CATEGORIES, type CatalogItem } from '../data/catalog';
import { getDossierCheckedDate, isValidDossierId } from '../data/validDossiers';

export const SITE_ORIGIN = 'https://emam.my';
export const SITE_NAME_FA = 'عراقیار';
export const SITE_NAME_EN = 'IraqYar';
export const SITE_TAGLINE_FA = 'همه چیز برای زندگی در عراق';
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/og-iraqyar.jpg`;
export const DEFAULT_OG_IMAGE_WIDTH = 1200;
export const DEFAULT_OG_IMAGE_HEIGHT = 630;

export type PageKind =
  | 'home'
  | 'hub'
  | 'category'
  | 'tool'
  | 'guide'
  | 'directory'
  | 'links'
  | 'community'
  | 'scenario'
  | 'dossier'
  | 'trust'
  | 'utility'
  | 'private';

export type SearchIntent = 'navigational' | 'transactional' | 'informational' | 'community' | 'private';

export type SchemaKind =
  | 'WebSite'
  | 'WebApplication'
  | 'SoftwareApplication'
  | 'Article'
  | 'CollectionPage'
  | 'AboutPage'
  | 'ContactPage'
  | 'WebPage';

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export interface SeoRouteEntry {
  stableId: string;
  catalogId?: number;
  categoryId?: string;
  kind: PageKind;
  cleanPath: string;
  legacyHash: string;
  legacyStaticPaths: string[];
  title: string;
  seoTitle: string;
  metaDescription: string;
  h1: string;
  indexable: boolean;
  robots: 'index, follow' | 'noindex, follow' | 'noindex, nofollow';
  noindexReason?: string;
  schemaType: SchemaKind;
  ogType: 'website' | 'article';
  primaryKeyword: string;
  secondaryKeywords: string[];
  intent: SearchIntent;
  dataSource: string;
  publicSourceLabel: string;
  contentLastMod: string;
  sitemapGroup: 'core' | 'tools' | 'services' | 'dossiers' | 'none';
  changefreq: 'daily' | 'weekly' | 'monthly';
  priority: string;
  breadcrumbs: BreadcrumbItem[];
  relatedPaths: string[];
}

export interface DossierSummaryInput {
  id: string;
  title: string;
  summary?: string;
  category?: string;
  checkedAt?: string;
  file?: string;
  routes?: string[];
}

/**
 * Permanent, stable, collision-free English slugs for all 12 categories.
 * Never auto-mutate slugs when Persian titles are edited.
 */
export const CATEGORY_SLUGS: Record<string, string> = {
  'cat-01': 'currency-finance',
  'cat-02': 'calendar-prayer',
  'cat-03': 'najaf-hawza',
  'cat-04': 'entry-housing',
  'cat-05': 'schools-missions',
  'cat-06': 'healthcare',
  'cat-07': 'banking-documents',
  'cat-08': 'travel-borders',
  'cat-09': 'community-links',
  'cat-10': 'daily-life-telecom',
  'cat-11': 'docs-pdf',
  'cat-12': 'sharia-tools',
};

/**
 * Permanent, stable, semantic English slugs keyed by stable catalog item ID.
 * Changing a Persian title in catalog.ts will NEVER break these URLs.
 */
export const CATALOG_ITEM_SLUGS: Record<number, { section: 'tools' | 'guides' | 'services' | 'community'; slug: string; keyword?: string }> = {
  // Category 01 — Economy & Currency
  1: { section: 'tools', slug: 'iraqi-dinar-exchange', keyword: 'نرخ دینار عراق و تبدیل به تومان' },
  2: { section: 'tools', slug: 'phone-registry-calculator', keyword: 'محاسبه هزینه رجیستری گوشی مسافری' },
  3: { section: 'tools', slug: 'iraq-iran-price-compare', keyword: 'مقایسه قیمت گوشی و کالا در عراق و ایران' },
  4: { section: 'tools', slug: 'money-transfer-compare', keyword: 'انتقال پول و حواله ایران و عراق' },
  5: { section: 'tools', slug: 'split-expenses-calculator', keyword: 'دنگ حساب سفر زیارتی و خانه مشترک' },
  6: { section: 'tools', slug: 'generator-ampere-bill', keyword: 'محاسبه قبض مولده و قیمت آمپر برق عراق' },
  7: { section: 'tools', slug: 'iraqi-dinar-banknote-counter', keyword: 'شمارنده اسکناس دینار عراق' },
  8: { section: 'tools', slug: 'gold-price-iraq-iran', keyword: 'مقایسه قیمت طلای ۲۱ عیار عراق با ۱۸ عیار تهران' },
  9: { section: 'tools', slug: 'unit-price-compare', keyword: 'مقایسه قیمت هر کیلو در بازار عراق و ایران' },
  83: { section: 'tools', slug: 'household-expense-ledger', keyword: 'دفتر هزینه خانوار و بودجه طلاب نجف' },
  84: { section: 'tools', slug: 'rate-price-alerts', keyword: 'هشدار شخصی نرخ دینار، طلا و پرواز نجف' },

  // Category 02 — Calendar & Prayer
  10: { section: 'tools', slug: 'iran-iraq-clock-calendar', keyword: 'ساعت زنده عراق و تاریخ قمری امروز' },
  11: { section: 'tools', slug: 'iran-iraq-holidays', keyword: 'تقویم تعطیلات رسمی ایران و عراق و نجف' },
  12: { section: 'tools', slug: 'date-converter', keyword: 'تبدیل تاریخ شمسی میلادی و قمری' },
  13: { section: 'tools', slug: 'events-countdown', keyword: 'شمارش معکوس اربعین رمضان و مناسبت‌ها' },
  14: { section: 'tools', slug: 'prayer-times-iraq', keyword: 'اوقات شرعی نجف کربلا و مقایسه افق' },
  15: { section: 'tools', slug: 'visa-deadline-calculator', keyword: 'محاسبه مهلت ویزا و اقامت عراق' },
  16: { section: 'tools', slug: 'cultural-events-ics', keyword: 'تقویم رویدادهای حوزوی و فرهنگی نجف' },

  // Category 03 — Najaf Hawza
  17: { section: 'tools', slug: 'najaf-hawza-status', keyword: 'وضعیت دروس و تعطیلات حوزه علمیه نجف' },
  18: { section: 'tools', slug: 'shahriye-board', keyword: 'تابلوی پرداخت شهریه دفاتر مراجع نجف' },
  19: { section: 'tools', slug: 'talabeh-news-feed', keyword: 'اطلاعیه‌های طلاب ایرانی نجف' },
  20: { section: 'tools', slug: 'hawza-lessons-schedule', keyword: 'جستجوی دروس و تقویم آموزشی حوزه نجف' },
  21: { section: 'tools', slug: 'najaf-libraries-research', keyword: 'کتابخانه‌های تخصصی حوزه نجف اشرف' },
  22: { section: 'tools', slug: 'mobahesa-planner', keyword: 'برنامه‌ریز مباحثه و پاورقی‌ساز حوزوی' },
  69: { section: 'community', slug: 'talabeh-notices', keyword: 'تابلوی اعلامیه‌های طلاب نجف' },
  91: { section: 'tools', slug: 'hawza-legal-glossary', keyword: 'واژه‌نامه تخصصی حوزوی و اداری عراق' },

  // Category 04 — Entry & Housing
  23: { section: 'guides', slug: 'iraq-entry-documents', keyword: 'مدارک لازم برای ورود به عراق' },
  24: { section: 'guides', slug: 'hawza-residency-renewal', keyword: 'راهنمای اقامت حوزوی و تمدید اقامت عراق' },
  25: { section: 'tools', slug: 'living-budget-iraq', keyword: 'هزینه زندگی و بودجه ماهانه در نجف و عراق' },
  26: { section: 'tools', slug: 'rental-handover-checklist', keyword: 'راهنمای اجاره خانه و تحویل منزل در عراق' },
  27: { section: 'tools', slug: 'new-home-checklist', keyword: 'چک‌لیست تشکیل خانه جدید در عراق' },
  28: { section: 'guides', slug: 'wafideen-health-check', keyword: 'آزمایش فحص الوافدین اقامت عراق' },
  81: { section: 'tools', slug: 'bilingual-rental-contract', keyword: 'قرارداد اجاره دوزبانه فارسی عربی عراق' },
  82: { section: 'tools', slug: 'neighborhood-rent-compare', keyword: 'مقایسه محله‌های سکونت و اجاره‌بها در نجف و کربلا' },
  89: { section: 'tools', slug: 'family-services-roadmap', keyword: 'راهنمای خدمات خانواده ایرانی مقیم عراق' },

  // Category 05 — Schools & Missions
  29: { section: 'services', slug: 'schools-in-iraq', keyword: 'مدارس ایرانی و عراقی در نجف، کربلا و بغداد' },
  30: { section: 'services', slug: 'iranian-seminaries-iraq', keyword: 'حوزه‌ها و مدارس علمی ایرانی در عراق' },
  31: { section: 'services', slug: 'iranian-missions-iraq', keyword: 'سفارت و کنسولگری‌های ایران در عراق' },
  90: { section: 'tools', slug: 'schools-compare-iraq', keyword: 'مقایسه مدارس ایرانی، دولتی و غیرانتفاعی عراق' },

  // Category 06 — Healthcare
  32: { section: 'services', slug: 'iranian-clinics-iraq', keyword: 'مراکز درمانی و درمانگاه‌های ایرانی در عراق' },
  33: { section: 'services', slug: 'iraqi-hospitals', keyword: 'بیمارستان‌ها و مراکز درمانی عراق' },
  34: { section: 'services', slug: 'talabeh-healthcare', keyword: 'تسهیلات درمانی طلاب و عتبات در عراق' },
  35: { section: 'services', slug: 'persian-doctors-iraq', keyword: 'پزشکان فارسی‌زبان در نجف و کربلا' },
  87: { section: 'tools', slug: 'hospital-emergency-phrases', keyword: 'مکالمه بیمارستان و کارت اضطراری دوزبانه عراقی' },
  88: { section: 'tools', slug: 'night-pharmacies-clinics', keyword: 'داروخانه‌های شبانه‌روزی و مراکز درمانی عراق' },

  // Category 07 — Banking & Documents
  36: { section: 'guides', slug: 'iraq-driving-license', keyword: 'گواهینامه رانندگی عراقی و بین‌المللی در عراق' },
  37: { section: 'guides', slug: 'iraq-bank-account', keyword: 'افتتاح حساب بانکی و کارت بین‌المللی در عراق' },
  38: { section: 'guides', slug: 'sakan-card', keyword: 'دریافت بطاقة السكن (کارت سکن) در عراق' },
  64: { section: 'tools', slug: 'iran-ip-banking-guide', keyword: 'دسترسی امن به بانک‌های ایران از عراق' },
  92: { section: 'tools', slug: 'regulations-tracker', keyword: 'تغییرات مقررات اداری و اقامت عراق' },

  // Category 08 — Travel & Borders
  39: { section: 'tools', slug: 'passport-residency-reminder', keyword: 'یادآور انقضای گذرنامه و اقامت عراق' },
  40: { section: 'tools', slug: 'iran-iraq-borders-guide', keyword: 'راهنمای مرزهای مهران، شلمچه، چذابه و خسروی' },
  41: { section: 'tools', slug: 'travel-cost-compare', keyword: 'مقایسه هزینه سفر زمینی و هوایی ایران و عراق' },
  42: { section: 'tools', slug: 'travel-consular-checklist', keyword: 'چک‌لیست سفر به عراق و امور کنسولی' },
  43: { section: 'tools', slug: 'iraq-office-hours', keyword: 'ساعات کاری ادارات و بانک‌های عراق' },
  62: { section: 'tools', slug: 'najaf-flights', keyword: 'پایش بلیط ارزان و لحظه‌آخری پرواز نجف' },
  63: { section: 'tools', slug: 'car-cabotage', keyword: 'کاپوتاژ خودرو به عراق و گذر موقت خودرو' },
  85: { section: 'tools', slug: 'book-cargo-planner', keyword: 'حمل کتاب، بسته و لوازم منزل ایران و عراق' },

  // Category 09 — Community & Links
  44: { section: 'services', slug: 'iranian-community-channels', keyword: 'گروه‌ها و کانال‌های تلگرامی ایرانیان عراق' },
  45: { section: 'services', slug: 'najaf-talabeh-links', keyword: 'کانال‌ها و پیوندهای تخصصی طلاب نجف' },
  46: { section: 'services', slug: 'official-links-portal', keyword: 'پیوندهای رسمی و ضدفیشینگ ایران و عراق' },
  47: { section: 'tools', slug: 'persian-home-services-iraq', keyword: 'خدمات فارسی‌زبان و تعمیرات منزل در عراق' },
  48: { section: 'tools', slug: 'book-exchange-teaching', keyword: 'امانت کتاب، کتاب‌یار و همکاری علمی نجف' },
  65: { section: 'community', slug: 'free-carpool', keyword: 'همسفری رایگان عتبات نجف کربلا و مرزهای عراق' },
  66: { section: 'community', slug: 'translators', keyword: 'درخواست و معرفی مترجم فارسی عربی در عراق' },
  67: { section: 'community', slug: 'classifieds', keyword: 'نیازمندی‌ها، مسکن و آگهی ایرانیان عراق' },
  68: { section: 'community', slug: 'kindness-wall', keyword: 'دیوار مهربانی ایرانیان مقیم عراق' },

  // Category 10 — Daily Life & Telecom
  49: { section: 'tools', slug: 'iraq-sim-ussd', keyword: 'کدهای سیم‌کارت زین، آسیاسل و کورک عراق' },
  50: { section: 'tools', slug: 'iraq-internet-packages', keyword: 'مقایسه بسته‌های اینترنت و رومینگ در عراق' },
  51: { section: 'tools', slug: 'iraq-weather-aqi', keyword: 'آب‌وهوا، گرما و شاخص گردوغبار نجف و کربلا' },
  52: { section: 'tools', slug: 'iraqi-dialect-taxi-card', keyword: 'جملات کاربردی لهجه عراقی و کارت آدرس تاکسی' },
  53: { section: 'tools', slug: 'home-ampere-bills', keyword: 'برآورد آمپر وسایل خانه و نرخ مولده عراق' },
  78: { section: 'tools', slug: 'voice-iraqi-phrases', keyword: 'آموزش و جستجوی صوتی لهجه عراقی' },
  86: { section: 'tools', slug: 'online-shopping-iraq', keyword: 'راهنمای خرید آنلاین معتبر در عراق' },

  // Category 11 — Docs & PDF
  54: { section: 'tools', slug: 'pdf-image-converter', keyword: 'تبدیل آفلاین PDF به تصویر و عکس به PDF' },
  55: { section: 'tools', slug: 'document-watermark', keyword: 'واترمارک امن گذرنامه و مدارک ثبت‌نام' },
  56: { section: 'tools', slug: 'arabic-letter-templates', keyword: 'الگوهای آماده نامه و عریضه عربی اداری عراق' },
  57: { section: 'tools', slug: 'bilingual-address-qr-card', keyword: 'ساخت کارت نشانی دوزبانه با کد QR نقشه' },
  79: { section: 'tools', slug: 'receipt-redaction-tool', keyword: 'پوشش اطلاعات حساس روی رسید و مدارک' },
  80: { section: 'tools', slug: 'arabic-notice-explainer', keyword: 'تحلیل و ترجمه اطلاعیه‌های اداری و حوزوی عربی' },
  93: { section: 'tools', slug: 'bilingual-notice-designer', keyword: 'طراح دعوت‌نامه و آگهی دوزبانه فارسی عربی' },
  94: { section: 'tools', slug: 'admin-dossier-cover', keyword: 'سازنده جلد و پرونده اداری دوزبانه' },

  // Category 12 — Sharia Tools
  58: { section: 'tools', slug: 'fiqh-weights-distance', keyword: 'مبدل اوزان فقهی مثقال شرعی و مسافت شرعی عراق' },
  59: { section: 'tools', slug: 'khums-fitriyah-calculator', keyword: 'محاسبه فطریه، کفاره و سال خمسی چندارزی' },

  // Strategic Scenarios (70-77)
  70: { section: 'services', slug: 'my-iraqyar', keyword: 'میز کار شخصی عراقیار برای مقیم و طلبه' },
  71: { section: 'services', slug: 'economy-hub', keyword: 'رصدخانه اقتصادی و نرخ ارز و طلای عراق' },
  72: { section: 'services', slug: 'documented-assistant', keyword: 'پرسش‌های پرتکرار و راهنمای مستند زندگی در عراق' },
  73: { section: 'services', slug: 'iraq-cities-atlas', keyword: 'اطلس شهرهای نجف، کربلا، بغداد، کاظمین و سامرا' },
  74: { section: 'services', slug: 'community-hub', keyword: 'شبکه همیاری و خدمات اجتماعی ایرانیان عراق' },
  75: { section: 'services', slug: 'hawza-hub', keyword: 'حوزه‌یار نجف و ابزارهای جامع طلاب' },
  76: { section: 'services', slug: 'admin-desk', keyword: 'میز خدمات اداری اقامت، فحص و کارت سکن عراق' },
  77: { section: 'services', slug: 'travel-hub', keyword: 'راهنمای جامع سفر زمینی، هوایی و کاپوتاژ عراق' },
};

function trimToMax(input: string, maxLen: number): string {
  const clean = input.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > maxLen * 0.65 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

function buildSeoTitle(base: string): string {
  const suffix = ` | ${SITE_NAME_FA}`;
  const clean = base.replace(/\s+/g, ' ').trim();
  if (clean.includes(SITE_NAME_FA)) {
    return trimToMax(clean, 66);
  }
  const maxBase = 66 - suffix.length;
  return `${trimToMax(clean, maxBase)}${suffix}`;
}

function buildMetaDescription(summary: string, fallbackContext: string): string {
  const clean = summary.replace(/\s+/g, ' ').trim();
  if (clean.length >= 110 && clean.length <= 165) return clean;
  if (clean.length > 165) return trimToMax(clean, 162);
  const combined = `${clean} ${fallbackContext}`.replace(/\s+/g, ' ').trim();
  return trimToMax(combined, 162);
}

function getItemSourceMeta(item: CatalogItem): {
  dataSource: string;
  publicSourceLabel: string;
  contentLastMod: string;
} {
  const route = item.route;
  if (route === '#/tool/1' || route === '#/tool/3' || route === '#/tool/4' || route === '#/tool/8' || route === '#/tool/84') {
    return {
      dataSource: 'rates.json',
      publicSourceLabel: 'نرخ مرجع بازار ارز و طلای تهران، نرخ رسمی بانک مرکزی عراق و پایش بازار بغداد و نجف',
      contentLastMod: '2027-01-02',
    };
  }
  if (route === '#/tool/2') {
    return {
      dataSource: 'registry-rules.json',
      publicSourceLabel: 'بخشنامه‌های گمرک جمهوری اسلامی ایران، مقررات سامانه همتا و تعرفه‌های مصوب مسافری',
      contentLastMod: '2026-12-31',
    };
  }
  if (route === '#/tool/11' || route === '#/tool/13') {
    return {
      dataSource: 'holidays.json + countdowns.json',
      publicSourceLabel: 'تقویم رسمی تعطیلات ایران و عراق و مناسبت‌های نجف اشرف',
      contentLastMod: '2026-12-31',
    };
  }
  if (route === '#/tool/10' || route === '#/tool/12') {
    return {
      dataSource: 'lunar-overrides.json',
      publicSourceLabel: 'تقویم رسمی شمسی و میلادی و اعلام‌های استهلال دفاتر مراجع تقلید',
      contentLastMod: '2026-12-25',
    };
  }
  if (route === '#/tool/14') {
    return {
      dataSource: 'prayer-cities.json',
      publicSourceLabel: 'مختصات جغرافیایی شهرهای عراق و ضوابط محاسبه اوقات شرعی فقه امامیه',
      contentLastMod: '2026-12-25',
    };
  }
  if (route === '#/tool/17' || route === '#/tool/18' || route === '#/tool/19') {
    return {
      dataSource: 'notices.json',
      publicSourceLabel: 'اطلاعیه‌های رسمی مدارس علمیه نجف اشرف و کانال‌های معتبر طلاب ایرانی',
      contentLastMod: '2027-01-01',
    };
  }
  if (route === '#/tool/20' || route === '#/tool/21') {
    return {
      dataSource: 'seminaries-and-libraries.json',
      publicSourceLabel: 'فهرست مدارس علمیه، دروس و کتابخانه‌های تخصصی حوزه علمیه نجف اشرف',
      contentLastMod: '2026-12-25',
    };
  }
  if (route === '#/tool/40' || route === '#/tool/41' || route === '#/tool/63') {
    return {
      dataSource: 'borders-routes.json',
      publicSourceLabel: 'اطلاعیه‌های پایانه‌های مرزی ایران و عراق، راهنمای کاپوتاژ و داده‌های مسافت جاده‌ای',
      contentLastMod: '2026-12-31',
    };
  }
  if (route === '#/tool/49' || route === '#/tool/50') {
    return {
      dataSource: 'telecom-ussd.json',
      publicSourceLabel: 'راهنمای رسمی اپراتورهای زین عراق، آسیاسل و کورک و شماره‌های اضطراری عراق',
      contentLastMod: '2026-12-31',
    };
  }
  if (route === '#/tool/51') {
    return {
      dataSource: 'weather-aqi',
      publicSourceLabel: 'داده‌های باز هواشناسی و شاخص کیفیت هوا و گردوغبار شهرهای عراق',
      contentLastMod: '2027-01-02',
    };
  }
  if (route === '#/tool/52' || route === '#/tool/78' || route === '#/tool/87' || route === '#/tool/91') {
    return {
      dataSource: 'glossary-phrases.json',
      publicSourceLabel: 'واژه‌نامه‌های معتبر لهجه عراقی، اصطلاحات اداری، درمانی و حوزوی نجف',
      contentLastMod: '2026-12-31',
    };
  }
  if (route === '#/tool/56' || route === '#/tool/93' || route === '#/tool/94') {
    return {
      dataSource: 'templates.json',
      publicSourceLabel: 'الگوهای استاندارد مکاتبات و عریضه‌های اداری و حوزوی دوزبانه عربی–فارسی',
      contentLastMod: '2026-12-31',
    };
  }
  if (route === '#/tool/58' || route === '#/tool/59') {
    return {
      dataSource: 'fiqh-units.json',
      publicSourceLabel: 'رساله عملیه مراجع عظام تقلید و مقادیر مشهور اوزان و مسافت شرعی',
      contentLastMod: '2026-12-31',
    };
  }
  if (route === '#/tool/62') {
    return {
      dataSource: 'flight-deals',
      publicSourceLabel: 'پایش دوره‌ای سامانه‌های معتبر فروش بلیط پروازهای ایران و نجف اشرف',
      contentLastMod: '2027-01-02',
    };
  }
  if (route.startsWith('#/guide/')) {
    return {
      dataSource: 'guides-admin.json',
      publicSourceLabel: 'مقررات رسمی ورود، اقامت و امور اداری عراق و مستندات بازبینی‌شده عراقیار',
      contentLastMod: '2026-12-31',
    };
  }
  if (route === '#/directory/29' || route === '#/tool/90') {
    return {
      dataSource: 'schools-iraq.json',
      publicSourceLabel: 'اطلاعات رسمی مدارس ایرانی و عراقی در نجف، کربلا و بغداد',
      contentLastMod: '2026-12-31',
    };
  }
  if (route === '#/directory/30') {
    return {
      dataSource: 'seminaries-and-libraries.json',
      publicSourceLabel: 'فهرست مدارس علمیه ایرانی و کتابخانه‌های تخصصی در عراق',
      contentLastMod: '2026-12-25',
    };
  }
  if (route === '#/directory/31') {
    return {
      dataSource: 'missions-iraq.json',
      publicSourceLabel: 'نشانی و اطلاعات رسمی سفارت و سرکنسولگری‌های جمهوری اسلامی ایران در عراق',
      contentLastMod: '2026-12-31',
    };
  }
  if (route.startsWith('#/directory/3') || route === '#/tool/88') {
    return {
      dataSource: 'healthcare.json',
      publicSourceLabel: 'فهرست مراکز درمانی ایرانی و عراقی، درمانگاه‌های عتبات و پزشکان فارسی‌زبان',
      contentLastMod: '2026-12-31',
    };
  }
  if (route.startsWith('#/links/')) {
    return {
      dataSource: 'official-links.json',
      publicSourceLabel: 'نشانی‌های رسمی تأییدشده نهادها، کنسولگری‌ها و کانال‌های معتبر جامعه ایرانیان عراق',
      contentLastMod: '2027-01-01',
    };
  }
  if (route.startsWith('#/community/')) {
    return {
      dataSource: 'community-boards',
      publicSourceLabel: 'تابلوی همیاری و آگهی‌های ثبت‌شده توسط کاربران عضو با ورود اختیاری',
      contentLastMod: '2027-01-02',
    };
  }
  return {
    dataSource: 'browser-calculator',
    publicSourceLabel: 'محاسبه و پردازش محلی درون مرورگر بر پایه استانداردها و داده‌های بازبینی‌شده عراقیار',
    contentLastMod: '2026-12-31',
  };
}

function resolveCatalogCleanPath(item: CatalogItem): string {
  const mapped = CATALOG_ITEM_SLUGS[item.id];
  if (mapped) {
    return `/${mapped.section}/${mapped.slug}/`;
  }
  return `/tools/service-${item.id}/`;
}

function resolveItemKind(item: CatalogItem): PageKind {
  if (item.route.startsWith('#/guide/')) return 'guide';
  if (item.route.startsWith('#/directory/')) return 'directory';
  if (item.route.startsWith('#/links/')) return 'links';
  if (item.route.startsWith('#/community/')) return 'community';
  if (item.route.startsWith('#/scenario/')) return 'scenario';
  return 'tool';
}

function resolveItemSchema(kind: PageKind): SchemaKind {
  if (kind === 'tool') return 'WebApplication';
  if (kind === 'guide') return 'Article';
  if (kind === 'directory' || kind === 'links' || kind === 'community') return 'CollectionPage';
  return 'WebPage';
}

export function buildStaticSeoRegistry(): SeoRouteEntry[] {
  const entries: SeoRouteEntry[] = [];

  // 1. Home page
  entries.push({
    stableId: 'home',
    kind: 'home',
    cleanPath: '/',
    legacyHash: '#/',
    legacyStaticPaths: [],
    title: 'عراقیار — همه چیز برای زندگی در عراق',
    seoTitle: 'عراقیار — راهنما و جعبه‌ابزار ایرانیان مقیم عراق و طلاب نجف',
    metaDescription:
      'عراقیار (emam.my)؛ مبدل چهارارزی دینار و تومان، رجیستری گوشی، طلای ۲۱ عیار، پروازهای نجف، هم‌سفری رایگان عتبات و مرزها، حوزه نجف و ۷۳ پرونده مستند.',
    h1: 'چه کاری در عراق دارید؟ از ارز و رجیستری تا اقامت، حوزه نجف و سفرهای ایران و عراق.',
    indexable: true,
    robots: 'index, follow',
    schemaType: 'WebSite',
    ogType: 'website',
    primaryKeyword: 'عراقیار راهنمای ایرانیان مقیم عراق',
    secondaryKeywords: ['عراق‌یار', 'عراقيار', 'IraqYar', 'ابزار ایرانیان عراق', 'طلاب نجف'],
    intent: 'navigational',
    dataSource: 'catalog + datasets',
    publicSourceLabel: 'مجموعه خدمات، نرخ‌های مرجع و ۷۳ پرونده مستند تحریریه عراقیار',
    contentLastMod: '2027-01-02',
    sitemapGroup: 'core',
    changefreq: 'daily',
    priority: '1.0',
    breadcrumbs: [{ name: 'عراقیار', path: '/' }],
    relatedPaths: [
      '/community/free-carpool/',
      '/tools/iraqi-dinar-exchange/',
      '/tools/phone-registry-calculator/',
      '/tools/najaf-flights/',
      '/dossiers/',
      '/guides/',
    ],
  });

  // 2. Core Public Hubs
  const coreHubs: Array<{
    stableId: string;
    cleanPath: string;
    legacyHash: string;
    legacyStaticPaths?: string[];
    title: string;
    h1: string;
    desc: string;
    keyword: string;
    secondary: string[];
    intent: SearchIntent;
    schemaType: SchemaKind;
    priority: string;
  }> = [
    {
      stableId: 'hub-tools',
      cleanPath: '/tools/',
      legacyHash: '#/tools',
      title: 'فهرست کامل ابزارها و محاسبه‌گرهای عراقیار',
      h1: 'فهرست ابزارها و محاسبه‌گرهای کاربردی ایرانیان در عراق',
      desc: 'دسترسی مستقیم به بیش از ۶۰ ابزار و محاسبه‌گر رایگان برای زندگی در عراق: تبدیل دینار و تومان، رجیستری گوشی، طلای ۲۱ عیار، قبض مولده، اوقات شرعی و تبدیل آفلاین PDF.',
      keyword: 'ابزارهای کاربردی ایرانیان در عراق',
      secondary: ['محاسبه‌گر دینار', 'ابزار طلاب نجف', 'ابزار آفلاین سفر عراق'],
      intent: 'navigational',
      schemaType: 'CollectionPage',
      priority: '0.9',
    },
    {
      stableId: 'hub-guides',
      cleanPath: '/guides/',
      legacyHash: '#/guides',
      title: 'راهنماهای جامع ورود، اقامت و زندگی در عراق',
      h1: 'راهنماهای مستند ورود، اقامت، اسکان و امور اداری در عراق',
      desc: 'مجموعه راهنماهای گام‌به‌گام برای ایرانیان مقیم عراق و طلاب نجف: مدارک ورود، تمدید اقامت حوزوی، آزمایش فحص الوافدین، گواهینامه، حساب بانکی و کارت سکن.',
      keyword: 'راهنمای زندگی و اقامت در عراق',
      secondary: ['اقامت حوزوی نجف', 'بطاقة السكن', 'فحص الوافدین'],
      intent: 'informational',
      schemaType: 'CollectionPage',
      priority: '0.9',
    },
    {
      stableId: 'hub-dossiers',
      cleanPath: '/dossiers/',
      legacyHash: '#/dossiers',
      legacyStaticPaths: ['/p/dossiers/'],
      title: 'آرشیو ۷۳ پرونده پژوهشی و مستند زندگی در عراق',
      h1: 'آرشیو پرونده‌های مستند و به‌روز قوانین و زندگی در عراق',
      desc: '۷۳ پرونده پژوهشی و راهنمای تخصصی با تاریخ بررسی و منبع معتبر درباره رجیستری گوشی، مرزهای ایران و عراق، حوزه علمیه نجف، درمان، مدارس و هزینه‌های زندگی.',
      keyword: 'پرونده‌های مستند قوانین و زندگی در عراق',
      secondary: ['مقالات زندگی در عراق', 'راهنمای مستند نجف', 'قوانین سفر عراق'],
      intent: 'informational',
      schemaType: 'CollectionPage',
      priority: '0.9',
    },
    {
      stableId: 'hub-community',
      cleanPath: '/community/',
      legacyHash: '#/community',
      title: 'شبکه جامعه و همیاری ایرانیان مقیم عراق',
      h1: 'شبکه جامعه، هم‌سفری رایگان و همیاری ایرانیان در عراق',
      desc: 'پنج تابلوی همیاری ایرانیان عراق و طلاب نجف: هم‌سفری رایگان عتبات و مرزها، درخواست مترجم، نیازمندی‌ها و مسکن، دیوار مهربانی و اعلامیه‌های طلاب.',
      keyword: 'جامعه ایرانیان مقیم عراق و همیاری',
      secondary: ['همسفری رایگان عتبات', 'نیازمندی ایرانیان نجف', 'مترجم عربی در عراق'],
      intent: 'community',
      schemaType: 'CollectionPage',
      priority: '0.9',
    },
    {
      stableId: 'hub-newcomer',
      cleanPath: '/newcomer/',
      legacyHash: '#/newcomer',
      title: 'مسیر گام‌به‌گام تازه‌وارد به عراق (چک‌لیست شروع)',
      h1: 'تازه وارد عراق شده‌ام — نقشه راه هفته اول تا استقرار کامل',
      desc: 'چک‌لیست هوشمند و شخصی‌سازی‌شده برای روزهای اول ورود به نجف، کربلا یا بغداد: سیم‌کارت، فحص الوافدین، اقامت، اجاره خانه، مولده، مدارس و مدارک ضروری.',
      keyword: 'راهنمای هفته اول ورود به عراق و نجف',
      secondary: ['تازه وارد نجف', 'شروع زندگی در عراق', 'چک‌لیست مهاجرت به نجف'],
      intent: 'informational',
      schemaType: 'WebPage',
      priority: '0.9',
    },
    {
      stableId: 'hub-popular',
      cleanPath: '/popular/',
      legacyHash: '#/popular',
      title: 'پراستفاده‌ترین ابزارها و خدمات عراقیار',
      h1: 'پراستفاده‌ترین ابزارها و درخواست‌های ایرانیان در عراق',
      desc: 'فهرست رتبه‌بندی‌شده محبوب‌ترین ابزارهای عراقیار بر اساس آمار تجمیعی ناشناس کاربران: هم‌سفری رایگان، تبدیل دینار، طلای ۲۱ عیار، رجیستری و پروازهای نجف.',
      keyword: 'پرکاربردترین ابزارهای سفر و زندگی در عراق',
      secondary: ['ابزار محبوب عراقیار', 'بیشترین درخواست ایرانیان عراق'],
      intent: 'navigational',
      schemaType: 'CollectionPage',
      priority: '0.7',
    },
  ];

  for (const hub of coreHubs) {
    entries.push({
      stableId: hub.stableId,
      kind: 'hub',
      cleanPath: hub.cleanPath,
      legacyHash: hub.legacyHash,
      legacyStaticPaths: hub.legacyStaticPaths ?? [],
      title: hub.title,
      seoTitle: buildSeoTitle(hub.title),
      metaDescription: buildMetaDescription(hub.desc, 'ارائه‌شده در وب‌اپلیکیشن رایگان عراقیار (emam.my).'),
      h1: hub.h1,
      indexable: true,
      robots: 'index, follow',
      schemaType: hub.schemaType,
      ogType: 'website',
      primaryKeyword: hub.keyword,
      secondaryKeywords: hub.secondary,
      intent: hub.intent,
      dataSource: 'catalog + datasets',
      publicSourceLabel: 'فهرست جامع خدمات و داده‌های بازبینی‌شده تحریریه عراقیار',
      contentLastMod: hub.stableId === 'hub-dossiers' ? '2026-12-31' : '2027-01-02',
      sitemapGroup: 'core',
      changefreq: 'weekly',
      priority: hub.priority,
      breadcrumbs: [
        { name: 'عراقیار', path: '/' },
        { name: hub.title, path: hub.cleanPath },
      ],
      relatedPaths: ['/', '/tools/', '/guides/', '/dossiers/', '/community/free-carpool/'],
    });
  }

  // 3. E-E-A-T Trust & Policy Pages
  const trustPages: Array<{
    stableId: string;
    cleanPath: string;
    legacyHash: string;
    title: string;
    h1: string;
    desc: string;
    keyword: string;
    schemaType: SchemaKind;
  }> = [
    {
      stableId: 'trust-about',
      cleanPath: '/about/',
      legacyHash: '#/about',
      title: 'درباره عراقیار و هویت پروژه',
      h1: 'درباره عراقیار — مرجع مستقل ابزارها و راهنمای زندگی در عراق',
      desc: 'آشنایی با هدف، مأموریت، مخاطبان، اصول بی‌طرفی و نحوه توسعه مستمر عراقیار (emam.my) برای ایرانیان مقیم عراق، طلاب حوزه علمیه نجف و زائران عتبات.',
      keyword: 'درباره عراقیار ام‌ام مای',
      schemaType: 'AboutPage',
    },
    {
      stableId: 'trust-contact',
      cleanPath: '/contact/',
      legacyHash: '#/contact',
      title: 'تماس با ما و گزارش اصلاح خطا',
      h1: 'تماس با تیم عراقیار، گزارش خطای محتوا و ثبت پیشنهاد تکمیلی',
      desc: 'راه‌های ارتباطی، گزارش تغییر نرخ یا مقررات اداری عراق، ارسال اصلاحیه پرونده‌ها و پیشنهاد ابزار یا بخش جدید در عراقیار.',
      keyword: 'تماس با عراقیار و گزارش اصلاح محتوا',
      schemaType: 'ContactPage',
    },
    {
      stableId: 'trust-privacy',
      cleanPath: '/privacy/',
      legacyHash: '#/privacy',
      title: 'سیاست حریم خصوصی و پردازش محلی داده‌ها',
      h1: 'سیاست حریم خصوصی عراقیار — پردازش محلی بدون آپلود مدارک',
      desc: 'توضیح شفاف درباره نحوه حفظ حریم خصوصی در عراقیار: پردازش آفلاین محاسبه‌گرها و PDF روی مرورگر کاربر، عدم جمع‌آوری اطلاعات مالی شخصی و سیاست ورود اختیاری جامعه.',
      keyword: 'حریم خصوصی عراقیار',
      schemaType: 'WebPage',
    },
    {
      stableId: 'trust-terms',
      cleanPath: '/terms/',
      legacyHash: '#/terms',
      title: 'شرایط استفاده و حدود مسئولیت اطلاعات',
      h1: 'شرایط استفاده، محدودیت ابزارها و راهنمای استعلام رسمی',
      desc: 'شرایط استفاده از ابزارهای محاسباتی، راهنماهای اداری/اقامتی، تابلوهای جامعه و یادآوری لزوم استعلام نهایی مقررات حقوقی، گمرکی، بانکی و شرعی از مراجع رسمی.',
      keyword: 'شرایط استفاده عراقیار',
      schemaType: 'WebPage',
    },
    {
      stableId: 'trust-editorial',
      cleanPath: '/editorial-policy/',
      legacyHash: '#/editorial-policy',
      title: 'سیاست ویراستاری، منابع و تازگی داده‌ها',
      h1: 'سیاست ویراستاری، اعتبارسنجی منابع و برچسب تازگی داده‌ها در عراقیار',
      desc: 'چگونگی جمع‌آوری و بازبینی ۷۳ پرونده مستند، تفکیک نرخ رسمی و بازار، برچسب‌های تأییدشده یا نیازمند بررسی میدانی، و زمان‌بندی به‌روزرسانی خودکار نرخ‌ها.',
      keyword: 'منابع و سیاست ویراستاری عراقیار',
      schemaType: 'WebPage',
    },
  ];

  for (const tp of trustPages) {
    entries.push({
      stableId: tp.stableId,
      kind: 'trust',
      cleanPath: tp.cleanPath,
      legacyHash: tp.legacyHash,
      legacyStaticPaths: [],
      title: tp.title,
      seoTitle: buildSeoTitle(tp.title),
      metaDescription: buildMetaDescription(tp.desc, 'شفافیت و اعتبار در عراقیار.'),
      h1: tp.h1,
      indexable: true,
      robots: 'index, follow',
      schemaType: tp.schemaType,
      ogType: 'website',
      primaryKeyword: tp.keyword,
      secondaryKeywords: ['عراقیار', 'emam.my', tp.title],
      intent: 'navigational',
      dataSource: 'trust-pages',
      publicSourceLabel: 'اسناد رسمی هویت، شفافیت، حریم خصوصی و سیاست ویراستاری عراقیار',
      contentLastMod: '2027-01-02',
      sitemapGroup: 'core',
      changefreq: 'monthly',
      priority: '0.6',
      breadcrumbs: [
        { name: 'عراقیار', path: '/' },
        { name: tp.title, path: tp.cleanPath },
      ],
      relatedPaths: ['/about/', '/editorial-policy/', '/privacy/', '/terms/', '/contact/'],
    });
  }

  // 4. 12 Thematic Category Hub Pages
  for (const cat of CATEGORIES) {
    const slug = CATEGORY_SLUGS[cat.id] ?? cat.id;
    const cleanPath = `/categories/${slug}/`;
    const catItems = ACTIVE_ITEMS.filter((i) => i.categoryId === cat.id);
    const sampleTitles = catItems
      .slice(0, 3)
      .map((i) => i.title)
      .join('، ');
    entries.push({
      stableId: `category-${cat.id}`,
      categoryId: cat.id,
      kind: 'category',
      cleanPath,
      legacyHash: `#/category/${cat.id}`,
      legacyStaticPaths: [],
      title: cat.title,
      seoTitle: buildSeoTitle(`${cat.title} در عراق`),
      metaDescription: buildMetaDescription(
        `مجموعه کامل ${catItems.length} ابزار و راهنمای «${cat.title}» برای ایرانیان مقیم عراق و طلاب نجف شامل ${sampleTitles}.`,
        'دسترسی رایگان و مستقیم در عراقیار.'
      ),
      h1: `${cat.title} — ابزارها و راهنماهای ایرانیان در عراق`,
      indexable: true,
      robots: 'index, follow',
      schemaType: 'CollectionPage',
      ogType: 'website',
      primaryKeyword: `${cat.title} در عراق`,
      secondaryKeywords: catItems.slice(0, 5).map((i) => i.title),
      intent: 'navigational',
      dataSource: `category:${cat.id}`,
      publicSourceLabel: `فهرست تخصصی خدمات و راهنماهای بخش «${cat.title}» در عراقیار`,
      contentLastMod: '2027-01-01',
      sitemapGroup: 'core',
      changefreq: 'weekly',
      priority: '0.8',
      breadcrumbs: [
        { name: 'عراقیار', path: '/' },
        { name: cat.shortTitle, path: cleanPath },
      ],
      relatedPaths: catItems.slice(0, 6).map((i) => resolveCatalogCleanPath(i)),
    });
  }

  // 5. All 92 Active Catalog Items
  for (const item of ACTIVE_ITEMS) {
    const cleanPath = resolveCatalogCleanPath(item);
    const kind = resolveItemKind(item);
    const cat = CATEGORIES.find((c) => c.id === item.categoryId);
    const catSlug = CATEGORY_SLUGS[item.categoryId] ?? item.categoryId;
    const catPath = `/categories/${catSlug}/`;
    const mapped = CATALOG_ITEM_SLUGS[item.id];
    const siblingPaths = ACTIVE_ITEMS.filter((s) => s.categoryId === item.categoryId && s.id !== item.id)
      .slice(0, 4)
      .map((s) => resolveCatalogCleanPath(s));

    const intent: SearchIntent =
      kind === 'community'
        ? 'community'
        : kind === 'guide' || kind === 'directory' || kind === 'links'
          ? 'informational'
          : 'transactional';

    const sourceMeta = getItemSourceMeta(item);

    entries.push({
      stableId: `service-${item.id}`,
      catalogId: item.id,
      categoryId: item.categoryId,
      kind,
      cleanPath,
      legacyHash: item.route,
      legacyStaticPaths: [`/p/services/${item.id}.html`],
      title: item.title,
      seoTitle: buildSeoTitle(item.title),
      metaDescription: buildMetaDescription(
        `${item.outcomeTitle}. ${item.summary}`,
        'ابزار و راهنمای رایگان ایرانیان مقیم عراق و طلاب نجف در عراقیار.'
      ),
      h1: item.title,
      indexable: true,
      robots: 'index, follow',
      schemaType: resolveItemSchema(kind),
      ogType: kind === 'guide' ? 'article' : 'website',
      primaryKeyword: mapped?.keyword ?? item.title,
      secondaryKeywords: [...(item.synonyms ?? []).slice(0, 5), ...(item.arabicTerms ?? []).slice(0, 3)],
      intent,
      dataSource: sourceMeta.dataSource,
      publicSourceLabel: sourceMeta.publicSourceLabel,
      contentLastMod: sourceMeta.contentLastMod,
      sitemapGroup: kind === 'tool' ? 'tools' : 'services',
      changefreq: item.id === 1 || item.id === 8 || item.id === 62 || item.id === 65 ? 'daily' : 'weekly',
      priority: item.priority === 1 && item.quickAccess ? '0.9' : kind === 'community' ? '0.85' : '0.8',
      breadcrumbs: [
        { name: 'عراقیار', path: '/' },
        { name: cat?.shortTitle ?? 'خدمات', path: catPath },
        { name: item.title, path: cleanPath },
      ],
      relatedPaths: [catPath, ...siblingPaths],
    });
  }

  // 6. Private & Utility Non-Indexable Routes
  const privateRoutes: Array<{
    stableId: string;
    kind: 'private' | 'utility';
    cleanPath: string;
    legacyHash: string;
    title: string;
    desc: string;
    robots: 'noindex, nofollow' | 'noindex, follow';
    reason: string;
  }> = [
    {
      stableId: 'private-vault',
      kind: 'private',
      cleanPath: '/vault/',
      legacyHash: '#/vault',
      title: 'گاوصندوق رمزنگاری‌شده مدارک شخصی',
      desc: 'فضای شخصی و رمزنگاری‌شده نگهداری مدارک روی مرورگر خود کاربر (خصوصی و غیرقابل ایندکس).',
      robots: 'noindex, nofollow',
      reason: 'فضای خصوصی مدارک کاربر — نباید در موتور جست‌وجو ایندکس شود',
    },
    {
      stableId: 'private-bookmarks',
      kind: 'private',
      cleanPath: '/bookmarks/',
      legacyHash: '#/bookmarks',
      title: 'نشان‌شده‌های شخصی شما',
      desc: 'فهرست ابزارها و صفحات ذخیره‌شده روی مرورگر شخصی کاربر.',
      robots: 'noindex, nofollow',
      reason: 'فهرست شخصی مبتنی بر localStorage بدون محتوای عمومی مستقل',
    },
    {
      stableId: 'private-settings',
      kind: 'private',
      cleanPath: '/settings/',
      legacyHash: '#/settings',
      title: 'تنظیمات، ظاهر و پشتیبان‌گیری',
      desc: 'تنظیمات شخصی ظاهر، شهر پیش‌فرض و پشتیبان‌گیری محلی مرورگر.',
      robots: 'noindex, nofollow',
      reason: 'صفحه تنظیمات شخصی کاربر بدون ارزش جست‌وجوی ارگانیک',
    },
    {
      stableId: 'private-admin',
      kind: 'private',
      cleanPath: '/admin/',
      legacyHash: '#/admin',
      title: 'میز بازبینی محتوا و کنترل فنی SEO',
      desc: 'پنل داخلی بازبینی محتوا، گزارش‌های جامعه و پایش فنی SEO (فقط برای مدیران مجاز).',
      robots: 'noindex, nofollow',
      reason: 'پنل مدیریتی و بازبینی داخلی — کاملاً غیرقابل ایندکس',
    },
    {
      stableId: 'utility-feedback',
      kind: 'utility',
      cleanPath: '/feedback/',
      legacyHash: '#/feedback',
      title: 'مرکز ارسال پیشنهاد و اصلاح محتوا',
      desc: 'فرم ارسال پیشنهاد بخش جدید یا گزارش اصلاح داده‌های عراقیار.',
      robots: 'noindex, follow',
      reason: 'صفحه فرم تعاملی کم‌متن؛ لینک‌های خروجی آن قابل پیگیری است اما نیازی به ایندکس ندارد',
    },
  ];

  for (const pr of privateRoutes) {
    entries.push({
      stableId: pr.stableId,
      kind: pr.kind,
      cleanPath: pr.cleanPath,
      legacyHash: pr.legacyHash,
      legacyStaticPaths: [],
      title: pr.title,
      seoTitle: buildSeoTitle(pr.title),
      metaDescription: pr.desc,
      h1: pr.title,
      indexable: false,
      robots: pr.robots,
      noindexReason: pr.reason,
      schemaType: 'WebPage',
      ogType: 'website',
      primaryKeyword: pr.title,
      secondaryKeywords: [],
      intent: 'private',
      dataSource: 'private-user-space',
      publicSourceLabel: 'فضای شخصی و مدیریتی غیرعمومی',
      contentLastMod: '2027-01-02',
      sitemapGroup: 'none',
      changefreq: 'monthly',
      priority: '0.0',
      breadcrumbs: [
        { name: 'عراقیار', path: '/' },
        { name: pr.title, path: pr.cleanPath },
      ],
      relatedPaths: ['/'],
    });
  }

  return entries;
}

export function buildDossierSeoEntry(dossier: DossierSummaryInput): SeoRouteEntry {
  const safeId = String(dossier.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
  const cleanPath = `/dossiers/${safeId}/`;
  const title = String(dossier.title || safeId).trim();
  const summary = String(dossier.summary || title).trim();
  const catLabel = dossier.category ? String(dossier.category) : 'پرونده‌های مستند';
  const checkedDate =
    (typeof dossier.checkedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dossier.checkedAt)
      ? dossier.checkedAt
      : getDossierCheckedDate(safeId)) ?? '2026-12-31';
  return {
    stableId: `dossier-${safeId}`,
    kind: 'dossier',
    cleanPath,
    legacyHash: `#/dossier/${safeId}`,
    legacyStaticPaths: [`/p/dossiers/${safeId}.html`],
    title,
    seoTitle: buildSeoTitle(title),
    metaDescription: buildMetaDescription(summary, 'پرونده مستند و بررسی‌شده زندگی و اقامت در عراق در عراقیار.'),
    h1: title,
    indexable: true,
    robots: 'index, follow',
    schemaType: 'Article',
    ogType: 'article',
    primaryKeyword: title,
    secondaryKeywords: [catLabel, 'راهنمای زندگی در عراق', 'عراقیار'],
    intent: 'informational',
    dataSource: `dossier:${safeId}`,
    publicSourceLabel: 'آرشیو مستندات پژوهشی عراقیار بر پایه منابع رسمی و بازبینی میدانی',
    contentLastMod: checkedDate,
    sitemapGroup: 'dossiers',
    changefreq: 'monthly',
    priority: '0.8',
    breadcrumbs: [
      { name: 'عراقیار', path: '/' },
      { name: 'پرونده‌های مستند', path: '/dossiers/' },
      { name: title, path: cleanPath },
    ],
    relatedPaths: ['/dossiers/', '/guides/', '/tools/'],
  };
}

export const STATIC_SEO_REGISTRY: readonly SeoRouteEntry[] = buildStaticSeoRegistry();

const BY_CLEAN_PATH = new Map<string, SeoRouteEntry>();
const BY_LEGACY_HASH = new Map<string, SeoRouteEntry>();

for (const entry of STATIC_SEO_REGISTRY) {
  BY_CLEAN_PATH.set(entry.cleanPath, entry);
  BY_LEGACY_HASH.set(entry.legacyHash, entry);
}

export function normalizePathname(pathname: string): string {
  if (!pathname || pathname === '/') return '/';
  const cleaned = pathname.split(/[?#]/)[0].trim();
  if (!cleaned || cleaned === '/') return '/';
  const lower = cleaned.toLowerCase();
  const withLead = lower.startsWith('/') ? lower : `/${lower}`;
  return withLead.endsWith('/') ? withLead : `${withLead}/`;
}

export function findSeoEntryByCleanPath(pathname: string): SeoRouteEntry | null {
  const norm = normalizePathname(pathname);
  const direct = BY_CLEAN_PATH.get(norm);
  if (direct) return direct;
  const dossierMatch = norm.match(/^\/dossiers\/([a-z0-9_-]+)\/$/);
  if (dossierMatch && isValidDossierId(dossierMatch[1])) {
    return buildDossierSeoEntry({
      id: dossierMatch[1],
      title: `پرونده مستند ${dossierMatch[1]}`,
      checkedAt: getDossierCheckedDate(dossierMatch[1]) ?? '2026-12-31',
    });
  }
  return null;
}

export function findSeoEntryByInternalRoute(internalRoute: string): SeoRouteEntry | null {
  const cleaned = (internalRoute.trim() || '#/').split('?')[0];
  const direct = BY_LEGACY_HASH.get(cleaned);
  if (direct) return direct;
  const dossierMatch = cleaned.match(/^#\/dossier\/([a-zA-Z0-9_-]+)$/);
  if (dossierMatch && isValidDossierId(dossierMatch[1])) {
    const id = dossierMatch[1].toLowerCase();
    return buildDossierSeoEntry({
      id,
      title: `پرونده مستند ${id}`,
      checkedAt: getDossierCheckedDate(id) ?? '2026-12-31',
    });
  }
  return null;
}

export function getCanonicalUrl(cleanPath: string): string {
  const norm = normalizePathname(cleanPath);
  return `${SITE_ORIGIN}${norm}`;
}
