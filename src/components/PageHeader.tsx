import React from 'react';
import { ArrowRight, Bookmark } from 'lucide-react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  itemId?: string;
  isBookmarked?: boolean;
  onToggleBookmark?: () => void;
  onBack: () => void;
  actions?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  isBookmarked,
  onToggleBookmark,
  onBack,
  actions,
}) => {
  return (
    <div className="mb-6 pb-4 border-b border-[var(--edge)]">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 no-print">
        <button
          type="button"
          onClick={onBack}
          className="jk-btn !min-h-[38px] !px-3"
        >
          <ArrowRight className="size-4" aria-hidden="true" />
          <span>بازگشت</span>
        </button>

        <div className="flex items-center gap-2">
          {actions}
          {onToggleBookmark && (
            <button
              type="button"
              onClick={onToggleBookmark}
              className={`jk-btn !min-h-[38px] !px-3 ${
                isBookmarked ? 'jk-btn-yellow' : ''
              }`}
            >
              <Bookmark className="size-4" fill={isBookmarked ? 'currentColor' : 'none'} />
              <span>{isBookmarked ? 'نشان‌شده' : 'نشان‌کردن'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-[22px] sm:text-[26px] leading-tight font-black tracking-tight text-[var(--ink)] text-balance">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-1.5 text-[13.5px] sm:text-[14px] font-medium text-[var(--ink-2)] max-w-3xl leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
