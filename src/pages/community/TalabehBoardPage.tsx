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
import { CheckCircle2, ExternalLink, Loader2, ScrollText, Trash2 } from 'lucide-react';
import { CommunityAuthBanner } from '../../components/CommunityAuthBanner';
import { PageHeader } from '../../components/PageHeader';
import {
  PostExpiryBadge,
  ReportPostButton,
} from '../../components/CommunityPostSafeguards';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../contexts/AuthContext';
import { CITIES } from '../../data/catalog';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { isSafeHttpUrl } from '../../lib/text';
import type { CityId } from '../../types/data';

interface TalabehPostDoc {
  id: string;
  authorUid: string;
  authorName: string;
  category: 'lesson' | 'event' | 'research' | 'housing' | 'charity' | 'general';
  city: string;
  title: string;
  body: string;
  sourceUrl: string;
  status: 'active' | 'archived';
  createdAt?: Timestamp | null;
}

const POST_CATS: Record<TalabehPostDoc['category'], string> = {
  lesson: 'درس، مباحثه و تعطیلی',
  event: 'مراسم، نشست و همایش',
  research: 'پژوهش و فراخوان مقاله',
  housing: 'حجره و اسکان طلاب',
  charity: 'کارهای خیر و جهادی',
  general: 'اطلاعیه عمومی طلاب',
};

interface TalabehBoardPageProps {
  defaultCity: CityId;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onBack: () => void;
}

