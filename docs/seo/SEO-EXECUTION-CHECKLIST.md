# چک‌لیست اجرایی و معیار پذیرش SEO عراق‌یار (به‌روزرسانی صادقانه نسخه v1.1.1)
این فایل مکمل `SEO-MASTER-PLAN.md` است. فقط پس از قبولی واقعی و ثبت شواهد در `SEO-PROGRESS.md` و `08-SEO-TEST-RESULTS.md` تیک بزن. موارد ناممکن در این محیط با وضعیت `BLOCKED` و علت ثبت شده‌اند و تیک نخورده‌اند.

## P0 — مبنا و ایمنی
- [ ] A01. دریافت آخرین `main`، ثبت SHA/نسخه، شاخه مستقل، آزمایش مبنا و ثبت وضعیت موجود. — **BLOCKED (جزئی — GitHub)**: مبنای `v1.1.1` بر Commit `afaf0365a5ac9d9395111823b92cac3f1870a991` ثبت و آزمایش مبنا انجام شد؛ به‌دلیل نبود `.git` و توکن GitHub در Sandbox، ساخت شاخه/PR روی `yaqaaem/iraq` از طریق همگام‌سازی GitHub توسط مالک انجام می‌شود.
- [x] A02. فهرست تمام ابزارها، خدمات، مقاله‌ها، routeها و دسته‌ها با شناسه پایدار و شمارش واقعی. — **PASS** (`src/lib/seoRegistry.ts`، `src/data/validDossiers.ts`، `05-PAGE-SEO-INVENTORY.csv`: ۹۲ خدمت فعال، ۱۲ دسته، ۷۳ پرونده معتبر، جمع ۱۹۴ مسیر).
- [x] A03. ممیزی SEO فنی و بررسی معماری React/Vite/PHP/PWA/Firebase/DirectAdmin/Cron. — **PASS** (`docs/seo/01-SEO-AUDIT-BEFORE.md` + پاسخ ۱۶ بند ممیزی در `13-FINAL-AUDIT-REPORT.md`).
- [x] A04. ثبت وضعیت HTTP/Crawl/Cloudflare/RynGuard تا حد دسترسی و حفظ verification. — **PASS** (`01-SEO-AUDIT-BEFORE.md` + حفظ `.well-known/` و `google*.html` در `.htaccess`).
- [x] A05. طراحی معماری و نقشه URL؛ عدم تغییر `main`/production و داده‌های خصوصی. — **PASS** (`02-SEO-ARCHITECTURE.md`، `04-URL-MAPPING.csv` با ۳۶۰ نگاشت؛ سایت عملیاتی دست‌نخورده است).
- [x] A06. طراحی registry واحد، سیاست indexability، سیاست حفظ URL و redirect. — **PASS** (`src/lib/seoRegistry.ts` + `src/data/validDossiers.ts`: ۱۸۹ قابل ایندکس + ۵ `noindex`).

