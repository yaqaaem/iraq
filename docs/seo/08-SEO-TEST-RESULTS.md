# نتایج آزمایش‌های SEO، رگرسیون ۹۲ خدمت و PWA — نسخه v1.1.1

این سند صرفاً شامل **خروجی‌های واقعیِ اجراشده در همین محیط (Build v1.1.1)** است. هر موردی که در این Sandbox قابل اجرا نبوده (از جمله باینری Apache/PHP و Google Search Console زنده) صریحاً با وضعیت `BLOCKED` ثبت شده است و `PASS` اعلام **نشده** است.

---

## ۱. تست‌های واحد، موتورهای محاسباتی، یکپارچگی محتوا و قواعد امنیتی

| دستور | نتیجه واقعی | جزئیات |
|---|---|---|
| `npm test` (Vitest) | **PASS** | ۷ فایل تست، **۴۸/۴۸ تست موفق** (شامل تست حفظ Query Parameters، رد شناسه‌های نامعتبر پرونده، عدم نشت واژگان فنی در محتوای خدمات، اعتبار Schema و مسیرهای هم‌سفری) |
| `npm run lint` (`tsc --noEmit`) | **PASS** | **۰ خطای TypeScript** |
| `npx tsx scripts/verify-v5-engines.ts` | **PASS** | **۳/۳** تأیید ۹۲ خدمت فعال بدون تکرار و صحت موتورهای مالی/ارزی |
| `node scripts/check-content-upgrade.mjs` | **PASS** | ۷۳ پرونده، ۲۰۰+ اصطلاح، ۱۵۰+ عبارت، ۱۵ الگو، ۶ مدرسه |
| `node scripts/check-content-runtime.mjs` | **PASS** | ۹۲ مسیر، تعطیلات ۲۰۲۷، محاسبات ارز/گمرک/فقه/طلا |
| `npx eslint firestore.rules` | **PASS** | **۰ خطا** در قواعد امنیتی Firestore |
| `php -l deploy-directadmin/api/*.php` | **BLOCKED (Sandbox)** | باینری `php` در Sandbox نصب نیست؛ به‌صورت الزامی در job `quality-and-build` و `apache-directadmin-e2e` در `.github/workflows/ci.yml` اجرا می‌شود. |

---

## ۲. گیت خودکار Build و SEO (`npm run build` ← متصل به `npm run seo:check`)

در نسخه `v1.1.1` دستور `npx tsx scripts/seo-check.ts` مستقیماً انتهای زنجیره `npm run build` و همچنین به عنوان گام مسدودکننده در `.github/workflows/ci.yml` متصل شده است؛ هر خطای حیاتی SEO باعث خروج با کد غیرصفر و توقف تحویل نسخه می‌شود.

خلاصه خروجی واقعی `docs/seo/seo-check-report.json`:
- **وضعیت کلی (`status`)**: **`PASS`** (`criticalFailures: 0`, `warnings: 0`)
- **فایل‌های HTML پیش‌رندرشده**: **۱۹۴ فایل** (۱۸۹ قابل ایندکس + ۵ `noindex`) + `404.html`
- **اعتبارسنجی معنایی JSON-LD (`validateSchemaGraph`)**: **۱۸۹/۱۸۹** صفحه قابل ایندکس دارای گراف معنایی معتبر (`@context`, `@graph`, `WebSite`, `Organization` با `url` و `logo: ImageObject 1200×630`, `BreadcrumbList` حداقل ۲ مورد، `WebPage` با `mainEntityOfPage` و `dateModified` میلادی، و نود اختصاصی نوع صفحه بدون هرگونه `AggregateRating` ساختگی)
- **بازرسی نشت واژگان فنی در HTML قابل مشاهده کاربر**: **۰ مورد** (`public/data/`, `.json`, `.ts`, `/api/`, `client-side`, `Firebase Firestore`) — در اولین اجرا یک مورد باقی‌مانده (`rates.json` در متن پرونده `05-04-cost-of-living-2026`) توسط همین گیت کشف و اصلاح شد.
- **بازرسی تاریخ‌های `lastmod` نقشه سایت**: **۴ تاریخ متمایز واقعی میلادی (ISO-8601)** استخراج‌شده از محتوا و پرونده‌ها:
  - `2026-12-25`، `2026-12-31`، `2027-01-01`، `2027-01-02`
  - تاریخ شمسی `1405-10-04` که در اجرای اولیه از `rates.json` خوانده شده بود کشف و با قید سخت‌گیرانه میلادی `^20\d{2}-...` مسدود و برطرف شد.
  - مقدار `lastmod` در `sitemap.xml` دقیقاً برابر حداکثر تاریخ هر نقشه فرزند است (`core=24`, `tools=63`, `services=29`, `dossiers=73`, جمع `189`).
