import React, { useMemo, useState } from 'react';
import { Plus, ShoppingBag, Trash2, Trophy } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { compareMarketUnitPrices, type MarketProductItem } from '../../lib/iraqV4Extras';
import { formatFaNumber, parseLocalizedNumber } from '../../lib/text';
import { GROCERY_BASKET_SAMPLES } from '../../lib/v5Data';
import type { LoadedDataset, ManualRates } from '../../types/data';

interface UnitPriceComparePageProps {
  dataset: LoadedDataset;
  manualRates: ManualRates;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onBack: () => void;
}

interface DraftRow {
  id: string;
  name: string;
  priceStr: string;
  currency: 'IQD' | 'TOMAN' | 'USD';
  qtyStr: string;
  unit: 'gram' | 'kg' | 'ml' | 'liter' | 'piece';
}

export const UnitPriceComparePage: React.FC<UnitPriceComparePageProps> = ({
  dataset,
  manualRates,
  isBookmarked,
  onToggleBookmark,
  onBack,
}) => {
  const fileIqd = dataset.rates?.records.find((r) => r.currency === 'IQD')?.tomanPerUnit ?? null;
  const fileUsd = dataset.rates?.records.find((r) => r.currency === 'USD')?.tomanPerUnit ?? null;
  const iqdToman = manualRates.iqdToman ?? fileIqd;
  const usdToman = manualRates.usdToman ?? fileUsd;

  const [rows, setRows] = useState<DraftRow[]>([
    { id: 'p1', name: 'بسته کوچک بازار نجف', priceStr: '3500', currency: 'IQD', qtyStr: '750', unit: 'gram' },
    { id: 'p2', name: 'بسته بزرگ (صرفه اقتصادی)', priceStr: '8500', currency: 'IQD', qtyStr: '2', unit: 'kg' },
  ]);

  const evaluated = useMemo(() => {
    const parsed: MarketProductItem[] = rows
      .map((r) => ({
        id: r.id,
        name: r.name.trim() || 'کالا',
        price: parseLocalizedNumber(r.priceStr) ?? 0,
        currency: r.currency,
        quantity: parseLocalizedNumber(r.qtyStr) ?? 0,
        unit: r.unit,
      }))
      .filter((x) => x.price > 0 && x.quantity > 0);
    return compareMarketUnitPrices(parsed, iqdToman, usdToman);
  }, [rows, iqdToman, usdToman]);

  const updateRow = (id: string, patch: Partial<DraftRow>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const addRow = () => {
    setRows((prev) => [
      ...prev,
      {
        id: `p-${Date.now()}`,
        name: `گزینه ${prev.length + 1}`,
        priceStr: '',
        currency: 'IQD',
        qtyStr: '1',
        unit: prev[0]?.unit || 'kg',
      },
    ]);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="مقایسه قیمت واحد خرید روزمره (بازار عراق و ایران)"
        subtitle="پیدا کردن به‌صرفه‌ترین بسته بر اساس قیمت هر کیلوگرم، لیتر یا عدد با تبدیل هم‌زمان دینار و تومان بر مبنای نرخ روز"
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      <div className="jk-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-black text-[var(--ink)] flex items-center gap-2">
            <ShoppingBag className="w-4 h-4" />
            <span>کالاها یا بسته‌های مورد مقایسه</span>
          </h2>
          <button type="button" onClick={addRow} className="jk-btn jk-btn-gold !min-h-[36px] !text-xs">
            <Plus className="w-3.5 h-3.5" />
            <span>افزودن گزینه</span>
          </button>
        </div>

        <div className="space-y-3">
          {rows.map((row) => (
            <div
              key={row.id}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-3 items-end"
            >
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold mb-1">نام کالا / برند</label>
                <input
                  type="text"
                  value={row.name}
                  onChange={(e) => updateRow(row.id, { name: e.target.value })}
                  className="jk-field w-full min-h-[38px] px-2.5 text-xs font-bold"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold mb-1">قیمت کل بسته</label>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={row.priceStr}
                  onChange={(e) => updateRow(row.id, { priceStr: e.target.value })}
                  className="jk-field w-full min-h-[38px] px-2.5 text-xs font-bold"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold mb-1">ارز</label>
                <select
                  value={row.currency}
                  onChange={(e) => updateRow(row.id, { currency: e.target.value as DraftRow['currency'] })}
                  className="jk-field w-full min-h-[38px] px-2 text-xs font-bold"
                >
                  <option value="IQD">دینار</option>
                  <option value="TOMAN">تومان</option>
                  <option value="USD">دلار</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold mb-1">مقدار/وزن</label>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={row.qtyStr}
                  onChange={(e) => updateRow(row.id, { qtyStr: e.target.value })}
                  className="jk-field w-full min-h-[38px] px-2.5 text-xs font-bold"
                />
              </div>
              <div className="sm:col-span-2 flex items-center gap-1.5">
                <div className="flex-1">
                  <label className="block text-[11px] font-bold mb-1">واحد</label>
                  <select
                    value={row.unit}
                    onChange={(e) => updateRow(row.id, { unit: e.target.value as DraftRow['unit'] })}
                    className="jk-field w-full min-h-[38px] px-1.5 text-xs font-bold"
                  >
                    <option value="gram">گرم</option>
                    <option value="kg">کیلو</option>
                    <option value="ml">میلی‌لیتر</option>
                    <option value="liter">لیتر</option>
                    <option value="piece">عدد</option>
                  </select>
                </div>
                {rows.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setRows((prev) => prev.filter((x) => x.id !== row.id))}
                    aria-label="حذف گزینه"
                    className="mt-5 flex size-9 shrink-0 items-center justify-center rounded-md border border-[var(--edge)] hover:bg-rose-500/15 hover:text-rose-700 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Results */}
      {evaluated.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {evaluated.map((item) => {
            const perUnitIqd = iqdToman && iqdToman > 0 ? item.pricePerStandardUnitToman / iqdToman : null;
            return (
              <div
                key={item.id}
                className={`jk-card p-4 space-y-2 ${
                  item.isCheapest ? 'border-2 border-emerald-600 bg-emerald-500/10' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-black text-[var(--ink)]">{item.name}</h3>
                  {item.isCheapest ? (
                    <span className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-0.5 text-[11px] font-black text-white">
                      <Trophy className="w-3 h-3" />
                      به‌صرفه‌ترین
                    </span>
                  ) : (
                    <span className="rounded bg-rose-500/15 px-2 py-0.5 text-[11px] font-black text-rose-700 dark:text-rose-300 tabular-nums">
                      +{formatFaNumber(item.pctMoreExpensive, 1)}٪ گران‌تر
                    </span>
                  )}
                </div>

                <div className="text-xs text-[var(--ink-2)]">
                  قیمت واحد ({item.standardUnitLabel}):
                </div>
                <div className="text-lg font-black text-[var(--ink)] tabular-nums">
                  {formatFaNumber(Math.round(item.pricePerStandardUnitToman), 0)} تومان
                </div>
                {perUnitIqd && (
                  <div className="text-xs font-bold text-[var(--ink-2)] tabular-nums">
                    ≈ {formatFaNumber(Math.round(perUnitIqd), 0)} دینار ({item.standardUnitLabel})
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Iraq vs Iran Essential Grocery Basket Reference (Brief #11) */}
      <section className="jk-card p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-black text-[var(--ink)]">
              مقایسه سبد اقلام ضروری خوراکی (بازار عراق ↔ ایران)
            </h2>
            <p className="text-xs text-[var(--ink-2)] mt-0.5">
              نرخ‌های نمونه برآوردی با تبدیل آنی دینار به تومان بر اساس نرخ روز؛ روی هر قلم بزنید تا مستقیم وارد محاسبه‌گر بالا شود.
            </p>
          </div>
          <span className="rounded border border-[var(--edge)] bg-[var(--paper-2)] px-2.5 py-1 text-[11px] font-bold">
            برآوردی — نیازمند تطبیق با فروشگاه محله
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {GROCERY_BASKET_SAMPLES.map((g) => {
            const safeRate = iqdToman && iqdToman > 0 ? iqdToman : 186.3;
            const iraqToman = Math.round(g.iraqTypicalIqd * safeRate);
            const cheaperInIraq = iraqToman <= g.iranTypicalToman;
            return (
              <div
                key={g.id}
                className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-3.5 space-y-2 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-black text-[var(--ink)]">{g.name}</div>
                    <div className="text-[11px] text-[var(--ink-3)]">{g.unitLabel}</div>
                  </div>
                  <span
                    className={`rounded px-2 py-0.5 text-[10.5px] font-black shrink-0 ${
                      cheaperInIraq
                        ? 'bg-emerald-600 text-white'
                        : 'bg-amber-500/20 text-amber-800 dark:text-amber-200'
                    }`}
                  >
                    {cheaperInIraq ? 'در عراق به‌صرفه‌تر' : 'در ایران ارزان‌تر'}
                  </span>
                </div>
                <div className="space-y-1 tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-2)]">برآورد عراق:</span>
                    <strong>
                      {formatFaNumber(g.iraqTypicalIqd)} دینار (≈ {formatFaNumber(iraqToman)} ت)
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-2)]">برآورد ایران:</span>
                    <strong>{formatFaNumber(g.iranTypicalToman)} تومان</strong>
                  </div>
                </div>
                <p className="text-[11px] text-[var(--ink-3)] leading-5">{g.note}</p>
                <button
                  type="button"
                  onClick={() =>
                    setRows([
                      {
                        id: `${g.id}-iq`,
                        name: `${g.name} (عراق)`,
                        priceStr: String(g.iraqTypicalIqd),
                        currency: 'IQD',
                        qtyStr: '1',
                        unit: 'piece',
                      },
                      {
                        id: `${g.id}-ir`,
                        name: `${g.name} (ایران)`,
                        priceStr: String(g.iranTypicalToman),
                        currency: 'TOMAN',
                        qtyStr: '1',
                        unit: 'piece',
                      },
                    ])
                  }
                  className="jk-btn w-full !min-h-[32px] !text-[11px]"
                >
                  بارگذاری در مقایسه‌گر بالا
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
