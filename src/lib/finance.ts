import type { BudgetRow, CustomsBracket, CustomsRule, HouseOption } from '../types/data';

export interface TriCurrencyResult {
  toman: number;
  iqd: number;
  usd: number;
  eur: number | null;
}

/**
 * Rates are stored strictly in Toman per 1 unit of currency.
 * No rounding is performed during math; round only at display time.
 */
export function convertTriCurrency(
  amount: number,
  from: 'IQD' | 'TOMAN' | 'USD' | 'EUR',
  iqdTomanPerUnit: number,
  usdTomanPerUnit: number,
  eurTomanPerUnit?: number | null
): TriCurrencyResult | null {
  if (!Number.isFinite(amount) || amount < 0) return null;
  if (!Number.isFinite(iqdTomanPerUnit) || iqdTomanPerUnit <= 0) return null;
  if (!Number.isFinite(usdTomanPerUnit) || usdTomanPerUnit <= 0) return null;

  const validEur =
    typeof eurTomanPerUnit === 'number' && Number.isFinite(eurTomanPerUnit) && eurTomanPerUnit > 0
      ? eurTomanPerUnit
      : null;

  let toman: number;
  if (from === 'TOMAN') {
    toman = amount;
  } else if (from === 'IQD') {
    toman = amount * iqdTomanPerUnit;
  } else if (from === 'USD') {
    toman = amount * usdTomanPerUnit;
  } else {
    if (!validEur) return null;
    toman = amount * validEur;
  }

  return {
    toman,
    iqd: toman / iqdTomanPerUnit,
    usd: toman / usdTomanPerUnit,
    eur: validEur ? toman / validEur : null,
  };
}

export function normalizeIqdRateToPerUnit(rateValue: number, unitScale: 1 | 100 | 1000): number | null {
  if (!Number.isFinite(rateValue) || rateValue <= 0) return null;
  return rateValue / unitScale;
}

export type PhoneDeviceType = 'smartphone' | 'feature_phone';

export interface CustomsCalcOptions {
  deviceType?: PhoneDeviceType;
  includeWasteTax?: boolean;
  includeArticle28?: boolean;
  article28Percent?: number;
}

export interface CustomsBreakdown {
  eurValue: number;
  customsBaseToman: number;
  dutyToman: number;
  vatToman: number;
  redCrescentToman: number;
  wasteToman: number;
  article28Toman: number;
  fixedFeeToman: number;
  totalToman: number;
  matchedBracketTier: string;
  matchedBracketLabel: string;
  dutyPercent: number;
  deviceType: PhoneDeviceType;
}

export function convertPriceToEur(
  amount: number,
  currency: 'IQD' | 'USD' | 'EUR',
  iqdPerEur: number,
  usdPerEur: number
): number | null {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  if (currency === 'EUR') return amount;
  if (currency === 'IQD') {
    if (!Number.isFinite(iqdPerEur) || iqdPerEur <= 0) return null;
    return amount / iqdPerEur;
  }
  if (!Number.isFinite(usdPerEur) || usdPerEur <= 0) return null;
  return amount / usdPerEur;
}

const EPS = 1e-6;

function matchesBracketRange(eurValue: number, b: CustomsBracket): boolean {
  const minOk = b.inclusiveMin === false ? eurValue > b.minEur + EPS : eurValue >= b.minEur - EPS;
  const maxOk = b.inclusiveMax === false ? eurValue < b.maxEur - EPS : eurValue <= b.maxEur + EPS;
  return minOk && maxOk;
}

export function selectCustomsBracket(
  eurValue: number,
  brackets: CustomsBracket[],
  deviceType: PhoneDeviceType = 'smartphone'
): CustomsBracket | null {
  if (!brackets.length || !Number.isFinite(eurValue) || eurValue <= 0) return null;

  // 1. Prefer device-specific bracket first (e.g., below_150_eur_feature for button phones < 150 EUR)
  const deviceSpecific = brackets.find(
    (b) => b.deviceType === deviceType && matchesBracketRange(eurValue, b)
  );
  if (deviceSpecific) return deviceSpecific;

  // 2. Match exact equal-value brackets (e.g. exact 600 EUR) before broader spans
  const exactMatch = brackets.find(
    (b) =>
      (!b.deviceType || b.deviceType === 'any') &&
      Math.abs(b.minEur - b.maxEur) < EPS &&
      Math.abs(eurValue - b.minEur) < EPS
  );
  if (exactMatch) return exactMatch;

  // 3. Match general ('any' or unspecified) bracket in range
  const generalMatch = brackets.find(
    (b) => (!b.deviceType || b.deviceType === 'any') && matchesBracketRange(eurValue, b)
  );
  if (generalMatch) return generalMatch;

  // 4. Fallback for feature phones >= 150 EUR to smartphone/general brackets
  const fallbackSmartphone = brackets.find(
    (b) => b.deviceType === 'smartphone' && matchesBracketRange(eurValue, b)
  );
  if (fallbackSmartphone) return fallbackSmartphone;

  return brackets[brackets.length - 1];
}