- **بررسی تضاد `robots.txt` و `noindex`**: **۰ تضاد** — مسیرهای `/admin/`, `/vault/`, `/bookmarks/`, `/settings/` دیگر در `robots.txt` با `Disallow` مسدود نیستند تا گوگل بتواند `<meta name="robots" content="noindex, nofollow">` و هدر `X-Robots-Tag` را ببیند؛ مسیرهای غیرHTML (`/api/`, `/cron/`, `/data/rates.json`) همچنان `Disallow` هستند.
- **بررسی لینک‌های داخلی (`brokenInternalLinks`)**: **۰ لینک خراب** در ۱۹۴ صفحه.
- **تطابق کامل Service Worker Precache ↔ `dist/` ↔ `public_html.zip`**:
  - **۹۳/۹۳** منبع ثبت‌شده در `dist/sw.js` دقیقاً در `dist/` و در `public_html.zip` موجودند.
  - هش MD5 فایل پیش‌رندرشده `dist/index.html` پس از پیش‌رندر مجدداً در `dist/sw.js` همگام‌سازی و در `seo:check` تأیید شده است.
  - **۰** فایل ممنوعه (`assets/aistudio/*`, `*.woff`, `admin/*`, `vault/*`, `data/rates.json`, `config.php`, `.env`) در Precache یا ZIP وجود ندارد.
- **بررسی HTTP واقعی روی سرور محلی `seo:check`**:
  - **۱۸۹/۱۸۹** مسیر قابل ایندکس ← HTTP `200` + `Content-Type: text/html`
  - **۵/۵** ریدایرکت `301` با حفظ Query String (`/p/services/1.html?amount=50000`، `/p/dossiers/01-01-phone-registry-1405.html?ref=share` و اسلش پایانی)
  - **۴/۴** مسیر نامعتبر (شامل `/p/dossiers/nonexistent-dossier-999.html` و `/dossiers/nonexistent-dossier-999/`) ← HTTP `404` واقعی
  - **۴/۴** مسیر خصوصی (`/admin/`, `/vault/`, `/bookmarks/`, `/settings/`) ← هدر `X-Robots-Tag: noindex, nofollow`

---

## ۳. آزمایش واقعی مرورگر Chromium روی تمام ۹۲ خدمت فعال، تعامل، ۴۰۴ و PWA

آزمایش با **Headless Chromium واقعی (`playwright-cli`)** روی سرور Production (`NODE_ENV=production node_modules/.bin/tsx server.ts`) انجام شد:

### الف) پوشش کامل ۹۲ خدمت فعال و هماهنگی پیش‌رندر با React
- **تعداد خدمات بررسی‌شده در مرورگر واقعی**: **۹۲ از ۹۲ خدمت فعال** (۶۳ ابزار + ۲۹ خدمت/جامعه از نقشه‌های سایت)
- **نتیجه**: **۹۲/۹۲ PASS (`serviceFailuresCount: 0`, `pageErrorsCount: 0`)**
  - هر ۹۲ مسیر با HTTP `200` بارگذاری شدند.
  - در هر ۹۲ مسیر پس از اجرای کامل React، پنل محتوای اختصاصی `[data-seo-context-panel="true"]` (شامل مسیر ناوبری، توضیح کاربرد، راهنمای گام‌به‌گام، روش محاسبه/بررسی، منابع معتبر، محدودیت‌ها، تاریخ بازبینی و لینک‌های مرتبط `<a>`) در DOM باقی ماند (**۹۲/۹۲**).
  - در متن قابل مشاهده کاربر (`document.body.innerText`) هیچ واژه فنی (`public/data/`, `.json`, `.ts`, `/api/`, `client-side`, `Firebase Firestore`) دیده نشد (**۰ نشت**).
  - تگ `<link rel="canonical">` در تمام ۹۲ صفحه با مسیر تمیز فعلی منطبق بود.