export const TalabehBoardPage: React.FC<TalabehBoardPageProps> = ({
  defaultCity,
  isBookmarked,
  onToggleBookmark,
  onBack,
}) => {
  const { user, isAdmin, isVerified } = useAuth();
  const { showToast } = useToast();

  const [posts, setPosts] = useState<TalabehPostDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [catFilter, setCatFilter] = useState<string>('all');

  // Form
  const [category, setCategory] = useState<TalabehPostDoc['category']>('lesson');
  const [city, setCity] = useState<string>(defaultCity);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');

  const loadPosts = useCallback(async () => {
    setLoading(true);
    try {
      const q = query(
        collection(db, 'talabehPosts'),
        where('status', 'in', ['active', 'archived']),
        limit(50)
      );
      const snap = await getDocs(q);
      const list: TalabehPostDoc[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...(d.data() as Omit<TalabehPostDoc, 'id'>) }));
      list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      setPosts(list);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'talabehPosts');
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
    if (title.trim().length < 4 || body.trim().length < 10) {
      showToast('لطفاً عنوان و متن کامل اعلامیه را وارد کنید');
      return;
    }
    const cleanUrl = sourceUrl.trim();
    if (cleanUrl && !isSafeHttpUrl(cleanUrl)) {
      showToast('پیوند منبع باید با https:// یا http:// آغاز شود');
      return;
    }

    setSubmitting(true);
    try {
      await addDoc(collection(db, 'talabehPosts'), {
        authorUid: user.uid,
        authorName: (user.displayName || user.email?.split('@')[0] || 'طلبه نجف').slice(0, 80),
        category,
        city: city.trim().slice(0, 60),
        title: title.trim().slice(0, 160),
        body: body.trim().slice(0, 1500),
        sourceUrl: cleanUrl.slice(0, 300),
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast('اعلامیه شما با موفقیت منتشر شد');
      setTitle('');
      setBody('');
      setSourceUrl('');
      setFormOpen(false);
      await loadPosts();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, 'talabehPosts');
      } catch {
        showToast('خطا در انتشار اعلامیه');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const archivePost = async (id: string) => {
    try {
      await updateDoc(doc(db, 'talabehPosts', id), {
        status: 'archived',
        updatedAt: serverTimestamp(),
      });
      await loadPosts();
      showToast('اعلامیه بایگانی شد');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `talabehPosts/${id}`);
      } catch {
        showToast('امکان بایگانی نیست');
      }
    }
  };

  const deletePost = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'talabehPosts', id));
      setPosts((prev) => prev.filter((p) => p.id !== id));
      showToast('اعلامیه حذف شد');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `talabehPosts/${id}`);
      } catch {
        showToast('امکان حذف نیست');
      }
    }
  };

  const filtered = posts.filter((p) => catFilter === 'all' || p.category === catFilter);

  return (
    <div className="space-y-5">
      <PageHeader
        title="سامانه اعلامیه‌های طلاب (با حساب کاربری و ایمیل)"
        subtitle="ثبت و مشاهده اعلامیه‌های کاربران درباره درس، مباحثه، نشست و اسکان؛ انتشار با حساب کاربری به معنای تأیید رسمی استاد یا مدرسه نیست. منبع و زمان را بررسی کنید."
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      <CommunityAuthBanner
        actionLabel="ثبت اعلامیه جدید طلاب"
        onOpenForm={() => setFormOpen((v) => !v)}
        formOpen={formOpen}
      />

      {formOpen && user && isVerified && (
        <form onSubmit={handleSubmit} className="jk-card p-5 space-y-4 anim-fade">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-extrabold mb-1">موضوع اعلامیه</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TalabehPostDoc['category'])}
                className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
              >
                {Object.entries(POST_CATS).map(([k, v]) => (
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
            <label className="block text-xs font-extrabold mb-1">عنوان اعلامیه</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثلاً تشکیل حلقه مباحثه کفایة الاصول در مدرسه..."
              className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold mb-1">متن کامل اعلامیه (زمان، مکان و راه ارتباطی)</label>
            <textarea
              rows={4}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="جزئیات کامل جلسه، نام استاد یا مسئول و روش ثبت‌نام یا هماهنگی..."
              className="jk-field w-full p-3 text-xs font-medium"
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold mb-1">پیوند منبع یا کانال رسمی (اختیاری)</label>
            <input
              type="url"
              dir="ltr"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://t.me/..."
              className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
            />
          </div>

          <button type="submit" disabled={submitting} className="jk-btn jk-btn-primary !min-h-[42px] !text-xs">
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            <span>انتشار اعلامیه</span>
          </button>
        </form>
      )}

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setCatFilter('all')}
          className={`jk-chip !text-xs ${catFilter === 'all' ? 'jk-chip-on' : ''}`}
        >
          همه اعلامیه‌ها
        </button>
        {Object.entries(POST_CATS).map(([k, v]) => (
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

      {loading ? (
        <div className="jk-card p-8 flex items-center justify-center gap-2 text-xs font-bold text-[var(--ink-2)]">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>در حال بارگذاری اعلامیه‌های طلاب...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="jk-card p-8 text-center text-xs font-bold text-[var(--ink-2)]">
          هنوز اعلامیه‌ای ثبت نشده است. با ورود به حساب کاربری (گوگل یا ایمیل) اولین اعلامیه را منتشر کنید.
        </div>
      ) : (
        <div className="space-y-3.5">
          {filtered.map((post) => {
            const isMine = user?.uid === post.authorUid || isAdmin;
            return (
              <article
                key={post.id}
                className={`jk-card p-5 space-y-3 ${post.status === 'archived' ? 'opacity-60' : ''}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-[var(--accent-soft)] border border-[var(--edge)] px-2 py-0.5 text-[10.5px] font-extrabold text-[var(--accent)]">
                        {POST_CATS[post.category]}
                      </span>
                      <span className="rounded border border-[var(--edge)] bg-[var(--paper-2)] px-2 py-0.5 text-[10.5px] font-bold">
                        {post.city}
                      </span>
                      {post.status === 'archived' && (
                        <span className="rounded bg-[var(--paper-2)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--ink-3)]">
                          بایگانی‌شده
                        </span>
                      )}
                      <PostExpiryBadge createdAt={post.createdAt} staleAfterDays={30} />
                    </div>
                    <h3 className="text-base font-black text-[var(--ink)]">{post.title}</h3>
                  </div>
                  <ScrollText className="w-4 h-4 text-[var(--ink-3)] shrink-0" />
                </div>

                <p className="text-xs sm:text-[13px] text-[var(--ink-2)] leading-7 whitespace-pre-line">
                  {post.body}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--line-soft)]">
                  <div className="flex flex-wrap items-center gap-3 text-[11.5px] font-bold text-[var(--ink-3)]">
                    <span>منتشرکننده: {post.authorName}</span>
                    {post.sourceUrl && isSafeHttpUrl(post.sourceUrl) && (
                      <a
                        href={post.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[var(--ink)] hover:underline"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>مشاهده پیوند منبع</span>
                      </a>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!isMine && (
                      <ReportPostButton board="talabehPosts" postId={post.id} postTitle={post.title} />
                    )}
                    {isMine && (
                      <div className="flex items-center gap-1.5">
                        {post.status === 'active' && (
                          <button
                            type="button"
                            onClick={() => void archivePost(post.id)}
                            className="jk-btn !min-h-[32px] !px-2 !text-[11px]"
                          >
                            بایگانی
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
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
