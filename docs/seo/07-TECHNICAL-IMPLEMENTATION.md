# مستند پیاده‌سازی فنی سئو (`07-TECHNICAL-IMPLEMENTATION`)

این سند خلاصه فنی دقیق تمام تغییرات کد، اسکریپت‌ها، قواعد سرور و زیرساخت build را برای بازبینی مستقل ثبت می‌کند.

---

## ۱. فایل‌های جدید ایجادشده
| مسیر فایل | نقش فنی |
|---|---|
| `public/og-iraqyar.jpg` | تصویر برند اشتراک‌گذاری استاندارد `1200×630` (`95 KB`) برای OpenGraph و Twitter Card |
| `src/lib/seoRegistry.ts` | منبع واحد حقیقت برای ۱۹۴ مسیر (۱۸۹ قابل ایندکس + ۵ `noindex`) شامل اسلاگ تمیز، نگاشت مسیر قدیمی، کلیدواژه، عنوان، توضیحات، `H1`، نوع Schema و گروه Sitemap |
| `src/lib/seoHead.ts` | مدیر پویا `<head>` و گراف `application/ld+json` در هنگام ناوبری کلاینتی SPA (با تفکیک دقیق `index`/`noindex` و `BreadcrumbList`) |
| `src/lib/seoRegistry.test.ts` | تست‌های واحد برای یکتایی اسلاگ/کانونیکال، پوشش کل سرویس‌ها، نگاشت مسیرهای قدیمی `#/...` و `/p/services/*.html` (از جمله سرویس ۶۵ `free-carpool`) و صحت مسیر ۴۰۴ |
| `src/pages/TrustPages.tsx` | ۵ صفحه کامل اعتماد E-E-A-T (`/about/`, `/contact/`, `/privacy/`, `/terms/`, `/editorial-policy/`) |
| `src/pages/CategoryHubPage.tsx` | ۱۲ صفحه هاب دسته‌بندی موضوعی (`/categories/<slug>/`) + هاب‌های `/tools/` و `/community/` با لینک‌های داخلی قابل خزش `<a href>` |
| `src/pages/NotFoundPage.tsx` | صفحه اختصاصی `404` با متا `noindex, follow` و پیوندهای بازگشت مفید (حذف Soft 404) |
| `scripts/generate-seo-assets.ts` | تولیدکننده زمان Build: پیش‌رندر ۱۹۴ فایل `index.html` + `404.html`، نقشه سایت ماژولار (`sitemap.xml` + ۴ نقشه فرزند)، `robots.txt`، `llms.txt`، `rss.xml`، تزریق ۹۲ قاعده `301` در `dist/.htaccess` و تولید خودکار `04-URL-MAPPING.csv` و `05-PAGE-SEO-INVENTORY.csv` |
| `scripts/seo-check.ts` | دروازه کنترل کیفیت خودکار (`npm run seo:check`) با خروجی `docs/seo/seo-check-report.json` |

---

