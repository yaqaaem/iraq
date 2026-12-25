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
        title="شکارچی هوشمند بلیط‌های لحظه آخری نجف"
        subtitle="مقایسه خودکار نرخ روز پروازهای تهران↔نجف و مشهد↔نجف با میانگین عادی بازار برای استفاده طلاب و زائران"
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      <FlightDealsStrip iqdToman={iqdToman} compact={false} />

      <div className="jk-card p-5 space-y-2 text-xs text-[var(--ink-2)] leading-6">
        <div className="flex items-center gap-2 text-sm font-black text-[var(--ink)]">
          <Info className="w-4 h-4" />
          <span>چگونه رنگ سبز و زرد تشخیص داده می‌شود؟</span>
        </div>
        <p>
          • <strong className="text-emerald-700 dark:text-emerald-400">کارت سبز (فرصت ویژه طلاب):</strong> وقتی قیمت کشف‌شده حداقل <strong>۱۲٪ پایین‌تر</strong> از میانگین عادی روزانه آن مسیر باشد.
        </p>
        <p>
          • <strong className="text-amber-700 dark:text-amber-400">کارت زرد (تخفیف مناسب):</strong> وقتی قیمت بین <strong>۴٪ تا ۱۲٪ پایین‌تر</strong> از نرخ عادی روز باشد.
        </p>
        <p>
          • به دلیل تغییر لحظه‌ای ظرفیت چارترها، همیشه پیش از خرید نهایی قیمت و بار مجاز (به‌ویژه برای کتاب‌های طلاب) را مستقیماً در سایت فروشنده بررسی کنید.
        </p>
      </div>
    </div>
  );
};
