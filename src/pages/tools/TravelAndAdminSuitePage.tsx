import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  MapPin,
  Package,
  Plus,
  Printer,
  RotateCcw,
  Scale,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import { CITIES } from '../../data/catalog';
import { formatFaNumber, parseLocalizedNumber } from '../../lib/text';
import {
  INITIAL_OFFICE_EXPERIENCES,
  REGULATION_UPDATES,
  type OfficeExperienceNote,
} from '../../lib/v5Data';
import { computeIraqOfficeStatuses, estimateShippingCost } from '../../lib/v5Engines';
import type { CityId, LoadedDataset, ManualRates } from '../../types/data';

export type TravelAdminToolId = 40 | 42 | 43 | 85 | 92;

interface TravelAndAdminSuitePageProps {
  toolId: TravelAdminToolId;
  city: CityId;
  dataset: LoadedDataset;
  manualRates: ManualRates;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onNavigate: (route: string) => void;
  onBack: () => void;
}

interface BorderCrossingRow {
  id: string;
  nameFa: string;
  nameAr: string;
  iranProvince: string;
  iraqProvince: string;
  distanceToNajafKm: number;
  distanceToKarbalaKm: number;
  distanceToBaghdadKm: number;
  vehicleAllowed: string;
  note: string;
}

const DEFAULT_BORDERS: BorderCrossingRow[] = [
  {
    id: 'mehran',
    nameFa: 'گذرگاه مرزی مهران (زرباطیه)',
    nameAr: 'منفذ مهران / زرباطية',
    iranProvince: 'ایلام',
    iraqProvince: 'واسط',
    distanceToNajafKm: 295,
    distanceToKarbalaKm: 270,
    distanceToBaghdadKm: 245,
    vehicleAllowed: 'تردد مسافری ۲۴ ساعته + کاپوتاژ خودرو (استعلام روز)',
    note: 'نزدیک‌ترین مرز پرتردد برای نجف، کربلا و تهران؛ در ایام مناسبتی شلوغی بیشتر است.',
  },
  {
    id: 'shalamcheh',
    nameFa: 'گذرگاه مرزی شلمچه',
    nameAr: 'منفذ الشلامجة',
    iranProvince: 'خوزستان (خرمشهر)',
    iraqProvince: 'بصره',
    distanceToNajafKm: 470,
    distanceToKarbalaKm: 545,
    distanceToBaghdadKm: 575,
    vehicleAllowed: 'تردد مسافری، خانواده و اتباع خارجی',
    note: 'دسترسی مناسب برای جنوب ایران و حمل بار و لوازم منزل به سمت بصره و نجف.',
  },
  {
    id: 'chazabeh',
    nameFa: 'گذرگاه مرزی چذابه (شیب)',
    nameAr: 'منفذ الشيب',
    iranProvince: 'خوزستان (بستان)',
    iraqProvince: 'میسان (عماره)',
    distanceToNajafKm: 420,
    distanceToKarbalaKm: 495,
    distanceToBaghdadKm: 410,
    vehicleAllowed: 'مسافری و تجاری',
    note: 'گزینه خلوت‌تر در برخی روزهای سال؛ پیش از حرکت ساعت کار پایانه را بررسی کنید.',
  },
  {
    id: 'khosravi',
    nameFa: 'گذرگاه مرزی خسروی (منذریه)',
    nameAr: 'منفذ المنذرية',
    iranProvince: 'کرمانشاه (قصرشیرین)',
    iraqProvince: 'دیالی',
    distanceToNajafKm: 350,
    distanceToKarbalaKm: 285,
    distanceToBaghdadKm: 185,
    vehicleAllowed: 'مسافری (ساعت تردد متغیر در برخی فصول)',
    note: 'نزدیک‌ترین مسیر زمینی به کاظمین، بغداد و سامرا.',
  },
  {
    id: 'bashmaq',
    nameFa: 'گذرگاه مرزی باشماق / تمرچین',
    nameAr: 'منفذ باشماق / حاج عمران',
    iranProvince: 'کردستان / آذربایجان غربی',
    iraqProvince: 'اقلیم کردستان (سلیمانیه/اربیل)',
    distanceToNajafKm: 620,
    distanceToKarbalaKm: 590,
    distanceToBaghdadKm: 460,
    vehicleAllowed: 'مسافری و خودرویی به سمت اقلیم کردستان',
    note: 'برای ورود به عراق فدرال از مسیر اقلیم، ضوابط ویزای عراق فدرال را پیشاپیش کنترل کنید.',
  },
];

