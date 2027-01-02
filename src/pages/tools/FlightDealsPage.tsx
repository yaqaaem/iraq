import React from 'react';
import { Info } from 'lucide-react';
import { FlightDealsStrip } from '../../components/FlightDealsStrip';
import { PageHeader } from '../../components/PageHeader';
import type { LoadedDataset, ManualRates } from '../../types/data';

interface FlightDealsPageProps {
  dataset: LoadedDataset;
  manualRates: ManualRates;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onBack: () => void;
}

export const FlightDealsPage: React.FC<FlightDealsPageProps> = ({
  dataset,
  manualRates,
  isBookmarked,
  onToggleBookmark,
  onBack,
}) => {
  const fileIqd = dataset.rates?.records.find((r) => r.currency === 'IQD')?.tomanPerUnit ?? null;
  const iqdToman = manualRates.iqdToman ?? fileIqd;

  return (
    <div className="space-y-5">
      <PageHeader
        title="استعلام چندمنبعی نرخ پروازهای تهران و مشهد ↔ نجف"
        subtitle="پایش هم‌زمان ۶ سامانه پروازی (پته، مستربلیط، چارتر۷۲۴، رسپینا۲۴، کیش‌زوم و سفرمارکت) برای هر ۴ مسیر رفت و برگشت."
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      <FlightDealsStrip iqdToman={iqdToman} compact={false} />

      <div className="jk-card p-5 space-y-2 text-xs text-[var(--ink-2)] leading-6">
        <div className="flex items-center gap-2 text-sm font-black text-[var(--ink)]">
          <Info className="w-4 h-4" />
          <span>نکات مهم پیش از خرید بلیط پرواز نجف</span>
        </div>
        <p>
          • نرخ نمایش‌داده‌شده کمترین قیمت دریافت‌شده از میان سامانه‌های فعال در زمان استعلام است؛ مبلغ نهایی، ظرفیت صندلی و شرایط فروش در لحظه صدور توسط فروشنده تعیین می‌شود.
        </p>
        <p>
          • اگر یکی از سامانه‌ها موقتاً پاسخ ندهد، موتور چندمنبعی به‌صورت خودکار از منابع دوم تا ششم نرخ مسیرهای رفت و برگشت (تهران↔نجف و مشهد↔نجف) را جایگزین می‌کند.
        </p>
        <p>
          • به دلیل تغییر لحظه‌ای ظرفیت چارترها، همیشه پیش از خرید نهایی، <strong>میزان بار مجاز</strong> (به‌ویژه هنگام حمل کتاب یا وسایل خانواده) و قوانین استرداد را مستقیماً در صفحه فروشنده بررسی کنید.
        </p>
      </div>
    </div>
  );
};
