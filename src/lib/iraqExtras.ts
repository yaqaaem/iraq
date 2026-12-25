import type { DocumentReminder } from '../types/data';

export const IRAQI_BANKNOTES = [
  { value: 50000, label: '۵۰٬۰۰۰ دینار', colorHint: 'قهوه‌ای / زیتونی (اسکناس ۵۰ هزاری)' },
  { value: 25000, label: '۲۵٬۰۰۰ دینار', colorHint: 'سرخ / زرشکی (اسکناس ۲۵ هزاری)' },
  { value: 10000, label: '۱۰٬۰۰۰ دینار', colorHint: 'سبز (اسکناس ۱۰ هزاری)' },
  { value: 5000, label: '۵٬۰۰۰ دینار', colorHint: 'آبی تیره (اسکناس ۵ هزاری)' },
  { value: 1000, label: '۱٬۰۰۰ دینار', colorHint: 'نارنجی / خاکی (هزار دیناری)' },
  { value: 500, label: '۵۰۰ دینار', colorHint: 'سبزآبی (پانصد دیناری)' },
  { value: 250, label: '۲۵۰ دینار', colorHint: 'آبی روشن (ربع دینار / ۲۵۰)' },
] as const;

export function calculateBanknoteTotal(counts: Record<number, number>): {
  totalIqd: number;
  totalNotes: number;
} {
  let totalIqd = 0;
  let totalNotes = 0;
  for (const note of IRAQI_BANKNOTES) {
    const qty = Math.max(0, Math.floor(counts[note.value] || 0));
    totalIqd += qty * note.value;
    totalNotes += qty;
  }
  return { totalIqd, totalNotes };
}

export interface GroupExpenseItem {
  id: string;
  title: string;
  payer: string;
  amount: number;
  currency: 'IQD' | 'TOMAN' | 'USD';
}

export interface SplitSettlement {
  from: string;
  to: string;
  amountToman: number;
}

export interface GroupSplitResult {
  totalToman: number;
  perPersonToman: number;
  balances: { name: string; paidToman: number; netToman: number }[];
  transfers: SplitSettlement[];
}

export function calculateExpenseSplit(
  participants: string[],
  expenses: GroupExpenseItem[],
  iqdToman: number,
  usdToman: number
): GroupSplitResult | null {
  const cleanPeople = Array.from(
    new Set(participants.map((p) => p.trim()).filter(Boolean))
  );
  if (cleanPeople.length < 1 || iqdToman <= 0 || usdToman <= 0) return null;

  const paidMap = new Map<string, number>(cleanPeople.map((p) => [p, 0]));
  let totalToman = 0;

  for (const exp of expenses) {
    if (!Number.isFinite(exp.amount) || exp.amount <= 0) continue;
    const toman =
      exp.currency === 'TOMAN'
        ? exp.amount
        : exp.currency === 'IQD'
        ? exp.amount * iqdToman
        : exp.amount * usdToman;
    totalToman += toman;
    if (paidMap.has(exp.payer)) {
      paidMap.set(exp.payer, (paidMap.get(exp.payer) ?? 0) + toman);
    } else {
      paidMap.set(cleanPeople[0], (paidMap.get(cleanPeople[0]) ?? 0) + toman);
    }
  }

  const perPersonToman = totalToman / cleanPeople.length;
  const balances = cleanPeople.map((name) => {
    const paidToman = paidMap.get(name) ?? 0;
    return {
      name,
      paidToman,
      netToman: paidToman - perPersonToman,
    };
  });

  // Greedy minimal settlement
  const debtors = balances
    .filter((b) => b.netToman < -1)
    .map((b) => ({ name: b.name, remain: -b.netToman }))
    .sort((a, b) => b.remain - a.remain);

  const creditors = balances
    .filter((b) => b.netToman > 1)
    .map((b) => ({ name: b.name, remain: b.netToman }))
    .sort((a, b) => b.remain - a.remain);

  const transfers: SplitSettlement[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const pay = Math.min(debtors[i].remain, creditors[j].remain);
    if (pay > 1) {
      transfers.push({
        from: debtors[i].name,
        to: creditors[j].name,
        amountToman: pay,
      });
    }
    debtors[i].remain -= pay;
    creditors[j].remain -= pay;
    if (debtors[i].remain <= 1) i++;
    if (creditors[j].remain <= 1) j++;
  }

  return { totalToman, perPersonToman, balances, transfers };
}

export type FiqhWeightUnit = 'gram' | 'sharia_mithqal' | 'sayrafi_mithqal' | 'mudd' | 'saa';

// Standard widely used approximations in Shia Fiqh handbooks (for helper reference)
const GRAMS_PER_UNIT: Record<FiqhWeightUnit, number> = {
  gram: 1,
  sharia_mithqal: 3.456, // 18 نخود (مثقال شرعی = 3/4 مثقال صیرفی)
  sayrafi_mithqal: 4.608, // 24 نخود (مثقال صیرفی متعارف بازار)
  mudd: 750, // یک مدّ ≈ ۷۵۰ گرم
  saa: 3000, // یک صاع = ۴ مدّ ≈ ۳ کیلوگرم
};

export function convertFiqhWeight(
  value: number,
  from: FiqhWeightUnit
): Record<FiqhWeightUnit, number> | null {
  if (!Number.isFinite(value) || value < 0) return null;
  const grams = value * GRAMS_PER_UNIT[from];
  return {
    gram: grams,
    sharia_mithqal: grams / GRAMS_PER_UNIT.sharia_mithqal,
    sayrafi_mithqal: grams / GRAMS_PER_UNIT.sayrafi_mithqal,
    mudd: grams / GRAMS_PER_UNIT.mudd,
    saa: grams / GRAMS_PER_UNIT.saa,
  };
}

export function buildReminderIcs(reminder: DocumentReminder, docTypeLabel: string): string {
  const cleanDate = reminder.expiryDate.replace(/-/g, '');
  const uid = `${reminder.id}@emam.my`;
  const summary = `انقضای ${docTypeLabel} (${reminder.alias}) — عراقیار`;
  const desc = reminder.note
    ? `یادآور محلی عراقیار: ${reminder.note}`
    : `یادآور بررسی و تمدید ${docTypeLabel} برای ${reminder.alias}`;

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//IraqYar//DocumentReminder//FA',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTART;VALUE=DATE:${cleanDate}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${desc}`,
    'BEGIN:VALARM',
    'TRIGGER:-P30D',
    'ACTION:DISPLAY',
    `DESCRIPTION:۳۰ روز تا انقضای ${docTypeLabel} (${reminder.alias})`,
    'END:VALARM',
    'BEGIN:VALARM',
    'TRIGGER:-P7D',
    'ACTION:DISPLAY',
    `DESCRIPTION:۷ روز تا انقضای ${docTypeLabel} (${reminder.alias})`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}