const TRAVEL_CHECKLIST_KEY = 'iraqyar_travel_consular_checklist_v5';
const EXPERIENCES_KEY = 'iraqyar_office_experiences_v5';

const TRAVEL_CHECKLIST_ITEMS: Array<{ id: string; group: string; title: string; route?: string }> = [
  { id: 't1', group: 'گذرنامه و خروج', title: 'اعتبار حداقل ۶ ماهه گذرنامه تمام اعضای خانواده', route: '#/tool/39' },
  { id: 't2', group: 'گذرنامه و خروج', title: 'پرداخت آنلاین عوارض خروج از کشور و بررسی ممنوع‌الخروجی', route: '#/links/46' },
  { id: 't3', group: 'کنسولی و میخک', title: 'ثبت درخواست وکالت‌نامه یا خدمات کنسولی در سامانه میخک و چاپ کد رهگیری', route: '#/directory/31' },
  { id: 't4', group: 'کنسولی و میخک', title: 'گرفتن کپی رنگی و نسخه واترمارک‌شده از گذرنامه و اقامت', route: '#/tool/55' },
  { id: 't5', group: 'ارز و ارتباطات', title: 'همراه‌داشتن دینار خرد برای تاکسی و فعال‌کردن رومینگ پیامک بانک ایران', route: '#/tool/64' },
  { id: 't6', group: 'ارز و ارتباطات', title: 'آماده‌سازی کارت نشانی عربی با کد QR برای تحویل به راننده', route: '#/tool/57' },
  { id: 't7', group: 'سفر و بار', title: 'تطبیق سقف وزن بار پرواز (معمولاً ۲۰ تا ۳۰ کیلو) یا بسته‌بندی کارتن کتاب‌ها', route: '#/tool/85' },
  { id: 't8', group: 'سلامت و اضطراری', title: 'ذخیره شماره‌های اضطراری عراق (۹۱۱) و همراه داشتن داروهای ثابت با نسخه', route: '#/tool/87' },
];

