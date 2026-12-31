import type {
  FxDivergenceInfo,
  FxMarketType,
  FxPairQuote,
  FxRateType,
  ManualRates,
  RatesFile,
} from '../types/data';

export type IraqMarketMode = 'parallel' | 'official';
export type CurrencyCode = 'IQD' | 'TOMAN' | 'USD' | 'EUR';

export interface ResolvedPairRate {
  rate: number;
  rateType: FxRateType;
  marketType: FxMarketType;
  isEstimated: boolean;
  isManual: boolean;
  sourceLabel: string;
  badgeFa: string;
  sourceUrl?: string | null;
  buy?: number | null;
  sell?: number | null;
  buyPer100?: number | null;
  sellPer100?: number | null;
  erbilBuyPer100?: number | null;
  erbilSellPer100?: number | null;
  marketCity?: string;
  updatedAtJalali?: string;
  updatedAtTime?: string;
  fetchedAtUtc?: string | null;
  sourcePublishedAt?: string | null;
  stale: boolean;
}

export interface ResolvedFxSnapshot {
  mode: IraqMarketMode;
  iqdToman: ResolvedPairRate | null;
  usdToman: ResolvedPairRate | null;
  eurToman: ResolvedPairRate | null;
  /** Direct Iraq market USD -> IQD (IQD per 1 USD) */
  usdToIqd: ResolvedPairRate | null;
  /** Iraq parallel USD -> IQD quote (always exposed for comparison) */
  iraqParallelUsdToIqd: ResolvedPairRate | null;
  /** CBI official USD -> IQD quote (always exposed for comparison) */
  cbiOfficialUsdToIqd: ResolvedPairRate | null;
  /** Global EUR -> USD (USD per 1 EUR) */
  eurToUsd: ResolvedPairRate | null;
  /** Iraq EUR -> IQD (IQD per 1 EUR) */
  eurToIqd: ResolvedPairRate | null;
  divergence: FxDivergenceInfo;
}

export interface ConvertedCurrencyLeg {
  currency: CurrencyCode;
  value: number;
  isSource: boolean;
  rateType: FxRateType;
  marketType: FxMarketType;
  isEstimated: boolean;
  badgeFa: string;
  sourceLabel: string;
  formulaHintFa: string;
}

export interface MultiCurrencyConversionResult {
  from: CurrencyCode;
  amount: number;
  mode: IraqMarketMode;
  iqd: ConvertedCurrencyLeg | null;
  toman: ConvertedCurrencyLeg | null;
  usd: ConvertedCurrencyLeg | null;
  eur: ConvertedCurrencyLeg | null;
  divergence: FxDivergenceInfo;
}

function posNum(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null;
}

function buildResolvedFromPair(
  pair: FxPairQuote | undefined,
  fallbackBadge: string
): ResolvedPairRate | null {
  if (!pair || !posNum(pair.rate)) return null;
  const isEst = pair.rateType === 'cross_estimated' || pair.marketType === 'cross_estimated';
  const badgeFa =
    pair.rateType === 'manual'
      ? 'نرخ دستی شما'
      : pair.rateType === 'official' || pair.marketType === 'iraq_official_cbi'
        ? 'رسمی بانک مرکزی عراق (CBI)'
        : pair.marketType === 'iraq_parallel_market'
          ? 'مستقیم بازار آزاد عراق'
          : pair.marketType === 'iran_free_market'
            ? 'مستقیم بازار ایران'
            : pair.marketType === 'global_direct'
              ? 'مستقیم جهانی'
              : isEst
                ? 'محاسباتی / تخمینی'
                : fallbackBadge;

  return {
    rate: pair.rate,
    rateType: pair.rateType,
    marketType: pair.marketType,
    isEstimated: isEst,
    isManual: pair.rateType === 'manual',
    sourceLabel: pair.source || fallbackBadge,
    badgeFa,
    sourceUrl: pair.sourceUrl ?? null,
    buy: posNum(pair.buy),
    sell: posNum(pair.sell),
    buyPer100: posNum(pair.buyPer100),
    sellPer100: posNum(pair.sellPer100),
    erbilBuyPer100: posNum(pair.erbilBuyPer100),
    erbilSellPer100: posNum(pair.erbilSellPer100),
    marketCity: pair.marketCity,
    updatedAtJalali: pair.updatedAtJalali,
    updatedAtTime: pair.updatedAtTime,
    fetchedAtUtc: pair.fetchedAtUtc ?? null,
    sourcePublishedAt: pair.sourcePublishedAt ?? null,
    stale: Boolean(pair.stale || pair.status === 'stale' || pair.status === 'seed'),
  };
}

