import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Copy, ExternalLink, Plane, Printer, RotateCcw } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { RecordMetaLine } from '../../components/RecordMetaLine';
import { useToast } from '../../components/Toast';
import {
  calculateCustomsFromRule,
  compareIraqVsIranPurchase,
  convertPriceToEur,
  convertTriCurrency,
  normalizeIqdRateToPerUnit,
} from '../../lib/finance';
import {
  formatFaNumber,
  formatIsoDateFa,
  getEffectiveStatus,
  parseLocalizedNumber,
  parsePositiveRate,
} from '../../lib/text';
import type { LoadedDataset, ManualRates } from '../../types/data';

interface CurrencyToolsPageProps {
  toolId: 1 | 2 | 3 | 6;
  dataset: LoadedDataset;
  manualRates: ManualRates;
  ratesFeedUrl: string;
  onUpdateRatesFeedUrl: (url: string) => void;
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
  ratesFeedUrl,
  onUpdateRatesFeedUrl,
  onUpdateManualRates,
  isBookmarked,
  onToggleBookmark,
  onNavigate,
  onBack,
}) => {
  const { showToast } = useToast();
  // Resolve daily rates directly from emam.my ./data/rates.json
  const fetchedIqdRec = dataset.rates?.records.find(
    (r) => r.currency === 'IQD' && getEffectiveStatus(r.status, r.validUntil) === 'verified'
  );
  const fetchedUsdRec = dataset.rates?.records.find(
    (r) => r.currency === 'USD' && getEffectiveStatus(r.status, r.validUntil) === 'verified'
  );
  const fetchedEurRec = dataset.rates?.records.find(
    (r) => r.currency === 'EUR' && getEffectiveStatus(r.status, r.validUntil) === 'verified'
  );

  const effectiveIqdToman = manualRates.iqdToman ?? fetchedIqdRec?.tomanPerUnit ?? null;
  const effectiveUsdToman = manualRates.usdToman ?? fetchedUsdRec?.tomanPerUnit ?? null;
  const effectiveEurToman = manualRates.eurToman ?? fetchedEurRec?.tomanPerUnit ?? null;

  const hasManualOverride = Boolean(
    manualRates.iqdToman || manualRates.usdToman || manualRates.eurToman
  );

  const ratesUpdatedLabel = dataset.rates?.updatedAt
    ? formatIsoDateFa(dataset.rates.updatedAt)
    : '';
  const ratesNoteLabel = dataset.rates?.notes || fetchedIqdRec?.sourceName || '';

  // Derived cross-rates strictly from rates.json (or manual override)
  const derivedIqdPerEur =
    effectiveIqdToman && effectiveEurToman ? effectiveEurToman / effectiveIqdToman : null;
  const derivedUsdPerEur =
    effectiveUsdToman && effectiveEurToman ? effectiveEurToman / effectiveUsdToman : null;

  // Tool 1 state
  const [iqdUnitScale, setIqdUnitScale] = useState<1 | 100 | 1000>(1000);
  const [iqdRateInput, setIqdRateInput] = useState<string>(
    manualRates.iqdToman ? String(manualRates.iqdToman * 1000) : ''
  );
  const [usdRateInput, setUsdRateInput] = useState<string>(
    manualRates.usdToman ? String(manualRates.usdToman) : ''
  );
  const [eurRateInput, setEurRateInput] = useState<string>(
    manualRates.eurToman ? String(manualRates.eurToman) : ''
  );
  const [feedUrlInput, setFeedUrlInput] = useState<string>(ratesFeedUrl);
  const [rateError, setRateError] = useState<string>('');
  const [amountInput, setAmountInput] = useState<string>('1000');
  const [fromCurrency, setFromCurrency] = useState<'IQD' | 'TOMAN' | 'USD' | 'EUR'>('IQD');

  // Tool 2 state (Mobile Registry anchored to rates.json)
  const verifiedRule = dataset.customs?.rules.find(
    (r) => getEffectiveStatus(r.status, r.validUntil) === 'verified' && r.brackets.length > 0
  );
  const [registryMode, setRegistryMode] = useState<'rule' | 'manual_total' | 'manual_parts'>('rule');
  const [phonePriceInput, setPhonePriceInput] = useState<string>('200000');
  const [phonePriceCurrency, setPhonePriceCurrency] = useState<'IQD' | 'USD' | 'EUR'>('IQD');
  // Empty means: automatically use live rates.json! User can override if desired.
  const [customCustomsEurRateInput, setCustomCustomsEurRateInput] = useState<string>('');
  const [customIqdPerEurInput, setCustomIqdPerEurInput] = useState<string>('');
  const [customUsdPerEurInput, setCustomUsdPerEurInput] = useState<string>('');
  const [fixedFeeInput, setFixedFeeInput] = useState<string>('0');
  const [includeArticle28, setIncludeArticle28] = useState<boolean>(false);
  const [manualDutyInput, setManualDutyInput] = useState<string>('');
  const [manualVatInput, setManualVatInput] = useState<string>('');
  const [manualLeviesInput, setManualLeviesInput] = useState<string>('');
  const [manualTotalRegInput, setManualTotalRegInput] = useState<string>('5000000');

  // Reset custom overrides if user clicks sync with rates.json
  const activeCustomsEurRate =
    parsePositiveRate(customCustomsEurRateInput) ??
    effectiveEurToman ??
    verifiedRule?.defaultCustomsBaseRateTomanPerEur ??
    null;

  const activeIqdPerEur =
    parsePositiveRate(customIqdPerEurInput) ??
    derivedIqdPerEur ??
    verifiedRule?.defaultIqdPerEur ??
    1560;

  const activeUsdPerEur =
    parsePositiveRate(customUsdPerEurInput) ??
    derivedUsdPerEur ??
    verifiedRule?.defaultUsdPerEur ??
    1.08;

  // Tool 3 state (Comparison)
  const [iraqPriceInput, setIraqPriceInput] = useState<string>('200000');
  const [iraqPriceCurrency, setIraqPriceCurrency] = useState<'IQD' | 'USD' | 'EUR'>('IQD');
  const [purchaseRateInput, setPurchaseRateInput] = useState<string>('');
  const [customsRefRateInput, setCustomsRefRateInput] = useState<string>('');
  const [compareRegCostInput, setCompareRegCostInput] = useState<string>('7880000');
  const [iranPriceInput, setIranPriceInput] = useState<string>('50000000');

  // Tool 6 state (Generator)
  const [amperesInput, setAmperesInput] = useState<string>('5');
  const [pricePerAmpInput, setPricePerAmpInput] = useState<string>('15000');
  const [roommatesInput, setRoommatesInput] = useState<string>('1');

  useEffect(() => {
    setFeedUrlInput(ratesFeedUrl);
  }, [ratesFeedUrl]);

  const handleApplyManualRates = (e: React.FormEvent) => {
    e.preventDefault();
    setRateError('');

    let nextIqd = manualRates.iqdToman;
    let nextUsd = manualRates.usdToman;
    let nextEur = manualRates.eurToman;

    if (iqdRateInput.trim()) {
      const parsed = parsePositiveRate(iqdRateInput);
      if (parsed === null) {
        setRateError('نرخ دینار باید عددی بزرگ‌تر از صفر باشد.');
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

    if (eurRateInput.trim()) {
      const parsedEur = parsePositiveRate(eurRateInput);
      if (parsedEur === null) {
        setRateError('نرخ یورو باید عددی بزرگ‌تر از صفر باشد.');
        return;
      }
      nextEur = parsedEur;
    }

    onUpdateManualRates({
      iqdToman: nextIqd,
      usdToman: nextUsd,
      eurToman: nextEur,
    });
  };

  const handleResetManualRates = () => {
    setIqdRateInput('');
    setUsdRateInput('');
    setEurRateInput('');
    setRateError('');
    onUpdateManualRates({ iqdToman: null, usdToman: null, eurToman: null });
  };

  const triResult = useMemo(() => {
    const amount = parseLocalizedNumber(amountInput);
    if (amount === null || !effectiveIqdToman || !effectiveUsdToman) return null;
    return convertTriCurrency(
      amount,
      fromCurrency,
      effectiveIqdToman,
      effectiveUsdToman,
      effectiveEurToman
    );
  }, [amountInput, fromCurrency, effectiveIqdToman, effectiveUsdToman, effectiveEurToman]);

  // Tool 2: Purchase price of the phone itself in Toman strictly from rates.json
  const phonePurchaseToman = useMemo(() => {
    const rawPrice = parsePositiveRate(phonePriceInput);
    if (!rawPrice) return null;
    if (phonePriceCurrency === 'IQD') {
      return effectiveIqdToman ? rawPrice * effectiveIqdToman : null;
    }
    if (phonePriceCurrency === 'USD') {
      return effectiveUsdToman ? rawPrice * effectiveUsdToman : null;
    }
    return effectiveEurToman ? rawPrice * effectiveEurToman : null;
  }, [phonePriceInput, phonePriceCurrency, effectiveIqdToman, effectiveUsdToman, effectiveEurToman]);

  // Tool 2: Live customs calculation anchored to rates.json
  const ruleBreakdown = useMemo(() => {
    if (!verifiedRule) return null;
    const rawPrice = parsePositiveRate(phonePriceInput);
    const fixedFee = Math.max(0, parseLocalizedNumber(fixedFeeInput) ?? 0);

    if (!rawPrice || !activeCustomsEurRate) return null;
    const eurVal = convertPriceToEur(
      rawPrice,
      phonePriceCurrency,
      activeIqdPerEur,
      activeUsdPerEur
    );
    if (!eurVal) return null;

    return calculateCustomsFromRule(eurVal, activeCustomsEurRate, {
      ...verifiedRule,
      fixedFeeToman: fixedFee,
    });
  }, [
    verifiedRule,
    phonePriceInput,
    phonePriceCurrency,
    activeCustomsEurRate,
    activeIqdPerEur,
    activeUsdPerEur,
    fixedFeeInput,
  ]);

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
      iraqPriceCurrency === 'IQD'
        ? effectiveIqdToman
        : iraqPriceCurrency === 'USD'
        ? effectiveUsdToman
        : effectiveEurToman;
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
    effectiveEurToman,
  ]);

  const sendRegistryToComparison = () => {
    if (!ruleBreakdown) return;
    setIraqPriceInput(phonePriceInput);
    setIraqPriceCurrency(phonePriceCurrency);
    setCompareRegCostInput(String(Math.round(ruleBreakdown.totalToman)));
    if (activeCustomsEurRate) {
      setCustomsRefRateInput(String(Math.round(activeCustomsEurRate)));
    }
    onNavigate('#/tool/3');
  };

  const tabs: { id: 1 | 2 | 3 | 6; label: string }[] = [
    { id: 1, label: '۱. مبدل چهارارزی' },
    { id: 2, label: '۲. رجیستری گوشی' },
    { id: 3, label: '۳. مقایسه خرید ایران ↔ عراق' },
    { id: 6, label: '۶. قبض مولّده' },
  ];

  const titles: Record<1 | 2 | 3 | 6, { title: string; subtitle: string }> = {
    1: {
      title: 'مبدل هم‌زمان چهارارزی (دینار ↔ تومان ↔ دلار ↔ یورو)',
      subtitle:
        'نرخ‌های روزانه مستقیماً از فایل data/rates.json روی دامنه emam.my خوانده می‌شوند. در صورت نیاز می‌توانید نرخ صرافی محله را دستی جایگزین کنید.',
    },
    2: {
      title: 'محاسبه‌گر دقیق هزینه رجیستری گوشی مسافری در ایران',
      subtitle:
        'قیمت ریالی/تومانی گوشی و برابری دینار، دلار و یورو مستقیماً از فایل rates.json محاسبه و فرمول پله‌ای گمرک مسافری اعمال می‌شود.',
    },
    3: {
      title: 'مقایسه‌گر خرید گوشی و کالا (ایران ↔ عراق)',
      subtitle:
        'محاسبه معادل تومانی قیمت خرید از عراق بر اساس rates.json به‌علاوه هزینه رجیستری و مقایسه با قیمت ایران.',
    },
    6: {
      title: 'محاسبه‌گر قبض مولّده (آمپری)',
      subtitle:
        'محاسبه هزینه ماهانه برق مولّده بر اساس آمپر، معادل تومانی و دلاری از rates.json و سهم هر هم‌خانه.',
    },
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={titles[toolId].title}
        subtitle={titles[toolId].subtitle}
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      {/* Live rates.json Reference Strip (Single Source of Truth across all 4 tools) */}
      {(effectiveIqdToman || effectiveUsdToman || effectiveEurToman) && (
        <div className="jk-card-flat bg-[var(--paper-2)] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-bold text-[var(--ink)]">
            <span className="jk-label">
              {hasManualOverride ? 'نرخ دستی فعال:' : 'معیار فعال (rates.json):'}
            </span>
            {effectiveIqdToman && (
              <span>۱ دینار = {formatFaNumber(effectiveIqdToman, 2)} تومان</span>
            )}
            {effectiveUsdToman && (
              <>
                <span aria-hidden="true" className="text-[var(--ink-3)]">·</span>
                <span>۱ دلار = {formatFaNumber(effectiveUsdToman, 0)} تومان</span>
              </>
            )}
            {effectiveEurToman && (
              <>
                <span aria-hidden="true" className="text-[var(--ink-3)]">·</span>
                <span>۱ یورو = {formatFaNumber(effectiveEurToman, 0)} تومان</span>
              </>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-[var(--ink-2)]">
            {ratesNoteLabel && <span>{ratesNoteLabel}</span>}
            {ratesUpdatedLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span>تاریخ: {ratesUpdatedLabel}</span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Tool switcher */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onNavigate(`#/tool/${tab.id}`)}
            className={`jk-chip ${toolId === tab.id ? 'jk-chip-on' : ''}`}
          >
            {tab.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onNavigate('#/tool/7')}
          className="jk-chip"
        >
          ۷. شمارنده اسکناس
        </button>
        <button
          type="button"
          onClick={() => onNavigate('#/tool/5')}
          className="jk-chip"
        >
          ۵. دنگ‌حساب سفر/خانه
        </button>
        <button
          type="button"
          onClick={() => onNavigate('#/tool/8')}
          className="jk-chip"
        >
          ۸. طلای ایران ↔ عراق
        </button>
      </div>

      {/* TOOL 1: Quad-currency converter (IQD / TOMAN / USD / EUR) */}
      {toolId === 1 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Instant Converter */}
          <div className="lg:col-span-7 jk-card p-4 sm:p-5 space-y-5">
            <h2 className="text-base font-black">محاسبه آنی دینار، تومان، دلار و یورو</h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="convert-amount" className="block text-xs font-bold mb-1.5">
                  مبلغ (پذیرش ارقام فارسی، عربی، لاتین و جداکننده)
                </label>
                <input
                  id="convert-amount"
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="1,000"
                  className="w-full min-h-[48px] px-3.5 rounded-xl jk-field text-base font-bold tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="from-currency" className="block text-xs font-bold mb-1.5">
                  ارز مبدا
                </label>
                <select
                  id="from-currency"
                  value={fromCurrency}
                  onChange={(e) =>
                    setFromCurrency(e.target.value as 'IQD' | 'TOMAN' | 'USD' | 'EUR')
                  }
                  className="w-full min-h-[48px] px-3 rounded-xl jk-field text-sm font-bold cursor-pointer"
                >
                  <option value="IQD">دینار عراق (IQD)</option>
                  <option value="TOMAN">تومان ایران</option>
                  <option value="USD">دلار آمریکا (USD)</option>
                  <option value="EUR">یورو (EUR)</option>
                </select>
              </div>
            </div>

            {/* Quick Amount Chips */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="jk-label">مبالغ پرکاربرد:</span>
              {(fromCurrency === 'IQD'
                ? ['10000', '25000', '50000', '100000', '250000', '500000', '1000000']
                : fromCurrency === 'TOMAN'
                ? ['1000000', '5000000', '10000000', '50000000']
                : ['20', '50', '100', '500', '1000']
              ).map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAmountInput(val)}
                  className={`jk-chip !min-h-[30px] !px-2.5 !text-[11.5px] tabular-nums ${
                    amountInput === val ? 'jk-chip-on' : ''
                  }`}
                >
                  {formatFaNumber(Number(val))}
                </button>
              ))}
            </div>

            {!effectiveIqdToman || !effectiveUsdToman ? (
              <div className="p-4 rounded-[var(--r)] bg-[var(--paper-2)] border border-[var(--edge)] text-sm text-[var(--ink-2)]">
                نرخی در <span className="ltr-inline">data/rates.json</span> یافت نشد. می‌توانید نرخ صرافی محله را در ستون کناری دستی وارد کنید.
              </div>
            ) : triResult ? (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-4 rounded-[var(--r)] bg-[var(--paper-2)] border border-[var(--edge)]">
                    <div className="text-xs text-[var(--ink-2)]">دینار عراق (IQD)</div>
                    <div className="mt-1.5 text-xl font-black tabular-nums">
                      {formatFaNumber(triResult.iqd, 2)}
                    </div>
                  </div>
                  <div className="p-4 rounded-[var(--r)] bg-[var(--cat-tint)] border border-[var(--edge-strong)] shadow-[var(--sh-sm)]">
                    <div className="text-xs text-[var(--ink)] font-bold">تومان ایران</div>
                    <div className="mt-1.5 text-xl font-black tabular-nums text-[var(--ink)]">
                      {formatFaNumber(triResult.toman, 0)}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[var(--ink-2)] tabular-nums">
                      معادل ریال: {formatFaNumber(triResult.toman * 10, 0)} ریال
                    </div>
                  </div>
                  <div className="p-4 rounded-[var(--r)] bg-[var(--paper-2)] border border-[var(--edge)]">
                    <div className="text-xs text-[var(--ink-2)]">دلار آمریکا (USD)</div>
                    <div className="mt-1.5 text-xl font-black tabular-nums">
                      {formatFaNumber(triResult.usd, 2)}
                    </div>
                  </div>
                  <div className="p-4 rounded-[var(--r)] bg-[var(--paper-2)] border border-[var(--edge)]">
                    <div className="text-xs text-[var(--ink-2)]">یورو (EUR)</div>
                    <div className="mt-1.5 text-xl font-black tabular-nums">
                      {triResult.eur !== null ? formatFaNumber(triResult.eur, 2) : '—'}
                    </div>
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={async () => {
                      const txt = `تبدیل ارز عراقیار:\n${formatFaNumber(triResult.iqd, 0)} دینار = ${formatFaNumber(triResult.toman, 0)} تومان = ${formatFaNumber(triResult.usd, 2)} دلار${triResult.eur !== null ? ` = ${formatFaNumber(triResult.eur, 2)} یورو` : ''}`;
                      try {
                        await navigator.clipboard.writeText(txt);
                        showToast('نتیجه تبدیل چهارارزی کپی شد');
                      } catch {
                        showToast('کپی در حافظه میسر نشد');
                      }
                    }}
                    className="jk-btn !min-h-[36px] !px-3 !text-xs"
                  >
                    <Copy className="size-3.5" />
                    <span>کپی نتیجه تبدیل</span>
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-[var(--danger)] font-bold">
                لطفاً مبلغ معتبر (عدد نامنفی) وارد کنید.
              </p>
            )}

            {effectiveIqdToman && effectiveUsdToman && (
              <div className="space-y-3 pt-2 border-t border-[var(--line-soft)]">
                <div className="text-xs text-[var(--ink-2)] flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
                  <span>
                    هر ۱۰۰ دلار ≈{' '}
                    <strong>{formatFaNumber((effectiveUsdToman * 100) / effectiveIqdToman, 0)}</strong> دینار
                  </span>
                  {derivedIqdPerEur && (
                    <span>
                      هر ۱ یورو ≈ <strong>{formatFaNumber(derivedIqdPerEur, 2)}</strong> دینار
                    </span>
                  )}
                  {derivedUsdPerEur && (
                    <span>
                      هر ۱ یورو ≈ <strong>{formatFaNumber(derivedUsdPerEur, 3)}</strong> دلار
                    </span>
                  )}
                </div>

                {/* Quick Iraqi Market Cheat Sheet */}
                <div className="rounded-[var(--r)] bg-[var(--paper-2)] border border-[var(--edge)] p-3">
                  <div className="text-[11.5px] font-black text-[var(--ink-2)] mb-2">
                    جدول سریع خرید بازار عراق (بر اساس نرخ فعال)
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs tabular-nums">
                    {[1000, 5000, 10000, 25000, 50000, 100000, 250000, 1000000].map((iqd) => (
                      <button
                        key={iqd}
                        type="button"
                        onClick={() => {
                          setFromCurrency('IQD');
                          setAmountInput(String(iqd));
                        }}
                        className="text-right p-2 rounded-lg bg-[var(--surface)] border border-[var(--edge)] hover:border-[var(--edge-strong)] cursor-pointer"
                      >
                        <div className="font-black text-[var(--ink)]">{formatFaNumber(iqd)} د.ع</div>
                        <div className="text-[11px] text-[var(--ink-2)] mt-0.5">
                          {formatFaNumber(iqd * effectiveIqdToman, 0)} ت
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Rate Override & Feed Settings */}
          <div className="lg:col-span-5 jk-card p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-black">تنظیم دستی صرافی (اختیاری)</h2>
              {hasManualOverride && (
                <button
                  type="button"
                  onClick={handleResetManualRates}
                  className="jk-btn !min-h-[34px] !px-2.5 !text-xs !border-[var(--danger)] !text-[var(--danger)]"
                >
                  <RotateCcw className="size-3.5" />
                  <span>بازگشت به rates.json</span>
                </button>
              )}
            </div>

            {dataset.rates?.records[0] && (
              <RecordMetaLine record={dataset.rates.records[0]} />
            )}

            <form onSubmit={handleApplyManualRates} className="space-y-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="iqd-rate" className="text-xs font-bold">
                    نرخ دینار عراق به تومان
                  </label>
                  <div className="flex items-center gap-1 text-[11px]">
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
                        className={`min-h-[30px] px-2 rounded-md cursor-pointer tabular-nums font-bold ${
                          iqdUnitScale === unit
                            ? 'bg-[var(--ink)] text-[var(--paper)]'
                            : 'bg-[var(--surface-2)] text-[var(--ink)] border border-[var(--edge)]'
                        }`}
                      >
                        هر {formatFaNumber(unit)}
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
                  placeholder={
                    effectiveIqdToman
                      ? `پیش‌فرض rates.json: ${Math.round(effectiveIqdToman * iqdUnitScale * 100) / 100}`
                      : `مثلاً ${iqdUnitScale * 186}`
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl jk-field text-sm tabular-nums"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="usd-rate" className="block text-xs font-bold mb-1.5">
                    نرخ ۱ دلار (تومان)
                  </label>
                  <input
                    id="usd-rate"
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={usdRateInput}
                    onChange={(e) => setUsdRateInput(e.target.value)}
                    placeholder={effectiveUsdToman ? String(effectiveUsdToman) : '289710'}
                    className="w-full min-h-[42px] px-3 rounded-xl jk-field text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="eur-rate" className="block text-xs font-bold mb-1.5">
                    نرخ ۱ یورو (تومان)
                  </label>
                  <input
                    id="eur-rate"
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={eurRateInput}
                    onChange={(e) => setEurRateInput(e.target.value)}
                    placeholder={effectiveEurToman ? String(effectiveEurToman) : '311220'}
                    className="w-full min-h-[42px] px-3 rounded-xl jk-field text-sm tabular-nums"
                  />
                </div>
              </div>

              {rateError && (
                <div role="alert" className="text-xs text-[var(--danger)] font-bold">
                  {rateError}
                </div>
              )}

              <button type="submit" className="jk-btn jk-btn-primary w-full">
                اعمال نرخ دستی موقت
              </button>
            </form>

            {/* Self-hosted data/rates.json path */}
            <div className="pt-3 border-t border-[var(--line-soft)] space-y-2">
              <label htmlFor="rates-feed-url" className="block text-[11.5px] font-bold text-[var(--ink-2)]">
                مسیر فایل نرخ (پیش‌فرض خودکار: <span className="ltr-inline">./data/rates.json</span>)
              </label>
              <div className="flex gap-2">
                <input
                  id="rates-feed-url"
                  type="text"
                  dir="ltr"
                  value={feedUrlInput}
                  onChange={(e) => setFeedUrlInput(e.target.value)}
                  placeholder="./data/rates.json"
                  className="flex-1 min-h-[40px] px-3 rounded-xl jk-field text-xs"
                />
                <button
                  type="button"
                  onClick={() => onUpdateRatesFeedUrl(feedUrlInput.trim())}
                  className="jk-btn !min-h-[40px] !px-3 !text-xs"
                >
                  اعمال
                </button>
              </div>
              {dataset.errors.ratesFeed && (
                <p role="alert" className="text-xs text-[var(--danger)] font-bold">
                  {dataset.errors.ratesFeed}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TOOL 2: Accurate Mobile Registry Calculator anchored to rates.json */}
      {toolId === 2 && (
        <div className="space-y-5">
          <div className="jk-card p-4 sm:p-5 space-y-5">
            {dataset.customs?.rules[0] && <RecordMetaLine record={dataset.customs.rules[0]} />}

            <div className="flex flex-wrap items-center gap-2">
              {verifiedRule && (
                <button
                  type="button"
                  onClick={() => setRegistryMode('rule')}
                  className={`jk-chip ${registryMode === 'rule' ? 'jk-chip-on' : ''}`}
                >
                  فرمول دقیق پله‌ای گمرک ({verifiedRule.version})
                </button>
              )}
              <button
                type="button"
                onClick={() => setRegistryMode('manual_total')}
                className={`jk-chip ${registryMode === 'manual_total' ? 'jk-chip-on' : ''}`}
              >
                ورود مستقیم مبلغ استعلامی
              </button>
              <button
                type="button"
                onClick={() => setRegistryMode('manual_parts')}
                className={`jk-chip ${registryMode === 'manual_parts' ? 'jk-chip-on' : ''}`}
              >
                جمع دستی اجزای هزینه
              </button>
            </div>

            {registryMode === 'rule' && verifiedRule && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Inputs */}
                <div className="lg:col-span-6 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label htmlFor="phone-price" className="block text-xs font-bold mb-1.5">
                        قیمت گوشی (یا ارزش گمرکی TSC)
                      </label>
                      <input
                        id="phone-price"
                        type="text"
                        inputMode="decimal"
                        dir="ltr"
                        value={phonePriceInput}
                        onChange={(e) => setPhonePriceInput(e.target.value)}
                        placeholder="مثلاً 200,000"
                        className="w-full min-h-[48px] px-3.5 rounded-xl jk-field text-base font-black tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="phone-cur" className="block text-xs font-bold mb-1.5">
                        واحد قیمت
                      </label>
                      <select
                        id="phone-cur"
                        value={phonePriceCurrency}
                        onChange={(e) =>
                          setPhonePriceCurrency(e.target.value as 'IQD' | 'USD' | 'EUR')
                        }
                        className="w-full min-h-[48px] px-3 rounded-xl jk-field text-sm font-bold cursor-pointer"
                      >
                        <option value="IQD">دینار عراق (IQD)</option>
                        <option value="USD">دلار آمریکا (USD)</option>
                        <option value="EUR">یورو (EUR)</option>
                      </select>
                    </div>
                  </div>

                  {/* Quick presets */}
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="jk-label">نمونه سریع:</span>
                    {[
                      { label: '۲۰۰ هزار دینار', v: '200000', c: 'IQD' as const },
                      { label: '۵۰۰ هزار دینار', v: '500000', c: 'IQD' as const },
                      { label: '۳۰۰ دلار', v: '300', c: 'USD' as const },
                      { label: '۷۰۰ یورو', v: '700', c: 'EUR' as const },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setPhonePriceInput(preset.v);
                          setPhonePriceCurrency(preset.c);
                        }}
                        className="jk-chip !min-h-[32px] !px-2.5 !text-[12px]"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  {/* Customs base EUR rate + cross rates synced from rates.json */}
                  <div className="pt-3 border-t border-[var(--line-soft)] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="jk-label">نرخ ارز مبنای محاسبه گمرک</span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setCustomCustomsEurRateInput('');
                            setCustomIqdPerEurInput('');
                            setCustomUsdPerEurInput('');
                          }}
                          className={`jk-chip !min-h-[30px] !px-2.5 !text-[11px] ${
                            !customCustomsEurRateInput ? 'jk-chip-on' : ''
                          }`}
                        >
                          نرخ روز rates.json ({effectiveEurToman ? formatFaNumber(effectiveEurToman) : '—'})
                        </button>
                        {verifiedRule.defaultCustomsBaseRateTomanPerEur && (
                          <button
                            type="button"
                            onClick={() =>
                              setCustomCustomsEurRateInput(
                                String(verifiedRule.defaultCustomsBaseRateTomanPerEur)
                              )
                            }
                            className={`jk-chip !min-h-[30px] !px-2.5 !text-[11px] ${
                              customCustomsEurRateInput ===
                              String(verifiedRule.defaultCustomsBaseRateTomanPerEur)
                                ? 'jk-chip-on'
                                : ''
                            }`}
                          >
                            نرخ مبادله‌ای ({formatFaNumber(verifiedRule.defaultCustomsBaseRateTomanPerEur)})
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="customs-rate" className="block text-xs font-bold mb-1.5">
                          نرخ مبنای هر ۱ یورو (تومان)
                        </label>
                        <input
                          id="customs-rate"
                          type="text"
                          inputMode="decimal"
                          dir="ltr"
                          value={customCustomsEurRateInput}
                          onChange={(e) => setCustomCustomsEurRateInput(e.target.value)}
                          placeholder={
                            effectiveEurToman
                              ? `خودکار از rates.json: ${effectiveEurToman}`
                              : '311220'
                          }
                          className="w-full min-h-[42px] px-3 rounded-xl jk-field text-sm tabular-nums"
                        />
                      </div>

                      {phonePriceCurrency === 'IQD' && (
                        <div>
                          <label htmlFor="iqd-per-eur" className="block text-xs font-bold mb-1.5">
                            برابری هر ۱ یورو به دینار عراق
                          </label>
                          <input
                            id="iqd-per-eur"
                            type="text"
                            inputMode="decimal"
                            dir="ltr"
                            value={customIqdPerEurInput}
                            onChange={(e) => setCustomIqdPerEurInput(e.target.value)}
                            placeholder={
                              derivedIqdPerEur
                                ? `خودکار از rates.json: ${derivedIqdPerEur.toFixed(2)}`
                                : '1670.53'
                            }
                            className="w-full min-h-[42px] px-3 rounded-xl jk-field text-sm tabular-nums"
                          />
                        </div>
                      )}

                      {phonePriceCurrency === 'USD' && (
                        <div>
                          <label htmlFor="usd-per-eur" className="block text-xs font-bold mb-1.5">
                            برابری هر ۱ یورو به دلار آمریکا
                          </label>
                          <input
                            id="usd-per-eur"
                            type="text"
                            inputMode="decimal"
                            dir="ltr"
                            value={customUsdPerEurInput}
                            onChange={(e) => setCustomUsdPerEurInput(e.target.value)}
                            placeholder={
                              derivedUsdPerEur
                                ? `خودکار از rates.json: ${derivedUsdPerEur.toFixed(4)}`
                                : '1.0742'
                            }
                            className="w-full min-h-[42px] px-3 rounded-xl jk-field text-sm tabular-nums"
                          />
                        </div>
                      )}

                      <div>
                        <label htmlFor="fixed-fee" className="block text-xs font-bold mb-1.5">
                          کارمزد دفتر پستی / ثبت مرزی (اختیاری، تومان)
                        </label>
                        <input
                          id="fixed-fee"
                          type="text"
                          inputMode="decimal"
                          dir="ltr"
                          value={fixedFeeInput}
                          onChange={(e) => setFixedFeeInput(e.target.value)}
                          className="w-full min-h-[42px] px-3 rounded-xl jk-field text-sm tabular-nums"
                        />
                      </div>
                    </div>

                    <label className="flex items-start gap-2 pt-1 text-xs font-bold text-[var(--ink)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeArticle28}
                        onChange={(e) => setIncludeArticle28(e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-[var(--ink)]"
                      />
                      <span>
                        لحاظ کردن عوارض ویژه ماده ۲۸ (
                        {formatFaNumber(
                          dataset.registryRules?.additionalLevies?.article28SpecialLevyPct ?? 1.2,
                          1
                        )}
                        ٪ — در صورت اعمال در پرونده)
                      </span>
                    </label>
                  </div>
                </div>

                {/* Live Formula Breakdown Output */}
                <div className="lg:col-span-6">
                  {!ruleBreakdown ? (
                    <div className="p-5 rounded-[var(--r-lg)] bg-[var(--paper-2)] border border-[var(--edge)] text-sm text-[var(--ink-2)]">
                      لطفاً قیمت معتبر (بزرگ‌تر از صفر) وارد کنید.
                    </div>
                  ) : (
                    <div className="rounded-[var(--r-lg)] bg-[var(--paper-2)] border border-[var(--edge)] overflow-hidden text-sm tabular-nums">
                      {(() => {
                        const art28Pct =
                          dataset.registryRules?.additionalLevies?.article28SpecialLevyPct ?? 1.2;
                        const art28Toman = includeArticle28
                          ? ruleBreakdown.customsBaseToman * (art28Pct / 100)
                          : 0;
                        const grandTotalToman = ruleBreakdown.totalToman + art28Toman;
                        return (
                          <>
                            {/* Highlighted Total Header */}
                            <div className="jk-stripes bg-[var(--cat-soft)] p-5 border-b border-[var(--edge)] flex flex-wrap items-baseline justify-between gap-2">
                              <div>
                                <div className="text-xs font-bold text-[var(--ink-2)]">
                                  برآورد کل هزینه گمرک و رجیستری در ایران
                                </div>
                                <div className="mt-1 text-2xl sm:text-3xl font-black text-[var(--ink)]">
                                  {formatFaNumber(grandTotalToman, 0)}{' '}
                                  <span className="text-sm font-bold">تومان</span>
                                </div>
                                <div className="mt-0.5 text-[11.5px] font-semibold text-[var(--ink-2)]">
                                  معادل {formatFaNumber(grandTotalToman * 10, 0)} ریال
                                </div>
                              </div>
                              <div className="text-xs font-bold text-[var(--ink)] bg-[var(--surface)] border border-[var(--edge)] rounded-md px-2.5 py-1.5">
                                ارزش گمرکی: {formatFaNumber(ruleBreakdown.eurValue, 2)} یورو
                              </div>
                            </div>

                            <div className="p-5 space-y-3">
                              <div className="text-xs text-[var(--ink-2)]">
                                پله اعمال‌شده:{' '}
                                <strong className="text-[var(--ink)]">
                                  {ruleBreakdown.matchedBracketLabel}
                                </strong>
                              </div>

                              <div className="space-y-2 text-xs sm:text-[13px]">
                                <div className="flex justify-between gap-2">
                                  <span>۱. ارزش پایه کالا (به تومان / ریالی)</span>
                                  <strong>{formatFaNumber(ruleBreakdown.customsBaseToman, 0)} تومان</strong>
                                </div>
                                <div className="flex justify-between gap-2">
                                  <span>
                                    ۲. حقوق ورودی ({formatFaNumber(ruleBreakdown.dutyPercent)}٪ ارزش پایه)
                                  </span>
                                  <strong>{formatFaNumber(ruleBreakdown.dutyToman, 0)} تومان</strong>
                                </div>
                                <div className="flex justify-between gap-2">
                                  <span>
                                    ۳. مالیات ارزش افزوده (
                                    {formatFaNumber(verifiedRule.vatPercent ?? 10)}٪ از ارزش پایه + حقوق ورودی)
                                  </span>
                                  <strong>{formatFaNumber(ruleBreakdown.vatToman, 0)} تومان</strong>
                                </div>
                                <div className="flex justify-between gap-2">
                                  <span>
                                    ۴. عوارض هلال احمر (
                                    {formatFaNumber(verifiedRule.redCrescentPercentOfDuty ?? 1)}٪ از حقوق ورودی)
                                  </span>
                                  <strong>
                                    {formatFaNumber(ruleBreakdown.redCrescentToman, 0)} تومان
                                  </strong>
                                </div>
                                <div className="flex justify-between gap-2">
                                  <span>۵. عوارض پسماند (نیم در هزار ارزش پایه)</span>
                                  <strong>{formatFaNumber(ruleBreakdown.wasteToman, 0)} تومان</strong>
                                </div>
                                {includeArticle28 && (
                                  <div className="flex justify-between gap-2 text-amber-800 dark:text-amber-300">
                                    <span>۶. عوارض ویژه ماده ۲۸ ({formatFaNumber(art28Pct, 1)}٪)</span>
                                    <strong>{formatFaNumber(art28Toman, 0)} تومان</strong>
                                  </div>
                                )}
                                {ruleBreakdown.fixedFeeToman > 0 && (
                                  <div className="flex justify-between gap-2">
                                    <span>کارمزد ثابت دفتر ثبت</span>
                                    <strong>
                                      {formatFaNumber(ruleBreakdown.fixedFeeToman, 0)} تومان
                                    </strong>
                                  </div>
                                )}
                              </div>

                              {/* Combined Phone Purchase + Registry Total from rates.json */}
                              {phonePurchaseToman !== null && (
                                <div className="pt-3 border-t border-[var(--edge)] space-y-1.5 text-xs sm:text-[13px]">
                                  <div className="flex justify-between gap-2 text-[var(--ink-2)]">
                                    <span>قیمت خود گوشی در عراق (بر اساس rates.json)</span>
                                    <strong>{formatFaNumber(phonePurchaseToman, 0)} تومان</strong>
                                  </div>
                                  <div className="flex justify-between gap-2 text-sm font-black text-[var(--ink)]">
                                    <span>جمع تمام‌شده گوشی + رجیستری</span>
                                    <span>
                                      {formatFaNumber(phonePurchaseToman + grandTotalToman, 0)} تومان
                                    </span>
                                  </div>
                                </div>
                              )}

                              <div className="pt-3 border-t border-[var(--edge)] flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] text-[var(--ink-3)]">
                                  مبنای نهایی گمرک ارزش جدول TSC همان مدل است و نرخ مبنای یوروی گمرک را بالا می‌توانید تغییر دهید.
                                </span>
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => window.print()}
                                    className="jk-btn !min-h-[38px] !px-3 !text-xs"
                                  >
                                    <Printer className="size-3.5" />
                                    <span>چاپ</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const summaryTxt = [
                                        `محاسبه رجیستری گوشی در عراقیار:`,
                                        `• قیمت گوشی: ${phonePriceInput} ${phonePriceCurrency} (ارزش گمرکی: ${formatFaNumber(ruleBreakdown.eurValue, 2)} یورو)`,
                                        `• برآورد کل گمرک و رجیستری: ${formatFaNumber(grandTotalToman, 0)} تومان${includeArticle28 ? ` (با احتساب ماده ۲۸)` : ''}`,
                                        phonePurchaseToman !== null
                                          ? `• جمع تمام‌شده گوشی + رجیستری: ${formatFaNumber(phonePurchaseToman + grandTotalToman, 0)} تومان`
                                          : '',
                                      ]
                                        .filter(Boolean)
                                        .join('\n');
                                      try {
                                        await navigator.clipboard.writeText(summaryTxt);
                                        showToast('گزارش محاسبه رجیستری کپی شد');
                                      } catch {
                                        showToast('کپی در حافظه میسر نشد');
                                      }
                                    }}
                                    className="jk-btn !min-h-[38px] !px-3 !text-xs"
                                  >
                                    <Copy className="size-3.5" />
                                    <span>کپی محاسبه</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={sendRegistryToComparison}
                                    className="jk-btn jk-btn-primary !min-h-[38px] !px-3.5 !text-xs"
                                  >
                                    <span>مقایسه با قیمت ایران</span>
                                    <ArrowLeft className="size-3.5" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  )}
                </div>
              </div>
            )}

            {registryMode === 'manual_total' && (
              <div className="space-y-3 max-w-lg">
                <label htmlFor="manual-total-reg" className="block text-xs font-bold">
                  مبلغ استعلامی کل رجیستری از سامانه گمرک (تومان)
                </label>
                <input
                  id="manual-total-reg"
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={manualTotalRegInput}
                  onChange={(e) => setManualTotalRegInput(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl jk-field text-sm tabular-nums"
                />
                <div className="p-4 rounded-[var(--r)] bg-[var(--cat-tint)] border border-[var(--edge-strong)] flex items-center justify-between text-sm font-black text-[var(--ink)] tabular-nums">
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
                    <label htmlFor="m-duty" className="block text-xs font-bold mb-1.5">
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
                      className="w-full min-h-[44px] px-3 rounded-xl jk-field text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="m-vat" className="block text-xs font-bold mb-1.5">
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
                      className="w-full min-h-[44px] px-3 rounded-xl jk-field text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="m-levies" className="block text-xs font-bold mb-1.5">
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
                      className="w-full min-h-[44px] px-3 rounded-xl jk-field text-sm tabular-nums"
                    />
                  </div>
                </div>
                <div className="p-4 rounded-[var(--r)] bg-[var(--cat-tint)] border border-[var(--edge-strong)] flex items-center justify-between text-sm font-black text-[var(--ink)] tabular-nums">
                  <span>جمع اجزای دستی رجیستری</span>
                  <span>{formatFaNumber(manualPartsTotal)} تومان</span>
                </div>
              </div>
            )}
          </div>

          {dataset.registryRules && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Passenger Registry Steps & SANA Basis */}
              <div className="lg:col-span-5 jk-card p-4 sm:p-5 space-y-3">
                <h3 className="text-sm sm:text-base font-black text-[var(--ink)]">
                  مراحل ثبت و مبنای ارزی رجیستری ۱۴۰۵
                </h3>
                {dataset.registryRules.exchangeRateBasis?.passengerAndPostal && (
                  <div className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 text-xs leading-relaxed text-[var(--ink-2)] space-y-1.5">
                    <p>
                      <strong className="text-[var(--ink)]">مبنای نرخ ارز گمرک: </strong>
                      {dataset.registryRules.exchangeRateBasis.passengerAndPostal}
                    </p>
                    {dataset.registryRules.exchangeRateBasis.commercialNote && (
                      <p className="text-[11px] text-[var(--ink-3)]">
                        {dataset.registryRules.exchangeRateBasis.commercialNote}
                      </p>
                    )}
                    {dataset.registryRules.exchangeRateBasis.referencePage?.url && (
                      <a
                        href={dataset.registryRules.exchangeRateBasis.referencePage.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11.5px] font-bold text-[var(--accent)] hover:underline pt-0.5"
                      >
                        <span>{dataset.registryRules.exchangeRateBasis.referencePage.title}</span>
                        <ExternalLink className="size-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                )}

                {dataset.registryRules.keySteps && dataset.registryRules.keySteps.length > 0 && (
                  <ol className="space-y-2 text-xs leading-relaxed text-[var(--ink-2)]">
                    {dataset.registryRules.keySteps.map((step, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="size-5 shrink-0 rounded-full bg-[var(--cat-tint)] border border-[var(--edge-strong)] text-[11px] font-black text-[var(--ink)] flex items-center justify-center mt-0.5">
                          {formatFaNumber(i + 1)}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                )}

                {dataset.registryRules.disclaimer && (
                  <p className="text-[11px] text-[var(--ink-3)] pt-1 border-t border-[var(--line-soft)]">
                    {dataset.registryRules.disclaimer}
                  </p>
                )}
              </div>

              {/* 1405 Exit Tax Table with Live IQD Equivalent */}
              {dataset.registryRules.exitTax1405Toman && (
                <div className="lg:col-span-7 jk-card p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm sm:text-base font-black text-[var(--ink)] flex items-center gap-2">
                      <Plane className="size-4 text-[var(--accent)]" aria-hidden="true" />
                      <span>جدول عوارض خروج از کشور ۱۴۰۵ (با معادل دینار روز)</span>
                    </h3>
                    {effectiveIqdToman && (
                      <span className="text-[11px] font-bold text-[var(--ink-3)] tabular-nums">
                        مبنای دینار: {formatFaNumber(effectiveIqdToman, 1)} تومان
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs tabular-nums">
                    {dataset.registryRules.exitTax1405Toman.atabat && (
                      <div className="rounded-xl border border-[var(--edge-strong)] bg-[var(--cat-tint)] p-3.5 space-y-2">
                        <div className="font-black text-[var(--ink)]">زیارت عتبات عالیات</div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[var(--ink-2)]">زمینی / دریایی:</span>
                          <span className="text-left">
                            <strong className="block text-[var(--ink)]">
                              {formatFaNumber(dataset.registryRules.exitTax1405Toman.atabat.landOrSea)} تومان
                            </strong>
                            {effectiveIqdToman && (
                              <span className="text-[10.5px] text-[var(--ink-3)]">
                                ≈ {formatFaNumber(dataset.registryRules.exitTax1405Toman.atabat.landOrSea / effectiveIqdToman, 0)} دینار
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[var(--ink-2)]">هوایی:</span>
                          <span className="text-left">
                            <strong className="block text-[var(--ink)]">
                              {formatFaNumber(dataset.registryRules.exitTax1405Toman.atabat.air)} تومان
                            </strong>
                            {effectiveIqdToman && (
                              <span className="text-[10.5px] text-[var(--ink-3)]">
                                ≈ {formatFaNumber(dataset.registryRules.exitTax1405Toman.atabat.air / effectiveIqdToman, 0)} دینار
                              </span>
                            )}
                          </span>
                        </div>
                        {dataset.registryRules.exitTax1405Toman.atabat.note && (
                          <p className="text-[10.5px] text-[var(--ink-3)] leading-snug pt-1 border-t border-[var(--edge)]">
                            {dataset.registryRules.exitTax1405Toman.atabat.note}
                          </p>
                        )}
                      </div>
                    )}

                    {dataset.registryRules.exitTax1405Toman.tourist && (
                      <div className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3.5 space-y-2">
                        <div className="font-black text-[var(--ink)]">سفرهای عادی (سیاحتی)</div>
                        {(
                          [
                            ['بار اول', dataset.registryRules.exitTax1405Toman.tourist.first],
                            ['بار دوم', dataset.registryRules.exitTax1405Toman.tourist.second],
                            ['بار سوم به بعد', dataset.registryRules.exitTax1405Toman.tourist.thirdPlus],
                          ] as const
                        ).map(([lbl, val]) => (
                          <div key={lbl} className="flex justify-between gap-2">
                            <span className="text-[var(--ink-2)]">{lbl}:</span>
                            <span className="text-left">
                              <strong className="block text-[var(--ink)]">{formatFaNumber(val)} تومان</strong>
                              {effectiveIqdToman && (
                                <span className="text-[10.5px] text-[var(--ink-3)]">
                                  ≈ {formatFaNumber(val / effectiveIqdToman, 0)} دینار
                                </span>
                              )}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {dataset.registryRules.exitTax1405Toman.hajj && (
                      <div className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3.5 space-y-2">
                        <div className="font-black text-[var(--ink)]">حج تمتع و عمره</div>
                        {(
                          [
                            ['بار اول', dataset.registryRules.exitTax1405Toman.hajj.first],
                            ['بار دوم', dataset.registryRules.exitTax1405Toman.hajj.second],
                            ['بار سوم به بعد', dataset.registryRules.exitTax1405Toman.hajj.thirdPlus],
                          ] as const
                        ).map(([lbl, val]) => (
                          <div key={lbl} className="flex justify-between gap-2">
                            <span className="text-[var(--ink-2)]">{lbl}:</span>
                            <span className="text-left">
                              <strong className="block text-[var(--ink)]">{formatFaNumber(val)} تومان</strong>
                              {effectiveIqdToman && (
                                <span className="text-[10.5px] text-[var(--ink-3)]">
                                  ≈ {formatFaNumber(val / effectiveIqdToman, 0)} دینار
                                </span>
                              )}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="text-[11px] text-[var(--ink-3)] space-y-1 pt-1">
                    {dataset.registryRules.exitTax1405Toman.borderResidents && (
                      <p>مرزنشینان: {dataset.registryRules.exitTax1405Toman.borderResidents}</p>
                    )}
                    {dataset.registryRules.exitTax1405Toman.note && (
                      <p>{dataset.registryRules.exitTax1405Toman.note}</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TOOL 3: Iraq vs Iran Purchase Comparison */}
      {toolId === 3 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 jk-card p-4 sm:p-5 space-y-4">
            <h2 className="text-base font-black">ورود قیمت‌ها و نرخ‌های تفکیک‌شده</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="iq-price" className="block text-xs font-bold mb-1.5">
                  قیمت کالا در عراق
                </label>
                <input
                  id="iq-price"
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={iraqPriceInput}
                  onChange={(e) => setIraqPriceInput(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl jk-field text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="iq-cur" className="block text-xs font-bold mb-1.5">
                  واحد
                </label>
                <select
                  id="iq-cur"
                  value={iraqPriceCurrency}
                  onChange={(e) => setIraqPriceCurrency(e.target.value as 'IQD' | 'USD' | 'EUR')}
                  className="w-full min-h-[44px] px-3 rounded-xl jk-field text-sm font-bold cursor-pointer"
                >
                  <option value="IQD">دینار (IQD)</option>
                  <option value="USD">دلار (USD)</option>
                  <option value="EUR">یورو (EUR)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="buy-rate" className="block text-xs font-bold mb-1.5">
                  نرخ خرید (تومان برای هر ۱{' '}
                  {iraqPriceCurrency === 'IQD'
                    ? 'دینار'
                    : iraqPriceCurrency === 'USD'
                    ? 'دلار'
                    : 'یورو'}
                  )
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
                        ? `خودکار از rates.json: ${effectiveIqdToman}`
                        : '186.3'
                      : iraqPriceCurrency === 'USD'
                      ? effectiveUsdToman
                        ? `خودکار از rates.json: ${effectiveUsdToman}`
                        : '289710'
                      : effectiveEurToman
                      ? `خودکار از rates.json: ${effectiveEurToman}`
                      : '311220'
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl jk-field text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="customs-ref-rate" className="block text-xs font-bold mb-1.5">
                  نرخ مبنای گمرک (یادداشت مستقل، تومان)
                </label>
                <input
                  id="customs-ref-rate"
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={customsRefRateInput}
                  onChange={(e) => setCustomsRefRateInput(e.target.value)}
                  placeholder="اختیاری"
                  className="w-full min-h-[44px] px-3 rounded-xl jk-field text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="reg-cost-cmp" className="block text-xs font-bold mb-1.5">
                  هزینه رجیستری / ثبت مسافری (تومان)
                </label>
                <input
                  id="reg-cost-cmp"
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={compareRegCostInput}
                  onChange={(e) => setCompareRegCostInput(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl jk-field text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="ir-price-cmp" className="block text-xs font-bold mb-1.5">
                  قیمت همان کالا در ایران (تومان)
                </label>
                <input
                  id="ir-price-cmp"
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={iranPriceInput}
                  onChange={(e) => setIranPriceInput(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl jk-field text-sm tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 jk-card p-4 sm:p-5 space-y-4">
            <h2 className="text-base font-black">نتیجه مقایسه</h2>
            {!comparisonResult ? (
              <p className="text-sm text-[var(--ink-2)]">
                لطفاً مقادیر معتبر وارد کنید تا مقایسه انجام شود.
              </p>
            ) : (
              <div className="space-y-3 text-sm tabular-nums">
                <div className="flex justify-between py-2 border-b border-[var(--line-soft)]">
                  <span>معادل تومانی قیمت خرید در عراق</span>
                  <strong>{formatFaNumber(comparisonResult.iraqPurchaseToman, 0)} تومان</strong>
                </div>
                <div className="flex justify-between py-2 border-b border-[var(--line-soft)]">
                  <span>هزینه رجیستری / ثبت مسافری</span>
                  <strong>{formatFaNumber(comparisonResult.registrationToman, 0)} تومان</strong>
                </div>
                <div className="flex justify-between py-2 border-b border-[var(--line-soft)] text-base font-black text-[var(--ink)]">
                  <span>جمع تمام‌شده خرید از عراق</span>
                  <span>{formatFaNumber(comparisonResult.totalIraqPathToman, 0)} تومان</span>
                </div>
                <div className="flex justify-between py-2 border-b border-[var(--line-soft)]">
                  <span>قیمت بازار ایران</span>
                  <strong>{formatFaNumber(comparisonResult.iranPriceToman, 0)} تومان</strong>
                </div>

                <div className="p-4 rounded-[var(--r)] bg-[var(--paper-2)] border border-[var(--edge)]">
                  {comparisonResult.differenceToman > 0 ? (
                    <p className="font-black text-[var(--success)]">
                      خرید از عراق حدود {formatFaNumber(comparisonResult.differenceToman, 0)} تومان ارزان‌تر تمام می‌شود.
                    </p>
                  ) : comparisonResult.differenceToman < 0 ? (
                    <p className="font-black text-[var(--danger)]">
                      خرید از ایران حدود {formatFaNumber(Math.abs(comparisonResult.differenceToman), 0)} تومان ارزان‌تر تمام می‌شود.
                    </p>
                  ) : (
                    <p className="font-black">هزینه هر دو مسیر برابر است.</p>
                  )}
                  {customsRefRateInput.trim() && (
                    <p className="text-xs text-[var(--ink-2)] mt-1">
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
        <div className="max-w-2xl jk-card p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="amp-count" className="block text-xs font-bold mb-1.5">
                تعداد آمپر اشتراکی
              </label>
              <input
                id="amp-count"
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={amperesInput}
                onChange={(e) => setAmperesInput(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl jk-field text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="amp-price" className="block text-xs font-bold mb-1.5">
                نرخ هر آمپر در محله (دینار)
              </label>
              <input
                id="amp-price"
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={pricePerAmpInput}
                onChange={(e) => setPricePerAmpInput(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl jk-field text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="amp-split" className="block text-xs font-bold mb-1.5">
                تعداد هم‌خانه / واحد
              </label>
              <input
                id="amp-split"
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={roommatesInput}
                onChange={(e) => setRoommatesInput(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl jk-field text-sm tabular-nums"
              />
            </div>
          </div>

          {(() => {
            const amps = Math.max(0, parseLocalizedNumber(amperesInput) ?? 0);
            const price = Math.max(0, parseLocalizedNumber(pricePerAmpInput) ?? 0);
            const split = Math.max(1, Math.floor(parseLocalizedNumber(roommatesInput) ?? 1));
            const totalIqd = amps * price;
            const perPersonIqd = totalIqd / split;
            const totalToman = effectiveIqdToman ? totalIqd * effectiveIqdToman : null;
            const perPersonToman = effectiveIqdToman ? perPersonIqd * effectiveIqdToman : null;
            const totalUsd =
              totalToman && effectiveUsdToman ? totalToman / effectiveUsdToman : null;

            return (
              <div className="p-4 rounded-[var(--r)] bg-[var(--paper-2)] border border-[var(--edge)] space-y-2.5 text-sm tabular-nums">
                <div className="flex justify-between">
                  <span>جمع قبض ماهانه مولّده</span>
                  <strong className="text-base font-black text-[var(--ink)]">
                    {formatFaNumber(totalIqd)} دینار
                  </strong>
                </div>
                {totalToman !== null && (
                  <div className="flex justify-between text-xs text-[var(--ink-2)]">
                    <span>معادل تومانی (بر اساس rates.json)</span>
                    <strong>{formatFaNumber(totalToman, 0)} تومان</strong>
                  </div>
                )}
                {totalUsd !== null && (
                  <div className="flex justify-between text-xs text-[var(--ink-2)]">
                    <span>معادل دلاری</span>
                    <strong>{formatFaNumber(totalUsd, 2)} دلار</strong>
                  </div>
                )}
                <div className="pt-2 border-t border-[var(--edge)] flex justify-between">
                  <span>سهم هر نفر / واحد ({formatFaNumber(split)} سهم)</span>
                  <strong>{formatFaNumber(perPersonIqd, 0)} دینار</strong>
                </div>
                {perPersonToman !== null && (
                  <div className="flex justify-between text-xs text-[var(--ink-2)]">
                    <span>سهم هر نفر به تومان</span>
                    <strong>{formatFaNumber(perPersonToman, 0)} تومان</strong>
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
