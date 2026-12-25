// Pure computational engines for IraqYar v4.0 tools

export type CabotageDirection = 'ir_to_iq' | 'iq_to_ir';

export interface CabotageEstimateInput {
  direction: CabotageDirection;
  vehicleValueUsd: number;
  stayDays: number;
  iqdToman: number | null;
  usdToman: number | null;
  includeInternationalLicense: boolean;
  includeTransitPlate: boolean;
}

export interface CabotageCostRow {
  label: string;
  toman: number;
  note: string;
}

export interface CabotageEstimateResult {
  direction: CabotageDirection;
  rows: CabotageCostRow[];
  totalNonRefundableToman: number;
  totalNonRefundableIqd: number | null;
  totalNonRefundableUsd: number | null;
  refundableGuaranteeNote: string;
  maxAllowedDays: number;
  stayExceedsLimit: boolean;
}

/**
 * Estimates practical costs for Iran <-> Iraq personal car cabotage (کاپوتاژ خودرو).
 * Rates anchor strictly to rates.json (iqdToman & usdToman).
 */
export function estimateCarCabotage(input: CabotageEstimateInput): CabotageEstimateResult {
  const usdRate = input.usdToman && input.usdToman > 0 ? input.usdToman : 289710;
  const iqdRate = input.iqdToman && input.iqdToman > 0 ? input.iqdToman : null;
  const stayDays = Math.max(1, Math.min(365, Math.round(input.stayDays || 15)));
  const rows: CabotageCostRow[] = [];

  if (input.direction === 'ir_to_iq') {
    // Iranian-plated car entering Iraq
    rows.push({
      label: 'تشکیل پرونده کاپوتاژ در گمرک ایران',
      toman: 1_200_000,
      note: 'برگه خروج موقت یک‌ساله در گمرک مرکز استان یا مرز',
    });
    if (input.includeTransitPlate) {
      rows.push({
        label: 'پلاک ترانزیت، دفترچه مالکیت و برچسب IR (کانون جهانگردی)',
        toman: 4_800_000,
        note: 'هزینه تقریبی صدور پلاک بین‌المللی و دفترچه مالکیت خودرو',
      });
    }
    if (input.includeInternationalLicense) {
      rows.push({
        label: 'گواهینامه رانندگی بین‌المللی یک‌ساله',
        toman: 1_350_000,
        note: 'صادرشده توسط کانون جهانگردی و اتومبیل‌رانی ایران',
      });
    }
    const carnetFeeUsd = 140;
    rows.push({
      label: 'دفترچه کارنه دوپاساژ / مجوز تردد مرزی عراق (برآورد)',
      toman: Math.round(carnetFeeUsd * usdRate),
      note: 'بسته به قوانین روز مرز (مهران/شلمچه/خسروی/باشماق) و دوره مجوز تردد',
    });
    const iraqInsuranceUsd = Math.max(35, Math.ceil(stayDays / 30) * 35);
    rows.push({
      label: 'بیمه شخص ثالث مرزی عراق و عوارض ورود خودرو',
      toman: Math.round(iraqInsuranceUsd * usdRate),
      note: `محاسبه‌شده برای ${stayDays} روز اقامت خودرو در خاک عراق`,
    });

    const total = rows.reduce((sum, r) => sum + r.toman, 0);
    return {
      direction: 'ir_to_iq',
      rows,
      totalNonRefundableToman: total,
      totalNonRefundableIqd: iqdRate ? total / iqdRate : null,
      totalNonRefundableUsd: total / usdRate,
      refundableGuaranteeNote:
        'برای دفترچه کارنه دوپاساژ (در صورت نیاز)، ودیعه نقدی یا ضمانت‌نامه بانکی جداگانه بر مبنای ارزش خودرو در کانون جهانگردی اخذ می‌شود که پس از بازگشت سالم خودرو آزاد می‌گردد.',
      maxAllowedDays: 90,
      stayExceedsLimit: stayDays > 90,
    };
  }

  // Iraqi-plated car entering Iran
  const borderTriptikUsd = 180;
  rows.push({
    label: 'صدور دفترچه تردد (تریپتیک / کارنه دوپاساژ در باشگاه اتومبیل‌رانی عراق)',
    toman: Math.round(borderTriptikUsd * usdRate),
    note: 'باشگاه اتومبیل‌رانی عراق (نادی السیارات العراقی) پیش از مرز',
  });
  rows.push({
    label: 'پلاک گذر موقت ایران و تشریفات گمرک مرزی',
    toman: 6_500_000,
    note: 'صدور پلاک گذر موقت در مرز ورودی ایران (مهران، شلمچه، خسروی و ...)',
  });
  const iranInsurancePerMonth = 2_800_000;
  rows.push({
    label: 'بیمه شخص ثالث خودرو در خاک ایران',
    toman: Math.max(1, Math.ceil(stayDays / 30)) * iranInsurancePerMonth,
    note: `پوشش اجباری شخص ثالث برای ${stayDays} روز تردد در ایران`,
  });
  const fuelAndBorderFeesUsd = 45;
  rows.push({
    label: 'عوارض گمرکی، مابه‌التفاوت سوخت و هزینه‌های دفتری مرز',
    toman: Math.round(fuelAndBorderFeesUsd * usdRate),
    note: 'در زمان خروج از ایران، مابه‌التفاوت سوخت متناسب با مسافت/روز محاسبه می‌شود',
  });

  const total = rows.reduce((sum, r) => sum + r.toman, 0);
  const guaranteeApprox = Math.round(Math.max(0, input.vehicleValueUsd) * usdRate);
  return {
    direction: 'iq_to_ir',
    rows,
    totalNonRefundableToman: total,
    totalNonRefundableIqd: iqdRate ? total / iqdRate : null,
    totalNonRefundableUsd: total / usdRate,
    refundableGuaranteeNote:
      guaranteeApprox > 0
        ? `تضمین گمرکی (بسته به سال ساخت و مالکیت مقیم/غیرمقیم) ممکن است معادل بخشی یا کل ارزش خودرو (حدود ${Math.round(guaranteeApprox).toLocaleString('en-US')} تومان) از طریق کارنه دوپاساژ یا ضمانت‌نامه مطالبه شود. خودروهای با حجم موتور بالای ۲۵۰۰ سی‌سی و برندهای خاص محدودیت ورود موقت دارند.`
        : 'پیش از حرکت، مجاز بودن مدل/حجم موتور خودرو و شرایط تردد مقیمان ایرانی دارای اقامت معتبر عراق را از گمرک مرز استعلام کنید.',
    maxAllowedDays: 90,
    stayExceedsLimit: stayDays > 90,
  };
}

