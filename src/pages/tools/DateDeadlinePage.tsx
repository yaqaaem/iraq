import React, { useMemo, useState } from 'react';
import { BellPlus, CalendarClock, CalendarRange, Download } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import { jalaaliToGregorian } from '../../lib/calendar';
import {
  buildOccasionIcs,
  calculateDateDeadline,
  calculateDateRangeDetails,
  downloadIcsFile,
} from '../../lib/iraqV3Extras';
import { formatFaNumber } from '../../lib/text';
import type { DocumentReminder } from '../../types/data';

interface DateDeadlinePageProps {
  onAddReminder: (reminder: Omit<DocumentReminder, 'id'>) => void;
  onNavigate: (route: string) => void;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onBack: () => void;
}

const PRESETS = [
  { label: '۱۰ روز (نمونه محاسباتی)', days: 10, docType: 'residency' as const },
  { label: '۱۵ روز (نمونه محاسباتی)', days: 15, docType: 'residency' as const },
  { label: '۳۰ روز (نمونه محاسباتی)', days: 30, docType: 'visa' as const },
  { label: '۹۰ روز (نمونه محاسباتی)', days: 90, docType: 'residency' as const },
  { label: '۱۸۰ روز (۶ ماهه)', days: 180, docType: 'residency' as const },
  { label: '۳۶۵ روز (یک‌ساله)', days: 365, docType: 'residency' as const },
];

