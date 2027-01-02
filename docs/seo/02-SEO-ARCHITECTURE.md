# معماری سئو و ساختار نشانی‌های عراقیار (`02-SEO-ARCHITECTURE`)

## ۱. اصل کلیدی طراحی: سازگاری کامل با DirectAdmin بدون نیاز به Node.js دائمی
عراقیار در محیط عملیاتی روی هاست اشتراکی DirectAdmin (LiteSpeed/Apache + PHP) اجرا می‌شود. بنابراین به‌جای تکیه بر سرور SSR دائمی Node.js، از **معماری Build-Time Static Prerendered SPA (معماری هیبریدی)** استفاده شده است:

1. **در زمان Build (`npm run build`)**:
   - Vite باندل کامل React + PWA را با `base: '/'` در `dist/` می‌سازد.
   - اسکریپت `scripts/generate-seo-assets.ts` برای هر یک از **۱۹۴ مسیر ثبت‌شده** (۱۸۹ مسیر عمومی قابل ایندکس + ۵ مسیر خصوصی `noindex`) یک فایل مستقل `dist/<path>/index.html` و همچنین `dist/404.html` تولید می‌کند.
   - هر فایل HTML از خروجی اصلی Vite (`dist/index.html`) مشتق می‌شود و پیش از اجرا شدن جاوااسکریپت شامل موارد زیر است:
     - `<title>` و `<meta name="description">` اختصاصی و یکتا
     - `<link rel="canonical">` مطلق با اسلش پایانی (`https://emam.my/.../`)
     - `<meta name="robots">` دقیق (`index, follow` یا `noindex, nofollow` یا `noindex, follow`)
     - تگ‌های کامل OpenGraph و Twitter Card با تصویر `https://emam.my/og-iraqyar.jpg` (`1200×630`)
     - بلوک کامل JSON-LD معتبر (Schema.org) متناسب با نوع صفحه
     - محتوای واقعی HTML سمانتیک درون `<div id="root">` (شامل `<h1>`، چکیده، Breadcrumb و لینک‌های داخلی قابل خزش بدون نیاز به اجرای JS) که هنگام hydrate شدن اپلیکیشن React به‌صورت یکپارچه به رابط تعاملی کامل تبدیل می‌شود.

2. **در سمت سرور (`.htaccess` در DirectAdmin و آینه آن در `server.ts`)**:
   - ریدایرکت دائمی `301` از `www.emam.my` به `https://emam.my`.
   - ریدایرکت دائمی `301` از تمامی مسیرهای قدیمی `/p/services/*.html` (۹۲ قانون دقیق تزریق‌شده در Build) و `/p/dossiers/<id>.html` به URLهای تمیز جدید.
   - ریدایرکت `301` برای نرمال‌سازی اسلش پایانی (Trailing Slash) روی مسیرهای بدون پسوند فایل (به‌جز `/api/`, `/data/`, `/assets/`, `/cron/`, `/.well-known/`).
   - پاسخ واقعی `HTTP 404` از طریق `ErrorDocument 404 /404.html` برای هر مسیر نامعتبر — **حذف کامل Soft 404**.
   - ارسال هدر امنیتی `X-Robots-Tag: noindex, nofollow` روی مسیرهای خصوصی (`/admin/`, `/vault/`, `/bookmarks/`, `/settings/`).
   - حفظ کامل قوانین PHP API، Cron و استثناهای فایل‌های تأیید مالکیت (`google*.html`, `.well-known/*`).

---

## ۲. ساختار سلسله‌مراتبی URLهای تمیز (بدون Hash)

