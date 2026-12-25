import React, { useState } from 'react';
import { Check, Plus, Printer, Trash2 } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { formatFaNumber, parseLocalizedNumber } from '../../lib/text';
import type { GuideRecord, HandoverItemState, SetupEssentialItem } from '../../types/data';

interface HousingChecklistsPageProps {
  toolId: 26 | 27;
  rentalGuide?: GuideRecord;
  handoverChecks: Record<string, HandoverItemState>;
  setupEssentials: SetupEssentialItem[];
  onChangeHandover: (next: Record<string, HandoverItemState>) => void;
  onChangeSetup: (next: SetupEssentialItem[]) => void;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onNavigate: (route: string) => void;
  onBack: () => void;
}

const HANDOVER_ITEMS = [
  { id: 'ho-water', label: 'فشار آب شهری، پمپ آب، مخزن پشت‌بام (تانكي) و نشتی شیرآلات' },
  { id: 'ho-elec', label: 'برق ملی، جعبه فیوز، سوییچ تبدیل برق مولّده و سلامت پریزها' },
  { id: 'ho-cool', label: 'عملکرد اسپلیت‌ها، کولر آبی (مبردة) و آبگرمکن (سخان)' },
  { id: 'ho-meters', label: 'ثبت عدد دقیق کنتور برق و آب و تسویه بدهی‌های قبلی مالک' },
  { id: 'ho-repairs', label: 'ثبت مکتوب تعمیرات توافق‌شده پیش از تحویل و مسئولیت هر طرف' },
  { id: 'ho-keys', label: 'تحویل کامل کلیدهای درب ورودی، حیاط، اتاق‌ها و قفل‌ها' },
  { id: 'ho-receipt', label: 'دریافت رسید امضاشده برای ودیعه (تأمينات)، اجاره اول و حق دلال' },
  { id: 'ho-deposit', label: 'درج دقیق شرایط و زمان بازگشت ودیعه در متن دو نسخه قرارداد' },
];

