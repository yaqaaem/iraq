import React, { useEffect, useState } from 'react';
import { Check, Database, Download, HardDriveDownload, LayoutGrid, Moon, Palette, RefreshCw, Sun, Trash2, Type, Upload, WifiOff, XCircle } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { MiniLayoutThumb } from '../components/ThemeSwitcherMenu';
import { CITIES } from '../data/catalog';
import {
  downloadDevExportBundle,
  fetchDevExportStatus,
  type DevExportBundle,
  type DevExportStatus,
} from '../lib/devExport';
import {
  clearOfflinePack,
  downloadFullOfflinePack,
  getOfflinePackStatus,
  type OfflinePackStatus,
} from '../lib/offlinePack';
import { validateBackupPayload, type BackupValidationResult } from '../lib/storage';
import { formatFaNumber } from '../lib/text';
import {
  COLOR_PALETTES,
  FONT_FAMILIES,
  VISUAL_THEMES,
  getColorPaletteDefinition,
  normalizeColorPalette,
  normalizeFontFamily,
  normalizeVisualTheme,
} from '../lib/themeManager';
import type { AppUserState, CityId, LoadedDataset } from '../types/data';

interface SettingsPageProps {
  state: AppUserState;
  dataset: LoadedDataset;
  reloadingData: boolean;
  onReloadData: () => void;
  onUpdateState: (updater: (prev: AppUserState) => AppUserState) => void;
  onReplaceState: (next: AppUserState) => void;
  onClearAll: () => void;
  onBack: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  state,
  dataset,
  reloadingData,
  onReloadData,
  onUpdateState,
  onReplaceState,
  onClearAll,
  onBack,
}) => {
  const [importPreview, setImportPreview] = useState<BackupValidationResult | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [offlineStatus, setOfflineStatus] = useState<OfflinePackStatus | null>(null);
  const [downloadingPack, setDownloadingPack] = useState(false);
  const [packProgress, setPackProgress] = useState<{ done: number; total: number }>({ done: 0, total: 0 });
  const [devExportStatus, setDevExportStatus] = useState<DevExportStatus | null>(null);
  const [downloadingBundleKey, setDownloadingBundleKey] = useState<string | null>(null);

  useEffect(() => {
    void getOfflinePackStatus().then((st) => setOfflineStatus(st));
    let active = true;
    void fetchDevExportStatus().then((data) => {
      if (active && data) {
        setDevExportStatus(data);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleDownloadDevBundle = async (bundle: DevExportBundle) => {
    setDownloadingBundleKey(bundle.key);
    setStatusMessage('');
    try {
      const ok = await downloadDevExportBundle(bundle);
      if (ok) {
        setStatusMessage(`بسته «${bundle.downloadName}» با موفقیت دانلود شد.`);
      } else {
        setStatusMessage(`دانلود «${bundle.downloadName}» با خطا مواجه شد؛ لطفاً دوباره تلاش کنید.`);
      }
    } finally {
      setDownloadingBundleKey(null);
    }
  };

  const handleDownloadOfflinePack = async () => {
    setDownloadingPack(true);
    setStatusMessage('');
    try {
      const st = await downloadFullOfflinePack((done, total) => {
        setPackProgress({ done, total });
      });
      setOfflineStatus(st);
      setStatusMessage(
        `بسته آفلاین مرزی با موفقیت ذخیره شد (${formatFaNumber(st.dossierCount)} پرونده + ${formatFaNumber(st.dataFileCount)} فایل داده).`
      );
    } finally {
      setDownloadingPack(false);
    }
  };

  const handleClearOfflinePack = async () => {
    await clearOfflinePack();
    setOfflineStatus(null);
    setStatusMessage('حافظه بسته آفلاین مرزی پاک‌سازی شد.');
  };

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
        subtitle="ابزارهای محاسباتی، چک‌لیست‌ها، نشان‌شده‌ها و یادآورهای شخصی شما روی مرورگر دستگاه خودتان ذخیره می‌شوند. بخش‌های تعاملی جامعه (مثل آگهی و هم‌سفری) فقط در صورت ورود اختیاری با حساب کاربری در فضای ابری ذخیره می‌شوند."
        onBack={onBack}
      />

      {statusMessage && (
        <div
          role="status"
          className="jk-card anim-pop p-3.5 bg-[var(--mint)]/35 border-[var(--edge-strong)] text-sm font-bold text-[var(--ink)]"
        >
          {statusMessage}
        </div>
      )}

      {devExportStatus && (
        <section
          className="jk-card p-5 space-y-3 border-[var(--accent)]/40 bg-[var(--accent-soft)]/30"
          aria-label="دانلود مستقیم بسته‌های انتشار"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[15px] font-bold text-[var(--ink)] flex items-center gap-2">
                <Download className="size-4 text-[var(--accent)]" strokeWidth={1.85} aria-hidden="true" />
                <span>دانلود مستقیم بسته‌های انتشار روی هاست</span>
              </h3>
              <p className="text-[11.5px] text-[var(--ink-2)] mt-0.5">
                فقط در محیط پیش‌نمایش نمایش داده می‌شود (در سایت اصلی emam.my دیده نمی‌شود) — دریافت مستقیم آخرین بیلد ساخته‌شده بدون کش فایل‌منیجر.
              </p>
            </div>
            <span className="text-[11px] font-bold text-[var(--accent)] ltr-inline tabular-nums">
              v{devExportStatus.version} · build #{devExportStatus.buildNumber}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {devExportStatus.bundles.map((bundle) => {
              const sizeLabel =
                bundle.sizeBytes >= 1024 * 1024
                  ? `${(bundle.sizeBytes / 1024 / 1024).toFixed(2)} MB`
                  : `${Math.max(1, Math.round(bundle.sizeBytes / 1024))} KB`;
              const busy = downloadingBundleKey === bundle.key;
              return (
                <button
                  key={bundle.key}
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDownloadDevBundle(bundle)}
                  className="flex flex-col justify-between gap-2 rounded-[var(--r)] border border-[var(--edge)] bg-[var(--surface)] p-3 text-right hover:border-[var(--accent)] transition-colors cursor-pointer disabled:opacity-60"
                >
                  <div className="space-y-0.5">
                    <div className="text-[12.5px] font-bold text-[var(--ink)]">{bundle.labelFa}</div>
                    <div className="text-[11px] text-[var(--ink-3)]">{bundle.targetPathFa}</div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--line-soft)] text-[11px] font-bold text-[var(--accent)] w-full">
                    <span className="inline-flex items-center gap-1">
                      <Download className="size-3.5" aria-hidden="true" />
                      <span>{busy ? 'در حال دریافت...' : 'دانلود مستقیم'}</span>
                    </span>
                    <span className="ltr-inline tabular-nums text-[var(--ink-3)]">{sizeLabel}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* General preferences + 2-Part Theme Studio (Layout × Colors & Fonts) */}
      <section className="jk-card p-5 space-y-6">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[16px] font-bold text-[var(--ink)] flex items-center gap-2">
            <Palette className="size-4 text-[var(--accent)]" strokeWidth={1.75} aria-hidden="true" />
            <span>ظاهر سایت: لایوت، رنگ‌ها، فونت و شهر پیش‌فرض</span>
          </h3>
        </div>

        {(() => {
          const activeLayout = normalizeVisualTheme(state.visualTheme);
          const activePaletteId = normalizeColorPalette(state.colorPalette, activeLayout);
          const activeFontId = normalizeFontFamily(state.fontFamily, activeLayout);
          const activePaletteDef = getColorPaletteDefinition(activePaletteId);
          const activeSwatches = state.theme === 'dark' ? activePaletteDef.swatchesDark : activePaletteDef.swatchesLight;

          return (
            <>
              {/* Part 1: Layout & Arrangement */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-[var(--ink)]">
                  <LayoutGrid className="size-3.5 text-[var(--accent)]" strokeWidth={1.85} aria-hidden="true" />
                  <span>۱. لایوت و چینش صفحه</span>
                  <span className="text-[11px] font-normal text-[var(--ink-3)]">
                    (مستقل از رنگ و فونت)
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" role="radiogroup" aria-label="انتخاب لایوت و چینش صفحه">
                  {VISUAL_THEMES.map((item) => {
                    const selected = activeLayout === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() =>
                          onUpdateState((prev) => ({
                            ...prev,
                            visualTheme: item.id,
                            colorPalette: activePaletteId,
                            fontFamily: activeFontId,
                          }))
                        }
                        className={`rounded-[var(--r)] border p-3.5 text-right transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
                          selected
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'border-[var(--edge)] bg-[var(--surface)] hover:border-[var(--edge-strong)] hover:bg-[var(--paper-2)]'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <MiniLayoutThumb mode={item.layoutMode} swatches={activeSwatches} />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-[13.5px] font-bold text-[var(--ink)]">{item.nameFa}</span>
                              {selected && (
                                <Check className="size-4 text-[var(--accent)] shrink-0" strokeWidth={2.2} aria-hidden="true" />
                              )}
                            </div>
                            <p className="text-[11.5px] text-[var(--ink-2)] leading-relaxed">
                              {item.taglineFa}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 pt-2 border-t border-[var(--line-soft)] text-[11px] font-semibold text-[var(--ink-3)]">
                          <span>{item.navStyleFa}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.shapeStyleFa}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Part 2: Colors & Fonts */}
              <div className="space-y-4 pt-4 border-t border-[var(--line-soft)]">
                <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-[var(--ink)]">
                  <Palette className="size-3.5 text-[var(--accent)]" strokeWidth={1.85} aria-hidden="true" />
                  <span>۲. رنگ‌ها و فونت‌های فارسی</span>
                  <span className="text-[11px] font-normal text-[var(--ink-3)]">
                    (قابل ترکیب با هر ۳ لایوت)
                  </span>
                </div>

                {/* Color Palettes Grid */}
                <div className="space-y-2">
                  <span className="block jk-label">انتخاب پالت رنگی (۶ رنگ)</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5" role="radiogroup" aria-label="انتخاب پالت رنگی">
                    {COLOR_PALETTES.map((palette) => {
                      const selected = activePaletteId === palette.id;
                      const swatches = state.theme === 'dark' ? palette.swatchesDark : palette.swatchesLight;
                      return (
                        <button
                          key={palette.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => onUpdateState((prev) => ({ ...prev, colorPalette: palette.id }))}
                          className={`rounded-[var(--r)] border p-3 text-right transition-colors cursor-pointer flex items-center justify-between gap-2.5 ${
                            selected
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                              : 'border-[var(--edge)] bg-[var(--surface)] hover:border-[var(--edge-strong)] hover:bg-[var(--paper-2)]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[12.5px] font-bold text-[var(--ink)] truncate">
                                {palette.nameFa}
                              </span>
                              {selected && (
                                <Check className="size-3.5 text-[var(--accent)] shrink-0" strokeWidth={2.2} aria-hidden="true" />
                              )}
                            </div>
                            <p className="mt-0.5 text-[11px] text-[var(--ink-3)] truncate">{palette.taglineFa}</p>
                          </div>
                          <span className="inline-flex items-center gap-1 shrink-0" aria-hidden="true">
                            {swatches.map((hex, i) => (
                              <span
                                key={i}
                                className="size-4 rounded-full border border-black/15"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Font Families Grid */}
                <div className="space-y-2">
                  <span className="jk-label flex items-center gap-1.5">
                    <Type className="size-3.5 text-[var(--accent)]" strokeWidth={1.85} aria-hidden="true" />
                    <span>انتخاب فونت فارسی (۵ فونت)</span>
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5" role="radiogroup" aria-label="انتخاب فونت فارسی">
                    {FONT_FAMILIES.map((font) => {
                      const selected = activeFontId === font.id;
                      return (
                        <button
                          key={font.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => onUpdateState((prev) => ({ ...prev, fontFamily: font.id }))}
                          className={`rounded-[var(--r)] border p-3 text-right transition-colors cursor-pointer space-y-1.5 ${
                            selected
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                              : 'border-[var(--edge)] bg-[var(--surface)] hover:border-[var(--edge-strong)] hover:bg-[var(--paper-2)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="text-[13.5px] font-bold text-[var(--ink)]"
                              style={{
                                fontFamily: font.displayFontCss,
                                fontWeight: font.id === 'lalezar' ? 400 : 700,
                              }}
                            >
                              {font.nameFa}
                            </span>
                            {selected && (
                              <Check className="size-3.5 text-[var(--accent)] shrink-0" strokeWidth={2.2} aria-hidden="true" />
                            )}
                          </div>
                          <div className="text-[11px] text-[var(--ink-3)]">{font.taglineFa}</div>
                          <div
                            className="pt-1.5 border-t border-[var(--line-soft)] text-[11.5px] text-[var(--ink-2)] truncate"
                            style={{ fontFamily: font.bodyFontCss }}
                          >
                            {font.sampleFa}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          );
        })()}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[var(--line-soft)]">
          <div>
            <label htmlFor="set-city" className="block jk-label mb-1.5">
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
              className="jk-field w-full min-h-[42px] px-3 text-sm font-semibold cursor-pointer"
            >
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block jk-label mb-1.5">حالت نور صفحه</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onUpdateState((prev) => ({ ...prev, theme: 'light' }))}
                className={`jk-btn ${state.theme === 'light' ? 'jk-btn-primary' : ''}`}
              >
                <Sun className="size-4" strokeWidth={1.75} />
                <span>حالت روشن</span>
              </button>
              <button
                type="button"
                onClick={() => onUpdateState((prev) => ({ ...prev, theme: 'dark' }))}
                className={`jk-btn ${state.theme === 'dark' ? 'jk-btn-primary' : ''}`}
              >
                <Moon className="size-4" strokeWidth={1.75} />
                <span>حالت تاریک</span>
              </button>
            </div>
          </div>
        </div>

        {/* Fixture toggle */}
        <div className="pt-4 border-t border-[var(--line-soft)] flex items-start justify-between gap-4">
          <div>
            <div className="text-[14px] font-black text-[var(--ink)]">نمایش داده‌های آزمایشی (Fixtures)</div>
            <p className="text-[12.5px] text-[var(--ink-2)] mt-0.5 leading-relaxed">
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
              className="size-5 accent-[var(--ink)]"
            />
          </label>
        </div>
      </section>

      {/* Live Content Sync & Diagnostics */}
      <section className="jk-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[16px] font-black text-[var(--ink)] flex items-center gap-2">
              <Database className="size-4 text-[var(--accent)]" aria-hidden="true" />
              <span>به‌روزرسانی اطلاعات سامانه</span>
            </h3>
            <p className="text-[12.5px] text-[var(--ink-2)] mt-0.5">
              اگر تغییرات تازه‌ای در نرخ‌ها، راهنماها یا فهرست مراکز منتشر شده باشد، با دکمه زیر نسخه جدید را دریافت کنید.
            </p>
          </div>
          <button
            type="button"
            disabled={reloadingData}
            onClick={onReloadData}
            className="jk-btn jk-btn-primary !min-h-[40px] !text-xs shrink-0"
          >
            <RefreshCw
              className={`size-4 ${reloadingData ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{reloadingData ? 'در حال دریافت...' : 'به‌روزرسانی اطلاعات'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--line-soft)] text-xs text-[var(--ink-2)]">
          <span>
            وضعیت منابع بارگذاری‌شده:{' '}
            <strong className="text-[var(--ink)] tabular-nums">
              {formatFaNumber((dataset.fileHealth ?? []).filter((f) => f.ok).length)} از{' '}
              {formatFaNumber((dataset.fileHealth ?? []).length)}
            </strong>{' '}
            آماده
          </span>
          <a
            href="#/admin"
            className="font-bold text-[var(--accent)] hover:underline"
          >
            میز بازبینی محتوا و سلامت فنی (تحریریه) ←
          </a>
        </div>

        {dataset.fileHealth && dataset.fileHealth.some((f) => !f.ok) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs tabular-nums">
            {dataset.fileHealth
              .filter((f) => !f.ok)
              .map((fh) => (
                <div
                  key={fh.file}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-3 py-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <XCircle className="size-3.5 text-[var(--danger)] shrink-0" aria-hidden="true" />
                    <span className="font-bold text-[var(--ink)] truncate">{fh.file}</span>
                  </div>
                  <span className="text-[11px] text-[var(--danger)] shrink-0">
                    {fh.error || 'ناموفق'}
                  </span>
                </div>
              ))}
          </div>
        )}
      </section>

      {/* Zero-Signal Offline Pilgrim / Border Pack (v7.0) */}
      <section className="jk-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-[16px] font-black text-[var(--ink)] flex items-center gap-2">
              <WifiOff className="size-4 text-[var(--accent)]" aria-hidden="true" />
              <span>بسته آفلاین مرزی و زائر (بدون نیاز به اینترنت)</span>
            </h3>
            <p className="text-[12.5px] text-[var(--ink-2)] leading-relaxed">
              با یک کلیک، تمام ۷۳ پرونده مستند، واژه‌نامه و جملات عراقی، کدهای USSD اپراتورها، شماره‌های اضطراری و اوقات شرعی را برای استفاده در مرزها و مسیر بدون آنتن در حافظه مرورگر ذخیره کنید.
            </p>
          </div>
          <button
            type="button"
            disabled={downloadingPack}
            onClick={handleDownloadOfflinePack}
            className="jk-btn jk-btn-primary !min-h-[40px] !text-xs shrink-0"
          >
            <HardDriveDownload className="size-4" aria-hidden="true" />
            <span>
              {downloadingPack
                ? `در حال ذخیره (${formatFaNumber(packProgress.done)}/${formatFaNumber(packProgress.total)})`
                : offlineStatus
                ? 'به‌روزرسانی بسته آفلاین'
                : 'دانلود بسته کامل آفلاین'}
            </span>
          </button>
        </div>

        {downloadingPack && packProgress.total > 0 && (
          <div className="h-2 w-full rounded-full bg-[var(--paper-2)] overflow-hidden border border-[var(--edge)]">
            <div
              className="h-full bg-[var(--accent)] transition-[width] duration-150"
              style={{ width: `${Math.round((packProgress.done / packProgress.total) * 100)}%` }}
            />
          </div>
        )}

        {offlineStatus && (
          <div className="pt-2 border-t border-[var(--line-soft)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-2)]">
            <span>
              ذخیره‌شده روی دستگاه:{' '}
              <strong className="text-[var(--ink)] tabular-nums">
                {formatFaNumber(offlineStatus.dossierCount)} پرونده + {formatFaNumber(offlineStatus.dataFileCount)} بسته داده
              </strong>{' '}
              ({(offlineStatus.totalBytes / 1024).toFixed(0)} KB)
            </span>
            <button
              type="button"
              onClick={handleClearOfflinePack}
              className="font-bold text-[var(--danger)] hover:underline cursor-pointer"
            >
              پاک کردن حافظه آفلاین
            </button>
          </div>
        )}
      </section>

      {/* Backup & Restore */}
      <section className="jk-card p-5 space-y-4">
        <div>
          <h3 className="text-[16px] font-black text-[var(--ink)]">پشتیبان‌گیری و بازیابی نسخه‌دار (JSON)</h3>
          <p className="text-[12.5px] text-[var(--ink-2)] mt-0.5">
            پیش از جایگزینی فایل پشتیبان، ساختار فایل بررسی و خلاصه محتوای آن به شما نمایش داده می‌شود.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExportBackup}
            className="jk-btn jk-btn-primary"
          >
            <Download className="size-4" />
            <span>دریافت فایل پشتیبان JSON</span>
          </button>

          <label className="jk-btn">
            <Upload className="size-4" />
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
            className={`p-4 rounded-[var(--r)] border text-sm space-y-3 ${
              importPreview.valid
                ? 'border-[var(--edge-strong)] bg-[var(--mint)]/25'
                : 'border-[var(--danger)] bg-[var(--danger-soft)] text-[var(--danger)]'
            }`}
          >
            {!importPreview.valid ? (
              <p className="font-bold">{importPreview.error}</p>
            ) : (
              <>
                <div className="font-black">پیش‌نمایش فایل پشتیبان معتبر (نسخه ۱)</div>
                <ul className="text-[12.5px] space-y-1 font-medium">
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
                    className="jk-btn jk-btn-primary"
                  >
                    تایید و جایگزینی با داده‌های فعلی
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportPreview(null)}
                    className="jk-btn"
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
      <section className="jk-card p-5 space-y-3 border-[var(--danger)]/40">
        <h3 className="text-[16px] font-black text-[var(--danger)]">حذف داده‌های شخصی</h3>
        <p className="text-[12.5px] text-[var(--ink-2)]">
          با این کار تمام نشان‌شده‌ها، نرخ‌های دستی، چک‌لیست تازه‌وارد، بودجه، چک‌لیست خانه و یادآورهای محلی از این مرورگر پاک و به حالت پیش‌فرض برگردانده می‌شوند.
        </p>

        {!confirmClear ? (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="jk-btn !border-[var(--danger)] !text-[var(--danger)]"
          >
            <Trash2 className="size-4" />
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
              className="jk-btn !bg-[var(--danger)] !border-[var(--danger)] !text-white"
            >
              تایید نهایی حذف داده‌ها
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="jk-btn"
            >
              انصراف
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
