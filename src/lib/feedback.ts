import type { SiteFeedbackConfig } from '../types/data';

export type FeedbackKind =
  | 'content_correction'
  | 'broken_link'
  | 'new_section'
  | 'improvement';

export interface FeedbackContextTarget {
  route: string;
  sectionTitle: string;
  itemTitle?: string;
  itemId?: string;
  dataFile?: string;
  defaultKind?: FeedbackKind;
}

export interface FeedbackSubmission {
  id: string;
  createdAt: string;
  kind: FeedbackKind;
  route: string;
  sectionTitle: string;
  itemTitle?: string;
  dataFile?: string;
  currentText?: string;
  suggestedText: string;
  sourceUrl?: string;
  city?: string;
  contact?: string;
  deliveryChannel: 'local_saved' | 'endpoint' | 'copied' | 'telegram' | 'whatsapp' | 'email' | 'json';
}

const FEEDBACK_STORAGE_KEY = 'iraqyar_feedback_submissions_v1';

export const FEEDBACK_KIND_LABELS: Record<FeedbackKind, string> = {
  content_correction: 'اصلاح محتوا / اطلاعات اشتباه یا قدیمی',
  broken_link: 'گزارش لینک خراب / تغییر شماره یا نشانی',
  new_section: 'پیشنهاد بخش یا ابزار جدید برای عراقیار',
  improvement: 'پیشنهاد بهبود فنی یا کاربری',
};

export interface RouteDataMapping {
  dataFile: string;
  sectionTitle: string;
}

