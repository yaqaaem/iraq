import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ACTIVE_ITEMS, CATEGORIES } from '../src/data/catalog';
import { getServiceEditorialContent } from '../src/data/serviceSeoContent';
import { buildJsonLdGraph } from '../src/lib/seoHead';
import {
  buildDossierSeoEntry,
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_HEIGHT,
  DEFAULT_OG_IMAGE_WIDTH,
  getCanonicalUrl,
  SITE_NAME_FA,
  SITE_ORIGIN,
  STATIC_SEO_REGISTRY,
  type SeoRouteEntry,
} from '../src/lib/seoRegistry';

function escapeXml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function csvCell(val: unknown): string {
  const s = String(val ?? '').replace(/\r?\n/g, ' ').trim();
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function stripFrontmatter(md: string): string {
  const cleaned = md.replace(/^\uFEFF/, '');
  if (!cleaned.startsWith('---')) return cleaned;
  const endIdx = cleaned.indexOf('\n---', 3);
  if (endIdx < 0) return cleaned;
  return cleaned.slice(endIdx + 4).trim();
}

function markdownToPlainParagraphs(md: string, maxChars = 1500): string[] {
  const body = stripFrontmatter(md);
  const lines = body.split(/\r?\n/);
  const out: string[] = [];
  let total = 0;

  for (const raw of lines) {
    const line = raw
      .replace(/^#+\s*/, '')
      .replace(/^[-*+]\s+/, '• ')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/[`*_>#]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!line || line.length < 18) continue;
    if (/^\|[-:\s|]+\|$/.test(line)) continue;
    if (total + line.length > maxChars && out.length >= 3) break;
    out.push(line);
    total += line.length;
  }
  return out;
}

const ISO_GREGORIAN_DATE_RE = /^20\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

function extractGregorianDate(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const prefix = trimmed.slice(0, 10);
  return ISO_GREGORIAN_DATE_RE.test(prefix) ? prefix : null;
}

function maxIsoDate(dates: string[], fallback = '2026-12-31'): string {
  const valid = dates.filter((d) => ISO_GREGORIAN_DATE_RE.test(d)).sort();
  return valid.length > 0 ? valid[valid.length - 1] : fallback;
}

function isoDateToRfc2822(iso: string): string {
  const safe = ISO_GREGORIAN_DATE_RE.test(iso) ? iso : '2026-12-31';
  return new Date(`${safe}T12:00:00Z`).toUTCString();
}

interface DossierRecord {
  id: string;
  title: string;
  summary?: string;
  category?: string;
  categoryTitle?: string;
  checkedAt?: string;
  file?: string;
}

const TRUST_STATIC_BODY: Record<string, { intro: string; sections: Array<{ h2: string; p: string }> }> = {
  'trust-about': {
    intro:
      'عراقیار (emam.my) یک وب‌اپلیکیشن رایگان، سبک و فارسی برای ایرانیان مقیم عراق، طلاب حوزه علمیه نجف اشرف، خانواده‌ها و زائران عتبات است که نیازهای روزمره اقامتی، ارزی، حوزوی و سفر را در یک مرجع یکپارچه گردآوری کرده است.',
    sections: [
      {
        h2: 'مأموریت و پوشش خدمات',
        p: 'در عراقیار ۹۲ خدمت و ابزار فعال در ۱۲ دسته‌بندی تخصصی به همراه ۷۳ پرونده پژوهشی مستند در دسترس است؛ از مبدل چهارارزی دینار و تومان و رجیستری گوشی تا آزمایش فحص الوافدین، بطاقة السكن، کدهای سیم‌کارت زین و آسیاسل و هم‌سفری رایگان عتبات و مرزها.',
      },
      {
        h2: 'شفافیت، پردازش محلی و استقلال',
        p: 'ابزارهای محاسباتی، چک‌لیست‌ها، گاوصندوق مدارک و تبدیل PDF کاملاً درون مرورگر کاربر اجرا می‌شوند و هیچ مدرک شخصی به سرور ارسال نمی‌شود. داده‌های راهنماها با تاریخ بررسی و برچسب اعتبار منتشر می‌شوند.',
      },
    ],
  },
  'trust-contact': {
    intro:
      'بهبود دقت اطلاعات اقامتی، حوزوی، مرزی، درمانی و نرخ‌های بازار با مشارکت کاربران واقعی و مقیمان عراق انجام می‌شود.',
    sections: [
      {
        h2: 'ثبت اصلاح محتوا و پیشنهاد بخش جدید',
        p: 'اگر تغییری در مقررات اداری عراق، تعرفه رجیستری، آدرس مراکز درمانی، ساعات کاری یا لینک‌های رسمی مشاهده کردید، می‌توانید از طریق صفحه مرکز پیشنهادات و یا دکمه اصلاح محتوا در پایین هر صفحه گزارش خود را ثبت کنید.',
      },
      {
        h2: 'تذکر حفظ حریم خصوصی در مکاتبات',
        p: 'نشانی رسمی سامانه https://emam.my است. لطفاً هنگام ارسال پیشنهاد یا گزارش اصلاح خطا، شماره گذرنامه، کد ملی یا اطلاعات محرمانه بانکی خود را وارد نکنید.',
      },
    ],
  },
  'trust-privacy': {
    intro:
      'اصل پایه‌ای عراقیار پردازش محلی روی دستگاه کاربر و کمینه‌سازی کامل داده‌های ارسالی است.',
    sections: [
      {
        h2: 'ابزارهای آفلاین و پردازش درون مرورگر',
        p: 'ورودی‌های مبدل ارز، محاسبه‌گر رجیستری، طلا، بودجه خانوار، یادآور گذرنامه، گاوصندوق رمزنگاری‌شده مدارک، تبدیل PDF و واترمارک اسناد کاملاً داخل مرورگر شما پردازش و ذخیره می‌شوند و هرگز روی سرور آپلود نمی‌گردند.',
      },
      {
        h2: 'ورود اختیاری در تابلوهای جامعه و آمار ناشناس',
        p: 'استفاده از ابزارها نیاز به ثبت‌نام ندارد. ورود اختیاری فقط برای ثبت آگهی در تابلوهای جامعه (هم‌سفری، مترجم، نیازمندی‌ها، دیوار مهربانی و طلاب) است. شمارش محبوبیت ابزارها و نوع منبع ورود صرفاً تجمیعی و بدون هیچ‌گونه داده هویتی شخصی انجام می‌شود.',
      },
    ],
  },
  'trust-terms': {
    intro:
      'استفاده شفاف و مسئولانه از ابزارهای کمکی، راهنماهای اقامتی و تابلوهای همیاری عراقیار.',
    sections: [
      {
        h2: 'ماهیت برآوردی و کمکی ابزارها و راهنماها',
        p: 'تمامی محاسبه‌گرها (رجیستری گوشی مسافری، تبدیل ارز، طلا، کاپوتاژ، فطریه و خمس) و پرونده‌های اداری/اقامتی صرفاً کمکی هستند و مبنای قطعی امور، استعلام روز از مراجع رسمی (گمرک، اداره اقامت عراق، کنسولگری، بانک یا دفتر مرجع تقلید) است.',
      },
      {
        h2: 'نرخ‌های بازار و تابلوهای همیاری کاربران',
        p: 'نرخ‌های ارز، طلا و پرواز به‌صورت دوره‌ای با ذکر زمان دریافت به‌روز می‌شوند و امکان وارد کردن نرخ دستی همیشه وجود دارد. تابلوهای جامعه بستر ارتباط مستقیم کاربران است و عراقیار واسطه مالی یا تضمین‌کننده معاملات نیست.',
      },
    ],
  },
  'trust-editorial': {
    intro:
      'صحت، شفافیت منبع و صداقت درباره وضعیت اعتبار داده‌ها اولویت اصلی تحریریه عراقیار است.',
    sections: [
      {
        h2: 'برچسب‌گذاری وضعیت اعتبار رکوردها و ۷۳ پرونده مستند',
        p: 'راهنماها، فهرست مراکز درمانی و مدارس، کدهای سیم‌کارت و ۷۳ پرونده پژوهشی با تاریخ آخرین بررسی و برچسب‌های شفاف «تأییدشده»، «نیازمند بررسی میدانی»، «برآوردی» یا «دارای اختلاف منبع» منتشر می‌شوند.',
      },
      {
        h2: 'تفکیک نرخ رسمی و بازار و منع تولید داده ساختگی',
        p: 'در ابزارهای اقتصادی، نرخ رسمی بانک مرکزی عراق (CBI) و نرخ بازار موازی جداگانه نمایش داده می‌شوند. در صورت قدیمی شدن فید نرخ، هشدار تازگی نمایش داده می‌شود و هرگز عدد ساختگی جایگزین داده زنده نمی‌شود.',
      },
    ],
  },
};

function renderBreadcrumbsHtml(entry: SeoRouteEntry): string {
  if (entry.breadcrumbs.length <= 1) return '';
  return `<nav aria-label="مسیر صفحه" style="font-size:13px;color:#5b645e;margin-bottom:14px;">${entry.breadcrumbs
    .map((b, idx) =>
      idx < entry.breadcrumbs.length - 1
        ? `<a href="${escapeHtml(b.path)}" style="color:#0f5132;text-decoration:none;font-weight:600;">${escapeHtml(b.name)}</a>`
        : `<span>${escapeHtml(b.name)}</span>`
    )
    .join(' / ')}</nav>`;
}

function renderRelatedLinksHtml(paths: string[], byPath: Map<string, SeoRouteEntry>): string {
  const valid = paths
    .map((p) => byPath.get(p))
    .filter((e): e is SeoRouteEntry => Boolean(e && e.indexable));
  if (valid.length === 0) return '';
  return `<section aria-label="پیوندهای مرتبط" style="margin-top:24px;padding-top:16px;border-top:1px solid #e2dfd7;">
    <h2 style="font-size:16px;margin:0 0 10px;">بخش‌های مرتبط در عراقیار</h2>
    <ul style="list-style:none;padding:0;margin:0;display:flex;flex-wrap:wrap;gap:10px;">
      ${valid
        .map(
          (e) =>
            `<li><a href="${escapeHtml(e.cleanPath)}" style="display:inline-block;padding:6px 12px;border:1px solid #d7d2c6;border-radius:8px;color:#0f5132;text-decoration:none;font-size:13px;font-weight:600;">${escapeHtml(e.title)}</a></li>`
        )
        .join('\n      ')}
    </ul>
  </section>`;
}

function renderFooterLinksHtml(): string {
  const footerLinks = [
    { href: '/', label: 'صفحه اصلی عراقیار' },
    { href: '/tools/', label: 'فهرست ابزارها' },
    { href: '/guides/', label: 'راهنماها' },
    { href: '/dossiers/', label: '۷۳ پرونده مستند' },
    { href: '/community/', label: 'شبکه جامعه' },
    { href: '/community/free-carpool/', label: 'هم‌سفری رایگان' },
    { href: '/newcomer/', label: 'مسیر تازه‌وارد' },
    { href: '/about/', label: 'درباره عراقیار' },
    { href: '/editorial-policy/', label: 'سیاست ویراستاری' },
    { href: '/privacy/', label: 'حریم خصوصی' },
    { href: '/terms/', label: 'شرایط استفاده' },
    { href: '/contact/', label: 'تماس با ما' },
  ];
  return `<footer style="margin-top:28px;padding-top:16px;border-top:1px solid #e2dfd7;font-size:13px;color:#5b645e;">
    <nav aria-label="پیوندهای اصلی سایت" style="display:flex;flex-wrap:wrap;gap:12px;">
      ${footerLinks
        .map(
          (l) =>
            `<a href="${escapeHtml(l.href)}" style="color:#0f5132;text-decoration:none;">${escapeHtml(l.label)}</a>`
        )
        .join('\n      ')}
    </nav>
    <p style="margin-top:10px;">عراقیار (IraqYar · emam.my) — مرجع مستقل ابزارها و راهنمای ایرانیان مقیم عراق و طلاب نجف.</p>
  </footer>`;
}

function buildPrerenderBodyHtml(
  entry: SeoRouteEntry,
  allEntriesByPath: Map<string, SeoRouteEntry>,
  dossiers: DossierRecord[],
  rootDir: string
): string {
  if (!entry.indexable) {
    return `<div style="max-width:760px;margin:2rem auto;padding:1.5rem;font-family:Vazirmatn,Tahoma,sans-serif;line-height:1.8;">
      <h1>${escapeHtml(entry.h1)}</h1>
      <p>${escapeHtml(entry.metaDescription)}</p>
      <p><a href="/" style="color:#0f5132;font-weight:700;">بازگشت به صفحه اصلی عراقیار</a></p>
    </div>`;
  }

  let bodyHtml = '';

  if (entry.kind === 'home') {
    const catLinks = CATEGORIES.map((c) => {
      const catEntry = STATIC_SEO_REGISTRY.find((e) => e.stableId === `category-${c.id}`);
      return catEntry
        ? `<li><a href="${escapeHtml(catEntry.cleanPath)}" style="color:#0f5132;font-weight:700;text-decoration:none;">${escapeHtml(c.title)}</a> — ${escapeHtml(catEntry.metaDescription)}</li>`
        : '';
    })
      .filter(Boolean)
      .join('\n      ');

    const featuredIds = [65, 1, 2, 8, 62, 14, 49, 25, 40, 54, 58, 24];
    const featuredLinks = featuredIds
      .map((id) => STATIC_SEO_REGISTRY.find((e) => e.catalogId === id))
      .filter((e): e is SeoRouteEntry => Boolean(e))
      .map(
        (e) =>
          `<li><a href="${escapeHtml(e.cleanPath)}" style="color:#0f5132;font-weight:600;text-decoration:none;">${escapeHtml(e.title)}</a></li>`
      )
      .join('\n      ');

    bodyHtml = `
      <p style="font-size:15px;color:#3b443e;">${escapeHtml(entry.metaDescription)}</p>
      <section style="margin-top:20px;">
        <h2 style="font-size:18px;">سرویس‌های پرکاربرد و دسترسی سریع</h2>
        <ul style="line-height:2;padding-inline-start:20px;">${featuredLinks}</ul>
      </section>
      <section style="margin-top:20px;">
        <h2 style="font-size:18px;">۱۲ دسته‌بندی تخصصی خدمات عراقیار</h2>
        <ul style="line-height:1.95;padding-inline-start:20px;">${catLinks}</ul>
      </section>
    `;
  } else if (entry.kind === 'trust' && TRUST_STATIC_BODY[entry.stableId]) {
    const content = TRUST_STATIC_BODY[entry.stableId];
    bodyHtml = `
      <p style="font-size:15px;color:#3b443e;">${escapeHtml(content.intro)}</p>
      ${content.sections
        .map(
          (sec) => `
        <section style="margin-top:18px;">
          <h2 style="font-size:17px;margin-bottom:6px;">${escapeHtml(sec.h2)}</h2>
          <p style="color:#3b443e;">${escapeHtml(sec.p)}</p>
        </section>`
        )
        .join('')}
    `;
  } else if (entry.kind === 'category' && entry.categoryId) {
    const catItems = STATIC_SEO_REGISTRY.filter(
      (e) => e.indexable && e.categoryId === entry.categoryId && e.catalogId !== undefined
    );
    bodyHtml = `
      <p style="font-size:15px;color:#3b443e;">${escapeHtml(entry.metaDescription)}</p>
      <section style="margin-top:20px;">
        <h2 style="font-size:17px;">فهرست ابزارها و راهنماهای این دسته (${catItems.length} خدمت فعال)</h2>
        <ul style="line-height:1.95;padding-inline-start:20px;">
          ${catItems
            .map(
              (item) =>
                `<li><a href="${escapeHtml(item.cleanPath)}" style="color:#0f5132;font-weight:700;text-decoration:none;">${escapeHtml(item.title)}</a> — ${escapeHtml(item.metaDescription)}</li>`
            )
            .join('\n          ')}
        </ul>
      </section>
    `;
  } else if (entry.kind === 'hub') {
    let hubLinks: SeoRouteEntry[] = [];
    if (entry.stableId === 'hub-tools') {
      hubLinks = STATIC_SEO_REGISTRY.filter((e) => e.kind === 'tool' && e.indexable);
    } else if (entry.stableId === 'hub-guides') {
      hubLinks = STATIC_SEO_REGISTRY.filter((e) => e.kind === 'guide' && e.indexable);
    } else if (entry.stableId === 'hub-community') {
      hubLinks = STATIC_SEO_REGISTRY.filter((e) => (e.kind === 'community' || e.categoryId === 'cat-09') && e.indexable);
    } else if (entry.stableId === 'hub-dossiers') {
      hubLinks = dossiers.map((d) => buildDossierSeoEntry(d));
    } else {
      hubLinks = STATIC_SEO_REGISTRY.filter((e) => e.catalogId !== undefined && e.indexable).slice(0, 24);
    }

    bodyHtml = `
      <p style="font-size:15px;color:#3b443e;">${escapeHtml(entry.metaDescription)}</p>
      <section style="margin-top:20px;">
        <h2 style="font-size:17px;">فهرست کامل صفحات این بخش (${hubLinks.length} مورد)</h2>
        <ul style="line-height:1.95;padding-inline-start:20px;">
          ${hubLinks
            .map(
              (item) =>
                `<li><a href="${escapeHtml(item.cleanPath)}" style="color:#0f5132;font-weight:600;text-decoration:none;">${escapeHtml(item.title)}</a></li>`
            )
            .join('\n          ')}
        </ul>
      </section>
    `;
  } else if (entry.kind === 'dossier') {
    const dossierId = entry.stableId.replace(/^dossier-/, '');
    const record = dossiers.find((d) => d.id.toLowerCase() === dossierId.toLowerCase());
    let paragraphs: string[] = [];
    if (record?.file) {
      const normalizedFile = record.file.replace(/^data\/dossiers\//, '');
      const mdPath = path.resolve(rootDir, 'public/data/dossiers', normalizedFile);
      if (fs.existsSync(mdPath)) {
        paragraphs = markdownToPlainParagraphs(fs.readFileSync(mdPath, 'utf-8'), 1600);
      }
    }
    const checkedLabel = record?.checkedAt ? `آخرین تاریخ بررسی مستند: ${record.checkedAt}` : '';
    bodyHtml = `
      <p style="font-size:15px;color:#3b443e;">${escapeHtml(entry.metaDescription)}</p>
      <p style="font-size:13px;color:#5b645e;">${escapeHtml(checkedLabel ? `${checkedLabel} · ` : '')}مرجع: ${escapeHtml(entry.publicSourceLabel)}</p>
      ${
        paragraphs.length > 0
          ? `<section style="margin-top:16px;">${paragraphs
              .map((p) => `<p style="margin:0 0 10px;color:#28312b;">${escapeHtml(p)}</p>`)
              .join('\n')}</section>`
          : `<p style="color:#28312b;">این پرونده بخشی از آرشیو ۷۳ پرونده مستند عراقیار برای ایرانیان مقیم عراق و طلاب حوزه علمیه نجف است.</p>`
      }
    `;
  } else {
    // Catalog services (tools, guides, directories, links, community, scenarios)
    // Uses the EXACT SAME editorial module as ServiceSeoContextPanel.tsx for 100% prerender-to-React parity!
    const item = entry.catalogId !== undefined ? ACTIVE_ITEMS.find((i) => i.id === entry.catalogId) : undefined;
    const cat = entry.categoryId ? CATEGORIES.find((c) => c.id === entry.categoryId) : undefined;
    const editorial = getServiceEditorialContent(entry);

    bodyHtml = `
      <p style="font-size:15.5px;color:#26302a;font-weight:600;">${escapeHtml(item?.outcomeTitle ?? entry.title)}</p>
      <p style="font-size:14.5px;color:#3b443e;">${escapeHtml(editorial.purpose)}</p>
      <section style="margin-top:18px;padding:14px 16px;background:#f8f6f0;border:1px solid #e2dfd7;border-radius:10px;">
        <h2 style="font-size:15.5px;margin:0 0 8px;">روش استفاده گام‌به‌گام</h2>
        <ol style="margin:0 0 12px;padding-inline-start:20px;font-size:13.5px;color:#3b443e;line-height:1.9;">
          ${editorial.howToUse.map((step) => `<li>${escapeHtml(step)}</li>`).join('\n          ')}
        </ol>
        <h2 style="font-size:15px;margin:12px 0 6px;">روش محاسبه، منابع معتبر و پوشش جغرافیایی</h2>
        <p style="margin:0 0 6px;font-size:13.5px;color:#3b443e;">دسته‌بندی تخصصی: ${escapeHtml(cat?.title ?? 'خدمات عراقیار')}.</p>
        <p style="margin:0 0 6px;font-size:13.5px;color:#3b443e;">${escapeHtml(editorial.methodOrCriteria)}</p>
        <p style="margin:0 0 6px;font-size:13.5px;color:#3b443e;"><strong>منابع مرجع:</strong> ${escapeHtml(editorial.credibleSources)}</p>
        <p style="margin:0 0 6px;font-size:13px;color:#5b645e;">${escapeHtml(editorial.geographicCoverage)}</p>
        <h2 style="font-size:15px;margin:12px 0 6px;">محدودیت‌ها و نکته اعتبارسنجی</h2>
        <p style="margin:0 0 6px;font-size:13.5px;color:#3b443e;">${escapeHtml(editorial.limitations)}</p>
        <p style="margin:0;font-size:12.5px;color:#5b645e;">آخرین بازبینی محتوایی این بخش: ${escapeHtml(entry.contentLastMod)}</p>
      </section>
    `;
  }

  return `<div data-prerendered-route="${escapeHtml(entry.cleanPath)}" style="max-width:860px;margin:0 auto;padding:24px 18px 40px;font-family:Vazirmatn,Tahoma,sans-serif;line-height:1.85;color:#1f2421;">
    <header style="margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid #e2dfd7;display:flex;justify-content:space-between;align-items:center;gap:12px;">
      <a href="/" style="font-weight:800;font-size:16px;color:#0f5132;text-decoration:none;">عراقیار — همه چیز برای زندگی در عراق</a>
      <a href="/community/free-carpool/" style="font-size:13px;font-weight:700;color:#0f5132;text-decoration:none;">هم‌سفری رایگان</a>
    </header>
    ${renderBreadcrumbsHtml(entry)}
    <main>
      <h1 style="font-size:24px;line-height:1.45;margin:0 0 12px;color:#132018;">${escapeHtml(entry.h1)}</h1>
      ${bodyHtml}
      ${renderRelatedLinksHtml(entry.relatedPaths, allEntriesByPath)}
    </main>
    ${renderFooterLinksHtml()}
  </div>`;
}

function buildPrerenderedHtml(
  templateHtml: string,
  entry: SeoRouteEntry,
  bodyHtml: string,
  dateModified: string
): string {
  const canonicalUrl = getCanonicalUrl(entry.cleanPath);
  const headTags = [
    `<title>${escapeHtml(entry.seoTitle)}</title>`,
    `<meta name="description" content="${escapeHtml(entry.metaDescription)}" />`,
    `<meta name="robots" content="${escapeHtml(entry.robots)}" />`,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    `<link rel="alternate" type="application/rss+xml" title="${SITE_NAME_FA} — آخرین پرونده‌ها و راهنماها" href="/rss.xml" />`,
    `<meta property="og:type" content="${escapeHtml(entry.ogType)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:locale" content="fa_IR" />`,
    `<meta property="og:site_name" content="${SITE_NAME_FA}" />`,
    `<meta property="og:title" content="${escapeHtml(entry.seoTitle)}" />`,
    `<meta property="og:description" content="${escapeHtml(entry.metaDescription)}" />`,
    `<meta property="og:image" content="${escapeHtml(DEFAULT_OG_IMAGE)}" />`,
    `<meta property="og:image:width" content="${DEFAULT_OG_IMAGE_WIDTH}" />`,
    `<meta property="og:image:height" content="${DEFAULT_OG_IMAGE_HEIGHT}" />`,
    `<meta property="og:image:alt" content="${escapeHtml(`${entry.title} — ${SITE_NAME_FA}`)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(entry.seoTitle)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(entry.metaDescription)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(DEFAULT_OG_IMAGE)}" />`,
  ];

  if (entry.indexable) {
    const jsonLd = JSON.stringify(buildJsonLdGraph(entry, dateModified)).replace(/</g, '\\u003c');
    headTags.push(`<script type="application/ld+json" data-seo-managed="true">${jsonLd}</script>`);
  }

  let html = templateHtml
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+name=["']description["'][\s\S]*?\/?>/gi, '')
    .replace(/<meta\s+name=["']robots["'][\s\S]*?\/?>/gi, '')
    .replace(/<meta\s+name=["']keywords["'][\s\S]*?\/?>/gi, '')
    .replace(/<link\s+rel=["']canonical["'][\s\S]*?\/?>/gi, '')
    .replace(/<link\s+rel=["']alternate["'][^>]*rss\.xml[^>]*\/?>/gi, '')
    .replace(/<meta\s+property=["']og:[^"']+["'][\s\S]*?\/?>/gi, '')
    .replace(/<meta\s+name=["']twitter:[^"']+["'][\s\S]*?\/?>/gi, '')
    .replace(/<script\s+type=["']application\/ld\+json["'][\s\S]*?<\/script>/gi, '');

  html = html.replace(
    /(<meta\s+name=["']viewport["'][^>]*>)/i,
    `$1\n    ${headTags.join('\n    ')}`
  );

  html = html.replace(/<div\s+id=["']root["']><\/div>/i, `<div id="root">${bodyHtml}</div>`);

  return html;
}

function buildNotFoundHtml(templateHtml: string): string {
  const title = `صفحه پیدا نشد (۴۰۴) | ${SITE_NAME_FA}`;
  const desc =
    'نشانی درخواستی در عراقیار پیدا نشد. از صفحه اصلی، فهرست ابزارها، هم‌سفری رایگان یا آرشیو ۷۳ پرونده مستند مسیر درست را انتخاب کنید.';
  const body = `<div style="max-width:740px;margin:2.5rem auto;padding:24px;font-family:Vazirmatn,Tahoma,sans-serif;line-height:1.85;text-align:center;">
    <p style="font-size:13px;color:#5b645e;font-weight:700;">HTTP 404</p>
    <h1 style="font-size:24px;margin:8px 0 12px;">نشانی درخواستی در عراقیار پیدا نشد</h1>
    <p style="color:#3b443e;">${escapeHtml(desc)}</p>
    <nav aria-label="مسیرهای جایگزین" style="margin-top:20px;display:flex;flex-wrap:wrap;justify-content:center;gap:12px;">
      <a href="/" style="padding:8px 14px;border:1px solid #0f5132;border-radius:8px;color:#0f5132;font-weight:700;text-decoration:none;">صفحه اصلی عراقیار</a>
      <a href="/community/free-carpool/" style="padding:8px 14px;border:1px solid #d7d2c6;border-radius:8px;color:#0f5132;font-weight:700;text-decoration:none;">هم‌سفری رایگان عتبات و مرزها</a>
      <a href="/tools/" style="padding:8px 14px;border:1px solid #d7d2c6;border-radius:8px;color:#0f5132;font-weight:700;text-decoration:none;">فهرست ابزارها</a>
      <a href="/dossiers/" style="padding:8px 14px;border:1px solid #d7d2c6;border-radius:8px;color:#0f5132;font-weight:700;text-decoration:none;">۷۳ پرونده مستند</a>
      <a href="/newcomer/" style="padding:8px 14px;border:1px solid #d7d2c6;border-radius:8px;color:#0f5132;font-weight:700;text-decoration:none;">مسیر تازه‌وارد</a>
    </nav>
  </div>`;

  let html = templateHtml
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+name=["']description["'][\s\S]*?\/?>/gi, '')
    .replace(/<meta\s+name=["']robots["'][\s\S]*?\/?>/gi, '')
    .replace(/<link\s+rel=["']canonical["'][\s\S]*?\/?>/gi, '')
    .replace(/<meta\s+property=["']og:[^"']+["'][\s\S]*?\/?>/gi, '')
    .replace(/<meta\s+name=["']twitter:[^"']+["'][\s\S]*?\/?>/gi, '')
    .replace(/<script\s+type=["']application\/ld\+json["'][\s\S]*?<\/script>/gi, '');

  html = html.replace(
    /(<meta\s+name=["']viewport["'][^>]*>)/i,
    `$1\n    <title>${escapeHtml(title)}</title>\n    <meta name="description" content="${escapeHtml(desc)}" />\n    <meta name="robots" content="noindex, follow" />`
  );
  html = html.replace(/<div\s+id=["']root["']><\/div>/i, `<div id="root">${body}</div>`);
  return html;
}

function buildUrlSetXml(
  urls: Array<{ loc: string; lastmod: string; changefreq: string; priority: string }>
): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${escapeXml(u.loc)}</loc>
    <lastmod>${escapeXml(u.lastmod)}</lastmod>
    <changefreq>${escapeXml(u.changefreq)}</changefreq>
    <priority>${escapeXml(u.priority)}</priority>
  </url>`
  )
  .join('\n')}
</urlset>
`;
}

function injectLegacyRedirectsIntoHtaccess(
  htaccessPath: string,
  serviceEntries: SeoRouteEntry[],
  dossierRecords: DossierRecord[]
): void {
  if (!fs.existsSync(htaccessPath)) return;
  const content = fs.readFileSync(htaccessPath, 'utf-8');
  const startMarker = '# BEGIN IRAQYAR_LEGACY_SEO_REDIRECTS';
  const endMarker = '# END IRAQYAR_LEGACY_SEO_REDIRECTS';
  const startIdx = content.indexOf(startMarker);
  const endIdx = content.indexOf(endMarker);
  if (startIdx < 0 || endIdx < 0 || endIdx <= startIdx) return;

  const serviceRules = serviceEntries
    .filter((e) => e.catalogId !== undefined)
    .sort((a, b) => (a.catalogId ?? 0) - (b.catalogId ?? 0))
    .map((e) => `    RewriteRule ^p/services/${e.catalogId}\\.html$ ${e.cleanPath} [R=301,L,QSA]`);

  const dossierRules = dossierRecords
    .map((d) => String(d.id || '').replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase())
    .filter(Boolean)
    .sort()
    .map((id) => `    RewriteRule ^p/dossiers/${id}\\.html$ /dossiers/${id}/ [R=301,L,QSA]`);

  const replacement = [startMarker, ...serviceRules, ...dossierRules, `    ${endMarker}`].join('\n');
  const updated =
    content.slice(0, startIdx) + replacement + content.slice(endIdx + endMarker.length);
  fs.writeFileSync(htaccessPath, updated, 'utf-8');
}

/**
 * Synchronizes dist/sw.js precache manifest AFTER prerendering dist/index.html:
 * 1. Updates index.html MD5 revision to match the final prerendered dist/index.html
 * 2. Removes any duplicate entries or files excluded from public_html.zip (assets/aistudio/*, .woff, private routes)
 * Guarantees 100% of SW precached resources exist inside public_html.zip with exact hashes.
 */
function syncServiceWorkerPrecache(distDir: string): { precacheCount: number; indexMd5: string } {
  const swPath = path.join(distDir, 'sw.js');
  const distIndexPath = path.join(distDir, 'index.html');
  const indexMd5 = crypto.createHash('md5').update(fs.readFileSync(distIndexPath)).digest('hex');

  if (!fs.existsSync(swPath)) {
    return { precacheCount: 0, indexMd5 };
  }

  const swContent = fs.readFileSync(swPath, 'utf-8');
  const match = swContent.match(/precacheAndRoute\(\[([\s\S]*?)\]\s*,/);
  if (!match) {
    return { precacheCount: 0, indexMd5 };
  }

  const itemRegex = /\{url:"([^"]+)",revision:(null|"[^"]+")\}/g;
  const deduped = new Map<string, string | null>();
  let m: RegExpExecArray | null;

  while ((m = itemRegex.exec(match[1])) !== null) {
    const url = m[1];
    const rev = m[2] === 'null' ? null : m[2].slice(1, -1);

    // Exclude anything stripped by pack-public-html.mjs or private routes
    if (
      url.startsWith('assets/aistudio/') ||
      url.endsWith('.woff') ||
      url === 'data/rates.json' ||
      url === '404.html' ||
      /^(?:admin|vault|bookmarks|settings)\//i.test(url)
    ) {
      continue;
    }

    const absFile = path.join(distDir, url);
    if (!fs.existsSync(absFile)) {
      continue;
    }

    if (url === 'index.html') {
      deduped.set(url, indexMd5);
    } else if (!deduped.has(url)) {
      if (rev !== null) {
        const realMd5 = crypto.createHash('md5').update(fs.readFileSync(absFile)).digest('hex');
        deduped.set(url, realMd5);
      } else {
        deduped.set(url, null);
      }
    }
  }

  // Ensure index.html is always present with its exact final prerendered MD5
  deduped.set('index.html', indexMd5);

  const rebuiltArray = Array.from(deduped.entries())
    .map(([url, rev]) => `{url:"${url}",revision:${rev === null ? 'null' : `"${rev}"`}}`)
    .join(',');

  const updatedSw = swContent.replace(
    /precacheAndRoute\(\[[\s\S]*?\]\s*,/,
    `precacheAndRoute([${rebuiltArray}],`
  );
  fs.writeFileSync(swPath, updatedSw, 'utf-8');
  return { precacheCount: deduped.size, indexMd5 };
}

export function generateSeoAssets(rootDir = process.cwd()) {
  const distDir = path.resolve(rootDir, 'dist');
  const distIndexPath = path.join(distDir, 'index.html');
  if (!fs.existsSync(distIndexPath)) {
    throw new Error('[generate-seo-assets] dist/index.html not found. Run vite build first.');
  }

  const templateHtml = fs.readFileSync(distIndexPath, 'utf-8');

  // 1. Load real updatedAt dates from public/data/*.json (deterministic content dates — NEVER build timestamp!)
  const dataDir = path.resolve(rootDir, 'public/data');
  const dataFileDates = new Map<string, string>();
  if (fs.existsSync(dataDir)) {
    for (const file of fs.readdirSync(dataDir)) {
      if (!file.endsWith('.json')) continue;
      try {
        const parsed = JSON.parse(fs.readFileSync(path.join(dataDir, file), 'utf-8'));
        const candidate =
          extractGregorianDate(parsed.updatedAt) ||
          extractGregorianDate(parsed.updatedAtGregorian) ||
          extractGregorianDate(parsed.checkedAt) ||
          extractGregorianDate(parsed.generatedAt);
        if (candidate) {
          dataFileDates.set(file, candidate);
        }
      } catch {
        // skip unreadable JSON
      }
    }
  }

  // 2. Load dossiers index (single source of truth for all 73 dossiers)
  const dossiersIndexPath = path.resolve(rootDir, 'public/data/dossiers-index.json');
  let dossiers: DossierRecord[] = [];
  if (fs.existsSync(dossiersIndexPath)) {
    const raw = JSON.parse(fs.readFileSync(dossiersIndexPath, 'utf-8'));
    dossiers = Array.isArray(raw.units) ? raw.units : Array.isArray(raw.dossiers) ? raw.dossiers : [];
  }

  // 3. Assemble complete unified SEO registry with REAL content-derived lastmod dates
  const dossierEntries: Array<{ entry: SeoRouteEntry; lastmod: string }> = dossiers.map((d) => {
    const entry = buildDossierSeoEntry(d);
    const checkedIso = extractGregorianDate(d.checkedAt) || entry.contentLastMod;
    return { entry, lastmod: checkedIso };
  });

  const resolveStaticLastMod = (entry: SeoRouteEntry): string => {
    // Check if entry.dataSource maps to one or more public/data/*.json files with explicit ISO updatedAt
    const matchedFiles = entry.dataSource.match(/[a-z0-9_-]+\.json/gi) ?? [];
    const fileDates = matchedFiles
      .map((f) => dataFileDates.get(f))
      .filter((d): d is string => Boolean(d));
    if (fileDates.length > 0) {
      return maxIsoDate(fileDates, entry.contentLastMod);
    }
    return entry.contentLastMod;
  };

  const allEntries: Array<{ entry: SeoRouteEntry; lastmod: string }> = [
    ...STATIC_SEO_REGISTRY.map((entry) => ({ entry, lastmod: resolveStaticLastMod(entry) })),
    ...dossierEntries,
  ];

  const byPath = new Map<string, SeoRouteEntry>();
  for (const item of allEntries) {
    byPath.set(item.entry.cleanPath, item.entry);
  }

  // 4. Emit prerendered Vite-bootstrapped HTML for EVERY clean route (zero /p/* redirect shells!)
  let prerenderedCount = 0;
  for (const { entry, lastmod } of allEntries) {
    const bodyHtml = buildPrerenderBodyHtml(entry, byPath, dossiers, rootDir);
    const fullHtml = buildPrerenderedHtml(templateHtml, entry, bodyHtml, lastmod);
    if (entry.cleanPath === '/') {
      fs.writeFileSync(distIndexPath, fullHtml, 'utf-8');
    } else {
      const relDir = entry.cleanPath.replace(/^\/|\/$/g, '');
      const targetDir = path.join(distDir, relDir);
      fs.mkdirSync(targetDir, { recursive: true });
      fs.writeFileSync(path.join(targetDir, 'index.html'), fullHtml, 'utf-8');
    }
    prerenderedCount += 1;
  }

  // 5. Emit true 404.html (noindex, follow)
  fs.writeFileSync(path.join(distDir, '404.html'), buildNotFoundHtml(templateHtml), 'utf-8');

  // 6. Emit Modular Sitemaps (only indexable canonical 200 URLs, with real content-based lastmod)
  const groups: Record<
    'core' | 'tools' | 'services' | 'dossiers',
    Array<{ loc: string; lastmod: string; changefreq: string; priority: string }>
  > = {
    core: [],
    tools: [],
    services: [],
    dossiers: [],
  };

  for (const { entry, lastmod } of allEntries) {
    if (!entry.indexable || entry.sitemapGroup === 'none') continue;
    groups[entry.sitemapGroup].push({
      loc: getCanonicalUrl(entry.cleanPath),
      lastmod,
      changefreq: entry.changefreq,
      priority: entry.priority,
    });
  }

  fs.writeFileSync(path.join(distDir, 'sitemap-core.xml'), buildUrlSetXml(groups.core), 'utf-8');
  fs.writeFileSync(path.join(distDir, 'sitemap-tools.xml'), buildUrlSetXml(groups.tools), 'utf-8');
  fs.writeFileSync(path.join(distDir, 'sitemap-services.xml'), buildUrlSetXml(groups.services), 'utf-8');
  fs.writeFileSync(path.join(distDir, 'sitemap-dossiers.xml'), buildUrlSetXml(groups.dossiers), 'utf-8');

  const coreLastMod = maxIsoDate(groups.core.map((u) => u.lastmod));
  const toolsLastMod = maxIsoDate(groups.tools.map((u) => u.lastmod));
  const servicesLastMod = maxIsoDate(groups.services.map((u) => u.lastmod));
  const dossiersLastMod = maxIsoDate(groups.dossiers.map((u) => u.lastmod));

  const sitemapIndexXml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>${SITE_ORIGIN}/sitemap-core.xml</loc>
    <lastmod>${coreLastMod}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${SITE_ORIGIN}/sitemap-tools.xml</loc>
    <lastmod>${toolsLastMod}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${SITE_ORIGIN}/sitemap-services.xml</loc>
    <lastmod>${servicesLastMod}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${SITE_ORIGIN}/sitemap-dossiers.xml</loc>
    <lastmod>${dossiersLastMod}</lastmod>
  </sitemap>
</sitemapindex>
`;
  fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemapIndexXml, 'utf-8');

  // 7. Emit clean robots.txt WITHOUT robots.txt vs noindex contradiction!
  //    - Backend endpoints (/api/, /cron/, /data/rates.json) are Disallowed.
  //    - HTML private routes (/admin/, /vault/, /bookmarks/, /settings/) are intentionally NOT blocked in robots.txt
  //      so crawlers can observe their <meta name="robots" content="noindex, nofollow"> and X-Robots-Tag headers
  //      and cleanly drop/keep them out of the index (zero private data is served in their HTML shell).
  const robotsTxt = `User-agent: *
Allow: /
Disallow: /api/
Disallow: /cron/
Disallow: /data/rates.json

Sitemap: ${SITE_ORIGIN}/sitemap.xml
`;
  fs.writeFileSync(path.join(distDir, 'robots.txt'), robotsTxt, 'utf-8');

  // 8. Emit llms.txt (AI & crawler-friendly high-signal site directory)
  const llmsTxt = `# عراقیار (IraqYar) — ${SITE_ORIGIN}

> عراقیار (emam.my) مرجع مستقل، رایگان و فارسی ابزارهای کاربردی، محاسبه‌گرهای روزمره و ۷۳ پرونده پژوهشی مستند برای ایرانیان مقیم عراق، طلاب حوزه علمیه نجف اشرف، خانواده‌ها و زائران عتبات است.

## Core Public Hubs
- [صفحه اصلی عراقیار](${SITE_ORIGIN}/): داشبورد جامع خدمات، نرخ ارز و طلا و دسترسی سریع به ۹۲ خدمت فعال.
- [هم‌سفری رایگان عتبات و مرزها](${SITE_ORIGIN}/community/free-carpool/): اشتراک رایگان صندلی خالی بین نجف، کربلا، کاظمین، سامرا و مرزهای مهران، شلمچه، چذابه (اهواز) و خسروی.
- [فهرست کامل ابزارها](${SITE_ORIGIN}/tools/): بیش از ۶۰ ابزار محاسباتی و آفلاین (تبدیل دینار و تومان، رجیستری گوشی، طلای ۲۱ عیار، قبض مولده، اوقات شرعی و PDF).
- [راهنماهای ورود و اقامت](${SITE_ORIGIN}/guides/): مدارک ورود، اقامت حوزوی، فحص الوافدین، گواهینامه، حساب بانکی و بطاقة السكن.
- [آرشیو ۷۳ پرونده مستند](${SITE_ORIGIN}/dossiers/): راهنماهای مستند با تاریخ بررسی و منبع معتبر.
- [مسیر تازه‌وارد به عراق](${SITE_ORIGIN}/newcomer/): چک‌لیست گام‌به‌گام هفته اول ورود به نجف، کربلا یا بغداد.
- [شبکه جامعه و همیاری](${SITE_ORIGIN}/community/): هم‌سفری رایگان، مترجم، نیازمندی‌ها، دیوار مهربانی و اعلامیه‌های طلاب.

## Top Tools
- [مبدل چهارارزی دینار، دلار، یورو و تومان](${SITE_ORIGIN}/tools/iraqi-dinar-exchange/)
- [محاسبه‌گر رجیستری گوشی مسافری](${SITE_ORIGIN}/tools/phone-registry-calculator/)
- [مقایسه قیمت طلای ۲۱ عیار عراق با ۱۸ عیار تهران](${SITE_ORIGIN}/tools/gold-price-iraq-iran/)
- [پایش بلیط ارزان پرواز نجف](${SITE_ORIGIN}/tools/najaf-flights/)
- [کدهای سیم‌کارت زین، آسیاسل و کورک](${SITE_ORIGIN}/tools/iraq-sim-ussd/)
- [اوقات شرعی نجف، کربلا و مقایسه افق](${SITE_ORIGIN}/tools/prayer-times-iraq/)
- [تبدیل آفلاین PDF به تصویر و عکس به PDF](${SITE_ORIGIN}/tools/pdf-image-converter/)

## Trust, Transparency & Policies
- [درباره عراقیار](${SITE_ORIGIN}/about/)
- [سیاست ویراستاری و منابع](${SITE_ORIGIN}/editorial-policy/)
- [سیاست حریم خصوصی](${SITE_ORIGIN}/privacy/)
- [شرایط استفاده و حدود مسئولیت](${SITE_ORIGIN}/terms/)
- [تماس و گزارش اصلاح خطا](${SITE_ORIGIN}/contact/)

## Machine-Readable Discovery
- Sitemap Index: ${SITE_ORIGIN}/sitemap.xml
- RSS Feed (Latest Dossiers): ${SITE_ORIGIN}/rss.xml
`;
  fs.writeFileSync(path.join(distDir, 'llms.txt'), llmsTxt, 'utf-8');

  // 9. Emit updated dist/rss.xml with REAL dossier checkedAt dates
  const rssItems = dossiers.slice(0, 30).map((d) => {
    const safeId = String(d.id ?? '').replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase();
    const link = `${SITE_ORIGIN}/dossiers/${safeId}/`;
    const pubDate = isoDateToRfc2822(d.checkedAt || '2026-12-31');
    return `    <item>
      <title>${escapeXml(d.title ?? safeId)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <description>${escapeXml(d.summary ?? d.title ?? '')}</description>
      <category>${escapeXml(d.category ?? d.categoryTitle ?? 'عراقیار')}</category>
      <pubDate>${escapeXml(pubDate)}</pubDate>
    </item>`;
  });

  const rssLastBuild = isoDateToRfc2822(dossiersLastMod);
  const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>عراقیار — آخرین پرونده‌ها و راهنماهای زندگی در عراق</title>
    <link>${SITE_ORIGIN}/</link>
    <atom:link href="${SITE_ORIGIN}/rss.xml" rel="self" type="application/rss+xml" />
    <description>مرجع جامع ابزارها، نرخ ارز و طلا، هم‌سفری رایگان و ۷۳ پرونده مستند ایرانیان مقیم عراق و طلاب نجف.</description>
    <language>fa-IR</language>
    <lastBuildDate>${escapeXml(rssLastBuild)}</lastBuildDate>
${rssItems.join('\n')}
  </channel>
</rss>
`;
  fs.writeFileSync(path.join(distDir, 'rss.xml'), rssXml, 'utf-8');

  // 10. Inject exact 92 service + 73 dossier 301 redirect rules into dist/.htaccess
  injectLegacyRedirectsIntoHtaccess(
    path.join(distDir, '.htaccess'),
    STATIC_SEO_REGISTRY as SeoRouteEntry[],
    dossiers
  );

  // 11. Synchronize Service Worker precache manifest AFTER final dist/index.html prerender & BEFORE ZIP packing!
  const swSync = syncServiceWorkerPrecache(distDir);

  // 12. Auto-export canonical auditable CSVs under docs/seo/ directly from the live registry
  const docsSeoDir = path.resolve(rootDir, 'docs/seo');
  fs.mkdirSync(docsSeoDir, { recursive: true });

  const mappingRows = [
    ['legacy_url', 'legacy_type', 'new_canonical_url', 'http_or_client_action', 'index_policy', 'notes'].join(','),
    [
      'https://www.emam.my/*',
      'duplicate_host',
      'https://emam.my/*',
      '301 Permanent (.htaccess)',
      'index, follow',
      'تجمیع کامل www به دامنه اصلی بدون www',
    ]
      .map(csvCell)
      .join(','),
    [
      'https://emam.my/p/dossiers/',
      'legacy_static_shell',
      'https://emam.my/dossiers/',
      '301 Permanent (.htaccess + server.ts)',
      'index, follow',
      'حذف شل ریدایرکت قدیمی فهرست پرونده‌ها',
    ]
      .map(csvCell)
      .join(','),
  ];

  for (const { entry } of allEntries) {
    if (entry.legacyHash && entry.legacyHash !== '#/') {
      mappingRows.push(
        [
          `${SITE_ORIGIN}/${entry.legacyHash}`,
          'legacy_hash_spa',
          getCanonicalUrl(entry.cleanPath),
          'Client replaceState migration preserving query params (router.ts)',
          entry.robots,
          entry.noindexReason ?? 'مهاجرت بدون خطا به نشانی تمیز دائمی با حفظ پارامترهای کاربردی',
        ]
          .map(csvCell)
          .join(',')
      );
    }
    for (const legacyStatic of entry.legacyStaticPaths) {
      if (legacyStatic === '/p/dossiers/') continue;
      mappingRows.push(
        [
          `${SITE_ORIGIN}${legacyStatic}`,
          'legacy_static_shell',
          getCanonicalUrl(entry.cleanPath),
          '301 Permanent (.htaccess + server.ts)',
          entry.robots,
          'ریدایرکت دائمی از صفحه ریدایرکت قدیمی /p/ به صفحه prerendered واقعی با حفظ query string',
        ]
          .map(csvCell)
          .join(',')
      );
    }
  }

  fs.writeFileSync(path.join(docsSeoDir, '04-URL-MAPPING.csv'), `\uFEFF${mappingRows.join('\n')}\n`, 'utf-8');

  const inventoryRows = [
    [
      'stable_id',
      'url',
      'page_type',
      'primary_keyword',
      'secondary_keywords',
      'search_intent',
      'title',
      'meta_description',
      'h1',
      'schema_type',
      'index_policy',
      'sitemap_group',
      'lastmod',
      'public_source',
      'status',
    ].join(','),
  ];

  for (const { entry, lastmod } of allEntries) {
    inventoryRows.push(
      [
        entry.stableId,
        getCanonicalUrl(entry.cleanPath),
        entry.kind,
        entry.primaryKeyword,
        entry.secondaryKeywords.join(' | '),
        entry.intent,
        entry.seoTitle,
        entry.metaDescription,
        entry.h1,
        entry.schemaType,
        entry.robots,
        entry.sitemapGroup,
        lastmod,
        entry.publicSourceLabel,
        entry.indexable ? 'prerendered_indexable' : 'prerendered_noindex',
      ]
        .map(csvCell)
        .join(',')
    );
  }

  fs.writeFileSync(
    path.join(docsSeoDir, '05-PAGE-SEO-INVENTORY.csv'),
    `\uFEFF${inventoryRows.join('\n')}\n`,
    'utf-8'
  );

  const totalSitemapUrls =
    groups.core.length + groups.tools.length + groups.services.length + groups.dossiers.length;

  console.log(
    `[generate-seo-assets] Prerendered ${prerenderedCount} clean routes + 404.html | SW precache synced (${swSync.precacheCount} entries, index MD5=${swSync.indexMd5.slice(0, 10)}) | Sitemap Index: ${totalSitemapUrls} URLs (core=${groups.core.length}, tools=${groups.tools.length}, services=${groups.services.length}, dossiers=${groups.dossiers.length}) | robots.txt, llms.txt, rss.xml, .htaccess (92+73 exact 301s), and CSV inventories updated.`
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  generateSeoAssets();
}