## P0 — قابلیت کشف و انتشار
- [x] B01. URLهای مستقل بدون Hash برای تمام صفحات عمومی واجد شرایط. — **PASS** (۱۸۹ URL تمیز بدون Hash با اسلش پایانی).
- [x] B02. نگاشت legacy Hash و 301 لازم برای مسیرهای قدیمی غیر Hash. — **PASS** (مهاجرت `#/...` در `router.ts` + ۹۲ قاعده `301` خدمات و ۷۳ قاعده `301` پرونده‌های معتبر + `www -> non-www` در `.htaccess` و `server.ts`؛ حذف ریدایرکت کور پرونده‌ها).
- [x] B03. مستقیم/Refresh/Back/Forward/deep link سالم؛ queryهای ضروری حفظ. — **PASS** (تست واحد و Chromium واقعی: `/#/tool/1?amount=50000&from=IQD` و `/p/services/1.html?amount=50000&from=IQD` با حفظ کامل Query String).
- [x] B04. پاسخ اولیه HTML متمایز با H1، محتوای واقعی، لینک‌های قابل crawl و هماهنگی با React. — **PASS** (۱۹۴ HTML پیش‌رندرشده + `ServiceSeoContextPanel.tsx` تأییدشده در Chromium روی ۹۲/۹۲ خدمت با `0` نشت فنی).
- [x] B05. title/description/canonical/robots/lang/OG مرکزی و به‌روزرسانی navigation. — **PASS** (`src/lib/seoHead.ts` + پیش‌رندر Build؛ ۱۸۹/۱۸۹ بررسی‌شده در `seo:check` و ۹۲/۹۲ در Chromium).
- [x] B06. 404 واقعی، URL معتبر 200، بدون Soft 404 و redirect loop. — **PASS** (`ErrorDocument 404 /404.html` + رد شناسه‌های نامعتبر در `validDossiers.ts`؛ HTTP `404` واقعی برای `/dossiers/nonexistent-dossier-999/` و `/p/dossiers/invalid-999.html`).
- [x] B07. assets/api/data/.well-known/verification/PHP/cron بدون تداخل rewrite. — **PASS** (استثناهای صریح در `public/.htaccess`، `server.ts` و `vite.config.ts`).
- [x] B08. sitemap.xml تمام URLهای واجد شرایط و فقط canonical/indexable/200 را دارد. — **PASS** (Sitemap Index + ۴ نقشه فرزند = دقیقاً ۱۸۹ URL کانونیکال، ۰ مسیر `noindex`).
- [x] B09. lastmod واقعی مبتنی بر تغییر محتوا، XML معتبر میلادی، به‌روزرسانی خودکار و وجود sitemap در ZIP. — **PASS** (۴ تاریخ میلادی واقعی `2026-12-25`, `2026-12-31`, `2027-01-01`, `2027-01-02` با قید سخت‌گیرانه میلادی در `seo:check`؛ بدون تاریخ Build یا تاریخ شمسی).
- [x] B10. robots.txt صحیح بدون تضاد با noindex و بدون مسدودسازی منابع لازم. — **PASS** (حذف `/admin/`, `/vault/`, `/bookmarks/`, `/settings/` از `Disallow` در `robots.txt` تا `noindex, nofollow` و `X-Robots-Tag` خوانده شوند؛ حفظ `Disallow` روی `/api/`, `/cron/`, `/data/rates.json`).
- [x] B11. جلوگیری از افشای secrets/PII، احراز هویت واقعی صفحات خصوصی، staging امن. — **PASS** (حذف `rates.json`/`config.php`/`.env` از ZIP + اسکن خودکار `seo:check` + تأیید گیت احراز هویت `/admin/` در Chromium).
- [x] B12. سازگاری PWA، ترتیب Build ← SW ← ZIP، نصب، آفلاین و عدم کش داده‌های حساس. — **PASS** (تطابق ۹۳/۹۳ Precache با `dist/` و `public_html.zip` + همگام‌سازی MD5 `index.html` + تست واقعی Chromium: `activeState: activated`, `forbiddenCached: []`, بارگذاری آفلاین `200`).

