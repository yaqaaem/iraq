import React, { useEffect, useState } from 'react';
import {
  Download,
  Eye,
  EyeOff,
  FileImage,
  KeyRound,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import {
  clearEncryptedVaultDb,
  decryptVaultItems,
  encryptVaultItems,
  isValidEncryptedVaultBlob,
  loadEncryptedVaultFromDb,
  saveEncryptedVaultToDb,
  type EncryptedVaultBlob,
  type VaultItem,
} from '../lib/vaultCrypto';
import { formatFaNumber } from '../lib/text';

interface VaultPageProps {
  onBack: () => void;
}

const CATEGORY_LABELS: Record<VaultItem['category'], string> = {
  passport: 'گذرنامه و ویزا',
  residency: 'اقامت و بطاقة السكن',
  hawza: 'مدارک حوزوی / تحصیلی',
  bank: 'حساب بانکی و مالی',
  medical: 'نسخه و مدارک پزشکی',
  other: 'سایر اسناد شخصی',
};

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('خواندن فایل تصویر ناموفق بود.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('تصویر انتخابی معتبر نیست.'));
      img.onload = () => {
        const maxDim = 1100;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const scale = maxDim / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('بوم فشرده‌سازی در دسترس نیست.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const VaultPage: React.FC<VaultPageProps> = ({ onBack }) => {
  const [storedBlob, setStoredBlob] = useState<EncryptedVaultBlob | null>(null);
  const [loadingInit, setLoadingInit] = useState(true);
  const [unlocked, setUnlocked] = useState(false);
  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [activeKeyPass, setActiveKeyPass] = useState('');
  const [items, setItems] = useState<VaultItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  // Add item form
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<VaultItem['category']>('passport');
  const [documentNumber, setDocumentNumber] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [note, setNote] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string>('');
  const [previewItem, setPreviewItem] = useState<VaultItem | null>(null);

  useEffect(() => {
    let active = true;
    void loadEncryptedVaultFromDb().then((blob) => {
      if (active) {
        setStoredBlob(blob);
        setLoadingInit(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const persistEncrypted = async (nextItems: VaultItem[], pass: string) => {
    const encrypted = await encryptVaultItems(nextItems, pass);
    await saveEncryptedVaultToDb(encrypted);
    setStoredBlob(encrypted);
    setItems(nextItems);
  };

  const handleCreateVault = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    if (passphrase.length < 6) {
      setErrorMsg('رمز گاوصندوق باید حداقل ۶ کاراکتر باشد.');
      return;
    }
    if (passphrase !== confirmPassphrase) {
      setErrorMsg('تکرار رمز عبور مطابقت ندارد.');
      return;
    }
    setBusy(true);
    try {
      await persistEncrypted([], passphrase);
      setActiveKeyPass(passphrase);
      setUnlocked(true);
      setPassphrase('');
      setConfirmPassphrase('');
      setStatusMsg('گاوصندوق رمزنگاری‌شده با استاندارد AES-256-GCM ساخته شد.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ایجاد گاوصندوق.');
    } finally {
      setBusy(false);
    }
  };

  const handleUnlockVault = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storedBlob) return;
    setErrorMsg('');
    setStatusMsg('');
    setBusy(true);
    try {
      const decrypted = await decryptVaultItems(storedBlob, passphrase);
      setItems(decrypted);
      setActiveKeyPass(passphrase);
      setUnlocked(true);
      setPassphrase('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'رمز عبور اشتباه است.');
    } finally {
      setBusy(false);
    }
  };

  const handleLock = () => {
    setUnlocked(false);
    setActiveKeyPass('');
    setItems([]);
    setPreviewItem(null);
    setStatusMsg('گاوصندوق قفل شد و کلید از حافظه پاک گردید.');
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('عنوان مدرک را وارد کنید.');
      return;
    }
    setErrorMsg('');
    setBusy(true);
    try {
      const newItem: VaultItem = {
        id: `v-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: title.trim(),
        category,
        documentNumber: documentNumber.trim() || undefined,
        expiryDate: expiryDate.trim() || undefined,
        note: note.trim(),
        imageDataUrl: imageDataUrl || undefined,
        updatedAt: new Date().toISOString(),
      };
      await persistEncrypted([newItem, ...items], activeKeyPass);
      setTitle('');
      setDocumentNumber('');
      setExpiryDate('');
      setNote('');
      setImageDataUrl('');
      setStatusMsg('مدرک با رمزنگاری کامل روی همین دستگاه ذخیره شد.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ذخیره مدرک ناموفق بود.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteItem = async (id: string) => {
    setBusy(true);
    try {
      const next = items.filter((item) => item.id !== id);
      await persistEncrypted(next, activeKeyPass);
      if (previewItem?.id === id) setPreviewItem(null);
      setStatusMsg('مدرک حذف شد.');
    } finally {
      setBusy(false);
    }
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    try {
      const compressed = await compressImageToDataUrl(file);
      setImageDataUrl(compressed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'فشرده‌سازی تصویر ناموفق بود.');
    }
  };

  const handleExportEncryptedFile = () => {
    if (!storedBlob) return;
    const blob = new Blob([JSON.stringify(storedBlob, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `iraqyar-vault-${new Date().toISOString().slice(0, 10)}.iraqyar-vault`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusMsg('فایل پشتیبان رمزنگاری‌شده دانلود شد (فقط با رمز شما قابل بازگشایی است).');
  };

  const handleImportEncryptedFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    try {
      const parsed = JSON.parse(await file.text());
      if (!isValidEncryptedVaultBlob(parsed)) {
        setErrorMsg('فایل انتخابی ساختار معتبر گاوصندوق عراقیار ندارد.');
        return;
      }
      await saveEncryptedVaultToDb(parsed);
      setStoredBlob(parsed);
      setUnlocked(false);
      setActiveKeyPass('');
      setItems([]);
      setStatusMsg('فایل رمزنگاری‌شده بارگذاری شد؛ اکنون رمز عبور آن را برای بازگشایی وارد کنید.');
    } catch {
      setErrorMsg('خواندن فایل پشتیبان ناموفق بود.');
    }
  };

  const handleResetVault = async () => {
    await clearEncryptedVaultDb();
    setStoredBlob(null);
    setUnlocked(false);
    setActiveKeyPass('');
    setItems([]);
    setStatusMsg('گاوصندوق از این مرورگر به‌طور کامل حذف شد.');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="گاوصندوق رمزنگاری‌شده مدارک (آفلاین)"
        subtitle="تصویر گذرنامه، کارت اقامت، اجاره‌نامه و یادداشت‌های حساس شما با رمزنگاری AES-256-GCM فقط روی همین دستگاه ذخیره می‌شوند و هرگز به هیچ سروری ارسال نمی‌گردند."
        onBack={onBack}
      />

      {/* Privacy assurance strip */}
      <div className="jk-card p-4 flex flex-wrap items-center justify-between gap-3 bg-[var(--accent-soft)]/50 border-[var(--accent)]/30">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="size-5 text-[var(--accent)] shrink-0 mt-0.5" />
          <div className="text-xs sm:text-[13px] text-[var(--ink-2)] leading-relaxed">
            <strong className="text-[var(--ink)]">معماری دانش-صفر (Zero-Knowledge):</strong> کلید رمزنگاری فقط از رمز عبور شما ساخته می‌شود و قابل بازیابی توسط سرور نیست. رمز خود را به خاطر بسپارید و از فایل رمزنگاری‌شده نسخه پشتیبان بگیرید.
          </div>
        </div>
        {unlocked && (
          <button
            type="button"
            onClick={handleLock}
            className="jk-btn !min-h-[38px] !px-3.5 !text-xs !border-[var(--danger)]/50 !text-[var(--danger)] shrink-0"
          >
            <Lock className="size-3.5" />
            <span>قفل فوری گاوصندوق</span>
          </button>
        )}
      </div>

      {errorMsg && (
        <div role="alert" className="jk-card p-3.5 border-[var(--danger)] bg-[var(--danger-soft)] text-xs sm:text-sm font-bold text-[var(--danger)]">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div role="status" className="jk-card p-3.5 border-[var(--edge-strong)] bg-[var(--mint)]/30 text-xs sm:text-sm font-bold text-[var(--ink)]">
          {statusMsg}
        </div>
      )}

      {loadingInit ? (
        <div className="jk-card p-8 text-center text-sm font-bold text-[var(--ink-3)]">
          در حال بررسی وضعیت گاوصندوق محلی...
        </div>
      ) : !unlocked ? (
        <section className="jk-card p-5 sm:p-6 max-w-xl space-y-5">
          <div className="flex items-center gap-2.5">
            <span className="iy-icon-badge size-10">
              <KeyRound className="size-5" />
            </span>
            <div>
              <h2 className="text-base font-black text-[var(--ink)]">
                {storedBlob ? 'بازگشایی گاوصندوق مدارک' : 'ساخت گاوصندوق شخصی جدید'}
              </h2>
              <p className="text-xs text-[var(--ink-3)]">
                {storedBlob
                  ? 'رمز عبور اختصاصی خود را وارد کنید تا مدارک رمزگشایی شوند.'
                  : 'یک رمز عبور قوی (حداقل ۶ کاراکتر) انتخاب کنید.'}
              </p>
            </div>
          </div>

          <form onSubmit={storedBlob ? handleUnlockVault : handleCreateVault} className="space-y-4">
            <div>
              <label htmlFor="vault-pass" className="block jk-label mb-1.5">
                رمز عبور گاوصندوق
              </label>
              <div className="relative">
                <input
                  id="vault-pass"
                  type={showPass ? 'text' : 'password'}
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  placeholder="حداقل ۶ کاراکتر..."
                  autoComplete={storedBlob ? 'current-password' : 'new-password'}
                  className="jk-field w-full min-h-[44px] px-3 pe-10 text-sm font-semibold"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'مخفی کردن رمز' : 'نمایش رمز'}
                  className="absolute end-2 top-1/2 -translate-y-1/2 p-1.5 text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer"
                >
                  {showPass ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            {!storedBlob && (
              <div>
                <label htmlFor="vault-pass-confirm" className="block jk-label mb-1.5">
                  تکرار رمز عبور
                </label>
                <input
                  id="vault-pass-confirm"
                  type={showPass ? 'text' : 'password'}
                  value={confirmPassphrase}
                  onChange={(e) => setConfirmPassphrase(e.target.value)}
                  placeholder="رمز را دوباره وارد کنید..."
                  autoComplete="new-password"
                  className="jk-field w-full min-h-[44px] px-3 text-sm font-semibold"
                  required
                />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button type="submit" disabled={busy} className="jk-btn jk-btn-primary">
                <Unlock className="size-4" />
                <span>{busy ? 'در حال پردازش...' : storedBlob ? 'بازگشایی امن' : 'ایجاد گاوصندوق'}</span>
              </button>

              <label className="jk-btn cursor-pointer">
                <Upload className="size-4" />
                <span>بازیابی از فایل رمزنگاری‌شده</span>
                <input
                  type="file"
                  accept=".iraqyar-vault,application/json"
                  onChange={handleImportEncryptedFile}
                  className="sr-only"
                />
              </label>
            </div>
          </form>

          {storedBlob && (
            <div className="pt-3 border-t border-[var(--line-soft)] flex items-center justify-between text-xs text-[var(--ink-3)]">
              <span>رمز را فراموش کرده‌اید؟ می‌توانید گاوصندوق را ریست کنید.</span>
              <button
                type="button"
                onClick={handleResetVault}
                className="font-bold text-[var(--danger)] hover:underline cursor-pointer"
              >
                حذف گاوصندوق فعلی
              </button>
            </div>
          )}
        </section>
      ) : (
        <div className="space-y-6">
          {/* Add new encrypted record */}
          <section className="jk-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-black text-[var(--ink)] flex items-center gap-2">
                <Plus className="size-4 text-[var(--accent)]" />
                <span>افزودن مدرک یا یادداشت محرمانه جدید</span>
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportEncryptedFile}
                  className="jk-btn !min-h-[36px] !px-3 !text-xs"
                >
                  <Download className="size-3.5" />
                  <span>پشتیبان رمزنگاری‌شده (.iraqyar-vault)</span>
                </button>
              </div>
            </div>

            <form onSubmit={handleAddItem} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="v-title" className="block jk-label mb-1">عنوان مدرک</label>
                <input
                  id="v-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثلاً: گذرنامه سرپرست / کارت اقامت نجف"
                  className="jk-field w-full min-h-[42px] px-3 text-sm"
                  required
                />
              </div>

              <div>
                <label htmlFor="v-cat" className="block jk-label mb-1">دسته‌بندی</label>
                <select
                  id="v-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as VaultItem['category'])}
                  className="jk-field w-full min-h-[42px] px-3 text-sm font-semibold"
                >
                  {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="v-num" className="block jk-label mb-1">شماره مدرک / شناسه (اختیاری)</label>
                <input
                  id="v-num"
                  type="text"
                  value={documentNumber}
                  onChange={(e) => setDocumentNumber(e.target.value)}
                  placeholder="مثلاً شماره گذرنامه یا کد حوزوی"
                  className="jk-field w-full min-h-[42px] px-3 text-sm ltr-inline"
                />
              </div>

              <div>
                <label htmlFor="v-exp" className="block jk-label mb-1">تاریخ انقضا (میلادی، اختیاری)</label>
                <input
                  id="v-exp"
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="jk-field w-full min-h-[42px] px-3 text-sm ltr-inline"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="v-note" className="block jk-label mb-1">یادداشت یا جزئیات تکمیلی</label>
                <textarea
                  id="v-note"
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="توضیحات، شماره تماس کفیل، یا محل نگهداری اصل مدرک..."
                  className="jk-field w-full p-3 text-sm"
                />
              </div>

              <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3">
                <label className="jk-btn cursor-pointer !text-xs">
                  <FileImage className="size-4" />
                  <span>{imageDataUrl ? 'تصویر پیوست شد (تغییر)' : 'پیوست عکس/اسکن مدرک (فشرده‌سازی خودکار)'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImagePick}
                    className="sr-only"
                  />
                </label>

                <button type="submit" disabled={busy} className="jk-btn jk-btn-primary">
                  <ShieldCheck className="size-4" />
                  <span>{busy ? 'در حال رمزنگاری...' : 'ذخیره رمزنگاری‌شده'}</span>
                </button>
              </div>
            </form>
          </section>

          {/* Stored encrypted items */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-[var(--ink)]">
                مدارک ذخیره‌شده در گاوصندوق ({formatFaNumber(items.length)})
              </h3>
            </div>

            {items.length === 0 ? (
              <div className="jk-card p-8 text-center text-sm text-[var(--ink-3)]">
                هنوز مدرکی ثبت نکرده‌اید. اولین مدرک یا تصویر اسکن را از فرم بالا اضافه کنید.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {items.map((item) => (
                  <div key={item.id} className="jk-card p-4 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--accent)]">
                          {CATEGORY_LABELS[item.category]}
                        </span>
                        {item.expiryDate && (
                          <span className="text-[11px] font-mono font-bold text-[var(--ink-3)]">
                            انقضا: {item.expiryDate}
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-black text-[var(--ink)]">{item.title}</h4>
                      {item.documentNumber && (
                        <div className="text-xs font-mono font-bold text-[var(--ink-2)] ltr-inline">
                          {item.documentNumber}
                        </div>
                      )}
                      {item.note && (
                        <p className="text-xs text-[var(--ink-2)] leading-relaxed">{item.note}</p>
                      )}
                    </div>

                    {item.imageDataUrl && (
                      <button
                        type="button"
                        onClick={() => setPreviewItem(item)}
                        className="rounded-lg border border-[var(--edge)] overflow-hidden bg-[var(--paper-2)] cursor-pointer hover:opacity-90"
                      >
                        <img
                          src={item.imageDataUrl}
                          alt={item.title}
                          className="w-full h-36 object-cover"
                        />
                      </button>
                    )}

                    <div className="pt-2 border-t border-[var(--line-soft)] flex items-center justify-between text-xs">
                      <span className="text-[11px] text-[var(--ink-3)]">رمزنگاری محلی AES-256</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(item.id)}
                        className="inline-flex items-center gap-1 font-bold text-[var(--danger)] hover:underline cursor-pointer"
                      >
                        <Trash2 className="size-3.5" />
                        <span>حذف</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Fullscreen Image Lightbox */}
      {previewItem?.imageDataUrl && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setPreviewItem(null)}
        >
          <div className="max-w-3xl w-full bg-[var(--surface)] rounded-xl overflow-hidden p-3 space-y-2" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-1">
              <strong className="text-sm text-[var(--ink)]">{previewItem.title}</strong>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="jk-btn !min-h-[32px] !px-2.5 !text-xs"
              >
                بستن
              </button>
            </div>
            <img
              src={previewItem.imageDataUrl}
              alt={previewItem.title}
              className="w-full max-h-[75vh] object-contain rounded-lg bg-black/10"
            />
          </div>
        </div>
      )}
    </div>
  );
};
