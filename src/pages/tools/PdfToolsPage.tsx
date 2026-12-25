import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  FileImage,
  FileText,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { PDFDocument, degrees } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PageHeader } from '../../components/PageHeader';
import { formatFaNumber } from '../../lib/text';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25MB safety cap on device

interface PdfToolsPageProps {
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onBack: () => void;
}

interface ImageQueueItem {
  id: string;
  file: File;
  previewUrl: string;
  rotation: 0 | 90 | 180 | 270;
}

interface RenderedPreviewPage {
  pageNum: number;
  dataUrl: string;
}

async function renderImageWithRotationToPngBytes(
  file: File,
  rotation: 0 | 90 | 180 | 270
): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('خواندن تصویر ناموفق بود.'));
      el.src = url;
    });

    const swap = rotation === 90 || rotation === 270;
    const canvas = document.createElement('canvas');
    canvas.width = swap ? img.naturalHeight : img.naturalWidth;
    canvas.height = swap ? img.naturalWidth : img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('مرورگر امکان پردازش تصویر را نداد.');

    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('تبدیل تصویر ناموفق بود.'))),
        'image/png'
      );
    });
    const buffer = await blob.arrayBuffer();
    return {
      bytes: new Uint8Array(buffer),
      width: canvas.width,
      height: canvas.height,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const PdfToolsPage: React.FC<PdfToolsPageProps> = ({
  isBookmarked,
  onToggleBookmark,
  onBack,
}) => {
  const [mode, setMode] = useState<'img2pdf' | 'pdf2img'>('img2pdf');

  // Mode 1: Images -> PDF
  const [images, setImages] = useState<ImageQueueItem[]>([]);
  const [imgError, setImgError] = useState('');
  const [buildingPdf, setBuildingPdf] = useState(false);

  // Mode 2: PDF -> Images
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pdfPageCount, setPdfPageCount] = useState(0);
  const [pdfPreviews, setPdfPreviews] = useState<RenderedPreviewPage[]>([]);
  const [rangeStart, setRangeStart] = useState('1');
  const [rangeEnd, setRangeEnd] = useState('1');
  const [exportFormat, setExportFormat] = useState<'image/png' | 'image/jpeg'>('image/png');
  const [pdfError, setPdfError] = useState('');
  const [pdfBusy, setPdfBusy] = useState(false);
  const [extractedPages, setExtractedPages] = useState<RenderedPreviewPage[]>([]);

  // Cleanup preview object URLs on unmount
  useEffect(() => {
    return () => {
      images.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, [images]);

  const handleAddImages = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImgError('');
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!files.length) return;

    const nextItems: ImageQueueItem[] = [];
    for (const file of files) {
      if (file.size > MAX_FILE_BYTES) {
        setImgError('حجم یکی از فایل‌ها بیش از ۲۵ مگابایت است و برای حفظ سرعت دستگاه رد شد.');
        continue;
      }
      if (!file.type.startsWith('image/')) {
        setImgError('فقط فایل‌های تصویری معتبر (JPG، PNG، WebP) پذیرفته می‌شوند.');
        continue;
      }
      nextItems.push({
        id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        rotation: 0,
      });
    }
    setImages((prev) => [...prev, ...nextItems]);
  };

  const moveImage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= images.length) return;
    setImages((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const rotateImage = (id: string) => {
    setImages((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, rotation: ((item.rotation + 90) % 360) as 0 | 90 | 180 | 270 }
          : item
      )
    );
  };

  const removeImage = (id: string) => {
    setImages((prev) => {
      const target = prev.find((x) => x.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((x) => x.id !== id);
    });
  };

  const handleBuildPdf = async () => {
    if (!images.length) return;
    setImgError('');
    setBuildingPdf(true);
    try {
      const doc = await PDFDocument.create();
      for (const item of images) {
        const rendered = await renderImageWithRotationToPngBytes(item.file, item.rotation);
        const embedded = await doc.embedPng(rendered.bytes);
        const page = doc.addPage([rendered.width, rendered.height]);
        page.drawImage(embedded, {
          x: 0,
          y: 0,
          width: rendered.width,
          height: rendered.height,
          rotate: degrees(0),
        });
      }
      const pdfBytes = await doc.save();
      const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'lesson-pages.pdf';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setImgError('ساخت فایل PDF ناموفق بود. از سالم بودن تصاویر ورودی مطمئن شوید.');
    } finally {
      setBuildingPdf(false);
    }
  };

  const handleLoadPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setPdfError('');
    setExtractedPages([]);
    setPdfPreviews([]);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > MAX_FILE_BYTES) {
      setPdfError('حجم فایل PDF بیش از ۲۵ مگابایت است و برای جلوگیری از کندی مرورگر بارگذاری نشد.');
      return;
    }

    setPdfBusy(true);
    try {
      const data = new Uint8Array(await file.arrayBuffer());
      const loadingTask = pdfjsLib.getDocument({ data });
      const loaded = await loadingTask.promise;
      setPdfDoc(loaded);
      setPdfPageCount(loaded.numPages);
      setRangeStart('1');
      setRangeEnd(String(loaded.numPages));

      // Render lightweight previews (up to first 12 pages so large books stay snappy)
      const previewLimit = Math.min(loaded.numPages, 12);
      const previews: RenderedPreviewPage[] = [];
      for (let p = 1; p <= previewLimit; p++) {
        const page = await loaded.getPage(p);
        const viewport = page.getViewport({ scale: 0.45 });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          await page.render({ canvasContext: ctx, viewport }).promise;
          previews.push({ pageNum: p, dataUrl: canvas.toDataURL('image/jpeg', 0.72) });
        }
      }
      setPdfPreviews(previews);
    } catch (err: unknown) {
      setPdfDoc(null);
      setPdfPageCount(0);
      const errName = err instanceof Error ? err.name : '';
      if (errName === 'PasswordException') {
        setPdfError('این فایل PDF رمزدار است و بدون برداشتن رمز قابل پردازش نیست.');
      } else {
        setPdfError('فایل انتخابی PDF معتبر نیست یا آسیب دیده است.');
      }
    } finally {
      setPdfBusy(false);
    }
  };

  const handleExtractRange = async () => {
    if (!pdfDoc) return;
    setPdfError('');
    const start = Math.max(1, parseInt(rangeStart, 10) || 1);
    const end = Math.min(pdfPageCount, parseInt(rangeEnd, 10) || pdfPageCount);
    if (start > end) {
      setPdfError('صفحه شروع نمی‌تواند بزرگ‌تر از صفحه پایان باشد.');
      return;
    }
    if (end - start + 1 > 20) {
      setPdfError('در هر نوبت حداکثر ۲۰ صفحه را انتخاب کنید تا حافظه مرورگر پر نشود.');
      return;
    }

    setPdfBusy(true);
    try {
      const outputs: RenderedPreviewPage[] = [];
      for (let p = start; p <= end; p++) {
        const page = await pdfDoc.getPage(p);
        const viewport = page.getViewport({ scale: 2.0 });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          await page.render({ canvasContext: ctx, viewport }).promise;
          outputs.push({
            pageNum: p,
            dataUrl: canvas.toDataURL(exportFormat, 0.92),
          });
        }
      }
      setExtractedPages(outputs);
    } catch {
      setPdfError('خطا در استخراج تصویر صفحات PDF رخ داد.');
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="تبدیل آفلاین PDF ↔ تصویر (ویژه جزوه، کتاب و درس)"
        subtitle="همه پردازش‌ها کاملاً روی دستگاه شما انجام می‌شود. هیچ فایل یا نام فایلی به سرور ارسال یا در تاریخچه مرورگر ذخیره نمی‌شود."
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setMode('img2pdf')}
          className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer ${
            mode === 'img2pdf'
              ? 'bg-[#0F5C5C] text-white dark:bg-[#2DD4BF] dark:text-[#0B1716]'
              : 'bg-white dark:bg-[#171B19] border border-[#E7E2D8] dark:border-[#262B29]'
          }`}
        >
          <FileImage className="w-4 h-4" />
          <span>عکس به PDF (مرتب‌سازی، چرخش، حذف)</span>
        </button>

        <button
          type="button"
          onClick={() => setMode('pdf2img')}
          className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer ${
            mode === 'pdf2img'
              ? 'bg-[#0F5C5C] text-white dark:bg-[#2DD4BF] dark:text-[#0B1716]'
              : 'bg-white dark:bg-[#171B19] border border-[#E7E2D8] dark:border-[#262B29]'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>PDF به تصویر (پیش‌نمایش و انتخاب بازه)</span>
        </button>
      </div>

      {/* MODE 1: Images to PDF */}
      {mode === 'img2pdf' && (
        <div className="rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="min-h-[44px] px-4 rounded-xl border border-dashed border-[#0F5C5C] dark:border-[#2DD4BF] text-[#0F5C5C] dark:text-[#2DD4BF] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer hover:bg-[#F0F7F6] dark:hover:bg-[#142624]">
              <span>انتخاب تصاویر صفحات جزوه</span>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handleAddImages}
                className="sr-only"
              />
            </label>

            {images.length > 0 && (
              <button
                type="button"
                disabled={buildingPdf}
                onClick={handleBuildPdf}
                className="min-h-[44px] px-5 rounded-xl bg-[#0F5C5C] text-white dark:bg-[#2DD4BF] dark:text-[#0B1716] text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>
                  {buildingPdf
                    ? 'در حال ساخت PDF...'
                    : `ساخت و دانلود PDF (${formatFaNumber(images.length)} صفحه)`}
                </span>
              </button>
            )}
          </div>

          {imgError && (
            <div role="alert" className="text-sm text-rose-700 dark:text-rose-400 font-medium">
              {imgError}
            </div>
          )}

          {images.length === 0 ? (
            <p className="text-sm text-[#57534E] dark:text-[#A8A29E] py-4">
              چند عکس از صفحات جزوه یا کتاب انتخاب کنید؛ می‌توانید ترتیب صفحات را عوض کنید، هر تصویر را ۹۰ درجه بچرخانید و یک فایل PDF واحد بسازید.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {images.map((item, idx) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-[#E7E2D8] dark:border-[#262B29] bg-[#FAF8F4] dark:bg-[#121614] p-3 space-y-3"
                >
                  <div className="aspect-[4/3] rounded-lg bg-white dark:bg-[#191E1C] overflow-hidden flex items-center justify-center">
                    <img
                      src={item.previewUrl}
                      alt={`صفحه ${idx + 1}`}
                      style={{ transform: `rotate(${item.rotation}deg)` }}
                      className="max-h-full max-w-full object-contain transition-transform"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-semibold tabular-nums">
                      صفحه {formatFaNumber(idx + 1)} ({formatFaNumber(item.rotation)}°)
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveImage(idx, -1)}
                        disabled={idx === 0}
                        aria-label="انتقال به صفحه قبل"
                        className="min-h-[40px] min-w-[40px] rounded-lg border border-[#DDD6C8] dark:border-[#2C3330] inline-flex items-center justify-center disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveImage(idx, 1)}
                        disabled={idx === images.length - 1}
                        aria-label="انتقال به صفحه بعد"
                        className="min-h-[40px] min-w-[40px] rounded-lg border border-[#DDD6C8] dark:border-[#2C3330] inline-flex items-center justify-center disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => rotateImage(item.id)}
                        aria-label="چرخش ۹۰ درجه"
                        className="min-h-[40px] min-w-[40px] rounded-lg border border-[#DDD6C8] dark:border-[#2C3330] inline-flex items-center justify-center cursor-pointer"
                      >
                        <RotateCw className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeImage(item.id)}
                        aria-label="حذف تصویر"
                        className="min-h-[40px] min-w-[40px] rounded-lg border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 inline-flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MODE 2: PDF to Images */}
      {mode === 'pdf2img' && (
        <div className="rounded-2xl border border-[#E7E2D8] dark:border-[#262B29] bg-white dark:bg-[#171B19] p-4 sm:p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="min-h-[44px] px-4 rounded-xl border border-dashed border-[#0F5C5C] dark:border-[#2DD4BF] text-[#0F5C5C] dark:text-[#2DD4BF] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer hover:bg-[#F0F7F6] dark:hover:bg-[#142624]">
              <span>انتخاب فایل PDF (حداکثر ۲۵ مگابایت)</span>
              <input
                type="file"
                accept="application/pdf"
                onChange={handleLoadPdf}
                className="sr-only"
              />
            </label>
            {pdfPageCount > 0 && (
              <span className="text-xs font-semibold text-[#57534E] dark:text-[#A8A29E] tabular-nums">
                تعداد کل صفحات: {formatFaNumber(pdfPageCount)} صفحه
              </span>
            )}
          </div>

          {pdfError && (
            <div role="alert" className="text-sm text-rose-700 dark:text-rose-400 font-medium">
              {pdfError}
            </div>
          )}

          {pdfBusy && <p className="text-sm text-[#0F5C5C] dark:text-[#2DD4BF]">در حال پردازش محلی صفحات...</p>}

          {pdfPageCount > 0 && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                <div>
                  <label htmlFor="p-start" className="block text-xs font-semibold mb-1.5">
                    از صفحه
                  </label>
                  <input
                    id="p-start"
                    type="number"
                    min={1}
                    max={pdfPageCount}
                    dir="ltr"
                    value={rangeStart}
                    onChange={(e) => setRangeStart(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="p-end" className="block text-xs font-semibold mb-1.5">
                    تا صفحه
                  </label>
                  <input
                    id="p-end"
                    type="number"
                    min={1}
                    max={pdfPageCount}
                    dir="ltr"
                    value={rangeEnd}
                    onChange={(e) => setRangeEnd(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="p-fmt" className="block text-xs font-semibold mb-1.5">
                    فرمت خروجی
                  </label>
                  <select
                    id="p-fmt"
                    value={exportFormat}
                    onChange={(e) => setExportFormat(e.target.value as 'image/png' | 'image/jpeg')}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-[#FAF8F4] dark:bg-[#121614] text-sm cursor-pointer"
                  >
                    <option value="image/png">PNG (کیفیت متن بالا)</option>
                    <option value="image/jpeg">JPEG (حجم کمتر)</option>
                  </select>
                </div>
                <button
                  type="button"
                  disabled={pdfBusy}
                  onClick={handleExtractRange}
                  className="min-h-[44px] px-4 rounded-xl bg-[#0F5C5C] text-white dark:bg-[#2DD4BF] dark:text-[#0B1716] text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  استخراج بازه انتخابی
                </button>
              </div>

              {/* Previews */}
              {pdfPreviews.length > 0 && (
                <div>
                  <h2 className="text-xs font-semibold text-[#57534E] dark:text-[#A8A29E] mb-2">
                    پیش‌نمایش صفحات (روی هر صفحه کلیک کنید تا به بازه انتخابی تنظیم شود)
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
                    {pdfPreviews.map((pv) => (
                      <button
                        key={pv.pageNum}
                        type="button"
                        onClick={() => {
                          setRangeStart(String(pv.pageNum));
                          setRangeEnd(String(pv.pageNum));
                        }}
                        className="p-2 rounded-xl border border-[#E7E2D8] dark:border-[#262B29] hover:border-[#0F5C5C] bg-[#FAF8F4] dark:bg-[#121614] text-center cursor-pointer"
                      >
                        <img
                          src={pv.dataUrl}
                          alt={`پیش‌نمایش صفحه ${pv.pageNum}`}
                          className="w-full aspect-[3/4] object-contain rounded"
                        />
                        <div className="mt-1 text-xs font-medium tabular-nums">
                          صفحه {formatFaNumber(pv.pageNum)}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* High-res extracted outputs */}
              {extractedPages.length > 0 && (
                <div className="pt-4 border-t border-[#E7E2D8] dark:border-[#262B29] space-y-3">
                  <h2 className="text-sm font-bold">تصاویر استخراج‌شده با کیفیت بالا</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {extractedPages.map((ep) => {
                      const ext = exportFormat === 'image/png' ? 'png' : 'jpg';
                      return (
                        <div
                          key={ep.pageNum}
                          className="rounded-xl border border-[#E7E2D8] dark:border-[#262B29] bg-[#FAF8F4] dark:bg-[#121614] p-3 space-y-2"
                        >
                          <img
                            src={ep.dataUrl}
                            alt={`خروجی صفحه ${ep.pageNum}`}
                            className="w-full rounded-lg border border-[#E7E2D8] dark:border-[#262B29]"
                          />
                          <a
                            href={ep.dataUrl}
                            download={`page-${ep.pageNum}.${ext}`}
                            className="min-h-[44px] w-full rounded-xl bg-[#0F5C5C] text-white dark:bg-[#2DD4BF] dark:text-[#0B1716] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                          >
                            <Download className="w-4 h-4" />
                            <span>دانلود تصویر صفحه {formatFaNumber(ep.pageNum)}</span>
                          </a>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