// =========================================================================
// Tool #41: Land vs Air Travel + Book Excess Baggage Comparator
// =========================================================================
export interface TravelCompareInput {
  passengers: number;
  airTicketOneWayToman: number;
  airTransferIqd: number;
  freeBaggageKgPerPerson: number;
  totalLuggageKg: number;
  excessFeePerKgToman: number;
  landIranLegToman: number;
  landBorderFeeToman: number;
  landIraqLegIqd: number;
  landMealsToman: number;
  iqdToman: number | null;
}

export interface TravelCompareResult {
  airTotalToman: number;
  airExcessKg: number;
  airExcessCostToman: number;
  landTotalToman: number;
  diffToman: number; // positive means land is cheaper
  cheaperMode: 'land' | 'air' | 'equal';
  airTotalIqd: number | null;
  landTotalIqd: number | null;
}

export function compareLandVsAirTravel(input: TravelCompareInput): TravelCompareResult {
  const pax = Math.max(1, Math.round(input.passengers || 1));
  const iqdRate = input.iqdToman && input.iqdToman > 0 ? input.iqdToman : 0;

  const allowedKg = pax * Math.max(0, input.freeBaggageKgPerPerson);
  const airExcessKg = Math.max(0, input.totalLuggageKg - allowedKg);
  const airExcessCostToman = airExcessKg * Math.max(0, input.excessFeePerKgToman);
  const airTotalToman =
    pax * Math.max(0, input.airTicketOneWayToman) +
    Math.max(0, input.airTransferIqd) * iqdRate +
    airExcessCostToman;

  const landTotalToman =
    pax * (Math.max(0, input.landIranLegToman) + Math.max(0, input.landBorderFeeToman)) +
    pax * Math.max(0, input.landIraqLegIqd) * iqdRate +
    pax * Math.max(0, input.landMealsToman);

  const diffToman = airTotalToman - landTotalToman;
  const cheaperMode: 'land' | 'air' | 'equal' =
    Math.abs(diffToman) < 10_000 ? 'equal' : diffToman > 0 ? 'land' : 'air';

  return {
    airTotalToman,
    airExcessKg,
    airExcessCostToman,
    landTotalToman,
    diffToman,
    cheaperMode,
    airTotalIqd: iqdRate > 0 ? airTotalToman / iqdRate : null,
    landTotalIqd: iqdRate > 0 ? landTotalToman / iqdRate : null,
  };
}

