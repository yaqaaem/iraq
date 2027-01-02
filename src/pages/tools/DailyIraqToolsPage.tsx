import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Copy,
  ExternalLink,
  FileText,
  Maximize2,
  MessageSquare,
  Phone,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Smartphone,
  Trash2,
  Volume2,
  Wifi,
  X,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import {
  formatFaNumber,
  isDialableUssdCode,
  isSafeHttpUrl,
  normalizeSearchText,
  toLatinDigits,
} from '../../lib/text';
import type { LoadedDataset, ManualRates, TelecomOperatorPack } from '../../types/data';

interface DailyIraqToolsPageProps {
  toolId: 49 | 52 | 56;
  dataset: LoadedDataset;
  manualRates: ManualRates;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onNavigate: (route: string) => void;
  onBack: () => void;
}

const FALLBACK_OPERATORS: TelecomOperatorPack[] = [
  {
    id: 'zain-iraq',
    name: 'Zain Iraq (زین عراق)',
    ussdCodes: [
      { action: 'استعلام اعتبار خط اعتباری', code: '*100#', status: 'verified' },
      { action: 'شارژ با کارت شارژ', code: '*101#', status: 'verified', notes: 'پس از باز شدن منو، رمز کارت را طبق راهنمای اپراتور وارد کنید.' },
      { action: 'منوی بسته‌های اینترنت 4.5G+', code: '*321#', status: 'verified' },
    ],
  },
  {
    id: 'asiacell',
    name: 'Asiacell (آسیاسل)',
    ussdCodes: [
      { action: 'استعلام اعتبار خط اعتباری', code: '*133#' },
      { action: 'خرید بسته‌های اینترنت نامحدود', code: '*299#' },
      { action: 'منوی بسته‌های خط Hala', code: '*344#' },
    ],
  },
  {
    id: 'korek',
    name: 'Korek Telecom (کورک)',
    ussdCodes: [{ action: 'استعلام اعتبار و اینترنت', code: '*211#', status: 'needs_field_check' }],
  },
];

interface PhraseItem {
  id: string;
  situation: string;
  fa: string;
  ar: string;
  pronunciation?: string;
}

const SUPPLEMENTAL_PHRASES: PhraseItem[] = [
  {
    id: 'sup-1',
    situation: 'تاکسی',
    fa: 'لطفاً همین‌جا کنار بزنید، پیاده می‌شوم.',
    ar: 'من فضلك وگف هنا على صفحة، أريد أنزل.',
    pronunciation: 'مِن فَضلَک وُگُف هِنا علی صَفحه، اَرید اَنزِل.',
  },
  {
    id: 'sup-2',
    situation: 'خرید',
    fa: 'پول خرد ندارم، می‌توانید خرد کنید؟',
    ar: 'ما عندي خردة، تكدر تصرفلي هاي الورقة؟',
    pronunciation: 'ما عِندی خُرده، تِگدَر تِصرُفلی های الوَرَقه؟',
  },
  {
    id: 'sup-3',
    situation: 'درمان',
    fa: 'فرزندم تب دارد؛ لطفاً برای ارزیابی و درمان مناسب راهنمایی‌ام کنید.',
    ar: 'طفلي عنده حرارة، ممكن تدلّني على طبيب حتى يفحصه؟',
    pronunciation: 'طِفلی عِندَه حَراره، مُمکِن تِدُلّنی عَلی طَبیب حَتّی یِفحَصَه؟',
  },
  {
    id: 'sup-4',
    situation: 'اقامت و اداری',
    fa: 'تأیید سکونت (تأیید مختار محله) لازم دارم.',
    ar: 'أحتاج تأييد سكن من مختار المنطقة.',
    pronunciation: 'اَحتاج تَأیید سَکَن مِن مُختار المَنطِقه.',
  },
  {
    id: 'sup-5',
    situation: 'حوزه و مدرسه',
    fa: 'امروز دروس حوزه دایر است یا تعطیل؟',
    ar: 'اليوم الدروس الحوزوية مستمرة لو عطلة؟',
    pronunciation: 'الیَوم الدُّروس الحَوزَویّه مُستَمِرّه لو عُطلَه؟',
  },
];

interface SavedAddressCard {
  id: string;
  labelFa: string;
  arabicAddress: string;
  landmarkAr: string;
}

const TAXI_STORAGE_KEY = 'emam_taxi_cards_v1';