export const HousingChecklistsPage: React.FC<HousingChecklistsPageProps> = ({
  toolId,
  rentalGuide,
  handoverChecks,
  setupEssentials,
  onChangeHandover,
  onChangeSetup,
  isBookmarked,
  onToggleBookmark,
  onNavigate,
  onBack,
}) => {
  const [newGroup, setNewGroup] = useState('لوازم خانه');
  const [newLabel, setNewLabel] = useState('');

  const totalSetupSpent = setupEssentials.reduce(
    (sum, item) => sum + (Number.isFinite(item.actualCost) ? item.actualCost : 0),
    0
  );
  const acquiredCount = setupEssentials.filter((i) => i.acquired).length;

  const handleAddEssential = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    onChangeSetup([
      ...setupEssentials,
      {
        id: `es-${Date.now()}`,
        group: newGroup.trim() || 'سایر',
        label: newLabel.trim(),
        acquired: false,
        actualCost: 0,
      },
    ]);
    setNewLabel('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          toolId === 26
            ? 'راهنمای اجاره منزل و چک‌لیست بازدید و تحویل خانه'
            : 'چک‌لیست تشکیل خانه جدید و سکونت اولیه'
        }
        subtitle={
          toolId === 26
            ? 'پیش از امضای قرارداد و پرداخت ودیعه، وضعیت فنی، کنتورها، کلیدها و رسید را ثبت کنید.'
            : 'فهرست ضروریات خواب، آشپزی، آب شرب RO، گاز، ارتباطات و خدمات محله با ثبت وضعیت تهیه و هزینه واقعی.'
        }
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
        actions={
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[44px] px-3.5 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-white dark:bg-[#171B19] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>چاپ</span>
          </button>
        }
      />

      {/* Switcher */}
      <div className="no-print flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onNavigate('#/tool/26')}
          className={`min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-medium cursor-pointer ${
            toolId === 26
              ? 'bg-[#0F5C5C] text-white dark:bg-[#2DD4BF] dark:text-[#0B1716]'
              : 'bg-white dark:bg-[#171B19] border border-[#E7E2D8] dark:border-[#262B29]'
          }`}
        >
          ۲۶. راهنمای اجاره و چک‌لیست تحویل
        </button>
        <button
          type="button"
          onClick={() => onNavigate('#/tool/27')}
          className={`min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-medium cursor-pointer ${
            toolId === 27
              ? 'bg-[#0F5C5C] text-white dark:bg-[#2DD4BF] dark:text-[#0B1716]'
              : 'bg-white dark:bg-[#171B19] border border-[#E7E2D8] dark:border-[#262B29]'
          }`}
        >
          ۲۷. ضروریات تشکیل خانه و هزینه واقعی
        </button>
      </div>

      {/* TOOL 26 */}
      {toolId === 26 && (
        <div className="space-y-5">
          {/* Interactive handover checklist */}
          <section className="rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-4 sm:p-5 space-y-4">
            <h2 className="text-base font-bold">چک‌لیست بازدید و تحویل منزل (ذخیره محلی)</h2>
            <div className="divide-y divide-[#F0ECE4] dark:divide-[#232927]">
              {HANDOVER_ITEMS.map((item) => {
                const st = handoverChecks[item.id] ?? { checked: false, note: '' };
                return (
                  <div key={item.id} className="py-3.5 space-y-2">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={st.checked}
                        onChange={(e) =>
                          onChangeHandover({
                            ...handoverChecks,
                            [item.id]: { ...st, checked: e.target.checked },
                          })
                        }
                        className="mt-1 w-5 h-5 accent-[#0F5C5C] shrink-0"
                      />
                      <span className="text-sm font-semibold">{item.label}</span>
                    </label>
                    <input
                      type="text"
                      value={st.note}
                      onChange={(e) =>
                        onChangeHandover({
                          ...handoverChecks,
                          [item.id]: { ...st, note: e.target.value },
                        })
                      }
                      placeholder="یادداشت بازدید (مثلاً عدد کنتور، نقص مشاهده‌شده یا توافق تعمیر)..."
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[#E7E2D8] dark:border-[#262B29] bg-[#FAF8F4] dark:bg-[#121614] text-xs sm:text-sm"
                    />
                  </div>
                );
              })}
            </div>
          </section>

          {/* Practical rental guide */}
          {rentalGuide && (
            <section className="rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-base font-bold">نکات کلیدی اجاره منزل</h2>
                <span className="text-xs text-[#0F5C5C] dark:text-[#2DD4BF]">
                  نام عربی: {rentalGuide.arabicServiceName}
                </span>
              </div>
              <ol className="space-y-3">
                {rentalGuide.steps.map((s, idx) => (
                  <li key={idx} className="p-3.5 rounded-xl bg-[#FAF8F4] dark:bg-[#121614]">
                    <div className="text-sm font-bold">{s.title}</div>
                    <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A8A29E] mt-1">
                      {s.detail}
                    </p>
                  </li>
                ))}
              </ol>

              <div className="pt-3 border-t border-[#F0ECE4] dark:border-[#232927] space-y-2.5">
                <h3 className="text-sm font-bold">پرسش‌های آماده فارسی و عربی برای مالک یا دلال</h3>
                {rentalGuide.inquiryQuestions.map((q, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl border border-[#E7E2D8] dark:border-[#262B29] space-y-1 text-xs sm:text-sm"
                  >
                    <p className="font-medium">{q.fa}</p>
                    <p className="text-[#0F5C5C] dark:text-[#2DD4BF]">{q.ar}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* TOOL 27 */}
      {toolId === 27 && (
        <section className="rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#F0ECE4] dark:border-[#232927]">
            <div className="text-sm font-semibold tabular-nums">
              تهیه‌شده: {formatFaNumber(acquiredCount)} از {formatFaNumber(setupEssentials.length)} مورد
            </div>
            <div className="text-sm font-bold text-[#0F5C5C] dark:text-[#2DD4BF] tabular-nums">
              جمع هزینه واقعی ثبت‌شده: {formatFaNumber(totalSetupSpent)} دینار
            </div>
          </div>

          <div className="divide-y divide-[#F0ECE4] dark:divide-[#232927]">
            {setupEssentials.map((item) => (
              <div
                key={item.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="flex items-start gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeSetup(
                        setupEssentials.map((x) =>
                          x.id === item.id ? { ...x, acquired: !x.acquired } : x
                        )
                      )
                    }
                    aria-label={item.acquired ? 'علامت تهیه‌نشده' : 'علامت تهیه‌شده'}
                    className={`mt-0.5 min-h-[36px] min-w-[36px] rounded-lg border inline-flex items-center justify-center shrink-0 cursor-pointer ${
                      item.acquired
                        ? 'bg-emerald-700 border-emerald-700 text-white'
                        : 'border-[#DDD6C8] dark:border-[#2C3330]'
                    }`}
                  >
                    {item.acquired && <Check className="w-4 h-4" />}
                  </button>
                  <div>
                    <div
                      className={`text-sm font-semibold ${
                        item.acquired ? 'line-through text-[#57534E] dark:text-[#A8A29E]' : ''
                      }`}
                    >
                      {item.label}
                    </div>
                    <div className="text-xs text-[#78716C]">{item.group}</div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    aria-label={`هزینه واقعی ${item.label}`}
                    value={item.actualCost ? String(item.actualCost) : ''}
                    onChange={(e) => {
                      const val = Math.max(0, parseLocalizedNumber(e.target.value) ?? 0);
                      onChangeSetup(
                        setupEssentials.map((x) =>
                          x.id === item.id ? { ...x, actualCost: val } : x
                        )
                      );
                    }}
                    placeholder="هزینه (دینار)"
                    className="w-32 min-h-[42px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => onChangeSetup(setupEssentials.filter((x) => x.id !== item.id))}
                    aria-label={`حذف ${item.label}`}
                    className="min-h-[42px] min-w-[42px] rounded-xl text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 inline-flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddEssential}
            className="no-print pt-3 border-t border-[#E7E2D8] dark:border-[#262B29] grid grid-cols-1 sm:grid-cols-12 gap-2.5"
          >
            <input
              type="text"
              value={newGroup}
              onChange={(e) => setNewGroup(e.target.value)}
              placeholder="گروه (مثلاً آشپزی)"
              className="sm:col-span-3 min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm"
            />
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="مورد جدید ضروریات خانه..."
              className="sm:col-span-7 min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm"
            />
            <button
              type="submit"
              className="sm:col-span-2 min-h-[44px] px-3 rounded-xl bg-[#0F5C5C] text-white dark:bg-[#2DD4BF] dark:text-[#0B1716] text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>افزودن</span>
            </button>
          </form>
        </section>
      )}
    </div>
  );
};
