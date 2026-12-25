import React, { useState } from 'react';
import { Download, Moon, Sun, Trash2, Upload } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { CITIES } from '../data/catalog';
import { validateBackupPayload, type BackupValidationResult } from '../lib/storage';
import { formatFaNumber } from '../lib/text';
import type { AppUserState, CityId } from '../types/data';

interface SettingsPageProps {
  state: AppUserState;
  onUpdateState: (updater: (prev: AppUserState) => AppUserState) => void;
  onReplaceState: (next: AppUserState) => void;
  onClearAll: () => void;
  onBack: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  state,
  onUpdateState,
  onReplaceState,
  onClearAll,
  onBack,
}) => {
  const [importPreview, setImportPreview] = useState<BackupValidationResult | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [confirmClear, setConfirmClear] = useState(false);

  const handleExportBackup = () => {
    const json = JSON.stringify(state, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `emam-my-backup-v${state.schemaVersion}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusMessage('فایل پشتیبان JSON با موفقیت دانلود شد.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setStatusMessage('');
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const result = validateBackupPayload(parsed);
      setImportPreview(result);
    } catch {
      setImportPreview({
        valid: false,
        error: 'فایل انتخابی JSON معتبر نیست و قابل خواندن نبود.',
      });
    }
  };

  const handleConfirmImport = () => {
    if (!importPreview?.valid || !importPreview.state) return;
    onReplaceState(importPreview.state);
    setImportPreview(null);
    setStatusMessage('بازیابی پشتیبان با موفقیت انجام و جایگزین شد.');
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        title="تنظیمات، پشتیبان‌گیری و حریم خصوصی"
        subtitle="همه تنظیمات، نشان‌شده‌ها، چک‌لیست‌ها و یادآورها تنها در مرورگر دستگاه شما ذخیره می‌شوند."
        onBack={onBack}
      />

      {statusMessage && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-sm font-medium text-emerald-900 dark:text-emerald-200"
        >
          {statusMessage}
        </div>
      )}

      {/* General preferences */}
      <section className="rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-4 sm:p-5 space-y-4">
        <h2 className="text-base font-bold">ظاهر و شهر پیش‌فرض</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-city" className="block text-xs font-semibold mb-1.5">
              شهر پیش‌فرض
            </label>
            <select
              id="set-city"
              value={state.city}
              onChange={(e) =>
                onUpdateState((prev) => ({
                  ...prev,
                  city: e.target.value as CityId,
                  newcomerProfile: { ...prev.newcomerProfile, city: e.target.value as CityId },
                }))
              }
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm cursor-pointer"
            >
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-semibold mb-1.5">پوسته نمایش</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onUpdateState((prev) => ({ ...prev, theme: 'light' }))}
                className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  state.theme === 'light'
                    ? 'bg-[#0F5C5C] text-white'
                    : 'border border-[#DDD6C8] dark:border-[#2C3330]'
                }`}
              >
                <Sun className="w-4 h-4" />
                <span>روشن گرم</span>
              </button>
              <button
                type="button"
                onClick={() => onUpdateState((prev) => ({ ...prev, theme: 'dark' }))}
                className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  state.theme === 'dark'
                    ? 'bg-[#2DD4BF] text-[#0B1716]'
                    : 'border border-[#DDD6C8] dark:border-[#2C3330]'
                }`}
              >
                <Moon className="w-4 h-4" />
                <span>حالت تاریک</span>
              </button>
            </div>
          </div>
        </div>

        {/* Fixture toggle */}
        <div className="pt-4 border-t border-[#F0ECE4] dark:border-[#232927] flex items-start justify-between gap-4">
          <div>
            <div className="text-sm font-semibold">نمایش داده‌های آزمایشی (Fixtures)</div>
            <p className="text-xs text-[#57534E] dark:text-[#A8A29E] mt-0.5">
              پیش‌فرض خاموش است. با روشن کردن این گزینه، نمونه آزمایشی دو تاریخ قمری متفاوت، تعطیلی تک‌کشوری، اطلاعیه منقضی و نرخ فرضی با نشان «آزمایشی» بارگذاری می‌شود.
            </p>
          </div>
          <label className="min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={state.useFixtures}
              onChange={(e) =>
                onUpdateState((prev) => ({ ...prev, useFixtures: e.target.checked }))
              }
              aria-label="فعال‌سازی داده‌های آزمایشی"
              className="w-5 h-5 accent-[#0F5C5C]"
            />
          </label>
        </div>
      </section>

      {/* Backup & Restore */}
      <section className="rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-4 sm:p-5 space-y-4">
        <div>
          <h2 className="text-base font-bold">پشتیبان‌گیری و بازیابی نسخه‌دار (JSON)</h2>
          <p className="text-xs text-[#57534E] dark:text-[#A8A29E] mt-0.5">
            پیش از جایگزینی فایل پشتیبان، ساختار فایل بررسی و خلاصه محتوای آن به شما نمایش داده می‌شود.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExportBackup}
            className="min-h-[44px] px-4 rounded-xl bg-[#0F5C5C] text-white dark:bg-[#2DD4BF] dark:text-[#0B1716] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>دریافت فایل پشتیبان JSON</span>
          </button>

          <label className="min-h-[44px] px-4 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer hover:border-[#0F5C5C]">
            <Upload className="w-4 h-4" />
            <span>انتخاب فایل برای بازیابی</span>
            <input
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="sr-only"
            />
          </label>
        </div>

        {importPreview && (
          <div
            className={`p-4 rounded-xl border text-sm space-y-3 ${
              importPreview.valid
                ? 'border-[#0F5C5C]/40 bg-[#F0F7F6] dark:bg-[#142624]'
                : 'border-rose-300 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
            }`}
          >
            {!importPreview.valid ? (
              <p className="font-medium">{importPreview.error}</p>
            ) : (
              <>
                <div className="font-bold">پیش‌نمایش فایل پشتیبان معتبر (نسخه ۱)</div>
                <ul className="text-xs space-y-1">
                  <li>شهر انتخابی: {importPreview.summary?.city}</li>
                  <li>
                    تعداد نشان‌شده‌ها: {formatFaNumber(importPreview.summary?.bookmarksCount ?? 0)}
                  </li>
                  <li>
                    کارهای انجام‌شده مسیر تازه‌وارد:{' '}
                    {formatFaNumber(importPreview.summary?.completedTasksCount ?? 0)}
                  </li>
                  <li>
                    تعداد یادآورهای گذرنامه/اقامت:{' '}
                    {formatFaNumber(importPreview.summary?.remindersCount ?? 0)}
                  </li>
                  <li>
                    نرخ دستی ذخیره شده:{' '}
                    {importPreview.summary?.hasManualRates ? 'بله' : 'خیر'}
                  </li>
                </ul>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleConfirmImport}
                    className="min-h-[44px] px-4 rounded-xl bg-[#0F5C5C] text-white dark:bg-[#2DD4BF] dark:text-[#0B1716] text-xs font-semibold cursor-pointer"
                  >
                    تایید و جایگزینی با داده‌های فعلی
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportPreview(null)}
                    className="min-h-[44px] px-4 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] text-xs font-medium cursor-pointer"
                  >
                    انصراف
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </section>

      {/* Clear Personal Data */}
      <section className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-[#171B19] p-4 sm:p-5 space-y-3">
        <h2 className="text-base font-bold text-rose-800 dark:text-rose-300">حذف داده‌های شخصی</h2>
        <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
          با این کار تمام نشان‌شده‌ها، نرخ‌های دستی، چک‌لیست تازه‌وارد، بودجه، چک‌لیست خانه و یادآورهای محلی از این مرورگر پاک و به حالت پیش‌فرض برگردانده می‌شوند.
        </p>

        {!confirmClear ? (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="min-h-[44px] px-4 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>پاک‌کردن همه داده‌های محلی</span>
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClearAll();
                setConfirmClear(false);
                setStatusMessage('تمامی داده‌های شخصی از مرورگر پاک شدند.');
              }}
              className="min-h-[44px] px-4 rounded-xl bg-rose-700 text-white text-xs font-semibold cursor-pointer"
            >
              تایید نهایی حذف داده‌ها
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="min-h-[44px] px-4 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] text-xs font-medium cursor-pointer"
            >
              انصراف
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