const ROUTE_DATA_MAP: Record<string, RouteDataMapping> = {
  '#/': { dataFile: 'data/site.json', sectionTitle: 'صفحه اصلی و داشبورد عراقیار' },
  '#/tool/1': { dataFile: 'data/rates.json', sectionTitle: 'مبدل چهارارزی (دینار، تومان، دلار، یورو)' },
  '#/tool/2': { dataFile: 'data/registry-rules.json', sectionTitle: 'محاسبه‌گر رجیستری گوشی و عوارض خروج ۱۴۰۵' },
  '#/tool/3': { dataFile: 'data/rates.json', sectionTitle: 'مقایسه‌گر خرید در عراق و ایران' },
  '#/tool/5': { dataFile: 'data/rates.json', sectionTitle: 'تقسیم هزینه چندارزی (دنگ‌حساب)' },
  '#/tool/6': { dataFile: 'data/rates.json', sectionTitle: 'محاسبه‌گر قبض مولّده (آمپری)' },
  '#/tool/7': { dataFile: 'data/rates.json', sectionTitle: 'شمارنده اسکناس دینار عراق' },
  '#/tool/8': { dataFile: 'data/rates.json', sectionTitle: 'مقایسه طلای ۱۸ عیار ایران و ۲۱ عیار عراق' },
  '#/tool/10': { dataFile: 'data/lunar-overrides.json', sectionTitle: 'ساعت و تاریخ دوگانه ایران و عراق' },
  '#/tool/11': { dataFile: 'data/holidays.json', sectionTitle: 'تقویم مشترک تعطیلات ایران و عراق' },
  '#/tool/12': { dataFile: 'data/lunar-overrides.json', sectionTitle: 'مبدل سه‌گانه تاریخ' },
  '#/tool/13': { dataFile: 'data/countdowns.json', sectionTitle: 'شمارش معکوس مناسبت‌ها' },
  '#/tool/14': { dataFile: 'data/prayer-cities.json', sectionTitle: 'اوقات شرعی و مقایسه افق' },
  '#/tool/15': { dataFile: 'data/lunar-overrides.json', sectionTitle: 'فاصله‌سنج تاریخ و محاسبه مهلت اقامت' },
  '#/tool/17': { dataFile: 'data/notices.json', sectionTitle: 'تابلوی وضعیت دروس نجف' },
  '#/tool/18': { dataFile: 'data/notices.json', sectionTitle: 'تابلوی پرداخت شهریه دفاتر مراجع' },
  '#/tool/19': { dataFile: 'data/notices.json', sectionTitle: 'خبرخوان اطلاعیه‌های طلاب' },
  '#/tool/25': { dataFile: 'data/rates.json', sectionTitle: 'بودجه ماهانه زندگی و مقایسه دو خانه' },
  '#/tool/26': { dataFile: 'data/guides-admin.json', sectionTitle: 'راهنمای اجاره و چک‌لیست تحویل خانه' },
  '#/tool/27': { dataFile: 'data/guides-admin.json', sectionTitle: 'چک‌لیست تشکیل خانه جدید' },
  '#/tool/39': { dataFile: 'data/guides-admin.json', sectionTitle: 'یادآور گذرنامه و اقامت خانواده' },
  '#/tool/49': { dataFile: 'data/telecom-ussd.json · data/emergency-contacts.json', sectionTitle: 'کدهای USSD، بسته‌های اینترنت و شماره‌های اضطراری' },
  '#/tool/52': { dataFile: 'data/glossary-phrases.json', sectionTitle: 'واژه‌نامه اداری، مکالمه عراقی و کارت تاکسی' },
  '#/tool/54': { dataFile: 'محلی (بدون فایل داده)', sectionTitle: 'ابزارهای آفلاین PDF و تصویر' },
  '#/tool/55': { dataFile: 'محلی (بدون فایل داده)', sectionTitle: 'آماده‌ساز و واترمارک مدارک ثبت‌نام' },
  '#/tool/56': { dataFile: 'data/templates.json', sectionTitle: 'الگوهای آماده نامه و عریضه عربی' },
  '#/tool/58': { dataFile: 'data/fiqh-units.json · data/borders-routes.json', sectionTitle: 'مبدل اوزان فقهی، مرزها و مسافت شرعی' },
  '#/guide/23': { dataFile: 'data/guides-admin.json', sectionTitle: 'راهنمای مدارک ورود به عراق' },
  '#/guide/24': { dataFile: 'data/guides-admin.json', sectionTitle: 'راهنمای اقامت حوزوی و تمدید آن' },
  '#/guide/28': { dataFile: 'data/guides-admin.json', sectionTitle: 'راهنمای آزمایشات بهداشتی بدو اقامت' },
  '#/guide/36': { dataFile: 'data/guides-admin.json', sectionTitle: 'راهنمای گواهینامه رانندگی عراقی و بین‌المللی' },
  '#/guide/37': { dataFile: 'data/guides-admin.json', sectionTitle: 'راهنمای حساب بانکی و کارت بین‌المللی در عراق' },
  '#/guide/38': { dataFile: 'data/guides-admin.json', sectionTitle: 'راهنمای کارت سکن (بطاقة السكن) و تأیید مختار' },
  '#/guides': { dataFile: 'data/guides-admin.json', sectionTitle: 'بانک راهنماهای کاربردی عراق' },
  '#/directory/29': { dataFile: 'data/schools-iraq.json', sectionTitle: 'مدارس ایرانی و عراقی' },
  '#/directory/30': { dataFile: 'data/seminaries-and-libraries.json', sectionTitle: 'حوزه‌های ایرانی و کتابخانه‌ها در عراق' },
  '#/directory/31': { dataFile: 'data/missions-iraq.json', sectionTitle: 'نمایندگی‌ها و نهادهای ایرانی در عراق' },
  '#/directory/32': { dataFile: 'data/healthcare.json', sectionTitle: 'مراکز درمانی ایرانی' },
  '#/directory/33': { dataFile: 'data/healthcare.json', sectionTitle: 'مراکز درمانی و بیمارستان‌های عراقی' },
  '#/directory/34': { dataFile: 'data/healthcare.json', sectionTitle: 'تسهیلات درمانی طلاب و عتبات' },
  '#/directory/35': { dataFile: 'data/healthcare.json', sectionTitle: 'پزشکان و خدمات سلامت فارسی‌زبان' },
  '#/links/44': { dataFile: 'data/notices.json', sectionTitle: 'گروه‌ها و کانال‌های ایرانیان عراق' },
  '#/links/45': { dataFile: 'data/seminaries-and-libraries.json', sectionTitle: 'پیوندکده تخصصی طلاب نجف' },
  '#/links/46': { dataFile: 'data/official-links.json', sectionTitle: 'پرتال امن پیوندهای رسمی (ضدفیشینگ)' },
  '#/newcomer': { dataFile: 'data/guides-admin.json', sectionTitle: 'مسیر تازه‌وارد عراق' },
  '#/tool/9': { dataFile: 'data/rates.json', sectionTitle: 'مقایسه قیمت واحد خرید روزمره' },
  '#/tool/41': { dataFile: 'data/rates.json', sectionTitle: 'مقایسه هزینه سفر زمینی و هوایی' },
  '#/tool/59': { dataFile: 'data/rates.json', sectionTitle: 'برآورد فطریه، کفاره و سال خمسی' },
  '#/tool/62': { dataFile: 'پایش زنده هوش مصنوعی · data/rates.json', sectionTitle: 'شکارچی هوشمند بلیط‌های لحظه آخری نجف' },
  '#/tool/63': { dataFile: 'data/rates.json', sectionTitle: 'محاسبه‌گر و راهنمای کاپوتاژ خودرو' },
  '#/tool/64': { dataFile: 'data/guides-admin.json', sectionTitle: 'راهنمای آی‌پی ایران و دسترسی به بانک‌ها' },
  '#/community/ziyarat': { dataFile: 'پایگاه‌داده جامعه (Firestore)', sectionTitle: 'زیارت رایگان شب‌های جمعه کربلا' },
  '#/community/translators': { dataFile: 'پایگاه‌داده جامعه (Firestore)', sectionTitle: 'سامانه درخواست و اعلام آمادگی مترجم' },
  '#/community/needs': { dataFile: 'پایگاه‌داده جامعه (Firestore)', sectionTitle: 'نیازمندی‌های ایرانیان در عراق' },
  '#/community/kindness': { dataFile: 'پایگاه‌داده جامعه (Firestore)', sectionTitle: 'دیوار مهربانی ایرانیان در عراق' },
  '#/community/talabeh': { dataFile: 'پایگاه‌داده جامعه (Firestore)', sectionTitle: 'سامانه اعلامیه‌های طلاب با حساب کاربری' },
  '#/popular': { dataFile: 'آمار کلیک کاربران', sectionTitle: 'بیشترین درخواست‌ها و ابزارهای پرکلیک' },
};

