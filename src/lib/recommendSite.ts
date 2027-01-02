export const SITE_SHARE_URL = 'https://emam.my';
export const SITE_SHARE_DOMAIN = 'emam.my';

export type SharePresetId = 'general' | 'hawza' | 'pilgrim';

export interface SharePreset {
  id: SharePresetId;
  label: string;
  body: string;
}

export const SHARE_PRESETS: readonly SharePreset[] = [
  {
    id: 'general',
    label: 'عمومی و مقیمان',
    body: 'سلام! وب‌اپلیکیشن «عراقیار» یک راهنما و جعبه‌ابزار رایگان و آفلاین برای ایرانیان مقیم عراق، طلاب نجف و مسافران است؛ از نرخ لحظه‌ای ارز و رجیستری گوشی تا اقامت، کدهای سیم‌کارت، پروازهای نجف و هم‌سفری رایگان. حتماً سر بزن و به دوستانت هم معرفی کن:',
  },
  {
    id: 'hawza',
    label: 'طلاب حوزه نجف',
    body: 'سلام! در سایت «عراقیار» بخش ویژه حوزه علمیه نجف اشرف، معرفی مدارس و کتابخانه‌ها، تقویم تعطیلات حوزوی، کانال‌های رسمی طلاب ایرانی نجف، مبدل ارز و هم‌سفری رایگان یکجا جمع شده و آفلاین هم کار می‌کند. ذخیره کن و برای هم‌درس‌ها بفرست:',
  },
  {
    id: 'pilgrim',
    label: 'زائران و مرزها',
    body: 'سلام! اگر قصد سفر به عتبات (نجف، کربلا، کاظمین، سامرا) یا تردد از مرزهای مهران، شلمچه و خسروی را داری، «عراقیار» هم‌سفری رایگان، مبدل چهارارزی، کدهای سیم‌کارت عراقی و راهنمای کامل سفر را یکجا و رایگان در اختیارت می‌گذارد:',
  },
] as const;

export function getSharePreset(presetId: SharePresetId): SharePreset {
  return SHARE_PRESETS.find((item) => item.id === presetId) ?? SHARE_PRESETS[0];
}

export function buildShareMessage(presetId: SharePresetId): string {
  const preset = getSharePreset(presetId);
  return `${preset.body}\n${SITE_SHARE_URL}`;
}

export function buildTelegramShareUrl(presetId: SharePresetId): string {
  const preset = getSharePreset(presetId);
  const params = new URLSearchParams({
    url: SITE_SHARE_URL,
    text: preset.body,
  });
  return `https://t.me/share/url?${params.toString()}`;
}

export function buildWhatsAppShareUrl(presetId: SharePresetId): string {
  const fullText = buildShareMessage(presetId);
  const params = new URLSearchParams({
    text: fullText,
  });
  return `https://wa.me/?${params.toString()}`;
}

export function buildSmsShareUrl(presetId: SharePresetId): string {
  const fullText = buildShareMessage(presetId);
  return `sms:?body=${encodeURIComponent(fullText)}`;
}
