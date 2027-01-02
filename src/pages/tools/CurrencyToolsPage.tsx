import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowLeft, Copy, ExternalLink, Loader2, Plane, Printer, RefreshCw, RotateCcw, Share2 } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { RateHistoryChart } from '../../components/RateHistoryChart';
import { RecordMetaLine } from '../../components/RecordMetaLine';
import { ShareCardModal } from '../../components/ShareCardModal';
import { useToast } from '../../components/Toast';
import {
  calculateCustomsFromRule,
  compareIraqVsIranPurchase,
  convertPriceToEur,
  normalizeIqdRateToPerUnit,
} from '../../lib/finance';
import {
  convertMultiCurrency,
  resolveFxRates,
  type IraqMarketMode,
} from '../../lib/fxEngine';
import { evaluateRateFreshness } from '../../lib/rateFreshness';
import {
  formatFaNumber,
  formatIsoDateFa,
  getEffectiveStatus,
  parseLocalizedNumber,
  parsePositiveRate,
} from '../../lib/text';
import type { LoadedDataset, ManualRates, RateAlertRule } from '../../types/data';

interface CurrencyToolsPageProps {
  toolId: 1 | 2 | 3 | 6;
  dataset: LoadedDataset;
  manualRates: ManualRates;
  rateAlerts?: RateAlertRule[];
  onUpdateRateAlerts?: (next: RateAlertRule[]) => void;
  ratesFeedUrl: string;
  onUpdateRatesFeedUrl: (url: string) => void;
  onUpdateManualRates: (next: ManualRates) => void;
  onRatesSynced?: (raw: Record<string, unknown>) => void;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onNavigate: (route: string) => void;
  onBack: () => void;
}

