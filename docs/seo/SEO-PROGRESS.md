# دفتر اجرایی و گزارش پیشرفت SEO عراق‌یار
تاریخ ایجاد: 2027-01-01
آخرین به‌روزرسانی: 2027-01-02 (۱۲ دی ۱۴۰۵)
وضعیت: **READY_FOR_INDEPENDENT_AUDIT** — تمامی مراحل پیاده‌سازی فنی، آزمایش‌های محلی و Production Static، بسته `public_html.zip` و هر ۱۴ سند SEO تکمیل شده‌اند؛ ۳ مورد وابسته به محیط/دسترسی (`GitHub PR`، `Apache/PHP زنده روی DirectAdmin`، `Google Search Console مالک`) با وضعیت صریح `BLOCKED` ثبت شده‌اند. نسخه عملیاتی سایت جایگزین نشده است.

## مشخصات پروژه
- مخزن: `yaqaaem/iraq`
- دامنه: `https://emam.my`
- شاخه مبنا: `main`
- SHA مشاهده‌شده هنگام تدوین طرح: `a928b87782ff2a92421cfb5f84d6a3a55507f6e5`
- نسخه مشاهده‌شده هنگام تدوین طرح: `6.0.0`
- **SHA مبنای واقعی اجرای Gemini**: `4816ddf4c0083f090795615e5f16472fb319836b` (نسخه مبنا در کد: `1.0.4`)
- **شاخه اجرا / URL PR**: `BLOCKED` در محیط AI Studio (فاقد `.git` و `gh`؛ آماده انتقال به شاخه مستقل از طریق ابزار همگام‌سازی GitHub توسط مالک)
- **نسخه / Build / checksum بسته نهایی**: `v1.1.0` · Build `#19` (`2027-01-02T09:27:57.400Z`) · `public_html.zip` (`3.14 MB`, `418` فایل) · `SHA-256: 3c509a97ccc7aa9e6191bc742d9c2d42d15d4ff290251428d0bcc32a6b63960a`
- **ثبت مالکیت Search Console**: به گفته مالک انجام شده است؛ **وضعیت Index واقعی گوگل = نامشخص** (عدم دسترسی مجری به GSC).

## وضعیت مراحل
| مرحله | وضعیت | شواهد / فایل | قدم بعد |
|---|---|---|---|
| ممیزی و مبنا A01–A06 | **PASS** (به‌جز ساخت شاخه Git در A01: `BLOCKED`) | `01-SEO-AUDIT-BEFORE.md`, `02-SEO-ARCHITECTURE.md`, `04-URL-MAPPING.csv`, `05-PAGE-SEO-INVENTORY.csv` | همگام‌سازی GitHub توسط مالک |
| URL، رندر و indexability B01–B12 | **PASS** | `src/lib/seoRegistry.ts`, `router.ts`, `seoHead.ts`, `scripts/generate-seo-assets.ts`, `public/.htaccess`, `server.ts`, `vite.config.ts` | تأیید زنده روی DirectAdmin پس از ممیزی |
| محتوا و اعتبار C01–C10 | **PASS** | `TrustPages.tsx`, `CategoryHubPage.tsx`, `public/og-iraqyar.jpg`, `dist/llms.txt`, `03/06/12` | پایش CTR پس از انتشار |
| کارایی و پایش D01–D08 | **PASS** | `AdminReviewPage.tsx` (تب ادمین سئو), `analytics.ts`, `09-PERFORMANCE-COMPARISON.md`, `11-GOOGLE-SEARCH-CONSOLE-GUIDE.md` | ثبت داده‌های میدانی CrUX/GSC توسط مالک |
| تست و تحویل E01–E13 | **PASS** (به‌جز E06 Apache/PHP زنده و E11 GitHub PR: `BLOCKED`) | `08-SEO-TEST-RESULTS.md`, `seo-check-report.json`, ۱۴ سند کامل، `public_html.zip` | ممیزی مستقل ChatGPT |
| اقدامات پس از نشر F01–F04 | **BLOCKED (منتظر تأیید و استقرار مالک)** | دستورالعمل کامل در `10-DEPLOYMENT-GUIDE.md` و `11-GOOGLE-SEARCH-CONSOLE-GUIDE.md` | پس از تأیید نهایی ممیزی |

