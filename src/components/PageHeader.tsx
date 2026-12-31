import React, { useState } from 'react';
import { ArrowRight, Bookmark, Check, Share2 } from 'lucide-react';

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
  const [linkCopied, setLinkCopied] = useState(false);

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 1800);
    } catch {
      // ignore clipboard restriction
    }
  };

  return (
    <div className="mb-6 pb-4 border-b border-[var(--edge)]">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5 no-print">
        <button
          type="button"
          onClick={onBack}
          className="jk-btn !min-h-[36px] !px-3 !text-xs"
        >
          <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>بازگشت</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {actions}
          <button
            type="button"
            onClick={handleCopyShareLink}
            title="کپی نشانی مستقیم این صفحه"
            className="jk-btn !min-h-[36px] !px-3 !text-xs"
          >
            {linkCopied ? (
              <Check className="size-4 text-[var(--success)]" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Share2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>{linkCopied ? 'لینک کپی شد' : 'اشتراک‌گذاری'}</span>
          </button>
          {onToggleBookmark && (
            <button
              type="button"
              onClick={onToggleBookmark}
              className={`jk-btn !min-h-[36px] !px-3 !text-xs ${
                isBookmarked ? 'jk-btn-mint' : ''
              }`}
            >
              <Bookmark className="size-4" strokeWidth={1.75} fill={isBookmarked ? 'currentColor' : 'none'} />
              <span>{isBookmarked ? 'نشان‌شده' : 'نشان‌کردن'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-[22px] sm:text-[26px] leading-tight font-extrabold tracking-tight text-[var(--ink)] text-balance">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-1.5 text-[13.5px] sm:text-[14px] font-normal text-[var(--ink-2)] max-w-3xl leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
