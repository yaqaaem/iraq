# راهنمای استقرار ایمن روی DirectAdmin (`10-DEPLOYMENT-GUIDE`)

> **هشدار حیاتی پیش از استقرار**:
> تا پیش از ممیزی و تأیید نهایی گزارش حاضر، نسخه عملیاتی `https://emam.my` را جایگزین نکنید. پیش از هرگونه تغییر، نسخه پشتیبان کامل از `public_html` تهیه کنید.

---

## ۱. فایل‌هایی که هنگام استقرار هرگز نباید حذف یا بازنویسی شوند
بسته `public_html.zip` به‌طور خودکار فایل‌های حساس و زنده زیر را **شامل نمی‌شود**، اما هنگام استخراج یا پاک‌سازی پوشه `public_html` مراقب باشید آن‌ها را دستی حذف نکنید:
1. `data/rates.json` و `data/rates-history.json` (نرخ‌های زنده تولیدشده توسط Cron)
2. `api/config.php` و فایل `.env` (کلیدهای API و تنظیمات خصوصی سرور)
3. فایل‌های تأیید مالکیت Google Search Console (مانند `google*.html`) و پوشه `.well-known/` (گواهی SSL و مالکیت)
4. پوشه `cron/` اگر سفارشی‌سازی محلی روی هاست انجام داده‌اید (اسکریپت‌های استاندارد درون بسته هماهنگ هستند اما Cron Jobهای تعریف‌شده در DirectAdmin نباید پاک شوند).

---

## ۲. گام‌های استقرار ایمن در DirectAdmin

### گام ۱: پشتیبان‌گیری (Backup)
در DirectAdmin → `File Manager` (یا SSH):
1. یک آرشیو کامل از پوشه فعلی `public_html` با نام `backup-public_html-pre-seo-YYYYMMDD.zip` بسازید و خارج از `public_html` ذخیره کنید.
2. به‌طور خاص از `.htaccess`، `api/config.php` و `data/rates.json` نسخه کپی جداگانه نگه دارید.

### گام ۲: بررسی سلامت بسته `public_html.zip`
پیش از آپلود، تطابق `SHA-256` بسته نهایی را بررسی کنید:
- نسخه: `v1.1.0` (Build `#19`)
- حجم: `3.14 MB` (`3,294,787` بایت، `418` فایل)
- `SHA-256`: `3c509a97ccc7aa9e6191bc742d9c2d42d15d4ff290251428d0bcc32a6b63960a`

### گام ۳: استقرار آزمایشی (Staging — پیشنهادی) یا استخراج در `public_html`
1. فایل `public_html.zip` را در `public_html` آپلود و Extract کنید (گزینه Overwrite برای فایل‌های جدید برنامه فعال باشد؛ چون `data/rates.json` و `api/config.php` در ZIP نیستند، دست‌نخورده باقی می‌مانند).
2. اطمینان حاصل کنید فایل `.htaccess` جدید در ریشه `public_html` جایگزین شده است (در File Manager گزینه نمایش فایل‌های مخفی / Dotfiles را بررسی کنید).
3. اگر پوشه قدیمی `p/services/` و `p/dossiers/` از نسخه قبلی روی هاست باقی مانده است، می‌توانید پس از اطمینان از کارکرد ریدایرکت `301` در `.htaccess`، آن پوشه قدیمی `p/` را حذف کنید تا قوانین ریدایرکت `.htaccess` بدون مزاحمت فایل فیزیکی قدیمی اجرا شوند (در `.htaccess` جدید قوانین `RewriteRule ^p/...` پیش از شرط `-f` قرار دارند، بنابراین حتی با وجود فایل قدیمی نیز `301` عمل می‌کند، اما حذف پوشه قدیمی `p/` پس از تأیید توصیه می‌شود).
4. در پنل **Cloudflare** گزینه `Caching → Configuration → Purge Everything` را بزنید تا کش قدیمی `index.html` و `sitemap.xml` پاک شود.

---

## ۳. چک‌لیست تأیید زنده بلافاصله پس از استقرار (Live Smoke Tests)
بلافاصله پس از استقرار، این دستورها را روی سیستم خود اجرا کنید و خروجی‌ها را با ستون «انتظار» تطبیق دهید:

```bash
# ۱. ریدایرکت www به دامنه اصلی (انتظار: 301 به https://emam.my/)
curl -sI https://www.emam.my/ | grep -iE 'HTTP/|location'

# ۲. ریدایرکت مسیرهای قدیمی /p/ (انتظار: 301 به مسیر تمیز)
curl -sI https://emam.my/p/services/1.html | grep -iE 'HTTP/|location'
curl -sI https://emam.my/p/services/65.html | grep -iE 'HTTP/|location'
curl -sI https://emam.my/p/dossiers/01-01-phone-registry-1405.html | grep -iE 'HTTP/|location'

# ۳. پاسخ 200 و عنوان اختصاصی بدون اجرای JS
curl -s https://emam.my/tools/iraqi-dinar-exchange/ | grep -o '<title>.*</title>'
curl -s https://emam.my/community/free-carpool/ | grep -o '<title>.*</title>'

# ۴. پاسخ 404 واقعی بدون Soft 404 (انتظار: HTTP/2 404)
curl -sI https://emam.my/this-page-does-not-exist-404/ | head -n 1

# ۵. هدر noindex روی مسیرهای خصوصی (انتظار: X-Robots-Tag: noindex, nofollow)
curl -sI https://emam.my/admin/ | grep -i x-robots-tag

# ۶. سلامت Sitemap، robots، llms و PHP API زنده
curl -sI https://emam.my/sitemap.xml | head -n 1
curl -sI https://emam.my/robots.txt | head -n 1
curl -sI https://emam.my/llms.txt | head -n 1
curl -s https://emam.my/api/rates | head -c 200
```

در صورت مشاهده هر خطای `500` در `.htaccess` یا اختلال در PHP API، بلافاصله طبق `docs/seo/14-ROLLBACK-GUIDE.md` به نسخه پشتیبان برگردید.