| الگوی مسیر | تعداد صفحات | سیاست Index | نوع Schema اصلی | کاربرد |
|---|---:|---|---|---|
| `/` | ۱ | `index, follow` | `WebSite`, `Organization`, `WebApplication` | صفحه اصلی |
| `/tools/` و `/tools/<slug>/` | ۱ + ۶۲ | `index, follow` | `CollectionPage` / `WebApplication` + `BreadcrumbList` | فهرست و ۶۲ ابزار و محاسبه‌گر |
| `/guides/` و `/guides/<slug>/` | ۱ + ۸ | `index, follow` | `CollectionPage` / `Article` + `BreadcrumbList` | راهنماهای اقامت و امور اداری |
| `/dossiers/` و `/dossiers/<id>/` | ۱ + ۷۳ | `index, follow` | `CollectionPage` / `Article` + `BreadcrumbList` | ۷۳ پرونده پژوهشی مستند |
| `/directory/<slug>/` | ۷ | `index, follow` | `CollectionPage` + `BreadcrumbList` | بانک مدارس، حوزه‌ها، درمان و نمایندگی‌ها |
| `/links/<slug>/` | ۴ | `index, follow` | `CollectionPage` + `BreadcrumbList` | پرتال امن پیوندها و کانال‌های معتبر |
| `/community/` و `/community/<slug>/` | ۱ + ۷ | `index, follow` | `CollectionPage` / `WebPage` + `BreadcrumbList` | هاب جامعه، هم‌سفری رایگان عتبات و مرزها و تابلوها |
| `/categories/<slug>/` | ۱۲ | `index, follow` | `CollectionPage` + `ItemList` + `BreadcrumbList` | ۱۲ صفحه مرجع خوشه‌های موضوعی |
| `/newcomer/`, `/about/`, `/contact/`, `/privacy/`, `/terms/`, `/editorial-policy/`, `/offline/`, `/feedback/` | ۸ | `index, follow` | `WebPage` / `AboutPage` / `ContactPage` | صفحات اعتماد E-E-A-T، تازه‌وارد و راهنمای آفلاین |
| `/admin/`, `/vault/`, `/bookmarks/`, `/settings/` | ۴ | `noindex, nofollow` | — | صفحات خصوصی/مدیریتی |
| `/404/` و `404.html` | ۱ | `noindex, follow` | — | صفحه خطای واقعی ۴۰۴ |
| **مجموع رجیستری** | **۱۹۴** | **۱۸۹ Indexable + ۵ Noindex** | — | — |

---

## ۳. منبع واحد حقیقت (Single Source of Truth)
فایل `src/lib/seoRegistry.ts` به همراه `public/data/dossiers-index.json` تنها منبع واحد برای:
1. مسیریابی تمیز History API و تبدیل مسیرهای قدیمی `#/...` در `src/lib/router.ts`
2. مدیریت پویا `<head>` و `JSON-LD` در هنگام ناوبری SPA (`src/lib/seoHead.ts`)
3. تولید ۱۹۴ صفحه HTML پیش‌رندر‌شده، نقشه سایت ماژولار، `llms.txt` و `04-URL-MAPPING.csv` / `05-PAGE-SEO-INVENTORY.csv` (`scripts/generate-seo-assets.ts`)
4. ممیزی خودکار `npm run seo:check` (`scripts/seo-check.ts`)
5. پنل پایش سئو در تب ادمین (`src/pages/AdminReviewPage.tsx`)

---

## ۴. معماری Sitemap ماژولار و کنترل خزنده‌ها
- `sitemap.xml` (Sitemap Index) ارجاع‌دهنده به ۴ نقشه سایت تخصصی با جمع دقیق **۱۸۹ URL** (۱۰۰٪ مطابق صفحات قابل ایندکس):
  - `sitemap-core.xml`: ۲۴ نشانی (صفحه اصلی، هاب‌ها، ۱۲ دسته‌بندی، صفحات اعتماد و تازه‌وارد)
  - `sitemap-tools.xml`: ۶۳ نشانی (هاب ابزارها + ۶۲ ابزار)
  - `sitemap-services.xml`: ۲۹ نشانی (راهنماها، بانک‌های اطلاعاتی، پیوندها و جامعه)
  - `sitemap-dossiers.xml`: ۷۳ نشانی (تمامی پرونده‌های مستند با تاریخ واقعی `checkedAt`)
