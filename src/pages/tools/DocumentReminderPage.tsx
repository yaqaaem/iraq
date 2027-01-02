import React, { useState } from 'react';
import { CalendarPlus, Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import { daysBetweenIso, getZonedParts } from '../../lib/calendar';
import { buildReminderIcs } from '../../lib/iraqExtras';
import { buildDocumentReminderEvents, downloadIcsFile, generateIcsCalendar } from '../../lib/icsExport';
import { formatFaNumber } from '../../lib/text';
import type { DocumentReminder } from '../../types/data';

interface DocumentReminderPageProps {
  reminders: DocumentReminder[];
  onChange: (next: DocumentReminder[]) => void;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onBack: () => void;
}

const DOC_TYPES: Record<DocumentReminder['docType'], string> = {
  passport: 'گذرنامه',
  residency: 'اقامت عراق',
  visa: 'روادید / مهلت ورود',
  other: 'سایر مدارک',
};

export const DocumentReminderPage: React.FC<DocumentReminderPageProps> = ({
  reminders,
  onChange,
  isBookmarked,
  onToggleBookmark,
  onBack,
}) => {
  const [alias, setAlias] = useState('');
  const [docType, setDocType] = useState<DocumentReminder['docType']>('residency');
  const [expiryDate, setExpiryDate] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const { showToast } = useToast();

  const todayIso = getZonedParts(new Date(), 'Asia/Baghdad').isoDate;

  const setPresetMonths = (monthsAhead: number) => {
    const d = new Date();
    d.setMonth(d.getMonth() + monthsAhead);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    setExpiryDate(iso);
  };

  const handleDownloadIcs = (r: DocumentReminder) => {
    const ics = buildReminderIcs(r, DOC_TYPES[r.docType]);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `iraqyar-${r.docType}-${r.expiryDate}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('فایل یادآور تقویم (.ics) با هشدار ۳۰ و ۷ روزه ذخیره شد');
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!alias.trim()) {
      setError('لطفاً یک نام مستعار (مثلاً سرپرست، همسر، فرزند ۱) وارد کنید.');
      return;
    }
    if (!expiryDate) {
      setError('لطفاً تاریخ انقضا را مشخص کنید.');
      return;
    }
    const item: DocumentReminder = {
      id: `rem-${Date.now()}`,
      alias: alias.trim(),
      docType,
      expiryDate,
      note: note.trim(),
    };
    onChange([...reminders, item]);
    setAlias('');
    setExpiryDate('');
    setNote('');
    showToast('سررسید مدرک در مرورگر ثبت شد');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="یادآور گذرنامه و اقامت خانواده"
        subtitle="نام مستعار و تاریخ انقضا و یادداشت اختیاری در مرورگر ذخیره می‌شوند؛ شماره گذرنامه یا اطلاعات حساس را در یادداشت وارد نکنید. هشدار فایل تقویم به برنامه تقویم مقصد بستگی دارد."
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
        actions={
          reminders.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                const events = buildDocumentReminderEvents(reminders);
                const ics = generateIcsCalendar(events, 'یادآور مدارک عراقیار');
                downloadIcsFile('iraqyar-all-documents.ics', ics);
                showToast(`همه ${formatFaNumber(events.length)} یادآور در یک فایل تقویم (.ics) ذخیره شدند`);
              }}
              className="jk-btn jk-btn-primary !min-h-[40px] !text-xs"
            >
              <CalendarPlus className="w-4 h-4" />
              <span>خروجی یکجای تقویم (.ics)</span>
            </button>
          ) : undefined
        }
      />

      <form
        onSubmit={handleAdd}
        className="jk-card p-4 sm:p-5 space-y-4"
      >
        <h2 className="text-base font-bold">افزودن تاریخ سررسید جدید</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label htmlFor="rem-alias" className="block text-xs font-semibold mb-1.5">
              نام مستعار عضو خانواده
            </label>
            <input
              id="rem-alias"
              type="text"
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              placeholder="مثلاً: سرپرست یا فرزند اول"
              className="w-full min-h-[44px] px-3 rounded-xl jk-field text-sm"
            />
          </div>
          <div>
            <label htmlFor="rem-type" className="block text-xs font-semibold mb-1.5">
              نوع مدرک
            </label>
            <select
              id="rem-type"
              value={docType}
              onChange={(e) => setDocType(e.target.value as DocumentReminder['docType'])}
              className="w-full min-h-[44px] px-3 rounded-xl jk-field text-sm cursor-pointer"
            >
              {Object.entries(DOC_TYPES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rem-date" className="block text-xs font-semibold mb-1.5">
              تاریخ انقضا (میلادی)
            </label>
            <input
              id="rem-date"
              type="date"
              dir="ltr"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl jk-field text-sm tabular-nums"
            />
            <div className="flex flex-wrap gap-1 mt-1.5">
              {[
                { label: '+۳ ماه', m: 3 },
                { label: '+۶ ماه', m: 6 },
                { label: '+۱ سال', m: 12 },
              ].map((p) => (
                <button
                  key={p.m}
                  type="button"
                  onClick={() => setPresetMonths(p.m)}
                  className="text-[11px] font-bold px-2 py-0.5 rounded-md border border-[var(--edge)] bg-[var(--paper-2)] hover:border-[var(--edge-strong)] cursor-pointer"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label htmlFor="rem-note" className="block text-xs font-semibold mb-1.5">
              یادداشت کوتاه (اختیاری)
            </label>
            <input
              id="rem-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="بدون درج شماره گذرنامه"
              className="w-full min-h-[44px] px-3 rounded-xl jk-field text-sm"
            />
          </div>
        </div>

        {error && <p className="text-xs text-rose-700 dark:text-rose-400 font-medium">{error}</p>}

        <button
          type="submit"
          className="min-h-[44px] px-5 rounded-xl bg-[var(--ink)] text-[var(--paper)] border border-[var(--ink)] shadow-[var(--sh-sm)] jk-press text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>ثبت در یادآور محلی</span>
        </button>
      </form>

      <div className="jk-card p-4 sm:p-5">
        <h2 className="text-base font-bold mb-3">فهرست سررسیدهای ثبت‌شده</h2>
        {reminders.length === 0 ? (
          <p className="text-sm text-[var(--ink-2)]">
            هنوز سررسیدی ثبت نشده است. با افزودن تاریخ انقضای اقامت یا گذرنامه، وضعیت هشدار رنگی و متنی اینجا نمایش داده می‌شود.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-[var(--edge)] text-xs text-[var(--ink-2)]">
                  <th className="py-2.5 px-2 text-right">نام مستعار</th>
                  <th className="py-2.5 px-2 text-right">مدرک</th>
                  <th className="py-2.5 px-2 text-right">تاریخ انقضا</th>
                  <th className="py-2.5 px-2 text-right">وضعیت</th>
                  <th className="py-2.5 px-2 text-right">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line-soft)]">
                {reminders
                  .slice()
                  .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))
                  .map((r) => {
                    const diff = daysBetweenIso(todayIso, r.expiryDate);
                    let statusText = `${formatFaNumber(diff)} روز مانده (معتبر)`;
                    let statusClass = 'text-emerald-700 dark:text-emerald-400';
                    if (diff < 0) {
                      statusText = `منقضی‌شده (${formatFaNumber(Math.abs(diff))} روز پیش)`;
                      statusClass = 'text-rose-700 dark:text-rose-400 font-bold';
                    } else if (diff <= 30) {
                      statusText = `فوری: ${formatFaNumber(diff)} روز مانده`;
                      statusClass = 'text-rose-700 dark:text-rose-400 font-bold';
                    } else if (diff <= 90) {
                      statusText = `نزدیک به انقضا: ${formatFaNumber(diff)} روز مانده`;
                      statusClass = 'text-amber-700 dark:text-amber-400 font-semibold';
                    }

                    return (
                      <tr key={r.id}>
                        <td className="py-3 px-2 font-semibold">
                          <div>{r.alias}</div>
                          {r.note && (
                            <div className="text-xs font-normal text-[var(--ink-2)]">
                              {r.note}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-2">{DOC_TYPES[r.docType]}</td>
                        <td className="py-3 px-2 ltr-inline text-right tabular-nums">
                          {r.expiryDate}
                        </td>
                        <td className={`py-3 px-2 tabular-nums ${statusClass}`}>{statusText}</td>
                        <td className="py-3 px-2">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDownloadIcs(r)}
                              title="خروجی تقویم موبایل (.ics) با هشدار ۳۰ و ۷ روزه"
                              className="jk-btn !min-h-[36px] !px-2.5 !text-xs"
                            >
                              <CalendarPlus className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">تقویم</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onChange(reminders.filter((x) => x.id !== r.id));
                                showToast('یادآور حذف شد');
                              }}
                              aria-label={`حذف یادآور ${r.alias}`}
                              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
