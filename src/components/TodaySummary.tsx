import React, { useEffect, useState } from 'react';
import { ArrowLeft, Calendar, Clock, Coins, Compass, Moon, ScrollText } from 'lucide-react';
import {
  calculatePrayerTimes,
  formatHijriDateFa,
  formatHourMinute,
  formatJalaaliDateFa,
  getZonedParts,
  gregorianToHijriCalculated,
  gregorianToJalaali,
} from '../lib/calendar';
import { formatFaNumber, formatIsoDateFa, getEffectiveStatus } from '../lib/text';
import type { CityId, LoadedDataset, ManualRates } from '../types/data';

interface TodaySummaryProps {
  city: CityId;
  dataset: LoadedDataset;
  manualRates: ManualRates;
  onNavigate: (route: string) => void;
}

export const TodaySummary: React.FC<TodaySummaryProps> = ({
  city,
  dataset,
  manualRates,
  onNavigate,
}) => {
  const [activeDetail, setActiveDetail] = useState<string>('clocks');
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  const tehran = getZonedParts(now, 'Asia/Tehran');
  const baghdad = getZonedParts(now, 'Asia/Baghdad');
  const jalaaliToday = gregorianToJalaali(tehran.year, tehran.month, tehran.day);
  const calcHijri = gregorianToHijriCalculated(baghdad.year, baghdad.month, baghdad.day);

  const iranAnnouncement = dataset.lunar?.announcements.find(
    (a) => a.authority === 'iran_official' && getEffectiveStatus(a.status, a.validUntil, now) === 'verified'
  );
  const sistaniAnnouncement = dataset.lunar?.announcements.find(
    (a) => a.authority === 'sistani_office' && getEffectiveStatus(a.status, a.validUntil, now) === 'verified'
  );

  const irHolidayToday = dataset.holidays?.records.find(
    (h) =>
      h.date === tehran.isoDate &&
      (h.country === 'IR' || h.country === 'BOTH') &&
      getEffectiveStatus(h.status, h.validUntil, now) === 'verified'
  );
  const iqHolidayToday = dataset.holidays?.records.find(
    (h) =>
      h.date === baghdad.isoDate &&
      (h.country === 'IQ' || h.country === 'BOTH') &&
      getEffectiveStatus(h.status, h.validUntil, now) === 'verified'
  );
  const irWeekend = tehran.weekdayIndex === 5;
  const iqWeekend = baghdad.weekdayIndex === 5 || baghdad.weekdayIndex === 6;

  const fetchedIqd = dataset.rates?.records.find(
    (r) => r.currency === 'IQD' && getEffectiveStatus(r.status, r.validUntil, now) === 'verified'
  );
  const fetchedUsd = dataset.rates?.records.find(
    (r) => r.currency === 'USD' && getEffectiveStatus(r.status, r.validUntil, now) === 'verified'
  );
  const fetchedEur = dataset.rates?.records.find(
    (r) => r.currency === 'EUR' && getEffectiveStatus(r.status, r.validUntil, now) === 'verified'
  );
  const activeIqd = manualRates.iqdToman ?? fetchedIqd?.tomanPerUnit ?? null;
  const activeUsd = manualRates.usdToman ?? fetchedUsd?.tomanPerUnit ?? null;
  const activeEur = manualRates.eurToman ?? fetchedEur?.tomanPerUnit ?? null;
  const ratesUpdated = dataset.rates?.updatedAt ? formatIsoDateFa(dataset.rates.updatedAt) : '';
  const iqdSource = manualRates.iqdToman
    ? 'نرخ دستی شما'
    : fetchedIqd?.tomanPerUnit
    ? fetchedIqd.isFixture
      ? 'آزمایشی'
      : ratesUpdated
      ? `${fetchedIqd.sourceName} · ${ratesUpdated}`
      : fetchedIqd.sourceName
    : 'تنظیم نشده';

  const activeNotices = (dataset.notices?.notices ?? []).filter(
    (n) => getEffectiveStatus(n.status, n.validUntil, now) === 'verified'
  );
  const latestNotice = activeNotices[0] ?? null;

  // Next prayer time for active city (Iraq timezone)
  const cityIdMap: Record<CityId, string> = {
    نجف: 'najaf',
    کربلا: 'karbala',
    بغداد: 'baghdad',
    کاظمین: 'kadhimiya',
    سامرا: 'samarra',
  };
  const nextPrayerInfo = (() => {
    const cityObj =
      dataset.prayer?.cities.find((c) => c.id === cityIdMap[city]) ??
      dataset.prayer?.cities[0];
    const methodObj =
      dataset.prayer?.methods.find((m) => m.id === dataset.prayer?.defaultMethodId) ??
      dataset.prayer?.methods[0];
    if (!cityObj || !methodObj) return null;
    const t = calculatePrayerTimes(baghdad.year, baghdad.month, baghdad.day, cityObj, methodObj);
    const [hh = '0', mm = '0'] = baghdad.timeText.split(':');
    const nowHours = Number(hh) + Number(mm) / 60;
    const schedule: { label: string; hour: number }[] = [
      { label: 'اذان صبح', hour: t.fajr },
      { label: 'طلوع آفتاب', hour: t.sunrise },
      { label: 'اذان ظهر', hour: t.dhuhr },
      { label: 'غروب آفتاب', hour: t.sunset },
      { label: 'اذان مغرب', hour: t.maghrib },
      { label: 'نیمه‌شب شرعی', hour: t.midnight },
    ];
    let next = schedule.find((s) => s.hour > nowHours);
    let diffMins = 0;
    if (next) {
      diffMins = Math.max(1, Math.round((next.hour - nowHours) * 60));
    } else {
      next = schedule[0];
      diffMins = Math.max(1, Math.round((24 - nowHours + next.hour) * 60));
    }
    const remH = Math.floor(diffMins / 60);
    const remM = diffMins % 60;
    const remText =
      remH > 0
        ? `${formatFaNumber(remH)} ساعت و ${formatFaNumber(remM)} دقیقه دیگر`
        : `${formatFaNumber(remM)} دقیقه دیگر`;
    return {
      label: next.label,
      timeText: formatHourMinute(next.hour),
      remText,
    };
  })();

  const routeMap: Record<string, string> = {
    clocks: '#/tool/10',
    lunar: '#/tool/10',
    holiday: '#/tool/11',
    rate: '#/tool/1',
    notice: '#/tool/19',
  };

  return (
    <div
      data-cat="mint"
      aria-label="خلاصه امروز"
      className="jk-card flex h-full flex-col overflow-hidden"
    >
      {/* Jellykit Striped Pastel Top Bar */}
      <div className="jk-stripes flex items-center justify-between gap-2 border-b border-[var(--edge)] bg-[var(--cat-soft)] px-4 py-3">
        <div className="min-w-0">
          <div className="text-[14px] font-black text-[var(--ink)]">خلاصه زنده امروز</div>
          <div className="text-[11.5px] font-semibold text-[var(--ink-2)] truncate">
            {baghdad.weekdayFa} · {formatJalaaliDateFa(jalaaliToday)} · شهر {city}
          </div>
        </div>
        <span className="shrink-0 font-mono text-[13px] font-black text-[var(--ink)] tabular-nums ltr-inline">
          {baghdad.timeText.slice(0, 5)}
        </span>
      </div>

      {/* Interactive Tactile Metric Tiles */}
      <div className="grid grid-cols-2 gap-2.5 p-4 flex-1">
        {/* 1. Clocks */}
        <button
          type="button"
          onClick={() => setActiveDetail('clocks')}
          data-cat="blue"
          className={`jk-press text-right rounded-[var(--r)] border p-3 cursor-pointer flex flex-col justify-between ${
            activeDetail === 'clocks'
              ? 'border-[var(--ink)] bg-[var(--cat-tint)] shadow-[var(--sh-sm)]'
              : 'border-[var(--edge)] bg-[var(--surface)]'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="jk-label">ساعت دو کشور</span>
            <Clock className="size-3.5 text-[var(--ink-3)]" aria-hidden="true" />
          </div>
          <div className="mt-2 space-y-0.5 tabular-nums">
            <div className="flex items-baseline justify-between text-[13px] font-black">
              <span>عراق</span>
              <span className="ltr-inline font-mono">{baghdad.timeText.slice(0, 5)}</span>
            </div>
            <div className="flex items-baseline justify-between text-[11.5px] font-semibold text-[var(--ink-3)]">
              <span>ایران</span>
              <span className="ltr-inline font-mono">{tehran.timeText.slice(0, 5)}</span>
            </div>
          </div>
        </button>

        {/* 2. Lunar Dates */}
        <button
          type="button"
          onClick={() => setActiveDetail('lunar')}
          data-cat="mint"
          className={`jk-press text-right rounded-[var(--r)] border p-3 cursor-pointer flex flex-col justify-between ${
            activeDetail === 'lunar'
              ? 'border-[var(--ink)] bg-[var(--cat-tint)] shadow-[var(--sh-sm)]'
              : 'border-[var(--edge)] bg-[var(--surface)]'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="jk-label">تاریخ قمری</span>
            <Moon className="size-3.5 text-[var(--ink-3)]" aria-hidden="true" />
          </div>
          <div className="mt-2">
            <div className="text-[13px] font-black truncate">
              {sistaniAnnouncement && sistaniAnnouncement.hijriDay
                ? `${sistaniAnnouncement.hijriDay} / ${sistaniAnnouncement.hijriMonth} (نجف)`
                : formatHijriDateFa(calcHijri)}
            </div>
            <div className="text-[11px] font-semibold text-[var(--ink-3)] truncate mt-0.5">
              {sistaniAnnouncement ? 'تطبیق نجف و ایران' : 'محاسباتی'}
            </div>
          </div>
        </button>

        {/* 3. Rate */}
        <button
          type="button"
          onClick={() => setActiveDetail('rate')}
          data-cat="yellow"
          className={`jk-press text-right rounded-[var(--r)] border p-3 cursor-pointer flex flex-col justify-between ${
            activeDetail === 'rate'
              ? 'border-[var(--ink)] bg-[var(--cat-tint)] shadow-[var(--sh-sm)]'
              : 'border-[var(--edge)] bg-[var(--surface)]'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="jk-label">هر ۱٬۰۰۰ دینار</span>
            <Coins className="size-3.5 text-[var(--ink-3)]" aria-hidden="true" />
          </div>
          <div className="mt-2">
            <div className="text-[13px] font-black tabular-nums truncate">
              {activeIqd ? `${formatFaNumber(activeIqd * 1000)} تومان` : 'ورود نرخ دستی'}
            </div>
            <div className="text-[11px] font-semibold text-[var(--ink-3)] truncate mt-0.5">
              {iqdSource}
            </div>
          </div>
        </button>

        {/* 4. Holiday */}
        <button
          type="button"
          onClick={() => setActiveDetail('holiday')}
          data-cat="orange"
          className={`jk-press text-right rounded-[var(--r)] border p-3 cursor-pointer flex flex-col justify-between ${
            activeDetail === 'holiday'
              ? 'border-[var(--ink)] bg-[var(--cat-tint)] shadow-[var(--sh-sm)]'
              : 'border-[var(--edge)] bg-[var(--surface)]'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="jk-label">وضعیت تعطیلی</span>
            <Calendar className="size-3.5 text-[var(--ink-3)]" aria-hidden="true" />
          </div>
          <div className="mt-2">
            <div className="text-[13px] font-black truncate">
              {iqHolidayToday || iqWeekend ? 'عراق: تعطیل' : 'عراق: روز کاری'}
            </div>
            <div className="text-[11px] font-semibold text-[var(--ink-3)] truncate mt-0.5">
              {irHolidayToday || irWeekend ? 'ایران: تعطیل' : 'ایران: روز کاری'}
            </div>
          </div>
        </button>

        {/* 5. Latest Hawza Notice (Full-width bottom row inside card) */}
        <button
          type="button"
          onClick={() => setActiveDetail('notice')}
          data-cat="lavender"
          className={`jk-press col-span-2 text-right rounded-[var(--r)] border p-3 cursor-pointer flex items-center justify-between gap-3 ${
            activeDetail === 'notice'
              ? 'border-[var(--ink)] bg-[var(--cat-tint)] shadow-[var(--sh-sm)]'
              : 'border-[var(--edge)] bg-[var(--surface)]'
          }`}
        >
          <div className="min-w-0">
            <div className="jk-label">آخرین اعلان حوزه و شهریه</div>
            <div className="text-[13px] font-black truncate mt-0.5">
              {latestNotice ? latestNotice.title : 'اعلان فعال تازه ثبت نشده'}
            </div>
          </div>
          <ScrollText className="size-4 shrink-0 text-[var(--ink-3)]" aria-hidden="true" />
        </button>
        {/* 6. Live Next Prayer Countdown for Active City */}
        {nextPrayerInfo && (
          <button
            type="button"
            onClick={() => onNavigate('#/tool/14')}
            className="jk-press col-span-2 text-right rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] hover:border-[var(--edge-strong)] px-3 py-2.5 cursor-pointer flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Compass className="size-4 shrink-0 text-[var(--turq)]" aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-[11.5px] font-bold text-[var(--ink-2)] truncate">
                  وقت شرعی بعدی {city}: <strong className="text-[var(--ink)]">{nextPrayerInfo.label}</strong>
                </div>
                <div className="text-[10.5px] text-[var(--ink-3)] tabular-nums">
                  تا {nextPrayerInfo.remText}
                </div>
              </div>
            </div>
            <span className="shrink-0 font-mono text-[13px] font-black text-[var(--ink)] tabular-nums ltr-inline px-2 py-0.5 rounded-md bg-[var(--surface)] border border-[var(--edge)]">
              {nextPrayerInfo.timeText}
            </span>
          </button>
        )}
      </div>

      {/* Interactive Detail Bar */}
      <div className="border-t border-[var(--edge)] bg-[var(--paper-2)] px-4 py-3 flex items-center justify-between gap-3 text-[12px]">
        <div className="min-w-0 text-[var(--ink-2)] leading-snug">
          {activeDetail === 'clocks' && (
            <span>
              بغداد/نجف ({baghdad.isoDate}) · تهران ({tehran.isoDate})
            </span>
          )}
          {activeDetail === 'lunar' && (
            <span>
              ایران:{' '}
              {iranAnnouncement?.hijriDay ? iranAnnouncement.summary : 'ثبت نشده'} · نجف:{' '}
              {sistaniAnnouncement?.hijriDay ? sistaniAnnouncement.summary : formatHijriDateFa(calcHijri)}
            </span>
          )}
          {activeDetail === 'holiday' && (
            <span>
              عراق: {iqHolidayToday ? iqHolidayToday.title : iqWeekend ? 'آخر هفته' : 'روز کاری'} · ایران:{' '}
              {irHolidayToday ? irHolidayToday.title : irWeekend ? 'جمعه' : 'روز کاری'}
            </span>
          )}
          {activeDetail === 'rate' && (
            <span className="tabular-nums">
              {activeIqd
                ? `دینار: ${formatFaNumber(activeIqd, 2)} ت${
                    activeUsd ? ` · دلار: ${formatFaNumber(activeUsd, 0)} ت` : ''
                  }${activeEur ? ` · یورو: ${formatFaNumber(activeEur, 0)} ت` : ''}${
                    ratesUpdated ? ` (${ratesUpdated})` : ''
                  }`
                : 'نرخ صرافی یا فید emam.my را در مبدل ارز تنظیم کنید.'}
            </span>
          )}
          {activeDetail === 'notice' && (
            <span className="line-clamp-1">
              {latestNotice ? latestNotice.shortSummaryFa : 'اطلاعیه‌های منقضی به‌صورت خودکار حذف شده‌اند.'}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onNavigate(routeMap[activeDetail] ?? '#/tool/1')}
          className="jk-btn jk-btn-primary shrink-0 !min-h-[34px] !px-3 !text-[12px]"
        >
          <span>باز کردن</span>
          <ArrowLeft className="size-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
