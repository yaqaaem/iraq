import React, { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { RecordMetaLine } from '../../components/RecordMetaLine';
import {
  calculateCustomsFromRule,
  compareIraqVsIranPurchase,
  convertTriCurrency,
  normalizeIqdRateToPerUnit,
} from '../../lib/finance';
import {
  formatFaNumber,
  getEffectiveStatus,
  parseLocalizedNumber,
  parsePositiveRate,
} from '../../lib/text';
import type { LoadedDataset, ManualRates } from '../../types/data';

interface CurrencyToolsPageProps {
  toolId: 1 | 2 | 3 | 6;
  dataset: LoadedDataset;
  manualRates: ManualRates;
  onUpdateManualRates: (next: ManualRates) => void;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onNavigate: (route: string) => void;
  onBack: () => void;
}

export const CurrencyToolsPage: React.FC<CurrencyToolsPageProps> = ({
  toolId,
  dataset,
  manualRates,
  onUpdateManualRates,
  isBookmarked,
  onToggleBookmark,
  onNavigate,
  onBack,
}) => {
  // Resolve fetched rates
  const fetchedIqdRec = dataset.rates?.records.find(
    (r) => r.currency === 'IQD' && getEffectiveStatus(r.status, r.validUntil) === 'verified'
  );
  const fetchedUsdRec = dataset.rates?.records.find(
    (r) => r.currency === 'USD' && getEffectiveStatus(r.status, r.validUntil) === 'verified'
  );

  const effectiveIqdToman = manualRates.iqdToman ?? fetchedIqdRec?.tomanPerUnit ?? null;
  const effectiveUsdToman = manualRates.usdToman ?? fetchedUsdRec?.tomanPerUnit ?? null;

  // Tool 1 state
  const [iqdUnitScale, setIqdUnitScale] = useState<1 | 100 | 1000>(1000);
  const [iqdRateInput, setIqdRateInput] = useState<string>(
    manualRates.iqdToman ? String(manualRates.iqdToman * 1000) : ''
  );
  const [usdRateInput, setUsdRateInput] = useState<string>(
    manualRates.usdToman ? String(manualRates.usdToman) : ''
  );
  const [rateError, setRateError] = useState<string>('');
  const [amountInput, setAmountInput] = useState<string>('1000');
  const [fromCurrency, setFromCurrency] = useState<'IQD' | 'TOMAN' | 'USD'>('IQD');

  // Tool 2 state (Registry)
  const verifiedRule = dataset.customs?.rules.find(
    (r) => getEffectiveStatus(r.status, r.validUntil) === 'verified' && r.brackets.length > 0
  );
  const [registryMode, setRegistryMode] = useState<'rule' | 'manual_total' | 'manual_parts'>(
    verifiedRule ? 'rule' : 'manual_total'
  );
  const [eurValueInput, setEurValueInput] = useState<string>('300');
  const [customsEurRateInput, setCustomsEurRateInput] = useState<string>(
    verifiedRule?.defaultCustomsBaseRateTomanPerEur
      ? String(verifiedRule.defaultCustomsBaseRateTomanPerEur)
      : ''
  );
  const [manualDutyInput, setManualDutyInput] = useState<string>('');
  const [manualVatInput, setManualVatInput] = useState<string>('');
  const [manualLeviesInput, setManualLeviesInput] = useState<string>('');
  const [manualTotalRegInput, setManualTotalRegInput] = useState<string>('5000000');

  // Tool 3 state (Comparison)
  const [iraqPriceInput, setIraqPriceInput] = useState<string>('500000');
  const [iraqPriceCurrency, setIraqPriceCurrency] = useState<'IQD' | 'USD'>('IQD');
  const [purchaseRateInput, setPurchaseRateInput] = useState<string>('');
  const [customsRefRateInput, setCustomsRefRateInput] = useState<string>('');
  const [compareRegCostInput, setCompareRegCostInput] = useState<string>('5000000');
  const [iranPriceInput, setIranPriceInput] = useState<string>('60000000');

  // Tool 6 state (Generator)
  const [amperesInput, setAmperesInput] = useState<string>('5');
  const [pricePerAmpInput, setPricePerAmpInput] = useState<string>('15000');
  const [roommatesInput, setRoommatesInput] = useState<string>('1');

  const handleApplyManualRates = (e: React.FormEvent) => {
    e.preventDefault();
    setRateError('');

    let nextIqd = manualRates.iqdToman;
    let nextUsd = manualRates.usdToman;

    if (iqdRateInput.trim()) {
      const parsed = parsePositiveRate(iqdRateInput);
      if (parsed === null) {
        setRateError('نرخ دینار باید عددی بزرگ‌تر از صفر باشد (صفر و مقادیر منفی یا متنی پذیرفته نمی‌شوند).');
        return;
      }
      nextIqd = normalizeIqdRateToPerUnit(parsed, iqdUnitScale);
    }

    if (usdRateInput.trim()) {
      const parsedUsd = parsePositiveRate(usdRateInput);
      if (parsedUsd === null) {
        setRateError('نرخ دلار باید عددی بزرگ‌تر از صفر باشد.');
        return;
      }
      nextUsd = parsedUsd;
    }

    onUpdateManualRates({
      ...manualRates,
      iqdToman: nextIqd,
      usdToman: nextUsd,
    });
  };

  const handleResetManualRates = () => {
    setIqdRateInput('');
    setUsdRateInput('');
    setRateError('');
    onUpdateManualRates({ iqdToman: null, usdToman: null, eurToman: null });
  };

  const triResult = useMemo(() => {
    const amount = parseLocalizedNumber(amountInput);
    if (amount === null || !effectiveIqdToman || !effectiveUsdToman) return null;
    return convertTriCurrency(amount, fromCurrency, effectiveIqdToman, effectiveUsdToman);
  }, [amountInput, fromCurrency, effectiveIqdToman, effectiveUsdToman]);

  const ruleBreakdown = useMemo(() => {
    if (!verifiedRule) return null;
    const eurVal = parsePositiveRate(eurValueInput);
    const rate = parsePositiveRate(customsEurRateInput);
    if (!eurVal || !rate) return null;
    return calculateCustomsFromRule(eurVal, rate, verifiedRule);
  }, [verifiedRule, eurValueInput, customsEurRateInput]);

  const manualPartsTotal = useMemo(() => {
    const d = parseLocalizedNumber(manualDutyInput) ?? 0;
    const v = parseLocalizedNumber(manualVatInput) ?? 0;
    const l = parseLocalizedNumber(manualLeviesInput) ?? 0;
    return Math.max(0, d) + Math.max(0, v) + Math.max(0, l);
  }, [manualDutyInput, manualVatInput, manualLeviesInput]);

  const comparisonResult = useMemo(() => {
    const iraqPrice = parseLocalizedNumber(iraqPriceInput);
    const regCost = parseLocalizedNumber(compareRegCostInput);
    const iranPrice = parseLocalizedNumber(iranPriceInput);
    const fallbackPurchaseRate =
      iraqPriceCurrency === 'IQD' ? effectiveIqdToman : effectiveUsdToman;
    const purchaseRate = parsePositiveRate(purchaseRateInput) ?? fallbackPurchaseRate;

    if (
      iraqPrice === null ||
      regCost === null ||
      iranPrice === null ||
      !purchaseRate
    ) {
      return null;
    }

    return compareIraqVsIranPurchase({
      iraqPrice,
      iraqCurrency: iraqPriceCurrency,
      purchaseRateTomanPerUnit: purchaseRate,
      registrationCostToman: regCost,
      iranPriceToman: iranPrice,
    });
  }, [
    iraqPriceInput,
    iraqPriceCurrency,
    purchaseRateInput,
    compareRegCostInput,
    iranPriceInput,
    effectiveIqdToman,
    effectiveUsdToman,
  ]);

  const tabs: { id: 1 | 2 | 3 | 6; label: string }[] = [
    { id: 1, label: '۱. مبدل سه‌ارزی' },
    { id: 2, label: '۲. رجیستری گوشی' },
    { id: 3, label: '۳. مقایسه خرید ایران ↔ عراق' },
    { id: 6, label: '۶. قبض مولّده' },
  ];

  const titles: Record<1 | 2 | 3 | 6, { title: string; subtitle: string }> = {
    1: {
      title: 'مبدل هم‌زمان سه‌ارزی (دینار ↔ تومان ↔ دلار)',
      subtitle:
        'نرخ‌ها بر مبنای تومان برای هر ۱ واحد ارز ذخیره می‌شوند. نرخ دستی شما همیشه بر نرخ دریافتی اولویت دارد و گرد کردن فقط در نمایش انجام می‌شود.',
    },
    2: {
      title: 'محاسبه‌گر هزینه رجیستری گوشی مسافری ایران',
      subtitle:
        'در نبود بخشنامه رسمی تاییدشده، برنامه مبلغ رسمی نمی‌سازد و محاسبه دستی (ورود مبلغ استعلامی یا اجزای گمرکی) همیشه فعال است.',
    },
    3: {
      title: 'مقایسه‌گر خرید گوشی و کالا (ایران ↔ عراق)',
      subtitle:
        'نرخ خرید واقعی کالا از نرخ مبنای گمرک جدا نگه داشته می‌شود تا جمع هزینه نهایی شفاف باشد.',
    },
    6: {
      title: 'محاسبه‌گر قبض مولّده (آمپری)',
      subtitle:
        'محاسبه هزینه ماهانه برق مولّده بر اساس آمپر، نرخ محله، معادل تومانی و سهم هر هم‌خانه یا واحد.',
    },
  };

  return (
    <div>
      <PageHeader
        title={titles[toolId].title}
        subtitle={titles[toolId].subtitle}
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      {/* Tool switcher */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-5">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onNavigate(`#/tool/${tab.id}`)}
            className={`min-h-[44px] px-3.5 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              toolId === tab.id
                ? 'bg-[#0F5C5C] text-white dark:bg-[#2DD4BF] dark:text-[#0B1716]'
                : 'bg-white dark:bg-[#171B19] border border-[#E7E2D8] dark:border-[#262B29] text-[#44403C] dark:text-[#D6D3D1] hover:border-[#0F5C5C]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TOOL 1: Tri-currency converter */}
      {toolId === 1 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Rate Configuration */}
          <div className="lg:col-span-5 rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold">تنظیم نرخ صرافی (اولویت با نرخ دستی)</h2>
              {(manualRates.iqdToman || manualRates.usdToman) && (
                <button
                  type="button"
                  onClick={handleResetManualRates}
                  className="min-h-[40px] px-2.5 rounded-lg text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>بازنشانی نرخ دستی</span>
                </button>
              )}
            </div>

            {dataset.rates?.records[0] && (
              <RecordMetaLine record={dataset.rates.records[0]} />
            )}

            <form onSubmit={handleApplyManualRates} className="space-y-3.5">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="iqd-rate" className="text-xs font-semibold">
                    نرخ دینار عراق به تومان
                  </label>
                  <div className="flex items-center gap-1 text-xs">
                    {([1, 100, 1000] as const).map((unit) => (
                      <button
                        key={unit}
                        type="button"
                        onClick={() => {
                          setIqdUnitScale(unit);
                          if (manualRates.iqdToman) {
                            setIqdRateInput(String(manualRates.iqdToman * unit));
                          }
                        }}
                        className={`min-h-[32px] px-2 rounded-lg cursor-pointer tabular-nums ${
                          iqdUnitScale === unit
                            ? 'bg-[#0F5C5C] text-white dark:bg-[#2DD4BF] dark:text-[#0B1716]'
                            : 'bg-[#F3EFE8] dark:bg-[#222826] text-[#44403C] dark:text-[#D6D3D1]'
                        }`}
                      >
                        هر {formatFaNumber(unit)} دینار
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  id="iqd-rate"
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={iqdRateInput}
                  onChange={(e) => setIqdRateInput(e.target.value)}
                  placeholder={`مثلاً برای هر ${iqdUnitScale} دینار: ${iqdUnitScale * 100}`}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm tabular-nums"
                />
                <p className="mt-1 text-[11px] text-[#57534E] dark:text-[#A8A29E]">
                  نرخ فعال فعلی: {effectiveIqdToman ? `${formatFaNumber(effectiveIqdToman, 4)} تومان برای هر ۱ دینار` : 'تعیین نشده'}
                </p>
              </div>

              <div>
                <label htmlFor="usd-rate" className="block text-xs font-semibold mb-1.5">
                  نرخ هر ۱ دلار آمریکا به تومان
                </label>
                <input
                  id="usd-rate"
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={usdRateInput}
                  onChange={(e) => setUsdRateInput(e.target.value)}
                  placeholder="مثلاً 100,000 یا ۱۰۰٬۰۰۰"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm tabular-nums"
                />
                <p className="mt-1 text-[11px] text-[#57534E] dark:text-[#A8A29E]">
                  نرخ فعال فعلی: {effectiveUsdToman ? `${formatFaNumber(effectiveUsdToman, 2)} تومان` : 'تعیین نشده'}
                </p>
              </div>

              {rateError && (
                <div role="alert" className="text-xs text-rose-700 dark:text-rose-400 font-medium">
                  {rateError}
                </div>
              )}

              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-[#0F5C5C] text-white dark:bg-[#2DD4BF] dark:text-[#0B1716] text-sm font-semibold hover:opacity-95 cursor-pointer"
              >
                اعمال نرخ دستی
              </button>
            </form>
          </div>

          {/* Instant Converter */}
          <div className="lg:col-span-7 rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-4 sm:p-5 space-y-5">
            <h2 className="text-base font-bold">محاسبه آنی سه‌ارزی</h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="convert-amount" className="block text-xs font-semibold mb-1.5">
                  مبلغ (پذیرش ارقام فارسی، عربی، لاتین و جداکننده هزارگان)
                </label>
                <input
                  id="convert-amount"
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="1,000"
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-base font-semibold tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="from-currency" className="block text-xs font-semibold mb-1.5">
                  ارز مبدا
                </label>
                <select
                  id="from-currency"
                  value={fromCurrency}
                  onChange={(e) => setFromCurrency(e.target.value as 'IQD' | 'TOMAN' | 'USD')}
                  className="w-full min-h-[48px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm font-semibold cursor-pointer"
                >
                  <option value="IQD">دینار عراق (IQD)</option>
                  <option value="TOMAN">تومان ایران</option>
                  <option value="USD">دلار آمریکا (USD)</option>
                </select>
              </div>
            </div>

            {!effectiveIqdToman || !effectiveUsdToman ? (
              <div className="p-4 rounded-xl bg-[#FAF8F4] dark:bg-[#121614] border border-[#E7E2D8] dark:border-[#262B29] text-sm text-[#57534E] dark:text-[#A8A29E]">
                اطلاعات تازه نرخ ارز تأیید نشده است. برای محاسبه، نرخ دینار و دلار صرافی محله را در ستون کناری وارد و اعمال کنید (یا در تنظیمات، داده آزمایشی را روشن نمایید).
              </div>
            ) : triResult ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-xl bg-[#FAF8F4] dark:bg-[#121614] border border-[#E7E2D8] dark:border-[#262B29]">
                  <div className="text-xs text-[#57534E] dark:text-[#A8A29E]">دینار عراق (IQD)</div>
                  <div className="mt-1.5 text-xl font-bold tabular-nums text-[#1C1917] dark:text-[#F5F3EE]">
                    {formatFaNumber(triResult.iqd, 2)}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#F0F7F6] dark:bg-[#142624] border border-[#0F5C5C]/30 dark:border-[#2DD4BF]/30">
                  <div className="text-xs text-[#0F5C5C] dark:text-[#2DD4BF]">تومان ایران</div>
                  <div className="mt-1.5 text-xl font-bold tabular-nums text-[#0F5C5C] dark:text-[#2DD4BF]">
                    {formatFaNumber(triResult.toman, 0)}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#FAF8F4] dark:bg-[#121614] border border-[#E7E2D8] dark:border-[#262B29]">
                  <div className="text-xs text-[#57534E] dark:text-[#A8A29E]">دلار آمریکا (USD)</div>
                  <div className="mt-1.5 text-xl font-bold tabular-nums text-[#1C1917] dark:text-[#F5F3EE]">
                    {formatFaNumber(triResult.usd, 2)}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-rose-700 dark:text-rose-400">
                لطفاً مبلغ معتبر (عدد نامنفی) وارد کنید.
              </p>
            )}

            {effectiveIqdToman && effectiveUsdToman && (
              <div className="text-xs text-[#57534E] dark:text-[#A8A29E] pt-2 border-t border-[#F0ECE4] dark:border-[#232927] tabular-nums">
                نرخ متقاطع ضمنی: هر ۱۰۰ دلار برابر{' '}
                <strong>{formatFaNumber((effectiveUsdToman * 100) / effectiveIqdToman, 0)}</strong> دینار عراق.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TOOL 2: Mobile Registry */}
      {toolId === 2 && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-4 sm:p-5 space-y-4">
            {dataset.customs?.rules[0] && <RecordMetaLine record={dataset.customs.rules[0]} />}

            {!verifiedRule && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs sm:text-sm text-amber-950 dark:text-amber-100">
                قواعد رسمی تاریخ‌دار رجیستری در فایل داده تایید نشده‌اند؛ بنابراین مبلغ رسمی ساخته نمی‌شود. می‌توانید مبلغ استعلامی سامانه گمرک یا اجزای تعرفه را به‌صورت دستی وارد کنید.
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {verifiedRule && (
                <button
                  type="button"
                  onClick={() => setRegistryMode('rule')}
                  className={`min-h-[44px] px-3.5 rounded-xl text-xs sm:text-sm font-medium cursor-pointer ${
                    registryMode === 'rule'
                      ? 'bg-[#0F5C5C] text-white dark:bg-[#2DD4BF] dark:text-[#0B1716]'
                      : 'bg-[#F3EFE8] dark:bg-[#222826]'
                  }`}
                >
                  محاسبه بر پایه نسخه قواعد ({verifiedRule.version})
                </button>
              )}
              <button
                type="button"
                onClick={() => setRegistryMode('manual_total')}
                className={`min-h-[44px] px-3.5 rounded-xl text-xs sm:text-sm font-medium cursor-pointer ${
                  registryMode === 'manual_total'
                    ? 'bg-[#0F5C5C] text-white dark:bg-[#2DD4BF] dark:text-[#0B1716]'
                    : 'bg-[#F3EFE8] dark:bg-[#222826]'
                }`}
              >
                حالت دستی: مبلغ استعلامی کل
              </button>
              <button
                type="button"
                onClick={() => setRegistryMode('manual_parts')}
                className={`min-h-[44px] px-3.5 rounded-xl text-xs sm:text-sm font-medium cursor-pointer ${
                  registryMode === 'manual_parts'
                    ? 'bg-[#0F5C5C] text-white dark:bg-[#2DD4BF] dark:text-[#0B1716]'
                    : 'bg-[#F3EFE8] dark:bg-[#222826]'
                }`}
              >
                حالت دستی: تفکیک اجزای هزینه
              </button>
            </div>

            {registryMode === 'rule' && verifiedRule && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="eur-val" className="block text-xs font-semibold mb-1.5">
                      ارزش مبنای گمرکی گوشی (یورو)
                    </label>
                    <input
                      id="eur-val"
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      value={eurValueInput}
                      onChange={(e) => setEurValueInput(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="customs-rate" className="block text-xs font-semibold mb-1.5">
                      نرخ مبنای گمرک / سنا (تومان برای هر ۱ یورو)
                    </label>
                    <input
                      id="customs-rate"
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      value={customsEurRateInput}
                      onChange={(e) => setCustomsEurRateInput(e.target.value)}
                      placeholder="نرخ مبنای یورو گمرک"
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm tabular-nums"
                    />
                  </div>
                </div>

                {ruleBreakdown && (
                  <div className="p-4 rounded-xl bg-[#FAF8F4] dark:bg-[#121614] border border-[#E7E2D8] dark:border-[#262B29] space-y-2 text-sm tabular-nums">
                    <div className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                      پله اعمال‌شده: {ruleBreakdown.matchedBracketLabel} ({ruleBreakdown.dutyPercent}٪) · ترتیب محاسبه: حقوق ورودی ← مالیات بر ارزش افزوده ← هلال احمر و عوارض
                    </div>
                    <div className="flex justify-between">
                      <span>ارزش پایه ریالی/تومانی گمرک</span>
                      <strong>{formatFaNumber(ruleBreakdown.customsBaseToman)} تومان</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>حقوق ورودی</span>
                      <strong>{formatFaNumber(ruleBreakdown.dutyToman)} تومان</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>مالیات بر ارزش افزوده ({verifiedRule.vatPercent}٪ روی ارزش + حقوق)</span>
                      <strong>{formatFaNumber(ruleBreakdown.vatToman)} تومان</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>هلال احمر و عوارض ثابت</span>
                      <strong>
                        {formatFaNumber(ruleBreakdown.redCrescentToman + ruleBreakdown.fixedFeeToman)} تومان
                      </strong>
                    </div>
                    <div className="pt-2 border-t border-[#E7E2D8] dark:border-[#262B29] flex justify-between text-base font-bold text-[#0F5C5C] dark:text-[#2DD4BF]">
                      <span>برآورد جمع رجیستری</span>
                      <span>{formatFaNumber(ruleBreakdown.totalToman)} تومان</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {registryMode === 'manual_total' && (
              <div className="space-y-3 max-w-lg">
                <label htmlFor="manual-total-reg" className="block text-xs font-semibold">
                  مبلغ استعلامی کل رجیستری از سامانه گمرک (تومان)
                </label>
                <input
                  id="manual-total-reg"
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={manualTotalRegInput}
                  onChange={(e) => setManualTotalRegInput(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm tabular-nums"
                />
                <div className="p-4 rounded-xl bg-[#F0F7F6] dark:bg-[#142624] flex items-center justify-between text-sm font-bold text-[#0F5C5C] dark:text-[#2DD4BF] tabular-nums">
                  <span>هزینه ثبت‌شده رجیستری</span>
                  <span>
                    {formatFaNumber(Math.max(0, parseLocalizedNumber(manualTotalRegInput) ?? 0))} تومان
                  </span>
                </div>
              </div>
            )}

            {registryMode === 'manual_parts' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="m-duty" className="block text-xs font-semibold mb-1.5">
                      حقوق ورودی (تومان)
                    </label>
                    <input
                      id="m-duty"
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      value={manualDutyInput}
                      onChange={(e) => setManualDutyInput(e.target.value)}
                      placeholder="0"
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="m-vat" className="block text-xs font-semibold mb-1.5">
                      مالیات ارزش افزوده (تومان)
                    </label>
                    <input
                      id="m-vat"
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      value={manualVatInput}
                      onChange={(e) => setManualVatInput(e.target.value)}
                      placeholder="0"
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="m-levies" className="block text-xs font-semibold mb-1.5">
                      عوارض و هلال احمر (تومان)
                    </label>
                    <input
                      id="m-levies"
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      value={manualLeviesInput}
                      onChange={(e) => setManualLeviesInput(e.target.value)}
                      placeholder="0"
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm tabular-nums"
                    />
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#F0F7F6] dark:bg-[#142624] flex items-center justify-between text-sm font-bold text-[#0F5C5C] dark:text-[#2DD4BF] tabular-nums">
                  <span>جمع اجزای دستی رجیستری</span>
                  <span>{formatFaNumber(manualPartsTotal)} تومان</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TOOL 3: Iraq vs Iran Purchase Comparison */}
      {toolId === 3 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-4 sm:p-5 space-y-4">
            <h2 className="text-base font-bold">ورود قیمت‌ها و نرخ‌های تفکیک‌شده</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="iq-price" className="block text-xs font-semibold mb-1.5">
                  قیمت کالا در عراق
                </label>
                <input
                  id="iq-price"
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={iraqPriceInput}
                  onChange={(e) => setIraqPriceInput(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="iq-cur" className="block text-xs font-semibold mb-1.5">
                  واحد
                </label>
                <select
                  id="iq-cur"
                  value={iraqPriceCurrency}
                  onChange={(e) => setIraqPriceCurrency(e.target.value as 'IQD' | 'USD')}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm cursor-pointer"
                >
                  <option value="IQD">دینار (IQD)</option>
                  <option value="USD">دلار (USD)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="buy-rate" className="block text-xs font-semibold mb-1.5">
                  نرخ خرید واقعی (تومان برای هر ۱ {iraqPriceCurrency === 'IQD' ? 'دینار' : 'دلار'})
                </label>
                <input
                  id="buy-rate"
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={purchaseRateInput}
                  onChange={(e) => setPurchaseRateInput(e.target.value)}
                  placeholder={
                    iraqPriceCurrency === 'IQD'
                      ? effectiveIqdToman
                        ? `پیش‌فرض فعال: ${effectiveIqdToman}`
                        : 'مثلاً 100'
                      : effectiveUsdToman
                      ? `پیش‌فرض فعال: ${effectiveUsdToman}`
                      : 'مثلاً 100000'
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="customs-ref-rate" className="block text-xs font-semibold mb-1.5">
                  نرخ مبنای گمرک (یادداشت مستقل، تومان)
                </label>
                <input
                  id="customs-ref-rate"
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={customsRefRateInput}
                  onChange={(e) => setCustomsRefRateInput(e.target.value)}
                  placeholder="جدا از نرخ خرید صرافی"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="reg-cost-cmp" className="block text-xs font-semibold mb-1.5">
                  هزینه رجیستری / ثبت دستی (تومان)
                </label>
                <input
                  id="reg-cost-cmp"
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={compareRegCostInput}
                  onChange={(e) => setCompareRegCostInput(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="ir-price-cmp" className="block text-xs font-semibold mb-1.5">
                  قیمت همان کالا در ایران (تومان)
                </label>
                <input
                  id="ir-price-cmp"
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={iranPriceInput}
                  onChange={(e) => setIranPriceInput(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-4 sm:p-5 space-y-4">
            <h2 className="text-base font-bold">نتیجه مقایسه</h2>
            {!comparisonResult ? (
              <p className="text-sm text-[#57534E] dark:text-[#A8A29E]">
                برای محاسبه، نرخ خرید واقعی را وارد کنید یا ابتدا نرخ دینار/دلار را در مبدل سه‌ارزی ثبت نمایید.
              </p>
            ) : (
              <div className="space-y-3 text-sm tabular-nums">
                <div className="flex justify-between py-2 border-b border-[#F0ECE4] dark:border-[#232927]">
                  <span>معادل تومانی قیمت خرید در عراق</span>
                  <strong>{formatFaNumber(comparisonResult.iraqPurchaseToman)} تومان</strong>
                </div>
                <div className="flex justify-between py-2 border-b border-[#F0ECE4] dark:border-[#232927]">
                  <span>هزینه رجیستری / ثبت مسافری</span>
                  <strong>{formatFaNumber(comparisonResult.registrationToman)} تومان</strong>
                </div>
                <div className="flex justify-between py-2 border-b border-[#F0ECE4] dark:border-[#232927] text-base font-bold text-[#0F5C5C] dark:text-[#2DD4BF]">
                  <span>جمع تمام‌شده خرید از عراق</span>
                  <span>{formatFaNumber(comparisonResult.totalIraqPathToman)} تومان</span>
                </div>
                <div className="flex justify-between py-2 border-b border-[#F0ECE4] dark:border-[#232927]">
                  <span>قیمت بازار ایران</span>
                  <strong>{formatFaNumber(comparisonResult.iranPriceToman)} تومان</strong>
                </div>

                <div className="p-4 rounded-xl bg-[#FAF8F4] dark:bg-[#121614] border border-[#E7E2D8] dark:border-[#262B29]">
                  {comparisonResult.differenceToman > 0 ? (
                    <p className="font-bold text-emerald-700 dark:text-emerald-400">
                      خرید از عراق حدود {formatFaNumber(comparisonResult.differenceToman)} تومان ارزان‌تر تمام می‌شود.
                    </p>
                  ) : comparisonResult.differenceToman < 0 ? (
                    <p className="font-bold text-rose-700 dark:text-rose-400">
                      خرید از ایران حدود {formatFaNumber(Math.abs(comparisonResult.differenceToman))} تومان ارزان‌تر تمام می‌شود.
                    </p>
                  ) : (
                    <p className="font-bold">هزینه هر دو مسیر برابر است.</p>
                  )}
                  {customsRefRateInput.trim() && (
                    <p className="text-xs text-[#57534E] dark:text-[#A8A29E] mt-1">
                      نرخ مبنای گمرک ثبت‌شده جداگانه: {customsRefRateInput} تومان
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TOOL 6: Generator (Mowalledah) Bill Calculator */}
      {toolId === 6 && (
        <div className="max-w-2xl rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="amp-count" className="block text-xs font-semibold mb-1.5">
                تعداد آمپر اشتراکی
              </label>
              <input
                id="amp-count"
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={amperesInput}
                onChange={(e) => setAmperesInput(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="amp-price" className="block text-xs font-semibold mb-1.5">
                نرخ هر آمپر در محله (دینار)
              </label>
              <input
                id="amp-price"
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={pricePerAmpInput}
                onChange={(e) => setPricePerAmpInput(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="amp-split" className="block text-xs font-semibold mb-1.5">
                تعداد هم‌خانه / واحد
              </label>
              <input
                id="amp-split"
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={roommatesInput}
                onChange={(e) => setRoommatesInput(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm tabular-nums"
              />
            </div>
          </div>

          {(() => {
            const amps = Math.max(0, parseLocalizedNumber(amperesInput) ?? 0);
            const price = Math.max(0, parseLocalizedNumber(pricePerAmpInput) ?? 0);
            const split = Math.max(1, Math.floor(parseLocalizedNumber(roommatesInput) ?? 1));
            const totalIqd = amps * price;
            const perPersonIqd = totalIqd / split;
            return (
              <div className="p-4 rounded-xl bg-[#FAF8F4] dark:bg-[#121614] border border-[#E7E2D8] dark:border-[#262B29] space-y-2.5 text-sm tabular-nums">
                <div className="flex justify-between">
                  <span>جمع قبض ماهانه مولّده</span>
                  <strong className="text-base text-[#0F5C5C] dark:text-[#2DD4BF]">
                    {formatFaNumber(totalIqd)} دینار
                  </strong>
                </div>
                {effectiveIqdToman && (
                  <div className="flex justify-between text-xs text-[#57534E] dark:text-[#A8A29E]">
                    <span>معادل تومانی (بر پایه نرخ فعال)</span>
                    <span>{formatFaNumber(totalIqd * effectiveIqdToman)} تومان</span>
                  </div>
                )}
                <div className="pt-2 border-t border-[#E7E2D8] dark:border-[#262B29] flex justify-between">
                  <span>سهم هر نفر / واحد ({formatFaNumber(split)} سهم)</span>
                  <strong>{formatFaNumber(perPersonIqd, 0)} دینار</strong>
                </div>
                {effectiveIqdToman && (
                  <div className="flex justify-between text-xs text-[#57534E] dark:text-[#A8A29E]">
                    <span>سهم هر نفر به تومان</span>
                    <span>{formatFaNumber(perPersonIqd * effectiveIqdToman)} تومان</span>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
};
