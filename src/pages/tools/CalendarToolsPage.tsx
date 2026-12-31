import React, { useEffect, useMemo, useState } from 'react';
import { Compass, Copy, Download, RotateCcw } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { RecordMetaLine } from '../../components/RecordMetaLine';
import { useToast } from '../../components/Toast';
import { buildOccasionIcs, calculateQiblaBearing, downloadIcsFile } from '../../lib/iraqV3Extras';
import {
  GREGORIAN_MONTHS_FA,
  HIJRI_MONTHS,
  JALAALI_MONTHS,
  calculatePrayerTimes,
  daysBetweenIso,
  formatHijriDateFa,
  formatHourMinute,
  formatJalaaliDateFa,
  getZonedParts,
  gregorianToHijriCalculated,
  gregorianToJalaali,
  hijriCalculatedToGregorian,
  jalaaliToGregorian,
} from '../../lib/calendar';
import { formatFaNumber, getEffectiveStatus } from '../../lib/text';
import type { LoadedDataset } from '../../types/data';

interface CalendarToolsPageProps {
  toolId: 10 | 11 | 12 | 13 | 14;
  dataset: LoadedDataset;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onNavigate: (route: string) => void;
  onBack: () => void;
}

export const CalendarToolsPage: React.FC<CalendarToolsPageProps> = ({
  toolId,
  dataset,
  isBookmarked,
  onToggleBookmark,
  onNavigate,
  onBack,
}) => {
  const [now, setNow] = useState(() => new Date());
  const { showToast } = useToast();
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const tehran = getZonedParts(now, 'Asia/Tehran');
  const baghdad = getZonedParts(now, 'Asia/Baghdad');
  const jalaaliToday = gregorianToJalaali(tehran.year, tehran.month, tehran.day);
  const calcHijriToday = gregorianToHijriCalculated(baghdad.year, baghdad.month, baghdad.day);

  // Tool 11: Monthly shared calendar month selector
  const [calYear, setCalYear] = useState(baghdad.year);
  const [calMonth, setCalMonth] = useState(baghdad.month);
  const [onlyHolidays, setOnlyHolidays] = useState(false);

  // Tool 12: Tri-date converter
  const [convSource, setConvSource] = useState<'jalaali' | 'gregorian' | 'hijri'>('jalaali');
  const [cYear, setCYear] = useState(String(jalaaliToday.year));
  const [cMonth, setCMonth] = useState(String(jalaaliToday.month));
  const [cDay, setCDay] = useState(String(jalaaliToday.day));

  // Tool 14: Prayer times
  const cities = dataset.prayer?.cities ?? [];
  const methods = dataset.prayer?.methods ?? [];
  const [cityAId, setCityAId] = useState('najaf');
  const [cityBId, setCityBId] = useState('qom');
  const [methodId, setMethodId] = useState(dataset.prayer?.defaultMethodId ?? 'jafari_leva');

  const tabs: { id: 10 | 11 | 12 | 13 | 14; label: string }[] = [
    { id: 10, label: '۱۰. ساعت و تاریخ دوگانه' },
    { id: 11, label: '۱۱. تقویم مشترک تعطیلات' },
    { id: 12, label: '۱۲. مبدل سه‌گانه تاریخ' },
    { id: 13, label: '۱۳. شمارش معکوس مناسبت‌ها' },
    { id: 14, label: '۱۴. اوقات شرعی و افق' },
  ];

  const titles: Record<10 | 11 | 12 | 13 | 14, { title: string; subtitle: string }> = {
    10: {
      title: 'ساعت زنده و تاریخ‌های ایران و عراق',
      subtitle:
        'ساعت دقیق تهران و بغداد با تفکیک تقویم رسمی ایران، تاریخ محاسباتی، اعلام دفتر آیت‌الله سیستانی و مدخل مستقل مبنای امام خمینی (ره).',
    },
    11: {
      title: 'تقویم مشترک تعطیلات ایران و عراق',
      subtitle:
        'تعطیلات ثابت و اطلاعیه‌های ثبت‌شده دو کشور؛ نبود رکورد تعطیلی، تضمین روز کاری نیست. تاریخ قمری و تعطیلی محلی را از مرجع مربوط بررسی کنید.',
    },
    12: {
      title: 'مبدل سه‌گانه تاریخ (شمسی ↔ میلادی ↔ قمری محاسباتی)',
      subtitle:
        'تاریخ قمری در این ابزار محاسباتی است و همواره از اعلام رسمی استهلال تفکیک می‌شود.',
    },
    13: {
      title: 'شمارش معکوس مناسبت‌های پیش‌رو',
      subtitle:
        'مناسبت‌های شمسی با برچسب «قطعی» و مناسبت‌های قمری با برچسب «احتمالی / وابسته به استهلال» نمایش داده می‌شوند.',
    },
    14: {
      title: 'اوقات شرعی و مقایسه افق دو شهر',
      subtitle:
        'محاسبه نجومی آفلاین با ذکر دقیق روش محاسبه و اختلاف دقیقه‌ای میان افق دو شهر انتخابی.',
    },
  };

  // Monthly calendar days for Tool 11
  const monthDays = useMemo(() => {
    const daysInMonth = new Date(calYear, calMonth, 0).getDate();
    const list = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${calYear}-${String(calMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dow = new Date(Date.UTC(calYear, calMonth - 1, d)).getUTCDay();
      const j = gregorianToJalaali(calYear, calMonth, d);
      const irRecs = (dataset.holidays?.records ?? []).filter(
        (h) =>
          h.date === iso &&
          (h.country === 'IR' || h.country === 'BOTH') &&
          getEffectiveStatus(h.status, h.validUntil) === 'verified'
      );
      const iqRecs = (dataset.holidays?.records ?? []).filter(
        (h) =>
          h.date === iso &&
          (h.country === 'IQ' || h.country === 'BOTH') &&
          getEffectiveStatus(h.status, h.validUntil) === 'verified'
      );
      list.push({
        day: d,
        iso,
        dow,
        jalaaliLabel: `${j.day} ${JALAALI_MONTHS[j.month - 1]}`,
        irWeekend: dow === 5,
        iqWeekend: dow === 5 || dow === 6,
        irRecs,
        iqRecs,
      });
    }
    return list;
  }, [calYear, calMonth, dataset.holidays]);

  // Tri-date converter computation
  const convertedDates = useMemo(() => {
    const y = parseInt(cYear, 10);
    const m = parseInt(cMonth, 10);
    const d = parseInt(cDay, 10);
    if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return null;
    if (m < 1 || m > 12 || d < 1 || d > 31) return null;

    let greg;
    if (convSource === 'jalaali') {
      greg = jalaaliToGregorian(y, m, d);
    } else if (convSource === 'gregorian') {
      greg = { year: y, month: m, day: d };
    } else {
      greg = hijriCalculatedToGregorian(y, m, d);
    }
    const jalaali = gregorianToJalaali(greg.year, greg.month, greg.day);
    const hijri = gregorianToHijriCalculated(greg.year, greg.month, greg.day);
    return { greg, jalaali, hijri };
  }, [convSource, cYear, cMonth, cDay]);

  // Prayer times calculation
  const prayerComparison = useMemo(() => {
    const cityA = cities.find((c) => c.id === cityAId) ?? cities[0];
    const cityB = cities.find((c) => c.id === cityBId) ?? cities[cities.length - 1];
    const method = methods.find((m) => m.id === methodId) ?? methods[0];
    if (!cityA || !cityB || !method) return null;

    const timesA = calculatePrayerTimes(baghdad.year, baghdad.month, baghdad.day, cityA, method);
    const timesB = calculatePrayerTimes(baghdad.year, baghdad.month, baghdad.day, cityB, method);
    return { cityA, cityB, method, timesA, timesB };
  }, [cities, methods, cityAId, cityBId, methodId, baghdad.year, baghdad.month, baghdad.day]);

  const nextPrayerCityA = useMemo(() => {
    if (!prayerComparison) return null;
    const t = prayerComparison.timesA;
    const [hh = '0', mm = '0'] = baghdad.timeText.split(':');
    const nowH = Number(hh) + Number(mm) / 60;
    const list = [
      { key: 'fajr', label: 'اذان صبح', hour: t.fajr },
      { key: 'sunrise', label: 'طلوع آفتاب', hour: t.sunrise },
      { key: 'dhuhr', label: 'اذان ظهر', hour: t.dhuhr },
      { key: 'sunset', label: 'غروب آفتاب', hour: t.sunset },
      { key: 'maghrib', label: 'اذان مغرب', hour: t.maghrib },
      { key: 'midnight', label: 'نیمه‌شب شرعی', hour: t.midnight },
    ];
    let next = list.find((item) => item.hour > nowH);
    let diffMins = 0;
    if (next) {
      diffMins = Math.max(1, Math.round((next.hour - nowH) * 60));
    } else {
      next = list[0];
      diffMins = Math.max(1, Math.round((24 - nowH + next.hour) * 60));
    }
    const h = Math.floor(diffMins / 60);
    const m = diffMins % 60;
    return {
      ...next,
      remaining:
        h > 0
          ? `${formatFaNumber(h)} ساعت و ${formatFaNumber(m)} دقیقه دیگر`
          : `${formatFaNumber(m)} دقیقه دیگر`,
    };
  }, [prayerComparison, baghdad.timeText]);

  const copyText = async (text: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(msg);
    } catch {
      showToast('کپی در حافظه میسر نشد');
    }
  };

  return (
    <div>
      <PageHeader
        title={titles[toolId].title}
        subtitle={titles[toolId].subtitle}
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      {/* Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-5">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onNavigate(`#/tool/${tab.id}`)}
            className={`min-h-[44px] px-3.5 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              toolId === tab.id
                ? 'bg-[var(--ink)] text-[var(--paper)] border border-[var(--ink)] shadow-[var(--sh-sm)] jk-press'
                : 'bg-[var(--surface)] border border-[var(--edge)] text-[var(--ink)] jk-press hover:border-[var(--edge-strong)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onNavigate('#/tool/15')}
          className="min-h-[44px] px-3.5 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors bg-[var(--surface)] border border-[var(--edge)] text-[var(--ink)] jk-press hover:border-[var(--edge-strong)]"
        >
          ۱۵. مهلت ویزا و فاصله تاریخ
        </button>
      </div>

      {/* TOOL 10: Dual clocks & distinct Lunar labels */}
      {toolId === 10 && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="jk-card p-5">
              <div className="text-xs text-[var(--ink-2)]">
                عراق (نجف / بغداد · <span className="ltr-inline">Asia/Baghdad</span>)
              </div>
              <div className="mt-2 text-3xl sm:text-4xl font-bold tabular-nums ltr-inline text-right text-[var(--ink)] font-black">
                {baghdad.timeText}
              </div>
              <div className="mt-2 text-sm text-[#44403C] dark:text-[#D6D3D1]">
                {baghdad.weekdayFa} · <span className="ltr-inline">{baghdad.isoDate}</span>
              </div>
            </div>

            <div className="jk-card p-5">
              <div className="text-xs text-[var(--ink-2)]">
                ایران (تهران / قم · <span className="ltr-inline">Asia/Tehran</span>)
              </div>
              <div className="mt-2 text-3xl sm:text-4xl font-bold tabular-nums ltr-inline text-right text-[var(--ink)]">
                {tehran.timeText}
              </div>
              <div className="mt-2 text-sm text-[#44403C] dark:text-[#D6D3D1]">
                {tehran.weekdayFa} · {formatJalaaliDateFa(jalaaliToday)} ·{' '}
                <span className="ltr-inline">{tehran.isoDate}</span>
              </div>
            </div>
          </div>

          <div className="jk-card p-5 space-y-4">
            <div>
              <h2 className="text-base font-bold">تاریخ قمری با برچسب مستقل (بدون پیش‌فرض اختلاف یک‌روزه)</h2>
              <p className="text-xs text-[var(--ink-2)] mt-1">
                تاریخ محاسباتی، تقویم رسمی ایران، اعلام دفتر حضرت آیت‌الله سیستانی و مدخل مستقل مبنای امام خمینی (ره) جداگانه نمایش داده می‌شوند.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {/* Calculated */}
              <div className="p-4 rounded-[var(--r)] bg-[var(--paper-2)] border border-[var(--edge)] space-y-1.5">
                <div className="text-xs font-semibold text-[var(--ink)] font-black">
                  تاریخ قمری محاسباتی (الگوریتمی)
                </div>
                <div className="text-lg font-bold">{formatHijriDateFa(calcHijriToday)}</div>
                <p className="text-xs text-[var(--ink-2)]">
                  بر پایه تقویم محاسباتی استاندارد؛ برای مناسبت‌ها و تکالیف شرعی به اعلام استهلال معتبر مراجعه شود.
                </p>
              </div>

              {(dataset.lunar?.announcements ?? []).map((ann) => {
                const eff = getEffectiveStatus(ann.status, ann.validUntil, now);
                return (
                  <div
                    key={ann.id}
                    className="p-4 rounded-[var(--r)] bg-[var(--paper-2)] border border-[var(--edge)] space-y-1.5"
                  >
                    <div className="text-xs font-semibold text-[var(--ink)]">
                      {ann.title}
                    </div>
                    <div className="text-lg font-bold">
                      {eff === 'verified' && ann.hijriDay && ann.hijriMonth && ann.hijriYear
                        ? `${ann.hijriDay} ${HIJRI_MONTHS[ann.hijriMonth - 1] ?? ''} ${ann.hijriYear}`
                        : 'اطلاعات تازه تأیید نشده'}
                    </div>
                    <p className="text-xs text-[var(--ink-2)]">{ann.summary}</p>
                    <RecordMetaLine record={ann} compact />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TOOL 11: Shared Monthly Holiday Calendar */}
      {toolId === 11 && (
        <div className="space-y-4">
          <div className="jk-card p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (calMonth === 1) {
                      setCalYear((y) => y - 1);
                      setCalMonth(12);
                    } else {
                      setCalMonth((m) => m - 1);
                    }
                  }}
                  className="min-h-[44px] px-3 rounded-xl border border-[var(--edge)] bg-[var(--surface)] text-xs font-medium cursor-pointer"
                >
                  ماه قبل
                </button>
                <span className="text-sm sm:text-base font-bold px-2">
                  {GREGORIAN_MONTHS_FA[calMonth - 1]} {formatFaNumber(calYear)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (calMonth === 12) {
                      setCalYear((y) => y + 1);
                      setCalMonth(1);
                    } else {
                      setCalMonth((m) => m + 1);
                    }
                  }}
                  className="min-h-[44px] px-3 rounded-xl border border-[var(--edge)] bg-[var(--surface)] text-xs font-medium cursor-pointer"
                >
                  ماه بعد
                </button>
                {(calYear !== baghdad.year || calMonth !== baghdad.month) && (
                  <button
                    type="button"
                    onClick={() => {
                      setCalYear(baghdad.year);
                      setCalMonth(baghdad.month);
                    }}
                    className="jk-btn !min-h-[44px] !px-3 !text-xs"
                  >
                    <RotateCcw className="size-3.5" />
                    <span>امروز</span>
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--ink)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyHolidays}
                    onChange={(e) => setOnlyHolidays(e.target.checked)}
                    className="w-4 h-4 accent-[var(--ink)]"
                  />
                  <span>فقط روزهای تعطیل و آخر هفته</span>
                </label>
                <div className="text-xs text-[var(--ink-2)]">
                  آخر هفته ایران: جمعه · عراق: جمعه و شنبه
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="border-b border-[var(--edge)] text-[var(--ink-2)]">
                    <th className="py-2.5 px-2 text-right font-semibold">تاریخ</th>
                    <th className="py-2.5 px-2 text-right font-semibold">وضعیت ایران</th>
                    <th className="py-2.5 px-2 text-right font-semibold">وضعیت عراق / نجف / حوزه</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line-soft)]">
                  {monthDays
                    .filter(
                      (row) =>
                        !onlyHolidays ||
                        row.irWeekend ||
                        row.iqWeekend ||
                        row.irRecs.length > 0 ||
                        row.iqRecs.length > 0
                    )
                    .map((row) => {
                    const isToday = row.iso === baghdad.isoDate;
                    return (
                      <tr
                        key={row.iso}
                        className={
                          isToday
                            ? 'bg-[var(--cat-tint)]'
                            : 'hover:bg-[var(--surface-2)]'
                        }
                      >
                        <td className="py-2.5 px-2 whitespace-nowrap tabular-nums">
                          <div className="font-semibold">
                            {row.jalaaliLabel} {isToday && '(امروز)'}
                          </div>
                          <div className="text-[11px] text-[#78716C] ltr-inline text-right">
                            {row.iso}
                          </div>
                        </td>
                        <td className="py-2.5 px-2">
                          {row.irRecs.length > 0 ? (
                            row.irRecs.map((r) => (
                              <div key={r.id} className="font-medium text-rose-700 dark:text-rose-400">
                                {r.status === 'verified' ? 'تعطیل رسمی: ' : 'تعطیلی گزارش‌شده/نیازمند بررسی: '}{r.title}
                              </div>
                            ))
                          ) : row.irWeekend ? (
                            <span className="text-amber-700 dark:text-amber-400">تعطیل آخر هفته (جمعه)</span>
                          ) : (
                            <span className="text-[var(--ink-2)]">تعطیلی ثبت نشده</span>
                          )}
                        </td>
                        <td className="py-2.5 px-2">
                          {row.iqRecs.length > 0 ? (
                            row.iqRecs.map((r) => (
                              <div key={r.id} className="font-medium text-rose-700 dark:text-rose-400">
                                {r.isFixture ? '[آزمایشی] ' : ''}
                                {r.status !== 'verified' ? 'نیازمند بررسی: ' : ''}
                                {r.kind === 'najaf_provincial'
                                  ? 'تعطیلی استانی نجف: '
                                  : r.kind === 'hawza'
                                  ? 'تعطیلی حوزه: '
                                  : 'تعطیل رسمی عراق: '}
                                {r.title}
                              </div>
                            ))
                          ) : row.iqWeekend ? (
                            <span className="text-amber-700 dark:text-amber-400">
                              تعطیل آخر هفته عراق ({row.dow === 5 ? 'جمعه' : 'شنبه'})
                            </span>
                          ) : (
                            <span className="text-[var(--ink-2)]">تعطیلی ثبت نشده</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TOOL 12: Tri-date converter */}
      {toolId === 12 && (
        <div className="max-w-3xl jk-card p-4 sm:p-5 space-y-5">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'jalaali', label: 'ورودی شمسی', sample: jalaaliToday },
                { id: 'gregorian', label: 'ورودی میلادی', sample: { year: baghdad.year, month: baghdad.month, day: baghdad.day } },
                { id: 'hijri', label: 'ورودی قمری (محاسباتی)', sample: calcHijriToday },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setConvSource(opt.id);
                  setCYear(String(opt.sample.year));
                  setCMonth(String(opt.sample.month));
                  setCDay(String(opt.sample.day));
                }}
                className={`min-h-[44px] px-3.5 rounded-xl text-xs sm:text-sm font-medium cursor-pointer ${
                  convSource === opt.id
                    ? 'bg-[var(--ink)] text-[var(--paper)] border border-[var(--ink)] shadow-[var(--sh-sm)] jk-press'
                    : 'bg-[#F3EFE8] dark:bg-[#222826]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="cy" className="block text-xs font-semibold mb-1.5">سال</label>
              <input
                id="cy"
                type="number"
                dir="ltr"
                value={cYear}
                onChange={(e) => setCYear(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl jk-field text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="cm" className="block text-xs font-semibold mb-1.5">ماه (۱ تا ۱۲)</label>
              <input
                id="cm"
                type="number"
                min={1}
                max={12}
                dir="ltr"
                value={cMonth}
                onChange={(e) => setCMonth(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl jk-field text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="cd" className="block text-xs font-semibold mb-1.5">روز</label>
              <input
                id="cd"
                type="number"
                min={1}
                max={31}
                dir="ltr"
                value={cDay}
                onChange={(e) => setCDay(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl jk-field text-sm tabular-nums"
              />
            </div>
          </div>

          {convertedDates && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-[var(--r)] bg-[var(--paper-2)] border border-[var(--edge)]">
                  <div className="text-xs text-[var(--ink-2)]">هجری شمسی</div>
                  <div className="mt-1 text-base font-bold">
                    {formatJalaaliDateFa(convertedDates.jalaali)}
                  </div>
                </div>
                <div className="p-4 rounded-[var(--r)] bg-[var(--paper-2)] border border-[var(--edge)]">
                  <div className="text-xs text-[var(--ink-2)]">میلادی (ISO)</div>
                  <div className="mt-1 text-base font-bold ltr-inline text-right tabular-nums">
                    {convertedDates.greg.year}-{String(convertedDates.greg.month).padStart(2, '0')}-
                    {String(convertedDates.greg.day).padStart(2, '0')}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[var(--cat-tint)] border border-[var(--edge-strong)]">
                  <div className="text-xs text-[var(--ink)] font-black">قمری محاسباتی</div>
                  <div className="mt-1 text-base font-bold">
                    {formatHijriDateFa(convertedDates.hijri)}
                  </div>
                  <div className="text-[11px] text-[var(--ink-2)] mt-1">
                    محاسباتی — جدا از اعلام رسمی استهلال
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    copyText(
                      `شمسی: ${formatJalaaliDateFa(convertedDates.jalaali)} | میلادی: ${convertedDates.greg.year}-${String(convertedDates.greg.month).padStart(2, '0')}-${String(convertedDates.greg.day).padStart(2, '0')} | قمری محاسباتی: ${formatHijriDateFa(convertedDates.hijri)}`,
                      'هر سه تاریخ در حافظه کپی شد'
                    )
                  }
                  className="jk-btn jk-btn-primary !min-h-[40px] !text-xs"
                >
                  <Copy className="size-3.5" />
                  <span>کپی هر سه تاریخ</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConvSource('jalaali');
                    setCYear(String(jalaaliToday.year));
                    setCMonth(String(jalaaliToday.month));
                    setCDay(String(jalaaliToday.day));
                  }}
                  className="jk-btn !min-h-[40px] !text-xs"
                >
                  <RotateCcw className="size-3.5" />
                  <span>بازگشت به امروز</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TOOL 13: Occasions countdown */}
      {toolId === 13 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(dataset.lunar?.occasions ?? []).map((occ) => {
            const diff = daysBetweenIso(baghdad.isoDate, occ.targetDate);
            return (
              <div
                key={occ.id}
                className="jk-card p-4 sm:p-5 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="text-xs text-[var(--ink-2)]">
                    {occ.certainty === 'confirmed' ? 'قطعی' : 'احتمالی · وابسته به استهلال'} ·{' '}
                    <span className="ltr-inline">{occ.targetDate}</span>
                  </div>
                  <h2 className="mt-1 text-base font-bold">{occ.title}</h2>
                  <p className="mt-1 text-xs text-[var(--ink-2)]">{occ.certaintyNote}</p>
                </div>

                <div className="pt-3 border-t border-[var(--line-soft)] space-y-2.5">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs text-[var(--ink-2)]">فاصله زمانی</span>
                    <span className="text-lg font-bold tabular-nums text-[var(--ink)] font-black">
                      {diff > 0
                        ? `${formatFaNumber(diff)} روز مانده`
                        : diff === 0
                        ? 'امروز'
                        : `${formatFaNumber(Math.abs(diff))} روز گذشته`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const ics = buildOccasionIcs(
                        occ.title,
                        occ.targetDate,
                        `${occ.certaintyNote} — سامانه عراقیار (emam.my)`
                      );
                      downloadIcsFile(`iraqyar-${occ.targetDate}.ics`, ics);
                      showToast('فایل تقویم (.ics) این مناسبت دانلود شد');
                    }}
                    className="jk-btn !min-h-[34px] !px-3 !text-xs w-full justify-center"
                  >
                    <Download className="size-3.5" />
                    <span>افزودن به تقویم گوشی (.ics)</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TOOL 14: Prayer Times & 2-City Horizon Diff */}
      {toolId === 14 && (
        <div className="space-y-4">
          <div className="jk-card p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="city-a" className="block text-xs font-semibold mb-1.5">شهر اول</label>
                <select
                  id="city-a"
                  value={cityAId}
                  onChange={(e) => setCityAId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl jk-field text-sm cursor-pointer"
                >
                  {cities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameFa} ({c.nameAr})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="city-b" className="block text-xs font-semibold mb-1.5">شهر دوم (مقایسه افق)</label>
                <select
                  id="city-b"
                  value={cityBId}
                  onChange={(e) => setCityBId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl jk-field text-sm cursor-pointer"
                >
                  {cities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameFa} ({c.nameAr})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="prayer-method" className="block text-xs font-semibold mb-1.5">روش محاسبه</label>
                <select
                  id="prayer-method"
                  value={methodId}
                  onChange={(e) => setMethodId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl jk-field text-sm cursor-pointer"
                >
                  {methods.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {prayerComparison && (
              <>
                {nextPrayerCityA && (
                  <div className="jk-card-ink p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Compass className="size-5 text-[var(--turq)] shrink-0" />
                      <div>
                        <div className="text-xs opacity-80">
                          وقت شرعی بعدی به افق {prayerComparison.cityA.nameFa}
                        </div>
                        <div className="text-base sm:text-lg font-black">
                          {nextPrayerCityA.label}:{' '}
                          <span className="font-mono ltr-inline text-[var(--gold)]">
                            {formatHourMinute(nextPrayerCityA.hour)}
                          </span>
                          <span className="text-xs font-semibold opacity-85 mr-2">
                            ({nextPrayerCityA.remaining})
                          </span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          `اوقات شرعی امروز ${prayerComparison.cityA.nameFa} (${baghdad.isoDate}):\nصبح: ${formatHourMinute(prayerComparison.timesA.fajr)} | طلوع: ${formatHourMinute(prayerComparison.timesA.sunrise)} | ظهر: ${formatHourMinute(prayerComparison.timesA.dhuhr)} | مغرب: ${formatHourMinute(prayerComparison.timesA.maghrib)} | نیمه‌شب: ${formatHourMinute(prayerComparison.timesA.midnight)}`,
                          'جدول اوقات شرعی کپی شد'
                        )
                      }
                      className="jk-btn jk-btn-gold !min-h-[38px] !px-3.5 !text-xs"
                    >
                      <Copy className="size-3.5" />
                      <span>کپی اوقات امروز</span>
                    </button>
                  </div>
                )}

                <RecordMetaLine record={prayerComparison.method} />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {(() => {
                    const qA = calculateQiblaBearing(
                      prayerComparison.cityA.lat,
                      prayerComparison.cityA.lng
                    );
                    const qB = calculateQiblaBearing(
                      prayerComparison.cityB.lat,
                      prayerComparison.cityB.lng
                    );
                    return (
                      <>
                        <div className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] px-3.5 py-2.5 flex items-center justify-between gap-2">
                          <span className="font-bold text-[var(--ink-2)]">
                            جهت قبله در {prayerComparison.cityA.nameFa}:
                          </span>
                          <span className="font-black text-[var(--ink)] tabular-nums">
                            {formatFaNumber(qA.degrees, 1)}° ({qA.compassFa})
                          </span>
                        </div>
                        <div className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] px-3.5 py-2.5 flex items-center justify-between gap-2">
                          <span className="font-bold text-[var(--ink-2)]">
                            جهت قبله در {prayerComparison.cityB.nameFa}:
                          </span>
                          <span className="font-black text-[var(--ink)] tabular-nums">
                            {formatFaNumber(qB.degrees, 1)}° ({qB.compassFa})
                          </span>
                        </div>
                      </>
                    );
                  })()}
                </div>
                <p className="text-xs text-[var(--ink-2)]">
                  {prayerComparison.method.note}
                </p>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm border-collapse tabular-nums">
                    <thead>
                      <tr className="border-b border-[var(--edge)] text-xs text-[var(--ink-2)]">
                        <th className="py-2.5 px-2 text-right">وقت شرعی</th>
                        <th className="py-2.5 px-2 text-right">
                          {prayerComparison.cityA.nameFa} (وقت محلی)
                        </th>
                        <th className="py-2.5 px-2 text-right">
                          {prayerComparison.cityB.nameFa} (وقت محلی)
                        </th>
                        <th className="py-2.5 px-2 text-right">اختلاف ساعت محلی</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line-soft)]">
                      {(
                        [
                          { key: 'fajr', label: 'اذان صبح' },
                          { key: 'sunrise', label: 'طلوع آفتاب' },
                          { key: 'dhuhr', label: 'اذان ظهر' },
                          { key: 'sunset', label: 'غروب آفتاب' },
                          { key: 'maghrib', label: 'اذان مغرب' },
                          { key: 'isha', label: 'عشاء' },
                          { key: 'midnight', label: 'نیمه‌شب شرعی' },
                        ] as const
                      ).map((row) => {
                        const a = prayerComparison.timesA[row.key];
                        const b = prayerComparison.timesB[row.key];
                        const diffMin = Math.round((a - b) * 60);
                        return (
                          <tr key={row.key}>
                            <td className="py-2.5 px-2 font-semibold">{row.label}</td>
                            <td className="py-2.5 px-2 ltr-inline text-right font-bold text-[var(--ink)] font-black">
                              {formatHourMinute(a)}
                            </td>
                            <td className="py-2.5 px-2 ltr-inline text-right font-semibold">
                              {formatHourMinute(b)}
                            </td>
                            <td className="py-2.5 px-2 text-xs text-[var(--ink-2)]">
                              {diffMin === 0
                                ? 'هم‌زمان'
                                : `${formatFaNumber(Math.abs(diffMin))} دقیقه ${
                                    diffMin > 0 ? 'دیرتر' : 'زودتر'
                                  }`}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
