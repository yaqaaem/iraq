import React, { useState } from 'react';
import { PageHeader } from '../../components/PageHeader';
import { RecordMetaLine } from '../../components/RecordMetaLine';
import { formatIsoDateFa, getEffectiveStatus } from '../../lib/text';
import type { LoadedDataset } from '../../types/data';

interface HawzaNoticesPageProps {
  toolId: 17 | 18 | 19;
  dataset: LoadedDataset;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onNavigate: (route: string) => void;
  onBack: () => void;
}

export const HawzaNoticesPage: React.FC<HawzaNoticesPageProps> = ({
  toolId,
  dataset,
  isBookmarked,
  onToggleBookmark,
  onNavigate,
  onBack,
}) => {
  const [entityFilter, setEntityFilter] = useState<'all' | 'teacher' | 'school' | 'office'>('all');
  const [showExpired, setShowExpired] = useState(false);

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
      title: 'خبرخوان فشرده اطلاعیه‌های طلاب',
      subtitle:
        'فقط خبرهای شهریه، تعطیلی دروس، امتحانات و ثبت‌نام. داده‌ها از فایل محلی public/data/notices.json خوانده می‌شوند (پایش لحظه‌ای خودکار نیست).',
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

  const noticeCatFa = {
    shahriyeh: 'شهریه',
    holiday: 'تعطیلی',
    exams: 'امتحانات',
    registration: 'ثبت‌نام',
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
                ? 'bg-[#0F5C5C] text-white dark:bg-[#2DD4BF] dark:text-[#0B1716]'
                : 'bg-white dark:bg-[#171B19] border border-[#E7E2D8] dark:border-[#262B29] text-[#44403C] dark:text-[#D6D3D1]'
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
                    ? 'bg-[#0F5C5C] text-white dark:bg-[#2DD4BF] dark:text-[#0B1716]'
                    : 'bg-white dark:bg-[#171B19] border border-[#E7E2D8] dark:border-[#262B29]'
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
              className="w-4 h-4 accent-[#0F5C5C]"
            />
            <span>نمایش گزارش‌ها و اطلاعیه‌های منقضی (با تاریخ صریح)</span>
          </label>
        </div>
      )}

      {/* TOOL 17 */}
      {toolId === 17 && (
        <div className="space-y-3">
          {lessons.length === 0 ? (
            <div className="rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-5 text-sm text-[#57534E] dark:text-[#A8A29E]">
              گزارش فعالی برای این فیلتر ثبت نشده است. نبود اطلاعیه به معنای دایر بودن قطعی دروس نیست.
            </div>
          ) : (
            lessons.map((item) => {
              const eff = getEffectiveStatus(item.status, item.validUntil);
              return (
                <article
                  key={item.id}
                  className="rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-4 sm:p-5 space-y-2"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-base font-bold">{item.title}</h2>
                    <span className={`text-sm font-bold ${lessonStateColor[item.lessonState]}`}>
                      وضعیت: {eff === 'expired' ? 'منقضی‌شده' : lessonStateLabel[item.lessonState]}
                    </span>
                  </div>
                  <div className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                    {entityTypeFa[item.entityType]}: {item.entityName} · انتشار:{' '}
                    {formatIsoDateFa(item.publishedAt)}
                  </div>
                  <p className="text-sm text-[#292524] dark:text-[#E7E5E4]">{item.shortSummaryFa}</p>
                  <RecordMetaLine record={item} />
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
              className="rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-4 sm:p-5 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <h2 className="text-base font-bold">{sh.officeName}</h2>
                <div className="text-sm font-semibold text-[#0F5C5C] dark:text-[#2DD4BF]">
                  {sh.periodLabel}
                </div>
                {(sh.startDate || sh.endDate) && (
                  <div className="text-xs text-[#57534E] dark:text-[#A8A29E] tabular-nums">
                    شروع: {sh.startDate || 'نامشخص'} · پایان: {sh.endDate || 'نامشخص'}
                  </div>
                )}
                <p className="text-xs text-[#44403C] dark:text-[#D6D3D1]">{sh.note}</p>
              </div>
              <div className="pt-2 border-t border-[#F0ECE4] dark:border-[#232927]">
                <RecordMetaLine record={sh} />
              </div>
            </article>
          ))}
        </div>
      )}

      {/* TOOL 19 */}
      {toolId === 19 && (
        <div className="space-y-3">
          {notices.length === 0 ? (
            <div className="rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-5 text-sm text-[#57534E] dark:text-[#A8A29E]">
              اطلاعیه فعالی مطابق فیلتر وجود ندارد. برای دیدن گزارش‌های قبلی، گزینه نمایش اطلاعیه‌های منقضی را فعال کنید.
            </div>
          ) : (
            notices.map((n) => (
              <article
                key={n.id}
                className="rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-4 sm:p-5 space-y-2"
              >
                <div className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                  {noticeCatFa[n.category]} · {entityTypeFa[n.entityType]}: {n.entityName} · انتشار:{' '}
                  {formatIsoDateFa(n.publishedAt)}
                </div>
                <h2 className="text-base font-bold">{n.title}</h2>
                <p className="text-sm text-[#292524] dark:text-[#E7E5E4]">{n.shortSummaryFa}</p>
                <RecordMetaLine record={n} />
              </article>
            ))
          )}
        </div>
      )}
    </div>
  );
};
