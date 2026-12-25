import React, { useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Calendar,
  Clock,
  Compass,
  Coins,
  Link2,
  ScrollText,
  Smartphone,
} from 'lucide-react';
import { ACTIVE_ITEMS, CATEGORIES } from '../data/catalog';
import { TodaySummary } from '../components/TodaySummary';
import type { CityId, LoadedDataset, ManualRates } from '../types/data';

interface HomePageProps {
  city: CityId;
  dataset: LoadedDataset;
  manualRates: ManualRates;
  bookmarks: string[];
  recentIds: string[];
  onToggleBookmark: (itemId: string) => void;
  onNavigate: (route: string) => void;
}

const QUICK_ACCESS = [
  {
    id: 'newcomer',
    title: 'تازه وارد عراق شده‌ام',
    subtitle: 'مسیر ۴ مرحله‌ای خانواده و طلاب',
    route: '#/newcomer',
    icon: Compass,
    featured: true,
  },
  {
    id: '1',
    title: 'مبدل ارز',
    subtitle: 'دینار، تومان و دلار',
    route: '#/tool/1',
    icon: Coins,
  },
  {
    id: '2',
    title: 'رجیستری گوشی',
    subtitle: 'برآورد گمرک و مقایسه',
    route: '#/tool/2',
    icon: Smartphone,
  },
  {
    id: '11',
    title: 'تقویم و تعطیلات',
    subtitle: 'ایران، عراق و نجف',
    route: '#/tool/11',
    icon: Calendar,
  },
  {
    id: '18',
    title: 'شهریه و حوزه',
    subtitle: 'دفاتر مراجع و دروس',
    route: '#/tool/18',
    icon: ScrollText,
  },
  {
    id: '46',
    title: 'پیوندکده',
    subtitle: 'پیوندهای رسمی و طلاب',
    route: '#/links/46',
    icon: Link2,
  },
];

