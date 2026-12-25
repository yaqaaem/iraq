import React, { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  ExternalLink,
  Lightbulb,
  Mail,
  MessageSquarePlus,
  PenSquare,
  Send,
  Trash2,
} from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { useToast } from '../components/Toast';
import { ACTIVE_ITEMS, CITIES } from '../data/catalog';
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
  type FeedbackKind,
  type FeedbackSubmission,
} from '../lib/feedback';
import type { CityId, SiteFeedbackConfig } from '../types/data';

interface FeedbackPageProps {
  defaultCity: CityId;
  feedbackConfig?: SiteFeedbackConfig;
  onBack: () => void;
}

export const FeedbackPage: React.FC<FeedbackPageProps> = ({
  defaultCity,
  feedbackConfig,
  onBack,
}) => {
  const { showToast } = useToast();
  const [kind, setKind] = useState<FeedbackKind>('content_correction');
  const [selectedRoute, setSelectedRoute] = useState<string>('#/tool/2');
  const [currentText, setCurrentText] = useState('');
  const [suggestedText, setSuggestedText] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [city, setCity] = useState<string>(defaultCity);
  const [contact, setContact] = useState('');
  const [sending, setSending] = useState(false);
  const [history, setHistory] = useState<FeedbackSubmission[]>(() => loadSavedFeedback());

  const sectionOptions = useMemo(() => {
    const base = [
      { route: '#/', label: 'صفحه اصلی و داشبورد عراقیار' },
      { route: '#/newcomer', label: 'مسیر تازه‌وارد عراق' },
      { route: '#/guides', label: 'بانک راهنماهای کاربردی' },
    ];
    const items = ACTIVE_ITEMS.map((item) => ({
      route: item.route,
      label: `${item.id}. ${item.title}`,
    }));
    return [...base, ...items];
  }, []);

  const routeInfo = useMemo(
    () =>
      resolveRouteDataInfo(
        selectedRoute,
        sectionOptions.find((o) => o.route === selectedRoute)?.label
      ),
    [selectedRoute, sectionOptions]
  );

  const reportText = formatFeedbackReportText({
    createdAt: new Date().toISOString(),
    kind,
    route: kind === 'new_section' ? '#/' : selectedRoute,
    sectionTitle: kind === 'new_section' ? 'پیشنهاد بخش یا ابزار جدید' : routeInfo.sectionTitle,
    dataFile: kind === 'new_section' ? 'data/site.json' : routeInfo.dataFile,
    currentText,
    suggestedText: suggestedText || '...',
    sourceUrl,
    city,
    contact,
  });

  const channels = buildChannelLinks(
    reportText,
    `${FEEDBACK_KIND_LABELS[kind]} — ${kind === 'new_section' ? 'بخش جدید' : routeInfo.sectionTitle}`,
    feedbackConfig
  );

  const createEntry = (channel: FeedbackSubmission['deliveryChannel']): FeedbackSubmission => {
    const entry: FeedbackSubmission = {
      id: `fb-${Date.now()}`,
      createdAt: new Date().toISOString(),
      kind,
      route: kind === 'new_section' ? '#/' : selectedRoute,
      sectionTitle: kind === 'new_section' ? 'پیشنهاد بخش یا ابزار جدید' : routeInfo.sectionTitle,
      dataFile: kind === 'new_section' ? 'data/site.json' : routeInfo.dataFile,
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (suggestedText.trim().length < 5) {
      showToast('لطفاً متن اصلاحیه یا پیشنهاد خود را (حداقل ۵ حرف) بنویسید.');
      return;
    }

    const endpoint = feedbackConfig?.endpoint?.trim();
    if (endpoint) {
      setSending(true);
      const entry = createEntry('endpoint');
      const res = await postFeedbackToEndpoint(endpoint, entry);
      setSending(false);
      if (res.ok) {
        setCurrentText('');
        setSuggestedText('');
        setSourceUrl('');
        showToast('گزارش شما با موفقیت ارسال و در بایگانی شما ذخیره شد.');
        return;
      }
      showToast(`ارسال مستقیم ناموفق بود (${res.error})؛ متن در بایگانی شما ذخیره شد.`);
      return;
    }

    const entry = createEntry('copied');
    try {
      await navigator.clipboard.writeText(formatFeedbackReportText(entry));
      showToast('در بایگانی شما ثبت و متن آماده آن در حافظه کپی شد.');
    } catch {
      showToast('در بایگانی شما ثبت شد؛ می‌توانید فایل JSON آن را دانلود کنید.');
    }
    setCurrentText('');
    setSuggestedText('');
    setSourceUrl('');
  };

  const handleExportAllJson = () => {
    if (history.length === 0) return;
    const payload = {
      schema: 'iraqyar-feedback-bundle-v1',
      exportedAt: new Date().toISOString(),
      count: history.length,
      submissions: history.map(buildFeedbackJsonPatch),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `iraqyar-feedback-bundle-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('بسته JSON همه پیشنهادات و اصلاحات دانلود شد.');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="مرکز اصلاح محتوا و پیشنهاد بخش‌های جدید عراقیار"
        subtitle="در این صفحه می‌توانید برای هر بخش از سامانه اصلاح محتوا ثبت کنید یا ایده بخش و ابزار جدیدی را پیشنهاد دهید. تمام گزارش‌ها همراه با نام فایل دقیق شاخه data آماده ارسال یا دانلود JSON می‌شوند."
        onBack={onBack}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Form Column */}
        <form onSubmit={handleSubmit} className="lg:col-span-7 jk-card p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2">
            <MessageSquarePlus className="size-4 text-[var(--accent)]" aria-hidden="true" />
            <h2 className="text-base font-black">ثبت اصلاحیه یا پیشنهاد جدید</h2>
          </div>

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

          {kind !== 'new_section' && (
            <div className="space-y-1.5">
              <label htmlFor="fp-section" className="block text-xs font-bold">
                بخش مورد نظر برای اصلاح
              </label>
              <select
                id="fp-section"
                value={selectedRoute}
                onChange={(e) => setSelectedRoute(e.target.value)}
                className="jk-field w-full min-h-[42px] px-3 text-sm font-bold cursor-pointer"
              >
                {sectionOptions.map((opt) => (
                  <option key={opt.route} value={opt.route}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <div className="text-[11px] text-[var(--ink-3)]">
                فایل داده متناظر در هاست:{' '}
                <span className="ltr-inline font-mono font-bold text-[var(--ink-2)]">
                  {routeInfo.dataFile}
                </span>
              </div>
            </div>
          )}

          {kind !== 'new_section' && (
            <div>
              <label htmlFor="fp-current" className="block text-xs font-bold mb-1">
                متن یا مقدار فعلی (اختیاری)
              </label>
              <input
                id="fp-current"
                type="text"
                value={currentText}
                onChange={(e) => setCurrentText(e.target.value)}
                placeholder="مقدار فعلی که باید اصلاح شود..."
                className="jk-field w-full min-h-[42px] px-3 text-sm"
              />
            </div>
          )}

          <div>
            <label htmlFor="fp-suggested" className="block text-xs font-bold mb-1">
              {kind === 'new_section'
                ? 'شرح کامل بخش یا ابزار جدید پیشنهادی *'
                : 'متن دقیق اصلاح‌شده یا پیشنهاد بهبود *'}
            </label>
            <textarea
              id="fp-suggested"
              rows={5}
              required
              value={suggestedText}
              onChange={(e) => setSuggestedText(e.target.value)}
              placeholder={
                kind === 'new_section'
                  ? 'توضیح دهید این بخش جدید چه مشکلی از ایرانیان یا طلاب مقیم عراق را حل می‌کند و چه اطلاعاتی باید داشته باشد...'
                  : 'مقدار صحیح، شماره جدید، توضیح به‌روز یا اصلاح مورد نظر را بنویسید...'
              }
              className="jk-field w-full p-3 text-sm leading-relaxed"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="fp-city" className="block text-xs font-bold mb-1">
                شهر مرتبط
              </label>
              <select
                id="fp-city"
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
              <label htmlFor="fp-src" className="block text-xs font-bold mb-1">
                لینک منبع (اختیاری)
              </label>
              <input
                id="fp-src"
                type="url"
                dir="ltr"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://..."
                className="jk-field w-full min-h-[42px] px-3 text-xs"
              />
            </div>
            <div>
              <label htmlFor="fp-contact" className="block text-xs font-bold mb-1">
                راه ارتباطی شما (اختیاری)
              </label>
              <input
                id="fp-contact"
                type="text"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="تلگرام یا ایمیل"
                className="jk-field w-full min-h-[42px] px-3 text-xs"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--line-soft)] flex flex-wrap items-center gap-2">
            <button type="submit" disabled={sending} className="jk-btn jk-btn-primary !min-h-[42px]">
              <Send className="size-4" aria-hidden="true" />
              <span>
                {sending
                  ? 'در حال ارسال...'
                  : feedbackConfig?.endpoint
                  ? 'ارسال مستقیم'
                  : 'ثبت و کپی گزارش آماده'}
              </span>
            </button>

            {suggestedText.trim().length >= 5 && (
              <>
                <a
                  href={channels.telegramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => createEntry('telegram')}
                  className="jk-btn !min-h-[42px] !text-xs"
                >
                  <span>ارسال در تلگرام</span>
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
                <a
                  href={channels.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => createEntry('whatsapp')}
                  className="jk-btn !min-h-[42px] !text-xs"
                >
                  <span>واتساپ</span>
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
                <a
                  href={channels.mailtoUrl}
                  onClick={() => createEntry('email')}
                  className="jk-btn !min-h-[42px] !text-xs"
                >
                  <Mail className="size-3.5" aria-hidden="true" />
                  <span>ایمیل</span>
                </a>
              </>
            )}
          </div>
        </form>

        {/* Saved Archive & Admin Export Column */}
        <aside className="lg:col-span-5 jk-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-black">بایگانی اصلاحات و پیشنهادات شما ({history.length})</h2>
            {history.length > 0 && (
              <button
                type="button"
                onClick={handleExportAllJson}
                className="jk-btn !min-h-[36px] !px-3 !text-xs"
              >
                <Download className="size-3.5" aria-hidden="true" />
                <span>خروجی JSON همه موارد</span>
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <div className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-5 text-center space-y-2">
              <div className="flex justify-center gap-2 text-[var(--accent)]">
                <PenSquare className="size-5" aria-hidden="true" />
                <Lightbulb className="size-5" aria-hidden="true" />
              </div>
              <p className="text-xs text-[var(--ink-2)] leading-relaxed">
                هر اصلاحیه یا پیشنهادی که در بخش‌های مختلف سامانه ثبت کنید، اینجا ذخیره می‌شود تا بتوانید هر زمان کپی یا به‌صورت فایل JSON خروجی بگیرید.
              </p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[540px] overflow-y-auto pe-1">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-black text-[var(--ink)]">
                        {item.sectionTitle}
                      </div>
                      <div className="text-[11px] text-[var(--ink-3)] mt-0.5">
                        {FEEDBACK_KIND_LABELS[item.kind]}
                        {item.dataFile ? ` · ${item.dataFile}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(formatFeedbackReportText(item));
                            showToast('متن گزارش کپی شد.');
                          } catch {
                            showToast('کپی میسر نشد.');
                          }
                        }}
                        aria-label="کپی متن گزارش"
                        className="jk-btn !min-h-[30px] !px-2"
                      >
                        <Copy className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setHistory(deleteFeedbackSubmission(item.id))}
                        aria-label="حذف"
                        className="jk-btn !min-h-[30px] !px-2 text-[var(--danger)]"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[var(--ink-2)] leading-relaxed whitespace-pre-wrap">
                    {item.suggestedText}
                  </p>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
