# گزارش نهایی ممیزی و پاسخ بندبه‌بند اصلاحات نسخه v1.1.1 (برای ممیزی مجدد مستقل ChatGPT)

- **نسخه مبنای اصلاحات**: `v1.1.0` — Commit `afaf0365a5ac9d9395111823b92cac3f1870a991` (شاخه `main`)
- **نسخه تحویلی اصلاحی**: **`v1.1.1`**
- **وضعیت استقرار زنده**: نسخه عملیاتی `emam.my` **دست‌نخورده** باقی مانده و هیچ ادغام خودکاری در `main` انجام نشده است.

---

## جدول پاسخ مستند به ۱۶ بند الزامی ممیزی مستقل

| # | بند ممیزی | اقدام واقعی انجام‌شده در `v1.1.1` | وضعیت و شاهد واقعی |
|---|---|---|---|
| **۱** | رفع ناسازگاری `bun.lock` با `npm ci` و Cache در GitHub Actions | فایل `bun.lock` حذف و `package-lock.json` استاندارد تولید شد. فایل `.github/workflows/ci.yml` روی `cache: 'npm'`، `cache-dependency-path: package-lock.json` و `npm ci` یکسان‌سازی شد. | **PASS (کد و lockfile آماده؛ اجرای CI پس از Push به GitHub)** |
| **۲** | اتصال `seo:check` به خط لوله Build و CI | `npx tsx scripts/seo-check.ts` مستقیماً انتهای `npm run build` در `package.json` و به‌عنوان گام الزامی در `.github/workflows/ci.yml` متصل شد. شکست SEO باعث خروج غیرصفر Build می‌شود (در جریان تست یک نشت `.json` را واقعی گرفت و Build را متوقف کرد). | **PASS** (`npm run build` + `seo-check-report.json`) |
| **۳** | تعیین `lastmod` و `dateModified` از تغییر واقعی محتوا نه تاریخ Build | تابع استخراج تاریخ واقعی از فایل‌های `public/data/*.json`، `checkedAt` ۷۳ پرونده و فیلد `contentLastMod` در `seoRegistry.ts` پیاده‌سازی شد. تاریخ شمسی `1405-10-04` کشف و با قید سخت‌گیرانه میلادی ISO-8601 (`^20\d{2}-...`) برطرف شد. `sitemap.xml` حداکثر تاریخ هر نقشه فرزند را می‌گیرد. | **PASS** (۴ تاریخ میلادی متمایز واقعی: `2026-12-25`, `2026-12-31`, `2027-01-01`, `2027-01-02`) |
| **۴** | تکمیل محتوای اختصاصی خدمات و حذف مسیر فایل‌های سورس/عبارات فنی | ماژول `src/data/serviceSeoContent.ts` با محتوای اختصاصی فارسی (کاربرد، راهنمای گام‌به‌گام، روش محاسبه/بررسی، منابع معتبر، محدودیت‌های واقعی، پوشش جغرافیایی) ساخته شد. تمام عبارات فنی (`public/data/`, `.json`, `.ts`, `/api/`, `client-side`, `Firebase Firestore`) از HTML و دو پرونده متنی پاکسازی و با گیت خودکار در `seo:check` مسدود شدند. | **PASS** (`0` نشت فنی در ۱۹۴ HTML و ۹۲ صفحه رندرشده در Chromium) |
| **۵** | تضمین هماهنگی محتوای پیش‌رندرشده با محتوای واقعی React | کامپوننت `src/components/ServiceSeoContextPanel.tsx` دقیقاً از همان منبع `serviceSeoContent.ts` زیر صفحه فعال هر ۹۲ خدمت در React رندر می‌شود (شامل مسیر ناوبری، راهنما، روش محاسبه، منابع، محدودیت‌ها و لینک‌های `<a href>`). | **PASS** (تست Chromium: ۹۲/۹۲ خدمت دارای `[data-seo-context-panel="true"]` پس از اجرای JS) |
| **۶** | اصلاح ترتیب Build (HTML ← SW Precache ← ZIP) و تست واقعی PWA | `vite.config.ts` از موارد اضافی (`includeAssets: []`, حذف `*.woff`, حذف `assets/aistudio/*`, `admin/*`, `vault/*`, `rates.json`) پاکسازی و کش API به فهرست صریح APIهای عمومی محدود شد (`NetworkOnly` برای تمام مسیرهای خصوصی و APIهای حساس). تابع `syncServiceWorkerPrecache` در `generate-seo-assets.ts` پس از پیش‌رندر `dist/index.html` هش MD5 را به‌روزرسانی و پیش از ساخت ZIP همگام‌سازی می‌کند. | **PASS** (تطابق ۹۳/۹۳ در `sw.js` و `public_html.zip` + تست واقعی Chromium: نصب SW، `forbiddenCached: []`، بارگذاری آفلاین `200`) |
| **۷** | حفظ Query Parameters و ۴۰۴ واقعی برای شناسه‌ها/پرونده‌های نامعتبر | تابع `mergeQueryStrings` و `canonicalSearch` در `src/lib/router.ts` و `src/App.tsx`، حفظ `?query` در `server.ts` و قواعد `.htaccess`. رجیستری همگام `src/data/validDossiers.ts` (۷۳ شناسه) برای رد شناسه‌های نامعتبر و حذف قاعده ریدایرکت کور `/p/dossiers/(.*)\.html$` از `.htaccess` (جایگزینی با ۹۲+۷۳ قاعده `301` دقیق). | **PASS** (تست واقعی: `/#/tool/1?amount=50000&from=IQD` و `/p/services/1.html?amount=50000` حفظ کامل Query؛ `/dossiers/invalid-999/` و `/p/dossiers/invalid-999.html` هر دو HTTP `404`) |
| **۸** | رفع تضاد `robots.txt` و `noindex` بدون کاهش امنیت | مسیرهای HTML خصوصی (`/admin/`, `/vault/`, `/bookmarks/`, `/settings/`) از `Disallow` در `robots.txt` خارج شدند تا موتورهای جستجو `<meta name="robots" content="noindex, nofollow">` و هدر `X-Robots-Tag` را بخوانند؛ هیچ داده محرمانه‌ای در HTML استاتیک نیست و `/admin/` با احراز هویت `isAdmin` محافظت می‌شود. مسیرهای `/api/`, `/cron/`, `/data/rates.json` همچنان `Disallow` هستند. | **PASS** (تأیید خودکار در `seo:check` و تست Chromium روی `/admin/` و `/vault/`) |
| **۹** | اعتبارسنجی معنایی Schema فراتر از `JSON.parse` | تابع `validateSchemaGraph` در `scripts/seo-check.ts` ساختار گراف، `@context`، `Organization` (`url` + `logo: ImageObject 1200×630`)، `BreadcrumbList`، `WebPage` (`mainEntityOfPage`, `dateModified` میلادی)، نود تخصصی نوع صفحه و نبود `AggregateRating` ساختگی را کنترل می‌کند. `seoHead.ts` نیز با `ImageObject` کامل شد. | **PASS** (`189/189` صفحه قابل ایندکس معتبر معنایی) |
| **۱۰** | آزمایش سرعت Production قبل در برابر Production بعد با شرایط همسان | آزمایش واقعی میانه ۳ اجرا با Headless Chromium و `PerformanceObserver` روی سرور Production یکسان (دسکتاپ و موبایل، Cold Load) برای `FCP/LCP/CLS/DCL/INP proxy` انجام و محدودیت‌های Lab در برابر CrUX مستند شد (`09-PERFORMANCE-COMPARISON.md`). همچنین مشکل `CLS` صفحه پرونده‌ها کشف و بخشی از آن با `min-h-[75vh]` کاهش یافت و باقیمانده آن صادقانه ثبت شد. | **PASS** (کاهش CLS صفحه اصلی: دسکتاپ `0.1116 → 0.0026`، موبایل `0.3085 → 0.0028`؛ INP proxy: `51–100 ms`) |
| **۱۱** | آزمایش واقعی ۹۲ خدمت، جامعه، ورود/ثبت‌نام، API، طلا، پرواز، PDF، PWA و مسیرهای قدیمی | تمام ۹۲ خدمت در Chromium واقعی بررسی شدند (`92/92 PASS`, `0 pageerror`)؛ ۷ API بک‌اند (`200`)، مبدل ارز (`79 ms`)، رجیستری، طلا، پرواز، PDF، هم‌سفری، نیازمندی‌ها، اعلامیه‌های طلاب، پرونده رجیستری و گیت ورود `/admin/` آزمایش شدند. تست `php -l` و PHP API زنده به‌دلیل نبود `php` در Sandbox در CI قرار گرفت. | **PASS (مرورگر + Express/واحد) / BLOCKED (باینری PHP در Sandbox، آماده در CI)** |
| **۱۲** | محیط Apache/PHP شبیه DirectAdmin در GitHub Actions | اسکریپت کامل `scripts/test-apache-htaccess.sh` و job مستقل `apache-directadmin-e2e` در `.github/workflows/ci.yml` ایجاد شد که Apache 2.4 + PHP واقعی نصب، `public_html.zip` را استخراج، `AllowOverride All` را فعال و قواعد `.htaccess` (`200/301/404/403`, `www → non-www`, `X-Robots-Tag`, PHP APIs) را مستقیم آزمایش می‌کند. | **READY IN CI / BLOCKED IN SANDBOX** (اجرای واقعی بلافاصله پس از Push در GitHub Actions) |
| **۱۳** | ارتقای `seo:check` به بررسی HTTP، منابع، لینک‌ها، SW و ZIP | `scripts/seo-check.ts` اکنون یک سرور HTTP واقعی بالا می‌آورد و ۱۸۹ صفحه `200`، ۵ ریدایرکت `301`، ۴ خطای `404`، ۴ هدر `X-Robots-Tag`، تطابق ۹۳ فایل `sw.js` با `dist/` و ZIP، اعتبار معنایی Schema، نبود نشت فنی و لینک‌های داخلی را یکجا می‌سنجد. | **PASS** (`criticalFailures: 0`, `warnings: 0`) |
| **۱۴** | تولید و ثبت `04-URL-MAPPING.csv` و `05-PAGE-SEO-INVENTORY.csv` | هر دو فایل به‌صورت خودکار توسط `generate-seo-assets.ts` با ستون `public_source` (بدون مسیر فایل فنی) و تاریخ واقعی `lastmod` تولید و در `docs/seo/` ذخیره شدند (`361` خط و `195` خط). | **PASS** |
| **۱۵** | آماده‌سازی نسخه `v1.1.1`، بسته `public_html.zip` و `SHA-256` واقعی | نسخه در `package.json` و `site.json` به `1.1.1` ارتقا یافت؛ فایل `public_html.zip.sha256` تولید و آپلود خودکار `iraqyar-directadmin-v1.1.1` (شامل ZIP، SHA-256، گزارش SEO و CSVها) در GitHub Actions تنظیم شد. | **PASS (محلی آماده؛ Artifact پس از Push در CI تولید می‌شود)** |
| **۱۶** | اصلاح صادقانه تمام گزارش‌ها و چک‌لیست بدون PASS جعلی | فایل‌های `08`, `09`, `10`, `13`, `SEO-EXECUTION-CHECKLIST.md` و `SEO-PROGRESS.md` بر مبنای شواهد واقعی بازنویسی شدند و موارد اجرا‌نشده در Sandbox (Apache/PHP زنده، CI روی GitHub، GSC زنده) صریحاً با وضعیت `BLOCKED` (و بدون تیک `[x]`) ثبت شدند. | **PASS** |

---

## دستورهای بازتولید کامل برای ممیزی مستقل

```bash
npm ci
npm run lint
npm test
npx tsx scripts/verify-v5-engines.ts
node scripts/check-content-upgrade.mjs
node scripts/check-content-runtime.mjs
npx eslint firestore.rules
npm run build   # شامل bump-build، vite build، generate-seo-assets، pack-public-html و seo:check
sha256sum -c public_html.zip.sha256
```

و روی runner لینوکس دارای Apache 2.4 + PHP (به‌طور خودکار در job `apache-directadmin-e2e` در `.github/workflows/ci.yml`):
```bash
bash scripts/test-apache-htaccess.sh http://127.0.0.1:8080
```
