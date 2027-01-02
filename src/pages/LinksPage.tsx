import React, { useState } from 'react';
import { ExternalLink, PenSquare, Search, ShieldCheck } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { RecordMetaLine } from '../components/RecordMetaLine';
import { CITIES } from '../data/catalog';
import { resolveRouteDataInfo, type FeedbackContextTarget } from '../lib/feedback';
import { isSafeHttpUrl, normalizeSearchText } from '../lib/text';
import type { LinksFile } from '../types/data';

interface LinksPageProps {
  itemNumber: 44 | 45 | 46;
  linksData: LinksFile | null;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onNavigate: (route: string) => void;
  onBack: () => void;
  onOpenFeedback?: (target: FeedbackContextTarget) => void;
}

export const LinksPage: React.FC<LinksPageProps> = ({
  itemNumber,
  linksData,
  isBookmarked,
  onToggleBookmark,
  onNavigate,
  onBack,
  onOpenFeedback,
}) => {
  const [cityFilter, setCityFilter] = useState<string>('همه');
  const [searchText, setSearchText] = useState('');
  const routeKey = `#/links/${itemNumber}`;
  const routeInfo = resolveRouteDataInfo(routeKey);

  const groupMap: Record<44 | 45 | 46, 'community' | 'hawza' | 'official'> = {
    44: 'community',
    45: 'hawza',
    46: 'official',
  };

  const titles: Record<44 | 45 | 46, { title: string; subtitle: string }> = {
    44: {
      title: 'پیوندکده گروه‌ها و کانال‌های ایرانیان عراق',
      subtitle: 'دسته‌بندی بر اساس شهر و موضوع؛ امکان بازکردن HTTP/HTTPS تضمین اعتبار یا امنیت کانال نیست. پیش از عضویت، هویت مدیر و شرایط انتشار را بررسی کنید.',
    },
    45: {
      title: 'پیوندکده تخصصی طلاب نجف',
      subtitle: 'دسترسی مستقیم به پایگاه‌های دفاتر مراجع، عتبات، مدارس و خدمات طلاب.',
    },
    46: {
      title: 'پیوندهای رسمی ایران و عراق؛ راهنمای تشخیص فیشینگ',
      subtitle: 'پیش از ورود اطلاعات گذرنامه یا کنسولی، حتماً نشانی دامنه رسمی را بررسی کنید.',
    },
  };

  const activeGroup = groupMap[itemNumber];
  const q = normalizeSearchText(searchText);
  const links = (linksData?.links ?? []).filter((l) => {
    if (l.group !== activeGroup) return false;
    if (cityFilter !== 'همه' && l.city !== cityFilter && !l.city.includes('سراسر')) return false;
    if (q) {
      const hay = normalizeSearchText(`${l.title} ${l.description} ${l.topic} ${l.city} ${l.sourceUrl}`);
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title={titles[itemNumber].title}
        subtitle={titles[itemNumber].subtitle}
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(
            [
              { id: 46, label: '۴۶. پرتال رسمی (ضدفیشینگ)' },
              { id: 45, label: '۴۵. پیوندکده طلاب نجف' },
              { id: 44, label: '۴۴. گروه‌ها و کانال‌ها' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(`#/links/${tab.id}`)}
              className={`min-h-[44px] px-3.5 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                itemNumber === tab.id
                  ? 'bg-[var(--ink)] text-[var(--paper)] border border-[var(--ink)] shadow-[var(--sh-sm)] jk-press'
                  : 'bg-[var(--surface)] border border-[var(--edge)] text-[var(--ink)] jk-press'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-4 h-4 text-[var(--ink-3)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="جست‌وجو در پیوندها..."
              className="w-full min-h-[44px] pr-9 pl-3 rounded-xl jk-field text-sm"
            />
          </div>
          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            aria-label="فیلتر شهر"
            className="min-h-[44px] px-3 rounded-xl jk-field text-sm cursor-pointer"
          >
            <option value="همه">همه شهرها</option>
            {CITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {links.map((link) => {
          const validUrl = isSafeHttpUrl(link.sourceUrl);
          return (
            <article
              key={link.id}
              className="jk-card p-4 sm:p-5 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="text-xs text-[var(--ink-2)]">
                  {link.topic} · {link.city}
                </div>
                <h2 className="text-base font-bold">{link.title}</h2>
                <p className="text-xs sm:text-sm text-[#44403C] dark:text-[#D6D3D1]">
                  {link.description}
                </p>
                <RecordMetaLine record={link} compact />
              </div>

              <div className="pt-2 border-t border-[var(--line-soft)] flex flex-wrap items-center justify-between gap-2">
                {validUrl ? (
                  <a
                    href={link.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-4 rounded-xl bg-[var(--ink)] text-[var(--paper)] border border-[var(--ink)] shadow-[var(--sh-sm)] jk-press text-xs font-semibold inline-flex items-center gap-2"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span className="ltr-inline">
                      {(() => {
                        const parsed = new URL(link.sourceUrl);
                        if (parsed.hostname === 't.me' || parsed.hostname === 'telegram.me') {
                          return `${parsed.hostname}${parsed.pathname.replace(/\/$/, '')}`;
                        }
                        return parsed.hostname;
                      })()}
                    </span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <span className="text-xs text-[#78716C] dark:text-[#9CA3AF]">
                    نشانی رسمی این مورد پس از راستی‌آزمایی نهایی فعال می‌شود.
                  </span>
                )}

                {onOpenFeedback && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenFeedback({
                        route: routeKey,
                        sectionTitle: routeInfo.sectionTitle,
                        itemTitle: link.title,
                        itemId: link.id,
                        dataFile: routeInfo.dataFile,
                        defaultKind: 'broken_link',
                      })
                    }
                    className="min-h-[38px] px-2.5 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:text-[var(--ink)] text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <PenSquare className="w-3.5 h-3.5" />
                    <span>گزارش لینک / اصلاح</span>
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {itemNumber === 46 && (linksData?.emergencyNumbers?.length ?? 0) > 0 && (
        <section className="jk-card p-4 sm:p-5 space-y-2">
          <h2 className="text-base font-bold">شماره‌های ضروری</h2>
          {linksData?.emergencyNumbers.map((emg) => (
            <div key={emg.id} className="text-sm space-y-1">
              <div className="font-semibold">{emg.title}</div>
              <RecordMetaLine record={emg} />
            </div>
          ))}
        </section>
      )}
    </div>
  );
};
