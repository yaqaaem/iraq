import React, { useCallback, useEffect, useState } from 'react';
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
import { Car, CheckCircle2, Copy, HeartHandshake, Loader2, MapPin, Trash2, Users } from 'lucide-react';
import { CommunityAuthBanner } from '../../components/CommunityAuthBanner';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../contexts/AuthContext';
import { CITIES } from '../../data/catalog';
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
  all: 'همه زائران',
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
  const [cityFilter, setCityFilter] = useState<string>('همه');
  const [audienceFilter, setAudienceFilter] = useState<string>('all_filter');

  // Form fields
  const [originCity, setOriginCity] = useState<string>(defaultCity);
  const [destination, setDestination] = useState('کربلای معلی (شب جمعه)');
  const [departureText, setDepartureText] = useState('پنج‌شنبه ساعت ۱۶ از میدان ثورة العشرین');
  const [seatsTotal, setSeatsTotal] = useState(3);
  const [audience, setAudience] = useState<ZiyaratRideDoc['audience']>('brothers');
  const [carInfo, setCarInfo] = useState('');
  const [contact, setContact] = useState('');
  const [notes, setNotes] = useState('');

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isVerified) return;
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
        originCity: originCity.trim().slice(0, 60),
        destination: destination.trim().slice(0, 80),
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

  const filtered = rides.filter((r) => {
    if (cityFilter !== 'همه' && r.originCity !== cityFilter) return false;
    if (audienceFilter !== 'all_filter' && r.audience !== audienceFilter) return false;
    return true;
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="زیارت رایگان شب‌های جمعه کربلا (هم‌سفری صلواتی)"
        subtitle="هماهنگی داوطلبانه سفر رایگان زائران امام حسین (ع)؛ آگهی به معنای تأیید راننده یا خودرو نیست. هویت، شرایط سفر، ظرفیت و بیمه را پیش از حرکت بررسی کنید."
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      <div className="jk-card p-4 bg-emerald-500/10 border-emerald-600/50 flex items-start gap-3 text-xs leading-6">
        <HeartHandshake className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
        <div>
          <strong className="text-[var(--ink)]">ویژه سفرهای صلواتی و رایگان:</strong> این سامانه صرفاً برای اعلام صندلی خالی رایگان به قصد زیارت سیدالشهدا (ع) در شب‌های جمعه و مناسبت‌ها طراحی شده است. لطفاً از درج آگهی کرایه‌ای در این بخش خودداری کنید.
        </div>
      </div>

      <CommunityAuthBanner
        actionLabel="اعلام صندلی خالی رایگان (دارندگان خودرو)"
        onOpenForm={() => setFormOpen((v) => !v)}
        formOpen={formOpen}
      />

      {formOpen && user && isVerified && (
        <form onSubmit={handleSubmit} className="jk-card p-5 space-y-4 anim-fade">
          <h2 className="text-sm font-black text-[var(--ink)] flex items-center gap-2">
            <Car className="w-4 h-4" />
            <span>ثبت حرکت خودرو برای هم‌سفری رایگان</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-extrabold mb-1">شهر مبدأ</label>
              <select
                value={originCity}
                onChange={(e) => setOriginCity(e.target.value)}
                className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-extrabold mb-1">مقصد زیارت</label>
              <input
                type="text"
                required
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold mb-1">مناسب برای</label>
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value as ZiyaratRideDoc['audience'])}
                className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
              >
                <option value="brothers">فقط برادران / طلاب</option>
                <option value="families">مناسب خانواده‌ها</option>
                <option value="all">همه زائران</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-extrabold mb-1">زمان و محل حرکت (و زمان برگشت)</label>
              <input
                type="text"
                required
                value={departureText}
                onChange={(e) => setDepartureText(e.target.value)}
                placeholder="مثلاً پنج‌شنبه ساعت ۱۶ از نجف، برگشت جمعه صبح"
                className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold mb-1">تعداد صندلی خالی</label>
              <input
                type="number"
                min={1}
                max={50}
                required
                value={seatsTotal}
                onChange={(e) => setSeatsTotal(Number(e.target.value))}
                className="jk-field w-full min-h-[40px] px-3 text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold mb-1">مدل خودرو</label>
              <input
                type="text"
                required
                value={carInfo}
                onChange={(e) => setCarInfo(e.target.value)}
                placeholder="مثلاً النترا سفید / ون"
                className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-extrabold mb-1">راه ارتباطی (تلگرام / واتساپ / شماره تماس)</label>
              <input
                type="text"
                required
                dir="ltr"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="@username یا 078..."
                className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-extrabold mb-1">توضیحات تکمیلی (اختیاری)</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="نقطه سوارشدن، ظرفیت بار، ساعت بازگشت..."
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

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {['همه', ...CITIES].map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCityFilter(c)}
            className={`jk-chip !text-xs ${cityFilter === c ? 'jk-chip-on' : ''}`}
          >
            {c}
          </button>
        ))}
        <select
          value={audienceFilter}
          onChange={(e) => setAudienceFilter(e.target.value)}
          className="jk-field min-h-[34px] px-2.5 text-xs font-bold ms-auto"
        >
          <option value="all_filter">همه گروه‌ها</option>
          <option value="brothers">فقط برادران</option>
          <option value="families">مناسب خانواده‌ها</option>
          <option value="all">همه زائران</option>
        </select>
      </div>

      {/* Rides Grid */}
      {loading ? (
        <div className="jk-card p-8 flex items-center justify-center gap-2 text-xs font-bold text-[var(--ink-2)]">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>در حال بارگذاری لیست هم‌سفری‌های زیارت...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="jk-card p-8 text-center space-y-2">
          <div className="text-sm font-black text-[var(--ink)]">هنوز هم‌سفری فعالی ثبت نشده است</div>
          <p className="text-xs text-[var(--ink-2)]">
            اگر شب جمعه عازم کربلا هستید و صندلی خالی دارید، اولین خادم زائران باشید و حرکت خود را ثبت کنید.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((ride) => {
            const isMine = user?.uid === ride.authorUid || isAdmin;
            return (
              <article
                key={ride.id}
                className={`jk-card p-4 space-y-3 ${
                  ride.status === 'closed' ? 'opacity-60' : ride.status === 'open' ? 'border-emerald-600/50' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-sm font-black text-[var(--ink)]">
                      <MapPin className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                      <span>
                        {ride.originCity} ← {ride.destination}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11.5px] font-bold text-[var(--ink-2)]">
                      راننده: {ride.authorName} · خودرو: {ride.carInfo}
                    </div>
                  </div>
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-black shrink-0 ${
                      ride.status === 'open'
                        ? 'bg-emerald-600 text-white'
                        : ride.status === 'full'
                          ? 'bg-amber-400 text-[#111]'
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

                <div className="rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] p-3 text-xs space-y-1.5">
                  <div>
                    <strong>زمان و محل حرکت:</strong> {ride.departureText}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-[var(--ink-2)]">
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      {AUDIENCE_LABELS[ride.audience]}
                    </span>
                    <span>·</span>
                    <span className="font-extrabold text-emerald-700 dark:text-emerald-400">
                      رایگان / صلواتی
                    </span>
                  </div>
                  {ride.notes && <p className="text-[var(--ink-2)] pt-1">{ride.notes}</p>}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(ride.contact);
                        showToast('راه ارتباطی کپی شد');
                      } catch {
                        showToast(ride.contact);
                      }
                    }}
                    className="jk-btn !min-h-[34px] !px-3 !text-xs"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span dir="ltr">{ride.contact}</span>
                  </button>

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
                        className="jk-btn !min-h-[32px] !px-2 text-rose-700 dark:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
