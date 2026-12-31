import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileSignature,
  HeartPulse,
  Home,
  Maximize2,
  Printer,
  School,
  ShieldAlert,
  Volume2,
  X,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import { CITIES } from '../../data/catalog';
import { getEffectiveFxNumbers } from '../../lib/fxEngine';
import { formatFaNumber } from '../../lib/text';
import { MEDICAL_PHRASES, NEIGHBORHOOD_PROFILES } from '../../lib/v5Data';
import {
  buildBilingualLeaseText,
  estimateRentSummary,
  filterNeighborhoods,
} from '../../lib/v5Engines';
import type { CityId, LoadedDataset, ManualRates } from '../../types/data';

export type HousingFamilyToolId = 81 | 82 | 87 | 88 | 89 | 90;

interface HousingAndFamilySuitePageProps {
  toolId: HousingFamilyToolId;
  city: CityId;
  dataset: LoadedDataset;
  manualRates: ManualRates;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onNavigate: (route: string) => void;
  onBack: () => void;
}

const FAMILY_CHECKLIST_KEY = 'iraqyar_family_roadmap_v5';

const FAMILY_ROADMAP_STEPS = [
  { id: 'f1', group: 'مدارک و ورود', title: 'کنترل اعتبار گذرنامه والدین و فرزندان (حداقل ۶ ماه)', route: '#/guide/23' },
  { id: 'f2', group: 'مدارک و ورود', title: 'تهیه پرونده کارنامه، ریزنمرات و ترجمه/تأییدیه مدارس فرزندان', route: '#/tool/90' },
  { id: 'f3', group: 'مسکن و محله', title: 'مقایسه محله‌های خانوادگی (دسترسی مدرسه، درمانگاه، مولّده)', route: '#/tool/82' },
  { id: 'f4', group: 'مسکن و محله', title: 'تنظیم پیش‌نویس قرارداد دوزبانه و چک‌لیست تحویل کنتورها', route: '#/tool/81' },
  { id: 'f5', group: 'اقامت و اداری', title: 'دریافت تأییدیه سکونت (تأیید سکن) از مختار محله', route: '#/guide/38' },
  { id: 'f6', group: 'اقامت و اداری', title: 'انجام فحص الوافدین و تشکیل پرونده اقامت همراهان', route: '#/guide/28' },
  { id: 'f7', group: 'درمان و ایمنی', title: 'ثبت شماره پزشک اطفال/زنان و چاپ کارت اضطراری دوزبانه خانواده', route: '#/tool/87' },
  { id: 'f8', group: 'مالی و روزمره', title: 'تنظیم بودجه ماهانه خانوار و ثبت یادآور انقضای مدارک', route: '#/tool/83' },
];

