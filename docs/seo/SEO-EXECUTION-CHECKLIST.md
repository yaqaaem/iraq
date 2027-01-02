# چک‌لیست اجرایی و معیار پذیرش SEO عراق‌یار
این فایل مکمل SEO-MASTER-PLAN.md است. فقط پس از قبولی واقعی و ثبت شواهد در SEO-PROGRESS.md تیک بزن. موارد ناممکن را با وضعیت BLOCKED و علت ثبت کن؛ تیک نزن. موارد نامرتبط را با دلیل N/A ثبت کن.

## P0 — مبنا و ایمنی
- [ ] A01. دریافت آخرین main، ثبت SHA/نسخه، شاخه مستقل، آزمایش مبنا و ثبت وضعیت موجود. — **BLOCKED (جزئی)**: آخرین وضعیت `main` (`4816ddf4c0083f090795615e5f16472fb319836b`)، نسخه مبنا (`v1.0.4`) و آزمایش مبنا کامل ثبت شد (`01-SEO-AUDIT-BEFORE.md`)؛ اما ساخت شاخه Git مستقل به دلیل نبود `.git` و توکن GitHub در محیط AI Studio باید توسط مالک از طریق همگام‌سازی GitHub انجام شود.
- [x] A02. فهرست تمام ابزارها، خدمات، مقاله‌ها، routeها و دسته‌ها با شناسه پایدار و شمارش واقعی. — **PASS** (`src/lib/seoRegistry.ts`، `05-PAGE-SEO-INVENTORY.csv`: ۹۲ خدمت فعال، ۱۲ دسته، ۷۳ پرونده مستند، جمع ۱۹۴ مسیر).
- [x] A03. ممیزی SEO فنی و بررسی معماری React/Vite/PHP/PWA/Firebase/DirectAdmin/Cron. — **PASS** (`docs/seo/01-SEO-AUDIT-BEFORE.md`).
- [x] A04. ثبت وضعیت HTTP/Crawl/Cloudflare/RynGuard تا حد دسترسی و حفظ verification. — **PASS** (`01-SEO-AUDIT-BEFORE.md`: کشف `www.emam.my -> 200`، بلوک `Content-Signal` کلودفلر، حفظ `.well-known/` و `google*.html` در `.htaccess`).
- [x] A05. طراحی معماری و نقشه URL؛ عدم تغییر main/production و داده‌های خصوصی. — **PASS** (`02-SEO-ARCHITECTURE.md`، `04-URL-MAPPING.csv` با ۳۶۰ نگاشت؛ سایت عملیاتی دست‌نخورده است).
- [x] A06. طراحی registry واحد، سیاست indexability، سیاست حفظ URL و redirect. — **PASS** (`src/lib/seoRegistry.ts`: ۱۸۹ قابل ایندکس + ۵ `noindex`).

