import React, { useMemo, useState } from 'react';
import { BookMarked, Compass, ExternalLink, MapPin, Scale } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { convertFiqhWeight, type FiqhWeightUnit } from '../../lib/iraqExtras';
import { formatFaNumber, isSafeHttpUrl, parseLocalizedNumber } from '../../lib/text';
import type { LoadedDataset } from '../../types/data';

interface ShariaToolsPageProps {
  dataset: LoadedDataset;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onBack: () => void;
}

const WEIGHT_UNITS: { id: FiqhWeightUnit; label: string; note: string }[] = [
  { id: 'sharia_mithqal', label: 'مثقال شرعی (۱۸ نخود)', note: '۳٫۴۵۶ گرم (مطابق توضیح‌المسائل فارسی آیت‌الله سیستانی · مبنای نصاب زکات)' },
  { id: 'sayrafi_mithqal', label: 'مثقال صیرفی (۲۴ نخود)', note: '۴٫۶۰۸ گرم · مثقال متعارف طلافروشان ایران (متفاوت با مثقال ۵ گرمی عراق)' },
  { id: 'gram', label: 'گرم (g)', note: 'واحد وزنی استاندارد' },
  { id: 'mudd', label: 'مُدّ شرعی', note: '≈ ۷۵۰ گرم (در موارد مشخص فدیه یا کفاره؛ طبق فتوای مرجع)' },
  { id: 'saa', label: 'صاع شرعی (۴ مُدّ)', note: '≈ ۳ کیلوگرم (زکات فطره)' },
];

const CITY_DISTANCE_LABELS: Record<string, string> = {
  najaf: 'نجف اشرف',
  karbala: 'کربلای معلی',
  kut: 'کوت',
  diwaniyah: 'دیوانیه',
  basra: 'بصره',
  khorramshahr: 'خرمشهر',
  baghdad: 'بغداد',
  kadhimiya: 'کاظمین',
};

const EXTRA_SHRINE_ROUTES = [
  { from: 'نجف اشرف', to: 'مسجد کوفه و سهله', distanceKm: 10, note: 'کمتر از حد مسافت شرعی (داخل حومه پیوسته شهری)' },
  { from: 'نجف اشرف', to: 'بغداد / کاظمین', distanceKm: 165, note: 'بیش از حد مسافت شرعی (۸ فرسخ ≈ ۴۴ کم)' },
  { from: 'کربلای معلی', to: 'کاظمین', distanceKm: 112, note: 'بیش از حد مسافت شرعی' },
  { from: 'بغداد / کاظمین', to: 'سامرا', distanceKm: 122, note: 'بیش از حد مسافت شرعی' },
];

