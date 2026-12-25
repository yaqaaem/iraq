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
    <div className="mb-5 sm:mb-6 pb-4 border-b border-[#E7E2D8] dark:border-[#262B29]">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 no-print">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-3 -mr-2 rounded-xl text-sm font-medium text-[#0F5C5C] dark:text-[#2DD4BF] hover:bg-[#EFECE5] dark:hover:bg-[#1F2422] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
          <span>بازگشت</span>
        </button>

        <div className="flex items-center gap-2">
          {actions}
          {onToggleBookmark && (
            <button
              type="button"
              onClick={onToggleBookmark}
              className={`min-h-[44px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                isBookmarked
                  ? 'border-[#0F5C5C] bg-[#0F5C5C] text-white dark:border-[#2DD4BF] dark:bg-[#2DD4BF] dark:text-[#0B1716]'
                  : 'border-[#DDD6C8] dark:border-[#2C3330] bg-white dark:bg-[#171B19] text-[#44403C] dark:text-[#D6D3D1] hover:border-[#0F5C5C]'
              }`}
            >
              <Bookmark className="w-4 h-4" fill={isBookmarked ? 'currentColor' : 'none'} />
              <span>{isBookmarked ? 'نشان‌شده' : 'نشان‌کردن'}</span>
            </button>
          )}
        </div>
      </div>

      <h1 className="text-xl sm:text-2xl font-bold text-[#1C1917] dark:text-[#F5F3EE] text-balance">
        {title}
      </h1>
      {subtitle && (
        <p className="mt-1.5 text-sm text-[#57534E] dark:text-[#A8A29E] max-w-3xl">
          {subtitle}
        </p>
      )}
    </div>
  );
};