## P0 — قابلیت کشف و انتشار
- [x] B01. URLهای مستقل بدون Hash برای تمام صفحات عمومی واجد شرایط. — **PASS** (۱۸۹ URL تمیز بدون Hash با اسلش پایانی).
- [x] B02. نگاشت legacy Hash و 301 لازم برای مسیرهای قدیمی غیر Hash. — **PASS** (مهاجرت `#/...` در `router.ts` + ۹۲ قاعده `301` برای `/p/services/*.html` و `/p/dossiers/*.html` و `www -> non-www` در `.htaccess` و `server.ts`).
- [x] B03. مستقیم/Refresh/Back/Forward/deep link سالم؛ queryهای ضروری حفظ. — **PASS** (`popstate`/`hashchange`، تست Playwright روی مسیرهای مستقیم تودرتو با `0` خطا و حفظ `search`).
- [x] B04. پاسخ اولیه HTML متمایز با H1، محتوای واقعی و لینک‌های قابل crawl بدون JS. — **PASS** (۱۹۴ فایل HTML پیش‌رندر‌شده + `404.html` بررسی‌شده توسط `npm run seo:check`).
- [x] B05. title/description/canonical/robots/lang/OG مرکزی و به‌روزرسانی navigation. — **PASS** (`src/lib/seoHead.ts` + پیش‌رندر Build؛ ۱۰۰٪ پوشش در ۱۸۹ صفحه قابل ایندکس).
- [x] B06. 404 واقعی، URL معتبر 200، بدون Soft 404 و redirect loop. — **PASS** (`ErrorDocument 404 /404.html` + `NotFoundPage` با `noindex, follow`؛ تست HTTP `404` واقعی روی `PORT=3099`).
- [x] B07. assets/api/data/.well-known/verification/PHP/cron بدون تداخل rewrite. — **PASS** (استثناهای صریح در `public/.htaccess`، `server.ts` و `vite.config.ts` + اصلاح fetchهای نسبی به `/data/` و `/api/`).
- [x] B08. sitemap.xml تمام URLهای واجد شرایط و فقط canonical/indexable/200 را دارد. — **PASS** (Sitemap Index + ۴ نقشه فرزند = دقیقاً ۱۸۹ URL کانونیکال).
- [x] B09. lastmod واقعی، XML معتبر، به‌روزرسانی خودکار و وجود sitemap در ZIP. — **PASS** (`generate-seo-assets.ts` متصل به `npm run build`، تاریخ `checkedAt` واقعی پرونده‌ها و حضور کامل در `public_html.zip`).
- [x] B10. robots.txt صحیح و عدم مسدودسازی منابع لازم؛ مدیریت خصوصی/noindex. — **PASS** (`dist/robots.txt` + `X-Robots-Tag: noindex, nofollow` برای مسیرهای خصوصی).
- [x] B11. جلوگیری از افشای secrets/PII، احراز هویت واقعی صفحات خصوصی، staging امن. — **PASS** (حذف `rates.json`/`config.php`/`.env` از ZIP و اسکن خودکار در `seo:check`؛ کنترل `isAdmin` در `/admin/`).
- [x] B12. سازگاری PWA، cache invalidation، آفلاین، نصب، عدم cache خصوصی/API نامناسب. — **PASS** (`vite.config.ts`: `base: '/'`، `navigateFallbackDenylist` کامل، `offlinePack.ts` ریشه‌محور).

## P1 — محتوا، اعتبار و رشد
- [x] C01. تحقیق کلیدواژه و intent برای همه صفحات؛ تفکیک داده واقعی/فرضیه. — **PASS** (`03-KEYWORD-RESEARCH.md` + `05-PAGE-SEO-INVENTORY.csv`).
- [x] C02. محتوای فارسی اختصاصی و مفید، اولویت ابزار، بدون keyword stuffing. — **PASS** (`06-CONTENT-STRATEGY.md` + `seoRegistry.ts`).
- [x] C03. منبع و تاریخ اطلاعات حساس، روش محاسبه، stale و محدودیت ابزارها. — **PASS** (حفظ کامل نمایش منبع/تاریخ/هشدار کهنگی در ابزارها و `checkedAt` در پرونده‌ها).
- [x] C04. خوشه‌های موضوعی و صفحات مرجع با لینک دوطرفه، breadcrumb و بدون orphan. — **PASS** (۱۲ هاب دسته در `CategoryHubPage.tsx` + هاب‌های مرکزی؛ `0` لینک خراب و `0` صفحه یتیم در `seo:check`).
- [x] C05. سیاست محتوای اجتماعی/کاربران و جلوگیری از index داده خصوصی/کم‌ارزش. — **PASS** (`06-CONTENT-STRATEGY.md`؛ عدم تولید URL خام برای آگهی‌های موقت و `noindex` روی مسیرهای خصوصی).
- [x] C06. Schema معتبر و متناسب؛ عدم ادعای رتبه/امتیاز جعلی. — **PASS** (۱۸۹ گراف JSON-LD معتبر بدون `AggregateRating` ساختگی).
- [x] C07. درباره/تماس/حریم خصوصی/شرایط/سیاست اصلاح و هویت واقعی ناشر. — **PASS** (`src/pages/TrustPages.tsx` + لینک فوتر در `Layout.tsx`).
- [x] C08. AEO/GEO و منابع قابل استناد؛ تصمیم درباره llms.txt و سیاست خزنده‌های AI. — **PASS** (`dist/llms.txt` تولیدشده در Build + مستندسازی در `06-CONTENT-STRATEGY.md`).
- [x] C09. preview اشتراک‌گذاری با OG/Twitter Card و تصاویر واقعی. — **PASS** (`public/og-iraqyar.jpg` واقعی با ابعاد `1200×630` و حجم `95 KB`).
- [x] C10. برنامه رشد طبیعی 90 روزه و نمونه معرفی خدمات؛ بدون spam. — **PASS** (`docs/seo/12-SEO-GROWTH-ROADMAP.md`).

