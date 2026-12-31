import React, { useEffect, useState } from 'react';
import { BookMarked, ChevronLeft, FileCheck2 } from 'lucide-react';
import { getDossiersForRoute, loadDossiersIndex, type DossierUnit } from '../lib/dossiers';

interface SectionDossierBannerProps {
  route: string;
  onNavigate: (route: string) => void;
}

export const SectionDossierBanner: React.FC<SectionDossierBannerProps> = ({
  route,
  onNavigate,
}) => {
  const [matched, setMatched] = useState<DossierUnit[]>([]);

  useEffect(() => {
    let active = true;
    void loadDossiersIndex().then((idx) => {
      if (active) {
        setMatched(getDossiersForRoute(idx, route));
      }
    });
    return () => {
      active = false;
    };
  }, [route]);

  if (matched.length === 0) return null;

  return (
    <section
      aria-label="پرونده پژوهشی مستند این بخش"
      className="no-print mt-8 jk-card p-4 sm:p-5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="iy-icon-badge size-8">
            <FileCheck2 className="size-4" strokeWidth={1.75} />
          </span>
          <div>
            <h2 className="text-sm font-black text-[var(--ink)]">
              پرونده جامع و مستند این بخش
            </h2>
            <p className="text-[11.5px] text-[var(--ink-3)]">
              جمع‌بندی مستند همراه با منابع رسمی و جزئیات اجرایی
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('#/dossiers')}
          className="text-xs font-extrabold text-[var(--accent)] hover:underline underline-offset-4 cursor-pointer"
        >
          مشاهده همه راهنماها و پرونده‌ها
        </button>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {matched.map((unit) => (
          <button
            key={unit.id}
            type="button"
            onClick={() => onNavigate(`#/dossier/${unit.id}`)}
            className="group flex items-start justify-between gap-3 rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)]/70 p-3 text-right hover:border-[var(--edge-strong)] hover:bg-[var(--surface)] transition-colors cursor-pointer"
          >
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-extrabold">
                <span className="rounded border border-[var(--edge)] bg-[var(--accent-soft)] px-2 py-0.5 text-[var(--accent)]">
                  {unit.category}
                </span>
              </div>
              <div className="text-xs sm:text-[13px] font-black text-[var(--ink)] leading-snug">
                {unit.title}
              </div>
              {unit.summary && (
                <p className="text-[11.5px] text-[var(--ink-2)] line-clamp-2 leading-relaxed">
                  {unit.summary}
                </p>
              )}
            </div>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-[var(--edge)] bg-[var(--surface)] text-[var(--ink-2)] group-hover:-translate-x-0.5 transition-transform">
              <ChevronLeft className="size-4" />
            </span>
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1.5 text-[11px] text-[var(--ink-3)]">
        <BookMarked className="size-3.5 shrink-0" />
        <span>مطالعه متن کامل با منابع رسمی در آرشیو راهنماهای عراقیار.</span>
      </div>
    </section>
  );
};
