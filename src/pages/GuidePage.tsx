import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Circle,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  MapPin,
  PenSquare,
  Printer,
} from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { RecordMetaLine } from '../components/RecordMetaLine';
import { useToast } from '../components/Toast';
import { resolveRouteDataInfo, type FeedbackContextTarget } from '../lib/feedback';
import { isSafeHttpUrl } from '../lib/text';
import type { GuideRecord } from '../types/data';

interface GuidePageProps {
  guide?: GuideRecord;
  allGuides: GuideRecord[];
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onNavigate: (route: string) => void;
  onBack: () => void;
  onOpenFeedback?: (target: FeedbackContextTarget) => void;
}

const DOC_CHECKS_PREFIX = 'iraqyar_guide_docs_v5_';

export const GuidePage: React.FC<GuidePageProps> = ({
  guide,
  allGuides,
  isBookmarked,
  onToggleBookmark,
  onNavigate,
  onBack,
  onOpenFeedback,
}) => {
  const { showToast } = useToast();
  const [checkedDocs, setCheckedDocs] = useState<Record<number, boolean>>({});
  const [selectedCityNote, setSelectedCityNote] = useState<string>('all');

  useEffect(() => {
    if (!guide) return;
    setSelectedCityNote('all');
    try {
      const saved = localStorage.getItem(`${DOC_CHECKS_PREFIX}${guide.id}`);
      if (saved) {
        setCheckedDocs(JSON.parse(saved) as Record<number, boolean>);
      } else {
        setCheckedDocs({});
      }
    } catch {
      setCheckedDocs({});
    }
  }, [guide?.id]);

  const toggleDocCheck = (idx: number) => {
    if (!guide) return;
    setCheckedDocs((prev) => {
      const next = { ...prev, [idx]: !prev[idx] };
      try {
        localStorage.setItem(`${DOC_CHECKS_PREFIX}${guide.id}`, JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  };

  const copyArabic = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast('متن عربی برای نمایش یا پرس‌وجو کپی شد');
    } catch {
      showToast('امکان کپی خودکار در این مرورگر وجود ندارد');
    }
  };

  // All Guides Hub (#/guides)
  if (!guide) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="راهنماهای رسمی و کاربردی زندگی در عراق"
          subtitle="مدارک لازم، مراحل اجرایی، سامانه‌های رسمی و جملات عربی استعلام برای اقامت، فحص الوافدین، مسکن، بانک و گواهینامه."
          onBack={onBack}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {allGuides.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => onNavigate(`#/guide/${g.itemNumber}`)}
              className="jk-card jk-press p-4 sm:p-5 text-right flex flex-col justify-between gap-3 cursor-pointer"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-black text-[var(--ink)]">{g.title}</h2>
                </div>
                {g.arabicServiceName && (
                  <p lang="ar" className="text-xs font-bold text-[var(--ink-3)]">
                    {g.arabicServiceName}
                  </p>
                )}
                <p className="text-xs text-[var(--ink-2)] leading-relaxed">{g.authority}</p>
              </div>
              <div className="pt-2 border-t border-[var(--line-soft)]">
                <RecordMetaLine record={g} compact />
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const routeKey = `#/guide/${guide.itemNumber}`;
  const routeInfo = resolveRouteDataInfo(routeKey, guide.title);
  const completedCount = guide.verifiedDocuments.filter((_, idx) => checkedDocs[idx]).length;
  const visibleCityNotes =
    guide.cityNotes && selectedCityNote !== 'all'
      ? guide.cityNotes.filter((c) => c.city === selectedCityNote)
      : guide.cityNotes ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        title={guide.title}
        subtitle={guide.arabicServiceName || guide.authority}
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
        actions={
          <div className="flex items-center gap-2">
            {onOpenFeedback && (
              <button
                type="button"
                onClick={() =>
                  onOpenFeedback({
                    route: routeKey,
                    sectionTitle: routeInfo.sectionTitle,
                    itemTitle: guide.title,
                    itemId: guide.id,
                    dataFile: routeInfo.dataFile,
                    defaultKind: 'content_correction',
                  })
                }
                className="jk-btn !min-h-[38px] !px-3 !text-xs"
              >
                <PenSquare className="w-3.5 h-3.5" />
                <span>گزارش تغییر روال</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="jk-btn !min-h-[38px] !px-3 !text-xs"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>چاپ چک‌لیست</span>
            </button>
          </div>
        }
      />

      {/* LAYER A: Quick Decision Summary + Discrepancy Alert */}
      <section className="jk-card p-4 sm:p-5 space-y-4">
        <RecordMetaLine record={guide} />

        {guide.discrepancyNotice && (
          <div
            role="alert"
            className="rounded-[var(--r)] border-2 border-amber-500/70 bg-amber-500/10 p-3.5 flex items-start gap-2.5 text-xs sm:text-[13px] leading-relaxed text-[var(--ink)]"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700 dark:text-amber-400 mt-0.5" />
            <div>
              <strong className="block font-black mb-0.5">هشدار اختلاف مهلت / بخشنامه</strong>
              <span>{guide.discrepancyNotice}</span>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-[13px]">
          <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-3.5">
            <div className="jk-label mb-1">مخاطب</div>
            <div className="font-bold text-[var(--ink)] leading-relaxed">{guide.audience}</div>
          </div>
          <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-3.5">
            <div className="jk-label mb-1">مرجع اصلی انجام کار</div>
            <div className="font-bold text-[var(--ink)] leading-relaxed">{guide.authority}</div>
          </div>
          <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-3.5">
            <div className="jk-label mb-1">هزینه و تعرفه</div>
            <div className="text-[var(--ink-2)] leading-relaxed">{guide.costAndUnit}</div>
          </div>
          {guide.deadline && (
            <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-3.5">
              <div className="jk-label mb-1">مهلت و زمان‌بندی</div>
              <div className="font-bold text-[var(--ink)] leading-relaxed">{guide.deadline}</div>
            </div>
          )}
        </div>

        {/* City-specific nuance selector when available */}
        {guide.cityNotes && guide.cityNotes.length > 0 && (
          <div className="pt-2 border-t border-[var(--line-soft)] space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-black text-[var(--ink)]">
                <MapPin className="w-3.5 h-3.5" />
                <span>تفاوت اجرایی در شهرها:</span>
              </span>
              <button
                type="button"
                onClick={() => setSelectedCityNote('all')}
                className={`jk-chip !min-h-[30px] !px-2.5 !text-[11px] ${
                  selectedCityNote === 'all' ? 'jk-chip-on' : ''
                }`}
              >
                همه شهرها
              </button>
              {guide.cityNotes.map((cn) => (
                <button
                  key={cn.city}
                  type="button"
                  onClick={() => setSelectedCityNote(cn.city)}
                  className={`jk-chip !min-h-[30px] !px-2.5 !text-[11px] ${
                    selectedCityNote === cn.city ? 'jk-chip-on' : ''
                  }`}
                >
                  {cn.city}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {visibleCityNotes.map((cn) => (
                <div
                  key={cn.city}
                  className="rounded-lg border border-[var(--edge)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink-2)] leading-relaxed"
                >
                  <strong className="text-[var(--ink)]">{cn.city}: </strong>
                  {cn.note}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* LAYER B1: Interactive Checkable Required Documents (Strictly Real Documents) */}
      <section className="jk-card p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-black text-[var(--ink)] flex items-center gap-2">
            <FileText className="w-4 h-4 text-[var(--accent)]" />
            <span>مدارک مورد نیاز (چک‌لیست آماده مراجعه)</span>
          </h2>
          {guide.verifiedDocuments.length > 0 && (
            <span className="text-xs font-bold text-[var(--ink-3)] tabular-nums">
              {completedCount} از {guide.verifiedDocuments.length} آماده شده
            </span>
          )}
        </div>

        {guide.verifiedDocuments.length === 0 ? (
          <p className="text-xs text-[var(--ink-2)]">
            فهرست مدارک این خدمت بسته به استان متفاوت است؛ پیش از مراجعه از اداره مربوطه استعلام بگیرید.
          </p>
        ) : (
          <ul className="space-y-2">
            {guide.verifiedDocuments.map((doc, idx) => {
              const isDone = Boolean(checkedDocs[idx]);
              return (
                <li key={idx}>
                  <button
                    type="button"
                    onClick={() => toggleDocCheck(idx)}
                    className={`w-full flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-right text-xs sm:text-sm transition-colors cursor-pointer ${
                      isDone
                        ? 'border-emerald-600/40 bg-emerald-500/10 text-[var(--ink-2)] line-through'
                        : 'border-[var(--edge)] bg-[var(--paper-2)] text-[var(--ink)] hover:border-[var(--edge-strong)]'
                    }`}
                  >
                    {isDone ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 shrink-0 text-[var(--ink-3)] mt-0.5" />
                    )}
                    <span className="leading-relaxed font-medium">{doc}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* LAYER B2: Numbered Actionable Steps */}
      <section className="jk-card p-4 sm:p-5 space-y-3.5">
        <h2 className="text-base font-black text-[var(--ink)]">مراحل گام‌به‌گام اقدام</h2>
        <ol className="space-y-3">
          {guide.steps.map((step, idx) => (
            <li
              key={idx}
              className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-3.5 flex items-start gap-3"
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-[var(--edge)] bg-[var(--accent-soft)] text-xs font-black text-[var(--accent)] tabular-nums">
                {idx + 1}
              </span>
              <div className="space-y-1 min-w-0">
                <div className="text-xs sm:text-sm font-black text-[var(--ink)]">{step.title}</div>
                <p className="text-xs sm:text-[13px] text-[var(--ink-2)] leading-relaxed">
                  {step.detail}
                </p>
              </div>
            </li>
          ))}
        </ol>

        {guide.nextStep && (
          <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--cat-tint)] p-3.5 text-xs sm:text-[13px] leading-relaxed text-[var(--ink)]">
            <strong className="font-black">توصیه اجرایی: </strong>
            {guide.nextStep}
          </div>
        )}
      </section>

      {/* LAYER B3: Bilingual Arabic Inquiry Phrases */}
      {guide.inquiryQuestions.length > 0 && (
        <section className="jk-card p-4 sm:p-5 space-y-3">
          <h2 className="text-base font-black text-[var(--ink)]">
            جمله عربی آماده برای پرس‌وجو در اداره
          </h2>
          <div className="space-y-2.5">
            {guide.inquiryQuestions.map((q, idx) => (
              <div
                key={idx}
                className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-3.5 space-y-2"
              >
                <div className="text-xs font-bold text-[var(--ink-2)]">{q.fa}</div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p lang="ar" className="text-sm sm:text-base font-black text-[var(--ink)] leading-relaxed">
                    {q.ar}
                  </p>
                  <button
                    type="button"
                    onClick={() => void copyArabic(q.ar)}
                    className="jk-btn !min-h-[34px] !px-3 !text-xs shrink-0"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>کپی عربی</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* LAYER C: Official Portals, Sources & Separated Legacy Research Notes */}
      <section className="jk-card p-4 sm:p-5 space-y-4">
        <h2 className="text-sm font-black text-[var(--ink)] flex items-center gap-2">
          <Globe className="w-4 h-4 text-[var(--accent)]" />
          <span>سامانه‌های رسمی و منابع اطلاعات</span>
        </h2>

        {guide.officialPortals && guide.officialPortals.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {guide.officialPortals
              .filter((p) => isSafeHttpUrl(p.url))
              .map((portal) => (
                <a
                  key={portal.url}
                  href={portal.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="jk-btn jk-btn-primary !min-h-[38px] !px-3.5 !text-xs"
                >
                  <span>{portal.title}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ))}
          </div>
        )}

        {guide.sources && guide.sources.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {guide.sources
              .filter((s) => isSafeHttpUrl(s.url))
              .map((src) => (
                <a
                  key={src.url}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--edge)] bg-[var(--paper-2)] px-2.5 py-1 text-xs font-bold text-[var(--ink)] hover:underline"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>{src.title}</span>
                </a>
              ))}
          </div>
        )}

        {guide.legacyNotes && guide.legacyNotes.length > 0 && (
          <div className="pt-3 border-t border-[var(--line-soft)] space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--ink-3)]">
              <Archive className="w-3.5 h-3.5" />
              <span>یادداشت تاریخی / پژوهشی (مبنای اقدام روز نیست)</span>
            </div>
            {guide.legacyNotes.map((note, idx) => (
              <p key={idx} className="text-xs text-[var(--ink-3)] leading-relaxed">
                {note}
              </p>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
