import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Camera,
  CheckCircle2,
  Copy,
  Download,
  Eraser,
  FileSearch,
  FileText,
  FolderCheck,
  Languages,
  Mic,
  MicOff,
  Plus,
  Printer,
  QrCode,
  ShieldAlert,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import { formatFaNumber, normalizeSearchText } from '../../lib/text';
import {
  IRAQI_DIALECT_LESSONS,
  MEDICAL_PHRASES,
  SPECIALIZED_GLOSSARY,
} from '../../lib/v5Data';
import {
  analyzeArabicNotice,
  buildBilingualInvitationText,
  type BilingualInvitationInput,
} from '../../lib/v5Engines';
import type { CityId } from '../../types/data';

export type LanguageDocsToolId = 57 | 78 | 79 | 80 | 91 | 93 | 94;

interface LanguageAndDocsSuitePageProps {
  toolId: LanguageDocsToolId;
  city: CityId;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onNavigate: (route: string) => void;
  onBack: () => void;
}

interface SavedQrAddress {
  id: string;
  label: string;
  cardType: 'مدرسه' | 'منزل' | 'درمانگاه' | 'مسیر تاکسی';
  city: string;
  arabicAddress: string;
  persianNote: string;
  landmark: string;
  mapsUrl: string;
  phone: string;
}

interface MaskRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface DossierPreset {
  id: string;
  titleFa: string;
  titleAr: string;
  authorityAr: string;
  docs: Array<{ id: string; fa: string; ar: string; copies: string; required: boolean }>;
}

const QR_CARDS_KEY = 'iraqyar_qr_address_cards_v5';

const DEFAULT_QR_CARD: Omit<SavedQrAddress, 'id'> = {
  label: 'کارت نشانی منزل / مدرسه (نجف)',
  cardType: 'مدرسه',
  city: 'النجف الأشرف',
  arabicAddress: 'النجف الأشرف - حي الأنصار - قرب جامع الأنصار',
  persianNote: 'نشانی محل سکونت برای سرویس مدرسه یا راننده تاکسی',
  landmark: 'نقطة دالة: مقابل صيدلية ...',
  mapsUrl: 'https://maps.google.com/?q=32.0259,44.3462',
  phone: '',
};

const SAMPLE_ARABIC_NOTICES: Array<{ label: string; text: string }> = [
  {
    label: 'اطلاعیه تعطیلی دروس نجف',
    text: 'تنويه هام: إعلان تعطيل الدروس في الحوزة العلمية في النجف الأشرف يوم الخميس 2026/05/14 بمناسبة الذكرى السنوية، وتستأنف الدروس يوم السبت. يرجى مراجعة إدارة المدرسة.',
  },
  {
    label: 'اطلاعیه توزیع شهریه',
    text: 'إشعار إلى طلبة العلوم الدينية: يبدأ توزيع الراتب الحوزوي (الشهرية) في النجف قرب مسجد الهندي من تاريخ 2026/06/01 ولغاية 2026/06/05 الساعة 8 صباحاً. المبلغ 250000 دينار.',
  },
  {
    label: 'اطلاعیه فحص و اقامت',
    text: 'مديرية شؤون الإقامة في النجف: نلفت عناية الوافدين إلى ضرورة إجراء فحص الوافدين وتقديم تأييد سكن وجواز السفر قبل انتهاء الموعد تجنباً لترتب غرامة التأخير.',
  },
];

const DOSSIER_PRESETS: DossierPreset[] = [
  {
    id: 'iqama',
    titleFa: 'پرونده اخذ یا تمدید اقامت حوزوی',
    titleAr: 'ملف منح أو تجديد الإقامة الحوزوية',
    authorityAr: 'مديرية شؤون الإقامة',
    docs: [
      { id: 'd1', fa: 'اصل گذرنامه با حداقل ۶ ماه اعتبار + ۲ سری کپی رنگی صفحه اول و آخرین مهر ورود', ar: 'أصل جواز السفر (صلاحية 6 أشهر) + نسختان ملونتان مع آخر ختم دخول', copies: 'اصل + ۲ کپی', required: true },
      { id: 'd2', fa: 'معرفی‌نامه رسمی مدرسه علمیه یا حوزه (تأیید الدراسه)', ar: 'كتاب تأييد دراسة رسمي من المدرسة أو الحوزة', copies: 'اصل', required: true },
      { id: 'd3', fa: 'جواب آزمایش پزشکی بدو اقامت (فحص الوافدین)', ar: 'نتيجة الفحص الطبي للوافدين (فحص الوافدين)', copies: 'اصل', required: true },
      { id: 'd4', fa: 'تأییدیه سکونت مختار محله + کپی قرارداد اجاره و کارت ملی مالک', ar: 'تأييد سكن من مختار المحلة + عقد الإيجار ونسخة هوية المالك', copies: 'اصل + ۱ کپی', required: true },
      { id: 'd5', fa: '۴ قطعه عکس پرسنلی زمینه سفید', ar: '4 صور شخصية حديثة بخلفية بيضاء', copies: '۴ قطعه', required: true },
    ],
  },
  {
    id: 'school',
    titleFa: 'پرونده ثبت‌نام و انتقال مدرسه ایرانی/عراقی',
    titleAr: 'ملف تسجيل وانتقال الطالب في المدرسة',
    authorityAr: 'إدارة المدرسة / مديرية التربية',
    docs: [
      { id: 's1', fa: 'کارنامه و ریزنمرات پایه‌های قبلی با مهر مدرسه مبدأ و تأیید آموزش‌وپرورش', ar: 'الوثيقة المدرسية والدرجات مصدقة أصولياً', copies: 'اصل + ۲ کپی', required: true },
      { id: 's2', fa: 'کپی گذرنامه و اقامت معتبر دانش‌آموز و والدین', ar: 'نسخة جواز السفر والإقامة للطالب وولي الأمر', copies: '۲ سری', required: true },
      { id: 's3', fa: 'تأییدیه سکونت محله (تأیید سکن) و کارت واکسیناسیون', ar: 'تأييد سكن وبطاقة اللقاحات الصحية', copies: '۱ سری', required: true },
      { id: 's4', fa: '۶ قطعه عکس دانش‌آموز + شماره تماس اضطراری والدین', ar: '6 صور شخصية للطالب + رقم هاتف ولي الأمر', copies: '۶ قطعه', required: true },
    ],
  },
  {
    id: 'sakan',
    titleFa: 'پرونده دریافت تأییدیه سکونت از مختار محله',
    titleAr: 'ملف إصدار تأييد سكن من مختار المحلة',
    authorityAr: 'مختار المحلة / مكتب المعلومات',
    docs: [
      { id: 'k1', fa: 'قرارداد اجاره امضاشده بین مالک و مستأجر', ar: 'عقد إيجار موقع بين المالك والمستأجر', copies: 'اصل + ۱ کپی', required: true },
      { id: 'k2', fa: 'کپی کارت ملی عراقی (البطاقة الوطنية) و کارت سکن مالک', ar: 'نسخة البطاقة الوطنية وبطاقة السكن للمالك', copies: '۱ کپی', required: true },
      { id: 'k3', fa: 'کپی گذرنامه و مهر ورود مستأجر و اعضای خانواده', ar: 'نسخة جواز السفر وأختام الدخول للمستأجر والعائلة', copies: '۱ کپی', required: true },
      { id: 'k4', fa: 'متن آماده درخواست تأییدیه خطاب به اداره مقصد', ar: 'طلب تأييد سكن موجه إلى الجهة المطلوبة', copies: '۱ نسخه', required: false },
    ],
  },
  {
    id: 'cabotage',
    titleFa: 'پرونده کاپوتاژ و خروج موقت خودرو به عراق',
    titleAr: 'ملف إدخال السيارة السياحية (الكابوتاج)',
    authorityAr: 'جمارك الحدود / نادي السياحة والسيارات',
    docs: [
      { id: 'c1', fa: 'پروانه خروج موقت (کاپوتاژ) صادره از گمرک ایران', ar: 'رخصة الخروج المؤقت الجمركية', copies: 'اصل', required: true },
      { id: 'c2', fa: 'دفترچه بین‌المللی خودرو، پلاک ترانزیت و گواهینامه بین‌المللی', ar: 'اللوحة الدولية وإجازة السوق الدولية ودفتر السيارة', copies: 'اصل', required: true },
      { id: 'c3', fa: 'کارت خودرو، سند مالکیت یا وکالت‌نامه رسمی محضری با حق خروج از کشور', ar: 'سنوية السيارة أو وكالة رسمية مصدقة بحق السفر', copies: 'اصل + ۱ کپی', required: true },
      { id: 'c4', fa: 'بیمه‌نامه مرزی معتبر در خاک عراق', ar: 'تأمين السيارة الحدودي داخل العراق', copies: 'اصل', required: true },
    ],
  },
];

