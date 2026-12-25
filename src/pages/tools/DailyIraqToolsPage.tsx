import React, { useEffect, useMemo, useState } from 'react';
import {
  Copy,
  Maximize2,
  MessageSquare,
  Phone,
  Plus,
  Search,
  ShieldAlert,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import { normalizeSearchText, toLatinDigits } from '../../lib/text';

interface DailyIraqToolsPageProps {
  toolId: 49 | 52;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onNavigate: (route: string) => void;
  onBack: () => void;
}

interface UssdCode {
  title: string;
  code: string;
  note: string;
  category: 'balance' | 'internet' | 'account' | 'support';
}

interface OperatorInfo {
  id: 'zain' | 'asiacell' | 'korek';
  nameFa: string;
  nameAr: string;
  rechargePrefix: string;
  rechargeSuffix: string;
  supportNumber: string;
  codes: UssdCode[];
}

const OPERATORS: OperatorInfo[] = [
  {
    id: 'zain',
    nameFa: 'زین عراق (Zain IQ)',
    nameAr: 'زين العراق',
    rechargePrefix: '*101#',
    rechargeSuffix: '#',
    supportNumber: '107',
    codes: [
      { title: 'استعلام اعتبار (رصید)', code: '*100#', note: 'نمایش باقی‌مانده شارژ دینار', category: 'balance' },
      { title: 'شارژ با کارت (تعبئة الرصيد)', code: '*101*PIN#', note: 'به‌جای PIN رمز کارت شارژ را بزنید', category: 'balance' },
      { title: 'بسته‌های اینترنت زین', code: '*321#', note: 'منوی بسته‌های روزانه، هفتگی و ماهانه', category: 'internet' },
      { title: 'منوی اصلی خدمات زین', code: '*107#', note: 'بسته‌ها، سرویس‌ها و پیشنهادها', category: 'internet' },
      { title: 'انتقال اعتبار (تحويل رصيد)', code: '*211#', note: 'انتقال شارژ به خط زین دیگر', category: 'account' },
      { title: 'نمایش شماره سیم‌کارت من', code: '*107#', note: 'یا تماس با 107 / ارسال پیام به خط دیگر', category: 'account' },
      { title: 'پشتیبانی زین عراق', code: '107', note: 'تماس مستقیم با مرکز خدمات مشتریان', category: 'support' },
    ],
  },
  {
    id: 'asiacell',
    nameFa: 'آسیاسل (Asiacell)',
    nameAr: 'آسياسيل',
    rechargePrefix: '*133*',
    rechargeSuffix: '#',
    supportNumber: '111',
    codes: [
      { title: 'استعلام اعتبار (رصید)', code: '*133#', note: 'نمایش اعتبار و تاریخ اعتبار سیم‌کارت', category: 'balance' },
      { title: 'شارژ با کارت آسیاسل', code: '*133*PIN#', note: 'به‌جای PIN شماره کارت را وارد کنید', category: 'balance' },
      { title: 'بسته‌های اینترنت آسیاسل', code: '*299#', note: 'انتخاب و فعال‌سازی بسته اینترنت', category: 'internet' },
      { title: 'استعلام حجم باقی‌مانده اینترنت', code: '*133#', note: 'یا از طریق اپلیکیشن Asiacell', category: 'internet' },
      { title: 'انتقال اعتبار به خط دیگر', code: '*123#', note: 'فرمت: *123*مبلغ*شماره#', category: 'account' },
      { title: 'نمایش شماره سیم‌کارت من', code: '*233#', note: 'مشاهده شماره خط آسیاسل شما', category: 'account' },
      { title: 'پشتیبانی آسیاسل', code: '111', note: 'مرکز تماس شبانه‌روزی آسیاسل', category: 'support' },
    ],
  },
  {
    id: 'korek',
    nameFa: 'کورک (Korek)',
    nameAr: 'كورك تليكوم',
    rechargePrefix: '*221*',
    rechargeSuffix: '#',
    supportNumber: '411',
    codes: [
      { title: 'استعلام اعتبار (رصید)', code: '*211#', note: 'مشاهده مانده شارژ سیم‌کارت کورک', category: 'balance' },
      { title: 'شارژ با کارت کورک', code: '*221*PIN#', note: 'به‌جای PIN کد ۱۴ رقمی کارت را وارد کنید', category: 'balance' },
      { title: 'منوی بسته‌های اینترنت کورک', code: '*250#', note: 'خرید و لغو بسته‌های اینترنت', category: 'internet' },
      { title: 'انتقال اعتبار کورک', code: '*215#', note: 'انتقال شارژ بین خطوط کورک', category: 'account' },
      { title: 'پشتیبانی کورک', code: '411', note: 'تماس با مرکز خدمات مشتریان کورک', category: 'support' },
    ],
  },
];

const EMERGENCY_NUMBERS = [
  { label: 'پلیس اضطراری عراق (النجدة)', number: '104', note: 'سراسر عراق · ۲۴ ساعته' },
  { label: 'اورژانس پزشکی (الإسعاف الفوري)', number: '122', note: 'امداد پزشکی فوری' },
  { label: 'آتش‌نشانی و دفاع مدنی (الدفاع المدني)', number: '115', note: 'حوادث و آتش‌سوزی' },
  { label: 'پلیس راهنمایی و رانندگی (المرور)', number: '440', note: 'گزارش تصادف و ترافیک' },
  { label: 'اطلاعات فرودگاه نجف (استعلامات)', number: '+96433371111', note: 'بررسی پروازهای نجف' },
];

interface PhraseItem {
  id: string;
  cat: 'taxi' | 'market' | 'housing' | 'medical' | 'office' | 'hawza';
  fa: string;
  ar: string;
  pronunciation: string;
}

const PHRASE_CATS: { id: 'all' | PhraseItem['cat']; label: string }[] = [
  { id: 'all', label: 'همه جملات' },
  { id: 'taxi', label: 'تاکسی و مسیر' },
  { id: 'market', label: 'بازار و خرید' },
  { id: 'housing', label: 'خانه و مولّده' },
  { id: 'medical', label: 'درمان و داروخانه' },
  { id: 'office', label: 'اقامت و اداری' },
  { id: 'hawza', label: 'حوزه و مدرسه' },
];

const IRAQI_PHRASES: PhraseItem[] = [
  { id: 'p1', cat: 'taxi', fa: 'سلام، تا حرم حضرت علی (ع) چقدر می‌گیرید؟', ar: 'السلام عليكم، شكد تاخذ لحد الإمام علي (ع)؟', pronunciation: 'شگد تاخُذ لِحَدّ الامام علی؟' },
  { id: 'p2', cat: 'taxi', fa: 'لطفاً همین‌جا کنار بزنید، پیاده می‌شوم.', ar: 'من فضلك وگف هنا على صفحة، أريد أنزل.', pronunciation: 'مِن فَضلَک وُگُف هِنا علی صَفحه، اَرید اَنزِل.' },
  { id: 'p3', cat: 'taxi', fa: 'کرایه خیلی بالاست، کمتر حساب کن.', ar: 'الكروة غالية هواية، نزلها شوية رحم الله والديك.', pronunciation: 'الکَروه غالیه هِوایه، نَزِّلها شُوَیه رَحِمَ الله والِدَیک.' },
  { id: 'p4', cat: 'taxi', fa: 'یک دقیقه منتظر بمانید، الان برمی‌گردم.', ar: 'انتظرني دقيقة وحدة، هسة أرجع.', pronunciation: 'اِنتَظِرنی دَقیقه وَحده، هَسّه اَرجَع.' },
  { id: 'p5', cat: 'market', fa: 'قیمت این چقدر است؟', ar: 'هذا بيش؟ / شكد سعره؟', pronunciation: 'هاذا بِیش؟ / شگد سِعرَه؟' },
  { id: 'p6', cat: 'market', fa: 'تخفیف ندارد؟ آخرش چند؟', ar: 'ما بيه مجال؟ آخر سعر شكد؟', pronunciation: 'ما بیه مَجال؟ آخِر سِعر شگد؟' },
  { id: 'p7', cat: 'market', fa: 'آب تصفیه (RO) و کپسول گاز می‌خواهم.', ar: 'أريد دبة مي RO وقنينة غاز.', pronunciation: 'اَرید دَبّه مَی آر-او و قِنّینه غاز.' },
  { id: 'p8', cat: 'market', fa: 'پول خرد ندارم، می‌توانید خرد کنید؟', ar: 'ما عندي خردة، تكدر تصرفلي هاي الورقة؟', pronunciation: 'ما عِندی خُرده، تِگدَر تِصرُفلی های الوَرَقه؟' },
  { id: 'p9', cat: 'housing', fa: 'نرخ هر آمپر مولّده این ماه چقدر است؟', ar: 'شكد سعر الأمبير مال المولدة هذا الشهر؟', pronunciation: 'شگد سِعر الامبیر مال الموَلِّده هاذا الشَّهَر؟' },
  { id: 'p10', cat: 'housing', fa: 'برق مولّده قطع شده، لطفاً فیوز (جوزه) را چک کنید.', ar: 'المولدة طفت عندنا، بلا زحمة شوف الجوزة.', pronunciation: 'الموَلِّده طُفَت عِدنَه، بَلا زَحمَه شوف الجوزه.' },
  { id: 'p11', cat: 'housing', fa: 'قرارداد اجاره با مهر دفتر املاک و رسید ودیعه می‌خواهم.', ar: 'أريد عقد إيجار مصدق ووصل بالتأمينات.', pronunciation: 'اَرید عَقد ایجار مُصَدَّق و وَصل بِالتَّأمینات.' },
  { id: 'p12', cat: 'housing', fa: 'کولر اسپلیت خوب خنک نمی‌کند، سرویس لازم دارد.', ar: 'السبلت ما يبرد زين، يحتاج غسل أو شحن غاز.', pronunciation: 'السِبلِت ما یِبَرِّد زَین، یِحتاج غَسِل اَو شَحن غاز.' },
  { id: 'p13', cat: 'medical', fa: 'فرزندم تب دارد، لطفاً شربت تب‌بر مناسب بدهید.', ar: 'ابني عنده سخونة، أريد شراب خافض حرارة مناسب لعمره.', pronunciation: 'اِبنی عِندَه صُخونه، اَرید شَراب خافِض حَراره مُناسِب لِعُمرَه.' },
  { id: 'p14', cat: 'medical', fa: 'این دارو را طبق نسخه می‌خواهم، معادل معتبر دارید؟', ar: 'أريد هذا الدوا حسب الوصفة، أكو بديل أصلي؟', pronunciation: 'اَرید هاذا الدَّوا حَسَب الوَصفه، اَکو بَدیل اَصلی؟' },
  { id: 'p15', cat: 'medical', fa: 'بخش اورژانس و آزمایشگاه کجاست؟', ar: 'وين قسم الطوارئ والمختبر من فضلك؟', pronunciation: 'وَین قِسم الطَّوارِئ و المُختَبَر مِن فَضلَک؟' },
  { id: 'p16', cat: 'office', fa: 'برای تمدید اقامت حوزوی و پیگیری پرونده آمده‌ام.', ar: 'جاي أجدد الإقامة الحوزوية وأتابع المعاملة.', pronunciation: 'جای اُجَدِّد الاقامه الحَوزَویّه و اُتابِع المُعامَله.' },
  { id: 'p17', cat: 'office', fa: 'تأیید سکونت (تأیید مختار محله) لازم دارم.', ar: 'أحتاج تأييد سكن من مختار المنطقة.', pronunciation: 'اَحتاج تَأیید سَکَن مِن مُختار المَنطِقه.' },
  { id: 'p18', cat: 'office', fa: 'لطفاً کپی رنگی گذرنامه و اقامت برایم بگیرید.', ar: 'بلا زحمة أريد استنساخ ملون للجواز والإقامة.', pronunciation: 'بَلا زَحمَه اَرید اِستِنساخ مُلَوَّن لِلجَواز و الاقامه.' },
  { id: 'p19', cat: 'hawza', fa: 'امروز دروس حوزه دایر است یا تعطیل؟', ar: 'اليوم الدروس الحوزوية مستمرة لو عطلة؟', pronunciation: 'الیَوم الدُّروس الحَوزَویّه مُستَمِرّه لو عُطلَه؟' },
  { id: 'p20', cat: 'hawza', fa: 'ببخشید، ساعت شروع درس استاد چه زمانی است؟', ar: 'عفواً شيخنا، ساعة بيش يبدي درس الأستاذ؟', pronunciation: 'عَفواً شَیخنا، ساعَه بِیش یِبدی دَرس الاُستاذ؟' },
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

export const DailyIraqToolsPage: React.FC<DailyIraqToolsPageProps> = ({
  toolId,
  isBookmarked,
  onToggleBookmark,
  onNavigate,
  onBack,
}) => {
  const { showToast } = useToast();

  // Tool 49: Operators & Recharge Builder
  const [selectedOpId, setSelectedOpId] = useState<'zain' | 'asiacell' | 'korek'>('zain');
  const [rechargePin, setRechargePin] = useState('');

  // Tool 52: Phrasebook & Taxi Cards
  const [phraseQuery, setPhraseQuery] = useState('');
  const [phraseCat, setPhraseCat] = useState<'all' | PhraseItem['cat']>('all');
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

  const activeOp = OPERATORS.find((o) => o.id === selectedOpId) ?? OPERATORS[0];

  const cleanPin = toLatinDigits(rechargePin).replace(/\D/g, '');
  const builtRechargeCode = useMemo(() => {
    if (!cleanPin) return '';
    if (selectedOpId === 'zain') return `*101*${cleanPin}#`;
    if (selectedOpId === 'asiacell') return `*133*${cleanPin}#`;
    return `*221*${cleanPin}#`;
  }, [cleanPin, selectedOpId]);

  const filteredPhrases = useMemo(() => {
    const q = normalizeSearchText(phraseQuery);
    return IRAQI_PHRASES.filter((p) => {
      if (phraseCat !== 'all' && p.cat !== phraseCat) return false;
      if (!q) return true;
      const hay = normalizeSearchText(`${p.fa} ${p.ar} ${p.pronunciation}`);
      return q.split(' ').filter(Boolean).every((t) => hay.includes(t));
    });
  }, [phraseCat, phraseQuery]);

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

  const tabs: { id: 49 | 52; label: string }[] = [
    { id: 49, label: '۴۹. کدهای USSD و شماره‌های ضروری عراق' },
    { id: 52, label: '۵۲. جملات عراقی و کارت نشانی تاکسی' },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title={
          toolId === 49
            ? 'کدهای USSD اپراتورهای عراق و شماره‌های اضطراری'
            : 'واژه‌نامه روزمره عراقی و کارت نشانی تاکسی'
        }
        subtitle={
          toolId === 49
            ? 'دسترسی یک‌کلیکی به کدهای زین، آسیاسل و کورک، ساخت کد شارژ و شماره‌های فوری پلیس و اورژانس عراق.'
            : 'جملات کاربردی به لهجه عراقی با تلفظ فارسی، نمایش بزرگ تمام‌صفحه برای راننده و فروشنده + ذخیره نشانی منزل شما.'
        }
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
            className={`jk-chip !min-h-[42px] !px-4 ${toolId === tab.id ? 'jk-chip-on' : ''}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TOOL 49: IRAQ OPERATORS USSD & EMERGENCY */}
      {toolId === 49 && (
        <div className="space-y-5">
          {/* Operator Selector */}
          <div className="jk-card p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-black flex items-center gap-2">
                  <Smartphone className="size-4 text-[var(--accent)]" aria-hidden="true" />
                  <span>انتخاب اپراتور سیم‌کارت عراقی</span>
                </h2>
                <p className="text-xs text-[var(--ink-3)] mt-0.5">
                  با لمس هر کد روی گوشی، مستقیماً در شماره‌گیر باز می‌شود یا می‌توانید کپی کنید.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {OPERATORS.map((op) => (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => setSelectedOpId(op.id)}
                    className={`jk-chip ${selectedOpId === op.id ? 'jk-chip-on' : ''}`}
                  >
                    {op.nameFa}
                  </button>
                ))}
              </div>
            </div>

            {/* Interactive Recharge Code Builder */}
            <div className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-4 space-y-3">
              <div className="text-xs font-black text-[var(--ink)]">
                شارژ سریع کارت {activeOp.nameFa} (بدون نیاز به تایپ ستاره و مربع)
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={rechargePin}
                  onChange={(e) => setRechargePin(e.target.value)}
                  placeholder="شماره رمز کارت شارژ را وارد یا جای‌گذاری کنید..."
                  className="jk-field flex-1 min-h-[44px] px-3.5 text-sm font-mono tabular-nums"
                />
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

            {/* Codes Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activeOp.codes.map((item, idx) => (
                <div
                  key={`${activeOp.id}-${idx}`}
                  className="jk-card-pearl p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-black text-[var(--ink)]">{item.title}</div>
                    <div className="text-xs text-[var(--ink-3)] mt-0.5">{item.note}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <a
                      href={`tel:${encodeURIComponent(item.code.replace('PIN', ''))}`}
                      className="jk-btn jk-btn-primary !min-h-[36px] !px-3 ltr-inline font-mono text-xs"
                    >
                      {item.code}
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopy(item.code, item.title)}
                      aria-label={`کپی ${item.code}`}
                      className="jk-btn !min-h-[36px] !px-2.5"
                    >
                      <Copy className="size-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Emergency & Essential Iraq Short Numbers */}
          <div className="jk-card p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="size-5 text-[var(--danger)]" aria-hidden="true" />
              <h2 className="text-base font-black">شماره‌های ضروری و اضطراری در عراق</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {EMERGENCY_NUMBERS.map((em) => (
                <div
                  key={em.number}
                  className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-black text-[var(--ink)]">{em.label}</div>
                    <div className="text-[11px] text-[var(--ink-3)] mt-0.5">{em.note}</div>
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
        </div>
      )}

      {/* TOOL 52: IRAQI PHRASEBOOK + PERSONAL TAXI ADDRESS CARD */}
      {toolId === 52 && (
        <div className="space-y-6">
          {/* Section A: Personal Taxi Address Cards (Saved Locally) */}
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

          {/* Section B: Iraqi Everyday Phrasebook */}
          <section className="jk-card p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <MessageSquare className="size-4 text-[var(--accent)]" aria-hidden="true" />
                <h2 className="text-base font-black">جملات روزمره لهجه عراقی و اداری</h2>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="size-4 text-[var(--ink-3)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={phraseQuery}
                  onChange={(e) => setPhraseQuery(e.target.value)}
                  placeholder="جست‌وجو: کرایه، مولده، داروخانه، اقامت..."
                  className="jk-field w-full min-h-[40px] pr-9 pl-3 text-xs sm:text-sm"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PHRASE_CATS.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setPhraseCat(cat.id)}
                  className={`jk-chip !min-h-[34px] !text-xs ${phraseCat === cat.id ? 'jk-chip-on' : ''}`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredPhrases.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="text-xs font-bold text-[var(--ink-3)]">{p.fa}</div>
                    <div lang="ar" className="text-[16px] font-black text-[var(--ink)] leading-snug">
                      {p.ar}
                    </div>
                    <div className="text-xs font-semibold text-[var(--accent)]">
                      تلفظ: {p.pronunciation}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-2 border-t border-[var(--line-soft)]">
                    <button
                      type="button"
                      onClick={() =>
                        setBigCard({ titleFa: p.fa, arabic: p.ar, sub: `تلفظ: ${p.pronunciation}` })
                      }
                      className="jk-btn jk-btn-primary !min-h-[34px] !text-xs flex-1"
                    >
                      <Maximize2 className="size-3.5" aria-hidden="true" />
                      <span>نمایش بزرگ</span>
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

      {/* Fullscreen High-Contrast Arabic Display Modal (for Iraqi driver / shopkeeper) */}
      {bigCard && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="کارت نمایش بزرگ عربی"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#030e0b]/92 p-4 backdrop-blur-md anim-fade"
          onClick={() => setBigCard(null)}
        >
          <div
            className="jk-card-ink w-full max-w-2xl p-6 sm:p-10 text-center space-y-6 anim-pop"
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
              className="text-[28px] sm:text-[40px] font-black leading-[1.45] text-[#fff8e1] select-text"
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
                <span>کپی متن عربی</span>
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
