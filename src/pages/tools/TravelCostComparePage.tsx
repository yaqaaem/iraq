import React, { useMemo, useState } from 'react';
import { BookOpen, Bus, Copy, Plane } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import { compareLandVsAirTravel } from '../../lib/iraqV4Extras';
import { formatFaNumber, parseLocalizedNumber } from '../../lib/text';
import type { LoadedDataset, ManualRates } from '../../types/data';

interface TravelCostComparePageProps {
  dataset: LoadedDataset;
  manualRates: ManualRates;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onBack: () => void;
}

const fmtToman = (n: number) => `${formatFaNumber(Math.round(n), 0)} تومان`;

export const TravelCostComparePage: React.FC<TravelCostComparePageProps> = ({
  dataset,
  manualRates,
  isBookmarked,
  onToggleBookmark,
  onBack,
}) => {
  const { showToast } = useToast();
  const fileIqd = dataset.rates?.records.find((r) => r.currency === 'IQD')?.tomanPerUnit ?? null;
  const iqdToman = manualRates.iqdToman ?? fileIqd;

  const [passengersStr, setPassengersStr] = useState('1');
  const [airTicketStr, setAirTicketStr] = useState('9500000');
  const [airTransferIqdStr, setAirTransferIqdStr] = useState('15000');
  const [freeKgStr, setFreeKgStr] = useState('20');
  const [totalKgStr, setTotalKgStr] = useState('32');
  const [excessFeeStr, setExcessFeeStr] = useState('250000');

  const [landIranStr, setLandIranStr] = useState('1200000');
  const [landBorderStr, setLandBorderStr] = useState('520000');
  const [landIraqIqdStr, setLandIraqIqdStr] = useState('20000');
  const [landMealsStr, setLandMealsStr] = useState('450000');

  const result = useMemo(
    () =>
      compareLandVsAirTravel({
        passengers: parseLocalizedNumber(passengersStr) ?? 1,
        airTicketOneWayToman: parseLocalizedNumber(airTicketStr) ?? 0,
        airTransferIqd: parseLocalizedNumber(airTransferIqdStr) ?? 0,
        freeBaggageKgPerPerson: parseLocalizedNumber(freeKgStr) ?? 20,
        totalLuggageKg: parseLocalizedNumber(totalKgStr) ?? 0,
        excessFeePerKgToman: parseLocalizedNumber(excessFeeStr) ?? 0,
        landIranLegToman: parseLocalizedNumber(landIranStr) ?? 0,
        landBorderFeeToman: parseLocalizedNumber(landBorderStr) ?? 0,
        landIraqLegIqd: parseLocalizedNumber(landIraqIqdStr) ?? 0,
        landMealsToman: parseLocalizedNumber(landMealsStr) ?? 0,
        iqdToman,
      }),
    [
      passengersStr,
      airTicketStr,
      airTransferIqdStr,
      freeKgStr,
      totalKgStr,
      excessFeeStr,
      landIranStr,
      landBorderStr,
      landIraqIqdStr,
      landMealsStr,
      iqdToman,
    ]
  );

  const copySummary = async () => {
    const lines = [
      `مقایسه هزینه سفر زمینی و هوایی ایران ↔ نجف — عراقیار`,
      `جمع سفر هوایی (با ${formatFaNumber(result.airExcessKg)} کیلو اضافه‌بار): ${fmtToman(result.airTotalToman)}`,
      `جمع سفر زمینی: ${fmtToman(result.landTotalToman)}`,
      `اختلاف: ${fmtToman(Math.abs(result.diffToman))} به نفع ${result.cheaperMode === 'land' ? 'سفر زمینی' : 'سفر هوایی'}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      showToast('گزارش مقایسه سفر کپی شد');
    } catch {
      showToast('امکان کپی خودکار نیست');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="مقایسه هزینه سفر زمینی و هوایی + اضافه‌بار کتاب"
        subtitle="مقایسه هزینه‌های واردشده مسیر زمینی و هوایی با احتساب اضافه‌بار. مبالغ اولیه نمونه‌اند؛ نرخ بلیت، عوارض، بار و کرایه واقعی را از فروشنده و مرجع رسمی وارد کنید."
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      {/* Verdict Summary Banner */}
      <div
        className={`jk-card p-5 border-2 flex flex-wrap items-center justify-between gap-4 ${
          result.cheaperMode === 'land'
            ? 'border-emerald-600 bg-emerald-500/10'
            : result.cheaperMode === 'air'
              ? 'border-sky-600 bg-sky-500/10'
              : 'border-[var(--edge)]'
        }`}
      >
        <div className="space-y-1">
          <div className="text-base font-black text-[var(--ink)]">
            {result.cheaperMode === 'land'
              ? `سفر زمینی ${fmtToman(Math.abs(result.diffToman))} ارزان‌تر است`
              : result.cheaperMode === 'air'
                ? `سفر هوایی ${fmtToman(Math.abs(result.diffToman))} ارزان‌تر است`
                : 'هزینه هر دو روش تقریباً برابر است'}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold text-[var(--ink-2)] tabular-nums">
            <span>هوایی: {fmtToman(result.airTotalToman)}</span>
            <span>·</span>
            <span>زمینی: {fmtToman(result.landTotalToman)}</span>
            {result.airExcessKg > 0 && (
              <>
                <span>·</span>
                <span className="text-amber-700 dark:text-amber-400">
                  اضافه‌بار پرواز: {formatFaNumber(result.airExcessKg)} کیلو ({fmtToman(result.airExcessCostToman)})
                </span>
              </>
            )}
          </div>
        </div>
        <button type="button" onClick={copySummary} className="jk-btn !min-h-[36px] !text-xs">
          <Copy className="w-3.5 h-3.5" />
          <span>کپی مقایسه</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Air Travel Card */}
        <div className="jk-card p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[var(--ink)] flex items-center gap-2">
              <Plane className="w-4 h-4" />
              <span>مسیر هوایی (پرواز نجف)</span>
            </h2>
            <span className="text-xs font-black tabular-nums">{fmtToman(result.airTotalToman)}</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-extrabold mb-1">تعداد نفرات</label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={passengersStr}
                onChange={(e) => setPassengersStr(e.target.value)}
                className="jk-field w-full min-h-[40px] px-3 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">قیمت بلیط یک‌طرفه (تومان)</label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={airTicketStr}
                onChange={(e) => setAirTicketStr(e.target.value)}
                className="jk-field w-full min-h-[40px] px-3 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">تاکسی فرودگاه نجف (دینار)</label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={airTransferIqdStr}
                onChange={(e) => setAirTransferIqdStr(e.target.value)}
                className="jk-field w-full min-h-[40px] px-3 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">بار مجاز هر نفر (کیلو)</label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={freeKgStr}
                onChange={(e) => setFreeKgStr(e.target.value)}
                className="jk-field w-full min-h-[40px] px-3 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1 flex items-center gap-1">
                <BookOpen className="w-3.5 h-3.5" />
                <span>کل وزن بار و کتاب‌ها (کیلو)</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={totalKgStr}
                onChange={(e) => setTotalKgStr(e.target.value)}
                className="jk-field w-full min-h-[40px] px-3 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">جریمه هر کیلو اضافه‌بار (تومان)</label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={excessFeeStr}
                onChange={(e) => setExcessFeeStr(e.target.value)}
                className="jk-field w-full min-h-[40px] px-3 text-sm font-bold"
              />
            </div>
          </div>

          {result.airTotalIqd && (
            <div className="text-xs text-[var(--ink-2)] tabular-nums">
              معادل دینار کل سفر هوایی: <strong>{formatFaNumber(Math.round(result.airTotalIqd), 0)} دینار</strong>
            </div>
          )}
        </div>

        {/* Land Travel Card */}
        <div className="jk-card p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[var(--ink)] flex items-center gap-2">
              <Bus className="w-4 h-4" />
              <span>مسیر زمینی (مرز مهران / شلمچه / خسروی)</span>
            </h2>
            <span className="text-xs font-black tabular-nums">{fmtToman(result.landTotalToman)}</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-extrabold mb-1">اتوبوس/سواری تا مرز (تومان/نفر)</label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={landIranStr}
                onChange={(e) => setLandIranStr(e.target.value)}
                className="jk-field w-full min-h-[40px] px-3 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">عوارض خروج و خدمات مرز (تومان)</label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={landBorderStr}
                onChange={(e) => setLandBorderStr(e.target.value)}
                className="jk-field w-full min-h-[40px] px-3 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">ون/سواری از مرز تا نجف (دینار/نفر)</label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={landIraqIqdStr}
                onChange={(e) => setLandIraqIqdStr(e.target.value)}
                className="jk-field w-full min-h-[40px] px-3 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">خوراک و توقف مسیر (تومان/نفر)</label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={landMealsStr}
                onChange={(e) => setLandMealsStr(e.target.value)}
                className="jk-field w-full min-h-[40px] px-3 text-sm font-bold"
              />
            </div>
          </div>

          {result.landTotalIqd && (
            <div className="text-xs text-[var(--ink-2)] tabular-nums">
              معادل دینار کل سفر زمینی: <strong>{formatFaNumber(Math.round(result.landTotalIqd), 0)} دینار</strong>
            </div>
          )}

          <p className="text-[11px] text-[var(--ink-3)] leading-relaxed">
            نکته طلاب: در سفر زمینی معمولاً حمل کارتن کتاب بسیار ارزان‌تر از جریمه اضافه‌بار فرودگاه تمام می‌شود، اما زمان مسیر (۱۰ تا ۱۸ ساعت) را نیز در تصمیم لحاظ کنید.
          </p>
        </div>
      </div>
    </div>
  );
};
