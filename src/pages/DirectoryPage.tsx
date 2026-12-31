import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  PenSquare,
  Phone,
  Search,
} from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { RecordMetaLine } from '../components/RecordMetaLine';
import { CITIES } from '../data/catalog';
import { resolveRouteDataInfo, type FeedbackContextTarget } from '../lib/feedback';
import {
  getEffectiveStatus,
  isSafeHttpUrl,
  normalizeSearchText,
  sanitizeDialablePhone,
} from '../lib/text';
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

const DIRECTORY_META: Record<
  number,
  {
    group: DirectoryItem['group'];
    title: string;
    subtitle: string;
  }
> = {
  29: {
    group: 'schools',
    title: 'مدارس ایرانی و عراقی در عراق',
    subtitle: 'فهرست مدارس ایرانی، سامانه‌های آموزشی عراق و نکات پذیرش به تفکیک شهر و مقطع.',
  },
  30: {
    group: 'hawzas',
    title: 'حوزه‌های ایرانی، دفاتر مراجع و کتابخانه‌های دیجیتال',
    subtitle: 'نشانی درگاه‌های رسمی، ایمیل‌ها و مسیرهای ثبت‌نام مراکز علمی نجف و عراق.',
  },
  31: {
    group: 'missions',
    title: 'نمایندگی‌ها، کنسولگری‌ها و نهادهای ایرانی در عراق',
    subtitle: 'شماره‌های منتشرشده، وضعیت اعتبار، وب‌سایت و نشانی نمایندگی‌ها؛ پیش از مراجعه تماس و ساعات را بررسی کنید.',
  },
  32: {
    group: 'medical_iranian',
    title: 'درمانگاه‌ها و مراکز درمانی ایرانی و عتبات',
    subtitle: 'مراکز درمانی هلال‌احمر ایران و درمانگاه‌های فارسی‌زبان در نجف، کربلا و بغداد.',
  },
  33: {
    group: 'medical_iraqi',
    title: 'بیمارستان‌ها و مراکز درمانی تخصصی عراق',
    subtitle: 'بیمارستان‌های مرجع عراقی و مراکز وابسته به عتبات عالیات.',
  },
  34: {
    group: 'medical_facilities',
    title: 'تسهیلات درمانی و بیمه سلامت طلاب و عتبات',
    subtitle: 'شرایط معرفی‌نامه، پوشش خانواده و مسیر استعلام طرح‌های درمانی طلاب.',
  },
  35: {
    group: 'persian_doctors',
    title: 'پزشکان و خدمات سلامت فارسی‌زبان',
    subtitle: 'مسیر استعلام پزشک فارسی‌زبان از مراکز درمانی؛ زبان، تخصص و نوبت را از مرکز بررسی کنید.',
  },
};