## شاخص‌های قابل ممیزی (داده واقعی اندازه‌گیری‌شده)
| شاخص | قبل (`v1.0.4`) | بعد (`v1.1.0`, Build `#19`) | روش / منبع |
|---|---|---|---|
| تعداد خدمات و ابزارهای منحصربه‌فرد | ۹۲ خدمت فعال (۱۲ دسته) | ۹۲ خدمت فعال (۱۲ دسته) — ۱۰۰٪ حفظ‌شده | `src/data/catalog.ts` + `seoRegistry.ts` |
| تعداد پرونده مستند و دسته | ۷۳ پرونده، ۱۲ دسته (بدون صفحه هاب دسته) | ۷۳ پرونده، ۱۲ صفحه هاب دسته + ۵ صفحه اعتماد | `05-PAGE-SEO-INVENTORY.csv` |
| تعداد صفحات عمومی واجد شرایط index | ۱ SPA + ۱۶۷ شل JS در `/p/` | **۱۸۹ صفحه تمیز بدون Hash** | `seoRegistry.ts` + `seo-check-report.json` |
| تعداد URLهای دارای status 200 و HTML مستقل | ۱ فایل `index.html` | **۱۹۴ فایل HTML پیش‌رندر‌شده** (`189` indexable + `5` noindex) + `404.html` | `npm run seo:check` + تست HTTP `PORT=3099` |
| تعداد URLهای noindex و علت | نامشخص | **۵ صفحه**: `/admin/`, `/vault/`, `/bookmarks/`, `/settings/` (`noindex, nofollow` خصوصی) و `/404/` (`noindex, follow`) | `seoRegistry.ts` + `public/.htaccess` |
| تعداد URLهای Sitemap | ۱۶۷ (به شل‌های `/p/*.html`) | **۱۸۹** در Sitemap Index ماژولار (`24` core + `63` tools + `29` services + `73` dossiers) | `dist/sitemap*.xml` + `seo:check` |
| پوشش title / description / canonical / JSON-LD | ناقص در SPA | **۱۰۰٪ یکتا و معتبر در تمام ۱۸۹ صفحه قابل ایندکس** (`0` خطای JSON-LD) | `docs/seo/seo-check-report.json` |
| خطای 404 یا Soft 404 و لینک خراب | Soft 404 (`200 OK`) | **HTTP `404` واقعی** + **`0` لینک داخلی خراب** | تست `PORT=3099` + `seo:check` |
| تست‌های regression pass/fail/blocked | — | `npm test`: **۴۸/۴۸ PASS** · `lint`: **۰ خطا** · `build`: **PASS** · `seo:check`: **PASS** · Playwright Prod: **۰ خطا** · Apache/PHP زنده: **BLOCKED** | `docs/seo/08-SEO-TEST-RESULTS.md` |
| LCP / FCP / کارایی (Lab) | Dev FCP `1480 ms` (`139` منبع) | Prod Static Prerendered: Home **FCP `84 ms` / DCL `90 ms`** (`40` منبع) · Tool **FCP `124 ms` / DCL `127 ms`** (`44` منبع) · Field CrUX: **نامشخص** | Chromium Playwright (`09-PERFORMANCE-COMPARISON.md`) |
| اندازه بسته `public_html.zip` | `2.66 MB` | **`3.14 MB`** (`418` فایل، بدون secrets و `rates.json`) | `package-public-html.mjs` + `seo:check` |
| وضعیت واقعی Index / Impression / CTR | نامشخص | **نامشخص** (نیازمند بررسی مالک در Google Search Console) | `11-GOOGLE-SEARCH-CONSOLE-GUIDE.md` |

## تصمیمات معماری
1. **پیش‌رندر زمان Build به‌جای SSR دائمی Node.js** (`2027-01-02`): به‌دلیل استقرار روی DirectAdmin (LiteSpeed/Apache + PHP بدون Node دائمی)، تولید ۱۹۴ فایل HTML کامل از خروجی Vite بهترین ترکیب برای تحویل آنی HTML به خزنده‌ها، حفظ PWA و سادگی Rollback بود (`scripts/generate-seo-assets.ts`).
2. **منبع واحد حقیقت (`src/lib/seoRegistry.ts`)** (`2027-01-02`): برای حذف هرگونه ناهماهنگی بین روتر، تگ‌های `<head>`، JSON-LD، Sitemap، نگاشت `301` و پنل ادمین، کل متادیتا در یک ماژول تایپ‌اسکریپت یکپارچه شد.
3. **تبدیل تمامی `fetch`های نسبی `./data/` و `./api/` به مسیر مطلق `/data/` و `/api/`** (`2027-01-02`): تست Playwright روی سرور Production (`http://127.0.0.1:3099/tools/iraqi-dinar-exchange/`) ۲۴ خطای ۴۰۴ کشف کرد که با اصلاح `dataLoader.ts`, `dossiers.ts`, `offlinePack.ts` و `EconomyAndUtilitySuitePage.tsx` کاملاً برطرف شد و به ۰ خطای کنسول رسید.
4. **نگاشت `/p/services/65.html` بر اساس `catalogId`** (`2027-01-02`): چون سرویس ۶۵ («هم‌سفری رایگان») در مسیر `#/community/ziyarat` قرار دارد نه `#/tool/65`، نگاشت در `router.ts` و `server.ts` به جستجو روی `catalogId` ارتقا یافت تا به `/community/free-carpool/` ریدایرکت `301` شود.

