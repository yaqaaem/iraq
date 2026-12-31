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
import { CheckCircle2, Copy, Languages, Loader2, Trash2 } from 'lucide-react';
import { CommunityAuthBanner } from '../../components/CommunityAuthBanner';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../contexts/AuthContext';
import { CITIES } from '../../data/catalog';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import type { CityId } from '../../types/data';

interface TranslatorPostDoc {
  id: string;
  authorUid: string;
  authorName: string;
  mode: 'request' | 'offer';
  city: string;
  specialty: 'medical' | 'admin' | 'housing' | 'legal' | 'general';
  feeType: 'free' | 'paid' | 'negotiable';
  languages: string;
  title: string;
  description: string;
  contact: string;
  status: 'open' | 'closed';
  createdAt?: Timestamp | null;
}

const SPECIALTY_LABELS: Record<TranslatorPostDoc['specialty'], string> = {
  medical: 'بیمارستان و درمان',
  admin: 'اقامت و ادارات عراق',
  housing: 'اجاره خانه و دلال',
  legal: 'حقوقی و دادگاه',
  general: 'عمومی و همراهی بازار',
};

const FEE_LABELS: Record<TranslatorPostDoc['feeType'], string> = {
  free: 'رایگان / جهادی',
  paid: 'با حق‌الزحمه',
  negotiable: 'توافقی',
};

interface TranslatorsPageProps {
  defaultCity: CityId;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onBack: () => void;
}