## ۲. فایل‌های کلیدی به‌روزرسانی‌شده
| مسیر فایل | خلاصه تغییرات فنی |
|---|---|
| `src/lib/router.ts` | پشتیبانی کامل از History API (`pushState`/`replaceState`) با URLهای تمیز بدون Hash، حفظ query string ضروری، تبدیل خودکار مسیرهای قدیمی `#/...` و `/p/*` (با نگاشت دقیق `catalogId`) و ارجاع مسیر ناشناخته به `#/404` |
| `src/App.tsx` | اتصال `popstate` و `hashchange`، فراخوانی `applySeoHead` و `recordSessionAcquisition` در تغییر مسیر، رندر Trust Pages، Category/Tools/Community Hubs و `NotFoundPage` |
| `src/lib/catTheme.ts` | گسترش `resolveRouteMeta` برای همه مسیرهای جدید و صفحه ۴۰۴ |
| `src/components/Layout.tsx` | لینک لوگوی `/` تمیز و افزودن فوتر کامل با لینک‌های `<a href>` قابل خزش برای صفحات اعتماد و هاب‌ها |
| `src/lib/analytics.ts` | افزودن ردیابی محلی منبع ورود ارگانیک (`organic` / `direct` / `referral` / `social`) و مسیر فرود بدون جمع‌آوری PII یا IP |
| `src/pages/AdminReviewPage.tsx` | افزودن تب اختصاصی ادمین (`isAdmin` محافظت‌شده) «پایش و کنترل SEO» با پیش‌نمایش SERP، بررسی تکراری بودن عنوان/توضیحات، گزارش محلی جذب ارگانیک، تذکر صادقانه تفکیک از GSC و خروجی JSON ممیزی |
| `src/lib/dataLoader.ts` | اصلاح مسیرهای بارگذاری داده از `./data` و `./api/rates` به مسیرهای مطلق `/data` و `/api/rates` برای عملکرد بی‌نقص در URLهای تودرتو |
| `src/lib/dossiers.ts` | اصلاح `fetch` فهرست و متن پرونده‌ها از `./data/...` به `/data/...` |
| `src/lib/offlinePack.ts` | تضمین شروع `base` از `/` برای دانلود بسته آفلاین از هر مسیر تودرتو |
| `src/pages/tools/EconomyAndUtilitySuitePage.tsx` | تبدیل `./api/weather-aqi`, `./api/gold-live`, `./api/flight-deals` به `/api/...` |
| `index.html` | ارتقا به تصویر `og-iraqyar.jpg` (`1200×630`)، حذف `<meta name="keywords">` منسوخ، تکمیل `robots` و گراف JSON-LD با حفظ املاهای جایگزین برند |
| `vite.config.ts` | تغییر `base: '/'` و افزودن مسیرهای `/sitemap*.xml`, `/robots.txt`, `/llms.txt`, `/rss.xml`, `/404.html`, `/p/` به `navigateFallbackDenylist` |
| `public/.htaccess` | افزودن ریدایرکت `301` از `www.emam.my` به `emam.my`، نشانگر تزریق ۹۲ ریدایرکت `301` برای `/p/services/*.html` و قانون عمومی `/p/dossiers/*.html`، نرمال‌سازی Trailing Slash، `ErrorDocument 404 /404.html`، هدر `X-Robots-Tag: noindex, nofollow` روی مسیرهای خصوصی و فشرده‌سازی `mod_deflate` با حفظ کامل قواعد PHP API و Cron |
| `server.ts` | آینه‌سازی قواعد `.htaccess` در محیط Node/Express (ریدایرکت `301` برای `/p/*` و Trailing Slash، هدر `X-Robots-Tag` و پاسخ واقعی `HTTP 404` با `dist/404.html` در حالت Production) |
| `package.json` و `public/data/site.json` | ارتقا نسخه به `1.1.0`، افزودن اسکریپت `"seo:check": "npx tsx scripts/seo-check.ts"` و اتصال `generate-seo-assets.ts` به `npm run build` |

---

## ۳. تصمیمات مهم رفع اشکال در حین پیاده‌سازی
1. **سرویس ۶۵ (`هم‌سفری رایگان`)**: در کاتالوگ مسیر داخلی این سرویس `#/community/ziyarat` است نه `#/tool/65`. تست واحد `seoRegistry.test.ts` این ناهماهنگی را کشف کرد و نگاشت `/p/services/65.html` در `router.ts` و `server.ts` از طریق جستجو روی `catalogId` به `/community/free-carpool/` اصلاح شد.
2. **واکشی نسبی `./data/` روی مسیرهای تودرتو**: تست واقعی Playwright روی سرور Production (`http://127.0.0.1:3099/tools/iraqi-dinar-exchange/`) ۲۴ خطای `404` روی فایل‌های JSON/API کشف کرد که ناشی از مسیر نسبی `./data` و `./api` در SPA بود. با تبدیل تمام fetchها به `/data/...` و `/api/...` و تست مجدد، تعداد خطاهای کنسول در تمام مسیرهای تودرتو به **۰ خطا** رسید.
3. **حفظ داده‌های زنده در بسته انتشار (`public_html.zip`)**: اسکریپت `scripts/package-public-html.mjs` همچنان `data/rates.json`، `api/config.php`، `.env` و فایل‌های حساس را از ZIP حذف می‌کند تا در هنگام استقرار روی DirectAdmin نرخ‌های زنده و کلیدهای سرور بازنویسی نشوند.


