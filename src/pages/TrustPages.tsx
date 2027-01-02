import React from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  FileText,
  Mail,
  MessageSquarePlus,
  Scale,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { ACTIVE_ITEMS, CATEGORIES } from '../data/catalog';
import buildMeta from '../build-meta.json';
import { formatFaNumber } from '../lib/text';

export type TrustPageKind = 'about' | 'contact' | 'privacy' | 'terms' | 'editorial';

interface TrustPagesProps {
  kind: TrustPageKind;
  onNavigate: (route: string) => void;
  onBack: () => void;
}

export const TrustPages: React.FC<TrustPagesProps> = ({ kind, onNavigate, onBack }) => {
  if (kind === 'about') {
    return (
      <article className="space-y-6 max-w-3xl">
        <PageHeader
          title="درباره عراقیار — مرجع مستقل ابزارها و راهنمای زندگی در عراق"
          subtitle="عراقیار (emam.my) یک وب‌اپلیکیشن رایگان، سبک و فارسی برای ایرانیان مقیم عراق، طلاب حوزه علمیه نجف اشرف، خانواده‌ها و زائران عتبات است."
          onBack={onBack}
        />

        <section className="jk-card p-5 sm:p-6 space-y-4 leading-relaxed text-[13.5px] text-[var(--ink-2)]">
          <h2 className="text-[17px] font-extrabold text-[var(--ink)]">مأموریت و هویت پروژه</h2>
          <p>
            زندگی، تحصیل یا سفر در عراق پرسش‌ها و محاسبات روزمره مشخصی دارد؛ از تبدیل دقیق دینار عراق به تومان و دلار و برآورد هزینه رجیستری گوشی مسافری گرفته تا مراحل قانونی اقامت حوزوی، آزمایش فحص الوافدین، بطاقة السكن، کدهای سیم‌کارت زین و آسیاسل، اوقات شرعی و هم‌سفری رایگان میان عتبات و مرزها.
          </p>
          <p>
            عراقیار با هدف یکپارچه‌سازی این نیازها در یک محیط آرام، بدون تبلیغات مزاحم و قابل استفاده روی اینترنت ضعیف طراحی شده است. در حال حاضر <strong className="text-[var(--ink)]">{formatFaNumber(ACTIVE_ITEMS.length)} خدمت و ابزار فعال</strong> در <strong className="text-[var(--ink)]">{formatFaNumber(CATEGORIES.length)} دسته‌بندی تخصصی</strong> همراه با <strong className="text-[var(--ink)]">۷۳ پرونده پژوهشی مستند</strong> در دسترس عموم است.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {[
              {
                icon: ShieldCheck,
                title: 'حریم خصوصی و پردازش محلی',
                body: 'ابزارهای محاسباتی، چک‌لیست‌ها، گاوصندوق مدارک و ابزارهای PDF کاملاً داخل مرورگر شما اجرا می‌شوند و هیچ سند شخصی به سرور آپلود نمی‌شود.',
              },
              {
                icon: BookOpen,
                title: 'مستندسازی با تاریخ بررسی',
                body: 'پرونده‌ها و راهنماها با ذکر تاریخ بررسی، منبع و برچسب وضعیت (تأییدشده یا نیازمند بررسی میدانی) منتشر می‌شوند.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-4 space-y-1.5">
                  <div className="flex items-center gap-2 font-bold text-[var(--ink)] text-[13.5px]">
                    <Icon className="size-4 text-[var(--accent)]" aria-hidden="true" />
                    <span>{item.title}</span>
                  </div>
                  <p className="text-[12.5px] leading-relaxed">{item.body}</p>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-[var(--line-soft)] flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <span>
              نسخه فعلی: <strong className="ltr-inline text-[var(--ink)]">v{buildMeta.version}</strong> · آخرین به‌روزرسانی: {buildMeta.builtAtFa}
            </span>
            <div className="flex flex-wrap gap-3 font-bold text-[var(--accent)]">
              <button type="button" onClick={() => onNavigate('#/editorial-policy')} className="hover:underline cursor-pointer">
                سیاست ویراستاری و منابع
              </button>
              <button type="button" onClick={() => onNavigate('#/contact')} className="hover:underline cursor-pointer">
                تماس و گزارش اصلاح خطا
              </button>
            </div>
          </div>
        </section>
      </article>
    );
  }

  if (kind === 'contact') {
    return (
      <article className="space-y-6 max-w-3xl">
        <PageHeader
          title="تماس با عراقیار و گزارش اصلاح محتوا"
          subtitle="بهبود دقت اطلاعات اقامتی، حوزوی، مرزی و نرخ‌های بازار با مشارکت کاربران واقعی و مقیمان عراق انجام می‌شود."
          onBack={onBack}
        />

        <section className="jk-card p-5 sm:p-6 space-y-4 text-[13.5px] leading-relaxed text-[var(--ink-2)]">
          <h2 className="text-[17px] font-extrabold text-[var(--ink)]">راه‌های ارتباطی و ثبت اصلاحیه</h2>
          <p>
            اگر در هر بخش از عراقیار تغییری در مقررات اداری، آدرس مراکز درمانی، ساعات کاری، تعرفه رجیستری، نرخ‌ها یا لینک‌های رسمی مشاهده کردید، یا ایده ابزار تازه‌ای دارید، می‌توانید از یکی از روش‌های زیر اطلاع دهید:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-4 space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-[var(--ink)]">
                <MessageSquarePlus className="size-4 text-[var(--accent)]" aria-hidden="true" />
                <span>فرم آنلاین اصلاح محتوا و پیشنهاد</span>
              </div>
              <p className="text-[12.5px]">
                ثبت مستقیم گزارش خطا، پیشنهاد بخش جدید یا اصلاح شماره و آدرس در صفحه مرکز پیشنهادات سایت.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('#/feedback')}
                className="jk-btn jk-btn-primary h-9 px-3.5 text-[12px]"
              >
                <span>ورود به مرکز پیشنهادات</span>
                <ArrowLeft className="size-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-4 space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-[var(--ink)]">
                <Mail className="size-4 text-[var(--accent)]" aria-hidden="true" />
                <span>ارتباط مستقیم با دامنه رسمی</span>
              </div>
              <p className="text-[12.5px]">
                نشانی رسمی وب‌اپلیکیشن <strong className="ltr-inline text-[var(--ink)]">https://emam.my</strong> است. برای گزارش‌های فوری، دکمه «اصلاح محتوا» در پایین هر صفحه، نام دقیق صفحه و فایل داده مرتبط را به‌صورت خودکار ثبت می‌کند.
              </p>
            </div>
          </div>

          <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--surface)] p-4 space-y-1.5 text-[12.5px]">
            <div className="font-bold text-[var(--ink)]">تذکر مهم درباره اطلاعات حساس</div>
            <p>
              لطفاً هنگام ارسال گزارش یا پیام، شماره گذرنامه، کد ملی، رمز عبور یا اطلاعات محرمانه بانکی خود را ارسال نکنید.
            </p>
          </div>
        </section>
      </article>
    );
  }

  if (kind === 'privacy') {
    return (
      <article className="space-y-6 max-w-3xl">
        <PageHeader
          title="سیاست حریم خصوصی عراقیار"
          subtitle="اصل پایه‌ای عراقیار پردازش محلی روی دستگاه کاربر و کمینه‌سازی کامل داده‌های ارسالی است."
          onBack={onBack}
        />

        <section className="jk-card p-5 sm:p-6 space-y-4 text-[13.5px] leading-relaxed text-[var(--ink-2)]">
          <div className="space-y-2">
            <h2 className="text-[16px] font-extrabold text-[var(--ink)]">۱. ابزارهای محاسباتی، اسناد و PDF (کاملاً محلی)</h2>
            <p>
              ورودی‌های مبدل ارز، رجیستری گوشی، مقایسه طلا، بودجه خانوار، یادآور گذرنامه، چک‌لیست تازه‌وارد، گاوصندوق مدارک، تبدیل PDF و واترمارک اسناد تماماً در مرورگر خود شما پردازش و در حافظه محلی دستگاه ذخیره می‌شوند و هرگز به سرورهای عراقیار ارسال نمی‌شوند.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-[16px] font-extrabold text-[var(--ink)]">۲. بخش‌های تعاملی جامعه (ورود اختیاری)</h2>
            <p>
              تنها زمانی که خودتان تصمیم به ثبت آگهی در تابلوهای جامعه (هم‌سفری رایگان، درخواست مترجم، نیازمندی‌ها، دیوار مهربانی یا اعلامیه‌های طلاب) می‌گیرید، ورود اختیاری از طریق Firebase Authentication انجام می‌شود و تنها متن آگهی عمومی که خودتان وارد کرده‌اید ذخیره می‌گردد.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-[16px] font-extrabold text-[var(--ink)]">۳. آمار ناشناس استفاده از ابزارها</h2>
            <p>
              برای شناخت ابزارهای پرکاربرد و بهبود کیفیت خدمات، صرفاً شمارش تجمیعی و ناشناس بازدید بخش‌ها و منبع کلی ورود (مثلاً موتور جست‌وجو یا ورود مستقیم) ثبت می‌شود. هیچ داده مالی، هویتی، محتوای جست‌وجوی خصوصی یا موقعیت مکانی دقیق کاربر ذخیره نمی‌شود.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-[16px] font-extrabold text-[var(--ink)]">۴. اختیار پاک‌سازی و پشتیبان‌گیری</h2>
            <p>
              در هر زمان می‌توانید از صفحه تنظیمات، از داده‌های محلی مرورگر خود فایل پشتیبان JSON بگیرید یا کل حافظه محلی مرورگر را با یک کلیک پاک‌سازی کنید.
            </p>
          </div>
        </section>
      </article>
    );
  }

  if (kind === 'terms') {
    return (
      <article className="space-y-6 max-w-3xl">
        <PageHeader
          title="شرایط استفاده و حدود مسئولیت"
          subtitle="استفاده شفاف و مسئولانه از ابزارهای کمکی، راهنماهای اقامتی و تابلوهای همیاری عراقیار."
          onBack={onBack}
        />

        <section className="jk-card p-5 sm:p-6 space-y-4 text-[13.5px] leading-relaxed text-[var(--ink-2)]">
          <div className="space-y-2">
            <h2 className="text-[16px] font-extrabold text-[var(--ink)] flex items-center gap-2">
              <Scale className="size-4 text-[var(--accent)]" aria-hidden="true" />
              <span>۱. ماهیت راهنماها و محاسبه‌گرها</span>
            </h2>
            <p>
              تمامی محاسبه‌گرها (از جمله رجیستری گوشی مسافری، تبدیل ارز، طلا، کاپوتاژ، فطریه و خمس) و پرونده‌های حقوقی/اداری صرفاً ابزار کمکی و برآوردی هستند. مبنای قطعی امور گمرکی، بانکی، اقامتی، مرزی و شرعی، استعلام نهایی از مراجع رسمی (گمرک، اداره اقامت عراق، کنسولگری، بانک یا دفتر مرجع تقلید) در روز اقدام است.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-[16px] font-extrabold text-[var(--ink)]">۲. نرخ‌های بازار و برچسب تازگی</h2>
            <p>
              نرخ‌های دینار، دلار، یورو، طلا و پروازها به‌صورت دوره‌ای از منابع عمومی به‌روزرسانی می‌شوند و زمان دقیق آخرین دریافت کنار آن‌ها نمایش داده می‌شود. به دلیل نوسان لحظه‌ای بازار، امکان وارد کردن نرخ دستی صرافی یا طلافروشی محله همیشه فراهم است.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-[16px] font-extrabold text-[var(--ink)]">۳. مسئولیت در تابلوهای جامعه و هم‌سفری</h2>
            <p>
              تابلوهای هم‌سفری رایگان، مترجم، نیازمندی‌ها و دیوار مهربانی بستر ارتباط مستقیم کاربران است و عراقیار واسطه مالی یا تضمین‌کننده معاملات نیست. کاربران موظف به رعایت نکات ایمنی، احراز هویت متقابل و پرهیز از واریز پیش‌پرداخت بدون اطمینان هستند.
            </p>
          </div>
        </section>
      </article>
    );
  }

  // Editorial Policy
  return (
    <article className="space-y-6 max-w-3xl">
      <PageHeader
        title="سیاست ویراستاری، منابع و تازگی داده‌ها"
        subtitle="صحت، شفافیت منبع و صادق بودن درباره داده‌های تأییدنشده، اولویت اول عراقیار بر حجم محتواست."
        onBack={onBack}
      />

      <section className="jk-card p-5 sm:p-6 space-y-4 text-[13.5px] leading-relaxed text-[var(--ink-2)]">
        <div className="space-y-2">
          <h2 className="text-[16px] font-extrabold text-[var(--ink)] flex items-center gap-2">
            <FileText className="size-4 text-[var(--accent)]" aria-hidden="true" />
            <span>۱. برچسب‌گذاری وضعیت اعتبار رکوردها</span>
          </h2>
          <p>
            داده‌های راهنماها، مراکز درمانی، مدارس، کدهای سیم‌کارت و ۷۳ پرونده مستند با تاریخ آخرین بررسی و یکی از وضعیت‌های شفاف «تأییدشده»، «نیازمند بررسی میدانی»، «برآوردی» یا «دارای اختلاف منبع» نگهداری می‌شوند تا کاربر هرگز اطلاعات قطعی را با گمانه‌زنی اشتباه نگیرد.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-[16px] font-extrabold text-[var(--ink)] flex items-center gap-2">
            <CheckCircle2 className="size-4 text-[var(--accent)]" aria-hidden="true" />
            <span>۲. تفکیک نرخ رسمی، نرخ بازار و هشدار قدیمی‌بودن</span>
          </h2>
          <p>
            در بخش ارز، نرخ رسمی بانک مرکزی عراق (CBI) و نرخ بازار موازی جداگانه نمایش داده می‌شوند. اگر سامانه دریافت خودکار نرخ برای چند ساعت به‌روز نشود، هشدار «نیاز به بروزرسانی» به کاربر نمایش داده می‌شود و هرگز عدد ساختگی تولید نمی‌شود.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-[16px] font-extrabold text-[var(--ink)] flex items-center gap-2">
            <Sparkles className="size-4 text-[var(--accent)]" aria-hidden="true" />
            <span>۳. به‌روزرسانی مستمر و اصلاح خطاها</span>
          </h2>
          <p>
            گزارش‌های ارسالی کاربران از طریق دکمه «اصلاح محتوای بخش فعلی» در میز بازبینی بررسی و پس از تطبیق با منابع معتبر (قوانین گمرک ۱۴۰۵، اطلاعیه‌های رسمی کنسولگری، اپراتورهای زین/آسیاسل/کورک و تجربه‌های میدانی مستند) اعمال می‌شوند.
          </p>
        </div>
      </section>
    </article>
  );
};
