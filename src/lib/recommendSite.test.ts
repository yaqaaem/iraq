import { describe, expect, it } from 'vitest';
import {
  buildShareMessage,
  buildSmsShareUrl,
  buildTelegramShareUrl,
  buildWhatsAppShareUrl,
  SHARE_PRESETS,
  SITE_SHARE_URL,
} from './recommendSite';

describe('recommendSite share builders', () => {
  it('provides three distinct Persian invitation presets', () => {
    expect(SHARE_PRESETS).toHaveLength(3);
    const ids = new Set(SHARE_PRESETS.map((p) => p.id));
    expect(ids.size).toBe(3);
    for (const preset of SHARE_PRESETS) {
      expect(preset.body).toContain('عراقیار');
    }
  });

  it('appends the canonical emam.my URL to every share message', () => {
    for (const preset of SHARE_PRESETS) {
      const msg = buildShareMessage(preset.id);
      expect(msg).toContain(preset.body);
      expect(msg.endsWith(SITE_SHARE_URL)).toBe(true);
    }
  });

  it('builds valid Telegram, WhatsApp, and SMS share links', () => {
    const tg = new URL(buildTelegramShareUrl('general'));
    expect(tg.origin).toBe('https://t.me');
    expect(tg.pathname).toBe('/share/url');
    expect(tg.searchParams.get('url')).toBe(SITE_SHARE_URL);
    expect(tg.searchParams.get('text')).toContain('عراقیار');

    const wa = new URL(buildWhatsAppShareUrl('hawza'));
    expect(wa.origin).toBe('https://wa.me');
    expect(wa.searchParams.get('text')).toContain(SITE_SHARE_URL);
    expect(wa.searchParams.get('text')).toContain('نجف');

    const sms = buildSmsShareUrl('pilgrim');
    expect(sms.startsWith('sms:?body=')).toBe(true);
    expect(decodeURIComponent(sms)).toContain(SITE_SHARE_URL);
  });
});
