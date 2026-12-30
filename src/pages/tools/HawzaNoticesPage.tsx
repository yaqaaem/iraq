import React, { useState } from 'react';
import { PenSquare } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { RecordMetaLine } from '../../components/RecordMetaLine';
import { resolveRouteDataInfo, type FeedbackContextTarget } from '../../lib/feedback';
import { formatIsoDateFa, getEffectiveStatus } from '../../lib/text';
import type { LoadedDataset } from '../../types/data';

interface HawzaNoticesPageProps {
  toolId: 17 | 18 | 19;
  dataset: LoadedDataset;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onNavigate: (route: string) => void;
  onBack: () => void;
  onOpenFeedback?: (target: FeedbackContextTarget) => void;
}

export const HawzaNoticesPage: React.FC<HawzaNoticesPageProps> = ({
  toolId,
  dataset,
  isBookmarked,
  onToggleBookmark,
  onNavigate,
  onBack,
  onOpenFeedback,
}) => {
  const [entityFilter, setEntityFilter] = useState<'all' | 'teacher' | 'school' | 'office'>('all');
  const [showExpired, setShowExpired] = useState(false);
  const routeKey = `#/tool/${toolId}`;
  const routeInfo = resolveRouteDataInfo(routeKey);

  const tabs: { id: 17 | 18 | 19; label: string }[] = [
    { id: 17, label: '۱۷. وضعیت دروس نجف' },
    { id: 18, label: '۱۸. تابلوی شهریه دفاتر' },
    { id: 19, label: '۱۹. خبرخوان اطلاعیه‌های طلاب' },
  ];

  const titles: Record<17 | 18 | 19, { title: string; subtitle: string }> = {
    17: {
      title: 'تابلوی وضعیت دروس و حوزه علمیه نجف اشرف',
      subtitle:
        'تفکیک وضعیت بر اساس استاد، مدرسه و دفتر همراه با منبع و زمان آخرین بررسی. نبود اطلاعیه به معنای دایر بودن قطعی درس نیست.',
    },
    18: {
      title: 'تابلوی پرداخت شهریه دفاتر مراجع',
      subtitle:
        'نمایش شروع، پایان و بازه اعلامی هر دفتر به همراه پیوند منبع و تاریخ بررسی.',
    },
    19: {
      title: 'خبرخوان فشرده اطلاعیه‌های طلاب و سفر',
      subtitle:
        'فقط اطلاعیه‌های مهم شهریه، تعطیلی دروس، امتحانات، ثبت‌نام و وضعیت مرزها با منبع و تاریخ بررسی. برای اطمینان از وضعیت لحظه‌ای، کانال رسمی دفتر یا مدرسه را نیز چک کنید.',
    },
  };

  const lessons = (dataset.notices?.lessonStatuses ?? []).filter((item) => {
    if (entityFilter !== 'all' && item.entityType !== entityFilter) return false;
    const eff = getEffectiveStatus(item.status, item.validUntil);
    if (!showExpired && eff === 'expired') return false;
    return true;
  });

  const notices = (dataset.notices?.notices ?? []).filter((item) => {
    if (entityFilter !== 'all' && item.entityType !== entityFilter) return false;
    const eff = getEffectiveStatus(item.status, item.validUntil);
    if (!showExpired && eff === 'expired') return false;
    return true;
  });

  const lessonStateLabel = {
    active: 'دایر',
    closed: 'تعطیل',
    unknown: 'نامشخص (نیازمند تایید)',
  };

  const lessonStateColor = {
    active: 'text-emerald-700 dark:text-emerald-400',
    closed: 'text-rose-700 dark:text-rose-400',
    unknown: 'text-amber-700 dark:text-amber-400',
  };

  const entityTypeFa = {
    teacher: 'استاد',
    school: 'مدرسه علمیه',
    office: 'دفتر',
  };

  const noticeCatFa: Record<'shahriyeh' | 'holiday' | 'exams' | 'registration' | 'travel', string> = {
    shahriyeh: 'شهریه',
    holiday: 'تعطیلی',
    exams: 'امتحانات',
    registration: 'ثبت‌نام',
    travel: 'مرز و سفر',
  };

  return (
    <div>
      <PageHeader
        title={titles[toolId].title}
        subtitle={titles[toolId].subtitle}
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-5">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onNavigate(`#/tool/${tab.id}`)}
            className={`min-h-[44px] px-3.5 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              toolId === tab.id
                ? 'bg-[var(--ink)] text-[var(--paper)] border border-[var(--ink)] shadow-[var(--sh-sm)] jk-press'
                : 'bg-[var(--surface)] border border-[var(--edge)] text-[var(--ink)] jk-press'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Filter bar for 17 & 19 */}
      {(toolId === 17 || toolId === 19) && (
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'همه' },
                { id: 'teacher', label: 'استاد' },
                { id: 'school', label: 'مدرسه' },
                { id: 'office', label: 'دفتر' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setEntityFilter(f.id)}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-medium cursor-pointer ${
                  entityFilter === f.id
                    ? 'bg-[var(--ink)] text-[var(--paper)] border border-[var(--ink)] shadow-[var(--sh-sm)] jk-press'
                    : 'bg-[var(--surface)] border border-[var(--edge)] text-[var(--ink)] jk-press'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <label className="min-h-[40px] inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={showExpired}
              onChange={(e) => setShowExpired(e.target.checked)}
              className="w-4 h-4 accent-[var(--ink)]"
            />
            <span>نمایش گزارش‌ها و اطلاعیه‌های منقضی (با تاریخ صریح)</span>
          </label>
        </div>
      )}

      {/* TOOL 17 */}
      {toolId === 17 && (
        <div className="space-y-3">
          {lessons.length === 0 ? (
            <div className="jk-card p-5 text-sm text-[var(--ink-2)]">
              گزارش فعالی برای این فیلتر ثبت نشده است. نبود اطلاعیه به معنای دایر بودن قطعی دروس نیست.
            </div>
          ) : (
            lessons.map((item) => {
              const eff = getEffectiveStatus(item.status, item.validUntil);
              return (
                <article
                  key={item.id}
                  className="jk-card p-4 sm:p-5 space-y-2"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-base font-bold">{item.title}</h2>
                    <span className={`text-sm font-bold ${lessonStateColor[item.lessonState]}`}>
                      وضعیت: {eff === 'expired' ? 'منقضی‌شده' : lessonStateLabel[item.lessonState]}
                    </span>
                  </div>
                  <div className="text-xs text-[var(--ink-2)]">
                    {entityTypeFa[item.entityType]}: {item.entityName} · انتشار:{' '}
                    {formatIsoDateFa(item.publishedAt)}
                  </div>
                  <p className="text-sm text-[#292524] dark:text-[#E7E5E4]">{item.shortSummaryFa}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <RecordMetaLine record={item} />
                    {onOpenFeedback && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenFeedback({
                            route: routeKey,
                            sectionTitle: routeInfo.sectionTitle,
                            itemTitle: item.title,
                            itemId: item.id,
                            dataFile: routeInfo.dataFile,
                            defaultKind: 'content_correction',
                          })
                        }
                        className="min-h-[34px] px-2.5 rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:text-[var(--ink)] text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <PenSquare className="w-3.5 h-3.5" />
                        <span>گزارش تغییر وضعیت</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* TOOL 18 */}
      {toolId === 18 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(dataset.notices?.shahriyeh ?? []).map((sh) => (
            <article
              key={sh.id}
              className="jk-card p-4 sm:p-5 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <h2 className="text-base font-bold">{sh.officeName}</h2>
                <div className="text-sm font-semibold text-[var(--ink)] font-black">
                  {sh.periodLabel}
                </div>
                {(sh.startDate || sh.endDate) && (
                  <div className="text-xs text-[var(--ink-2)] tabular-nums">
                    شروع: {sh.startDate || 'نامشخص'} · پایان: {sh.endDate || 'نامشخص'}
                  </div>
                )}
                <p className="text-xs text-[#44403C] dark:text-[#D6D3D1]">{sh.note}</p>
              </div>
              <div className="pt-2 border-t border-[var(--line-soft)] flex flex-wrap items-center justify-between gap-2">
                <RecordMetaLine record={sh} />
                {onOpenFeedback && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenFeedback({
                        route: routeKey,
                        sectionTitle: routeInfo.sectionTitle,
                        itemTitle: sh.officeName,
                        itemId: sh.id,
                        dataFile: routeInfo.dataFile,
                        defaultKind: 'content_correction',
                      })
                    }
                    className="min-h-[32px] px-2.5 rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:text-[var(--ink)] text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <PenSquare className="w-3.5 h-3.5" />
                    <span>گزارش به‌روزرسانی</span>
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* TOOL 19 */}
      {toolId === 19 && (
        <div className="space-y-3">
          {notices.length === 0 ? (
            <div className="jk-card p-5 text-sm text-[var(--ink-2)]">
              اطلاعیه فعالی مطابق فیلتر وجود ندارد. برای دیدن گزارش‌های قبلی، گزینه نمایش اطلاعیه‌های منقضی را فعال کنید.
            </div>
          ) : (
            notices.map((n) => (
              <article
                key={n.id}
                className="jk-card p-4 sm:p-5 space-y-2"
              >
                <div className="text-xs text-[var(--ink-2)]">
                  {noticeCatFa[n.category]} · {entityTypeFa[n.entityType]}: {n.entityName} · انتشار:{' '}
                  {formatIsoDateFa(n.publishedAt)}
                </div>
                <h2 className="text-base font-bold">{n.title}</h2>
                <p className="text-sm text-[#292524] dark:text-[#E7E5E4]">{n.shortSummaryFa}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <RecordMetaLine record={n} />
                  {onOpenFeedback && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenFeedback({
                          route: routeKey,
                          sectionTitle: routeInfo.sectionTitle,
                          itemTitle: n.title,
                          itemId: n.id,
                          dataFile: routeInfo.dataFile,
                          defaultKind: 'content_correction',
                        })
                      }
                      className="min-h-[34px] px-2.5 rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:text-[var(--ink)] text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <PenSquare className="w-3.5 h-3.5" />
                      <span>اصلاح اطلاعیه</span>
                    </button>
                  )}
                </div>
              </article>
            ))
          )}
        </div>
      )}
    </div>
  );
};
