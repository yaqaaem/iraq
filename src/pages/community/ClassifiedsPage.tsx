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
import { CheckCircle2, Copy, Loader2, Megaphone, Search, Trash2 } from 'lucide-react';
import { CommunityAuthBanner } from '../../components/CommunityAuthBanner';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../contexts/AuthContext';
import { CITIES } from '../../data/catalog';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { normalizeSearchText } from '../../lib/text';
import type { CityId } from '../../types/data';

interface ClassifiedAdDoc {
  id: string;
  authorUid: string;
  authorName: string;
  category: 'housing' | 'roommate' | 'books' | 'goods' | 'jobs' | 'services';
  city: string;
  title: string;
  description: string;
  priceText: string;
  contact: string;
  status: 'open' | 'closed';
  createdAt?: Timestamp | null;
}

const CAT_LABELS: Record<ClassifiedAdDoc['category'], string> = {
  housing: 'مسکن و اجاره',
  roommate: 'هم‌خانه / حجره',
  books: 'کتاب و جزوه',
  goods: 'لوازم منزل و کالا',
  jobs: 'کار و همکاری',
  services: 'خدمات فارسی‌زبان',
};

interface ClassifiedsPageProps {
  defaultCity: CityId;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onBack: () => void;
}

export const ClassifiedsPage: React.FC<ClassifiedsPageProps> = ({
  defaultCity,
  isBookmarked,
  onToggleBookmark,
  onBack,
}) => {
  const { user, isAdmin, isVerified } = useAuth();
  const { showToast } = useToast();

  const [ads, setAds] = useState<ClassifiedAdDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [catFilter, setCatFilter] = useState<string>('all');
  const [cityFilter, setCityFilter] = useState<string>('همه');
  const [searchText, setSearchText] = useState('');

  // Form
  const [category, setCategory] = useState<ClassifiedAdDoc['category']>('housing');
  const [city, setCity] = useState<string>(defaultCity);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priceText, setPriceText] = useState('');
  const [contact, setContact] = useState('');

  const loadAds = useCallback(async () => {
    setLoading(true);
    try {
      const q = query(
        collection(db, 'classifieds'),
        where('status', 'in', ['open', 'closed']),
        limit(50)
      );
      const snap = await getDocs(q);
      const list: ClassifiedAdDoc[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...(d.data() as Omit<ClassifiedAdDoc, 'id'>) }));
      list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      setAds(list);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'classifieds');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAds().catch(() => setLoading(false));
  }, [loadAds]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isVerified) return;
    if (title.trim().length < 4 || description.trim().length < 8 || contact.trim().length < 4) {
      showToast('لطفاً عنوان، شرح کامل و راه ارتباطی را وارد کنید');
      return;
    }

    setSubmitting(true);
    try {
      await addDoc(collection(db, 'classifieds'), {
        authorUid: user.uid,
        authorName: (user.displayName || user.email?.split('@')[0] || 'کاربر عراقیار').slice(0, 80),
        category,
        city: city.trim().slice(0, 60),
        title: title.trim().slice(0, 140),
        description: description.trim().slice(0, 900),
        priceText: priceText.trim().slice(0, 80),
        contact: contact.trim().slice(0, 100),
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast('آگهی شما در نیازمندی‌های ایرانیان عراق ثبت شد');
      setTitle('');
      setDescription('');
      setPriceText('');
      setFormOpen(false);
      await loadAds();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, 'classifieds');
      } catch {
        showToast('خطا در ثبت آگهی');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const closeAd = async (id: string) => {
    try {
      await updateDoc(doc(db, 'classifieds', id), {
        status: 'closed',
        updatedAt: serverTimestamp(),
      });
      await loadAds();
      showToast('آگهی بسته شد');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `classifieds/${id}`);
      } catch {
        showToast('امکان بستن آگهی نیست');
      }
    }
  };

  const deleteAd = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'classifieds', id));
      setAds((prev) => prev.filter((a) => a.id !== id));
      showToast('آگهی حذف شد');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `classifieds/${id}`);
      } catch {
        showToast('امکان حذف نیست');
      }
    }
  };

  const qNorm = normalizeSearchText(searchText);
  const filtered = ads.filter((a) => {
    if (catFilter !== 'all' && a.category !== catFilter) return false;
    if (cityFilter !== 'همه' && a.city !== cityFilter) return false;
    if (qNorm) {
      const hay = normalizeSearchText(`${a.title} ${a.description} ${a.city} ${a.priceText}`);
      if (!hay.includes(qNorm)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="نیازمندی‌های ایرانیان در عراق"
        subtitle="ارتباط مستقیم برای مسکن، هم‌خانه، لوازم، کتاب، کار و خدمات؛ ثبت آگهی به معنای تأیید هویت یا اعتبار معامله نیست. پیش از پرداخت، کالا و مدارک را بررسی کنید."
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      <CommunityAuthBanner
        actionLabel="ثبت آگهی جدید"
        onOpenForm={() => setFormOpen((v) => !v)}
        formOpen={formOpen}
      />

      {formOpen && user && isVerified && (
        <form onSubmit={handleSubmit} className="jk-card p-5 space-y-4 anim-fade">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-extrabold mb-1">دسته‌بندی</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ClassifiedAdDoc['category'])}
                className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
              >
                {Object.entries(CAT_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">شهر</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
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
              <label className="block text-xs font-extrabold mb-1">قیمت یا بودجه (اختیاری)</label>
              <input
                type="text"
                value={priceText}
                onChange={(e) => setPriceText(e.target.value)}
                placeholder="مثلاً ۲۵۰ هزار دینار / توافقی"
                className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-extrabold mb-1">عنوان آگهی</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثلاً فروش کولر اسپیلت تمیز در حی الامیر نجف"
              className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold mb-1">شرح کامل</label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="محله، وضعیت کالا یا شرایط درخواست..."
              className="jk-field w-full p-3 text-xs font-medium"
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold mb-1">راه ارتباطی (تلگرام / واتساپ / تلفن)</label>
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

          <button type="submit" disabled={submitting} className="jk-btn jk-btn-primary !min-h-[42px] !text-xs">
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            <span>انتشار آگهی</span>
          </button>
        </form>
      )}

      {/* Search + Category Filters */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-[var(--ink-3)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="جست‌وجو در آگهی‌ها..."
              className="jk-field w-full min-h-[38px] pr-9 pl-3 text-xs font-bold"
            />
          </div>
          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            className="jk-field min-h-[38px] px-3 text-xs font-bold"
          >
            <option value="همه">همه شهرها</option>
            {CITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCatFilter('all')}
            className={`jk-chip !text-xs ${catFilter === 'all' ? 'jk-chip-on' : ''}`}
          >
            همه دسته‌ها
          </button>
          {Object.entries(CAT_LABELS).map(([k, v]) => (
            <button
              key={k}
              type="button"
              onClick={() => setCatFilter(k)}
              className={`jk-chip !text-xs ${catFilter === k ? 'jk-chip-on' : ''}`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="jk-card p-8 flex items-center justify-center gap-2 text-xs font-bold text-[var(--ink-2)]">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>در حال بارگذاری آگهی‌ها...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="jk-card p-8 text-center text-xs font-bold text-[var(--ink-2)]">
          آگهی مطابقی یافت نشد. می‌توانید اولین نیازمندی یا خدمت خود را ثبت کنید.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((ad) => {
            const isMine = user?.uid === ad.authorUid || isAdmin;
            return (
              <article
                key={ad.id}
                className={`jk-card p-4 space-y-3 ${ad.status === 'closed' ? 'opacity-60' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-[var(--accent-soft)] border border-[var(--edge)] px-2 py-0.5 text-[10.5px] font-extrabold text-[var(--accent)]">
                        {CAT_LABELS[ad.category]}
                      </span>
                      <span className="rounded border border-[var(--edge)] bg-[var(--paper-2)] px-2 py-0.5 text-[10.5px] font-bold">
                        {ad.city}
                      </span>
                      {ad.status === 'closed' && (
                        <span className="rounded bg-rose-500/15 px-2 py-0.5 text-[10.5px] font-black text-rose-700 dark:text-rose-300">
                          بسته‌شده
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-black text-[var(--ink)]">{ad.title}</h3>
                  </div>
                  <Megaphone className="w-4 h-4 text-[var(--ink-3)] shrink-0" />
                </div>

                <p className="text-xs text-[var(--ink-2)] leading-6 whitespace-pre-line">{ad.description}</p>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] font-bold">
                  <span className="text-[var(--ink-3)]">ثبت‌کننده: {ad.authorName}</span>
                  {ad.priceText && <span className="text-[var(--ink)] font-black">{ad.priceText}</span>}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--line-soft)]">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(ad.contact);
                        showToast('راه ارتباطی کپی شد');
                      } catch {
                        showToast(ad.contact);
                      }
                    }}
                    className="jk-btn !min-h-[34px] !px-3 !text-xs"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span dir="ltr">{ad.contact}</span>
                  </button>

                  {isMine && (
                    <div className="flex items-center gap-1.5">
                      {ad.status === 'open' && (
                        <button
                          type="button"
                          onClick={() => void closeAd(ad.id)}
                          className="jk-btn !min-h-[32px] !px-2 !text-[11px]"
                        >
                          بستن آگهی
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void deleteAd(ad.id)}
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
