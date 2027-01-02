import React from 'react';
import { ArrowLeft, Compass, FileCheck2, HeartHandshake, Home, Wrench } from 'lucide-react';

interface NotFoundPageProps {
  requestedPath: string;
  onNavigate: (route: string) => void;
}

export const NotFoundPage: React.FC<NotFoundPageProps> = ({ requestedPath, onNavigate }) => {
  return (
    <section className="max-w-2xl mx-auto py-8 space-y-6" aria-labelledby="not-found-h">
      <div className="jk-card p-6 sm:p-8 text-center space-y-4">
        <div className="inline-flex items-center justify-center rounded-full border border-[var(--edge)] bg-[var(--paper-2)] px-4 py-1 text-xs font-bold text-[var(--ink-3)] ltr-inline tabular-nums">
          HTTP 404
        </div>
        <h1 id="not-found-h" className="text-[22px] sm:text-[26px] font-extrabold text-[var(--ink)]">
          نشانی درخواستی در عراقیار پیدا نشد
        </h1>
        <p className="text-[13.5px] leading-relaxed text-[var(--ink-2)] max-w-lg mx-auto">
          صفحه‌ای که به‌دنبال آن هستید ممکن است منتقل شده یا نشانی آن اشتباه وارد شده باشد. مسیرهای اصلی زیر مستقیماً در دسترس هستند:
        </p>
        {requestedPath && (
          <div className="text-[11.5px] text-[var(--ink-3)] ltr-inline break-all bg-[var(--paper-2)] rounded-[var(--r-sm)] px-3 py-1.5 inline-block max-w-full">
            {requestedPath}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 text-right">
          {[
            { label: 'صفحه اصلی عراقیار', href: '/', route: '#/', icon: Home },
            { label: 'هم‌سفری رایگان عتبات و مرزها', href: '/community/free-carpool/', route: '#/community/ziyarat', icon: HeartHandshake },
            { label: 'فهرست ابزارها و محاسبه‌گرها', href: '/tools/', route: '#/tools', icon: Wrench },
            { label: 'آرشیو ۷۳ پرونده مستند', href: '/dossiers/', route: '#/dossiers', icon: FileCheck2 },
            { label: 'مسیر تازه‌وارد به عراق', href: '/newcomer/', route: '#/newcomer', icon: Compass },
          ].map((link) => {
            const Icon = link.icon;
            return (
              <a
                key={link.href}
                href={link.href}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(link.route);
                }}
                className="flex items-center justify-between gap-2 rounded-[var(--r)] border border-[var(--edge)] bg-[var(--surface)] px-3.5 py-2.5 text-[13px] font-bold text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <Icon className="size-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
                  <span>{link.label}</span>
                </span>
                <ArrowLeft className="size-3.5 shrink-0" aria-hidden="true" />
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
};
