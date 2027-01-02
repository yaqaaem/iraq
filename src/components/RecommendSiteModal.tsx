import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Link2,
  MessageCircle,
  MessageSquare,
  QrCode,
  Send,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import {
  buildShareMessage,
  buildSmsShareUrl,
  buildTelegramShareUrl,
  buildWhatsAppShareUrl,
  SHARE_PRESETS,
  SITE_SHARE_DOMAIN,
  SITE_SHARE_URL,
  type SharePresetId,
} from '../lib/recommendSite';

interface RecommendSiteModalProps {
  open: boolean;
  onClose: () => void;
  initialPreset?: SharePresetId;
}

export const RecommendSiteModal: React.FC<RecommendSiteModalProps> = ({
  open,
  onClose,
  initialPreset = 'general',
}) => {
  const [presetId, setPresetId] = useState<SharePresetId>(initialPreset);
  const [copiedMode, setCopiedMode] = useState<'none' | 'message' | 'link'>('none');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [nativeShareDone, setNativeShareDone] = useState(false);

  useEffect(() => {
    if (open) {
      setPresetId(initialPreset);
    }
  }, [open, initialPreset]);

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || qrDataUrl) return;
    let active = true;
    QRCode.toDataURL(SITE_SHARE_URL, {
      width: 168,
      margin: 1,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, qrDataUrl]);

  if (!open) return null;

  const fullMessage = buildShareMessage(presetId);
  const telegramUrl = buildTelegramShareUrl(presetId);
  const whatsAppUrl = buildWhatsAppShareUrl(presetId);
  const smsUrl = buildSmsShareUrl(presetId);

  const copyText = async (text: string, mode: 'message' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode(mode);
      window.setTimeout(() => {
        setCopiedMode((curr) => (curr === mode ? 'none' : curr));
      }, 2200);
    } catch {
      // Fallback for restricted clipboard environments
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopiedMode(mode);
        window.setTimeout(() => {
          setCopiedMode((curr) => (curr === mode ? 'none' : curr));
        }, 2200);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    try {
      await navigator.share({
        title: 'عراقیار — راهنمای ایرانیان مقیم عراق و طلاب نجف',
        text: fullMessage.replace(`\n${SITE_SHARE_URL}`, ''),
        url: SITE_SHARE_URL,
      });
      setNativeShareDone(true);
      window.setTimeout(() => setNativeShareDone(false), 2200);
    } catch {
      // User cancelled native share sheet
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-[2px] anim-fade"
      role="dialog"
      aria-modal="true"
      aria-labelledby="recommend-site-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-[var(--r-lg)] border border-[var(--edge-strong)] bg-[var(--surface)] shadow-[var(--sh-xl)] p-4 sm:p-6 space-y-4 anim-pop"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-[var(--accent)]">
              <Sparkles className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
              <span>همراهی شما باعث رشد سریع‌تر عراقیار می‌شود</span>
            </div>
            <h2 id="recommend-site-title" className="text-[17px] sm:text-[19px] font-extrabold text-[var(--ink)]">
              معرفی عراقیار به دوستانتان
            </h2>
            <p className="text-[12.5px] text-[var(--ink-2)] leading-relaxed">
              متن آماده زیر را با یک کلیک کپی کنید یا مستقیم در تلگرام، واتساپ و گروه‌های ایرانیان عراق بفرستید.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پنجره معرفی سایت"
            className="flex size-8 shrink-0 items-center justify-center rounded-[var(--r-sm)] text-[var(--ink-3)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
          >
            <X className="size-4" strokeWidth={1.85} />
          </button>
        </div>

        {/* Audience Preset Selector */}
        <div className="space-y-1.5">
          <div className="text-[11.5px] font-semibold text-[var(--ink-3)]">انتخاب لحن پیام معرفی:</div>
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="انتخاب متن معرفی">
            {SHARE_PRESETS.map((preset) => {
              const active = preset.id === presetId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setPresetId(preset.id)}
                  className={`rounded-[var(--r-sm)] border px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'border-[var(--edge)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:border-[var(--edge-strong)] hover:text-[var(--ink)]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Message Preview + QR Code */}
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_144px] gap-3 items-stretch">
          <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-3.5 flex flex-col justify-between gap-2.5">
            <p className="text-[12.5px] leading-relaxed text-[var(--ink)] whitespace-pre-line">
              {fullMessage}
            </p>
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--line-soft)]">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[var(--accent)] ltr-inline">
                <Link2 className="size-3.5 shrink-0" aria-hidden="true" />
                {SITE_SHARE_URL}
              </span>
              <button
                type="button"
                onClick={() => void copyText(SITE_SHARE_URL, 'link')}
                className="inline-flex items-center gap-1 rounded-[var(--r-sm)] border border-[var(--edge)] bg-[var(--surface)] px-2.5 py-1 text-[11.5px] font-bold text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors cursor-pointer shrink-0"
              >
                {copiedMode === 'link' ? (
                  <>
                    <Check className="size-3.5 text-emerald-600" aria-hidden="true" />
                    <span>کپی شد</span>
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" aria-hidden="true" />
                    <span>کپی لینک</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--surface)] p-2.5 flex flex-col items-center justify-center gap-1.5 text-center">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`کد QR سایت ${SITE_SHARE_DOMAIN}`}
                className="size-28 rounded-[var(--r-sm)] border border-[var(--line-soft)] bg-white p-1"
              />
            ) : (
              <div className="size-28 flex items-center justify-center rounded-[var(--r-sm)] bg-[var(--paper-2)] text-[var(--ink-3)]">
                <QrCode className="size-8" aria-hidden="true" />
              </div>
            )}
            <span className="text-[10.5px] font-medium text-[var(--ink-3)] leading-snug">
              اسکن مستقیم با دوربین گوشی
            </span>
          </div>
        </div>

        {/* Primary Copy & Native Share Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void copyText(fullMessage, 'message')}
            className="jk-btn jk-btn-primary h-10.5 text-[13px] w-full"
          >
            {copiedMode === 'message' ? (
              <>
                <Check className="size-4" strokeWidth={2} aria-hidden="true" />
                <span>متن معرفی و لینک کپی شد</span>
              </>
            ) : (
              <>
                <Copy className="size-4" strokeWidth={1.85} aria-hidden="true" />
                <span>کپی متن معرفی + لینک</span>
              </>
            )}
          </button>

          {canNativeShare ? (
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="jk-btn h-10.5 text-[13px] w-full"
            >
              {nativeShareDone ? (
                <>
                  <Check className="size-4 text-emerald-600" strokeWidth={2} aria-hidden="true" />
                  <span>با موفقیت به اشتراک گذاشته شد</span>
                </>
              ) : (
                <>
                  <Share2 className="size-4 text-[var(--accent)]" strokeWidth={1.85} aria-hidden="true" />
                  <span>اشتراک‌گذاری سریع با گوشی</span>
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void copyText(SITE_SHARE_URL, 'link')}
              className="jk-btn h-10.5 text-[13px] w-full"
            >
              {copiedMode === 'link' ? (
                <>
                  <Check className="size-4 text-emerald-600" strokeWidth={2} aria-hidden="true" />
                  <span>لینک emam.my کپی شد</span>
                </>
              ) : (
                <>
                  <Link2 className="size-4 text-[var(--accent)]" strokeWidth={1.85} aria-hidden="true" />
                  <span>کپی آدرس emam.my</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Direct Messenger Share Links */}
        <div className="pt-2 border-t border-[var(--line-soft)] flex flex-wrap items-center gap-2">
          <span className="text-[11.5px] font-semibold text-[var(--ink-3)] me-1">ارسال مستقیم در:</span>
          <a
            href={telegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-[var(--r-sm)] border border-[var(--edge)] bg-[var(--paper-2)] px-3 text-[12px] font-bold text-[var(--ink)] hover:border-[#229ED9] hover:text-[#229ED9] transition-colors"
          >
            <Send className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
            <span>تلگرام</span>
          </a>
          <a
            href={whatsAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-[var(--r-sm)] border border-[var(--edge)] bg-[var(--paper-2)] px-3 text-[12px] font-bold text-[var(--ink)] hover:border-emerald-600 hover:text-emerald-700 transition-colors"
          >
            <MessageCircle className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
            <span>واتساپ</span>
          </a>
          <a
            href={smsUrl}
            className="inline-flex h-9 items-center gap-1.5 rounded-[var(--r-sm)] border border-[var(--edge)] bg-[var(--paper-2)] px-3 text-[12px] font-bold text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
          >
            <MessageSquare className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
            <span>پیامک (SMS)</span>
          </a>
        </div>
      </div>
    </div>
  );
};
