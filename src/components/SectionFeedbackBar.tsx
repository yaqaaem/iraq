import React from 'react';
import { Lightbulb, PenSquare, RefreshCw } from 'lucide-react';
import { resolveRouteDataInfo, type FeedbackContextTarget } from '../lib/feedback';

interface SectionFeedbackBarProps {
  route: string;
  sectionTitle: string;
  onOpenFeedback: (target: FeedbackContextTarget) => void;
  onReloadData?: () => void;
  reloadingData?: boolean;
}

export const SectionFeedbackBar: React.FC<SectionFeedbackBarProps> = ({
  route,
  sectionTitle,
  onOpenFeedback,
  onReloadData,
  reloadingData,
}) => {
  const info = resolveRouteDataInfo(route, sectionTitle);

  return (
    <section
      aria-label="اصلاح محتوا و پیشنهاد بهبود این بخش"
      className="no-print mt-10 rounded-[var(--r-lg)] border border-[var(--edge)] bg-[var(--paper-2)] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
    >
      <div className="space-y-1 min-w-0">
        <div className="text-sm font-black text-[var(--ink)]">
          اطلاعات این بخش دقیق نبود یا تغییر کرده است؟
        </div>
        <p className="text-xs text-[var(--ink-2)] leading-relaxed">
          محتوای عراقیار به‌طور مداوم در شاخه داده به‌روزرسانی می‌شود. اصلاحیه خود را برای بخش «{info.sectionTitle}»
          {' '}
          (<span className="ltr-inline font-mono text-[11px]">{info.dataFile}</span>) ثبت کنید یا قابلیت جدید پیشنهاد دهید.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() =>
            onOpenFeedback({
              route,
              sectionTitle: info.sectionTitle,
              dataFile: info.dataFile,
              defaultKind: 'content_correction',
            })
          }
          className="jk-btn jk-btn-primary !min-h-[40px] !px-3.5 !text-xs whitespace-nowrap"
        >
          <PenSquare className="size-3.5" aria-hidden="true" />
          <span>اصلاح محتوای این بخش</span>
        </button>

        <button
          type="button"
          onClick={() =>
            onOpenFeedback({
              route,
              sectionTitle: info.sectionTitle,
              dataFile: info.dataFile,
              defaultKind: 'new_section',
            })
          }
          className="jk-btn !min-h-[40px] !px-3.5 !text-xs whitespace-nowrap"
        >
          <Lightbulb className="size-3.5" aria-hidden="true" />
          <span>پیشنهاد بخش جدید</span>
        </button>

        {onReloadData && (
          <button
            type="button"
            onClick={onReloadData}
            disabled={reloadingData}
            title="بارگذاری مجدد فایل‌های JSON از سرور بدون کش"
            className="jk-btn !min-h-[40px] !px-3 !text-xs whitespace-nowrap"
          >
            <RefreshCw
              className={`size-3.5 ${reloadingData ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>بازخوانی داده‌ها</span>
          </button>
        )}
      </div>
    </section>
  );
};