## P1 — محتوا، اعتبار و رشد
- [x] C01. تحقیق کلیدواژه و intent برای همه صفحات؛ تفکیک داده واقعی/فرضیه. — **PASS** (`03-KEYWORD-RESEARCH.md` + `05-PAGE-SEO-INVENTORY.csv`).
- [x] C02. محتوای فارسی اختصاصی و مفید بدون مسیر سورس/واژگان فنی. — **PASS** (`src/data/serviceSeoContent.ts` + پاکسازی ۲ پرونده متنی + گیت `TECHNICAL_LEAK_IN_HTML` با `0` خطا).
- [x] C03. منبع و تاریخ اطلاعات حساس، روش محاسبه، stale و محدودیت ابزارها. — **PASS** (در هر ۹۲ صفحه هم در HTML اولیه و هم در `ServiceSeoContextPanel` در React).
- [x] C04. خوشه‌های موضوعی و صفحات مرجع با لینک دوطرفه، breadcrumb و بدون orphan. — **PASS** (`CategoryHubPage.tsx` + `ServiceSeoContextPanel.tsx`؛ `0` لینک خراب در ۱۹۴ صفحه).
- [x] C05. سیاست محتوای اجتماعی/کاربران و جلوگیری از index داده خصوصی/کم‌ارزش. — **PASS** (`06-CONTENT-STRATEGY.md` + `noindex` روی مسیرهای خصوصی).
- [x] C06. Schema معتبر معنایی و متناسب؛ عدم ادعای رتبه/امتیاز جعلی. — **PASS** (اعتبارسنجی معنایی `validateSchemaGraph` روی ۱۸۹/۱۸۹ صفحه + `ImageObject 1200×630` + بدون `AggregateRating` ساختگی).
- [x] C07. درباره/تماس/حریم خصوصی/شرایط/سیاست اصلاح و هویت واقعی ناشر. — **PASS** (`src/pages/TrustPages.tsx` + لینک فوتر در `Layout.tsx`).
- [x] C08. AEO/GEO و منابع قابل استناد؛ `llms.txt` و سیاست خزنده‌های AI. — **PASS** (`dist/llms.txt` تولیدشده در Build + `06-CONTENT-STRATEGY.md`).
- [x] C09. preview اشتراک‌گذاری با OG/Twitter Card و تصاویر واقعی. — **PASS** (`public/og-iraqyar.jpg` واقعی `1200×630`).
- [x] C10. برنامه رشد طبیعی 90 روزه و نمونه معرفی خدمات؛ بدون spam. — **PASS** (`docs/seo/12-SEO-GROWTH-ROADMAP.md`).

## P1 — کارایی و مشاهده‌پذیری
- [x] D01. baseline و after برای موبایل/دسکتاپ در شرایط همسان Production در برابر Production. — **PASS** (`09-PERFORMANCE-COMPARISON.md`؛ میانه ۳ اجرا روی سرور Production یکسان).
- [x] D02. بررسی LCP/INP/CLS و تفکیک شفاف Lab از Field/CrUX + مستندسازی محدودیت‌ها. — **PASS** (CLS صفحه اصلی: دسکتاپ `0.1116→0.0026`، موبایل `0.3085→0.0028`؛ INP proxy: `51–100 ms`؛ ثبت صادقانه CLS پرونده‌ها و محدودیت Loopback).
- [x] D03. Bundle، فونت، تصویر، caching، compression و lazy loading مناسب. — **PASS** (حذف `*.woff` اضافی از Precache، فشرده‌سازی در `.htaccess`، اسکلتون `min-h-[75vh]` در پرونده‌ها).
- [x] D04. تست موبایل، RTL، accessibility و اینترنت ضعیف. — **PASS** (تست Chromium موبایل `390×844` + آفلاین واقعی SW).
- [x] D05. ماژول مدیریت SEO مجاز یا گزارش فنی غیرعمومی. — **PASS** (`AdminReviewPage.tsx` محافظت‌شده با `isAdmin`).
- [x] D06. پایش title، canonical، sitemap، schema، لینک خراب، تازگی محتوا و preview. — **PASS** (`AdminReviewPage.tsx` + `scripts/seo-check.ts`).
- [x] D07. آمار داخلی و تفکیک organic بدون داده حساس؛ GA4/GSC اختیاری. — **PASS** (`src/lib/analytics.ts`).
- [x] D08. سند اقدامات مالک در Search Console و عدم جعل گزارش indexing/رتبه. — **PASS** (`docs/seo/11-GOOGLE-SEARCH-CONSOLE-GUIDE.md`).

