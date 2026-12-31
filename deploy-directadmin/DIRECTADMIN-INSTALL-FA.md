# راهنمای نصب و ارتقای عراقیار (`emam.my`) روی DirectAdmin — نسخه ۵.۰.۱

این نسخه به‌طور کامل برای معماری **PHP-only (سازگار با PHP 8.0 تا 8.4)** بدون نیاز به Node.js و بدون وابستگی به سهمیه هوش مصنوعی برای نرخ ارز، طلا، سکه، اونس، پروازها و هواشناسی ساخته شده است.

## بسته تحویلی (۳ فایل ZIP مستقل)
1. **`public_html.zip`** — فایل‌های سایت و API (فاقد `data/rates.json` تا در ارتقاها هرگز نرخ زنده سرور بازنویسی نشود؛ فایل پشتیبان `data/rates.seed.json` برای نصب اولیه همراه آن است).
2. **`cron-jobs-emam-my.zip`** — فایل‌های نهایی و استاندارد کرون‌جاب بدون نیاز به هیچ ویرایش دستی (`update_emam_rates.php` و `update_emam_flights.php`).
3. **`directadmin-private-setup.zip`** — فقط برای نصب اولیه یا به‌روزرسانی تنظیمات خارج از `public_html` (`iraqyar-private/config.example.php`).

---

## گام‌های دقیق ارتقا از نسخه ۵.۰.۰ به ۵.۰.۱ روی سرور `emam.my`

### گام ۰ (توصیه‌شده برای بازگشت سریع): پشتیبان‌گیری ۳۰ ثانیه‌ای از ۵.۰.۰
1. در File Manager دایرکت‌ادمین، پیش از Extract کردن نسخه جدید:
   - یک کپی از `public_html/data/rates.json` و `public_html/api/` با نام `backup-v5.0.0` (یا یک فایل زیپ `backup-emam-5.0.0.zip` در خارج از `public_html`) نگه دارید.
   - فایل‌های `api/storage/*.sqlite` و `data/rates.json` در ارتقا دست‌نخورده باقی می‌مانند.

### گام ۱: بارگذاری `public_html.zip`
1. در File Manager دایرکت‌ادمین به مسیر زیر بروید:
   `/home/miuiraqn/domains/emam.my/public_html/`
2. فایل `public_html.zip` را آپلود و همان‌جا **Extract** کنید (با جایگزینی فایل‌های قبلی).
3. **خیالتان راحت باشد:** فایل زنده `data/rates.json` و پوشه `api/storage/` (شامل تابلوی انجمن‌ها و آمار) بازنویسی نمی‌شوند.

### گام ۲: به‌روزرسانی فایل‌های Cron Job (`cron-jobs-emam-my.zip`)
1. در File Manager به مسیر زیر بروید:
   `/home/miuiraqn/cron/`
2. فایل `cron-jobs-emam-my.zip` را آپلود و همان‌جا **Extract** کنید تا دو فایل زیر جایگزین شوند:
   - `/home/miuiraqn/cron/update_emam_rates.php` (نسخه Schema v3: دریافت هم‌زمان TGJU بازار ایران + بازار آزاد بغداد/اربیل از Shafaq + نرخ رسمی CBI + همگام‌سازی زائر)
   - `/home/miuiraqn/cron/update_emam_flights.php` (دریافت پروازهای نجف با جایگزین صفحه مسیر و چرخش خودکار لاگ)

### گام ۳: تنظیم نهایی Cron Jobs در پنل DirectAdmin
در بخش **Cron Jobs** دایرکت‌ادمین:
- کرون قدیمی `update_zaer_rate.php` را **حذف کنید** (کار آن اکنون یکپارچه و بدون مسدودسازی درون `update_emam_rates.php` انجام می‌شود).
- کرون تست ۵ دقیقه‌ای را به زمان‌بندی عادی برگردانید.
- فقط **۲ کرون زیر** فعال بمانند:
  1. **نرخ ارز چندمرجعی (ایران + بازار آزاد عراق + رسمی CBI)، طلا، سکه و همگام‌سازی زائر** (ساعت ۹:۰۵، ۱۲:۰۵، ۱۵:۰۵ و ۱۹:۰۵ تهران):
     `5 9,12,15,19 * * *` → `/usr/local/bin/php /home/miuiraqn/cron/update_emam_rates.php >/dev/null 2>&1`
  2. **نرخ پروازهای نجف** (ساعت ۹:۱۰ و ۱۸:۱۰ تهران):
     `10 9,18 * * *` → `/usr/local/bin/php /home/miuiraqn/cron/update_emam_flights.php >/dev/null 2>&1`

### گام ۴: تنظیمات خصوصی (`iraqyar-private/config.php`)
- اگر از نسخه ۵.۰.۰ فایل `/home/miuiraqn/domains/emam.my/iraqyar-private/config.php` را دارید، نیاز به تغییر اجباری ندارد و کاملاً سازگار است.
- در صورت تمایل می‌توانید `flight_cache_ttl => 14400` و `rates_stale_after_sec => 64800` را اضافه کنید (مقادیر پیش‌فرض ۵.۰.۱ خودکار همین‌ها هستند).

### گام ۵: بررسی سلامت پس از نصب
1. یک‌بار کرون نرخ و پرواز را دستی اجرا کنید (یا منتظر نوبت بعدی بمانید).
2. آدرس‌های زیر را در مرورگر باز کنید:
   - `https://emam.my/api/health` ← باید `version: "5.0.1"`، `rates.freshness: "fresh"`، `rates.iraqParallel` (بازار آزاد عراق) و `flights.status: "fresh"` برگرداند.
   - `https://emam.my/api/rates` ← باید نرخ‌های جدید Schema v3 (`pairs.USD_IQD_PARALLEL`, `pairs.USD_IQD_CBI`, `divergence`) و `stale: false` برگرداند.
   - `https://emam.my/api/gold-live` ← باید دقیقاً همان مقادیر و تاریخ جدید `rates.json` و مبنای بازار آزاد عراق برای طلای ۲۱ عیار را نشان دهد.
   - در مبدل ارز (`#/tool/1`) عدد `100` دلار وارد کنید و مطمئن شوید خروجی دینار بر پایه نرخ مستقیم بازار آزاد عراق محاسبه می‌شود (نه واسطه تومان).
   - در صفحه طلا (`#/tool/8`) روی دکمه **«استعلام نرخ جدید»** بزنید و بررسی کنید بدون خطا و بدون مصرف سهمیه هوش مصنوعی کار کند.

---

## بازگشت سریع به نسخه ۵.۰.۰ (Rollback در کمتر از ۲ دقیقه)
در صورتی که به هر دلیل بخواهید فوراً به نسخه ۵.۰.۰ برگردید:
1. فایل پشتیبان ۵.۰.۰ (`public_html.zip` نسخه ۵.۰.۰ یا `backup-emam-5.0.0.zip`) را در `/home/miuiraqn/domains/emam.my/public_html/` استخراج کنید.
2. فایل‌های `data/rates.json` (فیلدهای مسطح آن ۱۰۰٪ سازگار با ۵.۰.۰ باقی مانده‌اند) و `api/storage/*.sqlite` (جداول انجمن و آمار) بدون هیچ تغییر ساختاری همچنان با نسخه ۵.۰.۰ کار می‌کنند.
3. فایل قدیمی `/home/miuiraqn/cron/update_emam_rates.php` را در صورت نیاز بازگردانی کنید و حافظه کش مرورگر را یک‌بار تازه (Hard Reload) کنید.

