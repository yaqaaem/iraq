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
        title="استعلام نرخ پروازهای تهران و مشهد ↔ نجف"
        subtitle="مشاهده نرخ‌های منتشرشده یا ذخیره‌شده تابلوی چارتر با زمان دریافت؛ نه تضمین ارزان‌ترین یا موجودی بلیت."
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
          • نرخ نمایش‌داده‌شده مربوط به زمان دریافت از منبع است؛ در صورت نمایش نرخ ذخیره‌شده، تازگی آن را از برچسب بررسی کنید. مبلغ قابل خرید، صندلی و شرایط فروش را فروشنده در زمان صدور تعیین می‌کند.
        </p>
        <p>
          • در مسیرهای برگشت (نجف ← تهران یا نجف ← مشهد) که قیمت آن‌ها در تابلوی اصلی ثبت نمی‌شود، می‌توانید با یک کلیک تاریخ دقیق خود را در چارتر۷۲۴، سپهر۳۶۰، علی‌بابا یا مستربلیط مقایسه کنید.
        </p>
        <p>
          • به دلیل تغییر لحظه‌ای ظرفیت چارترها، همیشه پیش از خرید نهایی، <strong>میزان بار مجاز</strong> (به‌ویژه هنگام حمل کتاب یا وسایل خانواده) و قوانین استرداد را مستقیماً در صفحه فروشنده بررسی کنید.
        </p>
      </div>
    </div>
  );
};