function getRecordRate(rates: RatesFile | null | undefined, currency: 'IQD' | 'USD' | 'EUR'): number | null {
  const rec = rates?.records?.find((r) => r.currency === currency);
  return posNum(rec?.tomanPerUnit);
}

/**
 * Computes exact divergence between Iraq direct parallel USD/IQD, Iran Toman-implied USD/IQD, and CBI official rate.
 */
export function computeCrossDivergence(params: {
  iqdToman: number | null;
  usdToman: number | null;
  iraqParallelUsdToIqd: number | null;
  cbiOfficialUsdToIqd: number | null;
}): FxDivergenceInfo {
  const { iqdToman, usdToman, iraqParallelUsdToIqd, cbiOfficialUsdToIqd } = params;
  const iranImplied =
    iqdToman && usdToman && iqdToman > 0 ? Number((usdToman / iqdToman).toFixed(2)) : null;
  const iranImpliedPer100 = iranImplied !== null ? Math.round(iranImplied * 100) : null;

  const parallel = iraqParallelUsdToIqd ? Number(iraqParallelUsdToIqd.toFixed(2)) : null;
  const parallelPer100 = parallel !== null ? Math.round(parallel * 100) : null;

  const cbi = cbiOfficialUsdToIqd ? Number(cbiOfficialUsdToIqd.toFixed(2)) : null;
  const cbiPer100 = cbi !== null ? Math.round(cbi * 100) : null;

  let deltaIqdPer100Usd: number | null = null;
  let deltaPct: number | null = null;
  let hasSignificantDivergence = false;
  let explanationFa =
    'تبدیل دلار و دینار با نرخ مستقیم بازار عراق محاسبه می‌شود و جدا از نرخ بازار ایران نگهداری می‌گردد.';

  if (parallel !== null && iranImplied !== null && iranImplied > 0) {
    deltaIqdPer100Usd = Math.round((parallel - iranImplied) * 100);
    deltaPct = Number((((parallel - iranImplied) / iranImplied) * 100).toFixed(2));
    hasSignificantDivergence = Math.abs(deltaPct) >= 2.0;
    const absPct = Math.abs(deltaPct).toFixed(1).replace('.', '٫');
    const dir = deltaIqdPer100Usd >= 0 ? 'بالاتر' : 'پایین‌تر';
    explanationFa = `نرخ مستقیم بازار آزاد عراق حدود ${absPct}٪ ${dir} از نرخ متقاطع بازار ایران (بر مبنای تومان) است؛ به همین دلیل در عراقیار تبدیل دلار↔دینار مستقیماً با نرخ بازار عراق انجام می‌شود و از واسطه تومان استفاده نمی‌شود.`;
  }

  const parallelVsCbiPct =
    parallel !== null && cbi !== null && cbi > 0
      ? Number((((parallel - cbi) / cbi) * 100).toFixed(2))
      : null;

  return {
    iranImpliedIqdPerUsd: iranImplied,
    iranImpliedIqdPer100Usd: iranImpliedPer100,
    iraqParallelIqdPerUsd: parallel,
    iraqParallelIqdPer100Usd: parallelPer100,
    deltaIqdPer100Usd,
    deltaPct,
    cbiOfficialIqdPerUsd: cbi,
    cbiOfficialIqdPer100Usd: cbiPer100,
    parallelVsCbiPct,
    hasSignificantDivergence,
    explanationFa,
  };
}

