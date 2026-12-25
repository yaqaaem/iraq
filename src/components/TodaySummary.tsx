import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  formatHijriDateFa,
  formatJalaaliDateFa,
  getZonedParts,
  gregorianToHijriCalculated,
  gregorianToJalaali,
} from '../lib/calendar';
import { formatFaNumber, getEffectiveStatus } from '../lib/text';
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
  const [expanded, setExpanded] = useState(true);
  const [activeDetail, setActiveDetail] = useState<string | null>(null);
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

  // Holiday check today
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

  // Rate summary (manual overrides fetched)
  const fetchedIqd = dataset.rates?.records.find(
    (r) => r.currency === 'IQD' && getEffectiveStatus(r.status, r.validUntil, now) === 'verified'
  );
  const activeIqd = manualRates.iqdToman ?? fetchedIqd?.tomanPerUnit ?? null;
  const iqdSource = manualRates.iqdToman
    ? 'نرخ دستی شما'
    : fetchedIqd?.tomanPerUnit
    ? fetchedIqd.isFixture
      ? 'آزمایشی'
      : fetchedIqd.sourceName
    : 'اطلاعات تازه تأیید نشده';

  // Active non-expired notices
  const activeNotices = (dataset.notices?.notices ?? []).filter(
    (n) => getEffectiveStatus(n.status, n.validUntil, now) === 'verified'
  );
  const latestNotice = activeNotices[0] ?? null;

  const toggleItem = (key: string) => {
    setActiveDetail((prev) => (prev === key ? null : key));
  };

  return (
    <section
      aria-label="خلاصه امروز"
      className="rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19]"
    >
      <div className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
          <h2 className="text-sm sm:text-base font-bold text-[#1C1917] dark:text-[#F5F3EE]">
            خلاصه امروز
          </h2>
          <span className="text-xs text-[#57534E] dark:text-[#A8A29E]">
            {baghdad.weekdayFa} · {formatJalaaliDateFa(jalaaliToday)} · شهر فعال: {city}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          aria-expanded={expanded}
          className="min-h-[44px] px-3 rounded-xl text-xs font-medium text-[#0F5C5C] dark:text-[#2DD4BF] hover:bg-[#F3EFE8] dark:hover:bg-[#212725] flex items-center gap-1 cursor-pointer whitespace-nowrap"
        >
          <span>{expanded ? 'جمع‌کردن' : 'نمایش خلاصه'}</span>
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {expanded && (
        <div className="px-4 sm:px-5 pb-4 pt-1 border-t border-[#F0ECE4] dark:border-[#232927]">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3 pt-3">
            {/* 1. Clocks */}
            <button
              type="button"
              onClick={() => toggleItem('clocks')}
              className={`text-right p-3 rounded-xl border transition-colors min-h-[76px] cursor-pointer ${
                activeDetail === 'clocks'
                  ? 'border-[#0F5C5C] dark:border-[#2DD4BF] bg-[#F2F8F7] dark:bg-[#162624]'
                  : 'border-[#EAE5DC] dark:border-[#262C29] hover:border-[#C9C1B4] dark:hover:border-[#3A433F]'
              }`}
            >
              <div className="text-[11px] text-[#57534E] dark:text-[#A8A29E]">ساعت دو کشور</div>
              <div className="mt-1 flex items-baseline justify-between gap-2 text-sm font-bold tabular-nums">
                <span>عراق</span>
                <span className="ltr-inline text-[#0F5C5C] dark:text-[#2DD4BF]">
                  {baghdad.timeText.slice(0, 5)}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2 text-xs text-[#57534E] dark:text-[#A8A29E] tabular-nums">
                <span>ایران</span>
                <span className="ltr-inline">{tehran.timeText.slice(0, 5)}</span>
              </div>
            </button>

            {/* 2. Lunar Dates */}
            <button
              type="button"
              onClick={() => toggleItem('lunar')}
              className={`text-right p-3 rounded-xl border transition-colors min-h-[76px] cursor-pointer ${
                activeDetail === 'lunar'
                  ? 'border-[#0F5C5C] dark:border-[#2DD4BF] bg-[#F2F8F7] dark:bg-[#162624]'
                  : 'border-[#EAE5DC] dark:border-[#262C29] hover:border-[#C9C1B4] dark:hover:border-[#3A433F]'
              }`}
            >
              <div className="text-[11px] text-[#57534E] dark:text-[#A8A29E]">تاریخ قمری</div>
              <div className="mt-1 text-sm font-bold text-[#1C1917] dark:text-[#F5F3EE] truncate">
                {sistaniAnnouncement && sistaniAnnouncement.hijriDay
                  ? `${sistaniAnnouncement.hijriDay} / ${sistaniAnnouncement.hijriMonth} (نجف)`
                  : `${formatHijriDateFa(calcHijri)}`}
              </div>
              <div className="text-[11px] text-[#57534E] dark:text-[#A8A29E] truncate">
                {sistaniAnnouncement
                  ? `${sistaniAnnouncement.isFixture ? 'آزمایشی · ' : ''}اعلام نجف / ایران`
                  : 'محاسباتی · استهلال ثبت نشده'}
              </div>
            </button>

            {/* 3. Holiday */}
            <button
              type="button"
              onClick={() => toggleItem('holiday')}
              className={`text-right p-3 rounded-xl border transition-colors min-h-[76px] cursor-pointer ${
                activeDetail === 'holiday'
                  ? 'border-[#0F5C5C] dark:border-[#2DD4BF] bg-[#F2F8F7] dark:bg-[#162624]'
                  : 'border-[#EAE5DC] dark:border-[#262C29] hover:border-[#C9C1B4] dark:hover:border-[#3A433F]'
              }`}
            >
              <div className="text-[11px] text-[#57534E] dark:text-[#A8A29E]">تعطیلی امروز</div>
              <div className="mt-1 text-sm font-bold text-[#1C1917] dark:text-[#F5F3EE] truncate">
                {iqHolidayToday || iqWeekend ? 'عراق: تعطیل' : 'عراق: روز کاری'}
              </div>
              <div className="text-[11px] text-[#57534E] dark:text-[#A8A29E] truncate">
                {irHolidayToday || irWeekend ? 'ایران: تعطیل' : 'ایران: روز کاری'}
              </div>
            </button>

            {/* 4. Rate */}
            <button
              type="button"
              onClick={() => toggleItem('rate')}
              className={`text-right p-3 rounded-xl border transition-colors min-h-[76px] cursor-pointer ${
                activeDetail === 'rate'
                  ? 'border-[#0F5C5C] dark:border-[#2DD4BF] bg-[#F2F8F7] dark:bg-[#162624]'
                  : 'border-[#EAE5DC] dark:border-[#262C29] hover:border-[#C9C1B4] dark:hover:border-[#3A433F]'
              }`}
            >
              <div className="text-[11px] text-[#57534E] dark:text-[#A8A29E]">هر ۱٬۰۰۰ دینار</div>
              <div className="mt-1 text-sm font-bold text-[#1C1917] dark:text-[#F5F3EE] tabular-nums truncate">
                {activeIqd ? `${formatFaNumber(activeIqd * 1000)} تومان` : 'تنظیم نشده'}
              </div>
              <div className="text-[11px] text-[#57534E] dark:text-[#A8A29E] truncate">
                {iqdSource}
              </div>
            </button>

            {/* 5. Latest Hawza Notice */}
            <button
              type="button"
              onClick={() => toggleItem('notice')}
              className={`col-span-2 lg:col-span-1 text-right p-3 rounded-xl border transition-colors min-h-[76px] cursor-pointer ${
                activeDetail === 'notice'
                  ? 'border-[#0F5C5C] dark:border-[#2DD4BF] bg-[#F2F8F7] dark:bg-[#162624]'
                  : 'border-[#EAE5DC] dark:border-[#262C29] hover:border-[#C9C1B4] dark:hover:border-[#3A433F]'
              }`}
            >
              <div className="text-[11px] text-[#57534E] dark:text-[#A8A29E]">آخرین اعلان حوزه</div>
              <div className="mt-1 text-sm font-bold text-[#1C1917] dark:text-[#F5F3EE] truncate">
                {latestNotice ? latestNotice.title : 'اعلان فعال تازه ثبت نشده'}
              </div>
              <div className="text-[11px] text-[#57534E] dark:text-[#A8A29E] truncate">
                {latestNotice ? latestNotice.entityName : 'اطلاعیه‌های منقضی حذف شده‌اند'}
              </div>
            </button>
          </div>

          {/* Inline Detail Drawer for tapped card */}
          {activeDetail && (
            <div className="mt-3 p-3.5 rounded-xl bg-[#FAF8F4] dark:bg-[#121614] border border-[#E7E2D8] dark:border-[#262B29] text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {activeDetail === 'clocks' && (
                <div>
                  <p className="font-semibold">
                    بغداد/نجف ({baghdad.isoDate} · {baghdad.weekdayFa}) — تهران ({tehran.isoDate} · {tehran.weekdayFa})
                  </p>
                  <p className="text-xs text-[#57534E] dark:text-[#A8A29E] mt-1">
                    محاسبه با منطقه زمانی دقیق <span className="ltr-inline">Asia/Baghdad</span> و <span className="ltr-inline">Asia/Tehran</span>.
                  </p>
                </div>
              )}
              {activeDetail === 'lunar' && (
                <div className="space-y-1 text-xs sm:text-sm">
                  <p>
                    <strong>محاسباتی:</strong> {formatHijriDateFa(calcHijri)}
                  </p>
                  <p>
                    <strong>تقویم رسمی ایران:</strong>{' '}
                    {iranAnnouncement && iranAnnouncement.hijriDay
                      ? `${iranAnnouncement.summary}`
                      : 'اطلاعات تازه تأیید نشده'}
                  </p>
                  <p>
                    <strong>دفتر آیت‌الله سیستانی:</strong>{' '}
                    {sistaniAnnouncement && sistaniAnnouncement.hijriDay
                      ? `${sistaniAnnouncement.summary}`
                      : 'اطلاعات تازه تأیید نشده'}
                  </p>
                </div>
              )}
              {activeDetail === 'holiday' && (
                <div className="text-xs sm:text-sm">
                  <p>
                    <strong>عراق:</strong>{' '}
                    {iqHolidayToday
                      ? iqHolidayToday.title
                      : iqWeekend
                      ? 'تعطیلی آخر هفته عراق (جمعه/شنبه)'
                      : 'تعطیلی رسمی تاییدشده ثبت نشده (نبود اطلاعیه به معنای باز بودن قطعی ادارات نیست)'}
                  </p>
                  <p className="mt-0.5">
                    <strong>ایران:</strong>{' '}
                    {irHolidayToday
                      ? irHolidayToday.title
                      : irWeekend
                      ? 'تعطیلی آخر هفته ایران (جمعه)'
                      : 'روز کاری عادی'}
                  </p>
                </div>
              )}
              {activeDetail === 'rate' && (
                <div className="text-xs sm:text-sm">
                  <p>
                    {activeIqd
                      ? `هر دینار معادل ${formatFaNumber(activeIqd, 2)} تومان (${iqdSource}).`
                      : 'نرخ تاییدشده فعال نیست. می‌توانید نرخ صرافی محله را دستی وارد کنید.'}
                  </p>
                </div>
              )}
              {activeDetail === 'notice' && (
                <div className="text-xs sm:text-sm">
                  <p className="font-semibold">
                    {latestNotice ? latestNotice.title : 'اطلاعیه تازه تاییدشده ثبت نشده است'}
                  </p>
                  <p className="text-[#57534E] dark:text-[#A8A29E] mt-0.5">
                    {latestNotice
                      ? latestNotice.shortSummaryFa
                      : 'نبود اطلاعیه به معنای دایر بودن قطعی دروس نیست.'}
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  const routeMap: Record<string, string> = {
                    clocks: '#/tool/10',
                    lunar: '#/tool/10',
                    holiday: '#/tool/11',
                    rate: '#/tool/1',
                    notice: '#/tool/19',
                  };
                  onNavigate(routeMap[activeDetail] ?? '#/');
                }}
                className="min-h-[44px] px-4 rounded-xl bg-[#0F5C5C] text-white dark:bg-[#2DD4BF] dark:text-[#0B1716] text-xs font-semibold hover:opacity-95 shrink-0 cursor-pointer whitespace-nowrap"
              >
                باز کردن صفحه کامل
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