## روزنگار اجرا
- **2027-01-02 — مرحله ۱ (ممیزی و مبنا)**: دریافت وضعیت `main` (`4816ddf4c0083f090795615e5f16472fb319836b`), ممیزی زنده `https://emam.my` (کشف `www -> 200` و بلوک کلودفلر)، اندازه‌گیری Baseline (`public_html.zip = 2.66 MB`, Dev FCP `1480 ms`).
- **2027-01-02 — مرحله ۲ (زیرساخت سئو و صفحات جدید)**: تولید `public/og-iraqyar.jpg` (`1200×630`)، ایجاد `seoRegistry.ts`, `seoHead.ts`, `seoRegistry.test.ts`, `TrustPages.tsx`, `CategoryHubPage.tsx`, `NotFoundPage.tsx` و اتصال به `router.ts`, `App.tsx`, `Layout.tsx`, `AdminReviewPage.tsx`, `analytics.ts`, `vite.config.ts`, `public/.htaccess`, `server.ts`.
- **2027-01-02 — مرحله ۳ (تولیدکننده و کنترل خودکار Build #18)**: ساخت `scripts/generate-seo-assets.ts` و `scripts/seo-check.ts`، ارتقا به `v1.1.0`. کشف باگ مسیر نسبی `./data/` در تست Playwright Production روی `/tools/iraqi-dinar-exchange/`.
- **2027-01-02 — مرحله ۴ (رفع باگ مسیر نسبی و تأیید نهایی Build #19)**: اصلاح ۴ فایل fetch به `/data/` و `/api/`، اجرای `npm test` (۴۸/۴۸ PASS، کد خروج `0`)، `npm run lint` (`0` خطا، کد خروج `0`)، `npm run build` (موفق، کد خروج `0`)، `npm run seo:check` (`PASS`، `0` critical/warning، کد خروج `0`)، تست HTTP و Playwright روی `PORT=3099` (دسکتاپ و موبایل `390×844` با **`0` خطای کنسول**).
- **2027-01-02 — مرحله ۵ (مستندسازی کامل)**: تکمیل تمام ۱۴ سند در `docs/seo/` (`01` تا `14`) و به‌روزرسانی نهایی `SEO-EXECUTION-CHECKLIST.md` و `SEO-PROGRESS.md`.

## موانع، خطاها و اقدامات مالک
| مورد | وضعیت | علت و مدرک | اقدام لازم / مسئول |
|---|---|---|---|
| ساخت شاخه Git و Pull Request روی `yaqaaem/iraq` | **BLOCKED** | محیط AI Studio فاقد `.git` و توکن `gh` است | مالک با دکمه GitHub در AI Studio تغییرات را روی شاخه مستقل (`feat/seo-architecture-v1.1.0`) ثبت و PR باز کند |
| تست زنده روی Apache/LiteSpeed + PHP (DirectAdmin) | **BLOCKED** | نبود باینری `apache2`/`httpd`/`php` در Sandbox | مالک پس از ممیزی و استقرار در Staging/Host دستورهای `curl` سند `10-DEPLOYMENT-GUIDE.md` را اجرا کند |
| وضعیت واقعی Google Index / GSC / CrUX | **BLOCKED** | نبود دسترسی مجری به حساب Search Console مالک | مالک پس از انتشار، Sitemap Index را ثبت و URL Inspection را طبق `11-GOOGLE-SEARCH-CONSOLE-GUIDE.md` انجام دهد |

## تحویل و ادامه کار
- [ ] لینک PR و commit نهایی — **BLOCKED (نیازمند اقدام مالک از طریق دکمه GitHub)**
- [x] بسته `public_html.zip` و checksum (`3c509a97ccc7aa9e6191bc742d9c2d42d15d4ff290251428d0bcc32a6b63960a`)
- [x] گزارش نهایی و 14 فایل مستندات در `docs/seo/`
- [x] شواهد مستقل و فرمان‌های بازتولید (`08-SEO-TEST-RESULTS.md` + `seo-check-report.json`)
- [x] راهنمای DirectAdmin و rollback (`10-DEPLOYMENT-GUIDE.md` + `14-ROLLBACK-GUIDE.md`)
- [x] گزارش محدودیت‌ها و اقدامات مالک (`13-FINAL-AUDIT-REPORT.md`)
