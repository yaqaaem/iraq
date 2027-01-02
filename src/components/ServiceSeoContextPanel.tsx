import React from 'react';
import { BookOpen, CheckCircle2, Info, Link2, ShieldAlert } from 'lucide-react';
import { getServiceEditorialContent } from '../data/serviceSeoContent';
import { toCleanPath } from '../lib/router';
import { STATIC_SEO_REGISTRY, type SeoRouteEntry } from '../lib/seoRegistry';

interface ServiceSeoContextPanelProps {
  entry: SeoRouteEntry;
  onNavigate: (route: string) => void;
}

const BY_CLEAN_PATH = new Map<string, SeoRouteEntry>(
  STATIC_SEO_REGISTRY.map((e) => [e.cleanPath, e])
);

/**
 * Shared editorial context block rendered BELOW the active interactive tool/service in React.
 * Guarantees 100% content parity between build-time prerendered HTML and post-hydration React DOM:
 * users keep the interactive tool Above the Fold, while essential guidance, calculation method,
 * credible sources, limitations, and crawlable related links remain permanently visible.
 */
export const ServiceSeoContextPanel: React.FC<ServiceSeoContextPanelProps> = ({
  entry,
  onNavigate,
}) => {
  const editorial = getServiceEditorialContent(entry);
  const relatedEntries = entry.relatedPaths
    .map((p) => BY_CLEAN_PATH.get(p))
    .filter((e): e is SeoRouteEntry => Boolean(e && e.indexable && e.cleanPath !== entry.cleanPath))
    .slice(0, 6);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, target: SeoRouteEntry) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(target.legacyHash);
  };

  return (
    <aside
      aria-label="راهنما، روش محاسبه، منابع و حدود اعتبار این بخش"
      data-seo-context-panel="true"
      className="no-print mt-8 rounded-[var(--r-lg)] border border-[var(--edge)] bg-[var(--surface)]/80 p-5 sm:p-6 space-y-5"
    >
      {/* Breadcrumb trail */}
      {entry.breadcrumbs.length > 1 && (
        <nav aria-label="مسیر صفحه" className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--ink-3)]">
          {entry.breadcrumbs.map((b, idx) => {
            const targetEntry = BY_CLEAN_PATH.get(b.path);
            const isLast = idx === entry.breadcrumbs.length - 1;
            return (
              <React.Fragment key={b.path}>
                {idx > 0 && <span aria-hidden="true">/</span>}
                {isLast ? (
                  <span className="font-semibold text-[var(--ink-2)]">{b.name}</span>
                ) : (
                  <a
                    href={toCleanPath(b.path)}
                    onClick={(e) => {
                      if (!targetEntry) return;
                      handleLinkClick(e, targetEntry);
                    }}
                    className="font-semibold text-[var(--accent)] hover:underline"
                  >
                    {b.name}
                  </a>
                )}
              </React.Fragment>
            );
          })}
        </nav>
      )}

      {/* Purpose & Method */}
      <div className="space-y-2">
        <h2 className="text-base font-extrabold text-[var(--ink)] flex items-center gap-2">
          <BookOpen className="size-4 text-[var(--accent)] shrink-0" />
          <span>کاربرد و راهنمای استفاده از «{entry.title}»</span>
        </h2>
        <p className="text-sm leading-7 text-[var(--ink-2)]">{editorial.purpose}</p>
      </div>

      {/* Step-by-step usage */}
      <div className="space-y-2">
        <h3 className="text-sm font-bold text-[var(--ink)] flex items-center gap-1.5">
          <CheckCircle2 className="size-4 text-[var(--accent)] shrink-0" />
          <span>روش استفاده گام‌به‌گام</span>
        </h3>
        <ol className="list-decimal list-inside space-y-1.5 text-xs sm:text-sm leading-7 text-[var(--ink-2)]">
          {editorial.howToUse.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
      </div>

      {/* Method, Sources & Limitations grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <div className="rounded-[var(--r-md)] border border-[var(--edge)] bg-[var(--paper)]/70 p-3.5 space-y-1.5">
          <h3 className="text-xs font-bold text-[var(--ink)] flex items-center gap-1.5">
            <Info className="size-3.5 text-[var(--accent)] shrink-0" />
            <span>روش محاسبه و منابع معتبر</span>
          </h3>
          <p className="text-xs leading-6 text-[var(--ink-2)]">{editorial.methodOrCriteria}</p>
          <p className="text-xs leading-6 text-[var(--ink-3)]">
            <strong className="text-[var(--ink-2)]">منابع مرجع: </strong>
            {editorial.credibleSources}
          </p>
          <p className="text-[11px] text-[var(--ink-3)]">{editorial.geographicCoverage}</p>
        </div>

        <div className="rounded-[var(--r-md)] border border-[var(--edge)] bg-[var(--paper)]/70 p-3.5 space-y-1.5">
          <h3 className="text-xs font-bold text-[var(--ink)] flex items-center gap-1.5">
            <ShieldAlert className="size-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>محدودیت‌ها و نکته اعتبارسنجی</span>
          </h3>
          <p className="text-xs leading-6 text-[var(--ink-2)]">{editorial.limitations}</p>
          <p className="text-[11px] text-[var(--ink-3)]">
            آخرین بازبینی محتوایی این بخش: <span className="font-mono">{entry.contentLastMod}</span>
          </p>
        </div>
      </div>

      {/* Related clean internal links */}
      {relatedEntries.length > 0 && (
        <div className="pt-3 border-t border-[var(--edge)] space-y-2.5">
          <h3 className="text-xs font-bold text-[var(--ink-2)] flex items-center gap-1.5">
            <Link2 className="size-3.5 text-[var(--accent)] shrink-0" />
            <span>بخش‌های مرتبط در عراقیار</span>
          </h3>
          <div className="flex flex-wrap gap-2">
            {relatedEntries.map((rel) => (
              <a
                key={rel.cleanPath}
                href={rel.cleanPath}
                onClick={(e) => handleLinkClick(e, rel)}
                className="inline-flex items-center px-3 py-1.5 rounded-[var(--r-sm)] border border-[var(--edge)] bg-[var(--paper)] text-xs font-semibold text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
              >
                {rel.title}
              </a>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
};