// SpeechRecognition minimal browser type
interface MinimalSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

export const LanguageAndDocsSuitePage: React.FC<LanguageAndDocsSuitePageProps> = ({
  toolId,
  city,
  isBookmarked,
  onToggleBookmark,
  onNavigate,
  onBack,
}) => {
  const { showToast } = useToast();

  // ---- Shared TTS Helper ----
  const speakArabic = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      showToast('مرورگر شما از پخش صوتی پشتیبانی نمی‌کند.');
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ar-IQ';
      u.rate = 0.9;
      window.speechSynthesis.speak(u);
    } catch {
      showToast('پخش صوتی در این مرورگر در دسترس نیست.');
    }
  };

  const copyText = async (txt: string, msg = 'متن کپی شد.') => {
    try {
      await navigator.clipboard.writeText(txt);
      showToast(msg);
    } catch {
      showToast('امکان کپی خودکار نبود.');
    }
  };

  // =========================================================================
  // Tool #57: Bilingual Address Card with Scannable QR Code
  // =========================================================================
  const [qrForm, setQrForm] = useState<Omit<SavedQrAddress, 'id'>>({
    ...DEFAULT_QR_CARD,
    city: city === 'کربلا' ? 'كربلاء المقدسة' : city === 'بغداد' ? 'بغداد' : 'النجف الأشرف',
  });
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [savedQrCards, setSavedQrCards] = useState<SavedQrAddress[]>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(QR_CARDS_KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (toolId !== 57) return;
    const targetPayload =
      qrForm.mapsUrl.trim() ||
      `https://maps.google.com/?q=${encodeURIComponent(`${qrForm.city} ${qrForm.arabicAddress}`)}`;
    let active = true;
    QRCode.toDataURL(targetPayload, {
      width: 220,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#111111', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [toolId, qrForm.mapsUrl, qrForm.city, qrForm.arabicAddress]);

  useEffect(() => {
    try {
      localStorage.setItem(QR_CARDS_KEY, JSON.stringify(savedQrCards));
    } catch {
      // ignore
    }
  }, [savedQrCards]);

  const saveCurrentQrCard = () => {
    if (!qrForm.arabicAddress.trim()) {
      showToast('نشانی عربی را وارد کنید.');
      return;
    }
    const next: SavedQrAddress = { ...qrForm, id: `qr-${Date.now()}` };
    setSavedQrCards((prev) => [next, ...prev].slice(0, 12));
    showToast('کارت نشانی در دستگاه شما ذخیره شد.');
  };

  // =========================================================================
  // Tool #78: Voice Translator Persian↔Iraqi Arabic + Dialect Lessons
  // =========================================================================
  const [voiceTab, setVoiceTab] = useState<'translator' | 'lessons'>('translator');
  const [voiceDirection, setVoiceDirection] = useState<'fa_to_iq' | 'iq_to_fa'>('fa_to_iq');
  const [voiceQuery, setVoiceQuery] = useState('');
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<MinimalSpeechRecognition | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});

  const speechSupported = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as Record<string, unknown>;
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  }, []);

  const unifiedPhraseBank = useMemo(() => {
    const lessonItems = IRAQI_DIALECT_LESSONS.flatMap((l) =>
      l.examples.map((ex, idx) => ({
        id: `${l.id}-${idx}`,
        category: l.level,
        fa: ex.fa,
        iq: ex.iq,
        phonetic: ex.phonetic,
      }))
    );
    const medicalItems = MEDICAL_PHRASES.map((m) => ({
      id: m.id,
      category: `درمان: ${m.category}`,
      fa: m.persian,
      iq: m.iraqiArabic,
      phonetic: m.phonetic,
    }));
    const glossaryItems = SPECIALIZED_GLOSSARY.map((g) => ({
      id: g.id,
      category: g.domain === 'hawza' ? 'حوزوی' : 'اداری و حقوقی',
      fa: `${g.persian} — ${g.exampleFa}`,
      iq: `${g.arabic} — ${g.exampleAr}`,
      phonetic: g.pronunciation,
    }));
    return [...lessonItems, ...medicalItems, ...glossaryItems];
  }, []);

  const matchedVoicePhrases = useMemo(() => {
    const q = normalizeSearchText(voiceQuery);
    if (!q) return unifiedPhraseBank.slice(0, 12);
    const tokens = q.split(' ').filter(Boolean);
    return unifiedPhraseBank
      .filter((item) => {
        const hay = normalizeSearchText(`${item.fa} ${item.iq} ${item.phonetic} ${item.category}`);
        return tokens.some((t) => hay.includes(t));
      })
      .slice(0, 18);
  }, [voiceQuery, unifiedPhraseBank]);

  const toggleVoiceCapture = () => {
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => MinimalSpeechRecognition;
      webkitSpeechRecognition?: new () => MinimalSpeechRecognition;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) {
      showToast('ورودی صوتی در این مرورگر پشتیبانی نمی‌شود؛ می‌توانید عبارت را تایپ کنید.');
      return;
    }
    try {
      const rec = new Ctor();
      rec.lang = voiceDirection === 'fa_to_iq' ? 'fa-IR' : 'ar-IQ';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (ev) => {
        const spoken = ev.results?.[0]?.[0]?.transcript ?? '';
        if (spoken) setVoiceQuery(spoken);
      };
      rec.onerror = () => {
        setIsListening(false);
        showToast('دریافت صدا ناموفق بود؛ دسترسی میکروفون را بررسی کنید.');
      };
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
      showToast('امکان شروع ضبط صوتی در مرورگر فراهم نشد.');
    }
  };

  // =========================================================================
  // Tool #79: Local Photo Text / Sign & Receipt Translator + Privacy Masking
  // =========================================================================
  const [photoSrc, setPhotoSrc] = useState<string>('');
  const [photoHighContrast, setPhotoHighContrast] = useState(false);
  const [masks, setMasks] = useState<MaskRect[]>([]);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [photoTextInput, setPhotoTextInput] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImgRef = useRef<HTMLImageElement | null>(null);

  const redrawPhotoCanvas = (img: HTMLImageElement, nextMasks: MaskRect[], enhance: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const maxW = 920;
    const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.filter = enhance ? 'grayscale(100%) contrast(155%) brightness(108%)' : 'none';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    ctx.filter = 'none';
    ctx.fillStyle = '#111111';
    for (const m of nextMasks) {
      ctx.fillRect(m.x, m.y, m.w, m.h);
    }
  };

  useEffect(() => {
    if (loadedImgRef.current && photoSrc) {
      redrawPhotoCanvas(loadedImgRef.current, masks, photoHighContrast);
    }
  }, [masks, photoHighContrast, photoSrc]);

  const handleUploadPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) {
      showToast('فقط فایل تصویری معتبر انتخاب کنید.');
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      loadedImgRef.current = img;
      setMasks([]);
      setPhotoSrc(url);
      setTimeout(() => redrawPhotoCanvas(img, [], photoHighContrast), 30);
    };
    img.src = url;
  };

  const getCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handleDownloadMaskedPhoto = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = 'iraqyar-masked-document.png';
    a.click();
    showToast('تصویر با پوشش اطلاعات حساس ذخیره شد.');
  };

  const photoTextAnalysis = useMemo(() => analyzeArabicNotice(photoTextInput), [photoTextInput]);

  // =========================================================================
  // Tool #80: Arabic Administrative & Hawza Notice Analyzer
  // =========================================================================
  const [noticeText, setNoticeText] = useState(SAMPLE_ARABIC_NOTICES[0].text);
  const noticeAnalysis = useMemo(() => analyzeArabicNotice(noticeText), [noticeText]);

  // =========================================================================
  // Tool #91: Specialized Hawza + Legal/Admin Bilingual Glossary
  // =========================================================================
  const [glossaryDomain, setGlossaryDomain] = useState<'all' | 'hawza' | 'legal'>('all');
  const [glossaryQuery, setGlossaryQuery] = useState('');

  const filteredGlossary = useMemo(() => {
    const q = normalizeSearchText(glossaryQuery);
    return SPECIALIZED_GLOSSARY.filter((item) => {
      if (glossaryDomain !== 'all' && item.domain !== glossaryDomain) return false;
      if (!q) return true;
      const hay = normalizeSearchText(
        `${item.arabic} ${item.persian} ${item.pronunciation} ${item.exampleAr} ${item.exampleFa}`
      );
      return q.split(' ').filter(Boolean).every((t) => hay.includes(t));
    });
  }, [glossaryDomain, glossaryQuery]);

  // =========================================================================
  // Tool #93: Printable Bilingual Invitation & Announcement Designer
  // =========================================================================
  const [inv, setInv] = useState<BilingualInvitationInput>({
    kind: 'majlis',
    titleFa: 'محفل انس با قرآن و نشست علمی طلاب',
    titleAr: 'محفل الأنس بالقرآن والندوة العلمية لطلبة الحوزة',
    host: 'جمعیت طلاب و خانواده‌های ایرانی مقیم نجف',
    dateText: 'پنج‌شنبه ۲۵ اردیبهشت ۱۴۰۵',
    timeText: '۱۸:۳۰ به وقت عراق',
    locationFa: 'نجف اشرف، حی الانصار، حسینیه ...',
    locationAr: 'النجف الأشرف، حي الأنصار، حسينية ...',
    note: 'حضور خانواده‌های گرامی آزاد است.',
  });
  const invitationPreviewText = useMemo(() => buildBilingualInvitationText(inv), [inv]);

  // =========================================================================
  // Tool #94: Printable Ordered Administrative Dossier Builder
  // =========================================================================
  const [selectedPresetId, setSelectedPresetId] = useState<string>('iqama');
  const [applicantName, setApplicantName] = useState('');
  const [applicantCity, setApplicantCity] = useState<string>(city);
  const [customDocFa, setCustomDocFa] = useState('');
  const [dossierDocs, setDossierDocs] = useState(
    DOSSIER_PRESETS[0].docs.map((d) => ({ ...d, checked: false }))
  );

  const activePreset = useMemo(
    () => DOSSIER_PRESETS.find((p) => p.id === selectedPresetId) ?? DOSSIER_PRESETS[0],
    [selectedPresetId]
  );

  const selectDossierPreset = (presetId: string) => {
    setSelectedPresetId(presetId);
    const p = DOSSIER_PRESETS.find((x) => x.id === presetId) ?? DOSSIER_PRESETS[0];
    setDossierDocs(p.docs.map((d) => ({ ...d, checked: false })));
  };

  const moveDossierDoc = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= dossierDocs.length) return;
    setDossierDocs((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const addCustomDossierDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customDocFa.trim()) return;
    setDossierDocs((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        fa: customDocFa.trim(),
        ar: 'مستند إضافي مرفق',
        copies: '۱ نسخه',
        required: false,
        checked: false,
      },
    ]);
    setCustomDocFa('');
  };

  const checkedDossierCount = dossierDocs.filter((d) => d.checked).length;

  // =========================================================================
  // Header metadata & Quick Switcher
  // =========================================================================
  const metaMap: Record<LanguageDocsToolId, { title: string; subtitle: string }> = {
    57: {
      title: 'سازنده کارت نشانی دوزبانه با کد QR نقشه (چاپی)',
      subtitle: 'کارت نشانی مدرسه، منزل یا کلینیک را به فارسی و عربی بسازید تا راننده تاکسی یا سرویس با اسکن کد QR مستقیم مسیر را باز کند.',
    },
    78: {
      title: 'مترجم صوتی فارسی↔عراقی و آموزش گام‌به‌گام لهجه عراقی',
      subtitle: 'جست‌وجوی صوتی و متنی مکالمات واقعی نجف و کربلا با تلفظ صوتی عربی عراقی + درس‌های کوتاه و آزمون تعاملی لهجه.',
    },
    79: {
      title: 'ترجمه متن عکس، تابلو و رسید + پوشش محلی اطلاعات حساس',
      subtitle: 'روی دستگاه خودتان اطلاعات حساس تصویر (شماره گذرنامه یا کارت) را سیاه کنید، خوانایی عکس را بالا ببرید و متن عربی آن را تحلیل کنید.',
    },
    80: {
      title: 'تحلیل‌گر و توضیح‌دهنده اطلاعیه‌های اداری و حوزوی عربی',
      subtitle: 'متن اطلاعیه عربی را بچسبانید تا نوع اطلاعیه، تاریخ‌ها، مبالغ، مکان‌ها، واژگان کلیدی و اقدام لازم به فارسی استخراج شود.',
    },
    91: {
      title: 'واژه‌نامه تخصصی حوزوی، حقوقی و اداری عراق',
      subtitle: 'معادل دقیق، تلفظ، مثال کاربردی و پخش صوتی اصطلاحات درس خارج، اقامت، اجاره و ادارات عراق.',
    },
    93: {
      title: 'طراح دعوت‌نامه و آگهی رسمی دوزبانه (قابل چاپ و ارسال)',
      subtitle: 'تولید کارت و متن استاندارد دوزبانه فارسی–عربی برای مجالس، دروس، نشست‌های علمی و مراسم خانوادگی.',
    },
    94: {
      title: 'سازنده پرونده اداری آماده چاپ با جلد دوزبانه',
      subtitle: 'مرتب‌سازی مدارک اقامت، مدرسه، مختار محله یا کاپوتاژ و چاپ جلد دوزبانه فارسی–عربی برای ارائه منظم به کارمند اداره.',
    },
  };

  const tabs: Array<{ id: LanguageDocsToolId; label: string }> = [
    { id: 78, label: 'مترجم صوتی و لهجه' },
    { id: 80, label: 'تحلیل اطلاعیه عربی' },
    { id: 79, label: 'عکس و پوشش محلی' },
    { id: 91, label: 'واژه‌نامه تخصصی' },
    { id: 57, label: 'کارت نشانی QR' },
    { id: 93, label: 'دعوت‌نامه دوزبانه' },
    { id: 94, label: 'پرونده اداری چاپی' },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title={metaMap[toolId].title}
        subtitle={metaMap[toolId].subtitle}
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      <div className="no-print flex items-center gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onNavigate(`#/tool/${t.id}`)}
            className={`jk-chip !min-h-[40px] !px-3.5 shrink-0 ${toolId === t.id ? 'jk-chip-on' : ''}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ===================================================================
          TOOL #57: BILINGUAL ADDRESS CARD WITH REAL QR CODE
         =================================================================== */}
      {toolId === 57 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <section className="no-print lg:col-span-6 jk-card p-5 space-y-3.5">
            <h2 className="text-sm font-black flex items-center gap-2">
              <QrCode className="size-4 text-[var(--accent)]" />
              <span>مشخصات کارت نشانی</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">عنوان کارت</label>
                <input
                  type="text"
                  value={qrForm.label}
                  onChange={(e) => setQrForm((p) => ({ ...p, label: e.target.value }))}
                  className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">کاربرد کارت</label>
                <select
                  value={qrForm.cardType}
                  onChange={(e) =>
                    setQrForm((p) => ({ ...p, cardType: e.target.value as SavedQrAddress['cardType'] }))
                  }
                  className="jk-field w-full min-h-[40px] px-2.5 text-xs font-bold"
                >
                  <option value="مدرسه">سرویس مدرسه / دانش‌آموز</option>
                  <option value="منزل">نشانی منزل</option>
                  <option value="درمانگاه">درمانگاه / بیمارستان</option>
                  <option value="مسیر تاکسی">کارت مسیر تاکسی</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">شهر (به عربی)</label>
                <input
                  type="text"
                  value={qrForm.city}
                  onChange={(e) => setQrForm((p) => ({ ...p, city: e.target.value }))}
                  className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">شماره تماس (اختیاری)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={qrForm.phone}
                  onChange={(e) => setQrForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="+964 78..."
                  className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">نشانی کامل به عربی (برای راننده)</label>
              <textarea
                rows={2}
                value={qrForm.arabicAddress}
                onChange={(e) => setQrForm((p) => ({ ...p, arabicAddress: e.target.value }))}
                className="jk-field w-full p-3 text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">نقطه شاخص نزدیک (نقطة دالة)</label>
              <input
                type="text"
                value={qrForm.landmark}
                onChange={(e) => setQrForm((p) => ({ ...p, landmark: e.target.value }))}
                className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">لینک نقشه (Google Maps / مختصات)</label>
              <input
                type="url"
                dir="ltr"
                value={qrForm.mapsUrl}
                onChange={(e) => setQrForm((p) => ({ ...p, mapsUrl: e.target.value }))}
                placeholder="https://maps.google.com/?q=32.0259,44.3462"
                className="jk-field w-full min-h-[40px] px-3 text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">توضیح فارسی</label>
              <input
                type="text"
                value={qrForm.persianNote}
                onChange={(e) => setQrForm((p) => ({ ...p, persianNote: e.target.value }))}
                className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
              />
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button type="button" onClick={saveCurrentQrCard} className="jk-btn jk-btn-primary !min-h-[40px] !text-xs">
                <Plus className="size-4" />
                <span>ذخیره در کارت‌های من</span>
              </button>
              <button type="button" onClick={() => window.print()} className="jk-btn jk-btn-gold !min-h-[40px] !text-xs">
                <Printer className="size-4" />
                <span>چاپ کارت نشانی</span>
              </button>
              <button
                type="button"
                onClick={() => speakArabic(`${qrForm.city}. ${qrForm.arabicAddress}. ${qrForm.landmark}`)}
                className="jk-btn !min-h-[40px] !text-xs"
              >
                <Volume2 className="size-4" />
                <span>پخش صوتی عربی</span>
              </button>
            </div>
          </section>

          <section className="lg:col-span-6 space-y-4">
            <div className="jk-card p-6 border-2 border-[var(--edge-strong)] space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1.5 flex-1 min-w-0">
                  <span className="inline-block rounded border border-[var(--edge)] bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-black text-[var(--accent)]">
                    بطاقة عنوان · {qrForm.cardType}
                  </span>
                  <h3 className="text-lg font-black text-[var(--ink)]">{qrForm.label}</h3>
                  <div className="text-xs font-bold text-[var(--ink-2)]">{qrForm.city}</div>
                </div>
                {qrDataUrl && (
                  <div className="shrink-0 rounded-lg border-2 border-[var(--edge-strong)] bg-white p-2 text-center">
                    <img src={qrDataUrl} alt="کد QR نشانی روی نقشه" className="size-28 sm:size-32 block" />
                    <span className="block mt-1 text-[10px] font-black text-[#111]">امسح للخريطة</span>
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] p-4 space-y-1.5">
                <div className="text-[11px] font-bold text-[var(--ink-3)]">العنوان بالعربية:</div>
                <div className="text-base sm:text-lg font-black text-[var(--ink)] leading-relaxed">
                  {qrForm.arabicAddress || '---'}
                </div>
                {qrForm.landmark && (
                  <div className="text-xs font-bold text-[var(--ink-2)]">{qrForm.landmark}</div>
                )}
                {qrForm.phone && (
                  <div className="text-xs font-black ltr-inline text-[var(--ink)] pt-1">
                    هاتف / تماس: {qrForm.phone}
                  </div>
                )}
              </div>

              {qrForm.persianNote && (
                <div className="text-xs text-[var(--ink-2)] border-t border-[var(--line-soft)] pt-2.5">
                  یادداشت فارسی: {qrForm.persianNote}
                </div>
              )}
            </div>

            {savedQrCards.length > 0 && (
              <div className="no-print jk-card p-4 space-y-2.5">
                <h3 className="text-xs font-black text-[var(--ink-2)]">کارت‌های ذخیره‌شده روی دستگاه شما</h3>
                <div className="space-y-2">
                  {savedQrCards.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] px-3 py-2"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          const { id: _id, ...rest } = c;
                          void _id;
                          setQrForm(rest);
                        }}
                        className="text-right min-w-0 flex-1 cursor-pointer"
                      >
                        <div className="text-xs font-black truncate">{c.label}</div>
                        <div className="text-[11px] text-[var(--ink-2)] truncate">{c.arabicAddress}</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSavedQrCards((prev) => prev.filter((x) => x.id !== c.id))}
                        aria-label="حذف کارت"
                        className="p-1.5 text-rose-700 dark:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ===================================================================
          TOOL #78: VOICE TRANSLATOR & IRAQI DIALECT LESSONS
         =================================================================== */}
      {toolId === 78 && (
        <div className="space-y-5">
          <div className="jk-card p-2.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setVoiceTab('translator')}
              className={`rounded-lg border py-2.5 text-xs sm:text-sm font-black cursor-pointer flex items-center justify-center gap-2 transition-colors ${
                voiceTab === 'translator'
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--edge)] bg-[var(--surface)] text-[var(--ink-2)]'
              }`}
            >
              <Mic className="size-4" />
              <span>مترجم صوتی و عبارات فوری</span>
            </button>
            <button
              type="button"
              onClick={() => setVoiceTab('lessons')}
              className={`rounded-lg border py-2.5 text-xs sm:text-sm font-black cursor-pointer flex items-center justify-center gap-2 transition-colors ${
                voiceTab === 'lessons'
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--edge)] bg-[var(--surface)] text-[var(--ink-2)]'
              }`}
            >
              <BookOpen className="size-4" />
              <span>آموزش گام‌به‌گام لهجه عراقی ({formatFaNumber(IRAQI_DIALECT_LESSONS.length)} درس)</span>
            </button>
          </div>

          {voiceTab === 'translator' ? (
            <div className="space-y-4">
              <section className="jk-card p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setVoiceDirection('fa_to_iq')}
                      className={`jk-chip !text-xs ${voiceDirection === 'fa_to_iq' ? 'jk-chip-on' : ''}`}
                    >
                      فارسی ← عربی عراقی
                    </button>
                    <button
                      type="button"
                      onClick={() => setVoiceDirection('iq_to_fa')}
                      className={`jk-chip !text-xs ${voiceDirection === 'iq_to_fa' ? 'jk-chip-on' : ''}`}
                    >
                      عربی عراقی ← فارسی
                    </button>
                  </div>
                  <span className="text-[11px] font-bold text-[var(--ink-3)]">
                    {speechSupported ? 'میکروفون مرورگر فعال است' : 'حالت جست‌وجوی متنی + پخش صوتی'}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={voiceQuery}
                    onChange={(e) => setVoiceQuery(e.target.value)}
                    placeholder={
                      voiceDirection === 'fa_to_iq'
                        ? 'بگویید یا بنویسید: تاکسی، تب دارم، تخفیف، اقامت، داروخانه...'
                        : 'اكتب أو انطق بالعراقي: بشقد، ماكو، تأييد سكن، سخونة...'
                    }
                    className="jk-field flex-1 min-h-[44px] px-3.5 text-sm font-bold"
                  />
                  <button
                    type="button"
                    onClick={toggleVoiceCapture}
                    className={`jk-btn !min-h-[44px] px-4 ${
                      isListening ? 'bg-rose-600 text-white border-rose-700' : 'jk-btn-gold'
                    }`}
                  >
                    {isListening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
                    <span>{isListening ? 'توقف ضبط' : 'گفتن با میکروفون'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5 text-xs">
                  {['تاکسی', 'تخفیف', 'تب', 'داروخانه', 'اقامت', 'مختار', 'ماكو'].map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setVoiceQuery(tag)}
                      className="rounded-md border border-[var(--edge)] bg-[var(--paper-2)] px-2.5 py-1 text-[11.5px] font-bold hover:border-[var(--edge-strong)] cursor-pointer"
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </section>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {matchedVoicePhrases.map((p) => (
                  <div key={p.id} className="jk-card p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded border border-[var(--edge)] bg-[var(--paper-2)] px-2 py-0.5 text-[11px] font-bold">
                        {p.category}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => speakArabic(p.iq)}
                          className="jk-btn !min-h-[32px] !px-2.5 !text-[11px]"
                        >
                          <Volume2 className="size-3.5" />
                          <span>پخش</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => copyText(`${p.iq}\n(${p.fa})`)}
                          className="jk-btn !min-h-[32px] !px-2.5 !text-[11px]"
                        >
                          <Copy className="size-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="text-sm font-black text-[var(--ink)]">{p.fa}</div>
                    <div className="rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] p-2.5 space-y-1">
                      <div className="text-sm font-black text-[var(--ink)]">{p.iq}</div>
                      <div className="text-[11.5px] text-[var(--ink-2)]">تلفظ: {p.phonetic}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {IRAQI_DIALECT_LESSONS.map((lesson, lIdx) => {
                const chosen = quizAnswers[lesson.id];
                const isCorrect = chosen === lesson.quiz.answerIndex;
                return (
                  <article key={lesson.id} className="jk-card p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="inline-block rounded border border-[var(--edge)] bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-black text-[var(--accent)]">
                          درس {formatFaNumber(lIdx + 1)} · {lesson.level}
                        </span>
                        <h3 className="mt-1.5 text-base font-black">{lesson.title}</h3>
                      </div>
                    </div>
                    <p className="text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed">{lesson.summary}</p>
                    <div className="rounded-lg border border-[var(--edge)] bg-[var(--yellow)]/25 p-3 text-xs font-bold leading-6">
                      نکته کلیدی: {lesson.keyRule}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                      {lesson.examples.map((ex, i) => (
                        <div
                          key={i}
                          className="rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] p-3 space-y-1.5"
                        >
                          <div className="text-xs font-bold text-[var(--ink-2)]">{ex.fa}</div>
                          <div className="text-sm font-black text-[var(--ink)]">{ex.iq}</div>
                          <div className="text-[11px] text-[var(--ink-3)]">تلفظ: {ex.phonetic}</div>
                          <button
                            type="button"
                            onClick={() => speakArabic(ex.iq)}
                            className="jk-btn !min-h-[30px] !px-2 !text-[11px] mt-1"
                          >
                            <Volume2 className="size-3.5" />
                            <span>شنیدن</span>
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-lg border border-[var(--edge)] bg-[var(--surface)] p-3.5 space-y-2">
                      <div className="text-xs font-black">آزمون سریع: {lesson.quiz.question}</div>
                      <div className="flex flex-wrap gap-2">
                        {lesson.quiz.options.map((opt, oIdx) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setQuizAnswers((p) => ({ ...p, [lesson.id]: oIdx }))}
                            className={`jk-chip !text-xs ${
                              chosen === oIdx ? 'jk-chip-on' : ''
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                      {chosen !== undefined && (
                        <div
                          className={`text-xs font-black ${
                            isCorrect ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          {isCorrect ? 'پاسخ دقیق و درست است!' : 'دوباره تلاش کنید و به نکته کلیدی درس توجه نمایید.'}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================
          TOOL #79: LOCAL PHOTO PRIVACY MASKING + SIGN/RECEIPT TRANSLATOR
         =================================================================== */}
      {toolId === 79 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <section className="lg:col-span-7 jk-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-black flex items-center gap-2">
                <Camera className="size-4 text-[var(--accent)]" />
                <span>بارگذاری عکس تابلو، رسید یا مدرک (پردازش ۱۰۰٪ محلی)</span>
              </h2>
              <label className="jk-btn jk-btn-gold !min-h-[38px] !text-xs cursor-pointer">
                <span>انتخاب عکس از دستگاه</span>
                <input type="file" accept="image/*" onChange={handleUploadPhoto} className="sr-only" />
              </label>
            </div>

            <div className="rounded-lg border border-amber-400/50 bg-amber-500/10 p-3 text-xs leading-6 flex items-start gap-2">
              <ShieldAlert className="size-4 shrink-0 text-amber-700 dark:text-amber-300 mt-0.5" />
              <span>
                هیچ تصویری به سرور ارسال نمی‌شود. برای پوشاندن شماره گذرنامه، کد ملی یا شماره حساب روی تصویر، کافی است انگشت یا ماوس را روی بخش حساس بکشید تا نوار سیاه امنیتی کشیده شود.
              </span>
            </div>

            {photoSrc ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPhotoHighContrast((v) => !v)}
                    className={`jk-chip !text-xs ${photoHighContrast ? 'jk-chip-on' : ''}`}
                  >
                    <Sparkles className="size-3.5" />
                    <span>{photoHighContrast ? 'حالت اسکن واضح: روشن' : 'تقویت خوانایی متن (سیاه‌وسفید)'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMasks([])}
                    disabled={masks.length === 0}
                    className="jk-btn !min-h-[34px] !text-xs disabled:opacity-40"
                  >
                    <Eraser className="size-3.5" />
                    <span>پاک‌کردن پوشش‌ها ({formatFaNumber(masks.length)})</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadMaskedPhoto}
                    className="jk-btn jk-btn-primary !min-h-[34px] !text-xs ms-auto"
                  >
                    <Download className="size-3.5" />
                    <span>دانلود تصویر امن‌شده</span>
                  </button>
                </div>

                <div className="overflow-hidden rounded-lg border-2 border-[var(--edge-strong)] bg-black/5">
                  <canvas
                    ref={canvasRef}
                    onPointerDown={(e) => {
                      const pt = getCanvasCoords(e);
                      setDragStart(pt);
                    }}
                    onPointerUp={(e) => {
                      if (!dragStart) return;
                      const end = getCanvasCoords(e);
                      const w = Math.abs(end.x - dragStart.x);
                      const h = Math.abs(end.y - dragStart.y);
                      if (w > 6 && h > 6) {
                        setMasks((prev) => [
                          ...prev,
                          {
                            x: Math.min(dragStart.x, end.x),
                            y: Math.min(dragStart.y, end.y),
                            w,
                            h,
                          },
                        ]);
                      }
                      setDragStart(null);
                    }}
                    className="w-full h-auto block cursor-crosshair touch-none"
                  />
                </div>
              </div>
            ) : (
              <div className="rounded-lg border-2 border-dashed border-[var(--edge)] p-8 text-center text-xs text-[var(--ink-2)]">
                تصویر تابلو، رسید عراقی، قبض مولّده یا برگه اداری را انتخاب کنید تا بدون خروج از دستگاه، بخش‌های حساس آن را بپوشانید یا خوانایی آن را افزایش دهید.
              </div>
            )}
          </section>

          <section className="lg:col-span-5 jk-card p-5 space-y-3.5">
            <h2 className="text-sm font-black flex items-center gap-2">
              <Languages className="size-4 text-[var(--accent)]" />
              <span>ترجمه و رمزگشایی متن روی تصویر یا رسید</span>
            </h2>
            <p className="text-xs text-[var(--ink-2)] leading-6">
              متن عربی روی عکس (با کمک انتخاب متن گوشی / Google Lens) را اینجا بچسبانید تا واژگان اداری، مبالغ، تاریخ‌ها و اقدام لازم به فارسی تفکیک شود:
            </p>
            <textarea
              rows={5}
              value={photoTextInput}
              onChange={(e) => setPhotoTextInput(e.target.value)}
              placeholder="مثال: وصل قبض مولدة أهلية - 45000 دينار - النجف - تاريخ 2026/05/01..."
              className="jk-field w-full p-3 text-sm font-bold"
            />
            {photoTextInput.trim() && (
              <div className="space-y-2.5 rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] p-3.5 text-xs">
                <div className="font-black text-[var(--ink)]">دسته تشخیص داده‌شده: {photoTextAnalysis.detectedCategory}</div>
                {photoTextAnalysis.detectedAmounts.length > 0 && (
                  <div>
                    <strong>مبالغ:</strong> {photoTextAnalysis.detectedAmounts.join(' · ')}
                  </div>
                )}
                {photoTextAnalysis.detectedDates.length > 0 && (
                  <div>
                    <strong>تاریخ‌ها:</strong> {photoTextAnalysis.detectedDates.join(' · ')}
                  </div>
                )}
                {photoTextAnalysis.matchedTerms.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {photoTextAnalysis.matchedTerms.map((t) => (
                      <span
                        key={t.ar}
                        className="rounded border border-[var(--edge)] bg-[var(--surface)] px-2 py-0.5 text-[11px] font-bold"
                      >
                        {t.ar} = {t.fa}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ===================================================================
          TOOL #80: ARABIC ADMINISTRATIVE & HAWZA NOTICE ANALYZER
         =================================================================== */}
      {toolId === 80 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <section className="lg:col-span-6 jk-card p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-black flex items-center gap-2">
                <FileSearch className="size-4 text-[var(--accent)]" />
                <span>متن اصلی اطلاعیه عربی</span>
              </h2>
              <button
                type="button"
                onClick={() => setNoticeText('')}
                className="jk-btn !min-h-[32px] !text-xs"
              >
                پاک‌کردن
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_ARABIC_NOTICES.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => setNoticeText(s.text)}
                  className="jk-chip !text-[11px]"
                >
                  نمونه: {s.label}
                </button>
              ))}
            </div>

            <textarea
              rows={7}
              value={noticeText}
              onChange={(e) => setNoticeText(e.target.value)}
              placeholder="متن عربی اطلاعیه اداره اقامت، حوزه، مدرسه یا دفتر مرجع را اینجا قرار دهید..."
              className="jk-field w-full p-3.5 text-sm font-bold leading-7"
            />

            <p className="text-[11.5px] text-[var(--ink-3)] leading-relaxed">{noticeAnalysis.cautionFa}</p>
          </section>

          <section className="lg:col-span-6 jk-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-black">تحلیل فارسی و اقدام پیشنهادی</h2>
              <span className="rounded border border-[var(--edge)] bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-black text-[var(--accent)]">
                {noticeAnalysis.detectedCategory}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] p-3">
                <div className="text-[11px] font-bold text-[var(--ink-3)]">تاریخ‌های استخراج‌شده</div>
                <div className="mt-1 font-black">
                  {noticeAnalysis.detectedDates.length > 0 ? noticeAnalysis.detectedDates.join(' ، ') : 'موردی یافت نشد'}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] p-3">
                <div className="text-[11px] font-bold text-[var(--ink-3)]">مبالغ استخراج‌شده</div>
                <div className="mt-1 font-black">
                  {noticeAnalysis.detectedAmounts.length > 0 ? noticeAnalysis.detectedAmounts.join(' ، ') : 'موردی یافت نشد'}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] p-3">
                <div className="text-[11px] font-bold text-[var(--ink-3)]">مکان / شهر</div>
                <div className="mt-1 font-black">
                  {noticeAnalysis.detectedLocations.length > 0 ? noticeAnalysis.detectedLocations.join(' ، ') : 'ذکر نشده'}
                </div>
              </div>
            </div>

            {noticeAnalysis.matchedTerms.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-black">واژگان کلیدی شناسایی‌شده در متن:</div>
                <div className="flex flex-wrap gap-1.5">
                  {noticeAnalysis.matchedTerms.map((t) => (
                    <span
                      key={t.ar}
                      className="rounded-md border border-[var(--edge)] bg-[var(--surface)] px-2.5 py-1 text-xs font-bold"
                    >
                      <strong>{t.ar}</strong> ← {t.fa}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="text-xs font-black">اقدامات پیشنهادی برای کاربر:</div>
              <ul className="space-y-1.5">
                {noticeAnalysis.actionStepsFa.map((step, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] px-3 py-2 text-xs leading-6"
                  >
                    <CheckCircle2 className="size-4 shrink-0 text-emerald-700 dark:text-emerald-400 mt-0.5" />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>
      )}

      {/* ===================================================================
          TOOL #91: SPECIALIZED HAWZA & LEGAL/ADMIN BILINGUAL GLOSSARY
         =================================================================== */}
      {toolId === 91 && (
        <div className="space-y-4">
          <div className="jk-card p-4 flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={glossaryQuery}
              onChange={(e) => setGlossaryQuery(e.target.value)}
              placeholder="جست‌وجو به فارسی یا عربی (مثلاً: الراتب، مباحثه، بطاقة السكن، تأمینات، کفیـل)..."
              className="jk-field flex-1 min-w-[220px] min-h-[42px] px-3 text-sm font-bold"
            />
            <div className="flex gap-1.5">
              {([
                ['all', 'همه'],
                ['hawza', 'حوزوی نجف'],
                ['legal', 'اداری و حقوقی'],
              ] as const).map(([val, lbl]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setGlossaryDomain(val)}
                  className={`jk-chip !text-xs ${glossaryDomain === val ? 'jk-chip-on' : ''}`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredGlossary.map((term) => (
              <div key={term.id} className="jk-card p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block rounded border border-[var(--edge)] bg-[var(--paper-2)] px-2 py-0.5 text-[10.5px] font-bold">
                      {term.domain === 'hawza' ? 'حوزوی' : 'اداری / حقوقی'}
                    </span>
                    <h3 className="mt-1 text-base font-black text-[var(--ink)]">{term.arabic}</h3>
                    <div className="text-xs font-extrabold text-[var(--ink-2)]">{term.persian}</div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => speakArabic(term.arabic)}
                      className="jk-btn !min-h-[32px] !px-2 !text-xs"
                      aria-label="تلفظ صوتی"
                    >
                      <Volume2 className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => copyText(`${term.arabic} — ${term.persian}\n${term.exampleAr}`)}
                      className="jk-btn !min-h-[32px] !px-2 !text-xs"
                      aria-label="کپی اصطلاح"
                    >
                      <Copy className="size-3.5" />
                    </button>
                  </div>
                </div>
                <div className="text-[11.5px] text-[var(--ink-3)]">تلفظ: {term.pronunciation}</div>
                <div className="rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] p-2.5 text-xs space-y-1">
                  <div className="font-bold text-[var(--ink)]">{term.exampleAr}</div>
                  <div className="text-[var(--ink-2)]">{term.exampleFa}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ===================================================================
          TOOL #93: BILINGUAL INVITATION & ANNOUNCEMENT DESIGNER
         =================================================================== */}
      {toolId === 93 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <section className="no-print lg:col-span-6 jk-card p-5 space-y-3.5">
            <h2 className="text-sm font-black flex items-center gap-2">
              <FileText className="size-4 text-[var(--accent)]" />
              <span>مشخصات دعوت‌نامه یا اطلاعیه رسمی</span>
            </h2>
            <div className="grid grid-cols-2 gap-2">
              {([
                ['majlis', 'مجلس / محفل'],
                ['lesson', 'آغاز درس / مباحثه'],
                ['conference', 'نشست علمی'],
                ['family', 'مراسم خانوادگی'],
              ] as const).map(([val, lbl]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setInv((p) => ({ ...p, kind: val }))}
                  className={`jk-chip !text-xs justify-center ${inv.kind === val ? 'jk-chip-on' : ''}`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="block text-xs font-bold mb-1">عنوان فارسی</label>
                <input
                  type="text"
                  value={inv.titleFa}
                  onChange={(e) => setInv((p) => ({ ...p, titleFa: e.target.value }))}
                  className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">عنوان عربی</label>
                <input
                  type="text"
                  value={inv.titleAr}
                  onChange={(e) => setInv((p) => ({ ...p, titleAr: e.target.value }))}
                  className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold mb-1">میزبان / برگزارکننده</label>
                  <input
                    type="text"
                    value={inv.host}
                    onChange={(e) => setInv((p) => ({ ...p, host: e.target.value }))}
                    className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">تاریخ</label>
                  <input
                    type="text"
                    value={inv.dateText}
                    onChange={(e) => setInv((p) => ({ ...p, dateText: e.target.value }))}
                    className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold mb-1">ساعت</label>
                  <input
                    type="text"
                    value={inv.timeText}
                    onChange={(e) => setInv((p) => ({ ...p, timeText: e.target.value }))}
                    className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">مکان (فارسی)</label>
                  <input
                    type="text"
                    value={inv.locationFa}
                    onChange={(e) => setInv((p) => ({ ...p, locationFa: e.target.value }))}
                    className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">مکان (عربی)</label>
                <input
                  type="text"
                  value={inv.locationAr}
                  onChange={(e) => setInv((p) => ({ ...p, locationAr: e.target.value }))}
                  className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">توضیح تکمیلی</label>
                <input
                  type="text"
                  value={inv.note}
                  onChange={(e) => setInv((p) => ({ ...p, note: e.target.value }))}
                  className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => copyText(invitationPreviewText, 'متن دوزبانه دعوت‌نامه کپی شد.')}
                className="jk-btn jk-btn-primary !min-h-[40px] !text-xs"
              >
                <Copy className="size-4" />
                <span>کپی برای پیام‌رسان‌ها</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="jk-btn jk-btn-gold !min-h-[40px] !text-xs"
              >
                <Printer className="size-4" />
                <span>چاپ کارت رسمی</span>
              </button>
            </div>
          </section>

          <section className="lg:col-span-6">
            <div className="jk-card p-6 sm:p-8 border-2 border-[var(--edge-strong)] text-center space-y-4">
              <div className="text-xs font-black text-[var(--ink-2)]">بسم الله الرحمن الرحیم</div>
              <div className="space-y-1.5">
                <h3 className="text-xl font-black text-[var(--ink)]">{inv.titleFa}</h3>
                <p className="text-sm font-bold text-[var(--ink-2)]">{inv.host}</p>
              </div>
              <div className="rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] p-3.5 text-xs space-y-1">
                <div className="font-black">
                  زمان: {inv.dateText} · ساعت {inv.timeText}
                </div>
                <div className="font-bold text-[var(--ink-2)]">مکان: {inv.locationFa}</div>
                {inv.note && <div className="text-[var(--ink-3)]">{inv.note}</div>}
              </div>
              <div className="border-t border-dashed border-[var(--edge-strong)] pt-4 space-y-1.5">
                <h4 className="text-lg font-black text-[var(--ink)]">{inv.titleAr}</h4>
                <div className="text-xs font-bold text-[var(--ink-2)]">
                  الزمان: {inv.dateText} — الساعة {inv.timeText}
                </div>
                <div className="text-xs font-bold text-[var(--ink-2)]">المكان: {inv.locationAr}</div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ===================================================================
          TOOL #94: PRINTABLE ORDERED ADMINISTRATIVE DOSSIER BUILDER
         =================================================================== */}
      {toolId === 94 && (
        <div className="space-y-5">
          <section className="no-print jk-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-black flex items-center gap-2">
                <FolderCheck className="size-4 text-[var(--accent)]" />
                <span>انتخاب نوع پرونده اداری</span>
              </h2>
              <span className="text-xs font-black tabular-nums text-[var(--ink-2)]">
                آماده شده: {formatFaNumber(checkedDossierCount)} از {formatFaNumber(dossierDocs.length)} مدرک
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {DOSSIER_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectDossierPreset(p.id)}
                  className={`jk-chip !text-xs ${selectedPresetId === p.id ? 'jk-chip-on' : ''}`}
                >
                  {p.titleFa}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">نام متقاضی (روی جلد پرونده)</label>
                <input
                  type="text"
                  value={applicantName}
                  onChange={(e) => setApplicantName(e.target.value)}
                  placeholder="نام و نام خانوادگی (اختیاری)"
                  className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">شهر پیگیری</label>
                <input
                  type="text"
                  value={applicantCity}
                  onChange={(e) => setApplicantCity(e.target.value)}
                  className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="jk-btn jk-btn-gold w-full !min-h-[40px] !text-xs"
                >
                  <Printer className="size-4" />
                  <span>چاپ جلد دوزبانه و فهرست پرونده</span>
                </button>
              </div>
            </div>

            <form onSubmit={addCustomDossierDoc} className="flex gap-2">
              <input
                type="text"
                value={customDocFa}
                onChange={(e) => setCustomDocFa(e.target.value)}
                placeholder="افزودن مدرک دلخواه به این پرونده..."
                className="jk-field flex-1 min-h-[38px] px-3 text-xs font-bold"
              />
              <button type="submit" className="jk-btn jk-btn-primary !min-h-[38px] !text-xs">
                <Plus className="size-4" />
                <span>افزودن</span>
              </button>
            </form>
          </section>

          {/* Printable Dossier Cover + Ordered Checklist */}
          <section className="jk-card p-6 border-2 border-[var(--edge-strong)] space-y-4">
            <div className="border-b-2 border-[var(--edge-strong)] pb-4 flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-bold text-[var(--ink-3)]">جلد دوزبانه پرونده اداری / غلاف ملف المعاملة</div>
                <h3 className="text-lg font-black">{activePreset.titleFa}</h3>
                <div className="text-base font-black text-[var(--ink-2)]">{activePreset.titleAr}</div>
              </div>
              <div className="text-xs space-y-1 text-left">
                <div>
                  <strong>الجهة:</strong> {activePreset.authorityAr}
                </div>
                <div>
                  <strong>المدينة / شهر:</strong> {applicantCity}
                </div>
                {applicantName && (
                  <div>
                    <strong>الاسم / نام:</strong> {applicantName}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2.5">
              {dossierDocs.map((doc, idx) => (
                <div
                  key={doc.id}
                  className={`rounded-lg border p-3 flex items-center justify-between gap-3 ${
                    doc.checked
                      ? 'border-emerald-600/50 bg-emerald-500/10'
                      : 'border-[var(--edge)] bg-[var(--paper-2)]'
                  }`}
                >
                  <label className="flex items-start gap-2.5 flex-1 min-w-0 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={doc.checked}
                      onChange={() =>
                        setDossierDocs((prev) =>
                          prev.map((d) => (d.id === doc.id ? { ...d, checked: !d.checked } : d))
                        )
                      }
                      className="mt-1 size-4 accent-emerald-700"
                    />
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-black">
                        {formatFaNumber(idx + 1)}. {doc.fa}
                      </div>
                      <div className="text-xs font-bold text-[var(--ink-2)] mt-0.5">{doc.ar}</div>
                      <span className="inline-block mt-1 rounded border border-[var(--edge)] bg-[var(--surface)] px-2 py-0.5 text-[10.5px] font-bold">
                        تعداد/نوع: {doc.copies}
                      </span>
                    </div>
                  </label>
                  <div className="no-print flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveDossierDoc(idx, -1)}
                      aria-label="بالا"
                      className="p-1.5 rounded border border-[var(--edge)] bg-[var(--surface)] disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowUp className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === dossierDocs.length - 1}
                      onClick={() => moveDossierDoc(idx, 1)}
                      aria-label="پایین"
                      className="p-1.5 rounded border border-[var(--edge)] bg-[var(--surface)] disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowDown className="size-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
