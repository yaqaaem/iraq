// Pure, deterministic calculation & analysis engines for IraqYar v5.0 expansion.
// Zero DOM access so all functions are unit-testable in Vitest and Node test runner.

import { ACTIVE_ITEMS, CATEGORIES } from '../data/catalog';
import { normalizeSearchText } from './text';
import {
  GROUNDED_FAQS,
  IRAQ_APPLIANCES,
  IRAQ_OFFICE_HOURS,
  NEIGHBORHOOD_PROFILES,
  TELECOM_BUNDLES,
  TRANSFER_METHODS,
  type NeighborhoodProfile,
  type OfficeHoursEntry,
} from './v5Data';
import type { LoadedDataset } from '../types/data';

// ============================================================================
// 1. Legal Money Transfer Comparator (Tool #4 / Brief #15)
// ============================================================================
export interface TransferComparisonResult {
  id: string;
  name: string;
  speedLabel: string;
  effectiveFeeToman: number;
  effectiveSpreadPct: number;
  netReceivedToman: number;
  netReceivedIqd: number;
  netReceivedUsd: number;
  limitNote: string;
  legalNote: string;
  pros: string[];
  cons: string[];
  isBestNet: boolean;
}

export function compareTransferMethods(params: {
  amount: number;
  currency: 'TOMAN' | 'IQD' | 'USD';
  direction: 'ir_to_iq' | 'iq_to_ir';
  iqdToman: number;
  usdToman: number;
  usdToIqd?: number | null;
}): TransferComparisonResult[] {
  const { amount, currency, direction, iqdToman, usdToman, usdToIqd } = params;
  if (!Number.isFinite(amount) || amount <= 0 || iqdToman <= 0 || usdToman <= 0) return [];
  const directUsdToIqd =
    typeof usdToIqd === 'number' && Number.isFinite(usdToIqd) && usdToIqd > 0 ? usdToIqd : null;

  const grossToman =
    currency === 'TOMAN' ? amount : currency === 'IQD' ? amount * iqdToman : amount * usdToman;

  const eligible = TRANSFER_METHODS.filter(
    (m) => m.direction === 'both' || m.direction === direction
  );

  const computed = eligible.map((m) => {
    const spreadCost = grossToman * (m.typicalSpreadPct / 100);
    const totalFee = Math.round(spreadCost + m.fixedFeeToman);
    const netToman = Math.max(0, grossToman - totalFee);
    const netRatio = grossToman > 0 ? netToman / grossToman : 0;

    let netReceivedIqd = Math.round(netToman / iqdToman);
    let netReceivedUsd = Math.round((netToman / usdToman) * 100) / 100;

    if (directUsdToIqd) {
      if (currency === 'USD') {
        const netUsd = amount * netRatio;
        netReceivedUsd = Math.round(netUsd * 100) / 100;
        netReceivedIqd = Math.round(netUsd * directUsdToIqd);
      } else if (currency === 'IQD') {
        const netIqd = amount * netRatio;
        netReceivedIqd = Math.round(netIqd);
        netReceivedUsd = Math.round((netIqd / directUsdToIqd) * 100) / 100;
      }
    }

    return {
      id: m.id,
      name: m.name,
      speedLabel: m.speedLabel,
      effectiveFeeToman: totalFee,
      effectiveSpreadPct: m.typicalSpreadPct,
      netReceivedToman: Math.round(netToman),
      netReceivedIqd,
      netReceivedUsd,
      limitNote: m.limitNote,
      legalNote: m.legalNote,
      pros: m.pros,
      cons: m.cons,
      isBestNet: false,
    };
  });

  const bestNet = Math.max(...computed.map((c) => c.netReceivedToman));
  return computed
    .map((c) => ({ ...c, isBestNet: c.netReceivedToman === bestNet && bestNet > 0 }))
    .sort((a, b) => b.netReceivedToman - a.netReceivedToman);
}

// ============================================================================
// 2. Appliance Ampere Estimator & Generator Planner (Tool #53 / Brief #10 & #12)
// ============================================================================
export interface AmpereEstimateResult {
  totalWatts: number;
  runningAmps: number;
  recommendedBreakerAmps: number;
  monthlyGeneratorIqd: number;
  monthlyGeneratorToman: number;
  overloadWarning: boolean;
  itemsBreakdown: Array<{ id: string; name: string; qty: number; amps: number; watts: number }>;
}

