import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        title="نصب عراقیار روی گوشی یا رایانه"
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-[var(--edge-strong)] bg-[var(--ink)] px-2.5 text-[12px] font-extrabold text-[var(--paper)] shadow-[var(--sh-sm)] transition-transform hover:-translate-y-px cursor-pointer whitespace-nowrap"
      >
        <Download className="size-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">نصب برنامه</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="راهنمای نصب روی آیفون و آیپد"
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-[var(--edge)] bg-[var(--surface)] px-2.5 text-[12px] font-extrabold text-[var(--ink)] shadow-[var(--sh-sm)] cursor-pointer whitespace-nowrap"
        >
          <Download className="size-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">نصب روی آیفون</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="jk-card w-full max-w-sm p-5 space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-black text-[var(--ink)]">نصب عراقیار روی آیفون / آیپد</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="بستن"
                  className="p-1 rounded hover:bg-[var(--paper-2)] cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>
              <ol className="text-xs leading-6 text-[var(--ink-2)] space-y-1.5 list-decimal list-inside">
                <li>
                  در مرورگر Safari دکمه اشتراک‌گذاری (<Share className="inline size-3.5 mx-0.5" />) در نوار پایین را لمس کنید.
                </li>
                <li>
                  صفحه را به پایین بکشید و گزینه <strong>Add to Home Screen</strong> (افزودن به صفحه اصلی) را انتخاب کنید.
                </li>
                <li>
                  دکمه <strong>Add</strong> را بزنید تا آیکون عراقیار روی صفحه گوشی قرار بگیرد.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="jk-btn jk-btn-primary w-full justify-center !min-h-[38px] !text-xs"
              >
                متوجه شدم
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