export const DateDeadlinePage: React.FC<DateDeadlinePageProps> = ({
  onAddReminder,
  onNavigate,
  isBookmarked,
  onToggleBookmark,
  onBack,
}) => {
  const { showToast } = useToast();
  const todayIso = new Date().toISOString().slice(0, 10);

  const [tab, setTab] = useState<'deadline' | 'diff'>('deadline');

  // Tab A: Deadline calculator
  const [startIso, setStartIso] = useState(todayIso);
  const [offsetDays, setOffsetDays] = useState<number>(30);
  const [deadlineTitle, setDeadlineTitle] = useState('مهلت تمدید ویزا / اقامت');
  const [docType, setDocType] = useState<DocumentReminder['docType']>('residency');

  // Tab B: Range diff
  const [diffMode, setDiffMode] = useState<'gregorian' | 'jalaali'>('gregorian');
  const [rangeStartIso, setRangeStartIso] = useState(todayIso);
  const [rangeEndIso, setRangeEndIso] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 45);
    return d.toISOString().slice(0, 10);
  });
  const [jy1, setJy1] = useState('1405');
  const [jm1, setJm1] = useState('1');
  const [jd1, setJd1] = useState('1');
  const [jy2, setJy2] = useState('1405');
  const [jm2, setJm2] = useState('6');
  const [jd2, setJd2] = useState('31');

  const deadlineResult = useMemo(
    () => calculateDateDeadline(startIso, offsetDays, todayIso),
    [startIso, offsetDays, todayIso]
  );

  const effectiveRange = useMemo(() => {
    if (diffMode === 'gregorian') {
      return { start: rangeStartIso, end: rangeEndIso };
    }
    const pad = (n: number) => String(n).padStart(2, '0');
    const g1 = jalaaliToGregorian(
      Number(jy1) || 1405,
      Math.min(12, Math.max(1, Number(jm1) || 1)),
      Math.min(31, Math.max(1, Number(jd1) || 1))
    );
    const g2 = jalaaliToGregorian(
      Number(jy2) || 1405,
      Math.min(12, Math.max(1, Number(jm2) || 1)),
      Math.min(31, Math.max(1, Number(jd2) || 1))
    );
    return {
      start: `${g1.year}-${pad(g1.month)}-${pad(g1.day)}`,
      end: `${g2.year}-${pad(g2.month)}-${pad(g2.day)}`,
    };
  }, [diffMode, rangeStartIso, rangeEndIso, jy1, jm1, jd1, jy2, jm2, jd2]);

  const rangeResult = useMemo(
    () => calculateDateRangeDetails(effectiveRange.start, effectiveRange.end),
    [effectiveRange]
  );

  const handleSaveReminder = () => {
    if (!deadlineResult) return;
    onAddReminder({
      alias: deadlineTitle.trim() || 'مهلت ثبت‌شده',
      docType,
      expiryDate: deadlineResult.isoDate,
      note: `محاسبه‌شده از ${startIso} به مدت ${offsetDays} روز (${deadlineResult.jalaaliLabel})`,
    });
    showToast('در بخش «یادآور گذرنامه و اقامت» ذخیره شد');
  };

  const handleDownloadIcs = () => {
    if (!deadlineResult) return;
    const ics = buildOccasionIcs(
      deadlineTitle.trim() || 'سررسید مهلت در عراق',
      deadlineResult.isoDate,
      `تاریخ شمسی: ${deadlineResult.jalaaliLabel} | ثبت‌شده از سامانه عراقیار (emam.my)`
    );
    downloadIcsFile(`iraqyar-deadline-${deadlineResult.isoDate}.ics`, ics);
    showToast('فایل تقویم (.ics) دانلود شد');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="فاصله‌سنج تاریخ و محاسبه مهلت ویزا و اقامت"
        subtitle="تاریخ سررسید را از مدت درج‌شده در مدرک یا اعلام مرجع رسمی حساب کنید. اعداد آماده نمونه محاسباتی‌اند، نه مهلت قانونی فحص، ویزا یا اقامت."
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab('deadline')}
          className={`jk-chip !min-h-[42px] !px-4 !text-xs ${tab === 'deadline' ? 'jk-chip-on' : ''}`}
        >
          <CalendarClock className="w-4 h-4" />
          <span>محاسبه تاریخ پایان مهلت</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('diff')}
          className={`jk-chip !min-h-[42px] !px-4 !text-xs ${tab === 'diff' ? 'jk-chip-on' : ''}`}
        >
          <CalendarRange className="w-4 h-4" />
          <span>فاصله دقیق بین دو تاریخ</span>
        </button>
      </div>

      {tab === 'deadline' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 jk-card p-5 space-y-4">
            <div>
              <label className="block text-xs font-extrabold text-[var(--ink)] mb-1">
                عنوان مهلت (برای یادآور یا تقویم)
              </label>
              <input
                type="text"
                value={deadlineTitle}
                onChange={(e) => setDeadlineTitle(e.target.value)}
                className="jk-field w-full min-h-[42px] px-3 text-xs font-bold"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-extrabold text-[var(--ink)] mb-1">
                  تاریخ شروع (میلادی)
                </label>
                <input
                  type="date"
                  value={startIso}
                  onChange={(e) => setStartIso(e.target.value)}
                  dir="ltr"
                  className="jk-field w-full min-h-[42px] px-3 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-[var(--ink)] mb-1">
                  تعداد روز (مثبت یا منفی)
                </label>
                <input
                  type="number"
                  value={offsetDays}
                  onChange={(e) => setOffsetDays(Number(e.target.value) || 0)}
                  dir="ltr"
                  className="jk-field w-full min-h-[42px] px-3 text-xs font-bold"
                />
              </div>
            </div>

            <div>
              <div className="text-xs font-extrabold text-[var(--ink)] mb-2">
                بازهٔ آماده مهلت‌های اداری عراق
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((p) => (
                  <button
                    key={p.days}
                    type="button"
                    onClick={() => {
                      setOffsetDays(p.days);
                      setDeadlineTitle(p.label);
                      setDocType(p.docType);
                    }}
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                      offsetDays === p.days
                        ? 'bg-[var(--ink)] text-[var(--paper)] border-[var(--ink)]'
                        : 'bg-[var(--surface)] text-[var(--ink)] border-[var(--edge)] hover:bg-[var(--paper-2)]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 jk-card p-5 space-y-4">
            <h2 className="text-sm font-black text-[var(--ink)]">تاریخ پایان مهلت</h2>
            {deadlineResult ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-[var(--r)] border border-[var(--edge-strong)] bg-[var(--blue)]/30 p-3.5">
                    <div className="text-[11px] font-bold text-[var(--ink)]/75">تاریخ شمسی</div>
                    <div className="mt-1 text-base font-black text-[var(--ink)]">
                      {deadlineResult.weekdayFa} {deadlineResult.jalaaliLabel}
                    </div>
                  </div>
                  <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-3.5">
                    <div className="text-[11px] font-bold text-[var(--ink-2)]">تاریخ میلادی</div>
                    <div className="mt-1 text-base font-black text-[var(--ink)]">
                      {deadlineResult.gregorianLabel}
                    </div>
                    <div className="text-[11px] font-mono text-[var(--ink-2)] mt-0.5" dir="ltr">
                      {deadlineResult.isoDate}
                    </div>
                  </div>
                  <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-3.5">
                    <div className="text-[11px] font-bold text-[var(--ink-2)]">قمری محاسباتی</div>
                    <div className="mt-1 text-base font-black text-[var(--ink)]">
                      {deadlineResult.hijriCalculatedLabel}
                    </div>
                    <div className="text-[10px] text-[var(--ink-2)] mt-0.5">تقریبی (غیر استهلالی)</div>
                  </div>
                </div>

                <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] px-4 py-3 text-xs font-bold text-[var(--ink)]">
                  {deadlineResult.daysFromToday > 0
                    ? `تا این سررسید ${formatFaNumber(deadlineResult.daysFromToday)} روز باقی مانده است.`
                    : deadlineResult.daysFromToday === 0
                      ? 'این سررسید دقیقاً امروز است!'
                      : `این تاریخ ${formatFaNumber(Math.abs(deadlineResult.daysFromToday))} روز پیش گذشته است.`}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleSaveReminder}
                    className="jk-btn jk-btn-primary !min-h-[40px] !px-4 !text-xs"
                  >
                    <BellPlus className="w-4 h-4" />
                    <span>افزودن به یادآور مدارک</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadIcs}
                    className="jk-btn !min-h-[40px] !px-4 !text-xs"
                  >
                    <Download className="w-4 h-4" />
                    <span>افزودن به تقویم گوشی (.ics)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('#/tool/39')}
                    className="text-xs font-extrabold text-[var(--ink)] underline underline-offset-4 px-2 py-1 cursor-pointer"
                  >
                    مشاهده فهرست یادآورها
                  </button>
                </div>
              </>
            ) : (
              <p className="text-xs text-[var(--ink-2)]">تاریخ شروع معتبری انتخاب کنید.</p>
            )}
          </div>
        </div>
      ) : (
        <div className="jk-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-black text-[var(--ink)]">محاسبه فاصله دقیق بین دو تاریخ</h2>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setDiffMode('gregorian')}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                  diffMode === 'gregorian'
                    ? 'bg-[var(--ink)] text-[var(--paper)]'
                    : 'bg-[var(--paper-2)] text-[var(--ink)] border border-[var(--edge)]'
                }`}
              >
                ورودی میلادی
              </button>
              <button
                type="button"
                onClick={() => setDiffMode('jalaali')}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                  diffMode === 'jalaali'
                    ? 'bg-[var(--ink)] text-[var(--paper)]'
                    : 'bg-[var(--paper-2)] text-[var(--ink)] border border-[var(--edge)]'
                }`}
              >
                ورودی شمسی
              </button>
            </div>
          </div>

          {diffMode === 'gregorian' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-extrabold text-[var(--ink)] mb-1">از تاریخ</label>
                <input
                  type="date"
                  value={rangeStartIso}
                  onChange={(e) => setRangeStartIso(e.target.value)}
                  dir="ltr"
                  className="jk-field w-full min-h-[42px] px-3 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-[var(--ink)] mb-1">تا تاریخ</label>
                <input
                  type="date"
                  value={rangeEndIso}
                  onChange={(e) => setRangeEndIso(e.target.value)}
                  dir="ltr"
                  className="jk-field w-full min-h-[42px] px-3 text-xs font-bold"
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <div className="text-xs font-extrabold text-[var(--ink)]">از تاریخ (سال / ماه / روز شمسی)</div>
                <div className="grid grid-cols-3 gap-2" dir="ltr">
                  <input value={jy1} onChange={(e) => setJy1(e.target.value)} placeholder="1405" className="jk-field min-h-[40px] px-2.5 text-xs font-bold" />
                  <input value={jm1} onChange={(e) => setJm1(e.target.value)} placeholder="1" className="jk-field min-h-[40px] px-2.5 text-xs font-bold" />
                  <input value={jd1} onChange={(e) => setJd1(e.target.value)} placeholder="1" className="jk-field min-h-[40px] px-2.5 text-xs font-bold" />
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-xs font-extrabold text-[var(--ink)]">تا تاریخ (سال / ماه / روز شمسی)</div>
                <div className="grid grid-cols-3 gap-2" dir="ltr">
                  <input value={jy2} onChange={(e) => setJy2(e.target.value)} placeholder="1405" className="jk-field min-h-[40px] px-2.5 text-xs font-bold" />
                  <input value={jm2} onChange={(e) => setJm2(e.target.value)} placeholder="6" className="jk-field min-h-[40px] px-2.5 text-xs font-bold" />
                  <input value={jd2} onChange={(e) => setJd2(e.target.value)} placeholder="31" className="jk-field min-h-[40px] px-2.5 text-xs font-bold" />
                </div>
              </div>
            </div>
          )}

          {rangeResult && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              <div className="rounded-[var(--r)] border border-[var(--edge-strong)] bg-[var(--blue)]/30 p-3.5">
                <div className="text-[11px] font-bold text-[var(--ink)]/75">کل فاصله</div>
                <div className="mt-1 text-lg font-black text-[var(--ink)] tabular-nums">
                  {formatFaNumber(rangeResult.absDays)} روز
                </div>
                <div className="text-[10px] text-[var(--ink)]/70">
                  {formatFaNumber(rangeResult.weeks)} هفته و {formatFaNumber(rangeResult.remainingDays)} روز
                </div>
              </div>
              <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-3.5">
                <div className="text-[11px] font-bold text-[var(--ink-2)]">معادل تقریبی ماه</div>
                <div className="mt-1 text-lg font-black text-[var(--ink)] tabular-nums">
                  {formatFaNumber(rangeResult.approxMonths, 1)} ماه
                </div>
              </div>
              <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-3.5">
                <div className="text-[11px] font-bold text-[var(--ink-2)]">روز کاری عراق (یکشنبه تا پنجشنبه)</div>
                <div className="mt-1 text-lg font-black text-[var(--ink)] tabular-nums">
                  {formatFaNumber(rangeResult.iraqWorkingDays)} روز
                </div>
              </div>
              <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-3.5">
                <div className="text-[11px] font-bold text-[var(--ink-2)]">روز کاری ایران (شنبه تا چهارشنبه)</div>
                <div className="mt-1 text-lg font-black text-[var(--ink)] tabular-nums">
                  {formatFaNumber(rangeResult.iranWorkingDays)} روز
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
