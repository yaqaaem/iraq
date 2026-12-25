import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Mail,
  MessageSquarePlus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { CITIES } from '../data/catalog';
import {
  FEEDBACK_KIND_LABELS,
  buildChannelLinks,
  buildFeedbackJsonPatch,
  deleteFeedbackSubmission,
  formatFeedbackReportText,
  loadSavedFeedback,
  postFeedbackToEndpoint,
  resolveRouteDataInfo,
  saveFeedbackSubmission,
  type FeedbackContextTarget,
  type FeedbackKind,
  type FeedbackSubmission,
} from '../lib/feedback';
import { useToast } from './Toast';
import type { CityId, SiteFeedbackConfig } from '../types/data';

interface FeedbackModalProps {
  open: boolean;
  target: FeedbackContextTarget | null;
  defaultCity: CityId;
  feedbackConfig?: SiteFeedbackConfig;
  onClose: () => void;
}

export const FeedbackModal: React.FC<FeedbackModalProps> = ({
  open,
  target,
  defaultCity,
  feedbackConfig,
  onClose,
}) => {
  const { showToast } = useToast();
  const [tab, setTab] = useState<'form' | 'history'>('form');
  const [kind, setKind] = useState<FeedbackKind>('content_correction');
  const [currentText, setCurrentText] = useState('');
  const [suggestedText, setSuggestedText] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [city, setCity] = useState<string>(defaultCity);
  const [contact, setContact] = useState('');
  const [sending, setSending] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string>('');
  const [history, setHistory] = useState<FeedbackSubmission[]>(() => loadSavedFeedback());

  const resolvedInfo = useMemo(() => {
    if (!target) return resolveRouteDataInfo('#/');
    const fallback = resolveRouteDataInfo(target.route, target.sectionTitle);
    return {
      sectionTitle: target.sectionTitle || fallback.sectionTitle,
      dataFile: target.dataFile || fallback.dataFile,
    };
  }, [target]);

  useEffect(() => {
    if (!open) return;
    setTab('form');
    setKind(target?.defaultKind ?? 'content_correction');
    setCurrentText(target?.itemTitle ? `مورد: ${target.itemTitle}` : '');
    setSuggestedText('');
    setSourceUrl('');
    setCity(defaultCity);
    setSavedNotice('');
    setHistory(loadSavedFeedback());
  }, [open, target, defaultCity]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !target) return null;

  const createdIso = new Date().toISOString();
  const previewReport = formatFeedbackReportText({
    createdAt: createdIso,
    kind,
    route: target.route,
    sectionTitle: resolvedInfo.sectionTitle,
    itemTitle: target.itemTitle,
    dataFile: resolvedInfo.dataFile,
    currentText,
    suggestedText: suggestedText || '...',
    sourceUrl,
    city,
    contact,
  });

  const persistEntry = (channel: FeedbackSubmission['deliveryChannel']): FeedbackSubmission => {
    const entry: FeedbackSubmission = {
      id: `fb-${Date.now()}`,
      createdAt: new Date().toISOString(),
      kind,
      route: target.route,
      sectionTitle: resolvedInfo.sectionTitle,
      itemTitle: target.itemTitle,
      dataFile: resolvedInfo.dataFile,
      currentText: currentText.trim() || undefined,
      suggestedText: suggestedText.trim(),
      sourceUrl: sourceUrl.trim() || undefined,
      city,
      contact: contact.trim() || undefined,
      deliveryChannel: channel,
    };
    const next = saveFeedbackSubmission(entry);
    setHistory(next);
    return entry;
  };

  const validateText = () => {
    if (suggestedText.trim().length < 5) {
      showToast('لطفاً توضیح اصلاح یا پیشنهاد خود را (حداقل ۵ حرف) بنویسید.');
      return false;
    }
    return true;
  };

  const handleDirectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateText()) return;

    const endpoint = feedbackConfig?.endpoint?.trim();
    if (endpoint) {
      setSending(true);
      const entry = persistEntry('endpoint');
      const res = await postFeedbackToEndpoint(endpoint, entry);
      setSending(false);
      if (res.ok) {
        setSavedNotice('اصلاحیه شما با موفقیت به سرور سایت ارسال و یک نسخه در بایگانی شما ذخیره شد.');
        showToast('پیشنهاد شما با موفقیت ارسال شد.');
        return;
      }
      setSavedNotice(
        `ارسال خودکار با خطا مواجه شد (${res.error})؛ متن گزارش در بایگانی شما ذخیره شد و می‌توانید با دکمه‌های زیر کپی یا ارسال کنید.`
      );
      return;
    }

    const entry = persistEntry('copied');
    const txt = formatFeedbackReportText(entry);
    try {
      await navigator.clipboard.writeText(txt);
      setSavedNotice(
        'گزارش در بایگانی شما ذخیره و متن آماده آن کپی شد؛ اکنون می‌توانید آن را در تلگرام، واتساپ یا ایمیل ارسال کنید.'
      );
      showToast('گزارش ذخیره و در حافظه کپی شد.');
    } catch {
      setSavedNotice('گزارش در بایگانی شما ذخیره شد؛ از دکمه‌های زیر برای ارسال یا دانلود JSON استفاده کنید.');
      showToast('گزارش در دستگاه شما ذخیره شد.');
    }
  };

  const handleDownloadJson = () => {
    if (!validateText()) return;
    const entry = persistEntry('json');
    const json = JSON.stringify(buildFeedbackJsonPatch(entry), null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `iraqyar-feedback-${entry.id}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('فایل JSON اصلاحیه آماده ارسال دانلود شد.');
  };

  const channels = buildChannelLinks(
    previewReport,
    `${FEEDBACK_KIND_LABELS[kind]} — ${resolvedInfo.sectionTitle}`,
    feedbackConfig
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ارسال اصلاح محتوا و پیشنهاد بخش جدید"
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/55 p-3 sm:p-5 backdrop-blur-[2px] anim-fade"
      onClick={onClose}
    >
      <div
        className="jk-card anim-pop w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-[var(--edge)] bg-[var(--paper-2)]">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-black text-[var(--ink)] flex items-center gap-2">
              <MessageSquarePlus className="size-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
              <span className="truncate">اصلاح محتوا و پیشنهاد بهبود عراقیار</span>
            </h2>
            <p className="text-[11.5px] text-[var(--ink-3)] truncate mt-0.5">
              بخش هدف: {resolvedInfo.sectionTitle} · فایل: <span className="ltr-inline font-mono">{resolvedInfo.dataFile}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پنجره"
            className="flex size-9 shrink-0 items-center justify-center rounded-md border border-[var(--edge)] bg-[var(--surface)] hover:bg-[var(--hover)] cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center gap-2 px-4 sm:px-5 pt-3 pb-2 border-b border-[var(--line-soft)] bg-[var(--surface)]">
          <button
            type="button"
            onClick={() => setTab('form')}
            className={`jk-chip !min-h-[36px] !text-xs ${tab === 'form' ? 'jk-chip-on' : ''}`}
          >
            ثبت اصلاحیه یا پیشنهاد جدید
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`jk-chip !min-h-[36px] !text-xs ${tab === 'history' ? 'jk-chip-on' : ''}`}
          >
            ارسال‌های من ({history.length})
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {tab === 'form' ? (
            <form onSubmit={handleDirectSubmit} className="space-y-4">
              {savedNotice && (
                <div
                  role="status"
                  className="rounded-xl border border-[var(--edge-strong)] bg-[var(--mint)]/35 p-3 text-xs font-bold text-[var(--ink)] flex items-start gap-2"
                >
                  <CheckCircle2 className="size-4 text-[var(--success)] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{savedNotice}</span>
                </div>
              )}

              {/* Kind selector */}
              <div>
                <span className="block text-xs font-black text-[var(--ink-2)] mb-1.5">
                  نوع درخواست شما
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(Object.keys(FEEDBACK_KIND_LABELS) as FeedbackKind[]).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setKind(k)}
                      className={`text-right px-3 py-2.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                        kind === k
                          ? 'border-[var(--edge-strong)] bg-[var(--cat-tint)] text-[var(--ink)] shadow-[var(--sh-sm)]'
                          : 'border-[var(--edge)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {FEEDBACK_KIND_LABELS[k]}
                    </button>
                  ))}
                </div>
              </div>

              {kind !== 'new_section' && (
                <div>
                  <label htmlFor="fb-current" className="block text-xs font-bold mb-1">
                    متن یا مورد فعلی که نیاز به اصلاح دارد (اختیاری)
                  </label>
                  <input
                    id="fb-current"
                    type="text"
                    value={currentText}
                    onChange={(e) => setCurrentText(e.target.value)}
                    placeholder="مثلاً: شماره تلفن درمانگاه یا تعرفه بسته اینترنت..."
                    className="jk-field w-full min-h-[42px] px-3 text-sm"
                  />
                </div>
              )}

              <div>
                <label htmlFor="fb-suggested" className="block text-xs font-bold mb-1">
                  {kind === 'new_section'
                    ? 'شرح بخش یا ابزار پیشنهادی شما برای عراقیار *'
                    : 'متن دقیق اصلاح‌شده یا پیشنهاد شما *'}
                </label>
                <textarea
                  id="fb-suggested"
                  rows={4}
                  required
                  value={suggestedText}
                  onChange={(e) => setSuggestedText(e.target.value)}
                  placeholder={
                    kind === 'new_section'
                      ? 'مثلاً: اضافه کردن بخش راهنمای ثبت‌نام سیم‌کارت در فرودگاه نجف یا محاسبه‌گر...'
                      : 'اطلاعات صحیح، شماره جدید، توضیح دقیق‌تر یا تغییر پیشنهادی را بنویسید...'
                  }
                  className="jk-field w-full p-3 text-sm leading-relaxed"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="fb-city" className="block text-xs font-bold mb-1">
                    شهر مرتبط
                  </label>
                  <select
                    id="fb-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="jk-field w-full min-h-[42px] px-3 text-xs font-bold cursor-pointer"
                  >
                    <option value="سراسری عراق">سراسری عراق</option>
                    {CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="fb-src" className="block text-xs font-bold mb-1">
                    لینک منبع معتبر (اختیاری)
                  </label>
                  <input
                    id="fb-src"
                    type="url"
                    dir="ltr"
                    value={sourceUrl}
                    onChange={(e) => setSourceUrl(e.target.value)}
                    placeholder="https://..."
                    className="jk-field w-full min-h-[42px] px-3 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="fb-contact" className="block text-xs font-bold mb-1">
                    نام یا راه ارتباطی (اختیاری)
                  </label>
                  <input
                    id="fb-contact"
                    type="text"
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder="آیدی تلگرام یا ایمیل"
                    className="jk-field w-full min-h-[42px] px-3 text-xs"
                  />
                </div>
              </div>

              {/* Primary & Multi-channel Actions */}
              <div className="pt-3 border-t border-[var(--line-soft)] space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={sending}
                    className="jk-btn jk-btn-primary !min-h-[42px]"
                  >
                    <Send className="size-4" aria-hidden="true" />
                    <span>
                      {sending
                        ? 'در حال ارسال...'
                        : feedbackConfig?.endpoint
                        ? 'ارسال مستقیم اصلاحیه'
                        : 'ثبت و کپی گزارش آماده'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadJson}
                    className="jk-btn !min-h-[42px]"
                  >
                    <Download className="size-4" aria-hidden="true" />
                    <span>دانلود فایل JSON</span>
                  </button>
                </div>

                {suggestedText.trim().length >= 5 && (
                  <div className="flex flex-wrap items-center gap-2 text-xs pt-1">
                    <span className="text-[var(--ink-3)] font-semibold">ارسال سریع در پیامرسان:</span>
                    <a
                      href={channels.telegramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => persistEntry('telegram')}
                      className="jk-chip !min-h-[34px] !text-xs"
                    >
                      <span>تلگرام</span>
                      <ExternalLink className="size-3" aria-hidden="true" />
                    </a>
                    <a
                      href={channels.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => persistEntry('whatsapp')}
                      className="jk-chip !min-h-[34px] !text-xs"
                    >
                      <span>واتساپ</span>
                      <ExternalLink className="size-3" aria-hidden="true" />
                    </a>
                    <a
                      href={channels.mailtoUrl}
                      onClick={() => persistEntry('email')}
                      className="jk-chip !min-h-[34px] !text-xs"
                    >
                      <Mail className="size-3" aria-hidden="true" />
                      <span>ایمیل</span>
                    </a>
                  </div>
                )}
              </div>
            </form>
          ) : (
            <div className="space-y-3">
              {history.length === 0 ? (
                <p className="text-sm text-[var(--ink-2)] py-6 text-center">
                  هنوز اصلاحیه یا پیشنهادی روی این دستگاه ثبت نکرده‌اید.
                </p>
              ) : (
                history.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-black text-[var(--ink)]">
                          {FEEDBACK_KIND_LABELS[item.kind]} · {item.sectionTitle}
                        </div>
                        {item.dataFile && (
                          <div className="text-[11px] text-[var(--ink-3)] font-mono ltr-inline text-right">
                            {item.dataFile}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(formatFeedbackReportText(item));
                              showToast('متن گزارش کپی شد.');
                            } catch {
                              showToast('امکان کپی نبود.');
                            }
                          }}
                          aria-label="کپی گزارش"
                          className="jk-btn !min-h-[32px] !px-2"
                        >
                          <Copy className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setHistory(deleteFeedbackSubmission(item.id))}
                          aria-label="حذف از بایگانی"
                          className="jk-btn !min-h-[32px] !px-2 text-[var(--danger)]"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs leading-relaxed text-[var(--ink-2)] whitespace-pre-wrap">
                      {item.suggestedText}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
