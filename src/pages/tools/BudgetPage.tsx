import React, { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { calculateSettlementBudget, evaluateHouseOption } from '../../lib/finance';
import { formatFaNumber, parseLocalizedNumber } from '../../lib/text';
import type { BudgetRow, HouseOption } from '../../types/data';

interface BudgetPageProps {
  currency: 'IQD' | 'TOMAN' | 'USD';
  members: number;
  rows: BudgetRow[];
  houseA: HouseOption;
  houseB: HouseOption;
  onChangeCurrency: (c: 'IQD' | 'TOMAN' | 'USD') => void;
  onChangeMembers: (n: number) => void;
  onChangeRows: (rows: BudgetRow[]) => void;
  onChangeHouses: (a: HouseOption, b: HouseOption) => void;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onBack: () => void;
}

const CURRENCY_LABELS = {
  IQD: 'دینار عراق',
  TOMAN: 'تومان ایران',
  USD: 'دلار آمریکا',
};

const CAT_LABELS: Record<BudgetRow['category'], string> = {
  initial: 'خرید و هزینه اولیه (یک‌بار)',
  deposit: 'ودیعه قابل بازگشت',
  monthly: 'مخارج ماهانه',
};

export const BudgetPage: React.FC<BudgetPageProps> = ({
  currency,
  members,
  rows,
  houseA,
  houseB,
  onChangeCurrency,
  onChangeMembers,
  onChangeRows,
  onChangeHouses,
  isBookmarked,
  onToggleBookmark,
  onBack,
}) => {
  const [newLabel, setNewLabel] = useState('');
  const [newCat, setNewCat] = useState<BudgetRow['category']>('monthly');
  const [newAmount, setNewAmount] = useState('');
  const [newPerMember, setNewPerMember] = useState(false);

  const summary = useMemo(() => calculateSettlementBudget(rows, members), [rows, members]);
  const evalA = useMemo(() => evaluateHouseOption(houseA), [houseA]);
  const evalB = useMemo(() => evaluateHouseOption(houseB), [houseB]);
  const unit = CURRENCY_LABELS[currency];

  const handleAddRow = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseLocalizedNumber(newAmount) ?? 0;
    if (!newLabel.trim() || amt < 0) return;
    onChangeRows([
      ...rows,
      {
        id: `br-${Date.now()}`,
        label: newLabel.trim(),
        category: newCat,
        amount: amt,
        perMember: newPerMember,
      },
    ]);
    setNewLabel('');
    setNewAmount('');
    setNewPerMember(false);
  };

  const updateRowAmount = (id: string, val: string) => {
    const parsed = parseLocalizedNumber(val);
    onChangeRows(
      rows.map((r) => (r.id === id ? { ...r, amount: parsed !== null && parsed >= 0 ? parsed : 0 } : r))
    );
  };

  const updateHouseField = (
    which: 'A' | 'B',
    field: keyof HouseOption,
    raw: string
  ) => {
    const target = which === 'A' ? houseA : houseB;
    const nextVal = field === 'name' ? raw : Math.max(0, parseLocalizedNumber(raw) ?? 0);
    const updated = { ...target, [field]: nextVal } as HouseOption;
    if (which === 'A') onChangeHouses(updated, houseB);
    else onChangeHouses(houseA, updated);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="برآوردگر هزینه‌های اولیه، بودجه ماهانه و مقایسه دو خانه"
        subtitle="خرید اولیه، ودیعه قابل بازگشت، مخارج ماهانه و نقدینگی ماه اول جداگانه محاسبه می‌شوند و پرداخت ماه اول دوباره شمرده نمی‌شود."
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-4">
          <div className="text-xs text-[#57534E] dark:text-[#A8A29E]">جمع خرید اولیه</div>
          <div className="mt-1.5 text-lg sm:text-xl font-bold tabular-nums">
            {formatFaNumber(summary.initialPurchase)} <span className="text-xs font-normal">{unit}</span>
          </div>
        </div>
        <div className="rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-4">
          <div className="text-xs text-[#57534E] dark:text-[#A8A29E]">ودیعه قابل بازگشت</div>
          <div className="mt-1.5 text-lg sm:text-xl font-bold tabular-nums">
            {formatFaNumber(summary.refundableDeposit)} <span className="text-xs font-normal">{unit}</span>
          </div>
        </div>
        <div className="rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-4">
          <div className="text-xs text-[#57534E] dark:text-[#A8A29E]">خرج ماهانه ثابت</div>
          <div className="mt-1.5 text-lg sm:text-xl font-bold tabular-nums">
            {formatFaNumber(summary.monthlyExpense)} <span className="text-xs font-normal">{unit}</span>
          </div>
        </div>
        <div className="rounded-2xl border border-[#0F5C5C]/40 dark:border-[#2DD4BF]/40 bg-[#F0F7F6] dark:bg-[#142624] p-4">
          <div className="text-xs text-[#0F5C5C] dark:text-[#2DD4BF]">
            نقدینگی لازم ماه اول (اولیه + ودیعه + ۱ ماه)
          </div>
          <div className="mt-1.5 text-lg sm:text-xl font-bold tabular-nums text-[#0F5C5C] dark:text-[#2DD4BF]">
            {formatFaNumber(summary.firstMonthCashNeeded)} <span className="text-xs font-normal">{unit}</span>
          </div>
        </div>
      </div>

      {/* Controls & Editable Rows */}
      <section className="rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold">ردیف‌های بودجه قابل ویرایش</h2>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-semibold">
              <span>تعداد اعضای خانواده:</span>
              <input
                type="number"
                min={1}
                max={20}
                dir="ltr"
                value={members}
                onChange={(e) => onChangeMembers(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="w-20 min-h-[40px] px-2.5 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm tabular-nums"
              />
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold">
              <span>واحد:</span>
              <select
                value={currency}
                onChange={(e) => onChangeCurrency(e.target.value as 'IQD' | 'TOMAN' | 'USD')}
                className="min-h-[40px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-xs cursor-pointer"
              >
                <option value="IQD">دینار عراق</option>
                <option value="TOMAN">تومان ایران</option>
                <option value="USD">دلار آمریکا</option>
              </select>
            </label>
          </div>
        </div>

        <div className="divide-y divide-[#F0ECE4] dark:divide-[#232927]">
          {rows.map((row) => (
            <div
              key={row.id}
              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
            >
              <div className="min-w-0">
                <div className="text-sm font-semibold">{row.label}</div>
                <div className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                  {CAT_LABELS[row.category]}
                  {row.perMember ? ` · ضربدر ${formatFaNumber(members)} نفر` : ''}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  aria-label={`مبلغ ${row.label}`}
                  value={String(row.amount)}
                  onChange={(e) => updateRowAmount(row.id, e.target.value)}
                  className="w-36 min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => onChangeRows(rows.filter((r) => r.id !== row.id))}
                  aria-label={`حذف ${row.label}`}
                  className="min-h-[44px] min-w-[44px] rounded-xl text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 inline-flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Add row form */}
        <form
          onSubmit={handleAddRow}
          className="pt-4 border-t border-[#E7E2D8] dark:border-[#262B29] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
        >
          <div className="sm:col-span-4">
            <label htmlFor="new-b-label" className="block text-xs font-semibold mb-1">
              عنوان ردیف جدید
            </label>
            <input
              id="new-b-label"
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="مثلاً: شهریه مدرسه یا سرویس"
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm"
            />
          </div>
          <div className="sm:col-span-3">
            <label htmlFor="new-b-cat" className="block text-xs font-semibold mb-1">
              دسته
            </label>
            <select
              id="new-b-cat"
              value={newCat}
              onChange={(e) => setNewCat(e.target.value as BudgetRow['category'])}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-xs cursor-pointer"
            >
              <option value="initial">خرید اولیه</option>
              <option value="deposit">ودیعه قابل بازگشت</option>
              <option value="monthly">خرج ماهانه</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="new-b-amt" className="block text-xs font-semibold mb-1">
              مبلغ ({unit})
            </label>
            <input
              id="new-b-amt"
              type="text"
              inputMode="decimal"
              dir="ltr"
              value={newAmount}
              onChange={(e) => setNewAmount(e.target.value)}
              placeholder="0"
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm tabular-nums"
            />
          </div>
          <div className="sm:col-span-3 flex items-center gap-2">
            <label className="text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={newPerMember}
                onChange={(e) => setNewPerMember(e.target.checked)}
                className="w-4 h-4 accent-[#0F5C5C]"
              />
              <span>به‌ازای هر نفر</span>
            </label>
            <button
              type="submit"
              className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#0F5C5C] text-white dark:bg-[#2DD4BF] dark:text-[#0B1716] text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>افزودن</span>
            </button>
          </div>
        </form>
      </section>

      {/* Two-House Comparison */}
      <section className="rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-4 sm:p-5 space-y-4">
        <div>
          <h2 className="text-base font-bold">مقایسه دو گزینه منزل (با لحاظ واسطه، رفت‌وآمد، مولّده و خدمات)</h2>
          <p className="text-xs text-[#57534E] dark:text-[#A8A29E] mt-0.5">
            گاهی خانه ارزان‌تر در محله دورتر به دلیل هزینه رفت‌وآمد یا آمپر مولّده در طول سال گران‌تر تمام می‌شود.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {(
            [
              { key: 'A' as const, data: houseA, metrics: evalA },
              { key: 'B' as const, data: houseB, metrics: evalB },
            ]
          ).map(({ key, data, metrics }) => (
            <div
              key={key}
              className="rounded-xl border border-[#E7E2D8] dark:border-[#262B29] bg-[#FAF8F4] dark:bg-[#121614] p-4 space-y-3"
            >
              <input
                type="text"
                value={data.name}
                onChange={(e) => updateHouseField(key, 'name', e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-white dark:bg-[#171B19] text-sm font-bold"
              />
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                {(
                  [
                    { f: 'monthlyRent', label: 'اجاره ماهانه' },
                    { f: 'deposit', label: 'ودیعه (تأمينات)' },
                    { f: 'agentFee', label: 'حق واسطه (دلال)' },
                    { f: 'monthlyCommute', label: 'رفت‌وآمد ماهانه' },
                    { f: 'monthlyGenerator', label: 'مولّده ماهانه' },
                    { f: 'monthlyUtilities', label: 'آب، برق و خدمات ماهانه' },
                  ] as const
                ).map((item) => (
                  <label key={item.f} className="block">
                    <span className="block font-medium mb-1">{item.label}</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      value={String(data[item.f])}
                      onChange={(e) => updateHouseField(key, item.f, e.target.value)}
                      className="w-full min-h-[40px] px-2.5 rounded-lg border border-[#DDD6C8] dark:border-[#2C3330] bg-white dark:bg-[#171B19] text-sm tabular-nums"
                    />
                  </label>
                ))}
              </div>

              <div className="pt-3 border-t border-[#E7E2D8] dark:border-[#262B29] space-y-1.5 text-xs sm:text-sm tabular-nums">
                <div className="flex justify-between">
                  <span>جمع هزینه واقعی ماهانه</span>
                  <strong>{formatFaNumber(metrics.monthlyTotal)} {unit}</strong>
                </div>
                <div className="flex justify-between">
                  <span>نقدینگی ماه اول (ودیعه + دلال + ماه اول)</span>
                  <strong>{formatFaNumber(metrics.firstMonthTotal)} {unit}</strong>
                </div>
                <div className="flex justify-between font-bold text-[#0F5C5C] dark:text-[#2DD4BF]">
                  <span>جمع ۱۲ ماه + حق واسطه</span>
                  <span>{formatFaNumber(metrics.annualTotalWithAgent)} {unit}</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="p-3.5 rounded-xl bg-[#F0F7F6] dark:bg-[#142624] text-sm font-semibold text-[#0F5C5C] dark:text-[#2DD4BF] tabular-nums">
          {evalA.annualTotalWithAgent < evalB.annualTotalWithAgent
            ? `در افق یک‌ساله، «${houseA.name}» به میزان ${formatFaNumber(evalB.annualTotalWithAgent - evalA.annualTotalWithAgent)} ${unit} به‌صرفه‌تر است.`
            : evalB.annualTotalWithAgent < evalA.annualTotalWithAgent
            ? `در افق یک‌ساله، «${houseB.name}» به میزان ${formatFaNumber(evalA.annualTotalWithAgent - evalB.annualTotalWithAgent)} ${unit} به‌صرفه‌تر است.`
            : 'جمع هزینه یک‌ساله هر دو گزینه برابر است.'}
        </div>
      </section>
    </div>
  );
};