export const HousingAndFamilySuitePage: React.FC<HousingAndFamilySuitePageProps> = ({
  toolId,
  city,
  dataset,
  manualRates,
  isBookmarked,
  onToggleBookmark,
  onNavigate,
  onBack,
}) => {
  const { showToast } = useToast();

  const fxNums = useMemo(
    () => getEffectiveFxNumbers(dataset.rates, manualRates),
    [dataset.rates, manualRates]
  );
  const iqdToman = fxNums.iqdToman ?? 186.3;
  const usdToman = fxNums.usdToman ?? 289710;

  // Tool #81: Bilingual Lease Agreement Builder
  const [lease, setLease] = useState({
    city: city === 'نجف' ? 'النجف الأشرف' : city,
    district: 'حي الأنصار',
    landlordName: '',
    tenantName: '',
    monthlyRentIqd: '500000',
    depositIqd: '500000',
    startDate: new Date().toISOString().slice(0, 10),
    durationMonths: 12,
    generatorAmps: '6',
    notes: '',
  });
  const leaseTexts = useMemo(() => buildBilingualLeaseText(lease), [lease]);

  // Tool #82: Neighborhood Comparator & Rent Bank
  const [nbCity, setNbCity] = useState<string>('همه');
  const [nbSuit, setNbSuit] = useState<string>('همه');
  const [unitType, setUnitType] = useState<'studio' | '2bed' | 'house'>('2bed');
  const filteredNeighborhoods = useMemo(
    () => filterNeighborhoods(nbCity, nbSuit),
    [nbCity, nbSuit]
  );

  // Tool #87: Hospital Conversation + Printable Bilingual Emergency Card
  const [medTab, setMedTab] = useState<'phrases' | 'card'>('phrases');
  const [medCat, setMedCat] = useState<string>('همه');
  const [fullscreenPhrase, setFullscreenPhrase] = useState<(typeof MEDICAL_PHRASES)[number] | null>(null);
  const [emCard, setEmCard] = useState({
    fullName: '',
    bloodType: 'O+',
    allergiesFa: 'ندارد',
    allergiesAr: 'لا يوجد',
    medications: '',
    emergencyPhone: '',
    cityAddressAr: `${city} — `,
  });

  const speakArabic = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      showToast('پخش صوتی در این مرورگر پشتیبانی نمی‌شود.');
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ar-IQ';
    u.rate = 0.9;
    window.speechSynthesis.speak(u);
  };

  // Tool #88: Medical Centers & 24h Pharmacy Map/Filter
  const [medCity, setMedCity] = useState<CityId>(city);
  const [medFilter, setMedFilter] = useState<'all' | 'iranian' | 'iraqi' | 'talabeh'>('all');
  const medicalEntries = useMemo(() => {
    const all = (dataset.directory?.items ?? []).filter((d) =>
      [32, 33, 34, 35].includes(d.itemNumber)
    );
    return all.filter((d) => {
      if (d.city !== medCity) return false;
      if (medFilter === 'iranian') return d.itemNumber === 32 || d.itemNumber === 35;
      if (medFilter === 'iraqi') return d.itemNumber === 33;
      if (medFilter === 'talabeh') return d.itemNumber === 34;
      return true;
    });
  }, [dataset.directory, medCity, medFilter]);

  // Tool #89: Family Roadmap Checklist
  const [familyChecks, setFamilyChecks] = useState<Record<string, boolean>>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(FAMILY_CHECKLIST_KEY) || '{}');
      return raw && typeof raw === 'object' ? raw : {};
    } catch {
      return {};
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(FAMILY_CHECKLIST_KEY, JSON.stringify(familyChecks));
    } catch {
      // ignore
    }
  }, [familyChecks]);

  // Tool #90: School Comparator
  const schoolsList = useMemo(
    () => (dataset.directory?.items ?? []).filter((d) => d.itemNumber === 29),
    [dataset.directory]
  );
  const [schoolAId, setSchoolAId] = useState('');
  const [schoolBId, setSchoolBId] = useState('');
  const schoolA = schoolsList.find((s) => s.id === schoolAId) ?? schoolsList[0];
  const schoolB = schoolsList.find((s) => s.id === schoolBId) ?? schoolsList[1] ?? schoolsList[0];

  const meta: Record<HousingFamilyToolId, { title: string; subtitle: string }> = {
    81: {
      title: 'سازنده پیش‌نویس قرارداد اجاره دوزبانه (فارسی – عربی)',
      subtitle: 'تنظیم شفاف شروط اجاره، ودیعه، مولّده و تأییدیه سکونت مختار با خروجی قابل کپی و چاپ.',
    },
    82: {
      title: 'مقایسه محله‌های سکونت و بانک بازه اجاره‌بها در عراق',
      subtitle: 'بررسی فاصله تا حرم، بافت محله، حمل‌ونقل و بازه برآوردی اجاره به دینار، تومان و دلار.',
    },
    87: {
      title: 'مکالمه بیمارستان و اورژانس + کارت اضطراری دوزبانه قابل چاپ',
      subtitle: 'عبارات درمانی تمام‌صفحه با پخش صوتی برای نشان دادن به پزشک/داروساز + ساخت کارت اضطراری شخصی بدون آپلود.',
    },
    88: {
      title: 'نقشه و فیلتر مراکز درمانی و راهنمای داروخانه‌های شبانه‌روزی',
      subtitle: 'جست‌وجوی بیمارستان‌ها، درمانگاه‌های ایرانی، طرح‌های درمانی عتبات و مسیر یافتن داروخانه شبانه (صيدلية خافرة).',
    },
    89: {
      title: 'مسیر جامع خدمات خانواده ایرانی در عراق',
      subtitle: 'چک‌لیست یکپارچه اسکان، مدرسه بچه‌ها، اقامت همراهان، درمان و بودجه خانوار با ذخیره محلی.',
    },
    90: {
      title: 'مقایسه‌گر مدارس ایرانی و عراقی در عراق',
      subtitle: 'مقایسه کنار هم مدارس ثبت‌شده از نظر شهر، محدوده پوشش، وضعیت اعتبار و مدارک مورد نیاز ثبت‌نام.',
    },
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={meta[toolId].title}
        subtitle={meta[toolId].subtitle}
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      {/* TOOL #81: BILINGUAL LEASE AGREEMENT BUILDER */}
      {toolId === 81 && (
        <div className="space-y-5">
          <section className="jk-card p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 no-print">
            <div>
              <label className="block text-xs font-bold mb-1">شهر</label>
              <input
                type="text"
                value={lease.city}
                onChange={(e) => setLease({ ...lease, city: e.target.value })}
                className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">محله / نشانی</label>
              <input
                type="text"
                value={lease.district}
                onChange={(e) => setLease({ ...lease, district: e.target.value })}
                className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">نام مالک (المؤجر)</label>
              <input
                type="text"
                value={lease.landlordName}
                onChange={(e) => setLease({ ...lease, landlordName: e.target.value })}
                placeholder="نام و نام خانوادگی مالک"
                className="jk-field w-full min-h-[40px] px-3 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">نام مستأجر (المستأجر)</label>
              <input
                type="text"
                value={lease.tenantName}
                onChange={(e) => setLease({ ...lease, tenantName: e.target.value })}
                placeholder="نام مستأجر"
                className="jk-field w-full min-h-[40px] px-3 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">اجاره ماهانه (دینار)</label>
              <input
                type="text"
                dir="ltr"
                value={lease.monthlyRentIqd}
                onChange={(e) => setLease({ ...lease, monthlyRentIqd: e.target.value })}
                className="jk-field w-full min-h-[40px] px-3 text-xs font-bold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">ودیعه قابل بازگشت (دینار)</label>
              <input
                type="text"
                dir="ltr"
                value={lease.depositIqd}
                onChange={(e) => setLease({ ...lease, depositIqd: e.target.value })}
                className="jk-field w-full min-h-[40px] px-3 text-xs font-bold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">تاریخ شروع</label>
              <input
                type="date"
                dir="ltr"
                value={lease.startDate}
                onChange={(e) => setLease({ ...lease, startDate: e.target.value })}
                className="jk-field w-full min-h-[40px] px-3 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">مدت قرارداد (ماه)</label>
              <input
                type="number"
                min={1}
                max={36}
                dir="ltr"
                value={lease.durationMonths}
                onChange={(e) => setLease({ ...lease, durationMonths: Number(e.target.value) || 12 })}
                className="jk-field w-full min-h-[40px] px-3 text-xs font-bold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">سهم مولّده (آمپر)</label>
              <input
                type="text"
                dir="ltr"
                value={lease.generatorAmps}
                onChange={(e) => setLease({ ...lease, generatorAmps: e.target.value })}
                className="jk-field w-full min-h-[40px] px-3 text-xs font-bold tabular-nums"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs font-bold mb-1">شروط اضافی (تجهیزات، کولر، آبگرمکن، تعمیرات)</label>
              <input
                type="text"
                value={lease.notes}
                onChange={(e) => setLease({ ...lease, notes: e.target.value })}
                placeholder="مثلاً: تحویل ۲ عدد اسپلیت سالم، آبگرمکن و کلید ورودی"
                className="jk-field w-full min-h-[40px] px-3 text-xs"
              />
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="jk-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black flex items-center gap-1.5">
                  <FileSignature className="size-4" />
                  <span>نسخه فارسی توافق‌نامه</span>
                </h3>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(leaseTexts.persian);
                    showToast('متن فارسی قرارداد کپی شد.');
                  }}
                  className="jk-btn !min-h-[32px] !text-xs no-print"
                >
                  <Copy className="size-3.5" />
                  <span>کپی</span>
                </button>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-xs leading-loose text-[var(--ink)] bg-[var(--paper-2)] rounded-xl p-4">
                {leaseTexts.persian}
              </pre>
            </div>
            <div className="jk-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black">النسخة العربية (مسودة العقد)</h3>
                <div className="flex gap-1.5 no-print">
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(leaseTexts.arabic);
                      showToast('متن عربی قرارداد کپی شد.');
                    }}
                    className="jk-btn !min-h-[32px] !text-xs"
                  >
                    <Copy className="size-3.5" />
                    <span>کپی عربی</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="jk-btn jk-btn-gold !min-h-[32px] !text-xs"
                  >
                    <Printer className="size-3.5" />
                    <span>چاپ</span>
                  </button>
                </div>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-xs leading-loose text-[var(--ink)] bg-[var(--paper-2)] rounded-xl p-4">
                {leaseTexts.arabic}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* TOOL #82: NEIGHBORHOOD COMPARATOR & RENT RANGE BANK */}
      {toolId === 82 && (
        <div className="space-y-5">
          <section className="jk-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {['همه', 'نجف', 'کربلا', 'بغداد', 'کاظمین'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setNbCity(c)}
                  className={`jk-chip !min-h-[34px] !text-xs ${nbCity === c ? 'jk-chip-on' : ''}`}
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['همه', 'طلاب', 'خانواده', 'دسترسی مدارس', 'اقتصادی'].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setNbSuit(s)}
                  className={`jk-chip !min-h-[34px] !text-xs ${nbSuit === s ? 'jk-chip-on' : ''}`}
                >
                  {s}
                </button>
              ))}
            </div>
            <div className="flex gap-1.5">
              {(
                [
                  { id: 'studio', label: 'سوئیت / ۱ خواب' },
                  { id: '2bed', label: 'آپارتمان ۲ خواب' },
                  { id: 'house', label: 'خانه ویلایی (مشتمل/دار)' },
                ] as const
              ).map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setUnitType(u.id)}
                  className={`jk-chip !min-h-[34px] !text-xs ${unitType === u.id ? 'jk-chip-on' : ''}`}
                >
                  {u.label}
                </button>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredNeighborhoods.map((nb) => {
              const rent = estimateRentSummary(nb, unitType, iqdToman, usdToman, fxNums.usdToIqd ?? undefined);
              return (
                <article key={nb.id} className="jk-card p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-black">{nb.city} — {nb.nameFa}</h3>
                      <div className="text-xs font-bold text-[var(--ink-3)]">{nb.nameAr}</div>
                    </div>
                    <span className="rounded bg-[var(--paper-2)] border border-[var(--edge)] px-2 py-0.5 text-[11px] font-bold tabular-nums shrink-0">
                      {formatFaNumber(nb.distanceToHaramKm, 1)} کم تا حرم
                    </span>
                  </div>

                  <div className="rounded-xl bg-[var(--paper-2)] border border-[var(--edge)] p-3 text-xs space-y-1 tabular-nums">
                    <div className="text-[var(--ink-3)]">بازه برآوردی اجاره ماهانه (داده میدانی تقریبی):</div>
                    <div className="text-base font-black">
                      {formatFaNumber(rent.minIqd)} تا {formatFaNumber(rent.maxIqd)} دینار
                    </div>
                    <div className="text-[11px] text-[var(--ink-2)]">
                      ≈ {formatFaNumber(rent.minToman)} تا {formatFaNumber(rent.maxToman)} تومان (میانه حدود ${formatFaNumber(rent.midUsd)})
                    </div>
                  </div>

                  <div className="text-xs text-[var(--ink-2)] space-y-1 leading-relaxed">
                    <div><strong>خدمات محله:</strong> {nb.servicesScore}</div>
                    <div><strong>حمل‌ونقل:</strong> {nb.transportNote}</div>
                    <div className="text-amber-800 dark:text-amber-300"><strong>نکته بررسی حضوری:</strong> {nb.cautionNote}</div>
                  </div>
                </article>
              );
            })}
          </div>
          {NEIGHBORHOOD_PROFILES.length > 0 && (
            <p className="text-[11.5px] text-[var(--ink-3)]">
              توجه: بازه‌های اجاره‌بها برآورد آماری میدانی هستند و بسته به نوساز بودن ساختمان، مبله بودن، ایام زیارتی و طبقه تغییر می‌کنند.
            </p>
          )}
        </div>
      )}

      {/* TOOL #87: HOSPITAL PHRASES + PRINTABLE EMERGENCY CARD */}
      {toolId === 87 && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2 no-print">
            <button
              type="button"
              onClick={() => setMedTab('phrases')}
              className={`jk-chip !min-h-[40px] ${medTab === 'phrases' ? 'jk-chip-on' : ''}`}
            >
              <HeartPulse className="size-4" />
              <span>مکالمه تمام‌صفحه بیمارستان و داروخانه</span>
            </button>
            <button
              type="button"
              onClick={() => setMedTab('card')}
              className={`jk-chip !min-h-[40px] ${medTab === 'card' ? 'jk-chip-on' : ''}`}
            >
              <ShieldAlert className="size-4" />
              <span>سازنده کارت اضطراری دوزبانه (قابل چاپ)</span>
            </button>
          </div>

          {medTab === 'phrases' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {['همه', 'اورژانس', 'علائم', 'داروخانه', 'زنان و اطفال', 'آزمایشگاه'].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setMedCat(cat)}
                    className={`jk-chip !min-h-[34px] !text-xs ${medCat === cat ? 'jk-chip-on' : ''}`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {MEDICAL_PHRASES.filter((p) => medCat === 'همه' || p.category === medCat).map((p) => (
                  <div
                    key={p.id}
                    className={`jk-card p-4 space-y-2 ${p.urgent ? 'border-rose-600/50 bg-rose-500/5' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-black text-[var(--ink-3)]">{p.category}</span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => speakArabic(p.iraqiArabic)}
                          aria-label="پخش تلفظ عربی"
                          className="jk-btn !min-h-[32px] !px-2 !text-xs"
                        >
                          <Volume2 className="size-3.5" />
                          <span>پخش</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setFullscreenPhrase(p)}
                          aria-label="نمایش بزرگ برای پزشک"
                          className="jk-btn jk-btn-gold !min-h-[32px] !px-2 !text-xs"
                        >
                          <Maximize2 className="size-3.5" />
                          <span>نشان دادن</span>
                        </button>
                      </div>
                    </div>
                    <div className="text-sm font-black">{p.persian}</div>
                    <div className="text-base font-black text-emerald-800 dark:text-emerald-300 leading-relaxed">
                      {p.iraqiArabic}
                    </div>
                    <div className="text-[11px] text-[var(--ink-3)]">تلفظ: {p.phonetic}</div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
              <div className="jk-card p-5 space-y-3 no-print">
                <p className="text-xs text-[var(--ink-2)]">
                  اطلاعات این کارت به هیچ سروری ارسال نمی‌شود و صرفاً برای چاپ یا ذخیره تصویر در گوشی خودتان ساخته می‌شود.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">نام (یا نام خانوادگی)</label>
                    <input
                      type="text"
                      value={emCard.fullName}
                      onChange={(e) => setEmCard({ ...emCard, fullName: e.target.value })}
                      className="jk-field w-full min-h-[40px] px-3 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">گروه خونی</label>
                    <select
                      value={emCard.bloodType}
                      onChange={(e) => setEmCard({ ...emCard, bloodType: e.target.value })}
                      className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
                    >
                      {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'نامشخص'].map((bt) => (
                        <option key={bt} value={bt}>{bt}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">حساسیت دارویی (فارسی)</label>
                    <input
                      type="text"
                      value={emCard.allergiesFa}
                      onChange={(e) => setEmCard({ ...emCard, allergiesFa: e.target.value })}
                      className="jk-field w-full min-h-[40px] px-3 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">الحساسية الدوائية (عربی)</label>
                    <input
                      type="text"
                      value={emCard.allergiesAr}
                      onChange={(e) => setEmCard({ ...emCard, allergiesAr: e.target.value })}
                      className="jk-field w-full min-h-[40px] px-3 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">شماره تماس اضطراری همراه</label>
                    <input
                      type="tel"
                      dir="ltr"
                      value={emCard.emergencyPhone}
                      onChange={(e) => setEmCard({ ...emCard, emergencyPhone: e.target.value })}
                      placeholder="+964 780 ..."
                      className="jk-field w-full min-h-[40px] px-3 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">داروی مصرفی مهم</label>
                    <input
                      type="text"
                      value={emCard.medications}
                      onChange={(e) => setEmCard({ ...emCard, medications: e.target.value })}
                      placeholder="اختیاری"
                      className="jk-field w-full min-h-[40px] px-3 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold mb-1">نشانی محل اقامت (عربی کوتاه)</label>
                    <input
                      type="text"
                      value={emCard.cityAddressAr}
                      onChange={(e) => setEmCard({ ...emCard, cityAddressAr: e.target.value })}
                      className="jk-field w-full min-h-[40px] px-3 text-xs"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="jk-btn jk-btn-gold !min-h-[42px] !text-xs"
                >
                  <Printer className="size-4" />
                  <span>چاپ یا ذخیره PDF کارت اضطراری</span>
                </button>
              </div>

              {/* Printable Emergency Card Preview */}
              <div className="jk-card p-5 border-2 border-rose-700 space-y-3 bg-[var(--surface)]">
                <div className="flex items-center justify-between border-b border-rose-600/30 pb-2.5">
                  <div>
                    <div className="text-base font-black text-rose-700 dark:text-rose-400">
                      کارت اضطراری دوزبانه · بطاقة الطوارئ
                    </div>
                    <div className="text-[11px] font-bold text-[var(--ink-3)]">
                      عراق فدرال: ۹۱۱ · اقلیم کردستان: پلیس ۱۰۴، آمبولانس ۱۱۲، امداد ۱۱۵
                    </div>
                  </div>
                  <span className="rounded-lg bg-rose-700 text-white px-2.5 py-1 text-sm font-black ltr-inline">
                    {emCard.bloodType}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div>
                    <div className="text-[var(--ink-3)]">نام / الاسم:</div>
                    <div className="font-black text-sm">{emCard.fullName || '---'}</div>
                  </div>
                  <div>
                    <div className="text-[var(--ink-3)]">تماس فوری / اتصال طارئ:</div>
                    <div className="font-black font-mono text-sm ltr-inline">
                      {emCard.emergencyPhone || '---'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--ink-3)]">حساسیت / الحساسية:</div>
                    <div className="font-bold">
                      {emCard.allergiesFa} / {emCard.allergiesAr}
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--ink-3)]">داروی ثابت / العلاج:</div>
                    <div className="font-bold">{emCard.medications || 'ندارد / لا يوجد'}</div>
                  </div>
                  <div className="col-span-2">
                    <div className="text-[var(--ink-3)]">نشانی / العنوان:</div>
                    <div className="font-bold">{emCard.cityAddressAr}</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {fullscreenPhrase && (
            <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
              <div className="jk-card max-w-xl w-full p-6 space-y-5 text-center">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-black text-[var(--ink-3)]">{fullscreenPhrase.category}</span>
                  <button
                    type="button"
                    onClick={() => setFullscreenPhrase(null)}
                    aria-label="بستن"
                    className="jk-btn !min-h-[36px] !w-[36px] !p-0"
                  >
                    <X className="size-4" />
                  </button>
                </div>
                <div className="text-2xl sm:text-3xl font-black leading-relaxed text-emerald-800 dark:text-emerald-300">
                  {fullscreenPhrase.iraqiArabic}
                </div>
                <div className="text-sm font-bold text-[var(--ink-2)]">{fullscreenPhrase.persian}</div>
                <button
                  type="button"
                  onClick={() => speakArabic(fullscreenPhrase.iraqiArabic)}
                  className="jk-btn jk-btn-gold mx-auto !min-h-[44px]"
                >
                  <Volume2 className="size-4" />
                  <span>پخش صوتی عربی</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TOOL #88: MEDICAL CENTERS MAP & 24H PHARMACIES */}
      {toolId === 88 && (
        <div className="space-y-5">
          <div className="jk-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {CITIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setMedCity(c)}
                  className={`jk-chip !min-h-[34px] !text-xs ${medCity === c ? 'jk-chip-on' : ''}`}
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'همه مراکز' },
                  { id: 'iranian', label: 'ایرانی و فارسی‌زبان' },
                  { id: 'iraqi', label: 'بیمارستان عراقی' },
                  { id: 'talabeh', label: 'تسهیلات طلاب و عتبات' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setMedFilter(f.id)}
                  className={`jk-chip !min-h-[34px] !text-xs ${medFilter === f.id ? 'jk-chip-on' : ''}`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {medicalEntries.length === 0 ? (
              <div className="jk-card p-6 md:col-span-2 text-xs text-[var(--ink-2)] space-y-2">
                <div className="font-black text-sm">مرکز تأییدشده‌ای با این فیلتر برای {medCity} ثبت نشده است.</div>
                <p>از جست‌وجوی مستقیم نقشه گوگل برای نزدیک‌ترین بیمارستان یا داروخانه شبانه‌روزی (صيدلية خافرة) استفاده کنید.</p>
              </div>
            ) : (
              medicalEntries.map((item) => (
                <div key={item.id} className="jk-card p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-black">{item.title}</h3>
                    <span className="rounded bg-[var(--paper-2)] border border-[var(--edge)] px-2 py-0.5 text-[10.5px] font-bold shrink-0">
                      {item.status === 'verified' ? 'تأییدشده' : 'نیازمند استعلام'}
                    </span>
                  </div>
                  <div className="text-xs text-[var(--ink-2)]">{item.scope}</div>
                  {item.address && <div className="text-xs text-[var(--ink-3)]">نشانی: {item.address}</div>}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onNavigate(`#/directory/${item.itemNumber}`)}
                      className="jk-btn !min-h-[34px] !text-xs"
                    >
                      جزئیات کامل
                    </button>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.arabicName || item.title} ${item.city} Iraq`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="jk-btn jk-btn-gold !min-h-[34px] !text-xs"
                    >
                      <ExternalLink className="size-3.5" />
                      <span>مسیر در نقشه</span>
                    </a>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* 24h Pharmacy Section (Brief #25) */}
          <section className="jk-card p-5 space-y-3">
            <h3 className="text-sm font-black">یافتن داروخانه شبانه‌روزی و کشیک (صيدلية خافرة) در {medCity}</h3>
            <p className="text-xs text-[var(--ink-2)] leading-relaxed">
              نوبت داروخانه‌های شبانه‌روزی در شهرهای عراق به‌صورت دوره‌ای تغییر می‌کند؛ برای جلوگیری از مراجعه به داروخانه بسته، علاوه بر داروخانه‌های کنار اورژانس بیمارستان‌های بزرگ، وضعیت باز بودن لحظه‌ای را روی نقشه چک کنید:
            </p>
            <div className="flex flex-wrap gap-2">
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`صيدلية خافرة 24 ساعة ${medCity} العراق`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="jk-btn jk-btn-primary !min-h-[38px] !text-xs"
              >
                <ExternalLink className="size-3.5" />
                <span>جست‌وجوی داروخانه ۲۴ ساعته {medCity} در نقشه</span>
              </a>
              <button
                type="button"
                onClick={() => onNavigate('#/tool/87')}
                className="jk-btn !min-h-[38px] !text-xs"
              >
                جملات عربی داروخانه و اورژانس ←
              </button>
            </div>
          </section>
        </div>
      )}

      {/* TOOL #89: IRANIAN FAMILY ROADMAP */}
      {toolId === 89 && (
        <div className="space-y-4">
          <div className="jk-card p-4 flex items-center justify-between text-xs font-black">
            <span className="flex items-center gap-2">
              <Home className="size-4 text-[var(--accent)]" />
              <span>پیشرفت آماده شدن خانواده برای زندگی در عراق</span>
            </span>
            <span className="tabular-nums">
              {formatFaNumber(Object.values(familyChecks).filter(Boolean).length)} از{' '}
              {formatFaNumber(FAMILY_ROADMAP_STEPS.length)} گام
            </span>
          </div>
          <div className="space-y-2.5">
            {FAMILY_ROADMAP_STEPS.map((st) => {
              const done = Boolean(familyChecks[st.id]);
              return (
                <div
                  key={st.id}
                  className="jk-card p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <label className="flex items-start gap-2.5 cursor-pointer flex-1 min-w-[200px]">
                    <input
                      type="checkbox"
                      checked={done}
                      onChange={() =>
                        setFamilyChecks((prev) => ({ ...prev, [st.id]: !prev[st.id] }))
                      }
                      className="mt-1"
                    />
                    <div>
                      <span className="text-[11px] font-bold text-[var(--ink-3)]">{st.group}</span>
                      <div className={`text-sm font-black ${done ? 'line-through opacity-60' : ''}`}>
                        {st.title}
                      </div>
                    </div>
                  </label>
                  <button
                    type="button"
                    onClick={() => onNavigate(st.route)}
                    className="jk-btn !min-h-[34px] !text-xs shrink-0"
                  >
                    <CheckCircle2 className="size-3.5" />
                    <span>ابزار مرتبط</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TOOL #90: SCHOOL COMPARATOR */}
      {toolId === 90 && (
        <div className="space-y-5">
          {schoolsList.length < 2 ? (
            <div className="jk-card p-5 text-xs space-y-2">
              <div className="font-black text-sm">اطلاعات مدارس در حال بارگذاری است.</div>
              <button
                type="button"
                onClick={() => onNavigate('#/directory/29')}
                className="jk-btn jk-btn-gold !min-h-[36px] !text-xs"
              >
                باز کردن فهرست کامل مدارس
              </button>
            </div>
          ) : (
            <>
              <div className="jk-card p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">مدرسه اول</label>
                  <select
                    value={schoolA?.id ?? ''}
                    onChange={(e) => setSchoolAId(e.target.value)}
                    className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
                  >
                    {schoolsList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.city} — {s.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">مدرسه دوم</label>
                  <select
                    value={schoolB?.id ?? ''}
                    onChange={(e) => setSchoolBId(e.target.value)}
                    className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
                  >
                    {schoolsList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.city} — {s.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[schoolA, schoolB].map(
                  (sc, idx) =>
                    sc && (
                      <div key={`${sc.id}-${idx}`} className="jk-card p-5 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-black flex items-center gap-2">
                            <School className="size-4 text-[var(--accent)] shrink-0" />
                            <span>{sc.title}</span>
                          </h3>
                          <span className="rounded bg-[var(--paper-2)] border border-[var(--edge)] px-2 py-0.5 text-[11px] font-bold">
                            {sc.city}
                          </span>
                        </div>
                        <div className="text-xs space-y-1.5 text-[var(--ink-2)]">
                          <div><strong>نام عربی:</strong> {sc.arabicName || '—'}</div>
                          <div><strong>محدوده و پایه‌ها:</strong> {sc.scope}</div>
                          <div><strong>نشانی:</strong> {sc.address || 'نیازمند استعلام از دفتر مدرسه'}</div>
                          <div><strong>وضعیت بررسی:</strong> {sc.status === 'verified' ? 'تأییدشده' : 'نیازمند استعلام سال تحصیلی جدید'}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigate('#/directory/29')}
                          className="jk-btn !min-h-[34px] !text-xs"
                        >
                          <Building2 className="size-3.5" />
                          <span>جزئیات پذیرش و مدارک انتقال تحصیلی</span>
                        </button>
                      </div>
                    )
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