export const DirectoryPage: React.FC<DirectoryPageProps> = ({
  itemNumber,
  items,
  defaultCity,
  isBookmarked,
  onToggleBookmark,
  onBack,
  onOpenFeedback,
}) => {
  const meta = DIRECTORY_META[itemNumber] ?? DIRECTORY_META[31];
  const [cityFilter, setCityFilter] = useState<string>('همه');
  const [query, setQuery] = useState('');
  const [schoolTypeFilter, setSchoolTypeFilter] = useState<'all' | 'iranian' | 'iraqi'>('all');

  const groupItems = useMemo(
    () => items.filter((item) => item.group === meta.group),
    [items, meta.group]
  );

  const filteredItems = useMemo(() => {
    const q = normalizeSearchText(query);
    return groupItems.filter((item) => {
      if (cityFilter !== 'همه' && item.city !== cityFilter && item.city !== 'سراسری عراق') {
        return false;
      }
      if (meta.group === 'schools' && schoolTypeFilter !== 'all' && item.schoolType !== schoolTypeFilter) {
        return false;
      }
      if (!q) return true;
      const hay = normalizeSearchText(
        `${item.title} ${item.arabicName} ${item.city} ${item.addressFa ?? item.address} ${item.notes ?? ''} ${item.services ?? ''}`
      );
      return q.split(' ').filter(Boolean).every((t) => hay.includes(t));
    });
  }, [groupItems, cityFilter, query, meta.group, schoolTypeFilter]);

  const routeKey = `#/directory/${itemNumber}`;
  const routeInfo = resolveRouteDataInfo(routeKey, meta.title);

  return (
    <div className="space-y-5">
      <PageHeader
        title={meta.title}
        subtitle={meta.subtitle}
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      {/* Search & City Filter Bar */}
      <div className="jk-card p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--ink-3)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`جست‌وجو در ${meta.title}...`}
              className="jk-field w-full min-h-[42px] pr-9 pl-3 text-sm"
            />
          </div>
          {meta.group === 'schools' && (
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'همه مدارس' },
                  { id: 'iranian', label: 'مدارس ایرانی' },
                  { id: 'iraqi', label: 'سامانه‌های عراق' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSchoolTypeFilter(tab.id)}
                  className={`jk-chip !min-h-[38px] !text-xs ${
                    schoolTypeFilter === tab.id ? 'jk-chip-on' : ''
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {Array.from(new Set(['همه', defaultCity, ...CITIES, ...groupItems.map((item) => item.city).filter((city) => city && city !== 'سراسری عراق')])).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCityFilter(c)}
              className={`jk-chip !min-h-[34px] !text-xs ${cityFilter === c ? 'jk-chip-on' : ''}`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Results List */}
      {filteredItems.length === 0 ? (
        <div className="jk-card p-6 text-center text-sm text-[var(--ink-2)] space-y-2">
          <p>موردی مطابق فیلتر انتخابی پیدا نشد.</p>
          <button
            type="button"
            onClick={() => {
              setCityFilter('همه');
              setQuery('');
              setSchoolTypeFilter('all');
            }}
            className="jk-btn !min-h-[36px] !text-xs"
          >
            نمایش همه موارد
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredItems.map((item) => {
            const effStatus = getEffectiveStatus(item.status, item.validUntil);
            const isVerified = effStatus === 'verified';
            const validPhones = (item.phoneNumbers && item.phoneNumbers.length > 0
              ? item.phoneNumbers
              : item.phone
              ? [item.phone]
              : []
            )
              .map((p) => sanitizeDialablePhone(p))
              .filter((p): p is string => Boolean(p));

            const streetAddress = item.cityOnlyAddress ? '' : (item.addressFa || item.address).trim();
            const showArabicName =
              Boolean(item.arabicName) && item.arabicName.trim() !== item.title.trim();

            return (
              <article
                key={item.id}
                className="jk-card p-4 sm:p-5 flex flex-col justify-between gap-3.5"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-base font-black text-[var(--ink)] leading-snug">
                        {item.title}
                      </h2>
                      {showArabicName && (
                        <p lang="ar" className="text-xs font-bold text-[var(--ink-3)] mt-0.5">
                          {item.arabicName}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 rounded-md border border-[var(--edge)] bg-[var(--paper-2)] px-2 py-0.5 text-[11px] font-bold text-[var(--ink-2)]">
                      {item.city}
                    </span>
                  </div>

                  {/* Structured Address (Never fake city name as street address) */}
                  <div className="flex items-start gap-2 text-xs text-[var(--ink-2)]">
                    <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--ink-3)]" />
                    {streetAddress ? (
                      <span className="leading-relaxed">{streetAddress}</span>
                    ) : (
                      <span className="text-[var(--ink-3)]">
                        نشانی دقیق پستی ثبت نشده (شهر: {item.city}) — پیش از مراجعه استعلام بگیرید.
                      </span>
                    )}
                  </div>

                  {/* Structured Validated Phones (Disable one-click tel: if unverified) */}
                  {validPhones.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      {validPhones.map((phone) =>
                        isVerified ? (
                          <a
                            key={phone}
                            href={`tel:${phone}`}
                            className="jk-btn jk-btn-primary !min-h-[34px] !px-3 !text-xs ltr-inline font-mono"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span>{phone}</span>
                          </a>
                        ) : (
                          <span
                            key={phone}
                            title="این شماره نیازمند تأیید میدانی است"
                            className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/50 bg-amber-500/10 px-2.5 py-1 text-xs font-mono font-bold text-amber-800 dark:text-amber-300 ltr-inline"
                          >
                            <AlertCircle className="w-3.5 h-3.5" />
                            <span>{phone}</span>
                          </span>
                        )
                      )}
                      {!isVerified && (
                        <span className="text-[11px] text-amber-700 dark:text-amber-400 font-semibold">
                          (شماره نیازمند تأیید روز پیش از تماس)
                        </span>
                      )}
                    </div>
                  )}

                  {/* Strictly separated Email link (mailto:) */}
                  {item.email && (
                    <div className="flex items-center gap-2 text-xs">
                      <Mail className="w-3.5 h-3.5 shrink-0 text-[var(--ink-3)]" />
                      <a
                        href={`mailto:${item.email}`}
                        className="ltr-inline font-mono font-bold text-[var(--ink)] hover:underline"
                      >
                        {item.email}
                      </a>
                    </div>
                  )}

                  {/* Website */}
                  {item.website && isSafeHttpUrl(item.website) && (
                    <div className="flex items-center gap-2 text-xs">
                      <Globe className="w-3.5 h-3.5 shrink-0 text-[var(--ink-3)]" />
                      <a
                        href={item.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-[var(--ink)] hover:underline"
                      >
                        <span>وب‌سایت رسمی</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}

                  {item.grades && item.grades.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {item.grades.map((g, i) => (
                        <span
                          key={i}
                          className="rounded border border-[var(--edge)] bg-[var(--paper-2)] px-2 py-0.5 text-[11px] font-bold text-[var(--ink-2)]"
                        >
                          {g}
                        </span>
                      ))}
                    </div>
                  )}

                  {item.services && (
                    <p className="text-xs text-[var(--ink-2)] leading-relaxed">{item.services}</p>
                  )}

                  {item.admissionNotes && (
                    <p className="text-xs text-[var(--ink-2)] leading-relaxed">{item.admissionNotes}</p>
                  )}

                  {item.notes && (
                    <p className="text-xs text-[var(--ink-2)] leading-relaxed">{item.notes}</p>
                  )}

                  {item.facilityPlan && (
                    <div className="rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] p-3 space-y-1.5 text-xs">
                      <div>
                        <strong>مشمولین:</strong> {item.facilityPlan.eligible}
                      </div>
                      <div>
                        <strong>معرفی‌نامه:</strong> {item.facilityPlan.referralRequired}
                      </div>
                      <div>
                        <strong>مسیر استعلام:</strong> {item.facilityPlan.inquiryPath}
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-2.5 border-t border-[var(--line-soft)] flex flex-wrap items-center justify-between gap-2">
                  <RecordMetaLine record={item} compact />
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
                      className="inline-flex items-center gap-1 text-[11.5px] font-bold text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      <PenSquare className="w-3 h-3" />
                      <span>اصلاح اطلاعات</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
