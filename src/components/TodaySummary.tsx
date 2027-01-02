import React, { useEffect, useState } from 'react';
import { ArrowLeft, Calendar, Clock, Coins, Compass, Moon, ScrollText, Share2 } from 'lucide-react';
import { ShareCardModal } from './ShareCardModal';
import {
  calculatePrayerTimes,
  formatHijriDateFa,
  formatHourMinute,
  formatJalaaliDateFa,
  getZonedParts,
  gregorianToHijriCalculated,
  gregorianToJalaali,
} from '../lib/calendar';
import { resolveFxRates } from '../lib/fxEngine';
import { evaluateRateFreshness } from '../lib/rateFreshness';
import {
  formatFaNumber,
  formatIsoDateFa,
  getEffectiveStatus,
  toPersianDigits,
} from '../lib/text';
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
  const [activeDetail, setActiveDetail] = useState<string>('rate');
  const [now, setNow] = useState(() => new Date());
  const [shareOpen, setShareOpen] = useState(false);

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

  const resolvedFx = resolveFxRates(dataset.rates, manualRates);
  const rateFreshness = evaluateRateFreshness(dataset.rates, now.getTime());
  const activeIqd = resolvedFx.iqdToman?.rate ?? null;
  const activeUsd = resolvedFx.usdToman?.rate ?? null;
  const activeEur = resolvedFx.eurToman?.rate ?? null;
  const iraqParallelPer100 = resolvedFx.usdToIqd ? Math.round(resolvedFx.usdToIqd.rate * 100) : null;
  const ratesUpdated = dataset.rates?.updatedAt ? formatIsoDateFa(dataset.rates.updatedAt) : '';
  const iqdSource = manualRates.iqdToman
    ? 'نرخ دستی شما'
    : rateFreshness.isSeed
      ? 'نمونه اولیه (نیاز به استعلام)'
      : rateFreshness.stale
        ? `نیاز به بروزرسانی · ${ratesUpdated || 'قبلی'}`
        : iraqParallelPer100
          ? `۱۰۰$ عراق: ${formatFaNumber(iraqParallelPer100, 0)} د.ع`
          : ratesUpdated
            ? `بروزرسانی · ${ratesUpdated}`
            : 'نرخ بازار';

  const activeNotices = (dataset.notices?.notices ?? []).filter(
    (n) => getEffectiveStatus(n.status, n.validUntil, now) === 'verified'
  );
  const latestNotice = activeNotices[0] ?? null;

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

  const cellClass = (key: string) =>
    `text-right p-3.5 transition-colors cursor-pointer flex flex-col justify-between ${
      activeDetail === key
        ? 'bg-[var(--surface)] shadow-[inset_0_0_0_999px_var(--accent-soft),inset_-3px_0_0_0_var(--accent)]'
        : 'bg-[var(--surface)] hover:bg-[var(--paper-2)]'
    }`;

  return (
    <div
      aria-label="خلاصه امروز"
      className="jk-card flex h-full flex-col overflow-hidden"
    >
      {/* Calm Header Band (No diagonal stripes) */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--edge)] bg-[var(--paper-2)] px-4 py-3">
        <div className="min-w-0">
          <div className="text-[13.5px] font-bold text-[var(--ink)]">امروز در {city}</div>
          <div className="text-[11.5px] font-medium text-[var(--ink-3)] truncate tabular-nums">
            {baghdad.weekdayFa} · {toPersianDigits(formatJalaaliDateFa(jalaaliToday))}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            title="دریافت کارت تصویری نرخ و اوقات امروز (PNG)"
            aria-label="ساخت کارت تصویری امروز"
            className="inline-flex items-center gap-1 rounded-[var(--r-sm)] border border-[var(--edge)] bg-[var(--surface)] px-2 py-1 text-[11px] font-bold text-[var(--ink-2)] hover:text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer transition-colors"
          >
            <Share2 className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">کارت نرخ</span>
          </button>
          <span className="text-[14px] font-bold text-[var(--accent)] tabular-nums ltr-inline">
            {toPersianDigits(baghdad.timeText.slice(0, 5))}
          </span>
        </div>
      </div>

      {/* Flat Hairline-Divided Metric Grid (Zero nested boxes) */}
      <div className="grid grid-cols-2 gap-px bg-[var(--edge)] flex-1">
        {/* 1. Exchange Rate */}
        <button
          type="button"
          onClick={() => setActiveDetail('rate')}
          className={cellClass('rate')}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="jk-label">هر ۱٬۰۰۰ دینار</span>
            <Coins
              className={`size-3.5 ${activeDetail === 'rate' ? 'text-[var(--accent)]' : 'text-[var(--ink-3)]'}`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>
          <div className="mt-2">
            <div className="text-[14px] font-bold text-[var(--ink)] tabular-nums truncate">
              {activeIqd ? `${formatFaNumber(activeIqd * 1000)} تومان` : 'ورود نرخ دستی'}
            </div>
            <div className="text-[11px] font-medium text-[var(--ink-3)] truncate mt-0.5 tabular-nums">
              {iqdSource}
            </div>
          </div>
        </button>

        {/* 2. Clocks */}
        <button
          type="button"
          onClick={() => setActiveDetail('clocks')}
          className={cellClass('clocks')}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="jk-label">ساعت دو کشور</span>
            <Clock
              className={`size-3.5 ${activeDetail === 'clocks' ? 'text-[var(--accent)]' : 'text-[var(--ink-3)]'}`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>
          <div className="mt-2 space-y-0.5 tabular-nums">
            <div className="flex items-baseline justify-between text-[13.5px] font-bold text-[var(--ink)]">
              <span>عراق</span>
              <span className="ltr-inline">{toPersianDigits(baghdad.timeText.slice(0, 5))}</span>
            </div>
            <div className="flex items-baseline justify-between text-[11.5px] font-medium text-[var(--ink-3)]">
              <span>ایران</span>
              <span className="ltr-inline">{toPersianDigits(tehran.timeText.slice(0, 5))}</span>
            </div>
          </div>
        </button>

        {/* 3. Lunar Dates */}
        <button
          type="button"
          onClick={() => setActiveDetail('lunar')}
          className={cellClass('lunar')}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="jk-label">تاریخ قمری</span>
            <Moon
              className={`size-3.5 ${activeDetail === 'lunar' ? 'text-[var(--accent)]' : 'text-[var(--ink-3)]'}`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>
          <div className="mt-2">
            <div className="text-[13px] font-bold text-[var(--ink)] truncate tabular-nums">
              {sistaniAnnouncement && sistaniAnnouncement.hijriDay
                ? toPersianDigits(`${sistaniAnnouncement.hijriDay} / ${sistaniAnnouncement.hijriMonth} (نجف)`)
                : toPersianDigits(formatHijriDateFa(calcHijri))}
            </div>
            <div className="text-[11px] font-medium text-[var(--ink-3)] truncate mt-0.5">
              {sistaniAnnouncement ? 'تطبیق نجف و ایران' : 'محاسباتی'}
            </div>
          </div>
        </button>

        {/* 4. Holiday */}
        <button
          type="button"
          onClick={() => setActiveDetail('holiday')}
          className={cellClass('holiday')}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="jk-label">وضعیت کاری</span>
            <Calendar
              className={`size-3.5 ${activeDetail === 'holiday' ? 'text-[var(--accent)]' : 'text-[var(--ink-3)]'}`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>
          <div className="mt-2">
            <div className="text-[13px] font-bold text-[var(--ink)] truncate">
              {iqHolidayToday || iqWeekend ? 'عراق: تعطیل' : 'عراق: روز کاری'}
            </div>
            <div className="text-[11px] font-medium text-[var(--ink-3)] truncate mt-0.5">
              {irHolidayToday || irWeekend ? 'ایران: تعطیل' : 'ایران: روز کاری'}
            </div>
          </div>
        </button>

        {/* 5. Latest Hawza Notice */}
        <button
          type="button"
          onClick={() => setActiveDetail('notice')}
          className={`col-span-2 text-right px-3.5 py-3 transition-colors cursor-pointer flex items-center justify-between gap-3 ${
            activeDetail === 'notice'
              ? 'bg-[var(--surface)] shadow-[inset_0_0_0_999px_var(--accent-soft),inset_-3px_0_0_0_var(--accent)]'
              : 'bg-[var(--surface)] hover:bg-[var(--paper-2)]'
          }`}
        >
          <div className="min-w-0">
            <div className="jk-label">آخرین اعلان حوزه و شهریه</div>
            <div className="text-[12.5px] font-bold text-[var(--ink)] truncate mt-0.5">
              {latestNotice ? latestNotice.title : 'اعلان فعال تازه ثبت نشده'}
            </div>
          </div>
          <ScrollText
            className={`size-4 shrink-0 ${activeDetail === 'notice' ? 'text-[var(--accent)]' : 'text-[var(--ink-3)]'}`}
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </button>

        {/* 6. Next Prayer Countdown */}
        {nextPrayerInfo && (
          <button
            type="button"
            onClick={() => onNavigate('#/tool/14')}
            className="col-span-2 text-right bg-[var(--surface)] hover:bg-[var(--paper-2)] px-3.5 py-2.5 transition-colors cursor-pointer flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Compass className="size-4 shrink-0 text-[var(--accent)]" strokeWidth={1.75} aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-[12px] font-medium text-[var(--ink-2)] truncate">
                  وقت شرعی بعدی {city}:{' '}
                  <strong className="font-bold text-[var(--ink)]">{nextPrayerInfo.label}</strong>
                </div>
                <div className="text-[11px] text-[var(--ink-3)] tabular-nums">
                  {nextPrayerInfo.remText}
                </div>
              </div>
            </div>
            <span className="shrink-0 text-[13.5px] font-bold text-[var(--ink)] tabular-nums ltr-inline">
              {toPersianDigits(nextPrayerInfo.timeText)}
            </span>
          </button>
        )}
      </div>

      {/* Interactive Detail Footer Bar */}
      <div className="border-t border-[var(--edge)] bg-[var(--paper-2)] px-4 py-2.5 flex items-center justify-between gap-3 text-[12px]">
        <div className="min-w-0 text-[var(--ink-2)] leading-snug">
          {activeDetail === 'clocks' && (
            <span className="tabular-nums">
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
                    activeUsd ? ` · دلار ایران: ${formatFaNumber(activeUsd, 0)} ت` : ''
                  }${
                    iraqParallelPer100
                      ? ` · ۱۰۰$ عراق: ${formatFaNumber(iraqParallelPer100, 0)} د.ع`
                      : ''
                  }${activeEur ? ` · یورو: ${formatFaNumber(activeEur, 0)} ت` : ''}`
                : 'نرخ صرافی محله را در مبدل ارز تنظیم کنید.'}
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
          <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
      <ShareCardModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        filenamePrefix={`iraqyar-today-${baghdad.isoDate}`}
        spec={{
          title: `خلاصه روزانه ${city} — عراقیار`,
          subtitle: `${baghdad.weekdayFa} · ${toPersianDigits(formatJalaaliDateFa(jalaaliToday))}`,
          badge: ratesUpdated || baghdad.isoDate,
          rows: [
            {
              label: 'هر ۱٬۰۰۰ دینار عراق',
              value: activeIqd ? `${formatFaNumber(activeIqd * 1000, 0)} تومان` : 'تنظیم دستی',
              highlight: true,
            },
            ...(iraqParallelPer100
              ? [{ label: 'هر ۱۰۰ دلار (بازار آزاد عراق)', value: `${formatFaNumber(iraqParallelPer100, 0)} دینار`, highlight: true }]
              : []),
            ...(activeUsd
              ? [{ label: 'هر ۱ دلار آمریکا (ایران)', value: `${formatFaNumber(activeUsd, 0)} تومان` }]
              : []),
            ...(activeEur
              ? [{ label: 'هر ۱ یورو (ایران)', value: `${formatFaNumber(activeEur, 0)} تومان` }]
              : []),
            ...(nextPrayerInfo
              ? [{ label: `وقت شرعی بعدی ${city}`, value: `${nextPrayerInfo.label} · ${toPersianDigits(nextPrayerInfo.timeText)}` }]
              : []),
          ],
        }}
      />
    </div>
  );
};
