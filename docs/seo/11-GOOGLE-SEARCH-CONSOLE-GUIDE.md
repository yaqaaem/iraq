# راهنمای Google Search Console و پایش واقعی (`11-GOOGLE-SEARCH-CONSOLE-GUIDE`)

> **تذکر مهم شفافیت**:
> تا زمان اجرای این گام‌ها توسط مالک سایت در حساب Google Search Console دامنه `emam.my`، وضعیت واقعی Index گوگل، Impression، Click و CTR **«نامشخص»** است. قبولی در `npm run seo:check` به‌معنای **آمادگی کامل فنی برای ایندکس (Technical Indexability)** است، نه تضمین ایندکس فوری در گوگل.

---

## ۱. اقدامات روز اول پس از انتشار نسخه جدید روی دامنه زنده
1. وارد [Google Search Console](https://search.google.com/search-console) و دارایی `emam.my` (ترجیحاً Domain Property) شوید.
2. **ثبت Sitemap Index جدید**:
   - از منوی `Indexing → Sitemaps` نشانی زیر را ثبت کنید:
     `https://emam.my/sitemap.xml`
   - انتظار می‌رود گوگل ۴ نقشه فرزند (`sitemap-core.xml`، `sitemap-tools.xml`، `sitemap-services.xml`، `sitemap-dossiers.xml`) با مجموع **۱۸۹ URL** را شناسایی کند.
   - اگر نقشه قدیمی دیگری ثبت شده بود و خطا می‌داد، پس از موفقیت نقشه جدید آن را بررسی کنید.
3. **بازرسی زنده (URL Inspection → Test Live URL)** روی ۶ نمونه کلیدی:
   - `https://emam.my/`
   - `https://emam.my/tools/iraqi-dinar-exchange/`
   - `https://emam.my/tools/phone-registry-calculator/`
   - `https://emam.my/community/free-carpool/`
   - `https://emam.my/dossiers/01-01-phone-registry-1405/`
   - `https://emam.my/about/`
   - در هر صفحه بررسی کنید: `Page is indexable`، `Google-selected canonical` با نشانی تمیز برابر است و اسکرین‌شات رندر شده خطای لود منابع ندارد؛ سپس `Request Indexing` را بزنید.
4. **تأیید خروج مسیرهای خصوصی**:
   - `https://emam.my/admin/` را با URL Inspection تست کنید و مطمئن شوید به‌خاطر `noindex` و `robots.txt` ایندکس نمی‌شود.

---

## ۲. بررسی Cloudflare و `robots.txt`
- در ممیزی مبنا مشاهده شد Cloudflare به‌صورت خودکار دستورالعمل‌های `Content-Signal` را به `robots.txt` اضافه می‌کند.
- در GSC بخش `Settings → robots.txt` بررسی کنید وضعیت `Fetched` بدون خطای syntax باشد و هیچ مسیر عمومی (`/tools/`, `/dossiers/`, `/guides/`, `/community/`, `/categories/`) مسدود نشده باشد.

---

## ۳. پایش گزارش‌های کلیدی در هفته‌های ۱ تا ۴
- **`Indexing → Pages`**:
  - پیگیری انتقال طبیعی URLهای قدیمی `/p/services/*.html` و `/p/dossiers/*.html` به وضعیت `Page with redirect` (نشان‌دهنده عمل صحیح `301`).
  - اطمینان از صفر بودن `Soft 404`، `Redirect error` و `Blocked by robots.txt` روی صفحات عمومی.
- **`Enhancements` (داده ساختاریافته)**:
  - بررسی نبود خطای نحوی در `BreadcrumbList` و سایر اسکیماهای JSON-LD.
- **`Experience → Core Web Vitals`**:
  - پس از ۲۸ روز جمع‌آوری داده میدانی (CrUX)، بررسی LCP/INP/CLS واقعی موبایل و دسکتاپ.
- **`Performance → Search results`**:
  - ثبت Baseline واقعی کلیک، نمایش (Impression)، CTR و رتبه میانگین برای کلیدواژه‌های اصلی (دینار عراق، رجیستری گوشی، اقامت نجف، هم‌سفری کربلا).
