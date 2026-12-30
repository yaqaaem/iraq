import React, { useMemo } from 'react';
import { ArrowLeft, BarChart3, Flame, RefreshCw } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { ACTIVE_ITEMS, CATEGORIES } from '../data/catalog';
import { getCategoryTheme, getItemIcon } from '../lib/catTheme';
import { formatFaNumber } from '../lib/text';

interface PopularToolsPageProps {
  clickStats: Record<string, number>;
  onRefreshStats: () => void;
  onNavigate: (route: string) => void;
  onBack: () => void;
}

export const PopularToolsPage: React.FC<PopularToolsPageProps> = ({
  clickStats,
  onRefreshStats,
  onNavigate,
  onBack,
}) => {
  const ranked = useMemo(() => {
    return ACTIVE_ITEMS.map((item) => ({
      item,
      clicks: clickStats[String(item.id)] ?? 0,
      cat: CATEGORIES.find((c) => c.id === item.categoryId),
      theme: getCategoryTheme(item.categoryId),
    })).sort((a, b) => {
      if (b.clicks !== a.clicks) return b.clicks - a.clicks;
      return a.item.id - b.item.id;
    });
  }, [clickStats]);

  const totalClicks = ranked.reduce((s, r) => s + r.clicks, 0);
  const maxClicks = Math.max(1, ranked[0]?.clicks ?? 1);

  return (
    <div className="space-y-5">
      <PageHeader
        title="بیشترین درخواست‌ها و آمار کلیک ابزارها"
        subtitle="فهرست زنده پرکلیک‌ترین ابزارها و بخش‌های عراقیار بر اساس استفاده واقعی کاربران"
        onBack={onBack}
      />

      <div className="jk-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-lg border-2 border-[var(--edge-strong)] bg-[var(--yellow)] text-[#111]">
            <Flame className="w-5 h-5" />
          </span>
          <div>
            <div className="text-sm font-black text-[var(--ink)]">
              {totalClicks > 0
                ? `مجموع کلیک‌های ثبت‌شده: ${formatFaNumber(totalClicks)} کلیک روی ${formatFaNumber(ACTIVE_ITEMS.length)} ابزار فعال`
                : `${formatFaNumber(ACTIVE_ITEMS.length)} ابزار فعال (آمار کلیک تازه آغاز شده است)`}
            </div>
            <p className="text-xs text-[var(--ink-2)]">
              {totalClicks > 0
                ? 'بازدید ابزارها به‌صورت ناشناس و تجمیعی (بدون ذخیره هویت فردی) ثبت و رتبه‌بندی می‌شود.'
                : 'با استفاده کاربران از ابزارها، رتبه‌بندی ناشناس و تجمیعی به‌صورت خودکار در این فهرست شکل می‌گیرد.'}
            </p>
          </div>
        </div>
        <button type="button" onClick={onRefreshStats} className="jk-btn !min-h-[36px] !text-xs">
          <RefreshCw className="w-3.5 h-3.5" />
          <span>به‌روزرسانی آمار</span>
        </button>
      </div>

      <div className="jk-card overflow-hidden">
        <div className="border-b border-[var(--edge)] bg-[var(--paper-2)] px-4 py-3 flex items-center justify-between text-xs font-extrabold text-[var(--ink-2)]">
          <span className="flex items-center gap-1.5">
            <BarChart3 className="w-4 h-4" />
            <span>رده‌بندی همه ابزارها بر اساس تعداد کلیک</span>
          </span>
          <span>تعداد کلیک</span>
        </div>

        <ol className="divide-y divide-[var(--line-soft)]">
          {ranked.map((entry, idx) => {
            const Icon = getItemIcon(entry.item.id, entry.item.categoryId);
            const pct = totalClicks > 0 ? Math.max(4, Math.round((entry.clicks / maxClicks) * 100)) : 0;

            return (
              <li key={entry.item.id} data-cat={entry.theme.catKey}>
                <button
                  type="button"
                  onClick={() => onNavigate(entry.item.route)}
                  className="group w-full flex items-center gap-3 px-4 py-3 text-right hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
                >
                  <span className="w-8 shrink-0 font-mono text-base font-black text-[var(--ink-3)] tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>

                  <span
                    data-cat={entry.theme.catKey}
                    className="flex size-8 shrink-0 items-center justify-center rounded-[5px] border-2 border-[var(--edge-strong)] bg-[var(--cat)] text-[#111]"
                  >
                    <Icon className="w-4 h-4" />
                  </span>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-xs sm:text-sm font-black text-[var(--ink)]">
                        {entry.item.outcomeTitle}
                      </span>
                      <span className="hidden sm:inline-block rounded border border-[var(--edge)] bg-[var(--paper-2)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--ink-3)] shrink-0">
                        {entry.cat?.shortTitle}
                      </span>
                    </div>
                    {entry.clicks > 0 && (
                      <div className="h-1.5 w-full max-w-md rounded-full bg-[var(--paper-2)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--ink)] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="rounded-md border border-[var(--edge)] bg-[var(--paper-2)] px-2.5 py-1 font-mono text-xs font-black text-[var(--ink)] tabular-nums">
                      {formatFaNumber(entry.clicks)}
                    </span>
                    <ArrowLeft className="w-4 h-4 text-[var(--ink-3)] group-hover:-translate-x-1 transition-transform" />
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
};