/**
 * Resolves all FX pairs across Iran market, Iraq parallel market, CBI official market, global EUR/USD,
 * and user manual overrides without collapsing markets into a single Toman pivot.
 */
export function resolveFxRates(
  rates: RatesFile | null | undefined,
  manualRates?: ManualRates | null,
  explicitMode?: IraqMarketMode
): ResolvedFxSnapshot {
  const mode: IraqMarketMode = explicitMode ?? manualRates?.iraqMarketMode ?? 'parallel';
  const pairs = rates?.pairs;

  // 1) Iran free-market direct Toman pairs
  const resolveIranPair = (
    manualVal: number | null | undefined,
    pairObj: FxPairQuote | undefined,
    recordVal: number | null,
    label: string
  ): ResolvedPairRate | null => {
    const m = posNum(manualVal);
    if (m !== null) {
      return {
        rate: m,
        rateType: 'manual',
        marketType: 'manual',
        isEstimated: false,
        isManual: true,
        sourceLabel: 'نرخ دستی شما',
        badgeFa: 'نرخ دستی شما',
        stale: false,
      };
    }
    const fromPair = buildResolvedFromPair(pairObj, label);
    if (fromPair) return fromPair;
    if (recordVal !== null) {
      return {
        rate: recordVal,
        rateType: 'direct',
        marketType: 'iran_free_market',
        isEstimated: false,
        isManual: false,
        sourceLabel: rates?.source || 'بازار آزاد ایران (TGJU)',
        badgeFa: 'مستقیم بازار ایران',
        updatedAtJalali: rates?.updatedAt,
        updatedAtTime: rates?.updatedAtTime,
        fetchedAtUtc: rates?.fetchedAtUtc ?? null,
        stale: Boolean(rates?.isSeedFallback),
      };
    }
    return null;
  };

  const iqdToman = resolveIranPair(
    manualRates?.iqdToman,
    pairs?.iqd_toman,
    getRecordRate(rates, 'IQD'),
    'بازار آزاد ایران (TGJU)'
  );
  const usdToman = resolveIranPair(
    manualRates?.usdToman,
    pairs?.usd_toman,
    getRecordRate(rates, 'USD'),
    'بازار آزاد ایران (TGJU)'
  );
  const eurToman = resolveIranPair(
    manualRates?.eurToman,
    pairs?.eur_toman,
    getRecordRate(rates, 'EUR'),
    'بازار آزاد ایران (TGJU)'
  );

  // 2) Iraq direct USD/IQD quotes (parallel & CBI official kept strictly separate)
  const iraqParallelUsdToIqd = buildResolvedFromPair(
    pairs?.usd_iqd_parallel,
    'بازار آزاد بغداد (بورس الکفاح)'
  );
  const cbiOfficialUsdToIqd = buildResolvedFromPair(
    pairs?.usd_iqd_official,
    'بانک مرکزی عراق (CBI)'
  );

  // Active USD -> IQD based on priority: manual > selected Iraq mode > fallback Iraq mode > cross_estimated
  let usdToIqd: ResolvedPairRate | null = null;
  const manualUsdToIqd = posNum(manualRates?.usdToIqd);
  if (manualUsdToIqd !== null) {
    usdToIqd = {
      rate: manualUsdToIqd,
      rateType: 'manual',
      marketType: 'manual',
      isEstimated: false,
      isManual: true,
      sourceLabel: 'نرخ دستی دلار/دینار شما',
      badgeFa: 'نرخ دستی شما',
      stale: false,
    };
  } else if (mode === 'official' && cbiOfficialUsdToIqd) {
    usdToIqd = cbiOfficialUsdToIqd;
  } else if (iraqParallelUsdToIqd) {
    usdToIqd = iraqParallelUsdToIqd;
  } else if (cbiOfficialUsdToIqd) {
    usdToIqd = cbiOfficialUsdToIqd;
  } else if (usdToman && iqdToman && iqdToman.rate > 0) {
    usdToIqd = {
      rate: usdToman.rate / iqdToman.rate,
      rateType: 'cross_estimated',
      marketType: 'cross_estimated',
      isEstimated: true,
      isManual: false,
      sourceLabel: 'محاسباتی از نسبت دلار و دینار در بازار ایران (تخمینی)',
      badgeFa: 'محاسباتی / تخمینی',
      stale: true,
    };
  }

  // 3) Global direct EUR/USD (or cross_estimated fallback)
  let eurToUsd: ResolvedPairRate | null = buildResolvedFromPair(pairs?.eur_usd, 'بازار جهانی');
  if (!eurToUsd && eurToman && usdToman && usdToman.rate > 0) {
    eurToUsd = {
      rate: eurToman.rate / usdToman.rate,
      rateType: 'cross_estimated',
      marketType: 'cross_estimated',
      isEstimated: true,
      isManual: false,
      sourceLabel: 'محاسباتی از نسبت یورو/دلار ایران (تخمینی)',
      badgeFa: 'محاسباتی / تخمینی',
      stale: Boolean(eurToman.stale || usdToman.stale),
    };
  }

  // 4) Iraq EUR/IQD: manual > CBI official (in official mode) > parallel USD/IQD * EUR/USD (explicitly cross_estimated) > Toman cross
  let eurToIqd: ResolvedPairRate | null = null;
  const manualEurToIqd = posNum(manualRates?.eurToIqd);
  const cbiOfficialEurToIqd = buildResolvedFromPair(
    pairs?.eur_iqd_official,
    'بانک مرکزی عراق (CBI)'
  );
  if (manualEurToIqd !== null) {
    eurToIqd = {
      rate: manualEurToIqd,
      rateType: 'manual',
      marketType: 'manual',
      isEstimated: false,
      isManual: true,
      sourceLabel: 'نرخ دستی یورو/دینار شما',
      badgeFa: 'نرخ دستی شما',
      stale: false,
    };
  } else if (mode === 'official' && cbiOfficialEurToIqd) {
    eurToIqd = cbiOfficialEurToIqd;
  } else if (usdToIqd && eurToUsd) {
    eurToIqd = {
      rate: usdToIqd.rate * eurToUsd.rate,
      rateType: 'cross_estimated',
      marketType: 'cross_estimated',
      isEstimated: true,
      isManual: false,
      sourceLabel:
        mode === 'official'
          ? 'محاسباتی از نرخ رسمی دلار عراق × یورو/دلار جهانی'
          : 'محاسباتی از دلار بازار آزاد عراق × یورو/دلار جهانی',
      badgeFa: 'محاسباتی / تخمینی',
      updatedAtJalali: usdToIqd.updatedAtJalali,
      updatedAtTime: usdToIqd.updatedAtTime,
      fetchedAtUtc: usdToIqd.fetchedAtUtc,
      stale: usdToIqd.stale,
    };
  } else if (eurToman && iqdToman && iqdToman.rate > 0) {
    eurToIqd = {
      rate: eurToman.rate / iqdToman.rate,
      rateType: 'cross_estimated',
      marketType: 'cross_estimated',
      isEstimated: true,
      isManual: false,
      sourceLabel: 'محاسباتی از نرخ یورو و دینار در بازار ایران (تخمینی)',
      badgeFa: 'محاسباتی / تخمینی',
      stale: true,
    };
  }

  const divergence = computeCrossDivergence({
    iqdToman: iqdToman?.rate ?? null,
    usdToman: usdToman?.rate ?? null,
    iraqParallelUsdToIqd:
      manualUsdToIqd !== null && mode === 'parallel'
        ? manualUsdToIqd
        : iraqParallelUsdToIqd?.rate ?? null,
    cbiOfficialUsdToIqd: cbiOfficialUsdToIqd?.rate ?? null,
  });

  return {
    mode,
    iqdToman,
    usdToman,
    eurToman,
    usdToIqd,
    iraqParallelUsdToIqd,
    cbiOfficialUsdToIqd,
    eurToUsd,
    eurToIqd,
    divergence,
  };
}