export const TravelAndAdminSuitePage: React.FC<TravelAndAdminSuitePageProps> = ({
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
  const activeIqd =
    manualRates.iqdToman ??
    dataset.rates?.records.find((r) => r.currency === 'IQD')?.tomanPerUnit ??
    186.3;

  // =========================================================================
  // Tool #40: Border Crossings Board
  // =========================================================================
  const [selectedBorderId, setSelectedBorderId] = useState<string>('mehran');
  const travelNotices = useMemo(
    () => (dataset.notices?.notices ?? []).filter((n) => n.category === 'travel'),
    [dataset.notices]
  );

  // =========================================================================
  // Tool #42: Travel & Consular Checklist
  // =========================================================================
  const [checkedTravel, setCheckedTravel] = useState<Record<string, boolean>>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(TRAVEL_CHECKLIST_KEY) || '{}');
      return saved && typeof saved === 'object' ? saved : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(TRAVEL_CHECKLIST_KEY, JSON.stringify(checkedTravel));
    } catch {
      // ignore
    }
  }, [checkedTravel]);

  const travelDoneCount = TRAVEL_CHECKLIST_ITEMS.filter((i) => checkedTravel[i.id]).length;

  // =========================================================================
  // Tool #43: Live Iraq Office Working Hours
  // =========================================================================
  const [officeCatFilter, setOfficeCatFilter] = useState<string>('همه');
  const [nowTick, setNowTick] = useState(() => new Date());

  useEffect(() => {
    if (toolId !== 43) return;
    const id = window.setInterval(() => setNowTick(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, [toolId]);

  const officeStatuses = useMemo(() => computeIraqOfficeStatuses(nowTick), [nowTick]);
  const filteredOffices = useMemo(
    () =>
      officeStatuses.filter(
        (o) => officeCatFilter === 'همه' || o.entry.category === officeCatFilter
      ),
    [officeStatuses, officeCatFilter]
  );

  // =========================================================================
  // Tool #85: Book/Parcel Shipping & Household Relocation Planner
  // =========================================================================
  const [shipMode, setShipMode] = useState<'books_parcel' | 'household_move'>('books_parcel');
  const [weightStr, setWeightStr] = useState('45');
  const [boxesStr, setBoxesStr] = useState('3');
  const [airRateStr, setAirRateStr] = useState('350000');
  const [landRateStr, setLandRateStr] = useState('120000');
  const [vanCostStr, setVanCostStr] = useState('28000000');
  const [customsCostStr, setCustomsCostStr] = useState('2500000');
  const [cartonOwner, setCartonOwner] = useState('');
  const [cartonCity, setCartonCity] = useState<string>(city);

  const shippingResult = useMemo(
    () =>
      estimateShippingCost({
        mode: shipMode,
        weightKg: parseLocalizedNumber(weightStr) ?? 10,
        boxesCount: parseLocalizedNumber(boxesStr) ?? 1,
        flightExcessRateTomanPerKg: parseLocalizedNumber(airRateStr) ?? 350000,
        landFreightRateTomanPerKg: parseLocalizedNumber(landRateStr) ?? 120000,
        pickupVanToman: parseLocalizedNumber(vanCostStr) ?? 28000000,
        customsHandlingToman: parseLocalizedNumber(customsCostStr) ?? 2500000,
        iqdToman: activeIqd,
      }),
    [shipMode, weightStr, boxesStr, airRateStr, landRateStr, vanCostStr, customsCostStr, activeIqd]
  );

  // =========================================================================
  // Tool #92: Official Regulation Change Tracker + Field Office Experiences
  // =========================================================================
  const [regTab, setRegTab] = useState<'official' | 'experiences'>('official');
  const [regTopicFilter, setRegTopicFilter] = useState<string>('همه');
  const [experiences, setExperiences] = useState<OfficeExperienceNote[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(EXPERIENCES_KEY) || 'null');
      return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_OFFICE_EXPERIENCES;
    } catch {
      return INITIAL_OFFICE_EXPERIENCES;
    }
  });
  const [expOffice, setExpOffice] = useState('');
  const [expCity, setExpCity] = useState<OfficeExperienceNote['city']>('نجف');
  const [expSummary, setExpSummary] = useState('');
  const [expTip, setExpTip] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(EXPERIENCES_KEY, JSON.stringify(experiences));
    } catch {
      // ignore
    }
  }, [experiences]);

  const handleAddExperience = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expOffice.trim() || !expSummary.trim()) {
      showToast('نام اداره و شرح کوتاه تجربه را وارد کنید.');
      return;
    }
    const next: OfficeExperienceNote = {
      id: `exp-${Date.now()}`,
      office: expOffice.trim(),
      city: expCity,
      dateLabel: 'ثبت محلی توسط کاربر (امروز)',
      summary: expSummary.trim(),
      tip: expTip.trim() || 'پیش از مراجعه مدارک اصلی را کنترل کنید.',
    };
    setExperiences((prev) => [next, ...prev]);
    setExpOffice('');
    setExpSummary('');
    setExpTip('');
    showToast('تجربه میدانی شما در حافظه این دستگاه ثبت شد.');
  };

  const metaMap: Record<TravelAdminToolId, { title: string; subtitle: string }> = {
    40: {
      title: 'راهنمای مسیر و شرایط معمول گذرگاه‌های ایران ↔ عراق',
      subtitle: 'فاصله، ویژگی‌های تردد و وضعیت مرزهای مهران، شلمچه، چذابه، خسروی و باشماق همراه با پیوند استعلام رسمی.',
    },
    42: {
      title: 'چک‌لیست جامع سفر، مرز و خدمات کنسولی',
      subtitle: 'پیگیری گام‌به‌گام گذرنامه، عوارض خروج، سامانه میخک، ارز خرد و مدارک پیش از هر سفر ایران↔عراق.',
    },
    43: {
      title: 'ساعات کاری معمول ادارات، بانک‌ها و مراکز عراق',
      subtitle: 'برآورد وضعیت اداره اقامت، فحص، بانک‌ها و مراکز بر اساس برنامه معمول و ساعت عراق؛ پذیرش امروز را استعلام کنید.',
    },
    85: {
      title: 'برنامه‌ریز حمل کتاب، بسته و انتقال لوازم منزل (ایران ↔ عراق)',
      subtitle: 'مقایسه هزینه اضافه‌بار هوایی با حمل زمینی و وانت‌بار + چاپ برچسب دوزبانه کارتن کتاب و لوازم.',
    },
    92: {
      title: 'رصد تغییر مقررات رسمی و تجربه مراجعه به ادارات عراق',
      subtitle: 'تفکیک شفاف میان مقررات رسمی مستند (رجیستری، فحص، اقامت) و تجربه‌های تاریخ‌دار مراجعه میدانی کاربران.',
    },
  };

  const tabs: Array<{ id: TravelAdminToolId; label: string }> = [
    { id: 40, label: 'گذرگاه‌های مرزی' },
    { id: 42, label: 'چک‌لیست سفر و کنسولی' },
    { id: 43, label: 'ساعات کاری ادارات' },
    { id: 85, label: 'حمل کتاب و اسباب‌کشی' },
    { id: 92, label: 'تغییر مقررات و تجربه‌ها' },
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
          TOOL #40: BORDER CROSSINGS BOARD
         =================================================================== */}
      {toolId === 40 && (
        <div className="space-y-4">
          <div className="rounded-lg border border-amber-400/50 bg-amber-500/10 p-3.5 text-xs leading-6 flex items-start gap-2">
            <AlertTriangle className="size-4 shrink-0 text-amber-700 dark:text-amber-300 mt-0.5" />
            <span>
              وضعیت لحظه‌ای ترافیک یا محدودیت‌های موقت مرزی در ایام مناسبتی ممکن است سریع تغییر کند؛ پیش از حرکت حتماً اطلاعیه‌های رسمی سازمان راهداری و پایانه مرزی را نیز بررسی کنید.
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {DEFAULT_BORDERS.map((b) => {
              const selected = b.id === selectedBorderId;
              return (
                <article
                  key={b.id}
                  onClick={() => setSelectedBorderId(b.id)}
                  className={`jk-card p-4 space-y-3 cursor-pointer ${
                    selected ? 'border-2 border-[var(--edge-strong)] bg-[var(--yellow)]/15' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-black">{b.nameFa}</h3>
                      <div className="text-xs font-bold text-[var(--ink-2)]">{b.nameAr}</div>
                    </div>
                    <span className="rounded border border-[var(--edge)] bg-[var(--paper-2)] px-2 py-0.5 text-[10.5px] font-bold">
                      {b.iranProvince} ↔ {b.iraqProvince}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 text-center text-[11px] tabular-nums">
                    <div className="rounded border border-[var(--edge)] bg-[var(--surface)] p-2">
                      <div className="text-[var(--ink-3)]">تا نجف</div>
                      <div className="font-black mt-0.5">{formatFaNumber(b.distanceToNajafKm)} کم</div>
                    </div>
                    <div className="rounded border border-[var(--edge)] bg-[var(--surface)] p-2">
                      <div className="text-[var(--ink-3)]">تا کربلا</div>
                      <div className="font-black mt-0.5">{formatFaNumber(b.distanceToKarbalaKm)} کم</div>
                    </div>
                    <div className="rounded border border-[var(--edge)] bg-[var(--surface)] p-2">
                      <div className="text-[var(--ink-3)]">تا بغداد</div>
                      <div className="font-black mt-0.5">{formatFaNumber(b.distanceToBaghdadKm)} کم</div>
                    </div>
                  </div>

                  <div className="text-xs font-bold text-[var(--ink)]">{b.vehicleAllowed}</div>
                  <p className="text-xs text-[var(--ink-2)] leading-6">{b.note}</p>
                </article>
              );
            })}
          </div>

          <div className="jk-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-bold text-[var(--ink-2)]">
              برای محاسبه هزینه سفر زمینی و مقایسه با پرواز نجف یا کاپوتاژ خودرو:
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => onNavigate('#/tool/41')} className="jk-btn jk-btn-gold !min-h-[36px] !text-xs">
                مقایسه زمینی و هوایی
              </button>
              <button type="button" onClick={() => onNavigate('#/tool/63')} className="jk-btn !min-h-[36px] !text-xs">
                کاپوتاژ خودرو
              </button>
              <button type="button" onClick={() => onNavigate('#/tool/62')} className="jk-btn !min-h-[36px] !text-xs">
                بلیط لحظه‌آخری نجف
              </button>
            </div>
          </div>

          {travelNotices.length > 0 && (
            <section className="jk-card p-4 space-y-2.5">
              <h3 className="text-sm font-black">اطلاعیه‌های ثبت‌شده سفر و تردد</h3>
              {travelNotices.slice(0, 4).map((n) => (
                <div key={n.id} className="rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] p-3 text-xs space-y-1">
                  <div className="font-black">{n.title}</div>
                  <p className="text-[var(--ink-2)]">{n.shortSummaryFa}</p>
                </div>
              ))}
            </section>
          )}
        </div>
      )}

      {/* ===================================================================
          TOOL #42: TRAVEL & CONSULAR SERVICES CHECKLIST
         =================================================================== */}
      {toolId === 42 && (
        <div className="jk-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-black flex items-center gap-2">
              <FileCheck2 className="size-4 text-[var(--accent)]" />
              <span>
                پیشرفت آماده‌سازی سفر: {formatFaNumber(travelDoneCount)} از{' '}
                {formatFaNumber(TRAVEL_CHECKLIST_ITEMS.length)} مورد
              </span>
            </h2>
            <button
              type="button"
              onClick={() => {
                setCheckedTravel({});
                showToast('چک‌لیست سفر برای سفر جدید صفر شد.');
              }}
              className="jk-btn !min-h-[34px] !text-xs"
            >
              <RotateCcw className="size-3.5" />
              <span>شروع سفر جدید</span>
            </button>
          </div>

          <div className="h-2.5 w-full rounded-full bg-[var(--paper-2)] overflow-hidden border border-[var(--edge)]">
            <div
              className="h-full bg-emerald-600 transition-all"
              style={{
                width: `${Math.round((travelDoneCount / TRAVEL_CHECKLIST_ITEMS.length) * 100)}%`,
              }}
            />
          </div>

          <div className="space-y-2.5">
            {TRAVEL_CHECKLIST_ITEMS.map((item) => {
              const done = Boolean(checkedTravel[item.id]);
              return (
                <div
                  key={item.id}
                  className={`rounded-lg border p-3 flex flex-wrap items-center justify-between gap-2 ${
                    done ? 'border-emerald-600/50 bg-emerald-500/10' : 'border-[var(--edge)] bg-[var(--paper-2)]'
                  }`}
                >
                  <label className="flex items-start gap-2.5 flex-1 min-w-0 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={done}
                      onChange={() =>
                        setCheckedTravel((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                      }
                      className="mt-1 size-4 accent-emerald-700"
                    />
                    <div>
                      <span className="inline-block rounded border border-[var(--edge)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-bold mb-1">
                        {item.group}
                      </span>
                      <div className={`text-xs sm:text-sm font-bold ${done ? 'line-through opacity-75' : ''}`}>
                        {item.title}
                      </div>
                    </div>
                  </label>
                  {item.route && (
                    <button
                      type="button"
                      onClick={() => onNavigate(item.route!)}
                      className="jk-btn !min-h-[32px] !text-[11px]"
                    >
                      باز کردن ابزار مرتبط
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ===================================================================
          TOOL #43: LIVE IRAQ OFFICE WORKING HOURS
         =================================================================== */}
      {toolId === 43 && (
        <div className="space-y-4">
          <div className="jk-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Clock className="size-5 text-[var(--accent)]" />
              <div>
                <div className="text-xs font-bold text-[var(--ink-2)]">ساعت محلی عراق (بغداد / نجف · UTC+3)</div>
                <div className="text-lg font-black tabular-nums ltr-inline">
                  {officeStatuses[0]?.iraqTimeLabel ?? '--:--'}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['همه', 'اداری و اقامت', 'کنسولگری', 'بانک', 'درمانی', 'بازار'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setOfficeCatFilter(c)}
                  className={`jk-chip !text-xs ${officeCatFilter === c ? 'jk-chip-on' : ''}`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredOffices.map(({ entry, isOpenNow, statusLabel }) => (
              <article key={entry.id} className="jk-card p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-black">{entry.name}</h3>
                    <div className="text-xs font-bold text-[var(--ink-2)]">{entry.arabicName}</div>
                  </div>
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-black shrink-0 ${
                      isOpenNow
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[var(--paper-2)] border border-[var(--edge)] text-[var(--ink-2)]'
                    }`}
                  >
                    {statusLabel}
                  </span>
                </div>
                <div className="text-xs font-bold text-[var(--ink-2)] tabular-nums">
                  بازه معمول:{' '}
                  {entry.openHour === 0 && entry.closeHour === 24
                    ? 'شبانه‌روزی (۲۴ ساعته)'
                    : `${formatFaNumber(entry.openHour)} تا ${formatFaNumber(entry.closeHour)} به وقت عراق`}
                  {' · '}
                  <MapPin className="inline size-3.5" /> {entry.city}
                </div>
                <p className="text-xs text-[var(--ink-2)] leading-6">{entry.note}</p>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* ===================================================================
          TOOL #85: BOOK/PARCEL SHIPPING & HOUSEHOLD RELOCATION PLANNER
         =================================================================== */}
      {toolId === 85 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <section className="no-print lg:col-span-6 jk-card p-5 space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setShipMode('books_parcel')}
                className={`rounded-lg border py-2 text-xs font-black cursor-pointer flex items-center justify-center gap-1.5 transition-colors ${
                  shipMode === 'books_parcel'
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--edge)] bg-[var(--surface)] text-[var(--ink-2)]'
                }`}
              >
                <Package className="size-4" />
                <span>حمل کتاب و بسته</span>
              </button>
              <button
                type="button"
                onClick={() => setShipMode('household_move')}
                className={`rounded-lg border py-2 text-xs font-black cursor-pointer flex items-center justify-center gap-1.5 transition-colors ${
                  shipMode === 'household_move'
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--edge)] bg-[var(--surface)] text-[var(--ink-2)]'
                }`}
              >
                <Truck className="size-4" />
                <span>انتقال لوازم منزل</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">وزن کل تقریبی (کیلوگرم)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={weightStr}
                  onChange={(e) => setWeightStr(e.target.value)}
                  className="jk-field w-full min-h-[40px] px-3 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">تعداد کارتن / بسته</label>
                <input
                  type="text"
                  dir="ltr"
                  value={boxesStr}
                  onChange={(e) => setBoxesStr(e.target.value)}
                  className="jk-field w-full min-h-[40px] px-3 text-sm font-bold"
                />
              </div>
              {shipMode === 'books_parcel' ? (
                <>
                  <div>
                    <label className="block text-xs font-bold mb-1">نرخ هر کیلو اضافه‌بار هوایی (تومان)</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={airRateStr}
                      onChange={(e) => setAirRateStr(e.target.value)}
                      className="jk-field w-full min-h-[40px] px-3 text-sm font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">نرخ هر کیلو باربری زمینی (تومان)</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={landRateStr}
                      onChange={(e) => setLandRateStr(e.target.value)}
                      className="jk-field w-full min-h-[40px] px-3 text-sm font-bold"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label className="block text-xs font-bold mb-1">برآورد کرایه وانت/خاور تا مرز و عراق (تومان)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={vanCostStr}
                    onChange={(e) => setVanCostStr(e.target.value)}
                    className="jk-field w-full min-h-[40px] px-3 text-sm font-bold"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-bold mb-1">هزینه بسته‌بندی و کارهای مرزی (تومان)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={customsCostStr}
                  onChange={(e) => setCustomsCostStr(e.target.value)}
                  className="jk-field w-full min-h-[40px] px-3 text-sm font-bold"
                />
              </div>
            </div>

            <div className="border-t border-[var(--line-soft)] pt-3 grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold mb-1">نام صاحب بار (روی برچسب کارتن)</label>
                <input
                  type="text"
                  value={cartonOwner}
                  onChange={(e) => setCartonOwner(e.target.value)}
                  placeholder="نام خانوادگی / شماره تماس"
                  className="jk-field w-full min-h-[38px] px-3 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">شهر مقصد</label>
                <select
                  value={cartonCity}
                  onChange={(e) => setCartonCity(e.target.value)}
                  className="jk-field w-full min-h-[38px] px-2.5 text-xs font-bold"
                >
                  {CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          <section className="lg:col-span-6 space-y-4">
            <div className="jk-card p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-black">نتیجه مقایسه حمل بار</h2>
                <span className="rounded bg-emerald-600 px-2.5 py-0.5 text-xs font-black text-white">
                  پیشنهاد به‌صرفه‌تر: {shippingResult.cheaper === 'land' ? 'حمل زمینی' : 'اضافه‌بار هوایی'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 tabular-nums">
                <div className="rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] p-3.5">
                  <div className="text-[11px] font-bold text-[var(--ink-2)]">برآورد حمل زمینی</div>
                  <div className="mt-1 text-lg font-black">
                    {formatFaNumber(shippingResult.landCargoToman)} تومان
                  </div>
                  <div className="text-xs text-[var(--ink-2)]">
                    ≈ {formatFaNumber(shippingResult.landCargoIqd)} دینار
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] p-3.5">
                  <div className="text-[11px] font-bold text-[var(--ink-2)]">برآورد اضافه‌بار هوایی</div>
                  <div className="mt-1 text-lg font-black">
                    {formatFaNumber(shippingResult.airTotalToman)} تومان
                  </div>
                  <div className="text-xs text-[var(--ink-2)]">
                    ≈ {formatFaNumber(shippingResult.airTotalIqd)} دینار
                  </div>
                </div>
              </div>

              <div className="text-xs font-bold text-[var(--ink-2)]">
                میانگین وزن هر کارتن: {formatFaNumber(shippingResult.avgBoxWeightKg, 1)} کیلوگرم (برای کتاب، هر کارتن زیر ۱۵ تا ۱۸ کیلوگرم ببندید تا هنگام جابه‌جایی پاره نشود).
              </div>
            </div>

            {/* Printable Bilingual Carton Label */}
            <div className="jk-card p-5 border-2 border-[var(--edge-strong)] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black">برچسب دوزبانه قابل چاپ برای روی کارتن</span>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="no-print jk-btn jk-btn-gold !min-h-[34px] !text-xs"
                >
                  <Printer className="size-3.5" />
                  <span>چاپ برچسب</span>
                </button>
              </div>
              <div className="rounded-lg border border-dashed border-[var(--edge-strong)] p-4 text-center space-y-1.5">
                <div className="text-base font-black">
                  {shipMode === 'books_parcel'
                    ? 'كتب دينية وعلمية شخصية — غير تجارية'
                    : 'أمتعة منزلية شخصية مستعملة — غير تجارية'}
                </div>
                <div className="text-xs font-bold text-[var(--ink-2)]">
                  {shipMode === 'books_parcel'
                    ? 'کتاب‌های شخصی و درسی — غیرتجاری'
                    : 'لوازم شخصی و خانگی مستعمل — غیرتجاری'}
                </div>
                <div className="text-xs font-black pt-1">
                  المقصد / مقصد: {cartonCity} · صاحب بار: {cartonOwner || '..............'} · تعداد بسته:{' '}
                  {boxesStr}
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ===================================================================
          TOOL #92: OFFICIAL REGULATIONS TRACKER + DATED FIELD EXPERIENCES
         =================================================================== */}
      {toolId === 92 && (
        <div className="space-y-4">
          <div className="jk-card p-2.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setRegTab('official')}
              className={`rounded-lg border py-2.5 text-xs sm:text-sm font-black cursor-pointer flex items-center justify-center gap-2 transition-colors ${
                regTab === 'official'
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--edge)] bg-[var(--surface)] text-[var(--ink-2)]'
              }`}
            >
              <ShieldCheck className="size-4" />
              <span>تغییرات مقررات رسمی ({formatFaNumber(REGULATION_UPDATES.length)})</span>
            </button>
            <button
              type="button"
              onClick={() => setRegTab('experiences')}
              className={`rounded-lg border py-2.5 text-xs sm:text-sm font-black cursor-pointer flex items-center justify-center gap-2 transition-colors ${
                regTab === 'experiences'
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--edge)] bg-[var(--surface)] text-[var(--ink-2)]'
              }`}
            >
              <Scale className="size-4" />
              <span>تجربه میدانی مراجعه به ادارات ({formatFaNumber(experiences.length)})</span>
            </button>
          </div>

          {regTab === 'official' ? (
            <div className="space-y-3.5">
              <div className="flex flex-wrap gap-1.5">
                {['همه', 'رجیستری گوشی', 'اقامت و فحص', 'مرز و سفر', 'بانک و ارز'].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setRegTopicFilter(t)}
                    className={`jk-chip !text-xs ${regTopicFilter === t ? 'jk-chip-on' : ''}`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {REGULATION_UPDATES.filter(
                  (r) => regTopicFilter === 'همه' || r.topic === regTopicFilter
                ).map((reg) => (
                  <article key={reg.id} className="jk-card p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded border border-[var(--edge-strong)] bg-[var(--paper-2)] px-2 py-0.5 text-[11px] font-black">
                        {reg.topic}
                      </span>
                      <span className="text-[11px] font-bold text-[var(--ink-3)]">{reg.effectivePeriod}</span>
                    </div>
                    <h3 className="text-sm sm:text-base font-black">{reg.title}</h3>
                    <p className="text-xs text-[var(--ink-2)] leading-6">{reg.summary}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--line-soft)]">
                      <a
                        href={reg.officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-extrabold underline"
                      >
                        <span>{reg.officialSourceLabel}</span>
                        <ExternalLink className="size-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => onNavigate(reg.actionRoute)}
                        className="jk-btn jk-btn-gold !min-h-[32px] !text-xs"
                      >
                        باز کردن ابزار / راهنما
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <section className="lg:col-span-7 space-y-3">
                <div className="rounded-lg border border-amber-400/50 bg-amber-500/10 p-3 text-xs leading-6">
                  توجه: موارد این بخش «تجربه میدانی تاریخ‌دار» مراجعه‌کنندگان است و جایگزین ابلاغیه رسمی اداره مربوطه نیست. هیچ نام، شماره تماس یا اطلاعات شخصی در آن ثبت نکنید.
                </div>
                {experiences.map((ex) => (
                  <article key={ex.id} className="jk-card p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-black">
                        {ex.office} ({ex.city})
                      </h3>
                      <span className="text-[11px] font-bold text-[var(--ink-3)]">{ex.dateLabel}</span>
                    </div>
                    <p className="text-xs text-[var(--ink-2)] leading-6">{ex.summary}</p>
                    <div className="rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] px-3 py-2 text-xs font-bold flex items-start gap-1.5">
                      <CheckCircle2 className="size-4 shrink-0 text-emerald-700 dark:text-emerald-400 mt-0.5" />
                      <span>توصیه کاربردی: {ex.tip}</span>
                    </div>
                  </article>
                ))}
              </section>

              <section className="lg:col-span-5 jk-card p-5 space-y-3">
                <h3 className="text-sm font-black">ثبت یادداشت تجربه مراجعه (محلی)</h3>
                <form onSubmit={handleAddExperience} className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">نام اداره یا مرکز</label>
                    <input
                      type="text"
                      value={expOffice}
                      onChange={(e) => setExpOffice(e.target.value)}
                      placeholder="مثلاً: اداره اقامت نجف / فحص الوافدین"
                      className="jk-field w-full min-h-[38px] px-3 text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">شهر</label>
                    <select
                      value={expCity}
                      onChange={(e) => setExpCity(e.target.value as OfficeExperienceNote['city'])}
                      className="jk-field w-full min-h-[38px] px-2.5 text-xs font-bold"
                    >
                      {CITIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">شرح تجربه (بدون اطلاعات شخصی)</label>
                    <textarea
                      rows={3}
                      value={expSummary}
                      onChange={(e) => setExpSummary(e.target.value)}
                      placeholder="ساعت مراجعه، مدارک خواسته‌شده و مدت انتظار..."
                      className="jk-field w-full p-2.5 text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">توصیه کلیدی برای نفر بعدی</label>
                    <input
                      type="text"
                      value={expTip}
                      onChange={(e) => setExpTip(e.target.value)}
                      className="jk-field w-full min-h-[38px] px-3 text-xs font-bold"
                    />
                  </div>
                  <button type="submit" className="jk-btn jk-btn-primary w-full !min-h-[40px] !text-xs">
                    <Plus className="size-4" />
                    <span>ثبت تجربه</span>
                  </button>
                </form>
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
