import React, { useEffect, useState } from 'react';
import { Download, Image as ImageIcon, X } from 'lucide-react';
import {
  downloadDataUrlPng,
  renderShareCardPngDataUrl,
  type ShareCardSpec,
} from '../lib/shareCard';

interface ShareCardModalProps {
  open: boolean;
  onClose: () => void;
  spec: Omit<ShareCardSpec, 'format'>;
  filenamePrefix?: string;
}

export const ShareCardModal: React.FC<ShareCardModalProps> = ({
  open,
  onClose,
  spec,
  filenamePrefix = 'iraqyar-card',
}) => {
  const [format, setFormat] = useState<'square' | 'story'>('square');
  const [previewUrl, setPreviewUrl] = useState('');

  useEffect(() => {
    if (!open) return;
    const url = renderShareCardPngDataUrl({ ...spec, format });
    setPreviewUrl(url);
  }, [open, spec, format]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ساخت کارت تصویری اشتراک‌گذاری"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/55 backdrop-blur-[2px] anim-fade"
      onClick={onClose}
    >
      <div
        className="jk-card anim-pop w-full max-w-lg overflow-hidden shadow-[var(--sh-xl)] flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-[var(--edge)] bg-[var(--surface)] px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-black text-[var(--ink)]">
            <ImageIcon className="size-4 text-[var(--accent)]" />
            <span>کارت تصویری آماده اشتراک‌گذاری (PNG)</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="p-1.5 rounded hover:bg-[var(--hover)] text-[var(--ink-2)] cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto">
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setFormat('square')}
              className={`rounded-md border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                format === 'square'
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'border-[var(--edge)] bg-[var(--surface)] text-[var(--ink-2)]'
              }`}
            >
              مربعی ۱:۱ (تلگرام / ایتا / واتس‌اپ)
            </button>
            <button
              type="button"
              onClick={() => setFormat('story')}
              className={`rounded-md border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                format === 'story'
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'border-[var(--edge)] bg-[var(--surface)] text-[var(--ink-2)]'
              }`}
            >
              استوری ۹:۱۶ (اینستاگرام / وضعیت)
            </button>
          </div>

          {previewUrl && (
            <div className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-2 flex justify-center">
              <img
                src={previewUrl}
                alt={spec.title}
                className={`rounded-lg shadow-sm ${
                  format === 'story' ? 'max-h-[52vh] w-auto' : 'max-h-[48vh] w-auto'
                }`}
              />
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-[var(--ink-3)]">
              ساخته‌شده کاملاً آفلاین روی مرورگر شما
            </span>
            <button
              type="button"
              disabled={!previewUrl}
              onClick={() => {
                if (!previewUrl) return;
                downloadDataUrlPng(`${filenamePrefix}-${format}.png`, previewUrl);
              }}
              className="jk-btn jk-btn-primary !text-xs"
            >
              <Download className="size-4" />
              <span>دانلود تصویر PNG</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