export function estimateApplianceAmperes(
  quantities: Record<string, number>,
  amperePriceIqd: number,
  iqdToman: number,
  subscribedAmps?: number
): AmpereEstimateResult {
  let totalWatts = 0;
  let runningAmps = 0;
  const itemsBreakdown: AmpereEstimateResult['itemsBreakdown'] = [];

  for (const app of IRAQ_APPLIANCES) {
    const qty = Math.max(0, Math.floor(quantities[app.id] || 0));
    if (qty <= 0) continue;
    const watts = qty * app.typicalWatts;
    const amps = Math.round(qty * app.typicalAmps220v * 10) / 10;
    totalWatts += watts;
    runningAmps += amps;
    itemsBreakdown.push({ id: app.id, name: app.name, qty, amps, watts });
  }

  runningAmps = Math.round(runningAmps * 10) / 10;
  const recommendedBreakerAmps = runningAmps > 0 ? Math.max(2, Math.ceil(runningAmps * 1.15)) : 0;
  const billedAmps = subscribedAmps && subscribedAmps > 0 ? subscribedAmps : recommendedBreakerAmps;
  const safePrice = Math.max(0, amperePriceIqd);
  const monthlyGeneratorIqd = Math.round(billedAmps * safePrice);
  const monthlyGeneratorToman = Math.round(monthlyGeneratorIqd * Math.max(0, iqdToman));
  const overloadWarning = Boolean(subscribedAmps && subscribedAmps > 0 && runningAmps > subscribedAmps);

  return {
    totalWatts,
    runningAmps,
    recommendedBreakerAmps,
    monthlyGeneratorIqd,
    monthlyGeneratorToman,
    overloadWarning,
    itemsBreakdown,
  };
}

// ============================================================================
// 3. Telecom & Roaming Bundle Comparator (Tool #50 / Brief #8 & #9)
// ============================================================================
export interface EvaluatedTelecomBundle {
  id: string;
  operator: string;
  operatorFa: string;
  title: string;
  dataGb: number;
  validityDays: number;
  priceIqd: number;
  priceToman: number;
  iqdPerGb: number;
  tomanPerGb: number;
  iqdPerDay: number;
  activationHint: string;
  verifyStatus: 'needs_field_check' | 'estimated';
  note: string;
  isBestPerGb: boolean;
}

export function compareTelecomBundles(
  iqdToman: number,
  filterOperator: 'all' | 'Zain' | 'Asiacell' | 'Korek' | 'IranRoaming' = 'all',
  minGb = 0
): EvaluatedTelecomBundle[] {
  const safeRate = iqdToman > 0 ? iqdToman : 186.3;
  const filtered = TELECOM_BUNDLES.filter(
    (b) => (filterOperator === 'all' || b.operator === filterOperator) && b.dataGb >= minGb
  );
  if (filtered.length === 0) return [];

  const rows = filtered.map((b) => {
    const iqdPerGb = Math.round(b.priceIqd / Math.max(0.5, b.dataGb));
    const iqdPerDay = Math.round(b.priceIqd / Math.max(1, b.validityDays));
    return {
      ...b,
      priceToman: Math.round(b.priceIqd * safeRate),
      iqdPerGb,
      tomanPerGb: Math.round(iqdPerGb * safeRate),
      iqdPerDay,
      isBestPerGb: false,
    };
  });

  const bestPerGb = Math.min(...rows.map((r) => r.iqdPerGb));
  return rows
    .map((r) => ({ ...r, isBestPerGb: r.iqdPerGb === bestPerGb }))
    .sort((a, b) => a.iqdPerGb - b.iqdPerGb);
}

// ============================================================================
// 4. Neighborhood & Rent Range Comparator (Tool #82 / Brief #5 & #6)
// ============================================================================
export function filterNeighborhoods(
  city: string,
  suitabilityFilter: string
): NeighborhoodProfile[] {
  return NEIGHBORHOOD_PROFILES.filter((n) => {
    if (city !== 'همه' && n.city !== city) return false;
    if (suitabilityFilter !== 'همه' && !n.suitability.includes(suitabilityFilter as NeighborhoodProfile['suitability'][number])) {
      return false;
    }
    return true;
  });
}

export function estimateRentSummary(
  profile: NeighborhoodProfile,
  unitType: 'studio' | '2bed' | 'house',
  iqdToman: number,
  usdToman: number,
  usdToIqd?: number | null
) {
  const range =
    unitType === 'studio'
      ? profile.rentStudioIqd
      : unitType === '2bed'
      ? profile.rent2BedIqd
      : profile.rentHouseIqd;
  const midIqd = Math.round((range[0] + range[1]) / 2);
  const safeIqd = iqdToman > 0 ? iqdToman : 186.3;
  const safeUsd = usdToman > 0 ? usdToman : 289710;
  const directUsdToIqd =
    typeof usdToIqd === 'number' && Number.isFinite(usdToIqd) && usdToIqd > 0 ? usdToIqd : null;
  return {
    minIqd: range[0],
    maxIqd: range[1],
    midIqd,
    minToman: Math.round(range[0] * safeIqd),
    maxToman: Math.round(range[1] * safeIqd),
    midUsd: directUsdToIqd
      ? Math.round(midIqd / directUsdToIqd)
      : Math.round((midIqd * safeIqd) / safeUsd),
  };
}