- `robots.txt`: اجازه خزش کل محتوای عمومی و دارایی‌های CSS/JS/تصاویر، مسدودسازی مسیرهای خصوصی (`/admin/`, `/vault/`, `/bookmarks/`, `/settings/`, `/api/`, `/cron/`), ارجاع به `https://emam.my/sitemap.xml`.
- `llms.txt`: راهنمای ساختاریافته برای موتورهای پاسخ‌دهی هوش مصنوعی (AEO/GEO) با پیوند مستقیم به صفحات اصلی، سیاست منابع و فهرست پرونده‌ها.

---

## ۵. سازگاری با PWA و مسیرهای تو در تو (Nested Routes)
- `vite.config.ts` با `base: '/'` و `navigateFallbackDenylist` گسترده (شامل `/api/`, `/data/`, `/cron/`, `/sitemap*.xml`, `/robots.txt`, `/llms.txt`, `/rss.xml`, `/404.html`, `/p/`) تنظیم شد تا Service Worker هرگز مانع دسترسی خزنده‌ها یا پاسخ‌های سرور نشود.
- تمامی فراخوانی‌های `fetch` برای فایل‌های داده و API در `dataLoader.ts`, `dossiers.ts`, `offlinePack.ts` و `EconomyAndUtilitySuitePage.tsx` از مسیر نسبی `./data/` و `./api/` به مسیر ریشه‌ای مطلق `/data/` و `/api/` تبدیل شدند تا در تمام سطوح تو در تو (مانند `/tools/iraqi-dinar-exchange/` و `/dossiers/01-01-phone-registry-1405/`) با **صفر خطای ۴۰۴** بارگذاری شوند.


---

## تکمیل و اصلاحات معماری در نسخه v1.1.1 (پس از ممیزی مستقل v1.1.0)

1. **ترتیب دقیق خط لوله Build و همگام‌سازی Precache**:
   `bump-build.mjs` ← `vite build` ← `generate-seo-assets.ts` (پیش‌رندر ۱۹۴ مسیر + همگام‌سازی `dist/sw.js` با MD5 واقعی `dist/index.html` و حذف فایل‌های مستثنا از ZIP) ← `pack-public-html.mjs` ← `seo-check.ts` (گیت مسدودکننده Build/CI).
2. **رفع تضاد `robots.txt` و `noindex`**:
   مسیرهای HTML خصوصی (`/admin/`, `/vault/`, `/bookmarks/`, `/settings/`) از `Disallow` در `robots.txt` حذف شدند تا گوگل بتواند `<meta name="robots" content="noindex, nofollow">` و `X-Robots-Tag: noindex, nofollow` را ببیند. مسیرهای غیرHTML (`/api/`, `/cron/`, `/data/rates.json`) همچنان `Disallow` باقی ماندند.
3. **حذف ریدایرکت کور پرونده‌ها در `.htaccess` و `server.ts`**:
   قاعده کلّی `^p/dossiers/([a-zA-Z0-9_-]+)\.html$` حذف و با ۹۲ قاعده `301` دقیق برای خدمات و ۷۳ قاعده `301` دقیق برای پرونده‌های معتبر (`src/data/validDossiers.ts`) جایگزین شد تا هر شناسه نامعتبر مستقیماً HTTP `404` برگرداند.
4. **یکپارچگی محتوای پیش‌رندرشده با React (`ServiceSeoContextPanel`)**:
   ماژول `src/data/serviceSeoContent.ts` منبع واحد تولید متن اختصاصی خدمات هم در HTML پیش‌رندرشده و هم در کامپوننت `ServiceSeoContextPanel.tsx` است تا پس از اجرای JS هیچ بخش کلیدی (کاربرد، راهنما، روش محاسبه، منابع، محدودیت‌ها و لینک‌های مرتبط) ناپدید نشود.
5. **تاریخ‌های `lastmod` و `dateModified` میلادی مبتنی بر تغییر محتوا**:
   تاریخ‌ها صرفاً از تاریخ‌های میلادی ISO-8601 فایل‌های داده و ۷۳ پرونده استخراج می‌شوند و هیچ تاریخ شمسی یا تاریخ لحظه Build وارد Sitemap یا Schema نمی‌شود.
