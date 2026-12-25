import React from 'react';
import { KeyRound, Mail, Plus, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

interface CommunityAuthBannerProps {
  actionLabel: string;
  onOpenForm: () => void;
  formOpen: boolean;
}

export const CommunityAuthBanner: React.FC<CommunityAuthBannerProps> = ({
  actionLabel,
  onOpenForm,
  formOpen,
}) => {
  const { user, isVerified, openAuthModal } = useAuth();

  if (!user) {
    return (
      <div className="jk-card p-4 flex flex-wrap items-center justify-between gap-3 bg-[var(--yellow)]/20 border-2 border-[var(--edge-strong)]">
        <div className="space-y-0.5 text-xs">
          <div className="font-black text-[var(--ink)] text-sm">
            برای ثبت آگهی یا اعلامیه، وارد حساب کاربری شوید
          </div>
          <p className="text-[var(--ink-2)]">
            مشاهده همه آگهی‌ها آزاد است. برای جلوگیری از هرزنامه، ثبت پست با حساب گوگل یا ایمیل تأییدشده انجام می‌شود.
          </p>
        </div>
        <button
          type="button"
          onClick={openAuthModal}
          className="jk-btn jk-btn-primary !min-h-[40px] !text-xs shrink-0"
        >
          <KeyRound className="w-4 h-4" />
          <span>ورود / ساخت حساب</span>
        </button>
      </div>
    );
  }

  if (!isVerified) {
    return (
      <div className="jk-card p-4 flex flex-wrap items-center justify-between gap-3 border-2 border-amber-500/60 bg-amber-500/10">
        <div className="space-y-0.5 text-xs">
          <div className="font-black text-[var(--ink)] text-sm">ایمیل حساب شما هنوز تأیید نشده است</div>
          <p className="text-[var(--ink-2)]">
            لطفاً روی لینک تأیید ارسال‌شده به <strong dir="ltr">{user.email}</strong> کلیک کنید و سپس وضعیت تأیید را بررسی نمایید.
          </p>
        </div>
        <button
          type="button"
          onClick={openAuthModal}
          className="jk-btn jk-btn-gold !min-h-[38px] !text-xs shrink-0"
        >
          <Mail className="w-4 h-4" />
          <span>تأیید ایمیل</span>
        </button>
      </div>
    );
  }

  return (
    <div className="jk-card p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2 text-xs font-bold text-[var(--ink-2)]">
        <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
        <span>
          وارد شده با نام <strong className="text-[var(--ink)]">{user.displayName || user.email}</strong>
        </span>
      </div>
      <button
        type="button"
        onClick={onOpenForm}
        className="jk-btn jk-btn-gold !min-h-[38px] !text-xs shrink-0"
      >
        <Plus className="w-4 h-4" />
        <span>{formOpen ? 'بستن فرم ثبت' : actionLabel}</span>
      </button>
    </div>
  );
};