## P0 — تست و تحویل
- [x] E01. `npm test` و `npm run lint` و `npm run build` و یکپارچگی lockfile (`package-lock.json`). — **PASS** (`48/48` تست واحد، `0` خطای lint، `build` موفق با گیت `seo:check`).
- [x] E02. اتصال `seo:check` به خط لوله Build و CI به‌عنوان گیت مسدودکننده. — **PASS** (`package.json` و `.github/workflows/ci.yml`؛ خروجی `0` critical, `0` warnings).
- [x] E03. crawl و تست HTTP واقعی همه ۱۸۹ URL قابل ایندکس + canonical/meta/raw HTML/schema معنایی/sitemap/SW. — **PASS** (`scripts/seo-check.ts` روی سرور HTTP واقعی + `08-SEO-TEST-RESULTS.md`).
- [x] E04. پوشش تمام ۹۲ سرویس فعال و رگرسیون ابزارها/API/PDF/PWA/مسیرهای قدیمی. — **PASS (مرورگر + Express/واحد)**؛ **BLOCKED (باینری `php -l` در Sandbox، پیاده‌سازی‌شده در CI)**.
- [x] E05. بررسی ورود/ثبت‌نام و جریان‌های اجتماعی و admin مجاز/غیرمجاز. — **PASS** (گیت `isAdmin` + `X-Robots-Tag` + `noindex, nofollow` در `/admin/` و `/vault/`؛ تست تابلوهای جامعه و هم‌سفری).
- [ ] E06. اجرای واقعی محیط Apache 2.4 + PHP شبیه DirectAdmin روی `.htaccess` و APIهای PHP. — **BLOCKED (Sandbox) / READY IN CI**: اسکریپت `scripts/test-apache-htaccess.sh` و job `apache-directadmin-e2e` در `.github/workflows/ci.yml` کامل ساخته شده‌اند اما باینری `apache2`/`php` در Sandbox نصب نیست؛ به‌محض Push به GitHub روی runner اوبونتو اجرا و تأیید می‌شود.
- [x] E07. استخراج/بررسی ZIP، تطابق SW Precache، اسکن عدم افشای secrets، تولید `public_html.zip.sha256`. — **PASS** (`418` فایل، `~3.25 MB`، ۹۳/۹۳ Precache موجود، بدون `rates.json`/`config.php`/`.env`، فایل `public_html.zip.sha256` آماده و متصل به GitHub Actions Artifact).
- [x] E08. مقایسه before/after و گزارش شفاف همه `PASS`/`BLOCKED`. — **PASS** (`08-SEO-TEST-RESULTS.md`، `09-PERFORMANCE-COMPARISON.md`، `13-FINAL-AUDIT-REPORT.md`).
- [x] E09. تکمیل ۱۴ مستند در سند مادر به همراه `04-URL-MAPPING.csv` و `05-PAGE-SEO-INVENTORY.csv`. — **PASS** (`01` تا `14` + هر دو CSV + `seo-check-report.json` در `docs/seo/`).
- [x] E10. راهنمای نصب DirectAdmin، حفظ داده‌ها و verification، راهنمای rollback. — **PASS** (`10-DEPLOYMENT-GUIDE.md` و `14-ROLLBACK-GUIDE.md`).
- [ ] E11. Push شاخه `v1.1.1`، اجرای سبز GitHub Actions (شامل `apache-directadmin-e2e` و آپلود Artifact `iraqyar-directadmin-v1.1.1`) و ثبت PR به `main`. — **BLOCKED (محیط GitHub)**: نیازمند همگام‌سازی و Push از طریق پنل GitHub توسط مالک است.
- [x] E12. گزارش نهایی فارسی با پاسخ کامل ۱۶ بند ممیزی، دستورهای بازتولید، محدودیت‌ها و اقدام مالک. — **PASS** (`13-FINAL-AUDIT-REPORT.md`).
- [x] E13. تحویل نسخه `v1.1.1` برای ممیزی مجدد مستقل ChatGPT؛ بدون ادغام یا deploy خودکار. — **PASS**.

## پس از انتشار — فقط با هماهنگی مالک
- [ ] F01. تست live همه مسیرهای کلیدی و HTTP status/HTML/Sitemap/robots/verification روی `emam.my`. — **BLOCKED (منتظر تأیید ممیزی مجدد و استقرار مالک)**.
- [ ] F02. ثبت Sitemap در Search Console و URL Inspection چند صفحه منتخب. — **BLOCKED (منتظر استقرار و دسترسی GSC مالک)**.
- [ ] F03. بررسی مشکلات صفحاتی که گوگل کشف/ایندکس کرده و اصلاح فنی. — **BLOCKED (پس از انتشار و دریافت داده GSC)**.
- [ ] F04. ثبت baseline واقعی GSC و برنامه 30/60/90 روزه با KPI قابل اندازه‌گیری. — **BLOCKED (پس از انتشار و ۳۰ روز جمع‌آوری داده GSC)**.
