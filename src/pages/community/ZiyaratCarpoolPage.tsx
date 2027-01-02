import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import {
  ArrowLeftRight,
  Car,
  CheckCircle2,
  Compass,
  HeartHandshake,
  Loader2,
  MapPin,
  Navigation,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { CommunityAuthBanner } from '../../components/CommunityAuthBanner';
import {
  PostExpiryBadge,
  ProtectedContact,
  ReportPostButton,
} from '../../components/CommunityPostSafeguards';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../contexts/AuthContext';
import {
  CARPOOL_AIRPORT_LOCATIONS,
  CARPOOL_BORDER_LOCATIONS,
  CARPOOL_CITY_LOCATIONS,
  CARPOOL_QUICK_PRESETS,
  CUSTOM_LOCATION_VALUE,
  MAJOR_BORDERS,
  classifyCarpoolRoute,
  detectBorderTag,
  getBorderDisplayLabel,
  isKnownCarpoolLocation,
  matchesCarpoolFilters,
  type CarpoolBorderId,
  type CarpoolQuickPreset,
  type CarpoolRouteCategory,
} from '../../lib/carpoolRoutes';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { formatFaNumber } from '../../lib/text';
import type { CityId } from '../../types/data';

interface ZiyaratRideDoc {
  id: string;
  authorUid: string;
  authorName: string;
  originCity: string;
  destination: string;
  departureText: string;
  seatsTotal: number;
  seatsAvailable: number;
  audience: 'all' | 'brothers' | 'families';
  carInfo: string;
  notes: string;
  contact: string;
  isFree: boolean;
  status: 'open' | 'full' | 'closed';
  createdAt?: Timestamp | null;
}

const AUDIENCE_LABELS: Record<ZiyaratRideDoc['audience'], string> = {
  all: 'همه زائران و مسافران',
  brothers: 'فقط برادران / طلاب',
  families: 'مناسب خانواده‌ها',
};

interface ZiyaratCarpoolPageProps {
  defaultCity: CityId;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onBack: () => void;
}

export const ZiyaratCarpoolPage: React.FC<ZiyaratCarpoolPageProps> = ({
  defaultCity,
  isBookmarked,
  onToggleBookmark,
  onBack,
}) => {
  const { user, isAdmin, isVerified } = useAuth();
  const { showToast } = useToast();

  const [rides, setRides] = useState<ZiyaratRideDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Filters
  const [routeCategory, setRouteCategory] = useState<CarpoolRouteCategory>('all');
  const [borderFilter, setBorderFilter] = useState<CarpoolBorderId>('all');
  const [originFilter, setOriginFilter] = useState<string>('همه');
  const [destinationFilter, setDestinationFilter] = useState<string>('همه');
  const [audienceFilter, setAudienceFilter] = useState<string>('all_filter');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Form fields
  const [originSelect, setOriginSelect] = useState<string>(defaultCity);
  const [customOrigin, setCustomOrigin] = useState<string>('');
  const [destSelect, setDestSelect] = useState<string>(defaultCity === 'کربلا' ? 'نجف' : 'کربلا');
  const [customDest, setCustomDest] = useState<string>('');
  const [departureText, setDepartureText] = useState('پنج‌شنبه ساعت ۱۶ از میدان ثورة العشرین');
  const [seatsTotal, setSeatsTotal] = useState(3);
  const [audience, setAudience] = useState<ZiyaratRideDoc['audience']>('all');
  const [carInfo, setCarInfo] = useState('');
  const [contact, setContact] = useState('');
  const [notes, setNotes] = useState('');

  const resolvedOrigin = originSelect === CUSTOM_LOCATION_VALUE ? customOrigin.trim() : originSelect.trim();
  const resolvedDestination = destSelect === CUSTOM_LOCATION_VALUE ? customDest.trim() : destSelect.trim();

  const loadRides = useCallback(async () => {
    setLoading(true);
    try {
      const q = query(
        collection(db, 'ziyaratRides'),
        where('status', 'in', ['open', 'full', 'closed']),
        limit(50)
      );
      const snap = await getDocs(q);
      const list: ZiyaratRideDoc[] = [];
      snap.forEach((d) => {
        list.push({ id: d.id, ...(d.data() as Omit<ZiyaratRideDoc, 'id'>) });
      });
      list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      setRides(list);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'ziyaratRides');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRides().catch(() => {
      setLoading(false);
    });
  }, [loadRides]);

  const applyPresetToForm = (preset: CarpoolQuickPreset) => {
    if (isKnownCarpoolLocation(preset.origin)) {
      setOriginSelect(preset.origin);
      setCustomOrigin('');
    } else {
      setOriginSelect(CUSTOM_LOCATION_VALUE);
      setCustomOrigin(preset.origin);
    }
    if (isKnownCarpoolLocation(preset.destination)) {
      setDestSelect(preset.destination);
      setCustomDest('');
    } else {
      setDestSelect(CUSTOM_LOCATION_VALUE);
      setCustomDest(preset.destination);
    }
    setDepartureText(preset.sampleDeparture);
  };

  const swapFormEndpoints = () => {
    const prevOrigSel = originSelect;
    const prevOrigCustom = customOrigin;
    setOriginSelect(destSelect);
    setCustomOrigin(customDest);
    setDestSelect(prevOrigSel);
    setCustomDest(prevOrigCustom);
  };

  const swapFilterEndpoints = () => {
    const prevOrigin = originFilter;
    setOriginFilter(destinationFilter);
    setDestinationFilter(prevOrigin);
  };

  const clearAllFilters = () => {
    setRouteCategory('all');
    setBorderFilter('all');
    setOriginFilter('همه');
    setDestinationFilter('همه');
    setAudienceFilter('all_filter');
    setSearchQuery('');
  };

  const hasActiveFilters =
    routeCategory !== 'all' ||
    borderFilter !== 'all' ||
    originFilter !== 'همه' ||
    destinationFilter !== 'همه' ||
    audienceFilter !== 'all_filter' ||
    searchQuery.trim().length > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isVerified) return;

    if (resolvedOrigin.length < 2 || resolvedDestination.length < 2) {
      showToast('لطفاً مبدأ و مقصد سفر را به‌درستی انتخاب یا وارد کنید');
      return;
    }
    if (resolvedOrigin === resolvedDestination) {
      showToast('مبدأ و مقصد سفر نمی‌تواند یکسان باشد');
      return;
    }
    if (carInfo.trim().length < 2 || contact.trim().length < 4 || departureText.trim().length < 3) {
      showToast('لطفاً مشخصات خودرو، زمان حرکت و راه ارتباطی را کامل وارد کنید');
      return;
    }

    setSubmitting(true);
    try {
      const cleanSeats = Math.max(1, Math.min(50, Math.round(seatsTotal)));
      await addDoc(collection(db, 'ziyaratRides'), {
        authorUid: user.uid,
        authorName: (user.displayName || user.email?.split('@')[0] || 'خادم زائران').slice(0, 80),
        originCity: resolvedOrigin.slice(0, 60),
        destination: resolvedDestination.slice(0, 80),
        departureText: departureText.trim().slice(0, 120),
        seatsTotal: cleanSeats,
        seatsAvailable: cleanSeats,
        audience,
        carInfo: carInfo.trim().slice(0, 80),
        notes: notes.trim().slice(0, 500),
        contact: contact.trim().slice(0, 100),
        isFree: true,
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast('اعلام هم‌سفری رایگان با موفقیت ثبت شد؛ اجرکم عندالله');
      setCarInfo('');
      setNotes('');
      setFormOpen(false);
      await loadRides();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, 'ziyaratRides');
      } catch {
        showToast('خطا در ثبت اطلاعات. لطفاً مقادیر را بررسی کنید.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const updateSeats = async (ride: ZiyaratRideDoc, nextSeats: number) => {
    const bounded = Math.max(0, Math.min(ride.seatsTotal, nextSeats));
    const nextStatus = bounded === 0 ? 'full' : 'open';
    try {
      await updateDoc(doc(db, 'ziyaratRides', ride.id), {
        seatsAvailable: bounded,
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await loadRides();
      showToast('ظرفیت صندلی به‌روزرسانی شد');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `ziyaratRides/${ride.id}`);
      } catch {
        showToast('امکان به‌روزرسانی نیست');
      }
    }
  };

  const closeRide = async (ride: ZiyaratRideDoc) => {
    try {
      await updateDoc(doc(db, 'ziyaratRides', ride.id), {
        status: 'closed',
        seatsAvailable: 0,
        updatedAt: serverTimestamp(),
      });
      await loadRides();
      showToast('سفر بسته شد');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `ziyaratRides/${ride.id}`);
      } catch {
        showToast('امکان بستن سفر نیست');
      }
    }
  };

  const removeRide = async (rideId: string) => {
    try {
      await deleteDoc(doc(db, 'ziyaratRides', rideId));
      setRides((prev) => prev.filter((r) => r.id !== rideId));
      showToast('آگهی حذف شد');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `ziyaratRides/${rideId}`);
      } catch {
        showToast('امکان حذف نیست');
      }
    }
  };

  const counts = useMemo(() => {
    let ziyarat = 0;
    let border = 0;
    for (const r of rides) {
      if (classifyCarpoolRoute(r.originCity, r.destination) === 'border') border++;
      else ziyarat++;
    }
    return { all: rides.length, ziyarat, border };
  }, [rides]);

  const filtered = useMemo(
    () =>
      rides.filter((r) =>
        matchesCarpoolFilters(r, {
          routeCategory,
          borderFilter,
          originFilter,
          destinationFilter,
          audienceFilter,
          searchQuery,
        })
      ),
    [rides, routeCategory, borderFilter, originFilter, destinationFilter, audienceFilter, searchQuery]
  );

  const ziyaratPresets = CARPOOL_QUICK_PRESETS.filter((p) => p.category === 'ziyarat');
  const borderPresets = CARPOOL_QUICK_PRESETS.filter((p) => p.category === 'border');

  const renderLocationOptGroups = () => (
    <>
      <optgroup label="شهرهای زیارتی و عراق">
        {CARPOOL_CITY_LOCATIONS.map((loc) => (
          <option key={loc.value} value={loc.value}>
            {loc.label}
          </option>
        ))}
      </optgroup>
      <optgroup label="مرزهای ایران ↔ عراق">
        {CARPOOL_BORDER_LOCATIONS.map((loc) => (
          <option key={loc.value} value={loc.value}>
            {loc.label}
          </option>
        ))}
      </optgroup>
      <optgroup label="فرودگاه‌ها">
        {CARPOOL_AIRPORT_LOCATIONS.map((loc) => (
          <option key={loc.value} value={loc.value}>
            {loc.label}
          </option>
        ))}
      </optgroup>
    </>
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="هم‌سفری رایگان عتبات و مرزها (صلواتی)"
        subtitle="هماهنگی داوطلبانه صندلی خالی رایگان بین نجف، کربلا، کاظمین، سامرا، بغداد، بصره و مرزهای مهران، شلمچه، چذابه (نزدیک اهواز) و خسروی. آگهی به معنای تأیید راننده یا خودرو نیست؛ پیش از حرکت هویت و شرایط سفر را بررسی کنید."
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      {/* Mission Banner */}
      <div className="jk-card p-4 bg-[var(--accent-soft)] border-[var(--accent)]/30 flex items-start gap-3 text-xs leading-6">
        <HeartHandshake className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-[var(--ink-2)]">
          <strong className="text-[var(--ink)]">ویژه هم‌سفری رایگان و صلواتی (عتبات و مرزها):</strong>{' '}
          اگر با خودروی شخصی بین شهرهای زیارتی (نجف، کربلا، کاظمین، سامرا، بغداد و بصره) یا به سمت مرزهای ایران و عراق (مهران، شلمچه، چذابه نزدیک اهواز، خسروی) حرکت می‌کنید و صندلی خالی دارید، رایگان اعلام کنید. لطفاً از درج آگهی کرایه‌ای خودداری کنید.
        </div>
      </div>

      {/* Major Iran-Iraq Borders Interactive Quick Access */}
      <section className="jk-card p-4 space-y-3" aria-label="مرزهای پرتردد هم‌سفری ایران و عراق">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
            <h2 className="text-[13.5px] font-bold text-[var(--ink)]">هم‌سفری مرزهای پرتردد ایران ↔ عراق</h2>
          </div>
          <span className="text-[11px] text-[var(--ink-3)]">
            برای دیدن مسیرهای رفت و برگشت هر مرز کلیک کنید
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {MAJOR_BORDERS.map((border) => {
            const active = routeCategory === 'border' && borderFilter === border.id;
            return (
              <button
                key={border.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  if (active) {
                    setBorderFilter('all');
                    setRouteCategory('all');
                  } else {
                    setRouteCategory('border');
                    setBorderFilter(border.id);
                    setOriginFilter('همه');
                    setDestinationFilter('همه');
                  }
                }}
                className={`rounded-[var(--r)] border p-3 text-right transition-colors cursor-pointer space-y-1 ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--edge)] bg-[var(--surface)] hover:border-[var(--edge-strong)] hover:bg-[var(--paper-2)]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[12.5px] font-bold text-[var(--ink)]">{border.nameFa}</span>
                  <span className="text-[10.5px] font-semibold text-[var(--accent)]">{border.iraqNameFa}</span>
                </div>
                <div className="text-[10.5px] font-semibold text-[var(--ink-2)]">{border.iranSideFa}</div>
                <p className="text-[10.5px] text-[var(--ink-3)] leading-relaxed">{border.bestForFa}</p>
              </button>
            );
          })}
        </div>
      </section>

      <CommunityAuthBanner
        actionLabel="اعلام صندلی خالی رایگان (عتبات یا مرز)"
        onOpenForm={() => setFormOpen((v) => !v)}
        formOpen={formOpen}
      />

      {formOpen && user && isVerified && (
        <form onSubmit={handleSubmit} className="jk-card p-5 space-y-4 anim-fade">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--line-soft)]">
            <h2 className="text-sm font-black text-[var(--ink)] flex items-center gap-2">
              <Car className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
              <span>ثبت حرکت خودرو برای هم‌سفری رایگان</span>
            </h2>
            <span className="text-[11px] text-[var(--ink-3)]">مسیر دلخواه یا انتخاب سریع از الگوهای آماده</span>
          </div>

          {/* Quick Route Presets */}
          <div className="space-y-2 rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-3">
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-[var(--ink-2)]">مسیرهای سریع زیارتی و بین‌شهری:</div>
              <div className="flex flex-wrap gap-1.5">
                {ziyaratPresets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPresetToForm(preset)}
                    className="jk-chip !min-h-[30px] !px-2.5 !py-0.5 !text-[11px]"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5 pt-2 border-t border-[var(--line-soft)]">
              <div className="text-[11px] font-bold text-[var(--ink-2)]">مسیرهای سریع مرزی (رفت و برگشت):</div>
              <div className="flex flex-wrap gap-1.5">
                {borderPresets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPresetToForm(preset)}
                    className="jk-chip !min-h-[30px] !px-2.5 !py-0.5 !text-[11px]"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Origin + Swap + Destination */}
          <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-end">
            <div className="space-y-1.5">
              <label htmlFor="carpool-origin" className="block text-xs font-extrabold">
                مبدأ حرکت (شهر یا مرز)
              </label>
              <select
                id="carpool-origin"
                value={originSelect}
                onChange={(e) => setOriginSelect(e.target.value)}
                className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
              >
                {renderLocationOptGroups()}
                <option value={CUSTOM_LOCATION_VALUE}>سایر شهرها / ورود دستی مبدأ...</option>
              </select>
              {originSelect === CUSTOM_LOCATION_VALUE && (
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={customOrigin}
                  onChange={(e) => setCustomOrigin(e.target.value)}
                  placeholder="نام شهر، محله یا پایانه مبدأ (مثلاً کوت / العماره)"
                  className="jk-field w-full min-h-[38px] px-3 text-xs font-bold"
                />
              )}
            </div>

            <button
              type="button"
              onClick={swapFormEndpoints}
              title="جابه‌جایی مبدأ و مقصد"
              aria-label="جابه‌جایی مبدأ و مقصد"
              className="jk-btn !min-h-[40px] !px-3 self-end justify-self-start md:justify-self-center"
            >
              <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
              <span className="md:hidden text-xs">جابه‌جایی مبدأ و مقصد</span>
            </button>

            <div className="space-y-1.5">
              <label htmlFor="carpool-dest" className="block text-xs font-extrabold">
                مقصد حرکت (شهر زیارتی یا مرز)
              </label>
              <select
                id="carpool-dest"
                value={destSelect}
                onChange={(e) => setDestSelect(e.target.value)}
                className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
              >
                {renderLocationOptGroups()}
                <option value={CUSTOM_LOCATION_VALUE}>سایر مقصدها / ورود دستی مقصد...</option>
              </select>
              {destSelect === CUSTOM_LOCATION_VALUE && (
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={customDest}
                  onChange={(e) => setCustomDest(e.target.value)}
                  placeholder="مثلاً کاظمین و سامرا (رفت‌وبرگشت) یا مرز چذابه"
                  className="jk-field w-full min-h-[38px] px-3 text-xs font-bold"
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="carpool-audience" className="block text-xs font-extrabold mb-1">
                مناسب برای
              </label>
              <select
                id="carpool-audience"
                value={audience}
                onChange={(e) => setAudience(e.target.value as ZiyaratRideDoc['audience'])}
                className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
              >
                <option value="all">همه زائران و مسافران</option>
                <option value="brothers">فقط برادران / طلاب</option>
                <option value="families">مناسب خانواده‌ها</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="carpool-departure" className="block text-xs font-extrabold mb-1">
                زمان و محل دقیق حرکت (و وضعیت برگشت)
              </label>
              <input
                id="carpool-departure"
                type="text"
                required
                maxLength={120}
                value={departureText}
                onChange={(e) => setDepartureText(e.target.value)}
                placeholder="مثلاً فردا ساعت ۷ صبح از نجف به مرز چذابه (الشیب)"
                className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
              />
            </div>

            <div>
              <label htmlFor="carpool-seats" className="block text-xs font-extrabold mb-1">
                تعداد صندلی خالی
              </label>
              <input
                id="carpool-seats"
                type="number"
                min={1}
                max={50}
                required
                value={seatsTotal}
                onChange={(e) => setSeatsTotal(Number(e.target.value))}
                className="jk-field w-full min-h-[40px] px-3 text-sm font-bold tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="carpool-car" className="block text-xs font-extrabold mb-1">
                مدل خودرو
              </label>
              <input
                id="carpool-car"
                type="text"
                required
                maxLength={80}
                value={carInfo}
                onChange={(e) => setCarInfo(e.target.value)}
                placeholder="مثلاً النترا سفید / ون / سوناتا"
                className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
              />
            </div>

            <div>
              <label htmlFor="carpool-contact" className="block text-xs font-extrabold mb-1">
                راه ارتباطی (تلگرام / واتساپ / تماس)
              </label>
              <input
                id="carpool-contact"
                type="text"
                required
                maxLength={100}
                dir="ltr"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="@username یا 078..."
                className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
              />
            </div>
          </div>

          <div>
            <label htmlFor="carpool-notes" className="block text-xs font-extrabold mb-1">
              توضیحات تکمیلی (اختیاری)
            </label>
            <textarea
              id="carpool-notes"
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="نقطه سوارشدن، ظرفیت چمدان، توقف‌های بین‌راهی (مثلاً بصره یا کاظمین)..."
              className="jk-field w-full p-3 text-xs font-medium"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="jk-btn jk-btn-primary !min-h-[42px] !text-xs"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            <span>ثبت هم‌سفری رایگان</span>
          </button>
        </form>
      )}

      {/* Multi-Axis Route Filter Bar */}
      <section className="jk-card p-4 space-y-3" aria-label="فیلتر مسیرهای هم‌سفری">
        {/* Category Segmented Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="نوع مسیر هم‌سفری"
            className="inline-flex flex-wrap items-center gap-1 rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-1"
          >
            {[
              { id: 'all' as const, label: 'همه مسیرها', count: counts.all },
              { id: 'ziyarat' as const, label: 'عتبات و بین‌شهری', count: counts.ziyarat },
              { id: 'border' as const, label: 'مرزهای ایران ↔ عراق', count: counts.border },
            ].map((tab) => {
              const selected = routeCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    setRouteCategory(tab.id);
                    if (tab.id !== 'border') setBorderFilter('all');
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-[var(--r-sm)] px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    selected
                      ? 'bg-[var(--surface)] text-[var(--accent)] shadow-[var(--sh-sm)]'
                      : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="text-[11px] tabular-nums opacity-75">{formatFaNumber(tab.count)}</span>
                </button>
              );
            })}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>پاک کردن فیلترها</span>
            </button>
          )}
        </div>

        {/* Specific Border Chips when Border tab is active */}
        {routeCategory === 'border' && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => setBorderFilter('all')}
              className={`jk-chip !min-h-[32px] !text-xs ${borderFilter === 'all' ? 'jk-chip-on' : ''}`}
            >
              همه مرزها
            </button>
            {MAJOR_BORDERS.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setBorderFilter(b.id)}
                className={`jk-chip !min-h-[32px] !text-xs ${borderFilter === b.id ? 'jk-chip-on' : ''}`}
              >
                {b.nameFa} ({b.id === 'shalamcheh' ? 'بصره' : b.id === 'chazabeh' ? 'اهواز' : b.id === 'khosravi' ? 'منذریه' : 'زرباطیه'})
              </button>
            ))}
          </div>
        )}

        {/* Origin ← Destination + Search + Audience */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_auto_1fr_1fr_1fr] gap-2 items-center">
          <select
            aria-label="فیلتر شهر یا مرز مبدأ"
            value={originFilter}
            onChange={(e) => setOriginFilter(e.target.value)}
            className="jk-field min-h-[38px] px-2.5 text-xs font-bold"
          >
            <option value="همه">مبدأ: همه شهرها و مرزها</option>
            {renderLocationOptGroups()}
          </select>

          <button
            type="button"
            onClick={swapFilterEndpoints}
            title="جابه‌جایی فیلتر مبدأ و مقصد"
            aria-label="جابه‌جایی فیلتر مبدأ و مقصد"
            className="jk-btn !min-h-[38px] !px-2.5 justify-self-start lg:justify-self-center"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <select
            aria-label="فیلتر شهر یا مرز مقصد"
            value={destinationFilter}
            onChange={(e) => setDestinationFilter(e.target.value)}
            className="jk-field min-h-[38px] px-2.5 text-xs font-bold"
          >
            <option value="همه">مقصد: همه شهرها و مرزها</option>
            {renderLocationOptGroups()}
          </select>

          <select
            aria-label="فیلتر گروه مسافران"
            value={audienceFilter}
            onChange={(e) => setAudienceFilter(e.target.value)}
            className="jk-field min-h-[38px] px-2.5 text-xs font-bold"
          >
            <option value="all_filter">همه گروه‌ها</option>
            <option value="brothers">فقط برادران / طلاب</option>
            <option value="families">مناسب خانواده‌ها</option>
            <option value="all">همه زائران و مسافران</option>
          </select>

          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-[var(--ink-3)] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جست‌وجو: سامرا، مهران، چذابه..."
              aria-label="جست‌وجو در مسیرهای هم‌سفری"
              className="jk-field w-full min-h-[38px] ps-8 pe-3 text-xs font-medium"
            />
          </div>
        </div>
      </section>

      {/* Rides Grid */}
      {loading ? (
        <div className="jk-card p-8 flex items-center justify-center gap-2 text-xs font-bold text-[var(--ink-2)]">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>در حال بارگذاری لیست هم‌سفری‌های عتبات و مرزها...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="jk-card p-8 text-center space-y-2.5">
          <div className="text-sm font-black text-[var(--ink)]">
            {hasActiveFilters
              ? 'هم‌سفری فعالی با این فیلتر پیدا نشد'
              : 'هنوز هم‌سفری فعالی ثبت نشده است'}
          </div>
          <p className="text-xs text-[var(--ink-2)] max-w-md mx-auto leading-relaxed">
            {hasActiveFilters
              ? 'فیلتر مبدأ، مقصد یا مرز را تغییر دهید یا اگر عازم این مسیر هستید، اولین هم‌سفری رایگان را ثبت کنید.'
              : 'اگر عازم کربلا، نجف، کاظمین، سامرا یا مرزهای مهران، شلمچه (بصره)، چذابه (اهواز) و خسروی هستید و صندلی خالی دارید، اولین خادم زائران باشید.'}
          </p>
          {hasActiveFilters && (
            <button type="button" onClick={clearAllFilters} className="jk-btn !min-h-[36px] !text-xs mt-1">
              نمایش همه مسیرها
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((ride) => {
            const isMine = user?.uid === ride.authorUid || isAdmin;
            const routeType = classifyCarpoolRoute(ride.originCity, ride.destination);
            const borderTag = detectBorderTag(ride.originCity, ride.destination);

            return (
              <article
                key={ride.id}
                className={`jk-card p-4 space-y-3 ${
                  ride.status === 'closed' ? 'opacity-60' : ride.status === 'open' ? 'border-[var(--accent)]/40' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink-3)] mb-1">
                      {routeType === 'border' ? (
                        <>
                          <Navigation className="w-3 h-3 text-[var(--accent-secondary)] shrink-0" aria-hidden="true" />
                          <span className="text-[var(--accent-secondary)]">مسیر مرزی</span>
                          {borderTag && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{getBorderDisplayLabel(borderTag)}</span>
                            </>
                          )}
                        </>
                      ) : (
                        <>
                          <MapPin className="w-3 h-3 text-[var(--accent)] shrink-0" aria-hidden="true" />
                          <span>زیارت و بین‌شهری</span>
                        </>
                      )}
                    </div>
                    <h3 className="text-sm font-black text-[var(--ink)] leading-snug">
                      {ride.originCity} ← {ride.destination}
                    </h3>
                    <div className="mt-0.5 text-[11.5px] font-semibold text-[var(--ink-2)]">
                      راننده: {ride.authorName} · خودرو: {ride.carInfo}
                    </div>
                  </div>
                  <span
                    className={`rounded-[var(--r-sm)] px-2 py-0.5 text-[11px] font-bold shrink-0 tabular-nums ${
                      ride.status === 'open'
                        ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                        : ride.status === 'full'
                          ? 'bg-[var(--warning-soft)] text-[var(--warning)]'
                          : 'bg-[var(--paper-2)] text-[var(--ink-3)]'
                    }`}
                  >
                    {ride.status === 'open'
                      ? `${formatFaNumber(ride.seatsAvailable)} صندلی خالی`
                      : ride.status === 'full'
                        ? 'تکمیل ظرفیت'
                        : 'بسته‌شده'}
                  </span>
                </div>

                <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] p-3 text-xs space-y-1.5">
                  <div>
                    <strong>زمان و محل حرکت:</strong> {ride.departureText}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-[var(--ink-2)]">
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" aria-hidden="true" />
                      {AUDIENCE_LABELS[ride.audience]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-bold text-[var(--accent)]">رایگان / صلواتی</span>
                    <PostExpiryBadge createdAt={ride.createdAt} staleAfterDays={14} />
                  </div>
                  {ride.notes && <p className="text-[var(--ink-2)] pt-1">{ride.notes}</p>}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <ProtectedContact contact={ride.contact} label="مشاهده تماس راننده" />

                  <div className="flex items-center gap-1.5">
                    {!isMine && (
                      <ReportPostButton
                        board="ziyaratCarpools"
                        postId={ride.id}
                        postTitle={`${ride.originCity} ← ${ride.destination}`}
                      />
                    )}
                    {isMine && (
                      <div className="flex items-center gap-1.5">
                        {ride.status !== 'closed' && (
                          <>
                            <button
                              type="button"
                              onClick={() => void updateSeats(ride, ride.seatsAvailable - 1)}
                              disabled={ride.seatsAvailable <= 0}
                              className="jk-btn !min-h-[32px] !px-2 !text-[11px]"
                            >
                              ۱ صندلی کم کن
                            </button>
                            <button
                              type="button"
                              onClick={() => void closeRide(ride)}
                              className="jk-btn !min-h-[32px] !px-2 !text-[11px]"
                            >
                              بستن سفر
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => void removeRide(ride.id)}
                          aria-label="حذف"
                          className="jk-btn !min-h-[32px] !px-2 text-[var(--danger)]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
