import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Globe,
  Landmark,
  Lock,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';

interface IranIpGuidePageProps {
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onBack: () => void;
}

const PORTALS = [
  {
    name: 'همراه‌بانک‌ها و اینترنت‌بانک‌های ایران (ملی، ملت، صادرات، سپه، رسالت، بلو...)',
    needIranIp: 'بسته به سیاست جاری بانک؛ استعلام پیش از سفر',
    otpNote: 'نیاز به پیامک سیم‌کارت ایران (تعرفه و دریافت پیامک را از اپراتور بررسی کنید) یا رمزساز آفلاین بانک',
    tip: 'پیش از سفر از بانک درباره شیوه احراز هویت قابل استفاده در عراق و بازیابی دسترسی سؤال کنید.',
  },
  {
    name: 'سامانه میخک (وزارت امور خارجه) و کنسولگری',
    needIranIp: 'دسترسی را مستقیماً از سامانه بررسی کنید',
    otpNote: 'شیوه احراز هویت طبق پیام سامانه',
    tip: 'در صورت خطای ۴۰۳ در برخی اپراتورهای عراق، اتصال دیگری را امتحان کنید و در صورت تداوم، از پشتیبانی بپرسید.',
  },
  {
    name: 'سامانه ثنا (قوه قضائیه)، سخا (فراجا) و پنجره ملی دولت (my.gov.ir)',
    needIranIp: 'ممکن است محدود باشد؛ بررسی از پشتیبانی رسمی',
    otpNote: 'نیاز به سیم‌کارت به نام خود شخص و دریافت پیامک',
    tip: 'از نشانی رسمی و مرورگر به‌روز استفاده کنید؛ محدودیت منطقه‌ای را از پشتیبانی رسمی پیگیری کنید.',
  },
  {
    name: 'سامانه‌های حوزوی، دانشگاهی، تأمین اجتماعی و بیمه سلامت',
    needIranIp: 'متغیر؛ طبق سیاست مؤسسه',
    otpNote: 'پیامک داخلی یا نام کاربری ثابت',
    tip: 'برای ثبت‌نام‌های حساس و امتحانات آنلاین، پیش از مهلت، دسترسی را امتحان و راه جایگزین رسمی را هماهنگ کنید.',
  },
  {
    name: 'سامانه همتا (رجیستری گوشی) و گمرک مسافری (epl.irica.ir)',
    needIranIp: 'ممکن است محدود باشد؛ بررسی از پشتیبانی رسمی',
    otpNote: 'کد تأیید پیامکی سیم‌کارت به نام مسافر',
    tip: 'شرایط پرداخت و احراز هویت را مستقیماً از سامانه و بانک بپرسید.',
  },
];

const METHODS = [
  {
    id: 'personal-vps',
    title: '۱. اتصال اختصاصی؛ فقط با مجوز و تأیید سرویس مقصد',
    badge: 'بدون تضمین دسترسی',
    badgeClass: 'bg-emerald-600 text-white',
    pros: [
      'آی‌پی اختصاصی تضمین پذیرش بانکی یا تداوم دسترسی نیست',
      'کنترل بیشتر بر اتصال، در صورت مدیریت امن؛ نه تضمین محرمانگی',
      'قابل استفاده هم‌زمان روی گوشی و لپ‌تاپ خانواده با WireGuard یا OpenVPN',
    ],
    cons: ['نیازمند مدیریت امنیت، رعایت مقررات، و تأیید شرایط استفاده سرویس مقصد'],
    apps: ['WireGuard (رسمی از Google Play / App Store)', 'OpenVPN Connect (رسمی)', 'Cisco AnyConnect / OpenConnect'],
  },
  {
    id: 'roaming-sms',
    title: '۲. دریافت پیامک بانکی با رومینگ سیم‌کارت ایرانی در عراق',
    badge: 'مکمل ضروری بانک',
    badgeClass: 'bg-sky-600 text-white',
    pros: [
      'دریافت پیامک در رومینگ به پوشش، فعال‌سازی و تعرفه اپراتور بستگی دارد',
      'رومینگ لزوماً آی‌پی ایران یا دسترسی به سامانه بانکی فراهم نمی‌کند',
    ],
    cons: ['تعرفه و شرایط بسته را پیش از استفاده بررسی کنید'],
    apps: ['فعال‌سازی رومینگ قبل از خروج یا از طریق اپلیکیشن «همراه من» / «ایرانسل من»'],
  },
  {
    id: 'commercial-iran-ip',
    title: '۳. سرویس‌های تجاری آی‌پی ایران (فقط در صورت اعتبار بالا)',
    badge: 'نیازمند احتیاط بانکی',
    badgeClass: 'bg-amber-500 text-[#111]',
    pros: ['راه‌اندازی سریع روی اندروید، آیفون و ویندوز با کلاینت‌های استاندارد'],
    cons: [
      'هرگز از اپلیکیشن‌های رایگان، کرک‌شده یا کانال‌های ناشناس برای همراه بانک استفاده نکنید!',
      'آی‌پی اشتراکی ممکن است گاهی توسط درگاه شاپرک مسدود شود',
    ],
    apps: ['برای امور حساس از واسطه نامعلوم استفاده نکنید؛ رسمی بودن کلاینت به‌تنهایی امنیت سرویس را تضمین نمی‌کند.'],
  },
];

