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
import { CheckCircle2, Copy, Gift, Heart, Loader2, Trash2 } from 'lucide-react';
import { CommunityAuthBanner } from '../../components/CommunityAuthBanner';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../contexts/AuthContext';
import { CITIES } from '../../data/catalog';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import type { CityId } from '../../types/data';

interface KindnessItemDoc {
  id: string;
  authorUid: string;
  authorName: string;
  mode: 'donate' | 'need';
  category: 'home' | 'books' | 'clothes' | 'baby' | 'medical' | 'other';
  city: string;
  title: string;
  description: string;
  contact: string;
  status: 'open' | 'fulfilled';
  createdAt?: Timestamp | null;
}

const KINDNESS_CATS: Record<KindnessItemDoc['category'], string> = {
  home: 'لوازم منزل',
  books: 'کتاب و جزوه',
  clothes: 'پوشاک و البسه',
  baby: 'لوازم کودک',
  medical: 'اقلام درمانی و سلامت',
  other: 'سایر موارد',
};

interface KindnessWallPageProps {
  defaultCity: CityId;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onBack: () => void;
}

export const KindnessWallPage: React.FC<KindnessWallPageProps> = ({
  defaultCity,
  isBookmarked,
  onToggleBookmark,
  onBack,
}) => {
  const { user, isAdmin, isVerified } = useAuth();
  const { showToast } = useToast();

  const [items, setItems] = useState<KindnessItemDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [modeTab, setModeTab] = useState<'all' | 'donate' | 'need'>('all');
  const [cityFilter, setCityFilter] = useState('همه');

  // Form
  const [mode, setMode] = useState<'donate' | 'need'>('donate');
  const [category, setCategory] = useState<KindnessItemDoc['category']>('home');
  const [city, setCity] = useState<string>(defaultCity);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [contact, setContact] = useState('');

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const q = query(
        collection(db, 'kindnessWall'),
        where('status', 'in', ['open', 'fulfilled']),
        limit(50)
      );
      const snap = await getDocs(q);
      const list: KindnessItemDoc[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...(d.data() as Omit<KindnessItemDoc, 'id'>) }));
      list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      setItems(list);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'kindnessWall');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadItems().catch(() => setLoading(false));
  }, [loadItems]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isVerified) return;
    if (title.trim().length < 4 || description.trim().length < 8 || contact.trim().length < 4) {
      showToast('لطفاً عنوان، توضیحات و راه ارتباطی را کامل بنویسید');
      return;
    }

    setSubmitting(true);
    try {
      await addDoc(collection(db, 'kindnessWall'), {
        authorUid: user.uid,
        authorName: (user.displayName || user.email?.split('@')[0] || 'همراه عراقیار').slice(0, 80),
        mode,
        category,
        city: city.trim().slice(0, 60),
        title: title.trim().slice(0, 140),
        description: description.trim().slice(0, 800),
        contact: contact.trim().slice(0, 100),
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast('در دیوار مهربانی ثبت شد؛ خدا خیرتان دهد');
      setTitle('');
      setDescription('');
      setFormOpen(false);
      await loadItems();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, 'kindnessWall');
      } catch {
        showToast('خطا در ثبت اطلاعات');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const markFulfilled = async (id: string) => {
    try {
      await updateDoc(doc(db, 'kindnessWall', id), {
        status: 'fulfilled',
        updatedAt: serverTimestamp(),
      });
      await loadItems();
      showToast('وضعیت به «تحویل داده شد / رفع نیاز شد» تغییر یافت');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `kindnessWall/${id}`);
      } catch {
        showToast('خطا در تغییر وضعیت');
      }
    }
  };

  const deleteItem = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'kindnessWall', id));
      setItems((prev) => prev.filter((i) => i.id !== id));
      showToast('حذف شد');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `kindnessWall/${id}`);
      } catch {
        showToast('امکان حذف نیست');
      }
    }
  };

  const filtered = items.filter((item) => {
    if (modeTab !== 'all' && item.mode !== modeTab) return false;
    if (cityFilter !== 'همه' && item.city !== cityFilter) return false;
    return true;
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="دیوار مهربانی ایرانیان در عراق"
        subtitle="اهدای رایگان کتاب، پوشاک و لوازم خانواده‌ها و طلاب؛ نشانی دقیق منزل و مدارک شخصی را عمومی نکنید و تحویل را در محل مناسب هماهنگ کنید."
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      <CommunityAuthBanner
        actionLabel="ثبت اهدایی رایگان یا درخواست محترمانه"
        onOpenForm={() => setFormOpen((v) => !v)}
        formOpen={formOpen}
      />

      {formOpen && user && isVerified && (
        <form onSubmit={handleSubmit} className="jk-card p-5 space-y-4 anim-fade">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMode('donate')}
              className={`rounded-lg border py-2.5 text-xs font-black cursor-pointer flex items-center justify-center gap-1.5 transition-colors ${
                mode === 'donate'
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--edge)] bg-[var(--surface)] text-[var(--ink-2)]'
              }`}
            >
              <Gift className="w-4 h-4" />
              <span>اهدا می‌کنم (کاملاً رایگان)</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('need')}
              className={`rounded-lg border py-2.5 text-xs font-black cursor-pointer flex items-center justify-center gap-1.5 transition-colors ${
                mode === 'need'
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--edge)] bg-[var(--surface)] text-[var(--ink-2)]'
              }`}
            >
              <Heart className="w-4 h-4" />
              <span>نیازمند هستم</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-extrabold mb-1">دسته‌بندی</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as KindnessItemDoc['category'])}
                className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
              >
                {Object.entries(KINDNESS_CATS).map(([k, v]) => (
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
          </div>

          <div>
            <label className="block text-xs font-extrabold mb-1">عنوان</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                mode === 'donate'
                  ? 'مثلاً اهدای دوره کامل کتاب‌های اصول و فقه یا کالسکه کودک سالم'
                  : 'مثلاً نیازمند یک دستگاه بخاری برقی برای خانواده تازه‌وارد'
              }
              className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold mb-1">توضیحات</label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="وضعیت وسیله، محله تقریبی تحویل و زمان مناسب..."
              className="jk-field w-full p-3 text-xs font-medium"
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold mb-1">راه ارتباطی برای هماهنگی تحویل</label>
            <input
              type="text"
              required
              dir="ltr"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="@username یا شماره تماس"
              className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
            />
          </div>

          <button type="submit" disabled={submitting} className="jk-btn jk-btn-primary !min-h-[42px] !text-xs">
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            <span>ثبت روی دیوار مهربانی</span>
          </button>
        </form>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'all', label: 'همه' },
          { id: 'donate', label: 'اقلام اهدایی رایگان' },
          { id: 'need', label: 'درخواست‌های نیازمندان' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setModeTab(t.id as typeof modeTab)}
            className={`jk-chip !text-xs ${modeTab === t.id ? 'jk-chip-on' : ''}`}
          >
            {t.label}
          </button>
        ))}

        <select
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          className="jk-field min-h-[34px] px-2.5 text-xs font-bold ms-auto"
        >
          <option value="همه">همه شهرها</option>
          {CITIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="jk-card p-8 flex items-center justify-center gap-2 text-xs font-bold text-[var(--ink-2)]">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>در حال بارگذاری دیوار مهربانی...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="jk-card p-8 text-center text-xs font-bold text-[var(--ink-2)]">
          هنوز موردی روی دیوار مهربانی ثبت نشده است. با اهدای یک کتاب یا وسیله سالم، آغازگر این خیر باشید.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => {
            const isMine = user?.uid === item.authorUid || isAdmin;
            return (
              <article
                key={item.id}
                className={`jk-card p-4 space-y-3 ${item.status === 'fulfilled' ? 'opacity-60' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded px-2 py-0.5 text-[10.5px] font-black ${
                          item.mode === 'donate'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-amber-400 text-[#111]'
                        }`}
                      >
                        {item.mode === 'donate' ? 'اهدایی رایگان' : 'درخواست کمک'}
                      </span>
                      <span className="rounded border border-[var(--edge)] bg-[var(--paper-2)] px-2 py-0.5 text-[10.5px] font-bold">
                        {KINDNESS_CATS[item.category]}
                      </span>
                      <span className="rounded border border-[var(--edge)] bg-[var(--paper-2)] px-2 py-0.5 text-[10.5px] font-bold">
                        {item.city}
                      </span>
                      {item.status === 'fulfilled' && (
                        <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10.5px] font-black text-emerald-800 dark:text-emerald-300">
                          تحویل / رفع نیاز شد
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-black text-[var(--ink)]">{item.title}</h3>
                  </div>
                  <Heart className="w-4 h-4 text-rose-600 shrink-0" />
                </div>

                <p className="text-xs text-[var(--ink-2)] leading-6 whitespace-pre-line">{item.description}</p>
                <div className="text-[11px] font-bold text-[var(--ink-3)]">ثبت‌کننده: {item.authorName}</div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--line-soft)]">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(item.contact);
                        showToast('راه ارتباطی کپی شد');
                      } catch {
                        showToast(item.contact);
                      }
                    }}
                    className="jk-btn !min-h-[34px] !px-3 !text-xs"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span dir="ltr">{item.contact}</span>
                  </button>

                  {isMine && (
                    <div className="flex items-center gap-1.5">
                      {item.status === 'open' && (
                        <button
                          type="button"
                          onClick={() => void markFulfilled(item.id)}
                          className="jk-btn !min-h-[32px] !px-2 !text-[11px]"
                        >
                          تحویل داده شد
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void deleteItem(item.id)}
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