export function resolveRouteDataInfo(route: string, fallbackTitle?: string): RouteDataMapping {
  const clean = route || '#/';
  if (ROUTE_DATA_MAP[clean]) return ROUTE_DATA_MAP[clean];
  return {
    dataFile: 'data/site.json',
    sectionTitle: fallbackTitle || 'بخش عمومی عراقیار',
  };
}

export function loadSavedFeedback(): FeedbackSubmission[] {
  try {
    const raw = localStorage.getItem(FEEDBACK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as FeedbackSubmission[]) : [];
  } catch {
    return [];
  }
}

export function saveFeedbackSubmission(entry: FeedbackSubmission): FeedbackSubmission[] {
  const current = loadSavedFeedback();
  const next = [entry, ...current].slice(0, 100);
  try {
    localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return next;
}

export function deleteFeedbackSubmission(id: string): FeedbackSubmission[] {
  const next = loadSavedFeedback().filter((item) => item.id !== id);
  try {
    localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function formatFeedbackReportText(sub: Omit<FeedbackSubmission, 'id' | 'deliveryChannel'>): string {
  const lines = [
    `📌 گزارش / پیشنهاد در عراقیار (emam.my)`,
    `• نوع پیام: ${FEEDBACK_KIND_LABELS[sub.kind]}`,
    `• بخش: ${sub.sectionTitle} (${sub.route})`,
  ];
  if (sub.itemTitle) lines.push(`• مورد مشخص: ${sub.itemTitle}`);
  if (sub.dataFile) lines.push(`• فایل داده مرتبط: ${sub.dataFile}`);
  if (sub.city) lines.push(`• شهر مرتبط: ${sub.city}`);
  if (sub.currentText?.trim()) {
    lines.push(`• متن/وضعیت فعلی: ${sub.currentText.trim()}`);
  }
  lines.push(`• متن اصلاحی یا پیشنهاد:\n${sub.suggestedText.trim()}`);
  if (sub.sourceUrl?.trim()) lines.push(`• منبع یا لینک مستند: ${sub.sourceUrl.trim()}`);
  if (sub.contact?.trim()) lines.push(`• راه ارتباطی ارسال‌کننده: ${sub.contact.trim()}`);
  lines.push(`• زمان ثبت: ${sub.createdAt}`);
  return lines.join('\n');
}

export function buildFeedbackJsonPatch(sub: FeedbackSubmission) {
  return {
    schema: 'iraqyar-feedback-v1',
    id: sub.id,
    createdAt: sub.createdAt,
    kind: sub.kind,
    target: {
      route: sub.route,
      sectionTitle: sub.sectionTitle,
      itemTitle: sub.itemTitle || null,
      dataFile: sub.dataFile || null,
      city: sub.city || null,
    },
    payload: {
      currentText: sub.currentText || '',
      suggestedText: sub.suggestedText,
      sourceUrl: sub.sourceUrl || '',
      contact: sub.contact || '',
    },
  };
}

export function buildChannelLinks(
  reportText: string,
  subject: string,
  config?: SiteFeedbackConfig
): {
  telegramUrl: string;
  whatsappUrl: string;
  mailtoUrl: string;
} {
  const encodedText = encodeURIComponent(reportText);
  const tgHandle = (config?.telegram || '').replace(/^@/, '').trim();
  const telegramUrl = tgHandle
    ? `https://t.me/${encodeURIComponent(tgHandle)}`
    : `https://t.me/share/url?url=${encodeURIComponent('https://emam.my')}&text=${encodedText}`;

  const waNum = (config?.whatsapp || '').replace(/[^\d]/g, '');
  const whatsappUrl = waNum
    ? `https://wa.me/${waNum}?text=${encodedText}`
    : `https://wa.me/?text=${encodedText}`;

  const email = (config?.email || '').trim();
  const mailtoUrl = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(
    `[عراقیار] ${subject}`
  )}&body=${encodedText}`;

  return { telegramUrl, whatsappUrl, mailtoUrl };
}

export async function postFeedbackToEndpoint(
  endpoint: string,
  sub: FeedbackSubmission
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildFeedbackJsonPatch(sub)),
    });
    if (!res.ok) {
      return { ok: false, error: `سرور پاسخ ${res.status} برگرداند` };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'ارتباط با نشانی ارسال مستقیم برقرار نشد' };
  }
}