// ============================================================================
// 5. Household & Talabeh Multi-Currency Ledger (Tool #83 / Brief #14 & #16)
// ============================================================================
export interface LedgerTransaction {
  id: string;
  date: string; // YYYY-MM-DD
  kind: 'expense' | 'income';
  profile: 'household' | 'talabeh';
  category: string;
  title: string;
  amount: number;
  currency: 'IQD' | 'TOMAN' | 'USD';
}

export interface LedgerSummary {
  totalIncomeToman: number;
  totalExpenseToman: number;
  balanceToman: number;
  totalExpenseIqd: number;
  byCategory: Array<{ category: string; toman: number; pct: number }>;
}

export function summarizeLedger(
  transactions: LedgerTransaction[],
  iqdToman: number,
  usdToman: number,
  monthPrefix?: string,
  profileFilter?: 'all' | 'household' | 'talabeh'
): LedgerSummary {
  const safeIqd = iqdToman > 0 ? iqdToman : 186.3;
  const safeUsd = usdToman > 0 ? usdToman : 289710;

  let totalIncomeToman = 0;
  let totalExpenseToman = 0;
  const catMap = new Map<string, number>();

  for (const tx of transactions) {
    if (monthPrefix && !tx.date.startsWith(monthPrefix)) continue;
    if (profileFilter && profileFilter !== 'all' && tx.profile !== profileFilter) continue;
    const toman =
      tx.currency === 'TOMAN'
        ? tx.amount
        : tx.currency === 'IQD'
        ? tx.amount * safeIqd
        : tx.amount * safeUsd;
    if (tx.kind === 'income') {
      totalIncomeToman += toman;
    } else {
      totalExpenseToman += toman;
      catMap.set(tx.category, (catMap.get(tx.category) ?? 0) + toman);
    }
  }

  const byCategory = Array.from(catMap.entries())
    .map(([category, toman]) => ({
      category,
      toman: Math.round(toman),
      pct: totalExpenseToman > 0 ? Math.round((toman / totalExpenseToman) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.toman - a.toman);

  return {
    totalIncomeToman: Math.round(totalIncomeToman),
    totalExpenseToman: Math.round(totalExpenseToman),
    balanceToman: Math.round(totalIncomeToman - totalExpenseToman),
    totalExpenseIqd: Math.round(totalExpenseToman / safeIqd),
    byCategory,
  };
}

// ============================================================================
// 6. Price & Flight Threshold Alert Evaluator (Tool #84 / Brief #17)
// ============================================================================
export interface PriceAlertRule {
  id: string;
  asset: 'IQD' | 'USD' | 'EUR' | 'GOLD18K' | 'FLIGHT_THR_NJF';
  condition: 'below' | 'above';
  targetValue: number;
  label: string;
  enabled: boolean;
}

export interface EvaluatedAlert {
  rule: PriceAlertRule;
  currentValue: number | null;
  triggered: boolean;
  diffPercent: number | null;
}

export function evaluatePriceAlerts(
  rules: PriceAlertRule[],
  liveValues: Partial<Record<PriceAlertRule['asset'], number | null>>
): EvaluatedAlert[] {
  return rules.map((rule) => {
    const current = liveValues[rule.asset] ?? null;
    if (current === null || !Number.isFinite(current) || current <= 0 || !rule.enabled) {
      return { rule, currentValue: current, triggered: false, diffPercent: null };
    }
    const triggered =
      rule.condition === 'below' ? current <= rule.targetValue : current >= rule.targetValue;
    const diffPercent = Math.round(((current - rule.targetValue) / rule.targetValue) * 1000) / 10;
    return { rule, currentValue: current, triggered, diffPercent };
  });
}

// ============================================================================
// 7. Book/Parcel & Household Relocation Estimator (Tool #85 / Brief #18 & #19)
// ============================================================================
export interface ShippingEstimateInput {
  mode: 'books_parcel' | 'household_move';
  weightKg: number;
  boxesCount: number;
  flightExcessRateTomanPerKg: number;
  landFreightRateTomanPerKg: number;
  pickupVanToman: number;
  customsHandlingToman: number;
  iqdToman: number;
}

export function estimateShippingCost(input: ShippingEstimateInput) {
  const safeWeight = Math.max(1, input.weightKg);
  const safeBoxes = Math.max(1, input.boxesCount);
  const safeIqd = input.iqdToman > 0 ? input.iqdToman : 186.3;

  const airTotalToman = Math.round(safeWeight * Math.max(0, input.flightExcessRateTomanPerKg));
  const landCargoToman =
    input.mode === 'books_parcel'
      ? Math.round(safeWeight * Math.max(0, input.landFreightRateTomanPerKg) + Math.max(0, input.customsHandlingToman))
      : Math.round(Math.max(0, input.pickupVanToman) + Math.max(0, input.customsHandlingToman) + safeBoxes * 150000);

  const cheaper: 'air' | 'land' =
    input.mode === 'household_move' ? 'land' : landCargoToman <= airTotalToman ? 'land' : 'air';
  const savingsToman = Math.abs(airTotalToman - landCargoToman);

  return {
    airTotalToman,
    airTotalIqd: Math.round(airTotalToman / safeIqd),
    landCargoToman,
    landCargoIqd: Math.round(landCargoToman / safeIqd),
    cheaper,
    savingsToman,
    avgBoxWeightKg: Math.round((safeWeight / safeBoxes) * 10) / 10,
  };
}

// ============================================================================
// 8. Arabic Administrative & Hawza Notice Analyzer (Tool #80 / Brief #3)
// ============================================================================
export interface NoticeAnalysisResult {
  detectedCategory: string;
  detectedDates: string[];
  detectedAmounts: string[];
  detectedLocations: string[];
  matchedTerms: Array<{ ar: string; fa: string }>;
  actionStepsFa: string[];
  cautionFa: string;
}

const ARABIC_NOTICE_DICTIONARY: Array<{ ar: string; fa: string; action?: string; category?: string }> = [
  { ar: 'تعطيل', fa: 'تعطیلی رسمی / توقف دروس', action: 'تاریخ دقیق شروع و پایان تعطیلی را در تقویم بررسی کنید.', category: 'تعطیلی و تقویم' },
  { ar: 'عطلة', fa: 'تعطیلی رسمی', action: 'در این تاریخ ادارات یا دروس مرتبط فعال نیستند.', category: 'تعطیلی و تقویم' },
  { ar: 'الراتب', fa: 'شهریه حوزوی', action: 'کارت شناسایی/دفترچه شهریه و مهلت مراجعه به دفتر را آماده کنید.', category: 'شهریه و حوزه' },
  { ar: 'الشهرية', fa: 'شهریه ماهانه', action: 'بازه زمانی توزیع شهریه و ساعت مراجعه را بررسی کنید.', category: 'شهریه و حوزه' },
  { ar: 'الإقامة', fa: 'اقامت عراق', action: 'گذرنامه، کپی مهر ورود و مدارک اقامت را پیش از موعد آماده کنید.', category: 'اداری و اقامت' },
  { ar: 'فحص الوافدين', fa: 'آزمایش پزشکی بدو اقامت', action: 'در ساعات صبح با گذرنامه اصلی به مرکز فحص مراجعه کنید.', category: 'اداری و اقامت' },
  { ar: 'غرامة', fa: 'جریمه دیرکرد یا تخلف', action: 'پیش از پایان مهلت برای جلوگیری از جریمه اقدام کنید.', category: 'اداری و اقامت' },
  { ar: 'تأييد سكن', fa: 'تأییدیه سکونت (مختار)', action: 'قرارداد اجاره و کپی کارت شناسایی مالک را همراه ببرید.', category: 'اداری و اقامت' },
  { ar: 'امتحان', fa: 'امتحان / آزمون', action: 'تاریخ، مکان و نوع امتحان (کتبی یا شفاهی) را یادداشت کنید.', category: 'آموزش و حوزه' },
  { ar: 'تسجيل', fa: 'ثبت‌نام', action: 'مهلت ثبت‌نام و مدارک لازم را پیش از تکمیل ظرفیت چک کنید.', category: 'آموزش و حوزه' },
  { ar: 'جواز السفر', fa: 'گذرنامه / پاسپورت', action: 'اعتبار حداقل ۶ ماهه گذرنامه و کپی رنگی آن را آماده کنید.', category: 'اداری و اقامت' },
  { ar: 'مراجعة', fa: 'مراجعه حضوری', action: 'ساعت مراجعه اداری (معمولاً ۸ تا ۱۳:۳۰ به وقت عراق) را رعایت کنید.', category: 'اداری و اقامت' },
  { ar: 'إشعار', fa: 'ابلاغیه / اطلاعیه رسمی', category: 'اطلاعیه عمومی' },
  { ar: 'تنويه', fa: 'تذکر / توجه مهم', category: 'اطلاعیه عمومی' },
  { ar: 'موعد', fa: 'زمان / موعد مقرر', action: 'تاریخ اعلام‌شده را در ابزار یادآور مدارک ثبت کنید.' },
  { ar: 'مجاني', fa: 'رایگان' },
  { ar: 'دينار', fa: 'مبلغ به دینار عراقی' },
  { ar: 'النجف', fa: 'استان نجف اشرف' },
  { ar: 'كربلاء', fa: 'استان کربلای معلی' },
  { ar: 'بغداد', fa: 'استان بغداد' },
];

export function analyzeArabicNotice(rawText: string): NoticeAnalysisResult {
  const cleaned = rawText.trim();
  const normalized = normalizeSearchText(cleaned);

  const matchedTerms: Array<{ ar: string; fa: string }> = [];
  const actionStepsFa: string[] = [];
  let detectedCategory = 'اطلاعیه عمومی';

  for (const entry of ARABIC_NOTICE_DICTIONARY) {
    if (normalized.includes(normalizeSearchText(entry.ar))) {
      matchedTerms.push({ ar: entry.ar, fa: entry.fa });
      if (entry.action && !actionStepsFa.includes(entry.action)) {
        actionStepsFa.push(entry.action);
      }
      if (entry.category && detectedCategory === 'اطلاعیه عمومی') {
        detectedCategory = entry.category;
      }
    }
  }

  // Extract dates (YYYY/MM/DD, DD/MM/YYYY, Arabic/Persian digits)
  const dateMatches =
    cleaned.match(/(?:\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2}|\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|[٠-٩۰-۹]{1,4}[\/\-][٠-٩۰-۹]{1,2}[\/\-][٠-٩۰-۹]{1,4})/g) ??
    [];

  // Extract amounts with currency words
  const amountMatches =
    cleaned.match(/(?:[\d,٬\.٠-٩۰-۹]+\s*(?:دينار|ألف|الف|دولار|تومان|IQD|USD))/gi) ?? [];

  // Extract cities/locations
  const detectedLocations: string[] = [];
  for (const [key, label] of [
    ['نجف', 'نجف اشرف'],
    ['كربلا', 'کربلای معلی'],
    ['بغداد', 'بغداد'],
    ['كاظمي', 'کاظمین'],
    ['سامراء', 'سامرا'],
    ['مسجد الهندي', 'مسجد هندی نجف'],
    ['مطار', 'فرودگاه'],
  ]) {
    if (normalized.includes(normalizeSearchText(key))) {
      detectedLocations.push(label);
    }
  }

  if (actionStepsFa.length === 0 && cleaned.length > 0) {
    actionStepsFa.push(
      'اصالت منبع و تاریخ انتشار اطلاعیه را با کانال یا سایت رسمی نهاد صادرکننده تطبیق دهید.',
      'در صورت وجود ابهام حقوقی یا مهلت مالی، پیش از اقدام از مرجع اصلی استعلام بگیرید.'
    );
  }

  return {
    detectedCategory,
    detectedDates: Array.from(new Set(dateMatches)),
    detectedAmounts: Array.from(new Set(amountMatches)),
    detectedLocations,
    matchedTerms,
    actionStepsFa,
    cautionFa:
      'این تحلیل به‌صورت محلی روی دستگاه شما انجام می‌شود و متن اصلی عربی همواره مبنای تصمیم نهایی است.',
  };
}

// ============================================================================
// 9. Iraq Office Live Open/Closed Status Engine (Tool #43)
// ============================================================================
export interface OfficeLiveStatus {
  entry: OfficeHoursEntry;
  isOpenNow: boolean;
  statusLabel: string;
  iraqTimeLabel: string;
}

export function computeIraqOfficeStatuses(now: Date = new Date()): OfficeLiveStatus[] {
  // Compute current Iraq local time (UTC+3 year-round, no DST)
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60_000;
  const baghdad = new Date(utcMs + 3 * 3600_000);
  const day = baghdad.getDay(); // 0=Sun..6=Sat
  const hourDec = baghdad.getHours() + baghdad.getMinutes() / 60;
  const hh = String(baghdad.getHours()).padStart(2, '0');
  const mm = String(baghdad.getMinutes()).padStart(2, '0');
  const iraqTimeLabel = `${hh}:${mm}`;

  return IRAQ_OFFICE_HOURS.map((entry) => {
    const isWorkDay = entry.workDays.includes(day);
    const isOpenNow =
      entry.openHour === 0 && entry.closeHour === 24
        ? true
        : isWorkDay && hourDec >= entry.openHour && hourDec < entry.closeHour;
    let statusLabel = 'خارج از بازه کاری معمول';
    if (entry.openHour === 0 && entry.closeHour === 24) {
      statusLabel = 'برنامه معمول شبانه‌روزی';
    } else if (isOpenNow) {
      statusLabel = 'در بازه ساعات کاری معمول';
    } else if (!isWorkDay) {
      statusLabel = 'خارج از روزهای کاری معمول';
    }
    return { entry, isOpenNow, statusLabel, iraqTimeLabel };
  });
}

// ============================================================================
// 10. Grounded Deterministic Assistant Engine (Scenario #72 / Section 9)
// ============================================================================
export interface GroundedAssistantAnswer {
  found: boolean;
  confidence: 'high' | 'medium' | 'insufficient';
  shortAnswer: string;
  nextAction: string;
  sourceLabel: string;
  checkedAtLabel: string;
  matchedTools: Array<{ id: number; title: string; route: string; category: string }>;
  matchedFaqId?: string;
}

export function answerGroundedQuestion(
  rawQuery: string,
  dataset: LoadedDataset,
  city: string
): GroundedAssistantAnswer {
  const q = normalizeSearchText(rawQuery);
  if (!q || q.length < 2) {
    return {
      found: false,
      confidence: 'insufficient',
      shortAnswer: 'پرسش خود را به فارسی یا عربی وارد کنید (مثلاً: رجیستری گوشی، بطاقة السكن، مثقال شرعی، نرخ دینار، فحص الوافدین).',
      nextAction: 'یکی از موضوعات پیشنهادی زیر را انتخاب کنید.',
      sourceLabel: 'پایگاه داده بازبینی‌شده عراقیار',
      checkedAtLabel: dataset.rates?.updatedAt ?? 'تاریخ درج‌شده در هر پرونده',
      matchedTools: [],
    };
  }

  const STOPWORDS = new Set([
    'است', 'هست', 'چند', 'چیست', 'چطور', 'چگونه', 'کجا', 'برای', 'در', 'از', 'به', 'با',
    'که', 'این', 'آن', 'یک', 'را', 'می', 'شود', 'باید', 'دارد', 'آیا', 'چقدر', 'کنم', 'کرد',
  ]);
  const allTokens = q.split(' ').filter((t) => t.length >= 2);
  const tokens = allTokens.filter((t) => !STOPWORDS.has(t));
  const activeTokens = tokens.length > 0 ? tokens : allTokens;
  const catMap = new Map(CATEGORIES.map((c) => [c.id, c.shortTitle]));

  // 1. Check live rate question directly from dataset.rates
  const RATE_TERMS = new Set(['دینار', 'دلار', 'یورو', 'ارز', 'نرخ', 'صرافی', 'طلا', 'سکه', 'تومان', 'قیمت', 'امروز', 'بازار', 'تبدیل', 'مثقال']);
  const rateHits = activeTokens.filter((t) => RATE_TERMS.has(t)).length;
  const wantsRate =
    rateHits > 0 &&
    !activeTokens.includes('رجیستری') &&
    (activeTokens.length <= 2 || rateHits / activeTokens.length >= 0.5);
  if (wantsRate && dataset.rates?.records.length) {
    const iqd = dataset.rates.records.find((r) => r.currency === 'IQD')?.tomanPerUnit;
    const usd = dataset.rates.records.find((r) => r.currency === 'USD')?.tomanPerUnit;
    const eur = dataset.rates.records.find((r) => r.currency === 'EUR')?.tomanPerUnit;
    if (iqd) {
      return {
        found: true,
        confidence: 'high',
        shortAnswer: `بر اساس آخرین نرخ ثبت‌شده در عراقیار: هر ۱٬۰۰۰ دینار حدود ${Math.round(iqd * 1000).toLocaleString('fa-IR')} تومان (${iqd.toLocaleString('fa-IR')} تومان برای هر دینار)${usd ? `، دلار ${Math.round(usd).toLocaleString('fa-IR')} تومان` : ''}${eur ? ` و یورو ${Math.round(eur).toLocaleString('fa-IR')} تومان` : ''} است. نرخ صرافی محله را می‌توانید دستی جایگزین کنید.`,
        nextAction: 'برای تبدیل دقیق چهارارزی یا مقایسه طلا وارد ابزار مبدل ارز یا طلا شوید.',
        sourceLabel: 'جدول نرخ‌های مرجع عراقیار',
        checkedAtLabel: dataset.rates.updatedAt ?? 'به‌روزرسانی اخیر',
        matchedTools: [
          { id: 1, title: 'مبدل چهارارزی بازار', route: '#/tool/1', category: 'ارز و خرید' },
          { id: 8, title: 'مقایسه طلای ۲۱ عراق ↔ ۱۸ تهران', route: '#/tool/8', category: 'ارز و خرید' },
          { id: 71, title: 'رصدخانه اقتصادی', route: '#/scenario/economy-hub', category: 'ارز و خرید' },
        ],
      };
    }
  }

  const minTokenHits = activeTokens.length <= 2 ? 1 : Math.max(2, Math.ceil(activeTokens.length * 0.55));

  // 2. Score grounded FAQs
  let bestFaq: { faq: (typeof GROUNDED_FAQS)[number]; score: number; hits: number } | null = null;
  for (const faq of GROUNDED_FAQS) {
    const hay = normalizeSearchText(`${faq.question} ${faq.shortAnswer} ${faq.keywords.join(' ')}`);
    let score = 0;
    let hits = 0;
    let keywordHits = 0;
    for (const t of activeTokens) {
      if (hay.includes(t)) {
        hits += 1;
        const isKw = faq.keywords.some((k) => normalizeSearchText(k).includes(t));
        if (isKw) keywordHits += 1;
        score += isKw ? 3 : 1;
      }
    }
    const strongFaqMatch = hits >= minTokenHits || (keywordHits >= 2 && hits / activeTokens.length >= 0.4);
    if (strongFaqMatch && score > 0 && (!bestFaq || score > bestFaq.score)) {
      bestFaq = { faq, score, hits };
    }
  }

  // 3. Score catalog items
  const scoredTools = ACTIVE_ITEMS.map((item) => {
    const hay = normalizeSearchText(
      `${item.title} ${item.outcomeTitle} ${item.summary} ${(item.arabicTerms ?? []).join(' ')} ${(item.synonyms ?? []).join(' ')}`
    );
    let score = 0;
    let hits = 0;
    for (const t of activeTokens) {
      if (hay.includes(t)) {
        hits += 1;
        score += 2;
      }
    }
    if (hits > 0 && item.cities?.includes(city)) score += 0.5;
    return { item, score, hits };
  })
    .filter((x) => x.hits >= minTokenHits && x.score >= 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);

  if (bestFaq && bestFaq.score >= 2) {
    return {
      found: true,
      confidence: bestFaq.score >= 3 ? 'high' : 'medium',
      shortAnswer: bestFaq.faq.shortAnswer,
      nextAction: bestFaq.faq.nextStep,
      sourceLabel: bestFaq.faq.sourceLabel,
      checkedAtLabel: 'مرور محتوایی ۲۰۲۶-۱۲-۳۱؛ تطبیق با منبع جاری لازم است',
      matchedFaqId: bestFaq.faq.id,
      matchedTools: scoredTools.map((x) => ({
        id: x.item.id,
        title: x.item.outcomeTitle,
        route: x.item.route,
        category: catMap.get(x.item.categoryId) ?? 'خدمات',
      })),
    };
  }

  // 4. Match guides or directories directly
  const matchedGuide = dataset.guides?.guides.find((g) => {
    const hay = normalizeSearchText(`${g.title} ${g.arabicServiceName} ${g.scope} ${g.authority}`);
    const hits = activeTokens.filter((t) => hay.includes(t)).length;
    return hits >= minTokenHits;
  });

  if (matchedGuide) {
    return {
      found: true,
      confidence: 'medium',
      shortAnswer: `${matchedGuide.title} (${matchedGuide.arabicServiceName}): ${matchedGuide.scope}. مرجع پیگیری: ${matchedGuide.authority}.`,
      nextAction: 'برای مشاهده مدارک تأییدشده، مراحل گام‌به‌گام و پرسش‌های عربی به صفحه راهنما بروید.',
      sourceLabel: `راهنمای مستند عراقیار (${matchedGuide.city})`,
      checkedAtLabel: matchedGuide.checkedAt ?? 'نیازمند استعلام میدانی',
      matchedTools: [
        { id: matchedGuide.itemNumber, title: matchedGuide.title, route: `#/guide/${matchedGuide.itemNumber}`, category: 'راهنما' },
        ...scoredTools
          .filter((x) => x.item.route !== `#/guide/${matchedGuide.itemNumber}`)
          .slice(0, 2)
          .map((x) => ({
            id: x.item.id,
            title: x.item.outcomeTitle,
            route: x.item.route,
            category: catMap.get(x.item.categoryId) ?? 'خدمات',
          })),
      ],
    };
  }

  if (scoredTools.length > 0) {
    return {
      found: true,
      confidence: 'medium',
      shortAnswer: `برای موضوع جست‌وجوشده، ${scoredTools.length} ابزار یا راهنمای فعال در عراقیار پیدا شد. مستقیم‌ترین گزینه «${scoredTools[0].item.outcomeTitle}» است.`,
      nextAction: 'ابزار مرتبط زیر را باز کنید تا محاسبه یا راهنمای دقیق انجام شود.',
      sourceLabel: 'فهرست خدمات فعال عراقیار',
      checkedAtLabel: 'نسخه ۵',
      matchedTools: scoredTools.map((x) => ({
        id: x.item.id,
        title: x.item.outcomeTitle,
        route: x.item.route,
        category: catMap.get(x.item.categoryId) ?? 'خدمات',
      })),
    };
  }

  // Strict Section 9 rule: NEVER fabricate answers!
  return {
    found: false,
    confidence: 'insufficient',
    shortAnswer:
      'اطلاعات معتبر کافی نداریم. برای این پرسش، سند تأییدشده‌ای در پایگاه داده بازبینی‌شده عراقیار ثبت نشده است و پاسخ حدسی تولید نمی‌شود.',
    nextAction:
      'می‌توانید عبارت ساده‌تری جست‌وجو کنید، به پیوندهای رسمی (#/links/46) مراجعه کنید یا از بخش «اصلاح و پیشنهاد» درخواست افزودن این موضوع را ثبت نمایید.',
    sourceLabel: 'استاندارد صحت داده عراقیار (بدون پاسخ ساختگی)',
    checkedAtLabel: 'عدم وجود سند کافی',
    matchedTools: [
      { id: 46, title: 'پرتال امن پیوندهای رسمی ایران و عراق', route: '#/links/46', category: 'پیوندکده' },
    ],
  };
}

// ============================================================================
// 11. Bilingual Lease Agreement & Invitation Builders (Tools #81 & #93)
// ============================================================================
export interface BilingualLeaseInput {
  city: string;
  district: string;
  landlordName: string;
  tenantName: string;
  monthlyRentIqd: string;
  depositIqd: string;
  startDate: string;
  durationMonths: number;
  generatorAmps: string;
  notes: string;
}

export function buildBilingualLeaseText(input: BilingualLeaseInput): { persian: string; arabic: string } {
  const city = input.city || 'النجف الأشرف';
  const district = input.district || '...........';
  const landlord = input.landlordName || '...........';
  const tenant = input.tenantName || '...........';
  const rent = input.monthlyRentIqd || '...........';
  const deposit = input.depositIqd || '...........';
  const start = input.startDate || '...........';
  const months = input.durationMonths || 12;
  const amps = input.generatorAmps || '...........';

  const persian = [
    `پیش‌نویس توافق‌نامه اجاره منزل مسکونی (غیررسمی / کمکی)`,
    `شهر: ${city} — محله: ${district}`,
    `موجر (مالک): ${landlord}`,
    `مستأجر: ${tenant}`,
    `مدت اجاره: ${months} ماه از تاریخ ${start}`,
    `اجاره‌بهای ماهانه: ${rent} دینار عراقی`,
    `ودیعه قابل بازگشت (تأمینات): ${deposit} دینار عراقی (بازگشت هم‌زمان با تحویل سالم منزل و تسویه قبوض)`,
    `سهم برق مولّده: ${amps} آمپر (وضعیت کنتور برق ملی و آب در زمان تحویل ثبت شود)`,
    input.notes ? `شروط توافقی اضافی: ${input.notes}` : '',
    `تذکر حقوقی: این متن صرفاً پیش‌نویس راهنما برای شفاف‌سازی شروط است و جایگزین ثبت رسمی نزد دفتر املاک مجاز یا مراجع قانونی عراق نیست.`,
  ]
    .filter(Boolean)
    .join('\n');

  const arabic = [
    `مسودة عقد إيجار دار سكنية (للمساعدة والتوثيق المبدئي)`,
    `المدينة: ${city} — المحلة: ${district}`,
    `الطرف الأول (المؤجر/المالك): ${landlord}`,
    `الطرف الثاني (المستأجر): ${tenant}`,
    `مدة الإيجار: (${months}) شهراً تبدأ من تاريخ ${start}`,
    `بدل الإيجار الشهري: (${rent}) دينار عراقي`,
    `مبلغ التأمينات (الضمان): (${deposit}) دينار عراقي، يُعاد كاملاً عند انتهاء العقد وتسليم الدار بحالة سليمة وتسديد فواتير الماء والكهرباء.`,
    `خط المولدة الأهلية: (${amps}) أمبير — يلتزم الطرفان بتثبيت قراءة عداد الكهرباء الوطنية والماء عند الاستلام.`,
    `يتعهد المؤجر بالتعاون في تزويد نسخة من المستمسكات المطلوبة لإصدار تأييد السكن من مختار المحلة.`,
    input.notes ? `شروط إضافية متفق عليها: ${input.notes}` : '',
    `ملاحظة: هذه المسودة للتنظيم بين الطرفين ولا تغني عن التصديق القانوني الرسمي عند الحاجة.`,
  ]
    .filter(Boolean)
    .join('\n');

  return { persian, arabic };
}

export interface BilingualInvitationInput {
  kind: 'majlis' | 'lesson' | 'conference' | 'family';
  titleFa: string;
  titleAr: string;
  host: string;
  dateText: string;
  timeText: string;
  locationFa: string;
  locationAr: string;
  note: string;
}

export function buildBilingualInvitationText(input: BilingualInvitationInput): string {
  const headerMap: Record<BilingualInvitationInput['kind'], { fa: string; ar: string }> = {
    majlis: { fa: 'دعوت به مجلس و محفل معنوی', ar: 'دعوة لحضور مجلس علمي وإيماني' },
    lesson: { fa: 'اطلاعیه آغاز / برگزاری درس و حلقه مباحثه', ar: 'إعلان إقامة درس وحلقة مباحثة' },
    conference: { fa: 'دعوت‌نامه نشست و همایش علمی', ar: 'دعوة لحضور ندوة ومؤتمر علمي' },
    family: { fa: 'دعوت‌نامه صمیمانه خانوادگی', ar: 'دعوة كريمة' },
  };
  const h = headerMap[input.kind];
  return [
    `بسم الله الرحمن الرحیم`,
    `✦ ${h.fa} ✦`,
    input.titleFa || 'عنوان مراسم یا برنامه',
    `میزبان / برگزارکننده: ${input.host || '---'}`,
    `تاریخ و ساعت: ${input.dateText || '---'} | ساعت ${input.timeText || '---'}`,
    `مکان: ${input.locationFa || '---'}`,
    input.note ? `توضیحات: ${input.note}` : '',
    ``,
    `━━━━━━━━━━━━━━━━━━━━`,
    `✦ ${h.ar} ✦`,
    input.titleAr || input.titleFa || 'عنوان الفعالية',
    `الجهة الداعية: ${input.host || '---'}`,
    `الزمان: ${input.dateText || '---'} — الساعة ${input.timeText || '---'}`,
    `المكان: ${input.locationAr || input.locationFa || '---'}`,
  ]
    .filter((line) => line !== undefined)
    .join('\n');
}