// =========================================================================
// Tool #9: Unit Price Comparator (Market Shopping in Iraq)
// =========================================================================
export interface MarketProductItem {
  id: string;
  name: string;
  price: number;
  currency: 'IQD' | 'TOMAN' | 'USD';
  quantity: number;
  unit: 'gram' | 'kg' | 'ml' | 'liter' | 'piece';
}

export interface EvaluatedProductItem extends MarketProductItem {
  totalToman: number;
  normalizedBaseQty: number; // grams, ml, or pieces
  pricePerStandardUnitToman: number; // per kg, per liter, or per piece
  standardUnitLabel: string;
  isCheapest: boolean;
  pctMoreExpensive: number;
}

export function compareMarketUnitPrices(
  items: MarketProductItem[],
  iqdToman: number | null,
  usdToman: number | null
): EvaluatedProductItem[] {
  const iqd = iqdToman && iqdToman > 0 ? iqdToman : 186.3;
  const usd = usdToman && usdToman > 0 ? usdToman : 289710;

  const evaluated = items
    .filter((i) => i.price > 0 && i.quantity > 0)
    .map((item) => {
      const totalToman =
        item.currency === 'IQD'
          ? item.price * iqd
          : item.currency === 'USD'
            ? item.price * usd
            : item.price;

      let normalizedBaseQty = item.quantity;
      let pricePerStandardUnitToman = totalToman / item.quantity;
      let standardUnitLabel = 'هر عدد';

      if (item.unit === 'gram') {
        normalizedBaseQty = item.quantity;
        pricePerStandardUnitToman = (totalToman / item.quantity) * 1000;
        standardUnitLabel = 'هر کیلوگرم';
      } else if (item.unit === 'kg') {
        normalizedBaseQty = item.quantity * 1000;
        pricePerStandardUnitToman = totalToman / item.quantity;
        standardUnitLabel = 'هر کیلوگرم';
      } else if (item.unit === 'ml') {
        normalizedBaseQty = item.quantity;
        pricePerStandardUnitToman = (totalToman / item.quantity) * 1000;
        standardUnitLabel = 'هر لیتر';
      } else if (item.unit === 'liter') {
        normalizedBaseQty = item.quantity * 1000;
        pricePerStandardUnitToman = totalToman / item.quantity;
        standardUnitLabel = 'هر لیتر';
      }

      return {
        ...item,
        totalToman,
        normalizedBaseQty,
        pricePerStandardUnitToman,
        standardUnitLabel,
        isCheapest: false,
        pctMoreExpensive: 0,
      };
    });

  if (evaluated.length === 0) return [];
  const minUnitPrice = Math.min(...evaluated.map((e) => e.pricePerStandardUnitToman));

  return evaluated.map((e) => {
    const pct = minUnitPrice > 0 ? ((e.pricePerStandardUnitToman - minUnitPrice) / minUnitPrice) * 100 : 0;
    return {
      ...e,
      isCheapest: Math.abs(e.pricePerStandardUnitToman - minUnitPrice) < 0.01,
      pctMoreExpensive: Math.round(pct * 10) / 10,
    };
  });
}

