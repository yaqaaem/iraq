import React, { useState } from 'react';
import { ArrowLeft, Check, Copy, ExternalLink } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { RecordMetaLine } from '../components/RecordMetaLine';
import { isSafeHttpUrl } from '../lib/text';
import type { GuideRecord } from '../types/data';

interface GuidePageProps {
  guide?: GuideRecord;
  allGuides: GuideRecord[];
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onNavigate: (route: string) => void;
  onBack: () => void;
}

export const GuidePage: React.FC<GuidePageProps> = ({
  guide,
  allGuides,
  isBookmarked,
  onToggleBookmark,
  onNavigate,
  onBack,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // Ignore clipboard failures in restricted frames
    }
  };

  if (!guide) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="راهنماهای کاربردی استقرار و امور اداری در عراق"
          subtitle="هر راهنما شامل مخاطب، شهر، نام عربی خدمت، مرجع پاسخ‌گو، مدارک، مراحل و پرسش‌های آماده فارسی و عربی برای استعلام مستقیم است."
          onBack={onBack}
        />

        <button
          type="button"
          onClick={() => onNavigate('#/newcomer')}
          className="w-full text-right p-4 sm:p-5 rounded-2xl bg-[var(--yellow)] text-[#111] border border-[var(--edge-strong)] shadow-[var(--sh)] jk-press transition-colors flex items-center justify-between gap-3 cursor-pointer"
        >
          <div>
            <div className="text-base font-bold">مسیر چهارمرحله‌ای «تازه وارد عراق شده‌ام»</div>
            <div className="text-xs text-white/85 mt-0.5">
              چک‌لیست یکپارچه پیش از حرکت، روزهای اول، خانه و اقامت، مدرسه و درمان
            </div>
          </div>
          <ArrowLeft className="w-5 h-5 shrink-0" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {allGuides.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() =>
                onNavigate(g.itemNumber === 26 ? '#/tool/26' : `#/guide/${g.itemNumber}`)
              }
              className="text-right jk-card p-4 sm:p-5 hover:border-[var(--edge-strong)] jk-press transition-colors space-y-1.5 cursor-pointer"
            >
              <div className="text-xs text-[var(--ink)] font-black font-medium">
                {g.arabicServiceName}
              </div>
              <div className="text-base font-bold">{g.title}</div>
              <div className="text-xs text-[var(--ink-2)]">
                {g.city} · {g.scope}
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={guide.title}
        subtitle={`نام عربی خدمت: ${guide.arabicServiceName}`}
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      {/* Metadata overview */}
      <section className="jk-card p-4 sm:p-5 space-y-4">
        <RecordMetaLine record={guide} />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs sm:text-sm pt-2 border-t border-[var(--line-soft)]">
          <div>
            <span className="text-[var(--ink-2)] block">مخاطب</span>
            <strong className="font-semibold">{guide.audience}</strong>
          </div>
          <div>
            <span className="text-[var(--ink-2)] block">شهر / دامنه</span>
            <strong className="font-semibold">{guide.city} · {guide.scope}</strong>
          </div>
          <div>
            <span className="text-[var(--ink-2)] block">مرجع پاسخ‌گو</span>
            <strong className="font-semibold">{guide.authority}</strong>
          </div>
          <div>
            <span className="text-[var(--ink-2)] block">هزینه و واحد</span>
            <span>{guide.costAndUnit}</span>
          </div>
          <div>
            <span className="text-[var(--ink-2)] block">مهلت و زمان‌بندی</span>
            <span>{guide.deadline}</span>
          </div>
          <div>
            <span className="text-[var(--ink-2)] block">قدم بعدی پیشنهادی</span>
            <span>{guide.nextStep}</span>
          </div>
        </div>

        {isSafeHttpUrl(guide.primaryLink) && (
          <div>
            <a
              href={guide.primaryLink}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-4 rounded-xl bg-[var(--ink)] text-[var(--paper)] border border-[var(--ink)] shadow-[var(--sh-sm)] jk-press text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <span>ورود به پیوند اصلی خدمت</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        )}
      </section>

      {/* Documents */}
      <section className="jk-card p-4 sm:p-5 space-y-3">
        <h2 className="text-base font-bold">مدارک و پیش‌نیازهای اصلی</h2>
        <ul className="space-y-2 list-disc list-inside text-sm text-[#292524] dark:text-[#E7E5E4]">
          {guide.verifiedDocuments.map((doc, idx) => (
            <li key={idx}>{doc}</li>
          ))}
        </ul>
      </section>

      {/* Steps */}
      <section className="jk-card p-4 sm:p-5 space-y-3">
        <h2 className="text-base font-bold">مراحل پیگیری</h2>
        <div className="space-y-3">
          {guide.steps.map((step, idx) => (
            <div
              key={idx}
              className="p-4 rounded-xl bg-[var(--paper-2)] border border-[var(--edge)]"
            >
              <h3 className="text-sm sm:text-base font-bold">{step.title}</h3>
              <p className="mt-1 text-xs sm:text-sm text-[#44403C] dark:text-[#D6D3D1]">
                {step.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Bilingual Inquiry Questions */}
      <section className="jk-card p-4 sm:p-5 space-y-3">
        <div>
          <h2 className="text-base font-bold">پرسش‌های آماده فارسی و عربی برای استعلام حضوری یا تلفنی</h2>
          <p className="text-xs text-[var(--ink-2)] mt-0.5">
            برای بخش‌هایی که دستورالعمل آن‌ها تغییر می‌کند، می‌توانید این پرسش‌ها را مستقیم به کارمند یا مرجع مربوط نشان دهید یا کپی کنید.
          </p>
        </div>

        <div className="space-y-3">
          {guide.inquiryQuestions.map((q, idx) => {
            const key = `q-${idx}`;
            return (
              <div
                key={key}
                className="p-4 rounded-[var(--r)] bg-[var(--paper-2)] border border-[var(--edge)] space-y-2"
              >
                <p className="text-sm font-medium">{q.fa}</p>
                <div className="flex items-start justify-between gap-3 pt-2 border-t border-[var(--edge)]">
                  <p className="text-sm font-semibold text-[var(--ink)] font-black">{q.ar}</p>
                  <button
                    type="button"
                    onClick={() => handleCopy(q.ar, key)}
                    className="min-h-[40px] px-3 rounded-lg border border-[var(--edge)] bg-[var(--surface)] text-xs font-medium inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    {copiedKey === key ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>کپی شد</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>کپی عربی</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
