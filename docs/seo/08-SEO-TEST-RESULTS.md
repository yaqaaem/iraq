# گزارش مستند نتایج آزمایش‌ها و ممیزی خودکار (`08-SEO-TEST-RESULTS`)

- **نسخه آزمایش‌شده**: `v1.1.0` (Build `#19`, `2027-01-02T09:27:57.400Z`)
- **تاریخ اجرا**: `2027-01-02`
- **بسته خروجی بررسی‌شده**: `public_html.zip` (`3.14 MB`, `418` فایل)
- **SHA-256 بسته `public_html.zip`**: `3c509a97ccc7aa9e6191bc742d9c2d42d15d4ff290251428d0bcc32a6b63960a`

---

## ۱. جدول خلاصه آزمایش‌های اجراشده (با تفکیک محیط واقعی و محدودیت‌ها)

| # | آزمایش / فرمان بازتولید | محیط اجرا | نتیجه | شواهد عددی دقیق |
|---|---|---|---|---|
| ۱ | `npm test` (Vitest) | Node.js / Vitest | **PASS** | ۷ فایل تست، **۴۸ از ۴۸ تست قبول** (`seoRegistry.test.ts`, `emam.test.ts`, `v7Engines.test.ts`, `flightParsers.test.ts`, `carpoolRoutes.test.ts`, `themeManager.test.ts`, `recommendSite.test.ts`) |
| ۲ | `npm run lint` (`tsc --noEmit`) | TypeScript Compiler | **PASS** | **۰ خطا** |
| ۳ | `npm run build` | Vite + `generate-seo-assets.ts` + `package-public-html.mjs` | **PASS** | تولید ۱۹۴ HTML پیش‌رندر + `404.html` + ۵ فایل Sitemap + `robots.txt` + `llms.txt` + `rss.xml` + `public_html.zip` |
| ۴ | `npm run seo:check` | اسکریپت ممیزی خودکار (`scripts/seo-check.ts`) | **PASS** | `194` HTML بررسی‌شده، `189` قابل ایندکس، `5` `noindex`، `189` JSON-LD معتبر، `189` URL در Sitemap، **`0` لینک داخلی خراب**، **`0` خطای بحرانی**، **`0` هشدار**، اسکن عدم افشای secret/rates در ZIP موفق (`docs/seo/seo-check-report.json`) |
| ۵ | تست HTTP `200`/`301`/`404` و هدرهای امنیتی | سرور Production Express (`NODE_ENV=production PORT=3099 npx tsx server.ts`) | **PASS** | تمامی مسیرهای تمیز `200`؛ `/p/services/1.html` → `301` → `/tools/iraqi-dinar-exchange/`؛ `/p/services/65.html` → `301` → `/community/free-carpool/`؛ `/p/dossiers/01-01-phone-registry-1405.html` → `301` → `/dossiers/01-01-phone-registry-1405/`؛ `/about` → `301` → `/about/`؛ `/non-existent-seo-404/` → **`404`**؛ `/admin/` → `X-Robots-Tag: noindex, nofollow` |
| ۶ | تست مرورگر واقعی Chromium (Playwright) — Production Static | `http://127.0.0.1:3099` دسکتاپ (`1440×900`) و موبایل (`390×844`) | **PASS** | صفحه اصلی، `/tools/iraqi-dinar-exchange/`، `/dossiers/01-01-phone-registry-1405/` (متن ۲۱٬۹۸۰ کاراکتری پرونده بارگذاری کامل)، `/about/`، `/community/free-carpool/` موبایل (`scrollWidth=390`, `overflowX=false`) — **در تمام صفحات: `0` خطای کنسول و `0` هشدار**؛ صفحه ۴۰۴ با `robots=noindex, follow` |
| ۷ | تست مرورگر واقعی Chromium — Dev Server و مهاجرت Hash | `http://localhost:3000` | **PASS** | تبدیل خودکار `#/tool/2` → `/tools/phone-registry-calculator/`، `/categories/currency-finance/`، `/unknown-route-404-test/` (`noindex, follow`) بدون خطای کنسول |
| ۸ | تست زنده روی Apache/LiteSpeed + PHP (DirectAdmin) | محیط Sandbox فاقد باینری `apache2`/`httpd`/`php` است | **BLOCKED (محیط)** | قوانین `.htaccess` به‌صورت استاتیک بررسی و در `server.ts` شبیه‌سازی و تست شدند؛ اجرای تست زنده روی DirectAdmin/LiteSpeed پیش از جایگزینی عملیاتی بر عهده مالک است (دستورهای `curl` در `10-DEPLOYMENT-GUIDE.md`) |
| ۹ | بررسی وضعیت واقعی Google Index / GSC | محیط فاقد دسترسی به اکانت Google Search Console مالک است | **BLOCKED (دسترسی مالک)** | وضعیت واقعی ایندکس گوگل = **نامشخص** تا زمان ثبت و بررسی در GSC توسط مالک (`11-GOOGLE-SEARCH-CONSOLE-GUIDE.md`) |

---

## ۲. خلاصه خروجی ماشین‌خوان `docs/seo/seo-check-report.json`
```json
{
  "status": "PASS",
  "counts": {
    "totalRegistryRoutes": 194,
    "indexableRoutes": 189,
    "noindexRoutes": 5,
    "checkedHtmlFiles": 194,
    "jsonLdValidCount": 189,
    "brokenInternalLinks": 0,
    "sitemapTotalUrls": 189,
    "sitemapCounts": {
      "sitemap-core.xml": 24,
      "sitemap-tools.xml": 63,
      "sitemap-services.xml": 29,
      "sitemap-dossiers.xml": 73
    },
    "criticalFailures": 0,
    "warnings": 0
  },
  "packageArtifact": {
    "file": "public_html.zip",
    "sizeBytes": 3294787,
    "sizeMB": 3.14,
    "fileCount": 418,
    "sha256": "3c509a97ccc7aa9e6191bc742d9c2d42d15d4ff290251428d0bcc32a6b63960a"
  }
}
```

---

## ۳. دستورهای بازتولید مستقل برای ممیزی
```bash
npm test
npm run lint
npm run build
npm run seo:check
sha256sum public_html.zip
```
برای بررسی مستقیم رفتار HTTP در سرور تولید محلی:
```bash
NODE_ENV=production PORT=3099 npx tsx server.ts &
SRV_PID=$!
curl -sI http://127.0.0.1:3099/p/services/65.html | grep -iE 'HTTP/|location'
curl -sI http://127.0.0.1:3099/non-existent-seo-404/ | head -n 1
curl -sI http://127.0.0.1:3099/admin/ | grep -i x-robots-tag
kill $SRV_PID
```
