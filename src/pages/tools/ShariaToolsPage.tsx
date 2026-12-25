import React, { useMemo, useState } from 'react';
import { Compass, Scale } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { convertFiqhWeight, type FiqhWeightUnit } from '../../lib/iraqExtras';
import { formatFaNumber, parseLocalizedNumber } from '../../lib/text';

interface ShariaToolsPageProps {
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onBack: () => void;
}

const WEIGHT_UNITS: { id: FiqhWeightUnit; label: string; note: string }[] = [
  { id: 'sharia_mithqal', label: 'مثقال شرعی (۱۸ نخود)', note: '≈ ۳٫۴۵۶ گرم · مبنای مهر، نصاب زکات و دیه' },
  { id: 'sayrafi_mithqal', label: 'مثقال صیرفی (۲۴ نخود)', note: '≈ ۴٫۶۰۸ گرم · مثقال متعارف بازار طلا' },
  { id: 'gram', label: 'گرم (g)', note: 'واحد وزنی استاندارد' },
  { id: 'mudd', label: 'مُدّ شرعی', note: '≈ ۷۵۰ گرم (کفاره روزه)' },
  { id: 'saa', label: 'صاع شرعی (۴ مُدّ)', note: '≈ ۳ کیلوگرم (زکات فطره)' },
];

const IRAQ_ROUTES = [
  { from: 'نجف اشرف', to: 'کربلای معلی', km: 78, shariaNote: 'بیش از ۸ فرسخ (≈۴۴ کم) · در صورت احراز شرایط، مسافت شرعی محقق است' },
  { from: 'نجف اشرف', to: 'مسجد کوفه و سهله', km: 10, shariaNote: 'کمتر از حد مسافت شرعی (داخل حومه پیوسته شهری)' },
  { from: 'نجف اشرف', to: 'بغداد / کاظمین', km: 165, shariaNote: 'بیش از مسافت شرعی' },
  { from: 'کربلای معلی', to: 'کاظمین', km: 112, shariaNote: 'بیش از مسافت شرعی' },
  { from: 'بغداد / کاظمین', to: 'سامرا', km: 122, shariaNote: 'بیش از مسافت شرعی' },
  { from: 'نجف اشرف', to: 'مرز مهران (زرباطیه)', km: 285, shariaNote: 'بیش از مسافت شرعی' },
  { from: 'نجف اشرف', to: 'مرز شلمچه (بصره)', km: 440, shariaNote: 'بیش از مسافت شرعی' },
];