/**
 * Multi-reference quad-currency conversion:
 *   - USD <-> IQD ALWAYS uses direct Iraq USD/IQD (never Toman pivot!)
 *   - EUR <-> USD uses global EUR/USD
 *   - EUR <-> IQD uses direct/manual/CBI or Iraq-parallel cross (never silently disguised as direct!)
 *   - Any currency <-> TOMAN uses its own direct Iran Toman rate
 */
export function convertMultiCurrency(
  amount: number,
  from: CurrencyCode,
  resolved: ResolvedFxSnapshot
): MultiCurrencyConversionResult | null {
  if (!Number.isFinite(amount) || amount < 0) return null;

  const makeSourceLeg = (currency: CurrencyCode): ConvertedCurrencyLeg => ({
    currency,
    value: amount,
    isSource: true,
    rateType: 'direct',
    marketType: currency === 'TOMAN' ? 'iran_free_market' : 'iraq_parallel_market',
    isEstimated: false,
    badgeFa: 'ارز مبدأ',
    sourceLabel: 'مقدار ورودی شما',
    formulaHintFa: '',
  });

  const makeLeg = (
    currency: CurrencyCode,
    value: number,
    pair: ResolvedPairRate,
    formulaHintFa: string
  ): ConvertedCurrencyLeg => ({
    currency,
    value,
    isSource: false,
    rateType: pair.rateType,
    marketType: pair.marketType,
    isEstimated: pair.isEstimated,
    badgeFa: pair.badgeFa,
    sourceLabel: pair.sourceLabel,
    formulaHintFa,
  });

  let iqd: ConvertedCurrencyLeg | null = null;
  let toman: ConvertedCurrencyLeg | null = null;
  let usd: ConvertedCurrencyLeg | null = null;
  let eur: ConvertedCurrencyLeg | null = null;

  if (from === 'USD') {
    usd = makeSourceLeg('USD');
    if (resolved.usdToIqd) {
      iqd = makeLeg(
        'IQD',
        amount * resolved.usdToIqd.rate,
        resolved.usdToIqd,
        `هر ۱۰۰ دلار = ${Math.round(resolved.usdToIqd.rate * 100).toLocaleString('fa-IR')} دینار`
      );
    }
    if (resolved.usdToman) {
      toman = makeLeg(
        'TOMAN',
        amount * resolved.usdToman.rate,
        resolved.usdToman,
        `هر ۱ دلار = ${Math.round(resolved.usdToman.rate).toLocaleString('fa-IR')} تومان`
      );
    }
    if (resolved.eurToUsd) {
      eur = makeLeg(
        'EUR',
        amount / resolved.eurToUsd.rate,
        resolved.eurToUsd,
        `هر ۱ یورو = ${resolved.eurToUsd.rate.toFixed(4)} دلار`
      );
    }
  } else if (from === 'IQD') {
    iqd = makeSourceLeg('IQD');
    if (resolved.usdToIqd) {
      usd = makeLeg(
        'USD',
        amount / resolved.usdToIqd.rate,
        resolved.usdToIqd,
        `هر ۱۰۰ دلار = ${Math.round(resolved.usdToIqd.rate * 100).toLocaleString('fa-IR')} دینار`
      );
    }
    if (resolved.iqdToman) {
      toman = makeLeg(
        'TOMAN',
        amount * resolved.iqdToman.rate,
        resolved.iqdToman,
        `هر ۱٬۰۰۰ دینار = ${Math.round(resolved.iqdToman.rate * 1000).toLocaleString('fa-IR')} تومان`
      );
    }
    if (resolved.eurToIqd) {
      eur = makeLeg(
        'EUR',
        amount / resolved.eurToIqd.rate,
        resolved.eurToIqd,
        `هر ۱۰۰ یورو ≈ ${Math.round(resolved.eurToIqd.rate * 100).toLocaleString('fa-IR')} دینار`
      );
    }
  } else if (from === 'TOMAN') {
    toman = makeSourceLeg('TOMAN');
    if (resolved.iqdToman) {
      iqd = makeLeg(
        'IQD',
        amount / resolved.iqdToman.rate,
        resolved.iqdToman,
        `هر ۱٬۰۰۰ دینار = ${Math.round(resolved.iqdToman.rate * 1000).toLocaleString('fa-IR')} تومان`
      );
    }
    if (resolved.usdToman) {
      usd = makeLeg(
        'USD',
        amount / resolved.usdToman.rate,
        resolved.usdToman,
        `هر ۱ دلار = ${Math.round(resolved.usdToman.rate).toLocaleString('fa-IR')} تومان`
      );
    }
    if (resolved.eurToman) {
      eur = makeLeg(
        'EUR',
        amount / resolved.eurToman.rate,
        resolved.eurToman,
        `هر ۱ یورو = ${Math.round(resolved.eurToman.rate).toLocaleString('fa-IR')} تومان`
      );
    }
  } else {
    // from === 'EUR'
    eur = makeSourceLeg('EUR');
    if (resolved.eurToUsd) {
      usd = makeLeg(
        'USD',
        amount * resolved.eurToUsd.rate,
        resolved.eurToUsd,
        `هر ۱ یورو = ${resolved.eurToUsd.rate.toFixed(4)} دلار`
      );
    }
    if (resolved.eurToIqd) {
      iqd = makeLeg(
        'IQD',
        amount * resolved.eurToIqd.rate,
        resolved.eurToIqd,
        `هر ۱۰۰ یورو ≈ ${Math.round(resolved.eurToIqd.rate * 100).toLocaleString('fa-IR')} دینار`
      );
    }
    if (resolved.eurToman) {
      toman = makeLeg(
        'TOMAN',
        amount * resolved.eurToman.rate,
        resolved.eurToman,
        `هر ۱ یورو = ${Math.round(resolved.eurToman.rate).toLocaleString('fa-IR')} تومان`
      );
    }
  }

  return {
    from,
    amount,
    mode: resolved.mode,
    iqd,
    toman,
    usd,
    eur,
    divergence: resolved.divergence,
  };
}

