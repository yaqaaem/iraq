import React, { useMemo, useState } from 'react';
import { AlertTriangle, Car, CheckCircle2, Copy, ShieldAlert } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import { estimateCarCabotage, type CabotageDirection } from '../../lib/iraqV4Extras';
import { formatFaNumber, parseLocalizedNumber } from '../../lib/text';
import type { LoadedDataset, ManualRates } from '../../types/data';

interface CabotagePageProps {
  dataset: LoadedDataset;
  manualRates: ManualRates;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onBack: () => void;
}

const fmtToman = (n: number) => `${formatFaNumber(Math.round(n), 0)} تومان`;

const CHECKLIST_IR_TO_IQ = [
  'سند مالکیت خودرو (برگ سبز) + کارت خودرو به نام راننده (یا وکالت‌نامه رسمی محضری با حق خروج از کشور)',
  'گذرنامه معتبر با حداقل ۶ ماه اعتبار و ویزا/اقامت معتبر عراق',
  'مراجعه به گمرک مرکز استان (یا مرز) برای دریافت پروانه خروج موقت (کاپوتاژ یک‌ساله)',
  'مراجعه به کانون جهانگردی و اتومبیل‌رانی برای پلاک ترانزیت، دفترچه مالکیت، برچسب IR و گواهینامه بین‌المللی',
  'استعلام وضعیت روز مرز (مهران، شلمچه، خسروی، باشماق) پیش از حرکت برای کارنه دوپاساژ یا مجوز موقت عراقی',
  'تهیه بیمه شخص ثالث عراقی در نقطه مرزی و بررسی عدم محدودیت تردد خودروهای شخصی در ایام اربعین',
];

const CHECKLIST_IQ_TO_IR = [
  'سنویه (کارت مالکیت خودرو عراقی) به نام راننده + گذرنامه و اقامت معتبر در عراق (حداقل شرط اقامت را از گمرک ایران استعلام کنید)',
  'دریافت دفترچه تردد بین‌المللی (تریپتیک / کارنه دوپاساژ) از باشگاه اتومبیل‌رانی عراق (نادي السيارات العراقي)',
  'بررسی مجاز بودن خودرو برای ورود موقت به ایران (محدودیت خودروهای آمریکایی، حجم موتور بالای ۲۵۰۰ سی‌سی و سال ساخت)',
  'تنظیم اظهارنامه ورود موقت و دریافت پلاک گذر موقت ایران در گمرک ورودی (مهران، شلمچه، خسروی و ...)',
  'خرید اجباری بیمه شخص ثالث معتبر در خاک ایران برای کل مدت اقامت',
  'رعایت دقیق مهلت خروج خودرو (حداکثر معمولاً ۳ ماه) و تسویه مابه‌التفاوت سوخت هنگام خروج از مرز',
];