const SECURITY_CHECKLIST = [
  'پیش از ورود به همراه‌بانک، مطمئن شوید هیچ فیلترشکن خارجی (آی‌پی آمریکا/اروپا) در پس‌زمینه روشن نیست.',
  'هرگز فایل APK نصب‌شده از کانال‌های تلگرامی ناشناس را روی گوشی دارای همراه‌بانک نصب نکنید.',
  'اپلیکیشن رمزساز آفلاین بانک‌های اصلی خود (مثل رمزنت، بام، همراز، ریما) را فعال کنید تا بدون نیاز به آنتن سیم‌کارت ایران رمز پویا بگیرید.',
  'درگاه پرداخت شاپرکی را با دامنه کامل رسمی shaparak.ir یا زیردامنه معتبر آن تطبیق دهید؛ HTTPS کافی نیست. اینترنت‌بانک‌ها دامنه‌های رسمی خود را دارند.',
  'در پایان کار بانکی، اتصال آی‌پی ایران را قطع کنید تا سرعت اینترنت روزمره شما در عراق کاهش پیدا نکند.',
];

export const IranIpGuidePage: React.FC<IranIpGuidePageProps> = ({
  isBookmarked,
  onToggleBookmark,
  onBack,
}) => {
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const completedCount = Object.values(checked).filter(Boolean).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="راهنمای آی‌پی ایران و دسترسی امن به بانک‌ها از عراق"
        subtitle="روش‌های ایمن، نرم‌افزارهای استاندارد، مدیریت رمز پویا و چک‌لیست ضدبدافزار برای کار با سامانه‌های بانکی و دولتی ایران از نجف و عراق"
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      {/* Critical Security Warning */}
      <div className="jk-card p-4 sm:p-5 border-2 border-rose-600/70 bg-rose-500/10 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-rose-700 dark:text-rose-400 shrink-0 mt-0.5" />
        <div className="space-y-1 text-xs leading-6">
          <div className="font-black text-sm text-[var(--ink)]">
            هشدار حیاتی درباره نرم‌افزارهای رایگان «آی‌پی ایران»
          </div>
          <p className="text-[var(--ink-2)]">
            نرم‌افزار یا سرویس اتصال ناشناس ممکن است اطلاعات حساس یا پیامک را در معرض سرقت قرار دهد. برای بانک و ثنا ابتدا از مسیر رسمی و پشتیبانی سرویس استفاده کنید. هیچ ابزار اتصال، حتی متن‌باز، تضمین امنیت یا رفع محدودیت نیست. مقررات و شرایط مجاز سرویس را رعایت کنید.
          </p>
        </div>
      </div>

      {/* Methods Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {METHODS.map((m) => (
          <div key={m.id} className="jk-card p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-sm font-black text-[var(--ink)] leading-snug">{m.title}</h2>
              </div>
              <span className={`inline-block rounded px-2 py-0.5 text-[11px] font-black ${m.badgeClass}`}>
                {m.badge}
              </span>

              <div className="space-y-1.5 text-xs">
                <div className="font-extrabold text-emerald-700 dark:text-emerald-400">مزایا:</div>
                <ul className="space-y-1 text-[var(--ink-2)]">
                  {m.pros.map((p) => (
                    <li key={p} className="flex items-start gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600 mt-0.5" />
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="font-extrabold text-amber-700 dark:text-amber-400">نکات و محدودیت‌ها:</div>
                <ul className="space-y-1 text-[var(--ink-2)]">
                  {m.cons.map((c) => (
                    <li key={c}>• {c}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] p-3 text-[11.5px] space-y-1">
              <div className="font-extrabold text-[var(--ink)] flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5" />
                <span>نرم‌افزارها / ابزارهای استاندارد:</span>
              </div>
              {m.apps.map((a) => (
                <div key={a} className="text-[var(--ink-2)]">
                  – {a}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Iranian Portals Matrix */}
      <div className="jk-card p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-black text-[var(--ink)]">
          <Landmark className="w-4 h-4" />
          <span>وضعیت دسترسی سامانه‌های پرکاربرد ایران از داخل عراق</span>
        </div>

        <div className="divide-y divide-[var(--line-soft)] rounded-[var(--r)] border border-[var(--edge)]">
          {PORTALS.map((p) => (
            <div key={p.name} className="p-3.5 grid grid-cols-1 md:grid-cols-12 gap-2 text-xs">
              <div className="md:col-span-4 font-black text-[var(--ink)]">{p.name}</div>
              <div className="md:col-span-3 font-extrabold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 shrink-0" />
                <span>{p.needIranIp}</span>
              </div>
              <div className="md:col-span-5 text-[var(--ink-2)] space-y-1">
                <div>
                  <strong>رمز یک‌بارمصرف:</strong> {p.otpNote}
                </div>
                <div>
                  <strong>نکته عملی:</strong> {p.tip}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Security Checklist + Safe Official Store Links */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 jk-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-[var(--ink)] flex items-center gap-2">
              <Lock className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span>چک‌لیست امنیتی پیش از عملیات بانکی از عراق</span>
            </h3>
            <span className="text-xs font-extrabold text-[var(--ink-3)]">
              {completedCount} از {SECURITY_CHECKLIST.length}
            </span>
          </div>

          <ul className="space-y-2">
            {SECURITY_CHECKLIST.map((item, i) => (
              <li key={item}>
                <label
                  className={`flex items-start gap-2.5 rounded-lg border p-2.5 text-xs leading-relaxed cursor-pointer ${
                    checked[i]
                      ? 'border-emerald-500/40 bg-emerald-500/10 line-through opacity-75'
                      : 'border-[var(--edge)] bg-[var(--paper-2)]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(checked[i])}
                    onChange={() => setChecked((prev) => ({ ...prev, [i]: !prev[i] }))}
                    className="mt-0.5 size-4 shrink-0 accent-emerald-600"
                  />
                  <span className="font-semibold text-[var(--ink)]">{item}</span>
                </label>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-5 jk-card p-5 space-y-3">
          <h3 className="text-sm font-black text-[var(--ink)] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" />
            <span>پیوند رسمی کلاینت‌های استاندارد (بدون بدافزار)</span>
          </h3>
          <p className="text-xs text-[var(--ink-2)] leading-relaxed">
            همیشه نرم‌افزارهای اتصال شبکه را فقط از وب‌سایت رسمی یا فروشگاه اصلی (Google Play / App Store) نصب کنید:
          </p>
          <div className="space-y-2">
            {[
              { title: 'WireGuard (سایت رسمی)', url: 'https://www.wireguard.com/install/' },
              { title: 'OpenVPN Connect (سایت رسمی)', url: 'https://openvpn.net/client/' },
              { title: 'بررسی آی‌پی فعلی شما (ipinfo.io)', url: 'https://ipinfo.io/' },
              { title: 'سامانه میخک وزارت خارجه', url: 'https://mikhak.mfa.gov.ir/' },
            ].map((link) => (
              <a
                key={link.url}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] px-3 py-2.5 text-xs font-extrabold text-[var(--ink)] hover:bg-[var(--surface)]"
              >
                <span>{link.title}</span>
                <ExternalLink className="w-3.5 h-3.5 text-[var(--ink-3)]" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