export function calculateCustomsFromRule(
  eurValue: number,
  customsRateTomanPerEur: number,
  rule: CustomsRule,
  options: CustomsCalcOptions = {}
): CustomsBreakdown | null {
  if (!Number.isFinite(eurValue) || eurValue <= 0) return null;
  if (!Number.isFinite(customsRateTomanPerEur) || customsRateTomanPerEur <= 0) return null;
  if (!rule.brackets.length || rule.vatPercent === null) return null;

  const deviceType: PhoneDeviceType = options.deviceType ?? 'smartphone';
  const includeWasteTax = options.includeWasteTax ?? true;
  const includeArticle28 = options.includeArticle28 ?? false;
  const article28Pct = options.article28Percent ?? rule.article28Percent ?? 1.2;

  const bracket = selectCustomsBracket(eurValue, rule.brackets, deviceType);
  if (!bracket) return null;

  const customsBaseToman = eurValue * customsRateTomanPerEur;
  const dutyToman = customsBaseToman * (bracket.dutyPercent / 100);
  const vatToman = (customsBaseToman + dutyToman) * (rule.vatPercent / 100);
  const redCrescentToman = dutyToman * ((rule.redCrescentPercentOfDuty ?? 0) / 100);
  const wasteToman = includeWasteTax ? customsBaseToman * ((rule.wastePercentOfBase ?? 0) / 100) : 0;
  const article28Toman = includeArticle28 ? customsBaseToman * (article28Pct / 100) : 0;
  const fixedFeeToman = rule.fixedFeeToman ?? 0;

  return {
    eurValue,
    customsBaseToman,
    dutyToman,
    vatToman,
    redCrescentToman,
    wasteToman,
    article28Toman,
    fixedFeeToman,
    totalToman:
      dutyToman + vatToman + redCrescentToman + wasteToman + article28Toman + fixedFeeToman,
    matchedBracketTier: bracket.tier ?? 'unknown',
    matchedBracketLabel: bracket.label,
    dutyPercent: bracket.dutyPercent,
    deviceType,
  };
}

export interface IraqVsIranComparison {
  iraqPurchaseToman: number;
  registrationToman: number;
  totalIraqPathToman: number;
  iranPriceToman: number;
  differenceToman: number; // positive means Iraq path is cheaper than Iran
}

export function compareIraqVsIranPurchase(params: {
  iraqPrice: number;
  iraqCurrency: 'IQD' | 'USD' | 'EUR';
  purchaseRateTomanPerUnit: number;
  registrationCostToman: number;
  iranPriceToman: number;
}): IraqVsIranComparison | null {
  const { iraqPrice, purchaseRateTomanPerUnit, registrationCostToman, iranPriceToman } = params;
  if (
    !Number.isFinite(iraqPrice) ||
    iraqPrice < 0 ||
    !Number.isFinite(purchaseRateTomanPerUnit) ||
    purchaseRateTomanPerUnit <= 0 ||
    !Number.isFinite(registrationCostToman) ||
    registrationCostToman < 0 ||
    !Number.isFinite(iranPriceToman) ||
    iranPriceToman < 0
  ) {
    return null;
  }

  const iraqPurchaseToman = iraqPrice * purchaseRateTomanPerUnit;
  const totalIraqPathToman = iraqPurchaseToman + registrationCostToman;
  const differenceToman = iranPriceToman - totalIraqPathToman;

  return {
    iraqPurchaseToman,
    registrationToman: registrationCostToman,
    totalIraqPathToman,
    iranPriceToman,
    differenceToman,
  };
}

export interface BudgetSummary {
  initialPurchase: number;
  refundableDeposit: number;
  monthlyExpense: number;
  /** First-month cash needed = initial + deposit + 1x monthly (never double-counted). */
  firstMonthCashNeeded: number;
}

export function calculateSettlementBudget(rows: BudgetRow[], membersCount: number): BudgetSummary {
  const safeMembers = Math.max(1, Math.floor(membersCount || 1));
  let initialPurchase = 0;
  let refundableDeposit = 0;
  let monthlyExpense = 0;

  for (const row of rows) {
    const raw = Number.isFinite(row.amount) && row.amount > 0 ? row.amount : 0;
    const effective = row.perMember ? raw * safeMembers : raw;
    if (row.category === 'initial') initialPurchase += effective;
    else if (row.category === 'deposit') refundableDeposit += effective;
    else if (row.category === 'monthly') monthlyExpense += effective;
  }

  return {
    initialPurchase,
    refundableDeposit,
    monthlyExpense,
    firstMonthCashNeeded: initialPurchase + refundableDeposit + monthlyExpense,
  };
}

export interface HouseComparisonMetrics {
  monthlyTotal: number;
  firstMonthTotal: number;
  annualTotalWithAgent: number;
}

export function evaluateHouseOption(h: HouseOption): HouseComparisonMetrics {
  const rent = Math.max(0, h.monthlyRent || 0);
  const deposit = Math.max(0, h.deposit || 0);
  const agent = Math.max(0, h.agentFee || 0);
  const commute = Math.max(0, h.monthlyCommute || 0);
  const generator = Math.max(0, h.monthlyGenerator || 0);
  const utilities = Math.max(0, h.monthlyUtilities || 0);

  const monthlyTotal = rent + commute + generator + utilities;
  const firstMonthTotal = deposit + agent + monthlyTotal;
  const annualTotalWithAgent = agent + monthlyTotal * 12;

  return {
    monthlyTotal,
    firstMonthTotal,
    annualTotalWithAgent,
  };
}