/**
 * Convenience helper for secondary financial tools (Gold, Generator, Expense Split, Cabotage, Khums, etc.)
 * to obtain consistent multi-reference rates with direct Iraq USD/IQD instead of Toman-pivot distortion.
 */
export function getEffectiveFxNumbers(
  rates: RatesFile | null | undefined,
  manualRates?: ManualRates | null,
  mode?: IraqMarketMode
): {
  iqdToman: number | null;
  usdToman: number | null;
  eurToman: number | null;
  usdToIqd: number | null;
  eurToIqd: number | null;
  eurToUsd: number | null;
  usdToIqdIsDirect: boolean;
  usdToIqdBadgeFa: string;
} {
  const r = resolveFxRates(rates, manualRates, mode);
  return {
    iqdToman: r.iqdToman?.rate ?? null,
    usdToman: r.usdToman?.rate ?? null,
    eurToman: r.eurToman?.rate ?? null,
    usdToIqd: r.usdToIqd?.rate ?? null,
    eurToIqd: r.eurToIqd?.rate ?? null,
    eurToUsd: r.eurToUsd?.rate ?? null,
    usdToIqdIsDirect: Boolean(r.usdToIqd && !r.usdToIqd.isEstimated),
    usdToIqdBadgeFa: r.usdToIqd?.badgeFa ?? 'نامشخص',
  };
}
