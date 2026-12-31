import React, { useState } from 'react';
import { CheckCircle2, KeyRound, LogIn, Mail, RefreshCw, ShieldCheck, UserPlus, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from './Toast';
import { CITIES } from '../data/catalog';
import type { CityId } from '../types/data';

export const AuthModal: React.FC<{ defaultCity: CityId }> = ({ defaultCity }) => {
  const {
    user,
    isVerified,
    authModalOpen,
    closeAuthModal,
    signInGoogle,
    signInEmail,
    signUpEmail,
    resendVerificationEmail,
    refreshUserStatus,
  } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [city, setCity] = useState<CityId>(defaultCity);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!authModalOpen) return null;

  const translateAuthError = (err: unknown): string => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err && typeof (err as { code?: unknown }).code === 'string'
        ? (err as { code: string }).code
        : '';
    const msg = `${code} ${err instanceof Error ? err.message : String(err)}`;

    if (msg.includes('unauthorized-domain')) {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'این دامنه';
      return `دامنه «${host}» هنوز در فهرست Authorized domains کنسول Firebase ثبت نشده است. در Firebase Console بخش Authentication → Settings → Authorized domains دامنه ${host} را اضافه کنید. (کد: auth/unauthorized-domain)`;
    }
    if (msg.includes('popup-blocked')) {
      return 'مرورگر پنجره ورود گوگل (Popup) را مسدود کرده است. اجازه بازشدن Popup را برای این سایت فعال کنید و دوباره بزنید.';
    }
    if (msg.includes('cancelled-popup-request') || msg.includes('popup-closed-by-user')) {
      return 'پنجره ورود گوگل بسته شد یا درخواست قبلی لغو گردید. دوباره تلاش کنید.';
    }
    if (msg.includes('network-request-failed')) {
      return 'ارتباط مرورگر با سرورهای احراز هویت گوگل/فایربیس برقرار نشد (احتمالاً محدودیت شبکه یا فیلترشکن). اتصال اینترنت را بررسی کنید.';
    }
    if (msg.includes('operation-not-allowed')) {
      return 'ورود با ایمیل و رمز عبور هنوز در کنسول Firebase فعال نشده است. لطفاً از «ورود سریع با گوگل» استفاده کنید یا ارائه‌دهنده Email/Password را در Firebase Console فعال نمایید.';
    }
    if (msg.includes('invalid-credential') || msg.includes('wrong-password') || msg.includes('user-not-found')) {
      return 'ایمیل یا رمز عبور نادرست است.';
    }
    if (msg.includes('email-already-in-use')) {
      return 'این ایمیل قبلاً ثبت شده است. از تب ورود استفاده کنید.';
    }
    if (msg.includes('weak-password')) {
      return 'رمز عبور باید حداقل ۶ کاراکتر باشد.';
    }
    if (msg.includes('too-many-requests')) {
      return 'تعداد تلاش‌های ورود بیش از حد مجاز بوده است. چند دقیقه صبر کنید و دوباره امتحان کنید.';
    }
    const codeMatch = msg.match(/auth\/[a-z0-9-]+/i);
    return codeMatch
      ? `خطا در ورود به حساب کاربری (${codeMatch[0]}). لطفاً اتصال شبکه و تنظیمات Firebase را بررسی کنید.`
      : 'خطا در ورود به حساب کاربری. لطفاً دوباره تلاش کنید.';
  };

  const handleGoogle = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await signInGoogle(city);
      showToast('با موفقیت وارد حساب عراقیار شدید');
    } catch (err) {
      setErrorMsg(translateAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!email.trim() || password.length < 6) {
      setErrorMsg('لطفاً ایمیل معتبر و رمز عبور حداقل ۶ کاراکتری وارد کنید.');
      return;
    }
    setBusy(true);
    try {
      if (tab === 'login') {
        await signInEmail(email, password);
        showToast('ورود با موفقیت انجام شد');
      } else {
        if (displayName.trim().length < 2) {
          setErrorMsg('لطفاً نام نمایشی (حداقل ۲ حرف) وارد کنید.');
          setBusy(false);
          return;
        }
        await signUpEmail(email, password, displayName, city);
        showToast('حساب ساخته شد! لینک تأیید به ایمیل شما ارسال گردید.');
      }
    } catch (err) {
      setErrorMsg(translateAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="حساب کاربری عراقیار"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4 anim-fade"
      onClick={closeAuthModal}
    >
      <div
        className="jk-card w-full max-w-md p-5 sm:p-6 space-y-4 bg-[var(--surface)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--line-soft)] pb-3">
          <div className="flex items-center gap-2.5">
            <span className="iy-icon-badge size-8">
              <KeyRound className="w-4 h-4" strokeWidth={1.75} />
            </span>
            <div>
              <h2 className="text-base font-black text-[var(--ink)]">حساب کاربری عراقیار</h2>
              <p className="text-[11px] text-[var(--ink-2)]">
                برای ثبت آگهی، هم‌سفری زیارت، مترجم و اعلامیه‌های طلاب
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="بستن"
            className="flex size-8 items-center justify-center rounded-md hover:bg-[var(--hover)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* If user is logged in but email not verified yet */}
        {user && !isVerified ? (
          <div className="space-y-3 rounded-[var(--r)] border border-amber-500/50 bg-amber-500/10 p-4 text-xs">
            <div className="font-black text-[var(--ink)]">تأیید ایمیل لازم است</div>
            <p className="text-[var(--ink-2)] leading-relaxed">
              یک لینک تأیید به ایمیل <strong dir="ltr">{user.email}</strong> ارسال شده است. پس از کلیک روی لینک داخل ایمیل، دکمه زیر را بزنید تا امکان ثبت پست در تابلوهای جامعه فعال شود.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  const ok = await refreshUserStatus();
                  if (ok) {
                    showToast('ایمیل شما تأیید شد! اکنون می‌توانید پست ثبت کنید.');
                    closeAuthModal();
                  } else {
                    showToast('هنوز تأیید ایمیل ثبت نشده است؛ صندوق ایمیل یا Spam را چک کنید.');
                  }
                }}
                className="jk-btn jk-btn-primary !min-h-[36px] !text-xs"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>بررسی مجدد تأیید</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  await resendVerificationEmail();
                  showToast('ایمیل تأیید مجدداً ارسال شد');
                }}
                className="jk-btn !min-h-[36px] !text-xs"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>ارسال دوباره ایمیل</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Google Sign-In (Primary, instant verified) */}
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogle}
              className="jk-btn jk-btn-gold w-full justify-center !min-h-[44px] !text-sm"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>ورود سریع و تأییدشده با حساب گوگل</span>
            </button>

            <div className="flex items-center gap-3 text-[11px] font-bold text-[var(--ink-3)]">
              <span className="h-px flex-1 bg-[var(--edge)]" />
              <span>یا با ایمیل و رمز عبور</span>
              <span className="h-px flex-1 bg-[var(--edge)]" />
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded-md border border-[var(--edge)] bg-[var(--paper-2)] p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setErrorMsg(null);
                }}
                className={`py-1.5 rounded cursor-pointer flex items-center justify-center gap-1.5 ${
                  tab === 'login' ? 'bg-[var(--ink)] text-[var(--paper)]' : 'text-[var(--ink-2)]'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>ورود</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('register');
                  setErrorMsg(null);
                }}
                className={`py-1.5 rounded cursor-pointer flex items-center justify-center gap-1.5 ${
                  tab === 'register' ? 'bg-[var(--ink)] text-[var(--paper)]' : 'text-[var(--ink-2)]'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>ساخت حساب جدید</span>
              </button>
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-3">
              {tab === 'register' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-extrabold mb-1">نام نمایشی</label>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="مثلاً سید محمد"
                      className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-extrabold mb-1">شهر محل سکونت</label>
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value as CityId)}
                      className="jk-field w-full min-h-[40px] px-2.5 text-xs font-bold"
                    >
                      {CITIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-extrabold mb-1">ایمیل</label>
                <input
                  type="email"
                  required
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold mb-1">رمز عبور</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="حداقل ۶ کاراکتر"
                  className="jk-field w-full min-h-[40px] px-3 text-xs font-bold"
                />
              </div>

              {errorMsg && (
                <div className="rounded-md border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-700 dark:text-rose-300">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="jk-btn jk-btn-primary w-full justify-center !min-h-[42px] !text-xs"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{tab === 'login' ? 'ورود با ایمیل' : 'ثبت‌نام و ارسال لینک تأیید'}</span>
              </button>
            </form>
          </>
        )}

        <p className="text-[11px] text-[var(--ink-3)] leading-relaxed">
          تمامی ابزارهای محاسباتی، تبدیل ارز، PDF و راهنماها همچنان بدون نیاز به حساب کاربری در دسترس هستند؛ حساب کاربری صرفاً برای ثبت پست در تابلوهای تعاملی جامعه است.
        </p>
      </div>
    </div>
  );
};