export const TranslatorsPage: React.FC<TranslatorsPageProps> = ({
  defaultCity,
  isBookmarked,
  onToggleBookmark,
  onBack,
}) => {
  const { user, isAdmin, isVerified } = useAuth();
  const { showToast } = useToast();

  const [posts, setPosts] = useState<TranslatorPostDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [modeTab, setModeTab] = useState<'all' | 'offer' | 'request'>('all');
  const [cityFilter, setCityFilter] = useState('همه');

  // Form
  const [mode, setMode] = useState<'request' | 'offer'>('offer');
  const [city, setCity] = useState<string>(defaultCity);
  const [specialty, setSpecialty] = useState<TranslatorPostDoc['specialty']>('medical');
  const [feeType, setFeeType] = useState<TranslatorPostDoc['feeType']>('negotiable');
  const [languages, setLanguages] = useState('فارسی ↔ عربی عراقی و فصیح');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [contact, setContact] = useState('');

  const loadPosts = useCallback(async () => {
    setLoading(true);
    try {
      const q = query(
        collection(db, 'translatorPosts'),
        where('status', 'in', ['open', 'closed']),
        limit(50)
      );
      const snap = await getDocs(q);
      const list: TranslatorPostDoc[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...(d.data() as Omit<TranslatorPostDoc, 'id'>) }));
      list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      setPosts(list);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'translatorPosts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPosts().catch(() => setLoading(false));
  }, [loadPosts]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isVerified) return;
    if (title.trim().length < 4 || description.trim().length < 8 || contact.trim().length < 4) {
      showToast('لطفاً عنوان، توضیحات و راه ارتباطی را کامل وارد کنید');
      return;
    }

    setSubmitting(true);
    try {
      await addDoc(collection(db, 'translatorPosts'), {
        authorUid: user.uid,
        authorName: (user.displayName || user.email?.split('@')[0] || 'کاربر عراقیار').slice(0, 80),
        mode,
        city: city.trim().slice(0, 60),
        specialty,
        feeType,
        languages: languages.trim().slice(0, 100),
        title: title.trim().slice(0, 140),
        description: description.trim().slice(0, 800),
        contact: contact.trim().slice(0, 100),
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast('آگهی مترجمی با موفقیت ثبت شد');
      setTitle('');
      setDescription('');
      setFormOpen(false);
      await loadPosts();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, 'translatorPosts');
      } catch {
        showToast('خطا در ثبت آگهی');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const closePost = async (id: string) => {
    try {
      await updateDoc(doc(db, 'translatorPosts', id), {
        status: 'closed',
        updatedAt: serverTimestamp(),
      });
      await loadPosts();
      showToast('وضعیت به بسته‌شده تغییر یافت');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `translatorPosts/${id}`);
      } catch {
        showToast('خطا در تغییر وضعیت');
      }
    }
  };

  const deletePost = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'translatorPosts', id));
      setPosts((prev) => prev.filter((p) => p.id !== id));
      showToast('حذف شد');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `translatorPosts/${id}`);
      } catch {
        showToast('امکان حذف نیست');
      }
    }
  };

  const filtered = posts.filter((p) => {
    if (modeTab !== 'all' && p.mode !== modeTab) return false;
    if (cityFilter !== 'همه' && p.city !== cityFilter) return false;
    return true;
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="سامانه درخواست مترجم و اعلام آمادگی مترجمی"
        subtitle="ارتباط مستقیم با مترجم داوطلب یا حرفه‌ای؛ صلاحیت، هزینه، محرمانگی و نیاز به ترجمه رسمی را پیش از توافق بررسی کنید. اطلاعات پزشکی و هویتی را عمومی نکنید."
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      <CommunityAuthBanner
        actionLabel="ثبت درخواست مترجم / اعلام آمادگی مترجمی"
        onOpenForm={() => setFormOpen((v) => !v)}
        formOpen={formOpen}
      />

      {formOpen && user && isVerified && (
        <form onSubmit={handleSubmit} className="jk-card p-5 space-y-4 anim-fade">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMode('offer')}
              className={`rounded-lg border py-2.5 text-xs font-black cursor-pointer transition-colors ${
                mode === 'offer'
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--edge)] bg-[var(--surface)] text-[var(--ink-2)]'
              }`}
            >
              اعلام آمادگی برای مترجمی
            </button>
            <button
              type="button"
              onClick={() => setMode('request')}
              className={`rounded-lg border py-2.5 text-xs font-black cursor-pointer transition-colors ${
                mode === 'request'
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--edge)] bg-[var(--surface)] text-[var(--ink-2)]'
              }`}
            >
              درخواست مترجم
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
              <label className="block text-xs font-extrabold mb-1">حوزه تخصصی</label>
              <select
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value as TranslatorPostDoc['specialty'])}
                className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
              >
                {Object.entries(SPECIALTY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">شرایط هزینه</label>
              <select
                value={feeType}
                onChange={(e) => setFeeType(e.target.value as TranslatorPostDoc['feeType'])}
                className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
              >
                {Object.entries(FEE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-extrabold mb-1">عنوان کوتاه</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  mode === 'offer'
                    ? 'مثلاً مترجم مسلط به لهجه عراقی برای بیمارستان‌های نجف'
                    : 'مثلاً نیازمند مترجم همراه برای مراجعه به اداره اقامت نجف'
                }
                className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">زبان‌ها / لهجه</label>
              <input
                type="text"
                required
                value={languages}
                onChange={(e) => setLanguages(e.target.value)}
                className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-extrabold mb-1">توضیحات کامل و زمان‌های آزاد</label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="سابقه، ساعات دسترس‌پذیری یا جزئیات کار مورد نیاز..."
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
            <span>انتشار در سامانه مترجم</span>
          </button>
        </form>
      )}

      {/* Tabs & City Filter */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'all', label: 'همه' },
          { id: 'offer', label: 'مترجمان آماده همکاری' },
          { id: 'request', label: 'درخواست‌های مترجم' },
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
          <span>در حال دریافت فهرست مترجمان...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="jk-card p-8 text-center text-xs text-[var(--ink-2)] font-bold">
          هنوز موردی در این بخش ثبت نشده است. اگر به عربی عراقی مسلط هستید یا نیاز به مترجم دارید، اولین مورد را ثبت کنید.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((post) => {
            const isMine = user?.uid === post.authorUid || isAdmin;
            return (
              <article
                key={post.id}
                className={`jk-card p-4 space-y-3 ${post.status === 'closed' ? 'opacity-60' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded px-2 py-0.5 text-[10.5px] font-black ${
                          post.mode === 'offer'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-amber-400 text-[#111]'
                        }`}
                      >
                        {post.mode === 'offer' ? 'اعلام آمادگی مترجمی' : 'درخواست مترجم'}
                      </span>
                      <span className="rounded border border-[var(--edge)] bg-[var(--paper-2)] px-2 py-0.5 text-[10.5px] font-bold">
                        {post.city}
                      </span>
                      <span className="rounded border border-[var(--edge)] bg-[var(--paper-2)] px-2 py-0.5 text-[10.5px] font-bold">
                        {SPECIALTY_LABELS[post.specialty]}
                      </span>
                    </div>
                    <h3 className="text-sm font-black text-[var(--ink)]">{post.title}</h3>
                  </div>
                  <Languages className="w-4 h-4 text-[var(--ink-3)] shrink-0" />
                </div>

                <p className="text-xs text-[var(--ink-2)] leading-6">{post.description}</p>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-bold text-[var(--ink-3)]">
                  <span>ثبت‌کننده: {post.authorName}</span>
                  <span>·</span>
                  <span>{post.languages}</span>
                  <span>·</span>
                  <span className="text-[var(--ink)]">{FEE_LABELS[post.feeType]}</span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--line-soft)]">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(post.contact);
                        showToast('راه ارتباطی کپی شد');
                      } catch {
                        showToast(post.contact);
                      }
                    }}
                    className="jk-btn !min-h-[34px] !px-3 !text-xs"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span dir="ltr">{post.contact}</span>
                  </button>

                  {isMine && (
                    <div className="flex items-center gap-1.5">
                      {post.status === 'open' && (
                        <button
                          type="button"
                          onClick={() => void closePost(post.id)}
                          className="jk-btn !min-h-[32px] !px-2 !text-[11px]"
                        >
                          بستن آگهی
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void deletePost(post.id)}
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