## P1 — کارایی و مشاهده‌پذیری
- [x] D01. baseline و after برای موبایل/دسکتاپ با شرایط همسان. — **PASS** (`docs/seo/09-PERFORMANCE-COMPARISON.md`).
- [x] D02. بررسی LCP/INP/CLS، تفکیک داده میدانی و آزمایشگاهی. — **PASS** (ثبت صریح تفکیک Lab از Field/CrUX در `09-PERFORMANCE-COMPARISON.md`).
- [x] D03. Bundle، فونت، تصویر، caching، compression و lazy loading مناسب. — **PASS** (`mod_deflate` و کشینگ در `.htaccess`، بهینه‌سازی `og-iraqyar.jpg`، پیش‌رندر HTML با `FCP 84–124 ms`).
- [x] D04. تست موبایل، RTL، accessibility و اینترنت ضعیف. — **PASS** (تست Playwright موبایل `390×844` با `overflowX=false`، ساختار RTL و حفظ بسته آفلاین).
- [x] D05. ماژول مدیریت SEO مجاز یا گزارش فنی غیرعمومی. — **PASS** (تب «پایش و کنترل SEO» محافظت‌شده با `isAdmin` در `src/pages/AdminReviewPage.tsx`).
- [x] D06. پایش title، canonical، sitemap، schema، لینک خراب، تازگی محتوا و preview. — **PASS** (هم در `AdminReviewPage.tsx` و هم در `scripts/seo-check.ts`).
- [x] D07. آمار داخلی و تفکیک organic به حد امکان بدون داده حساس؛ GA4/GSC اختیاری. — **PASS** (`recordSessionAcquisition` بدون PII در `src/lib/analytics.ts`).
- [x] D08. سند اقدامات مالک در Search Console و عدم جعل گزارش indexing/رتبه. — **PASS** (`docs/seo/11-GOOGLE-SEARCH-CONSOLE-GUIDE.md`).