const DEFAULT_TAXI_CARDS: SavedAddressCard[] = [
  {
    id: 'default-haram',
    labelFa: 'حرم مطهر امیرالمؤمنین (ع) — باب الطوسی',
    arabicAddress: 'النجف الأشرف — المدينة القديمة — شارع الطوسي (قرب الحرم العلوي)',
    landmarkAr: 'أقرب نقطة للوصول بالسيارة',
  },
];

function extractDialableUssd(rawCode: string): string {
  const trimmed = rawCode.trim();
  if (isDialableUssdCode(trimmed)) return trimmed;
  return '';
}

function extractPlaceholders(body: string): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];
  const regex = /\[([^\]]+)\]/g;
  let match: RegExpExecArray | null = regex.exec(body);
  while (match) {
    const token = match[1].trim();
    if (token && !seen.has(token)) {
      seen.add(token);
      ordered.push(token);
    }
    match = regex.exec(body);
  }
  return ordered;
}

export const DailyIraqToolsPage: React.FC<DailyIraqToolsPageProps> = ({
  toolId,
  dataset,
  manualRates,
  isBookmarked,
  onToggleBookmark,
  onNavigate,
  onBack,
}) => {
  const { showToast } = useToast();

  const speakArabic = (arabicText: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      showToast('مرورگر شما از پخش صوتی پشتیبانی نمی‌کند.');
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(arabicText);
      const voices = window.speechSynthesis.getVoices();
      const arVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith('ar-iq')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('ar-sa')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('ar'));
      if (arVoice) utter.voice = arVoice;
      utter.lang = arVoice?.lang || 'ar-IQ';
      utter.rate = 0.92;
      window.speechSynthesis.speak(utter);
    } catch {
      showToast('پخش تلفظ عربی در این مرورگر در دسترس نیست.');
    }
  };

  const fetchedIqd = dataset.rates?.records.find((r) => r.currency === 'IQD')?.tomanPerUnit ?? null;
  const effectiveIqdToman = manualRates.iqdToman ?? fetchedIqd;

  // Tool 49: Operators & Recharge Builder (loaded dynamically from telecom-ussd.json)
  const operators = useMemo(
    () =>
      dataset.telecomUssd?.operators && dataset.telecomUssd.operators.length > 0
        ? dataset.telecomUssd.operators
        : FALLBACK_OPERATORS,
    [dataset.telecomUssd]
  );

  const [selectedOpId, setSelectedOpId] = useState<string>('zain-iraq');
  const [rechargePin, setRechargePin] = useState('');

  const activeOp = useMemo(
    () => operators.find((o) => o.id === selectedOpId) ?? operators[0],
    [operators, selectedOpId]
  );

  const cleanPin = toLatinDigits(rechargePin).replace(/\D/g, '');
  const builtRechargeCode = useMemo(() => {
    if (!cleanPin) return '';
    if (activeOp.id.includes('zain')) return ''; // Official Zain guidance uses its interactive *101# menu.
    if (activeOp.id.includes('asiacell')) return `*133*${cleanPin}#`;
    return ''; // Korek recharge syntax has not been confirmed.
  }, [cleanPin, activeOp.id]);

  const activeBundles = useMemo(() => {
    if (activeOp.sampleBundlesDec2026 && activeOp.sampleBundlesDec2026.length > 0) {
      return activeOp.sampleBundlesDec2026.map((b) => ({
        name: b.name,
        iqd: b.iqd,
        sms: b.sms,
      }));
    }
    if (activeOp.sampleUnlimitedBundles && activeOp.sampleUnlimitedBundles.length > 0) {
      return activeOp.sampleUnlimitedBundles.map((b) => ({
        name: b.name,
        iqd: b.iqd,
        sms: undefined as string | undefined,
      }));
    }
    return [];
  }, [activeOp]);

  // Tool 52: Phrasebook, Glossary Terms & Taxi Cards (loaded dynamically from glossary-phrases.json)
  const [phraseQuery, setPhraseQuery] = useState('');
  const [termCat, setTermCat] = useState<string>('همه');
  const [bigCard, setBigCard] = useState<{ titleFa: string; arabic: string; sub?: string } | null>(
    null
  );
  const [taxiCards, setTaxiCards] = useState<SavedAddressCard[]>(() => {
    try {
      const raw = localStorage.getItem(TAXI_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return DEFAULT_TAXI_CARDS;
  });
  const [newCardLabel, setNewCardLabel] = useState('');
  const [newCardAr, setNewCardAr] = useState('');
  const [newCardLandmark, setNewCardLandmark] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(TAXI_STORAGE_KEY, JSON.stringify(taxiCards));
    } catch {
      // ignore
    }
  }, [taxiCards]);

  const glossaryTerms = useMemo(
    () => dataset.glossaryPhrases?.terms ?? [],
    [dataset.glossaryPhrases]
  );

  const termCategories = useMemo(() => {
    const unique = Array.from(new Set(glossaryTerms.map((t) => t.category).filter(Boolean)));
    return ['همه', ...unique];
  }, [glossaryTerms]);

  const allPhrases = useMemo<PhraseItem[]>(() => {
    const packPhrases: PhraseItem[] = (dataset.glossaryPhrases?.quickPhrases ?? []).map(
      (p, idx) => ({
        id: `pack-${idx}`,
        situation: p.situation,
        fa: p.fa,
        ar: p.ar,
      })
    );
    return [...packPhrases, ...SUPPLEMENTAL_PHRASES];
  }, [dataset.glossaryPhrases]);

  const filteredTerms = useMemo(() => {
    const q = normalizeSearchText(phraseQuery);
    return glossaryTerms.filter((t) => {
      if (termCat !== 'همه' && t.category !== termCat) return false;
      if (!q) return true;
      const hay = normalizeSearchText(`${t.ar} ${t.fa} ${t.category}`);
      return q.split(' ').filter(Boolean).every((tok) => hay.includes(tok));
    });
  }, [glossaryTerms, termCat, phraseQuery]);

  const filteredPhrases = useMemo(() => {
    const q = normalizeSearchText(phraseQuery);
    return allPhrases.filter((p) => {
      if (!q) return true;
      const hay = normalizeSearchText(`${p.fa} ${p.ar} ${p.situation} ${p.pronunciation ?? ''}`);
      return q.split(' ').filter(Boolean).every((tok) => hay.includes(tok));
    });
  }, [allPhrases, phraseQuery]);

  // Tool 56: Arabic & Bilingual Templates (loaded dynamically from templates.json)
  const templates = useMemo(() => dataset.templates?.templates ?? [], [dataset.templates]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});

  const activeTemplate = useMemo(() => {
    if (templates.length === 0) return null;
    return templates.find((t) => t.id === selectedTemplateId) ?? templates[0];
  }, [templates, selectedTemplateId]);

  const placeholders = useMemo(
    () => (activeTemplate ? extractPlaceholders(activeTemplate.body) : []),
    [activeTemplate]
  );

  const filledTemplateText = useMemo(() => {
    if (!activeTemplate) return '';
    return activeTemplate.body.replace(/\[([^\]]+)\]/g, (full, rawKey: string) => {
      const key = rawKey.trim();
      const val = fieldValues[key]?.trim();
      return val ? val : full;
    });
  }, [activeTemplate, fieldValues]);

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} کپی شد.`);
    } catch {
      showToast('امکان کپی خودکار در این مرورگر نبود.');
    }
  };

  const handleAddTaxiCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCardLabel.trim() || !newCardAr.trim()) {
      showToast('عنوان فارسی و نشانی عربی را وارد کنید.');
      return;
    }
    const next: SavedAddressCard = {
      id: `taxi-${Date.now()}`,
      labelFa: newCardLabel.trim(),
      arabicAddress: newCardAr.trim(),
      landmarkAr: newCardLandmark.trim(),
    };
    setTaxiCards((prev) => [next, ...prev]);
    setNewCardLabel('');
    setNewCardAr('');
    setNewCardLandmark('');
    showToast('کارت نشانی تاکسی روی دستگاه شما ذخیره شد.');
  };

  const tabs: { id: 49 | 52 | 56; label: string }[] = [
    { id: 49, label: '۴۹. کدهای USSD، بسته‌ها و شماره‌های ضروری' },
    { id: 52, label: '۵۲. واژه‌نامه اداری، مکالمه عراقی و کارت تاکسی' },
    { id: 56, label: '۵۶. الگوهای آماده نامه و عریضه عربی' },
  ];

  const pageTitle =
    toolId === 49
      ? 'کدهای USSD اپراتورهای عراق، بسته‌های اینترنت و شماره‌های اضطراری'
      : toolId === 52
      ? 'واژه‌نامه اداری و مکالمه عراقی + کارت نشانی تاکسی'
      : 'الگوهای آماده نامه، عریضه عربی و اطلاعیه دوزبانه';

  const pageSubtitle =
    toolId === 49
      ? 'کدهای منتشرشده اپراتورها، نمونه بسته‌های اینترنت و شماره‌های اضطراری تفکیکی عراق فدرال و اقلیم؛ تعرفه را پیش از فعال‌سازی بررسی کنید.'
      : toolId === 52
      ? 'اصطلاحات پرکاربرد اداری و ملکی عراق (کارت سکن، مختار، طابو، مشتمل)، جملات کاربردی با نمایش تمام‌صفحه برای راننده و ذخیره نشانی شخصی.'
      : '۱۵ پیش‌نویس کاربردی عربی و دوزبانه، از اقامت و مدرسه تا تعمیر خانه، رسید، بانک و نوبت درمان؛ قالب جایگزین فرم رسمی نیست.';

  return (
    <div className="space-y-5">
      <PageHeader
        title={pageTitle}
        subtitle={pageSubtitle}
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onNavigate(`#/tool/${tab.id}`)}
            className={`jk-chip !min-h-[42px] !px-4 shrink-0 ${toolId === tab.id ? 'jk-chip-on' : ''}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TOOL 49: IRAQ OPERATORS USSD, BUNDLES & EMERGENCY */}
      {toolId === 49 && (
        <div className="space-y-5">
          <div className="jk-card p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-black flex items-center gap-2">
                  <Smartphone className="size-4 text-[var(--accent)]" aria-hidden="true" />
                  <span>انتخاب اپراتور سیم‌کارت عراقی</span>
                </h2>
                <p className="text-xs text-[var(--ink-3)] mt-0.5">
                  کدهای تأییدشده با لمس در شماره‌گیر باز می‌شوند؛ پیش از شماره‌گیری کدهای نیازمند بررسی، توضیح زیر هر کد را بخوانید.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {operators.map((op) => (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => { setSelectedOpId(op.id); setRechargePin(''); }}
                    className={`jk-chip ${activeOp.id === op.id ? 'jk-chip-on' : ''}`}
                  >
                    {op.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Interactive Recharge Code Builder */}
            <div className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-4 space-y-3">
              <div className="text-xs font-black text-[var(--ink)]">
                شارژ کارت {activeOp.name}
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                {activeOp.id.includes('zain') ? <p className="text-sm">کد <bdi dir="ltr">*101#</bdi> را در شماره‌گیر وارد کنید و رمز ۱۶ رقمی کارت را طبق راهنمای رسمی زین وارد کنید.</p> : !activeOp.id.includes('asiacell') ? <p className="text-sm">روش شارژ این اپراتور را از پشتیبانی رسمی استعلام کنید.</p> : <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={rechargePin}
                  onChange={(e) => setRechargePin(e.target.value)}
                  placeholder="شماره رمز کارت شارژ را وارد کنید..."
                  className="jk-field flex-1 min-h-[44px] px-3.5 text-sm font-mono tabular-nums"
                />}
                {builtRechargeCode && (
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={`tel:${encodeURIComponent(builtRechargeCode)}`}
                      className="jk-btn jk-btn-gold !min-h-[44px]"
                    >
                      <Phone className="size-4" aria-hidden="true" />
                      <span className="ltr-inline font-mono">{builtRechargeCode}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopy(builtRechargeCode, 'کد شارژ')}
                      className="jk-btn !min-h-[44px]"
                      aria-label="کپی کد شارژ"
                    >
                      <Copy className="size-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Official USSD Codes Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activeOp.ussdCodes.map((item, idx) => {
                const dialCode = extractDialableUssd(item.code);
                const isUnverified =
                  item.status !== 'verified';
                const canOneTapDial = Boolean(dialCode) && !isUnverified;
                return (
                  <div
                    key={`${activeOp.id}-${idx}`}
                    className="jk-card-pearl p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="text-sm font-black text-[var(--ink)]">{item.action}</div>
                        {isUnverified && (
                          <span className="inline-block text-[10.5px] font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-900 dark:text-amber-200 border border-amber-500/30">
                            نیازمند بررسی میدانی
                          </span>
                        )}
                        {item.notes && (
                          <p className="text-[11.5px] text-[var(--ink-2)] leading-relaxed">
                            {item.notes}
                          </p>
                        )}
                        {item.warning && (
                          <p className="text-[11px] font-bold text-amber-800 dark:text-amber-300 leading-relaxed">
                            توجه: {item.warning}
                          </p>
                        )}
                        {item.source?.title && (
                          <div className="text-[11px] text-[var(--ink-3)]">
                            مرجع: {item.source.title}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {canOneTapDial ? (
                          <a
                            href={`tel:${encodeURIComponent(dialCode)}`}
                            className="jk-btn jk-btn-primary !min-h-[36px] !px-3 ltr-inline font-mono text-xs"
                          >
                            {dialCode}
                          </a>
                        ) : (
                          <span className="text-xs font-mono font-bold px-2.5 py-1.5 rounded-lg bg-[var(--paper-2)] border border-[var(--edge)] ltr-inline">
                            {item.code}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCopy(dialCode || item.code, item.action)}
                          aria-label={`کپی ${item.code}`}
                          className="jk-btn !min-h-[36px] !px-2.5"
                        >
                          <Copy className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {activeOp.smsShortcode && (
              <div className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] px-3.5 py-2.5 text-xs text-[var(--ink-2)]">
                <strong className="text-[var(--ink)]">سرشماره پیامکی فعال‌سازی: </strong>
                {activeOp.smsShortcode}
              </div>
            )}

            {/* Internet Bundles with Live Toman Conversion from rates.json */}
            {activeBundles.length > 0 && (
              <div className="space-y-3 pt-2 border-t border-[var(--line-soft)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-black flex items-center gap-2">
                    <Wifi className="size-4 text-[var(--accent)]" aria-hidden="true" />
                    <span>نمونه بسته‌های اینترنت {activeOp.name} (معادل تومانی روز)</span>
                  </h3>
                  {activeOp.source?.url && isSafeHttpUrl(activeOp.source.url) && (
                    <a
                      href={activeOp.source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent)] hover:underline"
                    >
                      <span>مرجع تعرفه</span>
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>

                {activeOp.priceChangeNote && (
                  <p className="text-xs text-[var(--ink-2)]">{activeOp.priceChangeNote}</p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {activeBundles.map((bundle, idx) => {
                    const toman = effectiveIqdToman ? bundle.iqd * effectiveIqdToman : null;
                    return (
                      <div
                        key={idx}
                        className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 flex flex-col justify-between gap-2 tabular-nums"
                      >
                        <div className="text-xs font-black text-[var(--ink)] leading-snug">
                          {bundle.name}
                        </div>
                        <div className="flex items-end justify-between gap-2 pt-1 border-t border-[var(--line-soft)]">
                          <div>
                            <div className="text-sm font-black text-[var(--ink)]">
                              {formatFaNumber(bundle.iqd)} دینار
                            </div>
                            {toman !== null && (
                              <div className="text-[11px] font-bold text-[var(--accent)]">
                                ≈ {formatFaNumber(toman, 0)} تومان
                              </div>
                            )}
                          </div>
                          {bundle.sms && (
                            <button
                              type="button"
                              onClick={() => handleCopy(bundle.sms!, `کد پیامکی ${bundle.sms}`)}
                              className="jk-chip !min-h-[28px] !px-2.5 !text-[11px] font-mono"
                            >
                              SMS: {bundle.sms}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Emergency Contacts (Federal Iraq + Kurdistan Region) */}
          <div className="jk-card p-4 sm:p-5 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldAlert className="size-5 text-[var(--danger)]" aria-hidden="true" />
              <h2 className="text-base font-black">شماره‌های ضروری و اضطراری در عراق</h2>
            </div>

            <div className="space-y-3">
              <div className="text-xs font-black text-[var(--ink-2)]">
                عراق فدرال (نجف، کربلا، بغداد، کاظمین، سامرا، بصره)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {(dataset.emergencyContacts?.federalIraq ?? []).map((em, idx) => (
                  <div
                    key={`fed-${idx}`}
                    className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-black text-[var(--ink)]">{em.title}</div>
                      {em.source?.title && (
                        <div className="text-[10.5px] text-[var(--ink-3)] mt-0.5">
                          مرجع: {em.source.title}
                        </div>
                      )}
                    </div>
                    <a
                      href={`tel:${em.number}`}
                      className="jk-btn jk-btn-gold !min-h-[38px] !px-3.5 ltr-inline font-mono font-black shrink-0"
                    >
                      <Phone className="size-3.5" aria-hidden="true" />
                      <span>{em.number}</span>
                    </a>
                  </div>
                ))}
              </div>
            </div>

            {dataset.emergencyContacts?.kurdistanRegion &&
              dataset.emergencyContacts.kurdistanRegion.length > 0 && (
                <div className="space-y-2.5 pt-3 border-t border-[var(--line-soft)]">
                  <div className="text-xs font-black text-[var(--ink-2)]">اقلیم کردستان عراق</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {dataset.emergencyContacts.kurdistanRegion.map((em, idx) => (
                      <div
                        key={`krd-${idx}`}
                        className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 flex items-center justify-between gap-2"
                      >
                        <div className="text-xs font-bold text-[var(--ink)]">{em.title}</div>
                        <a
                          href={`tel:${em.number}`}
                          className="jk-btn !min-h-[34px] !px-3 ltr-inline font-mono font-black text-xs shrink-0"
                        >
                          {em.number}
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            {dataset.emergencyContacts?.iranianAidNote && (
              <div className="rounded-xl border border-[var(--edge)] bg-[var(--cat-tint)] p-3 text-xs leading-relaxed text-[var(--ink-2)]">
                <strong className="text-[var(--ink)]">امداد ایرانیان: </strong>
                {dataset.emergencyContacts.iranianAidNote}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TOOL 52: TAXI CARDS, GLOSSARY TERMS & IRAQI PHRASEBOOK */}
      {toolId === 52 && (
        <div className="space-y-6">
          {/* Section A: Personal Taxi Address Cards */}
          <section className="jk-card p-4 sm:p-5 space-y-4">
            <div>
              <h2 className="text-base font-black">کارت نشانی تاکسی شخصی (ذخیره روی گوشی شما)</h2>
              <p className="text-xs text-[var(--ink-3)] mt-1">
                نشانی عربی منزل، مدرسه فرزندان یا محل درس خود را یک‌بار ذخیره کنید و در تاکسی با یک لمس تمام‌صفحه به راننده نشان دهید.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {taxiCards.map((card) => (
                <div
                  key={card.id}
                  className="jk-card-pearl p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-extrabold text-[var(--accent)]">
                        {card.labelFa}
                      </span>
                      {taxiCards.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setTaxiCards((prev) => prev.filter((c) => c.id !== card.id))
                          }
                          aria-label={`حذف ${card.labelFa}`}
                          className="text-[var(--ink-3)] hover:text-[var(--danger)] cursor-pointer p-1"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      )}
                    </div>
                    <p
                      lang="ar"
                      className="mt-1.5 text-[15px] font-black leading-relaxed text-[var(--ink)]"
                    >
                      {card.arabicAddress}
                    </p>
                    {card.landmarkAr && (
                      <p lang="ar" className="mt-1 text-xs text-[var(--ink-3)]">
                        نشانه نزدیک: {card.landmarkAr}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setBigCard({
                          titleFa: card.labelFa,
                          arabic: card.arabicAddress,
                          sub: card.landmarkAr,
                        })
                      }
                      className="jk-btn jk-btn-gold !min-h-[36px] flex-1"
                    >
                      <Maximize2 className="size-3.5" aria-hidden="true" />
                      <span>نمایش بزرگ به راننده</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(card.arabicAddress, 'نشانی عربی')}
                      className="jk-btn !min-h-[36px] !px-3"
                    >
                      <Copy className="size-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddTaxiCard}
              className="pt-3 border-t border-[var(--edge)] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
            >
              <div className="sm:col-span-3">
                <label htmlFor="tc-label" className="block text-xs font-bold mb-1">
                  عنوان کوتاه (فارسی)
                </label>
                <input
                  id="tc-label"
                  type="text"
                  value={newCardLabel}
                  onChange={(e) => setNewCardLabel(e.target.value)}
                  placeholder="مثلاً: منزل ما (حی الامیر)"
                  className="jk-field w-full min-h-[42px] px-3 text-sm"
                />
              </div>
              <div className="sm:col-span-5">
                <label htmlFor="tc-ar" className="block text-xs font-bold mb-1">
                  نشانی کامل به عربی
                </label>
                <input
                  id="tc-ar"
                  type="text"
                  value={newCardAr}
                  onChange={(e) => setNewCardAr(e.target.value)}
                  placeholder="النجف — حي الأمير — قرب جامع..."
                  className="jk-field w-full min-h-[42px] px-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="tc-lm" className="block text-xs font-bold mb-1">
                  نشانه نزدیک (اختیاری)
                </label>
                <input
                  id="tc-lm"
                  type="text"
                  value={newCardLandmark}
                  onChange={(e) => setNewCardLandmark(e.target.value)}
                  placeholder="مقابل صيدلية..."
                  className="jk-field w-full min-h-[42px] px-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <button type="submit" className="jk-btn jk-btn-primary w-full !min-h-[42px]">
                  <Plus className="size-4" aria-hidden="true" />
                  <span>ذخیره کارت</span>
                </button>
              </div>
            </form>
          </section>

          {/* Search box shared for Glossary + Quick Phrases */}
          <div className="jk-card p-4 sm:p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <BookOpen className="size-4 text-[var(--accent)]" aria-hidden="true" />
                <h2 className="text-base font-black">واژه‌نامه عربی–فارسی زندگی در عراق</h2>
              </div>
              <div className="relative w-full sm:w-80">
                <Search className="size-4 text-[var(--ink-3)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={phraseQuery}
                  onChange={(e) => setPhraseQuery(e.target.value)}
                  placeholder="جست‌وجو: بطاقة السكن، مختار، طابو، مشتمل، کرایه..."
                  className="jk-field w-full min-h-[40px] pr-9 pl-3 text-xs sm:text-sm"
                />
              </div>
            </div>

            {dataset.glossaryPhrases?.note && (
              <p className="text-xs text-[var(--ink-3)]">{dataset.glossaryPhrases.note}</p>
            )}

            <div className="flex flex-wrap gap-1.5">
              {termCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setTermCat(cat)}
                  className={`jk-chip !min-h-[34px] !text-xs ${termCat === cat ? 'jk-chip-on' : ''}`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredTerms.map((term, idx) => (
                <div
                  key={`${term.ar}-${idx}`}
                  className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3.5 flex flex-col justify-between gap-2.5"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span lang="ar" className="text-base font-black text-[var(--ink)]">
                        {term.ar}
                      </span>
                      <span className="text-[10.5px] font-bold px-2 py-0.5 rounded bg-[var(--surface)] border border-[var(--edge)] text-[var(--ink-2)] shrink-0">
                        {term.category}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-[var(--ink-2)]">{term.fa}</p>
                  </div>
                  <div className="flex items-center gap-2 pt-2 border-t border-[var(--line-soft)]">
                    <button
                      type="button"
                      onClick={() => setBigCard({ titleFa: term.fa, arabic: term.ar, sub: term.category })}
                      className="jk-btn jk-btn-primary !min-h-[32px] !text-xs flex-1"
                    >
                      <Maximize2 className="size-3.5" aria-hidden="true" />
                      <span>نمایش بزرگ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(term.ar, 'اصطلاح عربی')}
                      className="jk-btn !min-h-[32px] !px-2.5 !text-xs"
                    >
                      <Copy className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section C: Iraqi Everyday Quick Phrases */}
          <section className="jk-card p-4 sm:p-5 space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquare className="size-4 text-[var(--accent)]" aria-hidden="true" />
              <h2 className="text-base font-black">جملات سریع روزمره به لهجه عراقی</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredPhrases.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-bold text-[var(--ink-3)]">{p.fa}</div>
                      <span className="text-[10.5px] font-bold px-2 py-0.5 rounded bg-[var(--surface)] border border-[var(--edge)] text-[var(--ink-2)] shrink-0">
                        {p.situation}
                      </span>
                    </div>
                    <div lang="ar" className="text-[16px] font-black text-[var(--ink)] leading-snug">
                      {p.ar}
                    </div>
                    {p.pronunciation && (
                      <div className="text-xs font-semibold text-[var(--accent)]">
                        تلفظ: {p.pronunciation}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 pt-2 border-t border-[var(--line-soft)]">
                    <button
                      type="button"
                      onClick={() =>
                        setBigCard({
                          titleFa: p.fa,
                          arabic: p.ar,
                          sub: p.pronunciation ? `تلفظ: ${p.pronunciation}` : p.situation,
                        })
                      }
                      className="jk-btn jk-btn-primary !min-h-[34px] !text-xs flex-1"
                    >
                      <Maximize2 className="size-3.5" aria-hidden="true" />
                      <span>نمایش بزرگ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => speakArabic(p.ar)}
                      title="شنیدن تلفظ عربی"
                      aria-label={`شنیدن تلفظ ${p.fa}`}
                      className="jk-btn !min-h-[34px] !px-2.5 !text-xs"
                    >
                      <Volume2 className="size-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">تلفظ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(p.ar, 'جمله عربی')}
                      className="jk-btn !min-h-[34px] !px-3 !text-xs"
                    >
                      <Copy className="size-3.5" aria-hidden="true" />
                      <span>کپی</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TOOL 56: READY-TO-USE ARABIC & BILINGUAL TEMPLATES */}
      {toolId === 56 && (
        <div className="space-y-5">
          {templates.length === 0 ? (
            <div className="jk-card p-6 text-sm text-[var(--ink-2)]">
              در حال بارگذاری الگوهای آماده...
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                {templates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setSelectedTemplateId(tpl.id)}
                    className={`jk-chip !min-h-[40px] ${activeTemplate?.id === tpl.id ? 'jk-chip-on' : ''}`}
                  >
                    <FileText className="size-3.5" aria-hidden="true" />
                    <span>{tpl.title}</span>
                  </button>
                ))}
              </div>

              {activeTemplate && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  {/* Fill-in-the-blank Inputs */}
                  <div className="lg:col-span-5 jk-card p-4 sm:p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm sm:text-base font-black">تکمیل مشخصات قالب</h2>
                      <button
                        type="button"
                        onClick={() => setFieldValues({})}
                        className="jk-btn !min-h-[34px] !px-2.5 !text-xs"
                      >
                        <RotateCcw className="size-3.5" aria-hidden="true" />
                        <span>پاک‌کردن</span>
                      </button>
                    </div>

                    <div className="space-y-3">
                      {placeholders.map((key) => (
                        <div key={key}>
                          <label
                            htmlFor={`tpl-${key}`}
                            className="block text-xs font-bold text-[var(--ink-2)] mb-1"
                          >
                            {key}
                          </label>
                          <input
                            id={`tpl-${key}`}
                            type="text"
                            value={fieldValues[key] ?? ''}
                            onChange={(e) =>
                              setFieldValues((prev) => ({ ...prev, [key]: e.target.value }))
                            }
                            placeholder={`مقدار «${key}» را وارد کنید...`}
                            className="jk-field w-full min-h-[40px] px-3 text-sm"
                          />
                        </div>
                      ))}
                    </div>

                    {dataset.templates?.note && (
                      <p className="text-[11px] text-[var(--ink-3)] leading-relaxed pt-2 border-t border-[var(--line-soft)]">
                        {dataset.templates.note}
                      </p>
                    )}
                  </div>

                  {/* Live Preview & Actions */}
                  <div className="lg:col-span-7 jk-card p-4 sm:p-5 space-y-4 flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm sm:text-base font-black text-[var(--ink)]">
                          {activeTemplate.title}
                        </h3>
                        <span className="text-[11px] text-[var(--ink-3)]">پیش‌نمایش زنده</span>
                      </div>

                      <div
                        dir="rtl"
                        className="rounded-xl border border-[var(--edge-strong)] bg-[var(--paper-2)] p-4 sm:p-5 whitespace-pre-wrap text-sm sm:text-[15px] leading-8 font-medium text-[var(--ink)] select-text"
                      >
                        {filledTemplateText}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[var(--line-soft)]">
                      <button
                        type="button"
                        onClick={() => handleCopy(filledTemplateText, activeTemplate.title)}
                        className="jk-btn jk-btn-primary !min-h-[42px]"
                      >
                        <Copy className="size-4" aria-hidden="true" />
                        <span>کپی متن نهایی</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setBigCard({
                            titleFa: activeTemplate.title,
                            arabic: filledTemplateText,
                          })
                        }
                        className="jk-btn jk-btn-gold !min-h-[42px]"
                      >
                        <Maximize2 className="size-4" aria-hidden="true" />
                        <span>نمایش بزرگ</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Fullscreen High-Contrast Arabic Display Modal */}
      {bigCard && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="کارت نمایش بزرگ عربی"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#030e0b]/92 p-4 backdrop-blur-md anim-fade"
          onClick={() => setBigCard(null)}
        >
          <div
            className="jk-card-ink w-full max-w-2xl max-h-[88vh] overflow-y-auto p-6 sm:p-10 text-center space-y-6 anim-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between text-xs text-[#c6d8d2]">
              <span>{bigCard.titleFa}</span>
              <button
                type="button"
                onClick={() => setBigCard(null)}
                aria-label="بستن"
                className="flex size-9 items-center justify-center rounded-full border border-[#e5c158]/40 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="jk-rule-expand" aria-hidden="true" />
            <p
              lang="ar"
              className={`font-black leading-[1.6] text-[#fff8e1] select-text whitespace-pre-wrap ${
                bigCard.arabic.length > 140
                  ? 'text-base sm:text-xl text-right'
                  : 'text-[26px] sm:text-[38px]'
              }`}
            >
              {bigCard.arabic}
            </p>
            {bigCard.sub && (
              <p className="text-sm sm:text-base font-bold text-[#7bf3de]">{bigCard.sub}</p>
            )}
            <div className="flex justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => handleCopy(bigCard.arabic, 'متن عربی')}
                className="jk-btn jk-btn-gold"
              >
                <Copy className="size-4" aria-hidden="true" />
                <span>کپی متن</span>
              </button>
              <button
                type="button"
                onClick={() => setBigCard(null)}
                className="jk-btn !bg-white/10 !text-white !border-white/25"
              >
                بستن
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
