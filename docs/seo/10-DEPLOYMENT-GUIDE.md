# راهنمای استقرار Production روی DirectAdmin — نسخه v1.1.1

> **هشدار ایمنی:** تا پیش از تأیید ممیزی مجدد مستقل و بررسی خروجی سبز GitHub Actions (به‌ویژه job `apache-directadmin-e2e`)، فایل‌های نسخه عملیاتی `emam.my` را جایگزین نکنید.

---

## ۱. اقلام تحویلی و محل دریافت بسته `v1.1.1`

پس از Push شاخه `v1.1.1` به GitHub (`yaqaaem/iraq`)، خط لوله `.github/workflows/ci.yml` به‌صورت خودکار بسته Production و گواهی‌های اصالت آن را در بخش **GitHub Actions Artifacts** با نام `iraqyar-directadmin-v1.1.1` منتشر می‌کند:

| فایل | توضیح |
|---|---|
| `public_html.zip` | بسته کامل و آماده استقرار (`418` فایل، `~3.25 MB`) شامل ۱۹۴ صفحه HTML پیش‌رندرشده، `404.html`، `sw.js` همگام‌سازی‌شده با ۹۳ منبع precache، نقشه‌های سایت XML، `robots.txt`، `llms.txt`، `rss.xml`، `og-iraqyar.jpg` و `.htaccess` نهایی با ۹۲+۷۳ قاعده `301` دقیق |
| `public_html.zip.sha256` | فایل رسمی `SHA-256` تولیدشده از همان Build دقیق (برای راستی‌آزمایی پیش از استخراج) |
| `docs/seo/seo-check-report.json` | گزارش ماشینی گیت `npm run seo:check` برای همان Build |
| `docs/seo/04-URL-MAPPING.csv` | جدول کامل ۳۶۰ نگاشت URLهای قدیم به جدید |
| `docs/seo/05-PAGE-SEO-INVENTORY.csv` | فهرست کامل ۱۹۴ صفحه با متادیتا، Schema و تاریخ `lastmod` واقعی |

> **فایل‌های محافظت‌شده (عمداً خارج از `public_html.zip`):**
> - `data/rates.json` (نرخ‌های زنده تولیدشده توسط Cron روی هاست — هرگز بازنویسی نمی‌شود)
> - `config.php` و `.env` (تنظیمات محرمانه هاست)
> - `assets/aistudio/*` و فایل‌های فونت قدیمی `*.woff`

---

## ۲. گام‌های ایمن استقرار روی DirectAdmin

### گام ۱: راستی‌آزمایی بسته و تهیه پشتیبان کامل
1. در فایل‌منیجر DirectAdmin از کل پوشه فعلی `public_html` یک نسخه پشتیبان کامل (`backup-public_html-pre-v1.1.1.zip`) در خارج از `public_html` تهیه کنید.
2. صحت بسته دانلودشده را با فایل `public_html.zip.sha256` بررسی کنید:
   ```bash
   sha256sum -c public_html.zip.sha256
   ```

### گام ۲: حفظ داده‌ها و فایل‌های تأیید مالکیت روی هاست
پیش از استخراج بسته جدید، اطمینان حاصل کنید فایل‌های زیر دست‌نخورده باقی بمانند یا بلافاصله بازگردانی شوند:
- `public_html/data/rates.json`
- `public_html/api/` و فایل تنظیمات محرمانه خارج از وب‌روت (`deploy-directadmin/config.php`)
- پوشه `public_html/.well-known/` (تأیید SSL / Let's Encrypt)
- فایل‌های تأیید مالکیت موتورهای جستجو (مثل `google*.html`) در صورت وجود
- کرون‌جاب‌های فعال در DirectAdmin

### گام ۳: استخراج بسته و بررسی دسترسی‌ها
1. بسته `public_html.zip` را داخل `public_html` استخراج کنید تا `.htaccess`، `index.html`، `sw.js`، نقشه‌های سایت و پوشه‌های مسیرهای تمیز (`/tools/`, `/services/`, `/dossiers/`, `/community/`, ...) جایگزین شوند.
2. مطمئن شوید فایل `.htaccess` مخفی در ریشه `public_html/.htaccess` قرار گرفته و دسترسی پوشه‌ها `755` و فایل‌ها `644` است.
3. در صورت فعال بودن Cloudflare، پس از استقرار، کش Cloudflare را یک‌بار **Purge Everything** کنید تا نسخه‌های قدیمی `index.html` یا `sw.js` سرو نشوند.

---

## ۳. چک‌لیست آزمایش زنده بلافاصله پس از استقرار (روی دامنه واقعی)

```bash
# ۱) صفحه اصلی و ابزار کلیدی (HTTP 200)
curl -sI https://emam.my/ | head -n 5
curl -sI https://emam.my/tools/iraqi-dinar-exchange/ | head -n 5

# ۲) ریدایرکت ۳۰۱ دامنه www و مسیرهای قدیمی /p/* با حفظ Query String
curl -sI https://www.emam.my/tools/iraqi-dinar-exchange/ | grep -iE 'HTTP/|location:'
curl -sI 'https://emam.my/p/services/1.html?amount=50000' | grep -iE 'HTTP/|location:'

# ۳) خطای ۴۰۴ واقعی برای پرونده نامعتبر (بدون Soft 404)
curl -sI https://emam.my/dossiers/nonexistent-dossier-999/ | head -n 5
curl -sI https://emam.my/p/dossiers/nonexistent-dossier-999.html | head -n 5

# ۴) هدر X-Robots-Tag برای مسیرهای خصوصی و سلامت APIهای PHP
curl -sI https://emam.my/admin/ | grep -iE 'HTTP/|x-robots-tag:'
curl -s https://emam.my/api/health
curl -s https://emam.my/api/rates | head -c 200

# ۵) فایل‌های SEO و خوراک‌ها
curl -s https://emam.my/robots.txt
curl -s https://emam.my/sitemap.xml | head -n 25
```

در صورت مشاهده هرگونه اختلال، طبق راهنمای [`14-ROLLBACK-GUIDE.md`](./14-ROLLBACK-GUIDE.md) در کمتر از ۲ دقیقه نسخه پشتیبان قبلی را بازگردانی کنید.