## P0 — تست و تحویل
- [x] E01. npm test و npm run lint و npm run build با شواهد. — **PASS** (`npm test`: ۴۸/۴۸، `lint`: ۰ خطا، `build`: موفق — `08-SEO-TEST-RESULTS.md`).
- [x] E02. دستور کنترل خودکار SEO و gate خطاهای حیاتی. — **PASS** (`npm run seo:check` → `PASS`, `0` critical, `0` warnings).
- [x] E03. crawl همه URLهای قابل ایندکس؛ بررسی HTTP، canonical، meta، raw HTML، schema و sitemap. — **PASS** (بررسی کامل ۱۹۴ HTML توسط `seo:check` + تست HTTP/Playwright روی Production سرور `PORT=3099`).
- [x] E04. پوشش تمام سرویس‌ها قبل/بعد و regression ابزارها/API/Cron/PDF/PWA. — **PASS** (حفظ ۹۲ خدمت فعال، ۴۸ تست واحد، تست Playwright روی ابزار/پرونده/هم‌سفری با `0` خطا).
- [x] E05. بررسی ورود/ثبت‌نام و جریان‌های اجتماعی و admin مجاز/غیرمجاز. — **PASS** (حفظ کامل Firebase Auth/Community و گیت `isAdmin` + هدر `X-Robots-Tag` برای `/admin/`).
- [ ] E06. تست Apache/PHP شبیه DirectAdmin؛ تفکیک تست واقعی از تست Vite. — **BLOCKED (محیط)**: Sandbox فاقد باینری‌های `apache2`/`httpd`/`php` است. تست Production روی Express (آینه قواعد `.htaccess`) انجام و از Vite تفکیک شد؛ تست زنده Apache/LiteSpeed+PHP بر عهده مالک پیش از جایگزینی است (`10-DEPLOYMENT-GUIDE.md`).
- [x] E07. استخراج ZIP و تطابق با نسخه و فایل‌های لازم، scan عدم افشای secrets، checksum. — **PASS** (`public_html.zip`: `3.14 MB`, `418` فایل، بدون secrets/`rates.json`، `SHA-256: 3c509a97ccc7aa9e6191bc742d9c2d42d15d4ff290251428d0bcc32a6b63960a`).
- [x] E08. مقایسه before/after و گزارش شفاف همه fail/blocked/N/A. — **PASS** (`13-FINAL-AUDIT-REPORT.md` و `SEO-PROGRESS.md`).
- [x] E09. تکمیل 14 مستند در سند مادر و inventory/URL map قابل بررسی. — **PASS** (فایل‌های `01` تا `14` شامل `04-URL-MAPPING.csv` و `05-PAGE-SEO-INVENTORY.csv` کامل در `docs/seo/`).
- [x] E10. راهنمای نصب DirectAdmin، حفظ داده‌ها و verification، راهنمای rollback. — **PASS** (`10-DEPLOYMENT-GUIDE.md` و `14-ROLLBACK-GUIDE.md`).
- [ ] E11. commitهای قابل بررسی، PR به main، بسته Production و محل دریافت. — **BLOCKED (محیط GitHub)**: بسته Production (`public_html.zip`) آماده و تأیید شده است؛ اما به‌دلیل نبود `.git` و توکن GitHub در Sandbox، ساخت شاخه/PR روی `yaqaaem/iraq` باید از طریق دکمه همگام‌سازی GitHub توسط مالک انجام شود.
- [x] E12. گزارش نهایی فارسی با SHA، نتایج واقعی، دستورهای بازتولید، محدودیت‌ها و اقدام مالک. — **PASS** (`13-FINAL-AUDIT-REPORT.md` و گزارش تحویل نهایی).
- [x] E13. تحویل به ChatGPT برای ممیزی مستقل؛ بدون ادغام یا deploy خودکار. — **PASS** (آماده ممیزی مستقل؛ بدون ادغام به `main` و بدون تغییر سایت عملیاتی).

## پس از انتشار — فقط با هماهنگی مالک
- [ ] F01. تست live همه مسیرهای کلیدی و HTTP status/HTML/Sitemap/robots/verification. — **BLOCKED (منتظر تأیید ممیزی و استقرار مالک)**.
- [ ] F02. ثبت Sitemap در Search Console و URL Inspection چند صفحه منتخب. — **BLOCKED (منتظر استقرار و دسترسی GSC مالک)**.
- [ ] F03. بررسی مشکلات صفحاتی که گوگل کشف/ایندکس کرده و اصلاح فنی. — **BLOCKED (پس از انتشار و دریافت داده GSC)**.
- [ ] F04. ثبت baseline واقعی GSC و برنامه 30/60/90 روزه با KPI قابل اندازه‌گیری. — **BLOCKED (پس از انتشار و ۳۰ روز جمع‌آوری داده GSC)**.

تعریف Done: کد اجرا شده، تست مرتبط واقعاً انجام شده، شاهد ثبت شده؛ قابلیت index فنی با وضعیت Index گوگل متفاوت است. هیچ تعداد از پیش تعیین‌شده‌ای برای خدمات یا صفحات معتبر نیست.