---

## تغییرات فنی افزوده‌شده در نسخه v1.1.1

| فایل / ماژول | نقش فنی در نسخه `v1.1.1` |
|---|---|
| `package-lock.json` (و حذف `bun.lock`) | یکسان‌سازی مدیریت وابستگی روی `npm ci` و کش استاندارد `actions/setup-node` در CI |
| `.github/workflows/ci.yml` | اتصال اجباری `npm run seo:check`، تولید `public_html.zip.sha256`، آپلود Artifact با نام `iraqyar-directadmin-v1.1.1` و افزودن job مستقل `apache-directadmin-e2e` (Apache 2.4 + PHP) |
| `scripts/test-apache-htaccess.sh` | مجموعه تست خودکار Apache 2.4 + PHP روی بسته استخراج‌شده `public_html.zip` برای آزمایش `.htaccess`، `200/301/404/403`، `www → non-www`، `X-Robots-Tag` و APIهای PHP |
| `src/data/validDossiers.ts` | رجیستری همگام ۷۳ شناسه معتبر پرونده و تاریخ‌های `checkedAt` برای رد شناسه‌های نامعتبر با ۴۰۴ واقعی |
| `src/data/serviceSeoContent.ts` | منبع واحد محتوای اختصاصی فارسی خدمات (کاربرد، گام‌به‌گام، روش محاسبه، منابع، محدودیت‌ها) بدون هیچ مسیر فایل یا واژه فنی |
| `src/components/ServiceSeoContextPanel.tsx` | رندر محتوای راهنما، مسیر ناوبری و لینک‌های مرتبط `<a href>` در React برای تضمین ۱۰۰٪ هماهنگی پیش‌رندر و کلاینت |
| `src/lib/router.ts` & `src/App.tsx` | حفظ Query Parameters در مهاجرت Hash و مسیریابی تمیز (`mergeQueryStrings` / `canonicalSearch`) و هدایت شناسه‌های نامعتبر به `NotFoundPage` + `noindex, follow` |
| `vite.config.ts` | حذف `includeAssets` تکراری، حذف `*.woff` و `assets/aistudio/*` و مسیرهای خصوصی از Precache و محدودسازی کش API صرفاً به APIهای عمومی خواندنی (`NetworkOnly` برای همه APIهای حساس و مسیرهای خصوصی) |
| `scripts/generate-seo-assets.ts` | استخراج `lastmod` میلادی واقعی، تولید ۹۲+۷۳ قاعده دقیق `301` در `dist/.htaccess`، اجرای `syncServiceWorkerPrecache` پس از پیش‌رندر، و تولید `04-URL-MAPPING.csv` و `05-PAGE-SEO-INVENTORY.csv` |
| `scripts/seo-check.ts` | گیت جامع: بررسی ۱۹۴ HTML، اعتبارسنجی معنایی JSON-LD، نبود نشت فنی، نبود تضاد `robots.txt`/`noindex`، تاریخ‌های میلادی `lastmod`، تطابق ۹۳ فایل `sw.js` ↔ `dist/` ↔ `public_html.zip` و تست HTTP واقعی (`200/301/404/X-Robots-Tag`) |
| `src/pages/DossiersPage.tsx` | افزودن اسکلتون `min-h-[75vh]` در حالت بارگذاری برای کاهش CLS و کپی نشانی تمیز `/dossiers/<id>/` |
