import React from 'react';
import { ArrowLeft, CalendarPlus, Check, Printer, RotateCcw } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { CITIES } from '../data/catalog';
import { NEWCOMER_STAGES, NEWCOMER_TASKS } from '../data/newcomerTasks';
import { buildNewcomerMilestones, downloadIcsFile, generateIcsCalendar } from '../lib/icsExport';
import { formatFaNumber } from '../lib/text';
import type { CityId, NewcomerProfile, TaskStatus } from '../types/data';

interface NewcomerPageProps {
  profile: NewcomerProfile;
  tasksState: Record<string, TaskStatus>;
  cityReviews: Record<string, CityId>;
  onUpdateProfile: (next: NewcomerProfile) => void;
  onSetTaskStatus: (taskId: string, status: TaskStatus) => void;
  onNavigate: (route: string) => void;
  onBack: () => void;
}

export const NewcomerPage: React.FC<NewcomerPageProps> = ({
  profile,
  tasksState,
  cityReviews,
  onUpdateProfile,
  onSetTaskStatus,
  onNavigate,
  onBack,
}) => {
  const visibleTasks = NEWCOMER_TASKS.filter((task) => {
    if (task.onlyFamily && profile.household === 'single') return false;
    if (task.onlyChildren && profile.hasChildren === 'no') return false;
    if (task.onlyTalabeh && profile.applicantType === 'non_talabeh') return false;
    return true;
  });

  const activeTasks = visibleTasks.filter((t) => tasksState[t.id] !== 'irrelevant');
  const completedCount = activeTasks.filter((t) => tasksState[t.id] === 'done').length;
  const progressPercent = activeTasks.length
    ? Math.round((completedCount / activeTasks.length) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="تازه وارد عراق شده‌ام — مسیر گام‌به‌گام استقرار خانواده و طلاب"
        subtitle="ترتیب زیر پیشنهادی برای برنامه‌ریزی است؛ ترتیب الزامی اداری تنها در صورت وجود سند رسمی در راهنمای هر بخش درج می‌شود. با تغییر شهر، کارهای عمومی حفظ و کارهای محلی برای بررسی مجدد نشانه‌گذاری می‌شوند."
        onBack={onBack}
        actions={
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[44px] px-3.5 rounded-xl jk-field text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>چاپ چک‌لیست</span>
          </button>
        }
      />

      {/* Optional profile filters */}
      <section className="no-print jk-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm sm:text-base font-bold">
            تنظیمات اختیاری وضعیت شما (برای نمایش کارهای مرتبط‌تر)
          </h2>
          <span className="text-xs font-semibold text-[var(--ink)] font-black tabular-nums">
            پیشرفت: {formatFaNumber(completedCount)} از {formatFaNumber(activeTasks.length)} ({formatFaNumber(progressPercent)}٪)
          </span>
        </div>

        <div className="w-full h-2 rounded-full bg-[#EFECE5] dark:bg-[#242A28] overflow-hidden">
          <div
            className="h-full bg-[var(--ink)] transition-all"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label htmlFor="nc-city" className="block text-xs font-semibold mb-1.5">
              شهر مقصد
            </label>
            <select
              id="nc-city"
              value={profile.city}
              onChange={(e) => onUpdateProfile({ ...profile, city: e.target.value as CityId })}
              className="w-full min-h-[44px] px-3 rounded-xl jk-field text-sm cursor-pointer"
            >
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="nc-household" className="block text-xs font-semibold mb-1.5">
              وضعیت سکونت (اختیاری)
            </label>
            <select
              id="nc-household"
              value={profile.household}
              onChange={(e) =>
                onUpdateProfile({
                  ...profile,
                  household: e.target.value as NewcomerProfile['household'],
                })
              }
              className="w-full min-h-[44px] px-3 rounded-xl jk-field text-sm cursor-pointer"
            >
              <option value="">همه موارد</option>
              <option value="family">خانواده (متاهل)</option>
              <option value="single">مجرد</option>
            </select>
          </div>

          <div>
            <label htmlFor="nc-children" className="block text-xs font-semibold mb-1.5">
              همراهی کودک / دانش‌آموز (اختیاری)
            </label>
            <select
              id="nc-children"
              value={profile.hasChildren}
              onChange={(e) =>
                onUpdateProfile({
                  ...profile,
                  hasChildren: e.target.value as NewcomerProfile['hasChildren'],
                })
              }
              className="w-full min-h-[44px] px-3 rounded-xl jk-field text-sm cursor-pointer"
            >
              <option value="">نمایش همه</option>
              <option value="yes">بله، همراه کودک</option>
              <option value="no">خیر</option>
            </select>
          </div>

          <div>
            <label htmlFor="nc-type" className="block text-xs font-semibold mb-1.5">
              وضعیت متقاضی (اختیاری)
            </label>
            <select
              id="nc-type"
              value={profile.applicantType}
              onChange={(e) =>
                onUpdateProfile({
                  ...profile,
                  applicantType: e.target.value as NewcomerProfile['applicantType'],
                })
              }
              className="w-full min-h-[44px] px-3 rounded-xl jk-field text-sm cursor-pointer"
            >
              <option value="">نمایش همه</option>
              <option value="talabeh">طلبه / خانواده حوزوی</option>
              <option value="non_talabeh">سایر ایرانیان مقیم</option>
            </select>
          </div>
        </div>

        {/* v7.0 Arrival Date -> Automatic .ics Calendar Export */}
        <div className="pt-3 border-t border-[var(--line-soft)] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="flex-1 max-w-xs">
            <label htmlFor="nc-arrival" className="block text-xs font-semibold mb-1.5">
              تاریخ ورود به عراق (برای ساخت تقویم یادآور فحص و اقامت)
            </label>
            <input
              id="nc-arrival"
              type="date"
              dir="ltr"
              value={profile.arrivalDate ?? ''}
              onChange={(e) => onUpdateProfile({ ...profile, arrivalDate: e.target.value })}
              className="w-full min-h-[42px] px-3 rounded-xl jk-field text-sm tabular-nums"
            />
          </div>
          <button
            type="button"
            disabled={!profile.arrivalDate}
            onClick={() => {
              if (!profile.arrivalDate) return;
              const events = buildNewcomerMilestones(profile.arrivalDate, profile.city);
              const ics = generateIcsCalendar(events, `برنامه ورود به ${profile.city} — عراقیار`);
              downloadIcsFile(`iraqyar-arrival-${profile.arrivalDate}.ics`, ics);
            }}
            className="jk-btn jk-btn-primary !min-h-[42px] !text-xs disabled:opacity-50"
          >
            <CalendarPlus className="w-4 h-4" />
            <span>دانلود یادآورهای ورود در تقویم موبایل (.ics)</span>
          </button>
        </div>
      </section>

      {/* 4 Stages */}
      <div className="space-y-5">
        {NEWCOMER_STAGES.map((stage) => {
          const stageTasks = visibleTasks.filter((t) => t.stage === stage.id);
          if (!stageTasks.length) return null;

          return (
            <section
              key={stage.id}
              className="jk-card p-4 sm:p-5 space-y-3"
            >
              <div className="pb-3 border-b border-[var(--line-soft)]">
                <h2 className="text-base sm:text-lg font-bold">{stage.title}</h2>
                <p className="text-xs text-[var(--ink-2)] mt-0.5">{stage.subtitle}</p>
              </div>

              <div className="divide-y divide-[var(--line-soft)]">
                {stageTasks.map((task) => {
                  const status: TaskStatus = tasksState[task.id] ?? 'pending';
                  const reviewedCity = cityReviews[task.id];
                  const needsCityRecheck =
                    task.scope === 'city_local' &&
                    status === 'done' &&
                    reviewedCity &&
                    reviewedCity !== profile.city;

                  return (
                    <div
                      key={task.id}
                      className={`py-3.5 flex flex-col md:flex-row md:items-start justify-between gap-3 ${
                        status === 'irrelevant' ? 'opacity-60' : ''
                      }`}
                    >
                      <div className="space-y-1 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3
                            className={`text-sm sm:text-base font-semibold ${
                              status === 'done'
                                ? 'line-through text-[var(--ink-2)]'
                                : ''
                            }`}
                          >
                            {task.title}
                          </h3>
                        </div>
                        <p className="text-xs sm:text-sm text-[var(--ink-2)]">
                          {task.description}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#78716C] dark:text-[#9CA3AF]">
                          <span>{task.scope === 'general' ? 'کار عمومی' : `محلی (${profile.city})`}</span>
                          <span aria-hidden="true">·</span>
                          <span>{task.orderNote}</span>
                          {needsCityRecheck && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-amber-700 dark:text-amber-400">
                                قبلاً برای {reviewedCity} تیک خورده — برای {profile.city} دوباره بررسی شود
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            onSetTaskStatus(task.id, status === 'done' ? 'pending' : 'done')
                          }
                          className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                            status === 'done'
                              ? 'bg-emerald-700 text-white dark:bg-emerald-500 dark:text-[#071410]'
                              : 'border border-[var(--edge)] bg-[var(--surface)] hover:border-[var(--edge-strong)]'
                          }`}
                        >
                          <Check className="w-4 h-4" />
                          <span>{status === 'done' ? 'انجام شد' : 'علامت انجام'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            onSetTaskStatus(
                              task.id,
                              status === 'irrelevant' ? 'pending' : 'irrelevant'
                            )
                          }
                          className="min-h-[44px] px-3 rounded-xl border border-[var(--edge)] bg-[var(--surface)] text-xs font-medium text-[var(--ink-2)] hover:text-[#1C1917] dark:hover:text-[#F5F3EE] inline-flex items-center gap-1 cursor-pointer"
                        >
                          {status === 'irrelevant' ? (
                            <>
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>بازگردانی</span>
                            </>
                          ) : (
                            <span>نامرتبط</span>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => onNavigate(task.relatedRoute)}
                          className="min-h-[44px] px-3 rounded-xl bg-[#F2F8F7] dark:bg-[#162624] text-[var(--ink)] font-black text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>{task.relatedLabel}</span>
                          <ArrowLeft className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