export const HomePage: React.FC<HomePageProps> = ({
  city,
  dataset,
  manualRates,
  bookmarks,
  recentIds,
  onToggleBookmark,
  onNavigate,
}) => {
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});

  const bookmarkedItems = ACTIVE_ITEMS.filter((i) => bookmarks.includes(String(i.id)));
  const recentItems = recentIds
    .map((id) => ACTIVE_ITEMS.find((i) => String(i.id) === id))
    .filter((i): i is (typeof ACTIVE_ITEMS)[number] => Boolean(i))
    .slice(0, 6);

  const activeCategories = CATEGORIES.map((cat) => ({
    ...cat,
    items: ACTIVE_ITEMS.filter((i) => i.categoryId === cat.id),
  })).filter((c) => c.items.length > 0);

  return (
    <div className="space-y-7 sm:space-y-8">
      {/* Collapsible Today Summary */}
      <TodaySummary
        city={city}
        dataset={dataset}
        manualRates={manualRates}
        onNavigate={onNavigate}
      />

      {/* Immediate Quick Access */}
      <section aria-labelledby="quick-access-heading">
        <div className="flex items-center justify-between mb-3">
          <h1 id="quick-access-heading" className="text-base sm:text-lg font-bold">
            دسترسی سریع روزانه
          </h1>
          <span className="text-xs text-[#57534E] dark:text-[#A8A29E]">
            بدون نیاز به حساب کاربری
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
          {QUICK_ACCESS.map((qa) => {
            const Icon = qa.icon;
            return (
              <button
                key={qa.id}
                type="button"
                onClick={() => onNavigate(qa.route)}
                className={`text-right p-3.5 sm:p-4 rounded-2xl border transition-colors min-h-[104px] flex flex-col justify-between cursor-pointer ${
                  qa.featured
                    ? 'col-span-2 md:col-span-1 bg-[#0F5C5C] text-white border-[#0F5C5C] hover:bg-[#0D4E4E] dark:bg-[#134E4A] dark:border-[#1E6B65]'
                    : 'bg-white dark:bg-[#171B19] border-[#E7E2D8] dark:border-[#262B29] hover:border-[#0F5C5C] dark:hover:border-[#2DD4BF]'
                }`}
              >
                <Icon
                  className={`w-5 h-5 ${
                    qa.featured ? 'text-white/90' : 'text-[#0F5C5C] dark:text-[#2DD4BF]'
                  }`}
                  aria-hidden="true"
                />
                <div className="mt-3">
                  <div className="text-sm font-bold leading-snug">{qa.title}</div>
                  <div
                    className={`text-xs mt-0.5 ${
                      qa.featured
                        ? 'text-white/80'
                        : 'text-[#57534E] dark:text-[#A8A29E]'
                    }`}
                  >
                    {qa.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Bookmarks & Recents */}
      {(bookmarkedItems.length > 0 || recentItems.length > 0) && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {bookmarkedItems.length > 0 && (
            <div className="rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-4 sm:p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm sm:text-base font-bold flex items-center gap-2">
                  <Bookmark className="w-4 h-4 text-[#0F5C5C] dark:text-[#2DD4BF]" aria-hidden="true" />
                  <span>نشان‌شده‌ها</span>
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('#/bookmarks')}
                  className="text-xs font-medium text-[#0F5C5C] dark:text-[#2DD4BF] hover:underline min-h-[36px] px-1 cursor-pointer"
                >
                  مدیریت همه
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {bookmarkedItems.slice(0, 6).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.route)}
                    className="text-right p-3 rounded-xl border border-[#EFECE5] dark:border-[#252B28] hover:border-[#0F5C5C] dark:hover:border-[#2DD4BF] transition-colors min-h-[56px] cursor-pointer"
                  >
                    <div className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F3EE] line-clamp-1">
                      {item.outcomeTitle}
                    </div>
                    <div className="text-xs text-[#57534E] dark:text-[#A8A29E] mt-0.5 line-clamp-1">
                      {item.title}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {recentItems.length > 0 && (
            <div className="rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-4 sm:p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm sm:text-base font-bold flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#0F5C5C] dark:text-[#2DD4BF]" aria-hidden="true" />
                  <span>آخرین ابزارهای بازشده</span>
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {recentItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.route)}
                    className="text-right p-3 rounded-xl border border-[#EFECE5] dark:border-[#252B28] hover:border-[#0F5C5C] dark:hover:border-[#2DD4BF] transition-colors min-h-[56px] cursor-pointer"
                  >
                    <div className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F3EE] line-clamp-1">
                      {item.outcomeTitle}
                    </div>
                    <div className="text-xs text-[#57534E] dark:text-[#A8A29E] mt-0.5 line-clamp-1">
                      {item.title}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Categories Directory (Only active routes shown on public page — zero dead buttons) */}
      <section aria-labelledby="categories-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="categories-heading" className="text-base sm:text-lg font-bold">
            دسته‌بندی ابزارها، راهنماها و دایرکتوری‌ها
          </h2>
          <span className="text-xs text-[#57534E] dark:text-[#A8A29E]">
            {ACTIVE_ITEMS.length} مسیر فعال آماده استفاده · شهر انتخابی: {city}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {activeCategories.map((cat) => {
            const isExpanded = Boolean(expandedCategories[cat.id]);
            const visibleItems = isExpanded ? cat.items : cat.items.slice(0, 3);
            const hasMore = cat.items.length > 3;

            return (
              <div
                key={cat.id}
                className="rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-4 sm:p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-[#F0ECE4] dark:border-[#232927]">
                    <h3 className="text-sm sm:text-base font-bold text-[#1C1917] dark:text-[#F5F3EE]">
                      {cat.code}. {cat.title}
                    </h3>
                    <span className="text-[11px] text-[#57534E] dark:text-[#A8A29E] shrink-0">
                      {cat.badgeText}
                    </span>
                  </div>

                  <ul className="divide-y divide-[#F3EFE8] dark:divide-[#222826] mt-1">
                    {visibleItems.map((item) => {
                      const isSaved = bookmarks.includes(String(item.id));
                      return (
                        <li key={item.id} className="py-2.5 flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onNavigate(item.route)}
                            className="text-right flex-1 min-h-[44px] group cursor-pointer"
                          >
                            <div className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F3EE] group-hover:text-[#0F5C5C] dark:group-hover:text-[#2DD4BF] transition-colors">
                              {item.outcomeTitle}
                            </div>
                            <div className="text-xs text-[#57534E] dark:text-[#A8A29E] mt-0.5 line-clamp-2">
                              {item.summary}
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleBookmark(String(item.id))}
                            aria-label={isSaved ? 'حذف از نشان‌شده‌ها' : 'افزودن به نشان‌شده‌ها'}
                            className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl shrink-0 cursor-pointer transition-colors ${
                              isSaved
                                ? 'text-[#0F5C5C] dark:text-[#2DD4BF]'
                                : 'text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#F5F3EE]'
                            }`}
                          >
                            <Bookmark
                              className="w-4 h-4"
                              fill={isSaved ? 'currentColor' : 'none'}
                            />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {hasMore && (
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedCategories((prev) => ({ ...prev, [cat.id]: !prev[cat.id] }))
                    }
                    className="mt-2 pt-2.5 border-t border-[#F0ECE4] dark:border-[#232927] min-h-[44px] w-full flex items-center justify-between text-xs font-semibold text-[#0F5C5C] dark:text-[#2DD4BF] hover:underline cursor-pointer"
                  >
                    <span>
                      {isExpanded
                        ? 'نمایش کمتر'
                        : `مشاهده همه (${cat.items.length} مورد)`}
                    </span>
                    <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
