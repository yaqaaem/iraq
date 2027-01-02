import React, { useState } from 'react';
import { Check, Clock, Copy, Eye, Flag, Lock, Send } from 'lucide-react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { formatFaNumber } from '../lib/text';

interface ProtectedContactProps {
  contact: string;
  label?: string;
}

/**
 * Protects phone numbers and Telegram/WhatsApp IDs from automated scraper bots
 * by masking the contact behind an explicit user click-to-reveal action.
 */
export const ProtectedContact: React.FC<ProtectedContactProps> = ({
  contact,
  label = 'مشاهده اطلاعات تماس',
}) => {
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!contact?.trim()) return null;

  if (!revealed) {
    return (
      <button
        type="button"
        onClick={() => setRevealed(true)}
        className="inline-flex items-center gap-1.5 rounded-md border border-[var(--edge)] bg-[var(--paper-2)] px-2.5 py-1 text-xs font-bold text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer transition-colors"
      >
        <Eye className="size-3.5" aria-hidden="true" />
        <span>{label}</span>
      </button>
    );
  }

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5 rounded-md border border-[var(--accent)]/40 bg-[var(--accent-soft)]/50 px-2.5 py-1 text-xs">
      <span className="font-mono font-bold text-[var(--ink)] ltr-inline select-all">
        {contact}
      </span>
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard?.writeText(contact).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
          });
        }}
        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-bold text-[var(--accent)] hover:bg-[var(--surface)] cursor-pointer"
        title="کپی اطلاعات تماس"
      >
        {copied ? <Check className="size-3 text-emerald-600" /> : <Copy className="size-3" />}
        <span>{copied ? 'کپی شد' : 'کپی'}</span>
      </button>
    </div>
  );
};

interface PostExpiryBadgeProps {
  createdAt?: { toDate?: () => Date; seconds?: number } | string | null;
  staleAfterDays?: number;
}

/**
 * Computes age of a community listing and highlights stale posts (>14 or >30 days).
 */
export const PostExpiryBadge: React.FC<PostExpiryBadgeProps> = ({
  createdAt,
  staleAfterDays = 21,
}) => {
  if (!createdAt) return null;
  let ms: number | null = null;
  if (typeof createdAt === 'string') {
    const parsed = Date.parse(createdAt);
    if (!Number.isNaN(parsed)) ms = parsed;
  } else if (typeof createdAt === 'object') {
    if (typeof createdAt.toDate === 'function') {
      ms = createdAt.toDate().getTime();
    } else if (typeof createdAt.seconds === 'number') {
      ms = createdAt.seconds * 1000;
    }
  }
  if (!ms) return null;
  const ageDays = Math.max(0, Math.floor((Date.now() - ms) / 86_400_000));
  if (ageDays < staleAfterDays) return null;

  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:text-amber-300">
      <Clock className="size-3" aria-hidden="true" />
      <span>ثبت‌شده {formatFaNumber(ageDays)} روز پیش (احتمال اتمام اعتبار)</span>
    </span>
  );
};

interface ReportPostButtonProps {
  board: 'classifieds' | 'ziyaratCarpools' | 'translators' | 'kindnessWall' | 'talabehPosts';
  postId: string;
  postTitle: string;
}

const REPORT_REASONS = [
  { id: 'expired', label: 'منقضی شده / واگذار شده' },
  { id: 'spam', label: 'تبلیغاتی یا اسپم' },
  { id: 'misleading', label: 'اطلاعات نادرست یا مشکوک' },
  { id: 'inappropriate', label: 'مغایر با شأن و قوانین جامعه' },
] as const;

export const ReportPostButton: React.FC<ReportPostButtonProps> = ({
  board,
  postId,
  postTitle,
}) => {
  const { user, isVerified, openAuthModal } = useAuth();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<(typeof REPORT_REASONS)[number]['id']>('expired');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isVerified) {
      openAuthModal();
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await addDoc(collection(db, 'communityReports'), {
        board,
        postId: postId.slice(0, 120),
        postTitle: postTitle.slice(0, 140),
        reason,
        details: details.trim().slice(0, 400),
        reporterUid: user.uid,
        status: 'open',
        createdAt: serverTimestamp(),
      });
      setDone(true);
      setOpen(false);
      setDetails('');
    } catch {
      setError('ثبت گزارش ناموفق بود؛ لطفاً دوباره تلاش کنید.');
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
        <Check className="size-3.5" />
        <span>گزارش بررسی ثبت شد</span>
      </span>
    );
  }

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={() => {
          if (!user || !isVerified) {
            openAuthModal();
            return;
          }
          setOpen((v) => !v);
        }}
        className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold text-[var(--ink-3)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer transition-colors"
        title="گزارش تخلف یا انقضای آگهی"
      >
        <Flag className="size-3" aria-hidden="true" />
        <span>گزارش</span>
      </button>

      {open && (
        <form
          onSubmit={handleSubmit}
          className="jk-card anim-pop absolute end-0 bottom-full mb-2 w-64 p-3 z-30 space-y-2.5 text-xs shadow-[var(--sh-xl)]"
        >
          <div className="flex items-center justify-between font-black text-[var(--ink)]">
            <span className="inline-flex items-center gap-1">
              <Lock className="size-3 text-[var(--accent)]" />
              گزارش به تیم نظارت
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer"
            >
              ×
            </button>
          </div>
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value as (typeof REPORT_REASONS)[number]['id'])}
            className="jk-field w-full min-h-[34px] px-2 text-xs"
          >
            {REPORT_REASONS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="توضیح کوتاه (اختیاری)..."
            maxLength={250}
            className="jk-field w-full min-h-[34px] px-2 text-xs"
          />
          {error && <p className="text-[11px] text-[var(--danger)]">{error}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="jk-btn jk-btn-primary w-full !min-h-[34px] !text-xs"
          >
            <Send className="size-3" />
            <span>{submitting ? 'در حال ارسال...' : 'ثبت گزارش'}</span>
          </button>
        </form>
      )}
    </div>
  );
};
