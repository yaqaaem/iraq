import React, { useEffect, useMemo, useState } from 'react';
import { Calculator, CalendarPlus, Copy, Scale, Wallet } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import { buildOccasionIcs } from '../../lib/iraqV3Extras';
import { calculateFitrah, calculateMultiCurrencyKhums } from '../../lib/iraqV4Extras';
import { formatFaNumber, parseLocalizedNumber } from '../../lib/text';
import type { LoadedDataset, ManualRates } from '../../types/data';

interface ShariaFinancePageProps {
  dataset: LoadedDataset;
  manualRates: ManualRates;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onBack: () => void;
}

const KHUMS_STORAGE_KEY = 'iraqyar_khums_ledger_v1';
const fmtToman = (n: number) => `${formatFaNumber(Math.round(n), 0)} تومان`;

export const ShariaFinancePage: React.FC<ShariaFinancePageProps> = ({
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

  const [tab, setTab] = useState<'fitrah' | 'khums'>('fitrah');

  // Fitrah state
  const [peopleStr, setPeopleStr] = useState('4');
  const [staplePriceStr, setStaplePriceStr] = useState('1500');
  const [fitrahCurrency, setFitrahCurrency] = useState<'IQD' | 'TOMAN'>('IQD');

  // Khums state (persisted locally on user's device only)
  const [khumsDate, setKhumsDate] = useState('۱ محرم');
  const [khumsReminderIso, setKhumsReminderIso] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  });
  const [cashIqdStr, setCashIqdStr] = useState('500000');
  const [cashTomanStr, setCashTomanStr] = useState('15000000');
  const [cashUsdStr, setCashUsdStr] = useState('200');
  const [unusedGoodsStr, setUnusedGoodsStr] = useState('0');
  const [debtsStr, setDebtsStr] = useState('0');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KHUMS_STORAGE_KEY);
      if (saved) {
        const p = JSON.parse(saved) as Record<string, string>;
        if (p.khumsDate) setKhumsDate(p.khumsDate);
        if (p.cashIqdStr !== undefined) setCashIqdStr(p.cashIqdStr);
        if (p.cashTomanStr !== undefined) setCashTomanStr(p.cashTomanStr);
        if (p.cashUsdStr !== undefined) setCashUsdStr(p.cashUsdStr);
        if (p.unusedGoodsStr !== undefined) setUnusedGoodsStr(p.unusedGoodsStr);
        if (p.debtsStr !== undefined) setDebtsStr(p.debtsStr);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        KHUMS_STORAGE_KEY,
        JSON.stringify({ khumsDate, cashIqdStr, cashTomanStr, cashUsdStr, unusedGoodsStr, debtsStr })
      );
    } catch {
      // ignore
    }
  }, [khumsDate, cashIqdStr, cashTomanStr, cashUsdStr, unusedGoodsStr, debtsStr]);

  const fitrahResult = useMemo(
    () =>
      calculateFitrah({
        peopleCount: parseLocalizedNumber(peopleStr) ?? 1,
        staplePricePerKg: parseLocalizedNumber(staplePriceStr) ?? 0,
        currency: fitrahCurrency,
        iqdToman,
      }),
    [peopleStr, staplePriceStr, fitrahCurrency, iqdToman]
  );

  const khumsResult = useMemo(
    () =>
      calculateMultiCurrencyKhums({
        cashIqd: parseLocalizedNumber(cashIqdStr) ?? 0,
        cashToman: parseLocalizedNumber(cashTomanStr) ?? 0,
        cashUsd: parseLocalizedNumber(cashUsdStr) ?? 0,
        unusedGoodsToman: parseLocalizedNumber(unusedGoodsStr) ?? 0,
        deductibleDebtsToman: parseLocalizedNumber(debtsStr) ?? 0,
        iqdToman,
        usdToman,
      }),
    [cashIqdStr, cashTomanStr, cashUsdStr, unusedGoodsStr, debtsStr, iqdToman, usdToman]
  );

  const copySummary = async () => {
    const text =
      tab === 'fitrah'
        ? `برآورد زکات فطره (${formatFaNumber(parseLocalizedNumber(peopleStr) ?? 1)} نفر، معادل ${formatFaNumber(fitrahResult.totalKg)} کیلوگرم قوت غالب):\n• دینار: ${fitrahResult.totalIqd ? formatFaNumber(Math.round(fitrahResult.totalIqd), 0) : '—'}\n• تومان: ${fitrahResult.totalToman ? fmtToman(fitrahResult.totalToman) : '—'}`
        : `دفترچه سال خمسی (${khumsDate}) — عراقیار:\n• جمع دارایی مشمول: ${fmtToman(khumsResult.grossAssetsToman)}\n• مازاد خالص: ${fmtToman(khumsResult.netSurplusToman)}\n• برآورد حسابی ۲۰٪ (نه تعیین تکلیف شرعی): ${fmtToman(khumsResult.khumsDueToman)}${khumsResult.khumsDueIqd ? ` (${formatFaNumber(Math.round(khumsResult.khumsDueIqd), 0)} دینار)` : ''}`;
    try {
      await navigator.clipboard.writeText(text);
      showToast('خلاصه محاسبه کپی شد');
    } catch {
      showToast('امکان کپی خودکار نیست');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="برآورد فطریه، کفاره و دفترچه سال خمسی چندارزی"
        subtitle="محاسبه کمکی زکات فطره و جمع‌بندی دارایی‌های دیناری، تومانی و دلاری سال خمسی کاملاً محلی روی دستگاه شما"
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      <div className="jk-card p-2.5 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setTab('fitrah')}
          className={`flex items-center justify-center gap-2 rounded-lg border py-2.5 text-xs sm:text-sm font-black cursor-pointer transition-colors ${
            tab === 'fitrah'
              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'border-[var(--edge)] bg-[var(--surface)] text-[var(--ink-2)]'
          }`}
        >
          <Scale className="w-4 h-4" />
          <span>زکات فطره و کفاره</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('khums')}
          className={`flex items-center justify-center gap-2 rounded-lg border py-2.5 text-xs sm:text-sm font-black cursor-pointer transition-colors ${
            tab === 'khums'
              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'border-[var(--edge)] bg-[var(--surface)] text-[var(--ink-2)]'
          }`}
        >
          <Wallet className="w-4 h-4" />
          <span>دفترچه سال خمسی چندارزی</span>
        </button>
      </div>

      {tab === 'fitrah' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 jk-card p-5 space-y-4">
            <h2 className="text-sm font-black text-[var(--ink)] flex items-center gap-2">
              <Calculator className="w-4 h-4" />
              <span>ورودی محاسبه فطریه (هر نفر ≈ ۳ کیلوگرم)</span>
            </h2>
            <div>
              <label className="block text-xs font-extrabold mb-1">تعداد افرادی که پرداخت فطریه آنان طبق فتوای مرجع بر عهده شماست</label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={peopleStr}
                onChange={(e) => setPeopleStr(e.target.value)}
                className="jk-field w-full min-h-[42px] px-3 text-sm font-bold"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-xs font-extrabold mb-1">قیمت هر کیلو قوت غالب (گندم / برنج)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={staplePriceStr}
                  onChange={(e) => setStaplePriceStr(e.target.value)}
                  className="jk-field w-full min-h-[42px] px-3 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold mb-1">ارز</label>
                <select
                  value={fitrahCurrency}
                  onChange={(e) => setFitrahCurrency(e.target.value as 'IQD' | 'TOMAN')}
                  className="jk-field w-full min-h-[42px] px-2 text-xs font-bold"
                >
                  <option value="IQD">دینار عراق</option>
                  <option value="TOMAN">تومان</option>
                </select>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setFitrahCurrency('IQD');
                  setStaplePriceStr('1500');
                }}
                className="jk-chip !text-[11px]"
              >
                نمونه فرضی گندم (۱۵۰۰ دینار)
              </button>
              <button
                type="button"
                onClick={() => {
                  setFitrahCurrency('IQD');
                  setStaplePriceStr('2500');
                }}
                className="jk-chip !text-[11px]"
              >
                نمونه فرضی برنج (۲۵۰۰ دینار)
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 jk-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-[var(--ink)]">نتیجه برآورد فطریه</h2>
              <button type="button" onClick={copySummary} className="jk-btn !min-h-[34px] !text-xs">
                <Copy className="w-3.5 h-3.5" />
                <span>کپی خلاصه</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-3.5">
                <div className="text-[11px] font-bold text-[var(--ink-2)]">وزن کل (۳ کیلو / نفر)</div>
                <div className="mt-1 text-lg font-black tabular-nums">
                  {formatFaNumber(fitrahResult.totalKg)} کیلوگرم
                </div>
              </div>
              <div className="rounded-[var(--r)] border-2 border-[var(--edge-strong)] bg-[var(--yellow)]/35 p-3.5">
                <div className="text-[11px] font-bold text-[var(--ink)]/80">مبلغ به دینار عراق</div>
                <div className="mt-1 text-lg font-black tabular-nums">
                  {fitrahResult.totalIqd ? `${formatFaNumber(Math.round(fitrahResult.totalIqd), 0)} دینار` : '—'}
                </div>
              </div>
              <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-3.5">
                <div className="text-[11px] font-bold text-[var(--ink-2)]">معادل تومانی (نرخ روز)</div>
                <div className="mt-1 text-lg font-black tabular-nums">
                  {fitrahResult.totalToman ? fmtToman(fitrahResult.totalToman) : '—'}
                </div>
              </div>
            </div>
            <p className="text-xs text-[var(--ink-2)] leading-6">
              توجه فقهی: مبنای این ابزار کمکی، تقریر رایج «۱ صاع ≈ ۳ کیلوگرم» است؛ برای مبلغ نهایی سالانه در نجف و ایران، اطلاعیه رسمی دفتر مرجع تقلید خود را ملاک قرار دهید. یک مُد (حدود ۷۵۰ گرم طعام) در برخی موارد فدیه و کفاره تأخیر مطرح است، نه هر روزه فوت‌شده غیرعمدی. کفاره افطار عمدی عنوان و حکم جداگانه دارد. برآورد هزینه طعام به معنای ادای تکلیف نیست؛ حکم قضا، مستحق و شیوه پرداخت را از دفتر مرجع خود بپرسید.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 jk-card p-5 space-y-3.5">
            <h2 className="text-sm font-black text-[var(--ink)]">دارایی‌های پایان سال خمسی (ذخیره کاملاً محلی)</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-extrabold mb-1">تاریخ سال خمسی شما</label>
                <input
                  type="text"
                  value={khumsDate}
                  onChange={(e) => setKhumsDate(e.target.value)}
                  className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold mb-1">موجودی نقدی دینار عراق</label>
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={cashIqdStr}
                  onChange={(e) => setCashIqdStr(e.target.value)}
                  className="jk-field w-full min-h-[40px] px-3 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold mb-1">موجودی نقدی/بانکی ایران (تومان)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={cashTomanStr}
                  onChange={(e) => setCashTomanStr(e.target.value)}
                  className="jk-field w-full min-h-[40px] px-3 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold mb-1">موجودی دلار (USD)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={cashUsdStr}
                  onChange={(e) => setCashUsdStr(e.target.value)}
                  className="jk-field w-full min-h-[40px] px-3 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold mb-1">ارزش اجناس استفاده‌نشده (تومان)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={unusedGoodsStr}
                  onChange={(e) => setUnusedGoodsStr(e.target.value)}
                  className="jk-field w-full min-h-[40px] px-3 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold mb-1">بدهی‌های قابل کسر مؤونه (تومان)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={debtsStr}
                  onChange={(e) => setDebtsStr(e.target.value)}
                  className="jk-field w-full min-h-[40px] px-3 text-sm font-bold"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 jk-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-black text-[var(--ink)]">جمع‌بندی سال خمسی ({khumsDate})</h2>
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={copySummary} className="jk-btn !min-h-[34px] !text-xs">
                  <Copy className="w-3.5 h-3.5" />
                  <span>کپی گزارش</span>
                </button>
              </div>
            </div>

            <div className="rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] p-3 flex flex-wrap items-end gap-2">
              <div className="flex-1 min-w-[150px]">
                <label className="block text-[11px] font-bold mb-1">تاریخ یادآور تقویم گوشی برای سال خمسی (.ics)</label>
                <input
                  type="date"
                  dir="ltr"
                  value={khumsReminderIso}
                  onChange={(e) => setKhumsReminderIso(e.target.value)}
                  className="jk-field w-full min-h-[36px] px-2.5 text-xs font-bold"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  const ics = buildOccasionIcs(
                    `یادآور سررسید سال خمسی (${khumsDate})`,
                    khumsReminderIso,
                    `یادآور ثبت‌شده در عراقیار — جمع دارایی: ${fmtToman(khumsResult.grossAssetsToman)}`
                  );
                  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'khums-reminder.ics';
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(url), 1000);
                  showToast('فایل یادآور تقویم سال خمسی دانلود شد.');
                }}
                className="jk-btn jk-btn-gold !min-h-[36px] !text-xs"
              >
                <CalendarPlus className="size-3.5" />
                <span>دانلود یادآور .ics</span>
              </button>
            </div>

            <div className="space-y-2.5 rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-4 text-xs">
              <div className="flex justify-between">
                <span className="font-bold text-[var(--ink-2)]">جمع ناخالص دارایی‌های ارزی و ریالی:</span>
                <span className="font-black tabular-nums">{fmtToman(khumsResult.grossAssetsToman)}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-bold text-[var(--ink-2)]">مازاد خالص پس از کسر بدهی مؤونه:</span>
                <span className="font-black tabular-nums">{fmtToman(khumsResult.netSurplusToman)}</span>
              </div>
              <div className="pt-2.5 border-t border-[var(--line-soft)] flex justify-between text-sm">
                <span className="font-black text-[var(--ink)]">برآورد حسابی یک‌پنجم (۲۰٪):</span>
                <span className="font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {fmtToman(khumsResult.khumsDueToman)}
                </span>
              </div>
              {khumsResult.khumsDueIqd && (
                <div className="flex justify-between text-xs text-[var(--ink-2)]">
                  <span>معادل به دینار عراق:</span>
                  <strong className="tabular-nums">
                    {formatFaNumber(Math.round(khumsResult.khumsDueIqd), 0)} دینار
                  </strong>
                </div>
              )}
              {khumsResult.khumsDueUsd && (
                <div className="flex justify-between text-xs text-[var(--ink-2)]">
                  <span>معادل به دلار:</span>
                  <strong className="tabular-nums">
                    {formatFaNumber(khumsResult.khumsDueUsd, 1)} دلار
                  </strong>
                </div>
              )}
            </div>

            <p className="text-[11.5px] text-[var(--ink-3)] leading-relaxed">
              اطلاعات مالی شما صرفاً در مرورگر خودتان نگهداری می‌شود و به هیچ سروری ارسال نمی‌گردد. پیش از ورود ارقام، شمول خمس و قابلیت کسر بدهی را طبق فتوای مرجع احراز کنید؛ همه دارایی‌ها و همه بدهی‌ها حکم یکسان ندارند. نتیجه صرفاً حساب ریاضی است.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
