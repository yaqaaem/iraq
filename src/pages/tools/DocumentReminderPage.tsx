import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { daysBetweenIso, getZonedParts } from '../../lib/calendar';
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

  const todayIso = getZonedParts(new Date(), 'Asia/Baghdad').isoDate;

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
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="یادآور گذرنامه و اقامت خانواده"
        subtitle="فقط با نام مستعار و تاریخ انقضا روی مرورگر خودتان ذخیره می‌شود. شماره گذرنامه، اطلاعات بانکی و تصویر مدرک هرگز جمع‌آوری نمی‌شود."
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      <form
        onSubmit={handleAdd}
        className="rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-4 sm:p-5 space-y-4"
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
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm"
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
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm cursor-pointer"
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
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm tabular-nums"
            />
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
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm"
            />
          </div>
        </div>

        {error && <p className="text-xs text-rose-700 dark:text-rose-400 font-medium">{error}</p>}

        <button
          type="submit"
          className="min-h-[44px] px-5 rounded-xl bg-[#0F5C5C] text-white dark:bg-[#2DD4BF] dark:text-[#0B1716] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>ثبت در یادآور محلی</span>
        </button>
      </form>

      <div className="rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-4 sm:p-5">
        <h2 className="text-base font-bold mb-3">فهرست سررسیدهای ثبت‌شده</h2>
        {reminders.length === 0 ? (
          <p className="text-sm text-[#57534E] dark:text-[#A8A29E]">
            هنوز سررسیدی ثبت نشده است. با افزودن تاریخ انقضای اقامت یا گذرنامه، وضعیت هشدار رنگی و متنی اینجا نمایش داده می‌شود.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-[#E7E2D8] dark:border-[#262B29] text-xs text-[#57534E] dark:text-[#A8A29E]">
                  <th className="py-2.5 px-2 text-right">نام مستعار</th>
                  <th className="py-2.5 px-2 text-right">مدرک</th>
                  <th className="py-2.5 px-2 text-right">تاریخ انقضا</th>
                  <th className="py-2.5 px-2 text-right">وضعیت</th>
                  <th className="py-2.5 px-2 text-right">حذف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE4] dark:divide-[#232927]">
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
                            <div className="text-xs font-normal text-[#57534E] dark:text-[#A8A29E]">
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
                          <button
                            type="button"
                            onClick={() => onChange(reminders.filter((x) => x.id !== r.id))}
                            aria-label={`حذف یادآور ${r.alias}`}
                            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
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
