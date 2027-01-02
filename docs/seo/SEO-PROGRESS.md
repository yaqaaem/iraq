# گزارش پیشرفت اجرایی پروژه SEO عراق‌یار

- **آخرین به‌روزرسانی**: `2027-01-02`
- **نسخه فعلی شاخه آماده تحویل**: **`v1.1.1`** (بر مبنای `main` commit `afaf0365a5ac9d9395111823b92cac3f1870a991`)
- **وضعیت کلان**: تمامی ۱۶ بند اصلاحی ممیزی مستقل ChatGPT بر `v1.1.0` در کد، خط لوله Build/CI، تست‌های واقعی مرورگر و مستندات پیاده‌سازی و راستی‌آزمایی شدند؛ تنها موارد وابسته به خارج از Sandbox (اجرای CI و job واقعی `apache-directadmin-e2e` روی GitHub پس از Push، و استقرار زنده/GSC پس از تأیید ممیزی مجدد) با وضعیت صریح `BLOCKED` باز مانده‌اند.

---

## سابقه مراحل اجرا

### فاز ۱ (`v1.1.0` — پیاده‌سازی اولیه معماری SEO)
- پیاده‌سازی `seoRegistry.ts` (۱۹۴ مسیر: ۱۸۹ قابل ایندکس + ۵ `noindex`)، پیش‌رندر استاتیک، نقشه‌های سایت ماژولار، `og-iraqyar.jpg`، صفحات اعتماد و ۱۴ سند اولیه در `docs/seo/`.
- ممیزی مستقل ChatGPT روی Commit `afaf0365a5ac9d9395111823b92cac3f1870a991` انجام شد و ۱۶ اصلاح الزامی برای صدور مجوز انتشار اعلام گردید.

### فاز ۲ (`v1.1.1` — رفع کامل ۱۶ بند الزامی ممیزی مستقل)
1. **یکسان‌سازی CI و وابستگی‌ها (بند ۱، ۲، ۱۲، ۱۵)**:
   - حذف `bun.lock` و تولید `package-lock.json`؛ تغییر `.github/workflows/ci.yml` به `cache: 'npm'` + `npm ci`.
   - اتصال اجباری `npx tsx scripts/seo-check.ts` به `npm run build` و CI.
   - ساخت اسکریپت `scripts/test-apache-htaccess.sh` و job مستقل `apache-directadmin-e2e` (Apache 2.4 + PHP روی `ubuntu-latest`) برای تست مستقیم `public_html.zip`، قواعد `.htaccess` و APIهای PHP.
   - تولید خودکار `public_html.zip.sha256` و آپلود Artifact با نام `iraqyar-directadmin-v1.1.1`.
2. **اصلاح محتوا، هماهنگی React و تاریخ‌های واقعی (بند ۳، ۴، ۵، ۱۴)**:
   - افزودن `src/data/serviceSeoContent.ts` و `src/components/ServiceSeoContextPanel.tsx`؛ تأیید رندر ۹۲/۹۲ خدمت در Chromium با ۰ نشت فنی.
   - پاکسازی عبارات فنی (`rates.json`) از دو پرونده متنی کشف‌شده توسط گیت جدید `seo:check`.
   - استخراج تاریخ‌های واقعی میلادی ISO-8601 (`2026-12-25`, `2026-12-31`, `2027-01-01`, `2027-01-02`)؛ مسدودسازی تاریخ شمسی (`1405-10-04`) با قید `^20\d{2}-...`.
   - تولید خودکار و به‌روزرسانی `docs/seo/04-URL-MAPPING.csv` (`361` خط) و `docs/seo/05-PAGE-SEO-INVENTORY.csv` (`195` خط).
3. **اصلاح PWA Precache، مسیریابی، ۴۰۴، `robots.txt` و Schema (بند ۶، ۷، ۸، ۹، ۱۳)**:
   - اصلاح `vite.config.ts` و افزودن `syncServiceWorkerPrecache` در `generate-seo-assets.ts` پس از پیش‌رندر `dist/index.html` و پیش از ساخت ZIP؛ تطابق ۹۳/۹۳ منبع و تأیید نصب/آفلاین/عدم کش مسیرهای حساس در Chromium (`forbiddenCached: []`).
   - حفظ Query Parameters در مهاجرت Hash و ریدایرکت‌های `301` (`router.ts`, `App.tsx`, `server.ts`, `.htaccess`).
   - ساخت `src/data/validDossiers.ts` و حذف ریدایرکت کور `/p/dossiers/*` در `.htaccess` (جایگزینی با ۹۲+۷۳ قاعده دقیق)؛ تأیید HTTP `404` واقعی برای شناسه‌های نامعتبر.
   - رفع تضاد `robots.txt` با `noindex` (خروج مسیرهای HTML خصوصی از `Disallow` با حفظ `noindex, nofollow`، `X-Robots-Tag` و گیت `isAdmin`).
   - ارتقای `scripts/seo-check.ts` به اعتبارسنجی معنایی JSON-LD (`189/189`) و سرور HTTP واقعی (`189` صفحه `200`، `5` ریدایرکت `301`، `4` خطای `404`، `4` هدر `X-Robots-Tag`).
4. **آزمایش واقعی سرعت، ۹۲ خدمت و مستندسازی صادقانه (بند ۱۰، ۱۱، ۱۶)**:
   - تست واقعی ۹۲/۹۲ خدمت، ۷ API، ابزارهای اصلی و PWA در Headless Chromium (`0 pageerror`, `0 failures`).
   - بنچمارک همسان Production در برابر Production (میانه ۳ اجرا دسکتاپ/موبایل): کاهش `CLS` صفحه اصلی از `0.1116 → 0.0026` (دسکتاپ) و `0.3085 → 0.0028` (موبایل)؛ کشف و کاهش بخشی از `CLS` پرونده‌ها با اسکلتون `min-h-[75vh]` و ثبت صادقانه مقدار باقی‌مانده و محدودیت Lab.
   - بازنویسی صادقانه `08`, `09`, `10`, `13` و `SEO-EXECUTION-CHECKLIST.md` بدون علامت‌گذاری موارد `BLOCKED` به عنوان `PASS`.

---

## اقدامات باقیمانده (خارج از Sandbox / پس از ممیزی)
1. **مالک پروژه**: همگام‌سازی و Push نسخه `v1.1.1` به شاخه مستقل در `yaqaaem/iraq` تا GitHub Actions هر دو job (`quality-and-build` و `apache-directadmin-e2e`) را اجرا و Artifact `iraqyar-directadmin-v1.1.1` را منتشر کند.
2. **ممیزی مجدد مستقل ChatGPT**: بررسی PR، لاگ واقعی `apache-directadmin-e2e`، فایل‌های CSV و `13-FINAL-AUDIT-REPORT.md`.
3. **استقرار و Search Console**: صرفاً پس از تأیید ممیزی مجدد، استقرار روی DirectAdmin طبق `10-DEPLOYMENT-GUIDE.md` و اجرای گام‌های `11-GOOGLE-SEARCH-CONSOLE-GUIDE.md`.
