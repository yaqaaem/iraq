import React from 'react';
import { ArrowLeft, Bookmark, Trash2 } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { ACTIVE_ITEMS, CATEGORIES } from '../data/catalog';
import { getCategoryTheme, getItemIcon } from '../lib/catTheme';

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
    <div className="space-y-6">
      <PageHeader
        title="نشان‌شده‌های شما"
        subtitle="ابزارها و راهنماهایی که برای دسترسی سریع‌تر پین کرده‌اید (ذخیره‌سازی محلی در همین مرورگر)."
        onBack={onBack}
      />

      {savedItems.length === 0 ? (
        <div className="jk-card-flat border-dashed p-8 text-center space-y-3">
          <Bookmark className="size-8 mx-auto text-[var(--ink-3)]" aria-hidden="true" />
          <p className="text-[15px] font-black text-[var(--ink)]">هنوز ابزاری نشان نکرده‌اید</p>
          <p className="text-[13.5px] text-[var(--ink-2)] max-w-md mx-auto">
            روی آیکون نشان کنار هر ابزار یا راهنما کلیک کنید تا همیشه در این صفحه و منوی کناری در دسترس باشد.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('#/')}
            className="jk-btn jk-btn-yellow mt-1"
          >
            <span>بازگشت به داشبورد</span>
            <ArrowLeft className="size-4" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {savedItems.map((item) => {
            const theme = getCategoryTheme(item.categoryId);
            const Icon = getItemIcon(item.id, item.categoryId);
            const cat = CATEGORIES.find((c) => c.id === item.categoryId);
            return (
              <div
                key={item.id}
                data-cat={theme.catKey}
                className="jk-card jk-press group p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() => onNavigate(item.route)}
                    className="flex items-start gap-3 text-right flex-1 min-w-0 cursor-pointer"
                  >
                    <span
                      data-cat={theme.catKey}
                      aria-hidden="true"
                      className="flex size-10 shrink-0 items-center justify-center rounded-[6px] border-2 border-[var(--edge-strong)] bg-[var(--cat)] text-[#111] transition-transform group-hover:rotate-[-6deg]"
                    >
                      <Icon className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[14.5px] font-black text-[var(--ink)] leading-snug">
                        {item.outcomeTitle}
                      </div>
                      <div className="text-[12.5px] text-[var(--ink-2)] mt-1 line-clamp-2">
                        {item.summary}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleBookmark(String(item.id))}
                    aria-label={`حذف ${item.title} از نشان‌شده‌ها`}
                    className="flex size-9 shrink-0 items-center justify-center rounded-md text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between border-t border-[var(--line-soft)] pt-2.5 text-[11.5px] font-bold text-[var(--ink-3)]">
                  <span>{cat?.shortTitle}</span>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.route)}
                    className="inline-flex items-center gap-1 text-[var(--ink)] hover:underline cursor-pointer"
                  >
                    <span>باز کردن</span>
                    <ArrowLeft className="size-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