export const CabotagePage: React.FC<CabotagePageProps> = ({
  dataset,
  manualRates,
  isBookmarked,
  onToggleBookmark,
  onBack,
}) => {
  const { showToast } = useToast();
  const fileIqd = dataset.rates?.records.find((r) => r.currency === 'IQD')?.tomanPerUnit ?? null;
  const fileUsd = dataset.rates?.records.find((r) => r.currency === 'USD')?.tomanPerUnit ?? null;
  const iqdToman = manualRates.iqdToman ?? fileIqd;
  const usdToman = manualRates.usdToman ?? fileUsd;

  const [direction, setDirection] = useState<CabotageDirection>('ir_to_iq');
  const [stayDaysStr, setStayDaysStr] = useState('30');
  const [vehicleValueStr, setVehicleValueStr] = useState('12000');
  const [includeInternationalLicense, setIncludeInternationalLicense] = useState(true);
  const [includeTransitPlate, setIncludeTransitPlate] = useState(true);
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});

  const stayDays = parseLocalizedNumber(stayDaysStr) ?? 30;
  const vehicleValueUsd = parseLocalizedNumber(vehicleValueStr) ?? 12000;

  const result = useMemo(
    () =>
      estimateCarCabotage({
        direction,
        vehicleValueUsd,
        stayDays,
        iqdToman,
        usdToman,
        includeInternationalLicense,
        includeTransitPlate,
      }),
    [direction, vehicleValueUsd, stayDays, iqdToman, usdToman, includeInternationalLicense, includeTransitPlate]
  );

  const checklist = direction === 'ir_to_iq' ? CHECKLIST_IR_TO_IQ : CHECKLIST_IQ_TO_IR;

  const copyReport = async () => {
    const title =
      direction === 'ir_to_iq'
        ? 'برآورد کاپوتاژ خودروی ایرانی به عراق'
        : 'برآورد ورود موقت خودروی عراقی به ایران';
    const lines = [
      `${title} — عراقیار`,
      `مدت تردد: ${formatFaNumber(stayDays)} روز`,
      ...result.rows.map((r) => `• ${r.label}: ${fmtToman(r.toman)}`),
      `جمع هزینه‌های غیرقابل‌بازگشت: ${fmtToman(result.totalNonRefundableToman)}`,
      result.totalNonRefundableIqd
        ? `معادل دینار: ${formatFaNumber(Math.round(result.totalNonRefundableIqd), 0)} دینار`
        : '',
      result.totalNonRefundableUsd
        ? `معادل دلار: ${formatFaNumber(result.totalNonRefundableUsd, 0)} دلار`
        : '',
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      showToast('گزارش برآورد کاپوتاژ کپی شد');
    } catch {
      showToast('امکان کپی خودکار نیست');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="محاسبه‌گر و راهنمای کاپوتاژ خودرو (ایران ↔ عراق)"
        subtitle="برآورد هزینه‌ها، مدارک و چک‌لیست ورود خودروی ایرانی به عراق و ورود موقت خودروی پلاک عراق به ایران بر پایه نرخ روز rates.json"
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      {/* Direction Selector */}
      <div className="jk-card p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => setDirection('ir_to_iq')}
          className={`flex items-center justify-center gap-2 rounded-lg border-2 py-3 px-4 text-xs sm:text-sm font-black transition cursor-pointer ${
            direction === 'ir_to_iq'
              ? 'border-[var(--edge-strong)] bg-[var(--yellow)] text-[#111] shadow-[var(--sh-sm)]'
              : 'border-[var(--edge)] bg-[var(--surface)] text-[var(--ink-2)] hover:text-[var(--ink)]'
          }`}
        >
          <Car className="w-4 h-4" />
          <span>ورود خودروی پلاک ایران به عراق (کاپوتاژ)</span>
        </button>

        <button
          type="button"
          onClick={() => setDirection('iq_to_ir')}
          className={`flex items-center justify-center gap-2 rounded-lg border-2 py-3 px-4 text-xs sm:text-sm font-black transition cursor-pointer ${
            direction === 'iq_to_ir'
              ? 'border-[var(--edge-strong)] bg-[var(--mint)] text-[#111] shadow-[var(--sh-sm)]'
              : 'border-[var(--edge)] bg-[var(--surface)] text-[var(--ink-2)] hover:text-[var(--ink)]'
          }`}
        >
          <Car className="w-4 h-4" />
          <span>ورود خودروی پلاک عراق به ایران (گذر موقت)</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Inputs */}
        <div className="lg:col-span-5 jk-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[var(--ink)]">پارامترهای محاسبه</h2>
            <span className="text-[11px] font-bold text-[var(--ink-3)]">
              دلار مبنا: {usdToman ? formatFaNumber(usdToman, 0) : '—'} ت
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-extrabold mb-1">مدت اقامت خودرو (روز)</label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={stayDaysStr}
                onChange={(e) => setStayDaysStr(e.target.value)}
                className="jk-field w-full min-h-[42px] px-3 text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold mb-1">ارزش تقریبی خودرو (دلار)</label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={vehicleValueStr}
                onChange={(e) => setVehicleValueStr(e.target.value)}
                className="jk-field w-full min-h-[42px] px-3 text-sm font-bold"
              />
            </div>
          </div>

          {direction === 'ir_to_iq' && (
            <div className="space-y-2.5 pt-1">
              <label className="flex items-center gap-2.5 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeTransitPlate}
                  onChange={(e) => setIncludeTransitPlate(e.target.checked)}
                  className="size-4 accent-[var(--ink)]"
                />
                <span>نیاز به صدور پلاک ترانزیت و دفترچه مالکیت (بار اول)</span>
              </label>

              <label className="flex items-center gap-2.5 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeInternationalLicense}
                  onChange={(e) => setIncludeInternationalLicense(e.target.checked)}
                  className="size-4 accent-[var(--ink)]"
                />
                <span>نیاز به صدور گواهینامه رانندگی بین‌المللی یک‌ساله</span>
              </label>
            </div>
          )}

          {result.stayExceedsLimit && (
            <div className="rounded-lg border border-amber-500/50 bg-amber-500/15 p-3 text-xs font-bold text-[var(--ink)] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
              <span>
                مدت انتخابی بیش از سقف متداول <strong>{formatFaNumber(result.maxAllowedDays)} روز</strong> است. برای ماندگاری بیشتر، تمدید رسمی گمرکی پیش از انقضا ضروری است وگرنه مشمول جریمه سنگین یا قاچاق می‌شود.
              </span>
            </div>
          )}

          <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-3.5 text-xs text-[var(--ink-2)] leading-6 space-y-1.5">
            <div className="flex items-center gap-1.5 font-extrabold text-[var(--ink)]">
              <ShieldAlert className="w-4 h-4 text-amber-600" />
              <span>ضمانت‌نامه / ودیعه قابل بازگشت</span>
            </div>
            <p>{result.refundableGuaranteeNote}</p>
          </div>
        </div>

        {/* Breakdown & Totals */}
        <div className="lg:col-span-7 space-y-4">
          <div className="jk-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-black text-[var(--ink)]">ریز برآورد هزینه‌های تردد مرزی</h2>
              <button type="button" onClick={copyReport} className="jk-btn !min-h-[34px] !px-3 !text-xs">
                <Copy className="w-3.5 h-3.5" />
                <span>کپی برآورد</span>
              </button>
            </div>

            <div className="divide-y divide-[var(--line-soft)] rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)]">
              {result.rows.map((row) => (
                <div key={row.label} className="p-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-[var(--ink)]">{row.label}</div>
                    <div className="text-[11px] text-[var(--ink-2)]">{row.note}</div>
                  </div>
                  <div className="text-xs sm:text-sm font-black text-[var(--ink)] tabular-nums whitespace-nowrap">
                    {fmtToman(row.toman)}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-[var(--r)] border-2 border-[var(--edge-strong)] bg-[var(--yellow)]/35 p-3">
                <div className="text-[11px] font-bold text-[var(--ink)]/80">جمع کل تقریبی (تومان)</div>
                <div className="mt-1 text-base font-black text-[var(--ink)] tabular-nums">
                  {fmtToman(result.totalNonRefundableToman)}
                </div>
              </div>
              <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-3">
                <div className="text-[11px] font-bold text-[var(--ink-2)]">معادل دینار عراق</div>
                <div className="mt-1 text-base font-black text-[var(--ink)] tabular-nums">
                  {result.totalNonRefundableIqd
                    ? `${formatFaNumber(Math.round(result.totalNonRefundableIqd), 0)} دینار`
                    : '—'}
                </div>
              </div>
              <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-3">
                <div className="text-[11px] font-bold text-[var(--ink-2)]">معادل دلار</div>
                <div className="mt-1 text-base font-black text-[var(--ink)] tabular-nums">
                  {result.totalNonRefundableUsd
                    ? `${formatFaNumber(Math.round(result.totalNonRefundableUsd), 0)} دلار`
                    : '—'}
                </div>
              </div>
            </div>

            <p className="text-[11px] text-[var(--ink-3)] leading-relaxed">
              * ارقام فوق برآورد کاربردی برای برنامه‌ریزی سفر است. تعرفه‌های مرزی عراق و کانون جهانگردی ممکن است بدون اطلاع قبلی تغییر کنند؛ پیش از حرکت حتماً از مرز انتخابی استعلام روز بگیرید.
            </p>
          </div>

          {/* Interactive Step-by-Step Checklist */}
          <div className="jk-card p-5 space-y-3">
            <h3 className="text-sm font-black text-[var(--ink)] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span>
                چک‌لیست گام‌به‌گام{' '}
                {direction === 'ir_to_iq' ? 'بردن خودروی ایرانی به عراق' : 'آوردن خودروی عراقی به ایران'}
              </span>
            </h3>
            <ul className="space-y-2">
              {checklist.map((step, idx) => {
                const key = `${direction}-${idx}`;
                const done = Boolean(checkedSteps[key]);
                return (
                  <li key={key}>
                    <label
                      className={`flex items-start gap-2.5 rounded-lg border p-2.5 text-xs leading-relaxed cursor-pointer transition ${
                        done
                          ? 'border-emerald-500/40 bg-emerald-500/10 line-through opacity-75'
                          : 'border-[var(--edge)] bg-[var(--paper-2)] hover:bg-[var(--surface)]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={done}
                        onChange={() => setCheckedSteps((prev) => ({ ...prev, [key]: !prev[key] }))}
                        className="mt-0.5 size-4 shrink-0 accent-emerald-600"
                      />
                      <span className="font-semibold text-[var(--ink)]">{step}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
