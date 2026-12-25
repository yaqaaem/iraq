import React from 'react';
import { Bookmark, Trash2 } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { ACTIVE_ITEMS } from '../data/catalog';

interface BookmarksPageProps {
  bookmarks: string[];
  onToggleBookmark: (id: string) => void;
  onNavigate: (route: string) => void;
  onBack: () => void;
}

export const BookmarksPage: React.FC<BookmarksPageProps> = ({
  bookmarks,
  onToggleBookmark,
  onNavigate,
  onBack,
}) => {
  const savedItems = ACTIVE_ITEMS.filter((item) => bookmarks.includes(String(item.id)));

  return (
    <div className="space-y-5">
      <PageHeader
        title="نشان‌شده‌ها"
        subtitle="ابزارها و راهنماهایی که برای دسترسی سریع‌تر ذخیره کرده‌اید (ذخیره‌سازی محلی روی مرورگر)."
        onBack={onBack}
      />

      {savedItems.length === 0 ? (
        <div className="rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-6 text-center space-y-3">
          <Bookmark className="w-7 h-7 mx-auto text-[#78716C]" aria-hidden="true" />
          <p className="text-sm text-[#57534E] dark:text-[#A8A29E]">
            هنوز موردی نشان نکرده‌اید. روی آیکون نشان در کنار هر ابزار یا راهنما کلیک کنید تا اینجا نمایش داده شود.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('#/')}
            className="min-h-[44px] px-5 rounded-xl bg-[#0F5C5C] text-white dark:bg-[#2DD4BF] dark:text-[#0B1716] text-xs font-semibold cursor-pointer"
          >
            بازگشت به خانه
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {savedItems.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-4 flex items-start justify-between gap-2"
            >
              <button
                type="button"
                onClick={() => onNavigate(item.route)}
                className="text-right flex-1 cursor-pointer"
              >
                <div className="text-sm font-bold text-[#1C1917] dark:text-[#F5F3EE] hover:text-[#0F5C5C] dark:hover:text-[#2DD4BF]">
                  {item.outcomeTitle}
                </div>
                <div className="text-xs text-[#57534E] dark:text-[#A8A29E] mt-1">
                  {item.summary}
                </div>
              </button>
              <button
                type="button"
                onClick={() => onToggleBookmark(String(item.id))}
                aria-label={`حذف ${item.title} از نشان‌شده‌ها`}
                className="min-h-[44px] min-w-[44px] rounded-xl text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 inline-flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
