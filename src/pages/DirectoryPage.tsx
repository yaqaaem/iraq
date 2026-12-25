import React, { useMemo, useState } from 'react';
import { Copy, ExternalLink, MapPin, PenSquare, Phone } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { RecordMetaLine } from '../components/RecordMetaLine';
import { useToast } from '../components/Toast';
import { CITIES } from '../data/catalog';
import { resolveRouteDataInfo, type FeedbackContextTarget } from '../lib/feedback';
import { getEffectiveStatus, isSafeHttpUrl, normalizeSearchText } from '../lib/text';
import type { CityId, DirectoryItem } from '../types/data';

interface DirectoryPageProps {
  itemNumber: number;
  items: DirectoryItem[];
  defaultCity: CityId;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onNavigate: (route: string) => void;
  onBack: () => void;
  onOpenFeedback?: (target: FeedbackContextTarget) => void;
}

const DIRECTORY_META: Record<number, { title: string; subtitle: string; groups: DirectoryItem['group'][] }> = {
  29: {
    title: 'مدارس ایرانی و عراقی برای فرزندان مقیمان',
    subtitle:
      'فیلتر بر اساس شهر، نوع مدرسه، پایه و زبان. اطلاعات پذیرش، کارنامه و انتقال تحصیلی پیش از ثبت‌نام باید برای سال تحصیلی جاری تایید شود.',
    groups: ['schools'],
  },
  30: {
    title: 'حوزه‌های ایرانی در عراق',
    subtitle:
      'معرفی مدرسه و حوزه علمیه امام خمینی (نجف و کربلا)، بنت‌الهدی و مدارس خواهران و برادران با ذکر وضعیت تایید اطلاعات.',
    groups: ['hawzas'],
  },
  31: {
    title: 'نمایندگی‌ها و نهادهای ایرانی در عراق',
    subtitle:
      'سفارت، کنسولگری‌ها، دفتر نمایندگی رهبری، بیت امام خمینی (ره)، هلال احمر، ستاد بازسازی عتبات و المصطفی. دکمه تماس و نقشه فقط برای داده‌های تاییدشده فعال است.',
    groups: ['missions'],
  },
  32: {
    title: 'مراکز درمانی ایرانی در عراق',
    subtitle: 'درمانگاه‌ها و مراکز وابسته به هلال احمر و تیم‌های ایرانی.',
    groups: ['medical_iranian'],
  },
  33: {
    title: 'مراکز درمانی عراقی (بیمارستان‌ها و اورژانس)',
    subtitle: 'جست‌وجوی بیمارستان‌های دولتی و خصوصی معتبر به تفکیک شهر، تخصص و زبان.',
    groups: ['medical_iraqi'],
  },
  34: {
    title: 'امکانات و تسهیلات درمانی طلاب و عتبات',
    subtitle:
      'شفاف‌سازی مشمولان، پوشش خانواده، معرفی‌نامه، سهم پرداخت و تاریخ اعتبار برای مراکز عتبه حسینی، عباسی و علوی. رایگان یا تخفیفی بودن تنها با سند معتبر همان طرح اعلام می‌شود.',
    groups: ['medical_facilities'],
  },
  35: {
    title: 'پزشکان و خدمات سلامت فارسی‌زبان',
    subtitle: 'فهرست بررسی‌پذیر بر اساس شهر و تخصص؛ درج اطلاعات هرگز به معنای تضمین کیفیت پزشکی نیست.',
    groups: ['persian_doctors'],
  },
};