// =========================================================================
// Tool #59: Fitrah, Kaffarah & Multi-Currency Khums Helper
// =========================================================================
export interface FitrahCalcInput {
  peopleCount: number;
  staplePricePerKg: number;
  currency: 'IQD' | 'TOMAN';
  iqdToman: number | null;
}

export interface FitrahCalcResult {
  totalKg: number;
  totalIqd: number | null;
  totalToman: number | null;
}

/** 1 Saa ≈ 3 kg staple food per person */
export function calculateFitrah(input: FitrahCalcInput): FitrahCalcResult {
  const people = Math.max(1, Math.round(input.peopleCount || 1));
  const totalKg = people * 3;
  const rawTotal = totalKg * Math.max(0, input.staplePricePerKg || 0);
  const iqdRate = input.iqdToman && input.iqdToman > 0 ? input.iqdToman : null;

  if (input.currency === 'IQD') {
    return {
      totalKg,
      totalIqd: rawTotal,
      totalToman: iqdRate ? rawTotal * iqdRate : null,
    };
  }
  return {
    totalKg,
    totalIqd: iqdRate ? rawTotal / iqdRate : null,
    totalToman: rawTotal,
  };
}

export interface KhumsLedgerInput {
  cashIqd: number;
  cashToman: number;
  cashUsd: number;
  unusedGoodsToman: number;
  deductibleDebtsToman: number;
  iqdToman: number | null;
  usdToman: number | null;
}

export interface KhumsLedgerResult {
  grossAssetsToman: number;
  netSurplusToman: number;
  khumsDueToman: number;
  khumsDueIqd: number | null;
  khumsDueUsd: number | null;
}

export function calculateMultiCurrencyKhums(input: KhumsLedgerInput): KhumsLedgerResult {
  const iqd = input.iqdToman && input.iqdToman > 0 ? input.iqdToman : 0;
  const usd = input.usdToman && input.usdToman > 0 ? input.usdToman : 0;
  const grossAssetsToman =
    Math.max(0, input.cashIqd) * iqd +
    Math.max(0, input.cashToman) +
    Math.max(0, input.cashUsd) * usd +
    Math.max(0, input.unusedGoodsToman);
  const netSurplusToman = Math.max(0, grossAssetsToman - Math.max(0, input.deductibleDebtsToman));
  const khumsDueToman = netSurplusToman * 0.2;

  return {
    grossAssetsToman,
    netSurplusToman,
    khumsDueToman,
    khumsDueIqd: iqd > 0 ? khumsDueToman / iqd : null,
    khumsDueUsd: usd > 0 ? khumsDueToman / usd : null,
  };
}

// =========================================================================
// Flight deal tier classifier (shared with tests)
// =========================================================================
export function classifyFlightDealTier(
  foundPriceToman: number | null,
  normalDailyPriceToman: number | null
): { discountPercent: number; tier: 'green' | 'yellow' | 'normal' } {
  if (!foundPriceToman || !normalDailyPriceToman || normalDailyPriceToman <= 0) {
    return { discountPercent: 0, tier: 'normal' };
  }
  const pct = Math.round(((normalDailyPriceToman - foundPriceToman) / normalDailyPriceToman) * 1000) / 10;
  if (pct >= 12) return { discountPercent: pct, tier: 'green' };
  if (pct >= 4) return { discountPercent: pct, tier: 'yellow' };
  return { discountPercent: pct, tier: 'normal' };
}