export const CurrencyToolsPage: React.FC<CurrencyToolsPageProps> = ({
  toolId,
  dataset,
  manualRates,
  rateAlerts = [],
  onUpdateRateAlerts,
  ratesFeedUrl,
  onUpdateRatesFeedUrl,
  onUpdateManualRates,
  onRatesSynced,
  isBookmarked,
  onToggleBookmark,
  onNavigate,
  onBack,
}) => {
  const { showToast } = useToast();
  const [refreshingRates, setRefreshingRates] = useState(false);
  const [shareCardOpen, setShareCardOpen] = useState(false);

  const iraqMode: IraqMarketMode = manualRates.iraqMarketMode ?? 'parallel';
  const resolvedFx = useMemo(
    () => resolveFxRates(dataset.rates, manualRates, iraqMode),
    [dataset.rates, manualRates, iraqMode]
  );
  const freshness = useMemo(() => evaluateRateFreshness(dataset.rates), [dataset.rates]);

  const effectiveIqdToman = resolvedFx.iqdToman?.rate ?? null;
  const effectiveUsdToman = resolvedFx.usdToman?.rate ?? null;
  const effectiveEurToman = resolvedFx.eurToman?.rate ?? null;
  const effectiveUsdToIqd = resolvedFx.usdToIqd?.rate ?? null;

  const hasManualOverride = Boolean(
    manualRates.iqdToman ||
      manualRates.usdToman ||
      manualRates.eurToman ||
      manualRates.usdToIqd ||
      manualRates.eurToIqd
  );

  const ratesUpdatedLabel = dataset.rates?.updatedAt
    ? `${formatIsoDateFa(dataset.rates.updatedAt)}${
        dataset.rates.updatedAtTime ? ` ساعت ${dataset.rates.updatedAtTime}` : ''
      }`
    : '';

  // Derived direct/multi-reference cross-rates (Iraq EUR/IQD and Global EUR/USD)
  const derivedIqdPerEur = resolvedFx.eurToIqd?.rate ?? null;
  const derivedUsdPerEur = resolvedFx.eurToUsd?.rate ?? null;

  // Tool 1 state
  const [iqdUnitScale, setIqdUnitScale] = useState<1 | 100 | 1000>(1000);
  const [usdIqdScale, setUsdIqdScale] = useState<1 | 100>(100);
  const [iqdRateInput, setIqdRateInput] = useState<string>(
    manualRates.iqdToman ? String(manualRates.iqdToman * 1000) : ''
  );
  const [usdRateInput, setUsdRateInput] = useState<string>(
    manualRates.usdToman ? String(manualRates.usdToman) : ''
  );
  const [eurRateInput, setEurRateInput] = useState<string>(
    manualRates.eurToman ? String(manualRates.eurToman) : ''
  );
  const [usdToIqdInput, setUsdToIqdInput] = useState<string>(
    manualRates.usdToIqd ? String(Math.round(manualRates.usdToIqd * 100)) : ''
  );
  const [eurToIqdInput, setEurToIqdInput] = useState<string>(
    manualRates.eurToIqd ? String(Math.round(manualRates.eurToIqd * 100)) : ''
  );
  const [feedUrlInput, setFeedUrlInput] = useState<string>(ratesFeedUrl);
  const [rateError, setRateError] = useState<string>('');
  const [amountInput, setAmountInput] = useState<string>('100');
  const [fromCurrency, setFromCurrency] = useState<'IQD' | 'TOMAN' | 'USD' | 'EUR'>('USD');

  const handleRefreshRatesLive = async () => {
    setRefreshingRates(true);
    try {
      const res = await fetch('/api/rates?refresh=1', { cache: 'no-store' });
      const data = (await res.json()) as Record<string, unknown>;
      if (!res.ok || !data.ok) {
        showToast(
          typeof data.error === 'string'
            ? data.error
            : 'دریافت نرخ زنده ناموفق بود؛ نرخ قبلی حفظ شد.'
        );
        return;
      }
      onRatesSynced?.(data);
      const cooldown = typeof data.cooldownRemainingSec === 'number' ? data.cooldownRemainingSec : 0;
      if (data.refreshed) {
        showToast('نرخ‌های بازار ایران و عراق با موفقیت به‌روزرسانی شد');
      } else if (cooldown > 0) {
        showToast(`آخرین نرخ زنده هم‌اکنون فعال است (استعلام بعدی تا ${Math.ceil(cooldown / 60)} دقیقه دیگر)`);
      } else {
        showToast('آخرین نرخ ثبت‌شده روی سرور بازخوانی شد');
      }
    } catch {
      showToast('ارتباط با سرویس استعلام نرخ برقرار نشد');
    } finally {
      setRefreshingRates(false);
    }
  };

  const handleSetIraqMode = (nextMode: IraqMarketMode) => {
    onUpdateManualRates({
      ...manualRates,
      iraqMarketMode: nextMode,
    });
  };

  // Tool 2 state (Mobile Registry with 5-tier 1405 brackets)
  const verifiedRule = dataset.customs?.rules.find(
    (r) => r.brackets.length > 0 && getEffectiveStatus(r.status, r.validUntil) !== 'expired'
  );
  const [registryMode, setRegistryMode] = useState<'rule' | 'manual_total' | 'manual_parts'>('rule');
  const [deviceType, setDeviceType] = useState<'smartphone' | 'feature_phone'>('smartphone');
  const [phonePriceInput, setPhonePriceInput] = useState<string>('200000');
  const [phonePriceCurrency, setPhonePriceCurrency] = useState<'IQD' | 'USD' | 'EUR'>('IQD');
  // Empty means: uses live market EUR as conditional estimate unless user enters SANA customs EUR rate
  const [customCustomsEurRateInput, setCustomCustomsEurRateInput] = useState<string>('');
  const [customIqdPerEurInput, setCustomIqdPerEurInput] = useState<string>('');
  const [customUsdPerEurInput, setCustomUsdPerEurInput] = useState<string>('');
  const [fixedFeeInput, setFixedFeeInput] = useState<string>('0');
  const [includeWasteTax, setIncludeWasteTax] = useState<boolean>(true);
  const [includeArticle28, setIncludeArticle28] = useState<boolean>(false);
  const [manualDutyInput, setManualDutyInput] = useState<string>('');
  const [manualVatInput, setManualVatInput] = useState<string>('');
  const [manualLeviesInput, setManualLeviesInput] = useState<string>('');
  const [manualTotalRegInput, setManualTotalRegInput] = useState<string>('5000000');

  const isUsingCustomCustomsEur = parsePositiveRate(customCustomsEurRateInput) !== null;
  const activeCustomsEurRate =
    parsePositiveRate(customCustomsEurRateInput) ??
    verifiedRule?.defaultCustomsBaseRateTomanPerEur ??
    effectiveEurToman ??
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
    let nextUsdToIqd = manualRates.usdToIqd ?? null;
    let nextEurToIqd = manualRates.eurToIqd ?? null;

    if (iqdRateInput.trim()) {
      const parsed = parsePositiveRate(iqdRateInput);
      if (parsed === null) {
        setRateError('نرخ دینار به تومان باید عددی بزرگ‌تر از صفر باشد.');
        return;
      }
      nextIqd = normalizeIqdRateToPerUnit(parsed, iqdUnitScale);
    }

    if (usdRateInput.trim()) {
      const parsedUsd = parsePositiveRate(usdRateInput);
      if (parsedUsd === null) {
        setRateError('نرخ دلار به تومان باید عددی بزرگ‌تر از صفر باشد.');
        return;
      }
      nextUsd = parsedUsd;
    }

    if (eurRateInput.trim()) {
      const parsedEur = parsePositiveRate(eurRateInput);
      if (parsedEur === null) {
        setRateError('نرخ یورو به تومان باید عددی بزرگ‌تر از صفر باشد.');
        return;
      }
      nextEur = parsedEur;
    }

    if (usdToIqdInput.trim()) {
      const parsedUsdIqd = parsePositiveRate(usdToIqdInput);
      if (parsedUsdIqd === null) {
        setRateError('نرخ مستقیم دلار به دینار باید عددی بزرگ‌تر از صفر باشد.');
        return;
      }
      nextUsdToIqd = parsedUsdIqd / usdIqdScale;
    }

    if (eurToIqdInput.trim()) {
      const parsedEurIqd = parsePositiveRate(eurToIqdInput);
      if (parsedEurIqd === null) {
        setRateError('نرخ مستقیم یورو به دینار باید عددی بزرگ‌تر از صفر باشد.');
        return;
      }
      nextEurToIqd = parsedEurIqd / 100;
    }

    onUpdateManualRates({
      iqdToman: nextIqd,
      usdToman: nextUsd,
      eurToman: nextEur,
      usdToIqd: nextUsdToIqd,
      eurToIqd: nextEurToIqd,
      iraqMarketMode: iraqMode,
    });
    showToast('نرخ دستی شما اعمال شد');
  };

  const handleResetManualRates = () => {
    setIqdRateInput('');
    setUsdRateInput('');
    setEurRateInput('');
    setUsdToIqdInput('');
    setEurToIqdInput('');
    setRateError('');
    onUpdateManualRates({
      iqdToman: null,
      usdToman: null,
      eurToman: null,
      usdToIqd: null,
      eurToIqd: null,
      iraqMarketMode: iraqMode,
    });
    showToast('نرخ‌های دستی پاک شد و نرخ‌های مرجع بازار فعال گردید');
  };

  const multiResult = useMemo(() => {
    const amount = parseLocalizedNumber(amountInput);
    if (amount === null) return null;
    return convertMultiCurrency(amount, fromCurrency, resolvedFx);
  }, [amountInput, fromCurrency, resolvedFx]);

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

  // Tool 2: Live customs calculation with 5-tier 1405 brackets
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

    const art28Pct =
      dataset.registryRules?.additionalLevies?.article28SpecialLevyPct ??
      verifiedRule.article28Percent ??
      1.2;

    return calculateCustomsFromRule(
      eurVal,
      activeCustomsEurRate,
      {
        ...verifiedRule,
        fixedFeeToman: fixedFee,
      },
      {
        deviceType,
        includeWasteTax,
        includeArticle28,
        article28Percent: art28Pct,
      }
    );
  }, [
    verifiedRule,
    phonePriceInput,
    phonePriceCurrency,
    activeCustomsEurRate,
    activeIqdPerEur,
    activeUsdPerEur,
    fixedFeeInput,
    deviceType,
    includeWasteTax,
    includeArticle28,
    dataset.registryRules,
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
        'تبدیل سریع دینار، تومان، دلار و یورو با نرخ روز بازار؛ در صورت نیاز می‌توانید نرخ صرافی محله را دستی وارد کنید.',
    },
    2: {
      title: 'محاسبه‌گر هزینه رجیستری گوشی مسافری در ایران',
      subtitle:
        'برآورد پله‌ای حقوق ورودی (۵ پله ۱۴۰۵)، مالیات ارزش افزوده و عوارض مسافری با تفکیک گوشی هوشمند و ساده و نرخ مبنای یوروی گمرک.',
    },
    3: {
      title: 'مقایسه‌گر خرید گوشی و کالا (ایران ↔ عراق)',
      subtitle:
        'محاسبه معادل تومانی خرید از عراق به‌علاوه هزینه رجیستری و مقایسه شفاف با قیمت بازار ایران.',
    },
    6: {
      title: 'محاسبه‌گر قبض مولّده (آمپری)',
      subtitle:
        'محاسبه هزینه ماهانه برق مولّده بر اساس آمپر، معادل تومانی و دلاری روز و سهم هر هم‌خانه.',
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

      {/* Live Multi-Reference Currency Strip + Honest Freshness */}
      <div className="jk-card-flat bg-[var(--paper-2)] px-4 py-3 space-y-2 text-xs tabular-nums">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-bold text-[var(--ink)]">
            <span className="jk-label">
              {hasManualOverride
                ? 'نرخ دستی فعال:'
                : freshness.stale
                  ? 'آخرین نرخ ثبت‌شده:'
                  : 'نرخ مرجع چندبازاره:'}
            </span>
            {effectiveUsdToIqd && (
              <span
                className={
                  resolvedFx.usdToIqd?.isEstimated
                    ? 'text-[var(--warning)]'
                    : 'text-[var(--success)]'
                }
              >
                ۱۰۰ دلار ({resolvedFx.usdToIqd?.badgeFa ?? 'بازار عراق'}) ={' '}
                {formatFaNumber(effectiveUsdToIqd * 100, 0)} دینار
              </span>
            )}
            {effectiveIqdToman && (
              <>
                <span aria-hidden="true" className="text-[var(--ink-3)]">·</span>
                <span>۱ دینار = {formatFaNumber(effectiveIqdToman, 1)} تومان</span>
              </>
            )}
            {effectiveUsdToman && (
              <>
                <span aria-hidden="true" className="text-[var(--ink-3)]">·</span>
                <span>۱ دلار ایران = {formatFaNumber(effectiveUsdToman, 0)} تومان</span>
              </>
            )}
            {effectiveEurToman && (
              <>
                <span aria-hidden="true" className="text-[var(--ink-3)]">·</span>
                <span>۱ یورو ایران = {formatFaNumber(effectiveEurToman, 0)} تومان</span>
              </>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {ratesUpdatedLabel && (
              <span className="text-[11px] font-semibold text-[var(--ink-2)]">
                {ratesUpdatedLabel} ({freshness.badgeFa})
              </span>
            )}
            <button
              type="button"
              disabled={refreshingRates}
              onClick={() => void handleRefreshRatesLive()}
              className="jk-btn !min-h-[32px] !px-2.5 !text-[11.5px]"
            >
              {refreshingRates ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <RefreshCw className="size-3.5" />
              )}
              <span>{refreshingRates ? 'در حال استعلام...' : 'استعلام نرخ جدید'}</span>
            </button>
          </div>
        </div>
        {freshness.detailFa && !hasManualOverride && (
          <div className="rounded-lg border border-[var(--warning)]/35 bg-[var(--warning-soft)] px-3 py-1.5 text-[11.5px] font-bold text-[var(--warning)] flex items-center gap-2">
            <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
            <span>{freshness.detailFa}</span>
          </div>
        )}
      </div>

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

      {/* TOOL 1: Multi-Reference Quad-currency converter (IQD / TOMAN / USD / EUR) */}
      {toolId === 1 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Instant Converter */}
          <div className="lg:col-span-7 jk-card p-4 sm:p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-black">محاسبه آنی دینار، تومان، دلار و یورو</h2>
              {/* Iraq Market Mode Switch: Parallel Free Market (default) vs Official CBI */}
              <div
                role="group"
                aria-label="نوع نرخ بازار عراق"
                className="inline-flex rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] p-0.5 text-[11.5px] font-bold"
              >
                <button
                  type="button"
                  onClick={() => handleSetIraqMode('parallel')}
                  className={`px-2.5 py-1 rounded-md cursor-pointer transition ${
                    iraqMode === 'parallel'
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
                  }`}
                >
                  بازار آزاد عراق (پیش‌فرض)
                </button>
                <button
                  type="button"
                  onClick={() => handleSetIraqMode('official')}
                  className={`px-2.5 py-1 rounded-md cursor-pointer transition ${
                    iraqMode === 'official'
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
                  }`}
                >
                  نرخ رسمی بانک مرکزی (CBI)
                </button>
              </div>
            </div>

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
                  placeholder="100"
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
                  <option value="USD">دلار آمریکا (USD)</option>
                  <option value="IQD">دینار عراق (IQD)</option>
                  <option value="TOMAN">تومان ایران</option>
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

            {!effectiveIqdToman && !effectiveUsdToman && !effectiveUsdToIqd ? (
              <div className="p-4 rounded-[var(--r)] bg-[var(--paper-2)] border border-[var(--edge)] text-sm text-[var(--ink-2)]">
                نرخ مرجع هنوز در دسترس نیست. می‌توانید نرخ صرافی محله را در ستون کناری دستی وارد کنید.
              </div>
            ) : multiResult ? (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* IQD Card */}
                  <div
                    className={`p-4 rounded-[var(--r)] border ${
                      fromCurrency === 'IQD'
                        ? 'bg-[var(--cat-tint)] border-[var(--edge-strong)] shadow-[var(--sh-sm)]'
                        : 'bg-[var(--paper-2)] border-[var(--edge)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-bold text-[var(--ink-2)]">دینار عراق (IQD)</span>
                      {multiResult.iqd && !multiResult.iqd.isSource && (
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                            multiResult.iqd.isEstimated
                              ? 'border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200'
                              : 'border-emerald-600/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                          }`}
                        >
                          {multiResult.iqd.badgeFa}
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 text-xl font-black tabular-nums">
                      {multiResult.iqd ? formatFaNumber(multiResult.iqd.value, 0) : '—'}
                    </div>
                    {multiResult.iqd?.formulaHintFa && (
                      <div className="mt-1 text-[10.5px] text-[var(--ink-3)] tabular-nums">
                        {multiResult.iqd.formulaHintFa}
                      </div>
                    )}
                  </div>

                  {/* TOMAN Card */}
                  <div
                    className={`p-4 rounded-[var(--r)] border ${
                      fromCurrency === 'TOMAN'
                        ? 'bg-[var(--cat-tint)] border-[var(--edge-strong)] shadow-[var(--sh-sm)]'
                        : 'bg-[var(--paper-2)] border-[var(--edge)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-bold text-[var(--ink)]">تومان ایران</span>
                      {multiResult.toman && !multiResult.toman.isSource && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded border border-[var(--edge)] bg-[var(--surface)] text-[var(--ink-2)]">
                          {multiResult.toman.badgeFa}
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 text-xl font-black tabular-nums text-[var(--ink)]">
                      {multiResult.toman ? formatFaNumber(multiResult.toman.value, 0) : '—'}
                    </div>
                    {multiResult.toman && (
                      <div className="mt-1 text-[10.5px] text-[var(--ink-3)] tabular-nums">
                        معادل ریال: {formatFaNumber(multiResult.toman.value * 10, 0)} ریال
                      </div>
                    )}
                  </div>

                  {/* USD Card */}
                  <div
                    className={`p-4 rounded-[var(--r)] border ${
                      fromCurrency === 'USD'
                        ? 'bg-[var(--cat-tint)] border-[var(--edge-strong)] shadow-[var(--sh-sm)]'
                        : 'bg-[var(--paper-2)] border-[var(--edge)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-bold text-[var(--ink-2)]">دلار آمریکا (USD)</span>
                      {multiResult.usd && !multiResult.usd.isSource && (
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                            multiResult.usd.isEstimated
                              ? 'border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200'
                              : 'border-emerald-600/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                          }`}
                        >
                          {multiResult.usd.badgeFa}
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 text-xl font-black tabular-nums">
                      {multiResult.usd ? formatFaNumber(multiResult.usd.value, 2) : '—'}
                    </div>
                    {multiResult.usd?.formulaHintFa && (
                      <div className="mt-1 text-[10.5px] text-[var(--ink-3)] tabular-nums">
                        {multiResult.usd.formulaHintFa}
                      </div>
                    )}
                  </div>

                  {/* EUR Card */}
                  <div
                    className={`p-4 rounded-[var(--r)] border ${
                      fromCurrency === 'EUR'
                        ? 'bg-[var(--cat-tint)] border-[var(--edge-strong)] shadow-[var(--sh-sm)]'
                        : 'bg-[var(--paper-2)] border-[var(--edge)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-bold text-[var(--ink-2)]">یورو (EUR)</span>
                      {multiResult.eur && !multiResult.eur.isSource && (
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                            multiResult.eur.isEstimated
                              ? 'border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200'
                              : 'border-[var(--edge)] bg-[var(--surface)] text-[var(--ink-2)]'
                          }`}
                        >
                          {multiResult.eur.badgeFa}
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 text-xl font-black tabular-nums">
                      {multiResult.eur ? formatFaNumber(multiResult.eur.value, 2) : '—'}
                    </div>
                    {multiResult.eur?.formulaHintFa && (
                      <div className="mt-1 text-[10.5px] text-[var(--ink-3)] tabular-nums">
                        {multiResult.eur.formulaHintFa}
                      </div>
                    )}
                  </div>
                </div>

                {/* Baghdad Retail Buy/Sell & Cross-Rate Divergence Card */}
                {(resolvedFx.iraqParallelUsdToIqd || resolvedFx.divergence.hasSignificantDivergence) && (
                  <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-3 space-y-1.5 text-[11.5px] leading-relaxed">
                    {resolvedFx.iraqParallelUsdToIqd && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[var(--ink)] tabular-nums">
                        <strong>بازار آزاد عراق ({resolvedFx.iraqParallelUsdToIqd.marketCity || 'بغداد'}):</strong>
                        <span>
                          بورس: <strong>{formatFaNumber(resolvedFx.iraqParallelUsdToIqd.rate * 100, 0)}</strong> د.ع/۱۰۰$
                        </span>
                        {resolvedFx.iraqParallelUsdToIqd.buyPer100 && resolvedFx.iraqParallelUsdToIqd.sellPer100 && (
                          <span className="text-[var(--ink-2)]">
                            صرافی (خرید: {formatFaNumber(resolvedFx.iraqParallelUsdToIqd.buyPer100, 0)} · فروش:{' '}
                            {formatFaNumber(resolvedFx.iraqParallelUsdToIqd.sellPer100, 0)})
                          </span>
                        )}
                        {resolvedFx.cbiOfficialUsdToIqd && (
                          <span className="text-[var(--ink-3)]">
                            · رسمی CBI: {formatFaNumber(resolvedFx.cbiOfficialUsdToIqd.rate * 100, 0)} د.ع
                          </span>
                        )}
                      </div>
                    )}
                    {resolvedFx.divergence.hasSignificantDivergence &&
                      resolvedFx.divergence.iranImpliedIqdPer100Usd &&
                      resolvedFx.divergence.iraqParallelIqdPer100Usd && (
                        <div className="text-[11px] text-[var(--ink-2)] tabular-nums">
                          {resolvedFx.divergence.explanationFa} (بازار عراق:{' '}
                          <strong>{formatFaNumber(resolvedFx.divergence.iraqParallelIqdPer100Usd, 0)}</strong> در برابر متقاطع تومانی:{' '}
                          <strong>{formatFaNumber(resolvedFx.divergence.iranImpliedIqdPer100Usd, 0)}</strong> دینار به‌ازای هر ۱۰۰ دلار).
                        </div>
                      )}
                  </div>
                )}

                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShareCardOpen(true)}
                    className="jk-btn !min-h-[36px] !px-3 !text-xs"
                  >
                    <Share2 className="size-3.5" />
                    <span>کارت اشتراک‌گذاری (PNG)</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const parts = [
                        multiResult.usd ? `${formatFaNumber(multiResult.usd.value, 2)} دلار` : null,
                        multiResult.iqd ? `${formatFaNumber(multiResult.iqd.value, 0)} دینار (${multiResult.iqd.badgeFa})` : null,
                        multiResult.toman ? `${formatFaNumber(multiResult.toman.value, 0)} تومان` : null,
                        multiResult.eur ? `${formatFaNumber(multiResult.eur.value, 2)} یورو` : null,
                      ].filter(Boolean);
                      const txt = `تبدیل ارز چندمرجعی عراقیار:\n${parts.join(' = ')}`;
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

            {effectiveIqdToman && (
              <div className="space-y-3 pt-2 border-t border-[var(--line-soft)]">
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
                        {effectiveUsdToIqd && (
                          <div className="text-[10px] text-[var(--ink-3)] mt-0.5">
                            ≈ {formatFaNumber(iqd / effectiveUsdToIqd, 1)} $
                          </div>
                        )}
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
                  <span>بازگشت به نرخ بازار</span>
                </button>
              )}
            </div>

            {dataset.rates?.records[0] && (
              <RecordMetaLine record={dataset.rates.records[0]} />
            )}

            <form onSubmit={handleApplyManualRates} className="space-y-3">
              {/* Direct Iraq USD -> IQD Manual Override */}
              <div className="rounded-xl border border-emerald-600/30 bg-emerald-500/5 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="usd-to-iqd-rate" className="text-xs font-black text-[var(--ink)]">
                    نرخ مستقیم دلار به دینار (صرافی عراق)
                  </label>
                  <div className="flex items-center gap-1 text-[11px]">
                    {([100, 1] as const).map((sc) => (
                      <button
                        key={sc}
                        type="button"
                        onClick={() => {
                          setUsdIqdScale(sc);
                          if (manualRates.usdToIqd) {
                            setUsdToIqdInput(
                              String(Math.round(manualRates.usdToIqd * sc * 100) / 100)
                            );
                          }
                        }}
                        className={`min-h-[28px] px-2 rounded-md cursor-pointer tabular-nums font-bold ${
                          usdIqdScale === sc
                            ? 'bg-[var(--ink)] text-[var(--paper)]'
                            : 'bg-[var(--surface)] text-[var(--ink)] border border-[var(--edge)]'
                        }`}
                      >
                        هر {formatFaNumber(sc)} دلار
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  id="usd-to-iqd-rate"
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={usdToIqdInput}
                  onChange={(e) => setUsdToIqdInput(e.target.value)}
                  placeholder={
                    effectiveUsdToIqd
                      ? `نرخ فعلی: ${Math.round(effectiveUsdToIqd * usdIqdScale)}`
                      : usdIqdScale === 100
                        ? 'مثلاً 168400'
                        : 'مثلاً 1684'
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl jk-field text-sm tabular-nums"
                />
                <div>
                  <label htmlFor="eur-to-iqd-rate" className="block text-[11.5px] font-bold text-[var(--ink-2)] mb-1">
                    نرخ مستقیم ۱۰۰ یورو به دینار (اختیاری)
                  </label>
                  <input
                    id="eur-to-iqd-rate"
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={eurToIqdInput}
                    onChange={(e) => setEurToIqdInput(e.target.value)}
                    placeholder={
                      derivedIqdPerEur
                        ? `برآورد فعلی: ${Math.round(derivedIqdPerEur * 100)}`
                        : 'مثلاً 178400'
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl jk-field text-sm tabular-nums"
                  />
                </div>
              </div>

              {/* Iran Market Toman Overrides */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="iqd-rate" className="text-xs font-bold">
                    نرخ دینار عراق به تومان (بازار ایران)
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
                      ? `نرخ روز: ${Math.round(effectiveIqdToman * iqdUnitScale * 100) / 100}`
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

            {/* Optional custom rates feed (kept collapsible for advanced users) */}
            {dataset.errors.ratesFeed && (
              <p role="alert" className="text-xs text-[var(--danger)] font-bold">
                {dataset.errors.ratesFeed}
              </p>
            )}
            <details className="pt-2 border-t border-[var(--line-soft)] text-xs text-[var(--ink-2)]">
              <summary className="cursor-pointer font-bold text-[var(--ink-3)] hover:text-[var(--ink)]">
                منبع جایگزین نرخ ارز (پیشرفته)
              </summary>
              <div className="mt-2 flex gap-2">
                <input
                  id="rates-feed-url"
                  type="text"
                  dir="ltr"
                  value={feedUrlInput}
                  onChange={(e) => setFeedUrlInput(e.target.value)}
                  placeholder="آدرس منبع نرخ (خالی = پیش‌فرض سایت)"
                  className="flex-1 min-h-[38px] px-3 rounded-xl jk-field text-xs"
                />
                <button
                  type="button"
                  onClick={() => onUpdateRatesFeedUrl(feedUrlInput.trim())}
                  className="jk-btn !min-h-[38px] !px-3 !text-xs"
                >
                  اعمال
                </button>
              </div>
            </details>
          </div>

          {/* v7.0: 30-Day Rate Trend Chart + Personal Price Alerts */}
          <div className="lg:col-span-12">
            <RateHistoryChart
              rates={dataset.rates}
              alerts={rateAlerts}
              onChangeAlerts={onUpdateRateAlerts}
            />
          </div>

          <ShareCardModal
            open={shareCardOpen}
            onClose={() => setShareCardOpen(false)}
            filenamePrefix="iraqyar-fx-rates"
            spec={{
              title: 'تابلوی نرخ ارز ایران و عراق — عراقیار',
              subtitle: ratesUpdatedLabel || 'نرخ مرجع بازار آزاد',
              badge: iraqMode === 'official' ? 'نرخ رسمی CBI' : 'بازار آزاد عراق',
              rows: [
                ...(effectiveIqdToman
                  ? [{ label: 'هر ۱٬۰۰۰ دینار عراق', value: `${formatFaNumber(effectiveIqdToman * 1000, 0)} تومان`, highlight: true }]
                  : []),
                ...(effectiveUsdToIqd
                  ? [{ label: 'هر ۱۰۰ دلار (بازار عراق)', value: `${formatFaNumber(effectiveUsdToIqd * 100, 0)} دینار`, highlight: true }]
                  : []),
                ...(effectiveUsdToman
                  ? [{ label: 'هر ۱ دلار آمریکا (ایران)', value: `${formatFaNumber(effectiveUsdToman, 0)} تومان` }]
                  : []),
                ...(effectiveEurToman
                  ? [{ label: 'هر ۱ یورو (ایران)', value: `${formatFaNumber(effectiveEurToman, 0)} تومان` }]
                  : []),
              ],
            }}
          />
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
                  سناریوی پله‌ای گزارش‌شده (نیازمند تطبیق بخشنامه) ({verifiedRule.version})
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
                  {/* Device Type Selector (critical for <150 EUR tier: 16% feature phone vs 6% smartphone) */}
                  <div>
                    <span className="block text-xs font-bold mb-1.5">نوع گوشی</span>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setDeviceType('smartphone')}
                        className={`jk-chip !min-h-[40px] justify-center ${
                          deviceType === 'smartphone' ? 'jk-chip-on' : ''
                        }`}
                      >
                        گوشی هوشمند (اسمارت‌فون)
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeviceType('feature_phone')}
                        className={`jk-chip !min-h-[40px] justify-center ${
                          deviceType === 'feature_phone' ? 'jk-chip-on' : ''
                        }`}
                      >
                        گوشی ساده / دکمه‌ای (زیر ۱۵۰ یورو)
                      </button>
                    </div>
                  </div>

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
                      { label: '۱۰۰ یورو', v: '100', c: 'EUR' as const },
                      { label: '۲۰۰ هزار دینار', v: '200000', c: 'IQD' as const },
                      { label: '۶۰۰ یورو (مرز پله)', v: '600', c: 'EUR' as const },
                      { label: '۷۰۰ یورو', v: '700', c: 'EUR' as const },
                      { label: '۱٬۰۰۰ یورو', v: '1000', c: 'EUR' as const },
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

                  {/* Customs EUR Rate (SANA vs Market) */}
                  <div className="pt-3 border-t border-[var(--line-soft)] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="jk-label">نرخ یوروی مبنای گمرک (سنا / مرکز مبادله)</span>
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
                          برآورد با یوروی بازار ({effectiveEurToman ? formatFaNumber(effectiveEurToman) : '—'})
                        </button>
                        <a
                          href="https://www.sanarate.ir"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--accent)] hover:underline px-1.5"
                        >
                          <span>مشاهده نرخ یوروی سنا</span>
                          <ExternalLink className="size-3" aria-hidden="true" />
                        </a>
                      </div>
                    </div>

                    {!isUsingCustomCustomsEur && (
                      <div className="rounded-xl border border-amber-500/35 bg-amber-500/8 px-3 py-2 text-[11.5px] leading-relaxed text-[var(--ink-2)]">
                        <strong className="text-amber-900 dark:text-amber-200">برآورد مشروط: </strong>
                        گمرک برای گوشی مسافری از <strong>نرخ یوروی سنا / مرکز مبادله</strong> استفاده می‌کند که معمولاً از یوروی بازار آزاد متفاوت است. برای تخمین بهتر، نرخ رسمی مورد قبول گمرک را وارد کنید و مبلغ نهایی را از سامانه رسمی بگیرید.
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="customs-rate" className="block text-xs font-bold mb-1.5">
                          نرخ یوروی گمرک (تومان — سنا)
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
                              ? `پیش‌فرض برآوردی (بازار): ${effectiveEurToman}`
                              : 'مثلاً نرخ روز یوروی سنا'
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
                                ? `خودکار: ${derivedIqdPerEur.toFixed(2)}`
                                : '1670'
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
                                ? `خودکار: ${derivedUsdPerEur.toFixed(4)}`
                                : '1.08'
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

                    <div className="space-y-2 pt-1">
                      <label className="flex items-start gap-2 text-xs font-bold text-[var(--ink)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeWasteTax}
                          onChange={(e) => setIncludeWasteTax(e.target.checked)}
                          className="mt-0.5 w-4 h-4 accent-[var(--ink)]"
                        />
                        <span>لحاظ کردن عوارض پسماند (نیم در هزار ارزش پایه — اختیاری)</span>
                      </label>
                      <label className="flex items-start gap-2 text-xs font-bold text-[var(--ink)] cursor-pointer">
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
                          ٪ — در صورت درج در قبض گمرک)
                        </span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* Live Formula Breakdown Output */}
                <div className="lg:col-span-6">
                  {!ruleBreakdown ? (
                    <div className="p-5 rounded-[var(--r-lg)] bg-[var(--paper-2)] border border-[var(--edge)] text-sm text-[var(--ink-2)]">
                      لطفاً قیمت معتبر (بزرگ‌تر از صفر) و نرخ مبنای یورو را وارد کنید.
                    </div>
                  ) : (
                    <div className="rounded-[var(--r-lg)] bg-[var(--paper-2)] border border-[var(--edge)] overflow-hidden text-sm tabular-nums">
                      {(() => {
                        const art28Pct =
                          dataset.registryRules?.additionalLevies?.article28SpecialLevyPct ?? 1.2;
                        const grandTotalToman = ruleBreakdown.totalToman;
                        return (
                          <>
                            {/* Highlighted Total Header */}
                            <div className="jk-stripes bg-[var(--cat-soft)] p-5 border-b border-[var(--edge)] flex flex-wrap items-baseline justify-between gap-2">
                              <div>
                                <div className="text-xs font-bold text-[var(--ink-2)]">
                                  {isUsingCustomCustomsEur
                                    ? 'برآورد کل هزینه گمرک و رجیستری (با نرخ واردشده)'
                                    : 'برآورد مشروط هزینه گمرک و رجیستری (با یوروی بازار)'}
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
                                  <span>۱. ارزش پایه کالا (به تومان)</span>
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
                                {includeWasteTax && (
                                  <div className="flex justify-between gap-2">
                                    <span>۵. عوارض پسماند (نیم در هزار ارزش پایه)</span>
                                    <strong>{formatFaNumber(ruleBreakdown.wasteToman, 0)} تومان</strong>
                                  </div>
                                )}
                                {includeArticle28 && (
                                  <div className="flex justify-between gap-2 text-amber-800 dark:text-amber-300">
                                    <span>عوارض ویژه ماده ۲۸ ({formatFaNumber(art28Pct, 1)}٪)</span>
                                    <strong>{formatFaNumber(ruleBreakdown.article28Toman, 0)} تومان</strong>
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

                              {/* Combined Phone Purchase + Registry Total */}
                              {phonePurchaseToman !== null && (
                                <div className="pt-3 border-t border-[var(--edge)] space-y-1.5 text-xs sm:text-[13px]">
                                  <div className="flex justify-between gap-2 text-[var(--ink-2)]">
                                    <span>قیمت خود گوشی در عراق (نرخ روز)</span>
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
                                  مبنای نهایی گمرک ارزش جدول TSC همان مدل و نرخ یوروی سنا در روز ثبت است.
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
                      <span>برآورد عوارض خروج ۱۴۰۵ از منابع ثانویه (نه مبلغ قطعی)</span>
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
                        ? `خودکار (نرخ روز): ${effectiveIqdToman}`
                        : '186.3'
                      : iraqPriceCurrency === 'USD'
                      ? effectiveUsdToman
                        ? `خودکار (نرخ روز): ${effectiveUsdToman}`
                        : '289710'
                      : effectiveEurToman
                      ? `خودکار (نرخ روز): ${effectiveEurToman}`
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
            const totalUsd = effectiveUsdToIqd
              ? totalIqd / effectiveUsdToIqd
              : totalToman && effectiveUsdToman
                ? totalToman / effectiveUsdToman
                : null;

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
                    <span>معادل تومانی (بازار ایران)</span>
                    <strong>{formatFaNumber(totalToman, 0)} تومان</strong>
                  </div>
                )}
                {totalUsd !== null && (
                  <div className="flex justify-between text-xs text-[var(--ink-2)]">
                    <span>
                      معادل دلاری ({resolvedFx.usdToIqd?.badgeFa || 'بازار عراق'})
                    </span>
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
