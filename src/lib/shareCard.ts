/**
 * Client-Side Canvas Share Card Generator (IraqYar v7.0)
 * Renders crisp Persian RTL PNG cards (1:1 or 9:16 story) for FX/Gold rates,
 * prayer times, or Arabic taxi/phrase cards ready to share on Telegram/Eitaa/WhatsApp.
 */

export interface ShareCardSpec {
  title: string;
  subtitle: string;
  badge?: string;
  rows: Array<{ label: string; value: string; highlight?: boolean }>;
  footerNote?: string;
  format?: 'square' | 'story';
}

export function renderShareCardPngDataUrl(spec: ShareCardSpec): string {
  const isStory = spec.format === 'story';
  const width = 1080;
  const height = isStory ? 1920 : 1080;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Clean warm Najaf editorial background
  ctx.fillStyle = '#F7F5F0';
  ctx.fillRect(0, 0, width, height);

  // Subtle top deep emerald brand band
  ctx.fillStyle = '#144D40';
  ctx.fillRect(0, 0, width, isStory ? 300 : 210);

  // Subtle geometric gold accent bar
  ctx.fillStyle = '#B8893D';
  ctx.fillRect(0, isStory ? 300 : 210, width, 10);

  // Brand header (RTL right-aligned)
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 54px Vazirmatn, Tahoma, sans-serif';
  ctx.fillText('عراقیار', width - 72, isStory ? 130 : 98);

  ctx.fillStyle = '#D6EBE5';
  ctx.font = '600 28px Vazirmatn, Tahoma, sans-serif';
  ctx.fillText('همه چیز برای زندگی در عراق  ·  emam.my', width - 72, isStory ? 185 : 148);

  if (spec.badge) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#E8D5B0';
    ctx.font = 'bold 26px Vazirmatn, Tahoma, sans-serif';
    ctx.fillText(spec.badge, 72, isStory ? 130 : 105);
  }

  // Main Card container
  const cardTop = isStory ? 380 : 265;
  const cardMargin = 64;
  const cardW = width - cardMargin * 2;
  const cardH = height - cardTop - (isStory ? 210 : 140);

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#DDD7CA';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(cardMargin, cardTop, cardW, cardH, 28);
  ctx.fill();
  ctx.stroke();

  // Title & Subtitle inside card
  ctx.textAlign = 'right';
  ctx.fillStyle = '#1A1C1B';
  ctx.font = 'bold 44px Vazirmatn, Tahoma, sans-serif';
  ctx.fillText(spec.title, width - cardMargin - 52, cardTop + 88);

  ctx.fillStyle = '#5D6360';
  ctx.font = '500 27px Vazirmatn, Tahoma, sans-serif';
  ctx.fillText(spec.subtitle, width - cardMargin - 52, cardTop + 140);

  // Divider
  ctx.strokeStyle = '#EAE5DA';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cardMargin + 48, cardTop + 175);
  ctx.lineTo(width - cardMargin - 48, cardTop + 175);
  ctx.stroke();

  // Data rows
  const visibleRows = spec.rows.slice(0, isStory ? 8 : 5);
  const startY = cardTop + 230;
  const rowGap = isStory ? 135 : 106;

  visibleRows.forEach((row, idx) => {
    const y = startY + idx * rowGap;
    if (row.highlight) {
      ctx.fillStyle = '#EEF6F3';
      ctx.beginPath();
      ctx.roundRect(cardMargin + 40, y - 48, cardW - 80, 82, 16);
      ctx.fill();
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = '#4B524F';
    ctx.font = '600 30px Vazirmatn, Tahoma, sans-serif';
    ctx.fillText(row.label, width - cardMargin - 64, y);

    ctx.textAlign = 'left';
    ctx.fillStyle = row.highlight ? '#144D40' : '#1A1C1B';
    ctx.font = 'bold 34px Vazirmatn, Tahoma, sans-serif';
    ctx.fillText(row.value, cardMargin + 64, y);
  });

  // Footer note
  ctx.textAlign = 'center';
  ctx.fillStyle = '#6B706D';
  ctx.font = '500 24px Vazirmatn, Tahoma, sans-serif';
  ctx.fillText(
    spec.footerNote || 'نرخ مرجع بازار — در عراقیار می‌توانید نرخ صرافی محله را دستی وارد کنید · https://emam.my',
    width / 2,
    height - (isStory ? 90 : 58)
  );

  return canvas.toDataURL('image/png');
}

export function downloadDataUrlPng(filename: string, dataUrl: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename.endsWith('.png') ? filename : `${filename}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
