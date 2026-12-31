import React, { useEffect, useMemo, useState } from 'react';
import { Banknote, Copy, Minus, Plus, RotateCcw, Trash2, Users } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import {
  IRAQI_BANKNOTES,
  calculateBanknoteTotal,
  calculateExpenseSplit,
  type GroupExpenseItem,
} from '../../lib/iraqExtras';
import { resolveFxRates } from '../../lib/fxEngine';
import { formatFaNumber, parseLocalizedNumber } from '../../lib/text';
import { BANKNOTE_VISUAL_GUIDES } from '../../lib/v5Data';
import type { LoadedDataset, ManualRates } from '../../types/data';

interface FinanceExtrasPageProps {
  toolId: 5 | 7;
  dataset: LoadedDataset;
  manualRates: ManualRates;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onNavigate: (route: string) => void;
  onBack: () => void;
}

export const FinanceExtrasPage: React.FC<FinanceExtrasPageProps> = ({
  toolId,
  dataset,
  manualRates,
  isBookmarked,
  onToggleBookmark,
  onNavigate,
  onBack,
}) => {
  const { showToast } = useToast();

  const resolvedFx = useMemo(
    () => resolveFxRates(dataset.rates, manualRates),
    [dataset.rates, manualRates]
  );

  const activeIqd = resolvedFx.iqdToman?.rate ?? 186.3;
  const activeUsd = resolvedFx.usdToman?.rate ?? 289710;
  const activeUsdToIqd = resolvedFx.usdToIqd?.rate ?? (activeUsd / activeIqd);
  const activeEurToIqd = resolvedFx.eurToIqd?.rate ?? ((resolvedFx.eurToman?.rate ?? 311220) / activeIqd);
  const iraqMarketLabel = resolvedFx.usdToIqd?.badgeFa ?? 'نرخ متقاطع تخمینی';

  const usesSampleRate = !resolvedFx.iqdToman || !resolvedFx.usdToman || !resolvedFx.usdToIqd || (toolId === 7 && !resolvedFx.eurToIqd);
  const rateLabel = usesSampleRate ? 'سناریوی نرخ نمونه ثابت؛ نرخ روز احراز نشده' : 'نرخ مرجع موجود یا دستی؛ زمان ثبت را بررسی کنید';

  // Tool 7: Banknote counter state
  const [counts, setCounts] = useState<Record<number, number>>({
    50000: 0,
    25000: 0,
    10000: 0,
    5000: 0,
    1000: 0,
    500: 0,
    250: 0,
  });

  const banknoteSummary = useMemo(() => calculateBanknoteTotal(counts), [counts]);

  const setNoteCount = (denom: number, next: number) => {
    setCounts((prev) => ({ ...prev, [denom]: Math.max(0, Math.floor(next)) }));
  };

  const resetNotes = () => {
    setCounts({ 50000: 0, 25000: 0, 10000: 0, 5000: 0, 1000: 0, 500: 0, 250: 0 });
    showToast('شمارش اسکناس‌ها صفر شد.');
  };

  const copyBanknoteReceipt = async () => {
    const lines = IRAQI_BANKNOTES.filter((n) => (counts[n.value] || 0) > 0).map(
      (n) =>
        `• ${n.label} × ${formatFaNumber(counts[n.value])} برگ = ${formatFaNumber(
          n.value * counts[n.value]
        )} دینار`
    );
    const toman = banknoteSummary.totalIqd * activeIqd;
    const usd = activeUsdToIqd > 0 ? banknoteSummary.totalIqd / activeUsdToIqd : 0;
    const text = [
      'رسید شمارش اسکناس دینار عراقی (عراقیار)',
      rateLabel,
      ...lines,
      `جمع کل: ${formatFaNumber(banknoteSummary.totalIqd)} دینار (${formatFaNumber(
        banknoteSummary.totalNotes
      )} برگ)`,
      `معادل تومان: ${formatFaNumber(toman, 0)} تومان`,
      `معادل دلار (${iraqMarketLabel}): ${formatFaNumber(usd, 2)} دلار`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      showToast('رسید شمارش اسکناس کپی شد.');
    } catch {
      showToast('امکان کپی خودکار نبود.');
    }
  };

  // Tool 5: Multi-currency group expense splitter (persisted locally)
  const DENG_STORAGE_KEY = 'iraqyar_deng_v1';
  const DEFAULT_PARTICIPANTS = ['نفر اول', 'نفر دوم', 'نفر سوم'];
  const DEFAULT_EXPENSES: GroupExpenseItem[] = [];

  const [participants, setParticipants] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(DENG_STORAGE_KEY) || 'null');
      if (saved && Array.isArray(saved.participants) && saved.participants.length >= 2) {
        return saved.participants;
      }
    } catch {
      // ignore
    }
    return DEFAULT_PARTICIPANTS;
  });
  const [newPerson, setNewPerson] = useState('');
  const [expenses, setExpenses] = useState<GroupExpenseItem[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(DENG_STORAGE_KEY) || 'null');
      if (saved && Array.isArray(saved.expenses)) {
        return saved.expenses;
      }
    } catch {
      // ignore
    }
    return DEFAULT_EXPENSES;
  });

  useEffect(() => {
    try {
      localStorage.setItem(DENG_STORAGE_KEY, JSON.stringify({ participants, expenses }));
    } catch {
      // ignore quota errors
    }
  }, [participants, expenses]);

  const resetDengLedger = () => {
    setParticipants(DEFAULT_PARTICIPANTS);
    setExpenses([]);
    setExpPayer(DEFAULT_PARTICIPANTS[0]);
    showToast('دفترچه دنگ‌حساب پاک و آماده سفر جدید شد.');
  };

  const [expTitle, setExpTitle] = useState('');
  const [expPayer, setExpPayer] = useState(participants[0] || 'نفر اول');
  const [expAmount, setExpAmount] = useState('');
  const [expCurrency, setExpCurrency] = useState<'IQD' | 'TOMAN' | 'USD'>('IQD');

  const splitResult = useMemo(
    () => calculateExpenseSplit(participants, expenses, activeIqd, activeUsd),
    [participants, expenses, activeIqd, activeUsd]
  );

  const handleAddPerson = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPerson.trim();
    if (!trimmed || participants.includes(trimmed)) return;
    setParticipants((prev) => [...prev, trimmed]);
    setNewPerson('');
  };

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseLocalizedNumber(expAmount);
    if (!expTitle.trim() || amt === null || amt <= 0) {
      showToast('عنوان و مبلغ معتبر وارد کنید.');
      return;
    }
    setExpenses((prev) => [
      ...prev,
      {
        id: `ex-${Date.now()}`,
        title: expTitle.trim(),
        payer: participants.includes(expPayer) ? expPayer : participants[0],
        amount: amt,
        currency: expCurrency,
      },
    ]);
    setExpTitle('');
    setExpAmount('');
  };

  const copySplitSummary = async () => {
    if (!splitResult) return;
    const lines = [
      'تسویه پیشنهادی دنگ‌حساب چندارزی (عراقیار)',
      rateLabel,
      `جمع کل هزینه‌ها: ${formatFaNumber(splitResult.totalToman, 0)} تومان (≈ ${formatFaNumber(
        splitResult.totalToman / activeIqd,
        0
      )} دینار)`,
      `سهم هر نفر: ${formatFaNumber(splitResult.perPersonToman, 0)} تومان (≈ ${formatFaNumber(
        splitResult.perPersonToman / activeIqd,
        0
      )} دینار)`,
      '--- تسویه پیشنهادی ---',
      ...(splitResult.transfers.length > 0
        ? splitResult.transfers.map(
            (t) =>
              `• ${t.from} به ${t.to} پرداخت کند: ${formatFaNumber(t.amountToman, 0)} تومان (≈ ${formatFaNumber(
                t.amountToman / activeIqd,
                0
              )} دینار)`
          )
        : ['همه حساب‌ها تسویه است!']),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      showToast('گزارش تسویه دنگ کپی شد.');
    } catch {
      showToast('امکان کپی خودکار نبود.');
    }
  };

  const tabs: { id: number; label: string; route: string }[] = [
    { id: 1, label: '۱. مبدل ارز', route: '#/tool/1' },
    { id: 2, label: '۲. رجیستری گوشی', route: '#/tool/2' },
    { id: 7, label: '۷. شمارنده اسکناس دینار', route: '#/tool/7' },
    { id: 5, label: '۵. دنگ‌حساب چندارزی', route: '#/tool/5' },
    { id: 6, label: '۶. قبض مولّده', route: '#/tool/6' },
    { id: 8, label: '۸. طلای ایران ↔ عراق', route: '#/tool/8' },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title={
          toolId === 7
            ? 'شمارنده اسکناس دینار عراقی و تبدیل آنی'
            : 'دنگ‌حساب و تقسیم هزینه چندارزی (سفر و خانه مشترک)'
        }
        subtitle={
          toolId === 7
            ? 'تعداد هر اسکناس دینار (از ۲۵۰ تا ۵۰٬۰۰۰ دینار) را بزنید تا جمع کل دینار و معادل ارزها با نرخ مرجع یا نمونه محاسبه شود.'
            : 'هزینه‌های پرداخت‌شده به دینار، تومان یا دلار را وارد کنید تا سهم مساوی و پیشنهاد تسویه با نرخ مرجع یا نمونه محاسبه شود؛ سهم نامساوی را جداگانه توافق کنید.'
        }
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      <p className="text-xs text-[var(--ink-2)]">{rateLabel}. نرخ نمونه برای تسویه واقعی مناسب نیست؛ نرخ توافقی را در مبدل ارز وارد کنید.</p>
      {/* Shared Finance Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onNavigate(tab.route)}
            className={`jk-chip !min-h-[42px] !px-3.5 ${toolId === tab.id ? 'jk-chip-on' : ''}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TOOL 7: IRAQI DINAR BANKNOTE COUNTER */}
      {toolId === 7 && (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.85fr)] gap-5 items-start">
          <section className="jk-card p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-black flex items-center gap-2">
                <Banknote className="size-4 text-[var(--accent)]" aria-hidden="true" />
                <span>تعداد اسکناس‌های دینار عراقی</span>
              </h2>
              <button type="button" onClick={resetNotes} className="jk-btn !min-h-[36px] !text-xs">
                <RotateCcw className="size-3.5" aria-hidden="true" />
                <span>صفر کردن</span>
              </button>
            </div>

            <div className="divide-y divide-[var(--line-soft)]">
              {IRAQI_BANKNOTES.map((note) => {
                const qty = counts[note.value] || 0;
                const subtotal = qty * note.value;
                return (
                  <div
                    key={note.value}
                    className="py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-black tabular-nums">{note.label}</div>
                      <div className="text-[11px] text-[var(--ink-3)]">{note.colorHint}</div>
                    </div>

                    <div className="flex items-center gap-2 ms-auto">
                      <button
                        type="button"
                        onClick={() => setNoteCount(note.value, qty - 1)}
                        aria-label={`کم کردن ${note.label}`}
                        className="jk-btn !min-h-[38px] !w-[38px] !p-0"
                      >
                        <Minus className="size-4" />
                      </button>
                      <input
                        type="number"
                        min={0}
                        dir="ltr"
                        aria-label={`تعداد ${note.label}`}
                        value={qty}
                        onChange={(e) => setNoteCount(note.value, Number(e.target.value) || 0)}
                        className="jk-field w-20 min-h-[38px] px-2 text-center text-sm font-bold tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => setNoteCount(note.value, qty + 1)}
                        aria-label={`زیاد کردن ${note.label}`}
                        className="jk-btn !min-h-[38px] !w-[38px] !p-0"
                      >
                        <Plus className="size-4" />
                      </button>
                      <span className="w-28 text-left text-xs font-extrabold tabular-nums text-[var(--ink-2)]">
                        {formatFaNumber(subtotal)} د
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <aside className="jk-card-ink p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between text-xs text-[#c6d8d2]">
              <span>جمع کل اسکناس‌های شمارش‌شده</span>
              <span className="tabular-nums font-bold text-[#2fd4ba]">
                {formatFaNumber(banknoteSummary.totalNotes)} برگ
              </span>
            </div>

            <div className="text-3xl sm:text-4xl font-black text-[#ffe48f] tabular-nums">
              {formatFaNumber(banknoteSummary.totalIqd)}{' '}
              <span className="text-base font-bold text-white">دینار</span>
            </div>

            <div className="jk-rule-expand" aria-hidden="true" />

            <div className="space-y-2.5 text-sm tabular-nums">
              <div className="flex items-center justify-between rounded-xl bg-white/8 px-3.5 py-2.5">
                <span className="text-[#c6d8d2]">معادل تومان (نرخ مرجع/نمونه)</span>
                <strong className="text-white">
                  {formatFaNumber(banknoteSummary.totalIqd * activeIqd, 0)} تومان
                </strong>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-white/8 px-3.5 py-2.5">
                <span className="text-[#c6d8d2]">معادل دلار آمریکا ({iraqMarketLabel})</span>
                <strong className="text-[#7bf3de] ltr-inline">
                  ${formatFaNumber(activeUsdToIqd > 0 ? banknoteSummary.totalIqd / activeUsdToIqd : 0, 2)}
                </strong>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-white/8 px-3.5 py-2.5">
                <span className="text-[#c6d8d2]">معادل یورو</span>
                <strong className="text-[#e5c158] ltr-inline">
                  €{formatFaNumber(activeEurToIqd > 0 ? banknoteSummary.totalIqd / activeEurToIqd : 0, 2)}
                </strong>
              </div>
            </div>

            <button
              type="button"
              onClick={copyBanknoteReceipt}
              className="jk-btn jk-btn-gold w-full !min-h-[44px]"
            >
              <Copy className="size-4" aria-hidden="true" />
              <span>کپی رسید شمارش برای ارسال</span>
            </button>
          </aside>

          {/* Visual Iraqi Banknote Recognition & Security Guide (Brief #13) */}
          <section className="lg:col-span-2 jk-card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="text-sm sm:text-base font-black">
                راهنمای بصری تشخیص اسکناس‌های دینار عراق و نشانه‌های امنیتی
              </h2>
              <p className="text-xs text-[var(--ink-2)] mt-0.5">
                رنگ، طرح روی اسکناس و نشانه‌های اصالت برای تشخیص سریع در بازار و صرافی
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {BANKNOTE_VISUAL_GUIDES.map((g) => (
                <div
                  key={g.value}
                  className="rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] p-3 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-sm font-black tabular-nums">{g.label}</strong>
                    <span className="rounded border border-[var(--edge)] bg-[var(--surface)] px-2 py-0.5 text-[10.5px] font-bold">
                      {g.color}
                    </span>
                  </div>
                  <div className="text-[var(--ink-2)]">
                    <strong>طرح روی اسکناس:</strong> {g.frontMotif}
                  </div>
                  <div className="text-[var(--ink-2)] leading-5">
                    <strong>کنترل اصالت:</strong> {g.securityCheck}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TOOL 5: MULTI-CURRENCY EXPENSE SPLITTER */}
      {toolId === 5 && (
        <div className="space-y-5">
          {/* Participants */}
          <section className="jk-card p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-black flex items-center gap-2">
                <Users className="size-4 text-[var(--accent)]" aria-hidden="true" />
                <span>اعضای گروه ({formatFaNumber(participants.length)} نفر) — ذخیره خودکار در مرورگر</span>
              </h2>
              <button type="button" onClick={resetDengLedger} className="jk-btn !min-h-[34px] !text-xs">
                <RotateCcw className="size-3.5" aria-hidden="true" />
                <span>پاک‌کردن لیست دنگ</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {participants.map((p) => (
                <span
                  key={p}
                  className="inline-flex items-center gap-2 rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] px-3 py-1.5 text-xs font-bold"
                >
                  <span>{p}</span>
                  {participants.length > 2 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (expenses.some((x) => x.payer === p)) { showToast('ابتدا هزینه ثبت‌شده این فرد را حذف یا اصلاح کنید.'); return; }
                        setParticipants((prev) => prev.filter((x) => x !== p));
                      }}
                      aria-label={`حذف ${p}`}
                      className="text-[var(--ink-3)] hover:text-[var(--danger)] cursor-pointer"
                    >
                      ×
                    </button>
                  )}
                </span>
              ))}
            </div>

            <form onSubmit={handleAddPerson} className="flex gap-2 max-w-md">
              <input
                type="text"
                value={newPerson}
                onChange={(e) => setNewPerson(e.target.value)}
                placeholder="افزودن نام هم‌سفر یا هم‌خانه..."
                className="jk-field flex-1 min-h-[40px] px-3 text-sm"
              />
              <button type="submit" className="jk-btn jk-btn-primary !min-h-[40px]">
                <Plus className="size-4" />
                <span>افزودن</span>
              </button>
            </form>
          </section>

          {/* Add Expense & List */}
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.85fr)] gap-5 items-start">
            <section className="jk-card p-4 sm:p-5 space-y-4">
              <h2 className="text-base font-black">ثبت هزینه‌های مشترک (دینار، تومان یا دلار)</h2>
              <form
                onSubmit={handleAddExpense}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
              >
                <div className="sm:col-span-4">
                  <label htmlFor="ex-title" className="block text-xs font-bold mb-1">
                    شرح هزینه
                  </label>
                  <input
                    id="ex-title"
                    type="text"
                    value={expTitle}
                    onChange={(e) => setExpTitle(e.target.value)}
                    placeholder="مثلاً: شام، تاکسی، مولده"
                    className="jk-field w-full min-h-[42px] px-3 text-sm"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label htmlFor="ex-payer" className="block text-xs font-bold mb-1">
                    پرداخت‌کننده
                  </label>
                  <select
                    id="ex-payer"
                    value={expPayer}
                    onChange={(e) => setExpPayer(e.target.value)}
                    className="jk-field w-full min-h-[42px] px-2.5 text-sm cursor-pointer"
                  >
                    {participants.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label htmlFor="ex-amt" className="block text-xs font-bold mb-1">
                    مبلغ
                  </label>
                  <input
                    id="ex-amt"
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    placeholder="25000"
                    className="jk-field w-full min-h-[42px] px-3 text-sm tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="ex-cur" className="block text-xs font-bold mb-1">
                    واحد
                  </label>
                  <select
                    id="ex-cur"
                    value={expCurrency}
                    onChange={(e) => setExpCurrency(e.target.value as 'IQD' | 'TOMAN' | 'USD')}
                    className="jk-field w-full min-h-[42px] px-2 text-xs font-bold cursor-pointer"
                  >
                    <option value="IQD">دینار</option>
                    <option value="TOMAN">تومان</option>
                    <option value="USD">دلار</option>
                  </select>
                </div>
                <div className="sm:col-span-12">
                  <button type="submit" className="jk-btn jk-btn-primary !min-h-[42px]">
                    <Plus className="size-4" />
                    <span>افزودن به لیست هزینه‌ها</span>
                  </button>
                </div>
              </form>

              <div className="divide-y divide-[var(--line-soft)] pt-2">
                {expenses.map((ex) => (
                  <div key={ex.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold">{ex.title}</div>
                      <div className="text-xs text-[var(--ink-3)]">پرداخت توسط: {ex.payer}{ex.id === 'ex-1' || ex.id === 'ex-2' ? ' (نمونه قبلی؛ پیش از تسویه بررسی یا حذف کنید)' : ''}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-black tabular-nums">
                        {formatFaNumber(ex.amount)}{' '}
                        {ex.currency === 'IQD' ? 'دینار' : ex.currency === 'USD' ? 'دلار' : 'تومان'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setExpenses((prev) => prev.filter((x) => x.id !== ex.id))}
                        aria-label={`حذف ${ex.title}`}
                        className="p-2 text-[var(--danger)] hover:bg-[var(--danger-soft)] rounded-lg cursor-pointer"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Settlement Result */}
            <aside className="jk-card-ink p-5 space-y-4">
              <div className="text-xs font-bold text-[#c6d8d2]">خلاصه تسویه پیشنهادی (نرخ مرجع/نمونه)</div>
              {splitResult && (
                <>
                  <div className="grid grid-cols-2 gap-3 tabular-nums">
                    <div className="rounded-xl bg-white/8 p-3">
                      <div className="text-[11px] text-[#c6d8d2]">جمع کل</div>
                      <div className="mt-1 text-base font-black text-[#ffe48f]">
                        {formatFaNumber(splitResult.totalToman, 0)} ت
                      </div>
                      <div className="text-[11px] text-[#7bf3de]">
                        ≈ {formatFaNumber(splitResult.totalToman / activeIqd, 0)} دینار
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/8 p-3">
                      <div className="text-[11px] text-[#c6d8d2]">سهم هر نفر</div>
                      <div className="mt-1 text-base font-black text-white">
                        {formatFaNumber(splitResult.perPersonToman, 0)} ت
                      </div>
                      <div className="text-[11px] text-[#7bf3de]">
                        ≈ {formatFaNumber(splitResult.perPersonToman / activeIqd, 0)} دینار
                      </div>
                    </div>
                  </div>

                  <div className="jk-rule-expand" aria-hidden="true" />

                  <div className="space-y-2">
                    <div className="text-xs font-extrabold text-[#e5c158]">
                      پیشنهاد تسویه حساب:
                    </div>
                    {splitResult.transfers.length === 0 ? (
                      <p className="text-sm text-[#7bf3de] font-bold">در این محاسبه، انتقال دیگری پیشنهاد نشده است.</p>
                    ) : (
                      splitResult.transfers.map((tr, i) => (
                        <div
                          key={i}
                          className="rounded-xl border border-[#2fd4ba]/30 bg-white/8 p-3 text-xs sm:text-sm space-y-0.5 tabular-nums"
                        >
                          <div className="font-black text-white">
                            {tr.from} به {tr.to} پرداخت کند
                          </div>
                          <div className="text-[#ffe48f] font-bold">
                            {formatFaNumber(tr.amountToman, 0)} تومان · معادل{' '}
                            {formatFaNumber(tr.amountToman / activeIqd, 0)} دینار
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={copySplitSummary}
                    className="jk-btn jk-btn-gold w-full !min-h-[42px]"
                  >
                    <Copy className="size-4" aria-hidden="true" />
                    <span>کپی گزارش تسویه برای گروه</span>
                  </button>
                </>
              )}
            </aside>
          </div>
        </div>
      )}
    </div>
  );
};
