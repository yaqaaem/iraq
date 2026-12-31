import React, { useEffect, useRef, useState } from 'react';
import { Download, Image as ImageIcon, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import { formatFaNumber } from '../../lib/text';

interface DocWatermarkPageProps {
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onBack: () => void;
}

const STAMP_PRESETS = [
  'فقط جهت ارائه به دفتر املاک — للاستخدام العقاري فقط',
  'فقط جهت ثبت‌نام مدرسه — لتسجيل المدرسة فقط',
  'فقط جهت اداره اقامت — لمديرية شؤون الإقامة فقط',
  'فقط جهت افتتاح حساب بانکی — للمصرف فقط',
  'کپی غیرقابل سوءاستفاده — نسخة مخصصة فقط للجهة المعنية',
];

export const DocWatermarkPage: React.FC<DocWatermarkPageProps> = ({
  isBookmarked,
  onToggleBookmark,
  onBack,
}) => {
  const { showToast } = useToast();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const [fileName, setFileName] = useState<string>('');
  const [origSizeKb, setOrigSizeKb] = useState<number>(0);
  const [origDims, setOrigDims] = useState<{ w: number; h: number } | null>(null);
  const [outSizeKb, setOutSizeKb] = useState<number>(0);
  const [outDims, setOutDims] = useState<{ w: number; h: number } | null>(null);
  const [hasImage, setHasImage] = useState(false);

  const [stampText, setStampText] = useState(STAMP_PRESETS[0]);
  const [opacity, setOpacity] = useState(0.28);
  const [fontScale, setFontScale] = useState(28);
  const [stampColor, setStampColor] = useState<'#b91c1c' | '#1e3a8a' | '#111827'>('#b91c1c');
  const [maxWidth, setMaxWidth] = useState<number>(1400);
  const [jpegQuality, setJpegQuality] = useState<number>(0.78);
  const [repeatGrid, setRepeatGrid] = useState(true);

  const renderCanvas = () => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img) return;

    const scale = maxWidth > 0 && img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));

    canvas.width = w;
    canvas.height = h;
    setOutDims({ w, h });

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    const text = stampText.trim();
    if (text) {
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.fillStyle = stampColor;
      const px = Math.max(14, Math.round((w / 900) * fontScale));
      ctx.font = `800 ${px}px Vazirmatn, Tahoma, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (repeatGrid) {
        ctx.translate(w / 2, h / 2);
        ctx.rotate((-28 * Math.PI) / 180);
        const stepY = px * 4.4;
        const stepX = Math.max(w * 0.72, px * 16);
        for (let y = -h * 1.2; y <= h * 1.2; y += stepY) {
          for (let x = -w * 1.2; x <= w * 1.2; x += stepX) {
            ctx.fillText(text, x, y);
          }
        }
      } else {
        ctx.translate(w / 2, h / 2);
        ctx.rotate((-28 * Math.PI) / 180);
        ctx.fillText(text, 0, 0);
      }
      ctx.restore();
    }

    canvas.toBlob(
      (blob) => {
        if (blob) {
          setOutSizeKb(Math.round((blob.size / 1024) * 10) / 10);
        }
      },
      'image/jpeg',
      jpegQuality
    );
  };

  useEffect(() => {
    if (hasImage) {
      renderCanvas();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasImage, stampText, opacity, fontScale, stampColor, maxWidth, jpegQuality, repeatGrid]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('لطفاً یک فایل تصویری (JPG / PNG / WebP) انتخاب کنید');
      return;
    }

    setFileName(file.name);
    setOrigSizeKb(Math.round((file.size / 1024) * 10) / 10);

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        imgRef.current = img;
        setOrigDims({ w: img.naturalWidth, h: img.naturalHeight });
        setHasImage(true);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasImage) return;
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const base = fileName.replace(/\.[^.]+$/, '') || 'document';
        const a = document.createElement('a');
        a.href = url;
        a.download = `${base}-safe-iraqyar.jpg`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast('تصویر واترمارک و کم‌حجم‌شده دانلود شد');
      },
      'image/jpeg',
      jpegQuality
    );
  };

  const handleReset = () => {
    imgRef.current = null;
    setHasImage(false);
    setFileName('');
    setOrigSizeKb(0);
    setOutSizeKb(0);
    setOrigDims(null);
    setOutDims(null);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="آماده‌ساز و واترمارک مدارک ثبت‌نام"
        subtitle="درج متن هدف و کاهش حجم نسخه ارسالی؛ اصل مدرک را حفظ کنید، نوشته و مهر را نپوشانید و پذیرش واترمارک را از سامانه مقصد بپرسید. پردازش روی دستگاه انجام می‌شود."
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      <div className="rounded-[var(--r-lg)] border border-[var(--edge)] bg-[var(--mint)]/25 p-3.5 flex items-start gap-2.5 text-xs text-[var(--ink)]">
        <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
        <p className="leading-6 font-bold">
          حریم خصوصی کامل: تصویر مدارک شما به هیچ سروری ارسال نمی‌شود؛ تمام عملیات درج واترمارک و فشرده‌سازی صرفاً در حافظه مرورگر خودتان انجام می‌شود.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Controls */}
        <div className="lg:col-span-5 jk-card p-5 space-y-4">
          <div>
            <label className="block text-xs font-extrabold text-[var(--ink)] mb-1.5">
              ۱) انتخاب تصویر مدرک (JPG / PNG / WebP)
            </label>
            <label className="flex items-center justify-center gap-2 rounded-[var(--r)] border-2 border-dashed border-[var(--edge-strong)] bg-[var(--paper-2)] px-4 py-4 text-xs font-extrabold text-[var(--ink)] cursor-pointer hover:bg-[var(--surface)] transition">
              <Upload className="w-4 h-4" />
              <span>{fileName ? `تغییر تصویر (${fileName})` : 'انتخاب تصویر از گوشی یا رایانه'}</span>
              <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
            </label>
          </div>

          <div>
            <label className="block text-xs font-extrabold text-[var(--ink)] mb-1">
              ۲) متن واترمارک (فارسی / عربی)
            </label>
            <input
              type="text"
              value={stampText}
              onChange={(e) => setStampText(e.target.value)}
              placeholder="متن دلخواه..."
              className="jk-field w-full min-h-[42px] px-3 text-xs font-bold"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {STAMP_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setStampText(preset)}
                  className="rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] px-2.5 py-1 text-[10.5px] font-bold text-[var(--ink)] hover:bg-[var(--surface)] text-right cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-extrabold text-[var(--ink)] mb-1">
                شفافیت متن: {formatFaNumber(Math.round(opacity * 100))}٪
              </label>
              <input
                type="range"
                min={0.1}
                max={0.65}
                step={0.02}
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
                className="w-full accent-[var(--ink)]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-extrabold text-[var(--ink)] mb-1">
                اندازه فونت: {formatFaNumber(fontScale)}
              </label>
              <input
                type="range"
                min={16}
                max={48}
                step={2}
                value={fontScale}
                onChange={(e) => setFontScale(Number(e.target.value))}
                className="w-full accent-[var(--ink)]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold text-[var(--ink)]">رنگ:</span>
              {(
                [
                  { id: '#b91c1c', label: 'قرمز' },
                  { id: '#1e3a8a', label: 'سرمه‌ای' },
                  { id: '#111827', label: 'مشکی' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setStampColor(c.id)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                    stampColor === c.id
                      ? 'bg-[var(--ink)] text-[var(--paper)] border-[var(--ink)]'
                      : 'bg-[var(--surface)] text-[var(--ink)] border-[var(--edge)]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--ink)] cursor-pointer">
              <input
                type="checkbox"
                checked={repeatGrid}
                onChange={(e) => setRepeatGrid(e.target.checked)}
                className="accent-[var(--ink)]"
              />
              <span>تکرار شبکه‌ای روی کل صفحه</span>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--line-soft)]">
            <div>
              <label className="block text-[11px] font-extrabold text-[var(--ink)] mb-1">
                حداکثر عرض خروجی (پیکسل)
              </label>
              <select
                value={maxWidth}
                onChange={(e) => setMaxWidth(Number(e.target.value))}
                className="jk-field w-full min-h-[38px] px-2.5 text-xs font-bold cursor-pointer"
              >
                <option value={1000}>۱۰۰۰ پیکسل (خیلی کم‌حجم)</option>
                <option value={1400}>۱۴۰۰ پیکسل (متعادل سامانه‌ها)</option>
                <option value={1800}>۱۸۰۰ پیکسل (خوانایی بالا)</option>
                <option value={0}>اندازه اصلی بدون تغییر</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-extrabold text-[var(--ink)] mb-1">
                کیفیت JPEG: {formatFaNumber(Math.round(jpegQuality * 100))}٪
              </label>
              <input
                type="range"
                min={0.35}
                max={0.95}
                step={0.05}
                value={jpegQuality}
                onChange={(e) => setJpegQuality(Number(e.target.value))}
                className="w-full accent-[var(--ink)]"
              />
            </div>
          </div>
        </div>

        {/* Live Preview */}
        <div className="lg:col-span-7 jk-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-black text-[var(--ink)] flex items-center gap-2">
              <ImageIcon className="w-4 h-4" />
              پیش‌نمایش زنده و دانلود
            </h2>
            {hasImage && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="jk-btn jk-btn-primary !min-h-[38px] !px-3.5 !text-xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>دانلود JPG آماده</span>
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="jk-btn !min-h-[38px] !px-2.5 !text-xs"
                  aria-label="پاک‌کردن تصویر"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {hasImage ? (
            <>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-[var(--r)] border border-[var(--edge)] bg-[var(--paper-2)] px-3 py-2">
                  <span className="text-[var(--ink-2)]">اصلی: </span>
                  <strong className="text-[var(--ink)] tabular-nums">
                    {formatFaNumber(origSizeKb, 1)} KB
                  </strong>
                  {origDims && (
                    <span className="text-[10px] text-[var(--ink-2)] mr-1" dir="ltr">
                      ({origDims.w}×{origDims.h})
                    </span>
                  )}
                </div>
                <div className="rounded-[var(--r)] border border-[var(--edge-strong)] bg-[var(--mint)]/25 px-3 py-2">
                  <span className="text-[var(--ink)]/80">خروجی نهایی: </span>
                  <strong className="text-[var(--ink)] tabular-nums">
                    {formatFaNumber(outSizeKb, 1)} KB
                  </strong>
                  {outDims && (
                    <span className="text-[10px] text-[var(--ink)]/75 mr-1" dir="ltr">
                      ({outDims.w}×{outDims.h})
                    </span>
                  )}
                </div>
              </div>

              <div className="rounded-[var(--r-lg)] border border-[var(--edge)] bg-[var(--paper-2)] p-2 overflow-hidden flex items-center justify-center max-h-[520px]">
                <canvas
                  ref={canvasRef}
                  className="max-w-full max-h-[490px] w-auto h-auto rounded-lg shadow-sm"
                />
              </div>
            </>
          ) : (
            <div className="rounded-[var(--r-lg)] border border-dashed border-[var(--edge)] bg-[var(--paper-2)] p-10 text-center space-y-2">
              <ImageIcon className="w-8 h-8 mx-auto text-[var(--ink-3)]" />
              <p className="text-xs font-bold text-[var(--ink)]">
                هنوز تصویری انتخاب نشده است
              </p>
              <p className="text-[11px] text-[var(--ink-2)]">
                تصویر گذرنامه، کارت اقامت یا قرارداد خود را انتخاب کنید تا بلافاصله واترمارک امن و کم‌حجم شود.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
