import React from 'react';
import { ArrowLeft, Bookmark, Compass, HeartHandshake, LayoutGrid } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { ACTIVE_ITEMS, CATEGORIES } from '../data/catalog';
import { getItemIcon } from '../lib/catTheme';
import { toCleanPath } from '../lib/router';
import { formatFaNumber } from '../lib/text';

interface CategoryHubPageProps {
  mode: 'category' | 'tools-hub' | 'community-hub';
  categoryId?: string;
  bookmarks: string[];
  onToggleBookmark: (id: string) => void;
  onNavigate: (route: string) => void;
  onBack: () => void;
}

export const CategoryHubPage: React.FC<CategoryHubPageProps> = ({
  mode,
  categoryId,
  bookmarks,
  onToggleBookmark,
  onNavigate,
  onBack,
}) => {
  const category = categoryId ? CATEGORIES.find((c) => c.id === categoryId) : null;

  const items =
    mode === 'category' && category
      ? ACTIVE_ITEMS.filter((i) => i.categoryId === category.id)
      : mode === 'community-hub'
        ? ACTIVE_ITEMS.filter((i) => i.route.startsWith('#/community/') || i.categoryId === 'cat-09')
        : ACTIVE_ITEMS.filter((i) => i.route.startsWith('#/tool/'));

  const title =
    mode === 'category' && category
      ? `${category.title} — ابزارها و راهنماها`
      : mode === 'community-hub'
        ? 'شبکه جامعه، هم‌سفری رایگان و همیاری ایرانیان عراق'
        : 'فهرست کامل ابزارها و محاسبه‌گرهای عراقیار';

  const subtitle =
    mode === 'category' && category
      ? `مجموعه ${formatFaNumber(items.length)} خدمت و ابزار تخصصی در محور «${category.title}» برای ایرانیان مقیم عراق و طلاب نجف.`
      : mode === 'community-hub'
        ? 'هم‌سفری رایگان عتبات و مرزها، درخواست مترجم، نیازمندی‌ها، دیوار مهربانی، اعلامیه‌های طلاب و کانال‌های معتبر ایرانیان عراق.'
        : `دسترسی یکجا به ${formatFaNumber(items.length)} ابزار محاسباتی، آفلاین و کاربردی برای زندگی، تحصیل و سفر در عراق.`;

  return (
    <div className="space-y-6">
      <PageHeader title={title} subtitle={subtitle} onBack={onBack} />

      {mode === 'community-hub' && (
        <section className="jk-card p-5 border-[var(--accent)]/40 bg-[var(--accent-soft)]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--accent)]">
              <HeartHandshake className="size-4" aria-hidden="true" />
              <span>سرویس ویژه همیاری</span>
            </div>
            <h2 className="text-[16px] font-extrabold text-[var(--ink)]">
              هم‌سفری رایگان عتبات (نجف، کربلا، کاظمین، سامرا) و مرزها
            </h2>
            <p className="text-xs text-[var(--ink-2)] leading-relaxed">
              اشتراک رایگان صندلی خالی بین زائران و ایرانیان مقیم در مسیر شهرهای زیارتی و مرزهای مهران، شلمچه، چذابه (اهواز) و خسروی.
            </p>
          </div>
          <a
            href="/community/free-carpool/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/community/ziyarat');
            }}
            className="jk-btn jk-btn-primary h-10 px-4 text-xs shrink-0"
          >
            <span>ورود به هم‌سفری رایگان</span>
            <ArrowLeft className="size-3.5" aria-hidden="true" />
          </a>
        </section>
      )}

      <section aria-label="فهرست خدمات" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {items.map((item) => {
          const Icon = getItemIcon(item.id, item.categoryId);
          const isSaved = bookmarks.includes(String(item.id));
          const href = toCleanPath(item.route);
          return (
            <div
              key={item.id}
              className="jk-card p-4 flex flex-col justify-between gap-3 hover:border-[var(--accent)]/45 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <a
                  href={href}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(item.route);
                  }}
                  className="flex items-start gap-2.5 text-right flex-1 min-w-0 group"
                >
                  <span className="iy-icon-badge size-9 shrink-0 mt-0.5" aria-hidden="true">
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-[14px] font-bold text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors leading-snug">
                      {item.title}
                    </h2>
                    <p className="mt-1 text-[12px] text-[var(--ink-2)] leading-relaxed line-clamp-2">
                      {item.summary}
                    </p>
                  </div>
                </a>
                <button
                  type="button"
                  onClick={() => onToggleBookmark(String(item.id))}
                  aria-label={isSaved ? 'حذف از نشان‌شده‌ها' : 'افزودن به نشان‌شده‌ها'}
                  className={`flex size-8 shrink-0 items-center justify-center rounded-[var(--r-sm)] cursor-pointer ${
                    isSaved
                      ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'text-[var(--ink-3)] hover:bg-[var(--hover)] hover:text-[var(--ink)]'
                  }`}
                >
                  <Bookmark className="size-4" strokeWidth={1.75} fill={isSaved ? 'currentColor' : 'none'} />
                </button>
              </div>
              <div className="pt-2 border-t border-[var(--line-soft)] flex items-center justify-between text-[11.5px]">
                <a
                  href={href}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(item.route);
                  }}
                  className="inline-flex items-center gap-1 font-bold text-[var(--accent)] hover:underline"
                >
                  <span>باز کردن خدمت</span>
                  <ArrowLeft className="size-3" aria-hidden="true" />
                </a>
                {item.cities && item.cities.length > 0 && (
                  <span className="text-[var(--ink-3)] truncate max-w-[160px]">{item.cities.slice(0, 3).join(' · ')}</span>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* Related thematic category clusters for clean internal linking */}
      <section aria-label="سایر محورهای عراقیار" className="jk-card-flat p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2 text-[13.5px] font-bold text-[var(--ink)]">
          <LayoutGrid className="size-4 text-[var(--accent)]" aria-hidden="true" />
          <span>سایر محورهای موضوعی عراقیار</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.filter((c) => c.id !== categoryId).map((cat) => {
            const href = toCleanPath(`#/category/${cat.id}`);
            return (
              <a
                key={cat.id}
                href={href}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(`#/category/${cat.id}`);
                }}
                className="rounded-[var(--r-sm)] border border-[var(--edge)] bg-[var(--surface)] px-3 py-1.5 text-[12px] font-semibold text-[var(--ink-2)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
              >
                {cat.shortTitle}
              </a>
            );
          })}
          <a
            href="/dossiers/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/dossiers');
            }}
            className="inline-flex items-center gap-1 rounded-[var(--r-sm)] border border-[var(--accent)]/35 bg-[var(--accent-soft)]/50 px-3 py-1.5 text-[12px] font-bold text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-fg)] transition-colors"
          >
            <Compass className="size-3.5" aria-hidden="true" />
            <span>آرشیو ۷۳ پرونده مستند</span>
          </a>
        </div>
      </section>
    </div>
  );
};