export const ShariaToolsPage: React.FC<ShariaToolsPageProps> = ({
  isBookmarked,
  onToggleBookmark,
  onBack,
}) => {
  const [unit, setUnit] = useState<FiqhWeightUnit>('sharia_mithqal');
  const [valueInput, setValueInput] = useState('1');
  const [farsakhInput, setFarsakhInput] = useState('8');

  const parsedWeight = parseLocalizedNumber(valueInput);
  const weightResults = useMemo(
    () => (parsedWeight !== null ? convertFiqhWeight(parsedWeight, unit) : null),
    [parsedWeight, unit]
  );

  const parsedFarsakh = parseLocalizedNumber(farsakhInput);
  const kmFromFarsakh = parsedFarsakh !== null && parsedFarsakh >= 0 ? parsedFarsakh * 5.5 : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="مبدل مقادیر و اوزان فقهی + مسافت شرعی مسیرهای عراق"
        subtitle="ابزار کمکی برای تبدیل تقریبی مثقال شرعی و صیرفی، مُدّ و صاع، فرسخ و بررسی فاصله میان شهرهای زیارتی عراق (همواره مطابق فتوای مرجع تقلید خود عمل فرمایید)."
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      {/* Section 1: Fiqh Weights & Measures */}
      <section className="jk-card p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Scale className="size-4 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="text-base font-black">تبدیل اوزان فقهی (مثقال شرعی، صیرفی، گرم، مُدّ و صاع)</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="fw-val" className="block text-xs font-bold mb-1.5">
              مقدار ورودی
            </label>
            <input
              id="fw-val"
              type="text"
              inputMode="decimal"
              dir="ltr"
              value={valueInput}
              onChange={(e) => setValueInput(e.target.value)}
              className="jk-field w-full min-h-[44px] px-3.5 text-base font-bold tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="fw-unit" className="block text-xs font-bold mb-1.5">
              واحد ورودی
            </label>
            <select
              id="fw-unit"
              value={unit}
              onChange={(e) => setUnit(e.target.value as FiqhWeightUnit)}
              className="jk-field w-full min-h-[44px] px-3 text-sm font-bold cursor-pointer"
            >
              {WEIGHT_UNITS.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {weightResults && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-1">
            {WEIGHT_UNITS.map((u) => (
              <div
                key={u.id}
                className={`rounded-xl border p-3.5 tabular-nums ${
                  u.id === unit
                    ? 'border-[var(--edge-strong)] bg-[var(--cat-tint)]'
                    : 'border-[var(--edge)] bg-[var(--paper-2)]'
                }`}
              >
                <div className="text-xs font-bold text-[var(--ink-2)]">{u.label}</div>
                <div className="mt-1.5 text-lg font-black text-[var(--ink)]">
                  {formatFaNumber(weightResults[u.id], 3)}
                </div>
                <div className="mt-1 text-[11px] text-[var(--ink-3)] leading-snug">{u.note}</div>
              </div>
            ))}
          </div>
        )}

        {/* Quick Reference for Kurr & Farsakh */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
          <div className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-4 space-y-2">
            <div className="text-xs font-black text-[var(--ink)]">تبدیل فرسخ شرعی به کیلومتر</div>
            <div className="flex items-center gap-2.5">
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={farsakhInput}
                onChange={(e) => setFarsakhInput(e.target.value)}
                aria-label="تعداد فرسخ"
                className="jk-field w-24 min-h-[40px] px-3 text-sm font-bold tabular-nums"
              />
              <span className="text-xs font-bold">فرسخ ≈</span>
              <span className="text-base font-black text-[var(--accent)] tabular-nums">
                {kmFromFarsakh !== null ? `${formatFaNumber(kmFromFarsakh, 1)} کیلومتر` : '—'}
              </span>
            </div>
            <p className="text-[11px] text-[var(--ink-3)]">
              مبنای مشهور هر فرسخ حدود ۵٫۵ کیلومتر و حد مسافت شرعی (۸ فرسخ رفت یا مجموع رفت‌وبرگشت) حدود ۴۴ کیلومتر از آخر شهر است.
            </p>
          </div>

          <div className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-4 space-y-1.5">
            <div className="text-xs font-black text-[var(--ink)]">مقدار آب کُرّ (تقریبی)</div>
            <div className="text-base font-black text-[var(--ink)] tabular-nums">
              ≈ ۳۸۴ لیتر (۳۶ وجب مکعب)
            </div>
            <p className="text-[11px] text-[var(--ink-3)] leading-relaxed">
              برخی فقها مقدار کُرّ را ۳۸۴ لیتر و برخی حدود ۳۷۷ تا ۳۸۴ لیتر (تقریباً مکعبی به طول، عرض و عمق ۷۲٫۵ سانتی‌متر) بیان کرده‌اند.
            </p>
          </div>
        </div>
      </section>

      {/* Section 2: Iraq Travel Distances Matrix */}
      <section className="jk-card p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Compass className="size-4 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="text-base font-black">فاصله تقریبی مسیرهای پرتردد عراق (بررسی مسافت شرعی)</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="border-b border-[var(--edge)] text-[var(--ink-2)]">
                <th className="py-2.5 px-2 text-right font-bold">مسیر</th>
                <th className="py-2.5 px-2 text-right font-bold">فاصله تقریبی</th>
                <th className="py-2.5 px-2 text-right font-bold">توضیح مسافت شرعی</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line-soft)]">
              {IRAQ_ROUTES.map((r) => (
                <tr key={`${r.from}-${r.to}`}>
                  <td className="py-2.5 px-2 font-black whitespace-nowrap">
                    {r.from} ↔ {r.to}
                  </td>
                  <td className="py-2.5 px-2 tabular-nums font-bold whitespace-nowrap">
                    ≈ {formatFaNumber(r.km)} کیلومتر
                  </td>
                  <td className="py-2.5 px-2 text-[var(--ink-2)]">{r.shariaNote}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[11.5px] text-[var(--ink-3)]">
          تذکر: مسافت شرعی از انتهای شهر (آخِرُ البَلَد) محاسبه می‌شود و ملاک نهایی در موارد شک (مثل حومه‌های پیوسته نجف و کوفه) رجوع به رساله مرجع تقلید است.
        </p>
      </section>
    </div>
  );
};