### ب) رگرسیون ابزارهای کلیدی، APIها، احراز هویت و مسیرهای قدیمی
| مورد آزمایش | نتیجه واقعی | شاهد |
|---|---|---|
| APIهای Express (`/api/health`, `/api/rates`, `/api/rates-history`, `/api/gold-live`, `/api/flight-deals`, `/api/weather-aqi?city=najaf`, `/api/stats/popular`) | **PASS (۷/۷)** | پاسخ HTTP `200` روی سرور Production |
| ریدایرکت قدیمی `/p/services/1.html?amount=50000&from=IQD` | **PASS** | HTTP `301` → `Location: /tools/iraqi-dinar-exchange/?amount=50000&from=IQD` |
| مهاجرت Hash با Query String (`/#/tool/1?amount=50000&from=IQD`) | **PASS** | تبدیل خودکار به `pathname: "/tools/iraqi-dinar-exchange/"`, `search: "?amount=50000&from=IQD"`, `hash: ""` |
| پرونده نامعتبر (`/dossiers/nonexistent-dossier-999/` بدون SW) | **PASS** | HTTP `404` واقعی + صفحه ۴۰۴ + `robots: noindex, follow` |
| پرونده نامعتبر قدیمی (`/p/dossiers/invalid-999.html`) | **PASS** | HTTP `404` مستقیم (حذف ریدایرکت کور) |
| Hash نامعتبر (`/#/dossier/nonexistent-hash-999`) | **PASS** | صفحه `NotFoundPage` + `robots: noindex, follow` |
| تعامل واقعی مبدل ارز (`/tools/iraqi-dinar-exchange/`) | **PASS** | ورود عدد `50000` و رندر نتیجه در **`79 ms`** |
| ابزارهای کلیدی (رجیستری، طلای ۲۱ عیار، پرواز نجف، تبدیل PDF، هم‌سفری رایگان، نیازمندی‌ها، اعلامیه‌های طلاب، پرونده رجیستری ۱۴۰۵) | **PASS (۸/۸)** | HTTP `200` و رندر کامل بدون خطا |
| حفاظت `/admin/` و `/vault/` | **PASS** | نمایش گیت احراز هویت مدیر در `/admin/` بدون افشای رکوردها + `noindex, nofollow` در هر دو مسیر |

### ج) آزمایش واقعی نصب PWA، کشینگ آفلاین و عدم کش داده‌های حساس
- **ثبت و فعال‌سازی Service Worker (`/sw.js`)**: **PASS** (`activeState: "activated"`)
- **تعداد منابع در کش Precache واقعی مرورگر (`workbox-precache-v2`)**: **۹۳ منبع** (تطابق ۱۰۰٪ با `sw.js` و `public_html.zip` بدون هیچ خطای ۴۰۴ هنگام نصب)
- **عدم کش داده‌های حساس و مسیرهای خصوصی**: **PASS (`forbiddenCached: []`)**
  - پس از درخواست واقعی به `/admin/`, `/vault/`, `/api/health`, `/api/stats/popular`, `/api/dev-export/status` هیچ‌یک در Cache Storage ذخیره نشدند.
  - تنها APIهای عمومی و خواندنی بازار (`/api/rates`, `/api/rates-history`, `/api/gold-live`, `/api/flight-deals`, `/api/weather-aqi`) در کش `iraqyar-public-market-cache` (حداکثر ۶ ساعت، راهبرد `NetworkFirst`) برای شرایط قطع اینترنت مرزی قرار گرفتند.
- **عملکرد آفلاین واقعی (`context.setOffline(true)`)**: **PASS** — بارگذاری مجدد صفحه اصلی در حالت قطع کامل شبکه با وضعیت `200` و عنوان «عراقیار» از کش Service Worker پاسخ داد.

---

## ۴. موارد خارج از توان Sandbox (ثبت شفاف `BLOCKED`)

| مورد | وضعیت | توضیح و راهکار پیاده‌سازی‌شده |
|---|---|---|
| اجرای زنده Apache 2.4 + `.htaccess` + PHP APIs | **BLOCKED (Sandbox) / READY IN CI** | در کانتینر AI Studio باینری‌های `apache2` و `php` نصب نیستند. اسکریپت کامل `scripts/test-apache-htaccess.sh` و job مستقل `apache-directadmin-e2e` در `.github/workflows/ci.yml` نوشته شده تا بلافاصله پس از Push در GitHub Actions با Apache 2.4 و PHP واقعی اجرا شود. |
| آزمون زنده روی دامنه `emam.my` و Google Search Console | **BLOCKED (پیش از انتشار)** | مطابق دستور، نسخه عملیاتی جایگزین نشده است؛ پس از تأیید ممیزی مجدد و استقرار مالک انجام می‌شود. |