export const ShariaToolsPage: React.FC<ShariaToolsPageProps> = ({
  dataset,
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

  const allFiqhEntries = dataset.fiqhUnits?.units ?? [];
  const fiqhUnits = allFiqhEntries.filter((u) => u.category !== 'market');
  const marketUnits = allFiqhEntries.filter((u) => u.category === 'market');
  const borders = dataset.bordersRoutes?.borders ?? [];
  const internalRoutes = useMemo(() => {
    const fromPack = (dataset.bordersRoutes?.internalRoutes ?? []).map((r) => ({
      from: r.from,
      to: r.to,
      distanceKm: r.distanceKm,
      approxDriveMin: r.approxDriveMin,
      note:
        r.note ||
        (r.distanceKm >= 44
          ? 'بیش از ۸ فرسخ (≈۴۴ کم) · در صورت احراز شرایط، مسافت شرعی محقق است'
          : 'فاصله تقریبی جاده‌ای'),
    }));
    return [
      ...fromPack,
      ...EXTRA_SHRINE_ROUTES.map((r) => ({ ...r, approxDriveMin: undefined as number | undefined })),
    ];
  }, [dataset.bordersRoutes]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="مبدل مقادیر و اوزان فقهی + مرزها و مسافت شرعی عراق"
        subtitle="محاسبه اوزان فقهی بر اساس توضیح‌المسائل مراجع، تفکیک مثقال بازاری عراق و فواصل مرزهای مهران، شلمچه، چذابه، خسروی و مسیرهای زیارتی عراق."
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      {/* Section 1: Interactive Fiqh Weights & Measures */}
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

        {/* Quick Reference for Farsakh & Kurr */}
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
              مبنای مشهور هر فرسخ حدود ۵٫۵ تا ۵٫۶۲۵ کیلومتر و حد مسافت شرعی (۸ فرسخ) حدود ۴۴ تا ۴۵ کیلومتر از آخر شهر است.
            </p>
          </div>

          <div className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-4 space-y-1.5">
            <div className="text-xs font-black text-[var(--ink)]">مقدار آب کُرّ (تقریبی)</div>
            <div className="text-base font-black text-[var(--ink)] tabular-nums">
              حدود ۳۸۴ لیتر
            </div>
            <p className="text-[11px] text-[var(--ink-3)] leading-relaxed">
              طبق مسئله ۲۷ توضیح‌المسائل جامع آیت‌الله سیستانی، حجم کر ۳۶ وجب مکعب، حدود ۳۸۴ لیتر است. معیار هر مرجع را از رساله همان مرجع بررسی کنید.
            </p>
          </div>
        </div>
      </section>

      {/* Section 2: Verified Fiqh Units Table from data/fiqh-units.json */}
      {fiqhUnits.length > 0 && (
        <section className="jk-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2">
            <BookMarked className="size-4 text-[var(--accent)]" aria-hidden="true" />
            <h2 className="text-base font-black">جدول مستند اوزان و مقادیر شرعی (به تفکیک مرجع)</h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-[var(--edge)] text-[var(--ink-2)]">
                  <th className="py-2.5 px-2 text-right font-bold">واحد فقهی</th>
                  <th className="py-2.5 px-2 text-right font-bold">معادل متریک</th>
                  <th className="py-2.5 px-2 text-right font-bold">مبنا / مرجع</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line-soft)]">
                {fiqhUnits.map((item, idx) => (
                  <tr key={idx}>
                    <td className="py-2.5 px-2 font-black text-[var(--ink)] whitespace-nowrap">
                      {item.unit}
                    </td>
                    <td className="py-2.5 px-2 text-[var(--ink)]">{item.metric}</td>
                    <td className="py-2.5 px-2 text-[var(--ink-2)]">
                      <div>{item.basis}</div>
                      {item.source?.url && isSafeHttpUrl(item.source.url) && (
                        <a
                          href={item.source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--accent)] hover:underline mt-0.5"
                        >
                          <span>{item.source.title}</span>
                          <ExternalLink className="size-3" aria-hidden="true" />
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {marketUnits.length > 0 && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/8 p-3.5 space-y-2">
              <div className="text-xs font-black text-amber-900 dark:text-amber-200">
                تفاوت مهم بازار طلای عراق (واحد عرفی غیرفقهی)
              </div>
              {marketUnits.map((m, idx) => (
                <div key={idx} className="text-xs text-[var(--ink-2)] leading-relaxed">
                  <strong className="text-[var(--ink)]">{m.unit}:</strong> {m.metric} — {m.basis}
                </div>
              ))}
            </div>
          )}

          {dataset.fiqhUnits?.disclaimer && (
            <p className="text-[11.5px] text-[var(--ink-3)] leading-relaxed">
              {dataset.fiqhUnits.disclaimer}
            </p>
          )}
        </section>
      )}

      {/* Section 3: Official Iran-Iraq Borders from data/borders-routes.json */}
      {borders.length > 0 && (
        <section className="jk-card p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2">
            <MapPin className="size-4 text-[var(--accent)]" aria-hidden="true" />
            <h2 className="text-base font-black">گذرگاه‌های رسمی مرزی ایران و عراق و فاصله تا شهرها</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {borders.map((border) => {
              const distEntries = Object.entries(border.distancesKm ?? {});
              return (
                <div
                  key={border.name}
                  className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-black text-[var(--ink)]">{border.name}</h3>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--edge)] text-[var(--ink-2)]">
                      استان {border.province}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ink-2)] leading-relaxed">{border.note}</p>
                  {distEntries.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {distEntries.map(([cityKey, km]) => (
                        <span
                          key={cityKey}
                          className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[var(--cat-tint)] border border-[var(--edge)] text-[var(--ink)] tabular-nums"
                        >
                          تا {CITY_DISTANCE_LABELS[cityKey] ?? cityKey}: {formatFaNumber(km)} کم
                        </span>
                      ))}
                    </div>
                  )}
                  {border.source?.url && isSafeHttpUrl(border.source.url) && (
                    <a
                      href={border.source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--accent)] hover:underline"
                    >
                      <span>{border.source.title}</span>
                      <ExternalLink className="size-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
              );
            })}
          </div>

          {dataset.bordersRoutes?.note && (
            <p className="text-[11.5px] text-[var(--ink-3)]">{dataset.bordersRoutes.note}</p>
          )}
        </section>
      )}

      {/* Section 4: Iraq Internal Travel Distances Matrix */}
      <section className="jk-card p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Compass className="size-4 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="text-base font-black">فاصله مسیرهای داخلی عراق و بررسی مسافت شرعی</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="border-b border-[var(--edge)] text-[var(--ink-2)]">
                <th className="py-2.5 px-2 text-right font-bold">مسیر</th>
                <th className="py-2.5 px-2 text-right font-bold">فاصله تقریبی</th>
                <th className="py-2.5 px-2 text-right font-bold">توضیح مسیر / مسافت شرعی</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line-soft)]">
              {internalRoutes.map((r) => (
                <tr key={`${r.from}-${r.to}`}>
                  <td className="py-2.5 px-2 font-black whitespace-nowrap">
                    {r.from} ↔ {r.to}
                  </td>
                  <td className="py-2.5 px-2 tabular-nums font-bold whitespace-nowrap">
                    ≈ {formatFaNumber(r.distanceKm)} کیلومتر
                    {r.approxDriveMin ? ` (${formatFaNumber(r.approxDriveMin)} دقیقه)` : ''}
                  </td>
                  <td className="py-2.5 px-2 text-[var(--ink-2)]">{r.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[11.5px] text-[var(--ink-3)]">
          تذکر: فاصله جدول جاده‌ای و تقریبی است و به‌تنهایی حکم نماز و روزه مسافر را تعیین نمی‌کند. مبدأ شرعی، قصد مسافت و شرایط سفر را مطابق فتوای مرجع تقلید بررسی کنید.
        </p>
      </section>
    </div>
  );
};