export const DirectoryPage: React.FC<DirectoryPageProps> = ({
  itemNumber,
  items,
  defaultCity,
  isBookmarked,
  onToggleBookmark,
  onNavigate,
  onBack,
  onOpenFeedback,
}) => {
  const { showToast } = useToast();
  const meta = DIRECTORY_META[itemNumber] ?? DIRECTORY_META[29];
  const isHealth = itemNumber >= 32 && itemNumber <= 35;
  const routeKey = `#/directory/${itemNumber}`;
  const routeInfo = resolveRouteDataInfo(routeKey, meta.title);

  const [cityFilter, setCityFilter] = useState<string>('همه');
  const [schoolTypeFilter, setSchoolTypeFilter] = useState<'all' | 'iranian' | 'iraqi'>('all');
  const [gradeFilter, setGradeFilter] = useState<string>('همه');
  const [langFilter, setLangFilter] = useState<string>('همه');
  const [searchText, setSearchText] = useState('');

  const filtered = useMemo(() => {
    const q = normalizeSearchText(searchText);
    return items.filter((item) => {
      if (!meta.groups.includes(item.group)) return false;
      if (cityFilter !== 'همه' && item.city !== cityFilter) return false;
      if (itemNumber === 29 && schoolTypeFilter !== 'all' && item.schoolType !== schoolTypeFilter) {
        return false;
      }
      if (itemNumber === 29 && gradeFilter !== 'همه' && !item.grades?.includes(gradeFilter)) {
        return false;
      }
      if (langFilter !== 'همه') {
        const langs = [item.language, ...(item.languages ?? [])].filter(Boolean);
        if (!langs.includes(langFilter)) return false;
      }
      if (q) {
        const hay = normalizeSearchText(
          `${item.title} ${item.arabicName} ${item.city} ${item.scope} ${(item.specialties ?? []).join(' ')} ${item.affiliation ?? ''}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, meta.groups, cityFilter, schoolTypeFilter, gradeFilter, langFilter, searchText, itemNumber]);

  const siblingTabs = isHealth
    ? [
        { id: 32, label: '۳۲. مراکز ایرانی' },
        { id: 33, label: '۳۳. مراکز عراقی' },
        { id: 34, label: '۳۴. تسهیلات طلاب و عتبات' },
        { id: 35, label: '۳۵. پزشکان فارسی‌زبان' },
      ]
    : [
        { id: 29, label: '۲۹. مدارس بچه‌ها' },
        { id: 30, label: '۳۰. حوزه‌های ایرانی' },
        { id: 31, label: '۳۱. نمایندگی‌ها و نهادها' },
      ];

  return (
    <div className="space-y-5">
      <PageHeader
        title={meta.title}
        subtitle={meta.subtitle}
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      {/* Group switcher */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {siblingTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onNavigate(`#/directory/${tab.id}`)}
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

      {/* Filters */}
      <div className="jk-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <input
          type="text"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="جست‌وجوی نام، تخصص، وابستگی..."
          className="min-h-[44px] px-3 rounded-xl jk-field text-sm"
        />
        <select
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          aria-label="فیلتر شهر"
          className="min-h-[44px] px-3 rounded-xl jk-field text-sm cursor-pointer"
        >
          <option value="همه">همه شهرها (پیش‌فرض شما: {defaultCity})</option>
          {CITIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        {itemNumber === 29 && (
          <>
            <select
              value={schoolTypeFilter}
              onChange={(e) => setSchoolTypeFilter(e.target.value as 'all' | 'iranian' | 'iraqi')}
              aria-label="نوع مدرسه"
              className="min-h-[44px] px-3 rounded-xl jk-field text-sm cursor-pointer"
            >
              <option value="all">مدارس ایرانی و عراقی</option>
              <option value="iranian">فقط مدارس ایرانی</option>
              <option value="iraqi">فقط مدارس عراقی</option>
            </select>
            <select
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value)}
              aria-label="پایه تحصیلی"
              className="min-h-[44px] px-3 rounded-xl jk-field text-sm cursor-pointer"
            >
              <option value="همه">همه مقاطع تحصیلی</option>
              <option value="ابتدایی">ابتدایی</option>
              <option value="متوسطه اول">متوسطه اول</option>
              <option value="متوسطه دوم">متوسطه دوم</option>
            </select>
          </>
        )}

        {isHealth && (
          <select
            value={langFilter}
            onChange={(e) => setLangFilter(e.target.value)}
            aria-label="زبان خدمات"
            className="min-h-[44px] px-3 rounded-xl jk-field text-sm cursor-pointer"
          >
            <option value="همه">همه زبان‌ها (فارسی / عربی)</option>
            <option value="فارسی">فارسی</option>
            <option value="عربی">عربی</option>
          </select>
        )}
      </div>

      {/* Cards */}
      <div className="space-y-3.5">
        {filtered.length === 0 ? (
          <div className="jk-card p-5 text-sm text-[var(--ink-2)]">
            موردی مطابق این فیلترها پیدا نشد. می‌توانید فیلتر شهر را روی «همه شهرها» قرار دهید.
          </div>
        ) : (
          filtered.map((item) => {
            const eff = getEffectiveStatus(item.status, item.validUntil);
            const canCall = eff === 'verified' && Boolean(item.phone.trim());
            const canMap = eff === 'verified' && isSafeHttpUrl(item.mapUrl);

            return (
              <article
                key={item.id}
                className="jk-card p-4 sm:p-5 space-y-3"
              >
                <div>
                  <div className="text-xs text-[var(--ink)] font-black font-medium">
                    {item.arabicName}
                  </div>
                  <h2 className="text-base font-bold mt-0.5">{item.title}</h2>
                </div>

                <RecordMetaLine record={item} />

                {/* School details */}
                {item.group === 'schools' && (
                  <div className="text-xs sm:text-sm space-y-1 text-[#292524] dark:text-[#E7E5E4]">
                    <p>
                      مقاطع: {item.grades?.join('، ')} · جنسیت: {item.gender} · زبان: {item.language} · سال تحصیلی:{' '}
                      {item.academicYear}
                    </p>
                    <p className="text-[var(--ink-2)]">{item.admissionNotes}</p>
                  </div>
                )}

                {/* Hawza details */}
                {item.group === 'hawzas' && (
                  <div className="text-xs sm:text-sm space-y-1 text-[#292524] dark:text-[#E7E5E4]">
                    <p>پذیرش: {item.audience} · دوره: {item.levels}</p>
                    <p className="text-[var(--ink-2)]">
                      راه ثبت‌نام: {item.registrationPath}
                    </p>
                  </div>
                )}

                {/* Mission details */}
                {item.services && (
                  <p className="text-xs sm:text-sm text-[#44403C] dark:text-[#D6D3D1]">
                    {item.services}
                  </p>
                )}

                {/* Medical details */}
                {item.affiliation && (
                  <div className="text-xs sm:text-sm text-[#44403C] dark:text-[#D6D3D1] space-y-1">
                    <p>
                      وابستگی: <strong>{item.affiliation}</strong>
                      {item.specialties?.length ? ` · تخصص‌ها: ${item.specialties.join('، ')}` : ''}
                      {item.languages?.length ? ` · زبان: ${item.languages.join('، ')}` : ''}
                    </p>
                    {item.notes && <p className="text-[var(--ink-2)]">{item.notes}</p>}
                  </div>
                )}

                {/* Atabat Medical Facilities structured plan */}
                {item.facilityPlan && (
                  <div className="p-3.5 rounded-[var(--r)] bg-[var(--paper-2)] border border-[var(--edge)] grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div>
                      <span className="text-[var(--ink-2)] block">مشمولان طرح</span>
                      <strong>{item.facilityPlan.eligible}</strong>
                    </div>
                    <div>
                      <span className="text-[var(--ink-2)] block">وضعیت خانواده</span>
                      <strong>{item.facilityPlan.familyCoverage}</strong>
                    </div>
                    <div>
                      <span className="text-[var(--ink-2)] block">نیاز به معرفی‌نامه</span>
                      <strong>{item.facilityPlan.referralRequired}</strong>
                    </div>
                    <div>
                      <span className="text-[var(--ink-2)] block">خدمات تحت پوشش</span>
                      <strong>{item.facilityPlan.coveredServices}</strong>
                    </div>
                    <div>
                      <span className="text-[var(--ink-2)] block">سهم پرداخت / تخفیف</span>
                      <strong>{item.facilityPlan.copay}</strong>
                    </div>
                    <div>
                      <span className="text-[var(--ink-2)] block">اعتبار و مسیر استعلام</span>
                      <strong>
                        {item.facilityPlan.validUntil} · {item.facilityPlan.inquiryPath}
                      </strong>
                    </div>
                  </div>
                )}

                {/* Verified-only actions */}
                <div className="pt-2 border-t border-[var(--line-soft)] flex flex-wrap items-center gap-2 text-xs">
                  {canCall ? (
                    <a
                      href={`tel:${item.phone}`}
                      className="min-h-[40px] px-3 rounded-xl bg-[var(--ink)] text-[var(--paper)] border border-[var(--ink)] shadow-[var(--sh-sm)] jk-press inline-flex items-center gap-1.5 font-medium"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span className="ltr-inline">{item.phone}</span>
                    </a>
                  ) : (
                    <span className="text-[#78716C] dark:text-[#9CA3AF]">
                      شماره تماس تاییدشده ثبت نشده است
                    </span>
                  )}

                  {canMap && (
                    <a
                      href={item.mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-3 rounded-xl border border-[var(--edge)] bg-[var(--surface)] inline-flex items-center gap-1.5 font-medium"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      <span>نقشه</span>
                    </a>
                  )}

                  {isSafeHttpUrl(item.sourceUrl) && (
                    <a
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-3 rounded-xl border border-[var(--edge)] bg-[var(--surface)] text-[var(--ink)] font-black inline-flex items-center gap-1.5 font-medium"
                    >
                      <span>وب‌سایت رسمی</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={async () => {
                      const info = [
                        item.title,
                        item.arabicName ? `نام عربی: ${item.arabicName}` : '',
                        item.city ? `شهر: ${item.city}` : '',
                        item.address ? `نشانی: ${item.address}` : '',
                        canCall ? `تلفن: ${item.phone}` : '',
                        isSafeHttpUrl(item.sourceUrl) ? `وب‌سایت: ${item.sourceUrl}` : '',
                      ]
                        .filter(Boolean)
                        .join('\n');
                      try {
                        await navigator.clipboard.writeText(info);
                        showToast('مشخصات این مرکز کپی شد');
                      } catch {
                        showToast('کپی در حافظه میسر نشد');
                      }
                    }}
                    className="min-h-[40px] px-3 rounded-xl border border-[var(--edge)] bg-[var(--surface)] text-[var(--ink)] inline-flex items-center gap-1.5 font-medium cursor-pointer hover:bg-[var(--surface-2)]"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>کپی مشخصات</span>
                  </button>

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
                      className="min-h-[40px] px-3 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:text-[var(--ink)] inline-flex items-center gap-1.5 font-medium cursor-pointer ms-auto"
                    >
                      <PenSquare className="w-3.5 h-3.5" />
                      <span>اصلاح این مورد</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
};
