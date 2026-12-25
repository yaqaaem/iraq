import type { BudgetRow, CustomsRule, HouseOption } from '../types/data';

export interface TriCurrencyResult {
  toman: number;
  iqd: number;
  usd: number;
}

/**
 * Rates are stored strictly in Toman per 1 unit of currency.
 * No rounding is performed during math; round only at display time.
 */
export function convertTriCurrency(
  amount: number,
  from: 'IQD' | 'TOMAN' | 'USD',
  iqdTomanPerUnit: number,
  usdTomanPerUnit: number
): TriCurrencyResult | null {
  if (!Number.isFinite(amount) || amount < 0) return null;
  if (!Number.isFinite(iqdTomanPerUnit) || iqdTomanPerUnit <= 0) return null;
  if (!Number.isFinite(usdTomanPerUnit) || usdTomanPerUnit <= 0) return null;

  let toman: number;
  if (from === 'TOMAN') {
    toman = amount;
  } else if (from === 'IQD') {
    toman = amount * iqdTomanPerUnit;
  } else {
    toman = amount * usdTomanPerUnit;
  }

  return {
    toman,
    iqd: toman / iqdTomanPerUnit,
    usd: toman / usdTomanPerUnit,
  };
}

export function normalizeIqdRateToPerUnit(rateValue: number, unitScale: 1 | 100 | 1000): number | null {
  if (!Number.isFinite(rateValue) || rateValue <= 0) return null;
  return rateValue / unitScale;
}

export interface CustomsBreakdown {
  customsBaseToman: number;
  dutyToman: number;
  vatToman: number;
  redCrescentToman: number;
  fixedFeeToman: number;
  totalToman: number;
  matchedBracketLabel: string;
  dutyPercent: number;
}

export function calculateCustomsFromRule(
  eurValue: number,
  customsRateTomanPerEur: number,
  rule: CustomsRule
): CustomsBreakdown | null {
  if (!Number.isFinite(eurValue) || eurValue <= 0) return null;
  if (!Number.isFinite(customsRateTomanPerEur) || customsRateTomanPerEur <= 0) return null;
  if (!rule.brackets.length || rule.vatPercent === null) return null;

  const bracket =
    rule.brackets.find((b) => eurValue >= b.minEur && eurValue <= b.maxEur) ??
    rule.brackets[rule.brackets.length - 1];

  const customsBaseToman = eurValue * customsRateTomanPerEur;
  const dutyToman = customsBaseToman * (bracket.dutyPercent / 100);
  const vatToman = (customsBaseToman + dutyToman) * (rule.vatPercent / 100);
  const redCrescentToman = dutyToman * ((rule.redCrescentPercentOfDuty ?? 0) / 100);
  const fixedFeeToman = rule.fixedFeeToman ?? 0;

  return {
    customsBaseToman,
    dutyToman,
    vatToman,
    redCrescentToman,
    fixedFeeToman,
    totalToman: dutyToman + vatToman + redCrescentToman + fixedFeeToman,
    matchedBracketLabel: bracket.label,
    dutyPercent: bracket.dutyPercent,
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
  iraqCurrency: 'IQD' | 'USD';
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
