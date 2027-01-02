# راهنمای عملی انتشار ایمن عراق‌یار (emam.my) روی DirectAdmin (نسخه PHP CLI)

این راهنما برای مالک و اپراتور هاست DirectAdmin نوشته شده است تا نسخه‌های جدید عراق‌یار را **بدون بازنویسی فایل‌های زنده (`rates.json`، SQLite، `config.php`، `.env`)**، **بدون وابستگی به Python، Node.js یا GitHub Actions روی هاست** و با قابلیت **بازگشت تراکنشی (`rollback`)** منتشر و نگهداری کند.

---

## ۱. هشدارها و پیش‌نیازهای حیاتی پیش از اولین اجرا

1. **پشتیبان کامل پیش از اولین استفاده**: پیش از اولین اجرای `apply` روی هاست زنده، از بخش `Admin Backup / Create/Restore Backups` در DirectAdmin یک بکاپ کامل از `public_html` و پوشه‌های خصوصی بگیرید.
2. **هیچ‌گاه ابزار انتشار را داخل `public_html` نگذارید**: فایل `iraqyar-deploy.php`، `test-iraqyar-deploy.php`، `deploy-config.php`، `public_html.zip`، `public_html.zip.sha256`، `deployment-manifest.json` و پوشه `iraqyar-deploy-state` باید **کاملاً بیرون از `public_html`** باشند (مثلاً داخل `/home/YOUR_DA_USER/iraqyar-deploy/` و `/home/YOUR_DA_USER/iraqyar-releases/`).
3. **نکته بسیار مهم درباره نوشتن مسیرها در Shell و Cron**:
   - در `/bin/sh` و محیط Cron دایرکت‌ادمین، نماد `~` پس از علامت `=` در آرگومان‌های خط فرمان **توسعه نمی‌یابد** و باعث خطای پیدا نشدن فایل می‌شود.
   - در **Cron Job** همیشه از **مسیر مطلق کامل** (`/home/YOUR_DA_USER/...`) استفاده کنید.
   - در **Terminal / SSH** از مسیر مطلق کامل یا متغیر نقل‌قول‌شده `"$HOME/..."` (مانند `--config="$HOME/iraqyar-deploy/deploy-config.php"`) استفاده کنید.
4. **بررسی نسخه PHP CLI (حداقل ۸.۱) و افزونه `ZipArchive`**:
   ```bash
   php -v
   php -m | grep -i zip
   ```
   - اگر `php` پیش‌فرض نسخه قدیمی‌تر از ۸.۱ بود، مسیر دقیق PHP 8.1+ هاست را به‌کار ببرید (معمولاً `/usr/local/php81/bin/php` یا `/usr/local/php82/bin/php`).
   - اگر افزونه `zip` (`ZipArchive`) فعال نبود، اسکریپت با خطای روشن متوقف می‌شود. برای فعال‌سازی در DirectAdmin:
     `Account Manager` ← `Select PHP Version` ← بخش `Extensions` ← تیک **`zip`** را فعال و ذخیره کنید.
5. **فضای دیسک کافی**: پیش از انتشار، حداقل حدود ۲.۵ برابر حجم `public_html.zip` (معمولاً ۳۰ تا ۵۰ مگابایت) فضای آزاد داشته باشید.

---

## ۲. چیدمان پیشنهادی پوشه‌ها روی هاست DirectAdmin (قابل تنظیم)

`YOUR_DA_USER` را با نام کاربری واقعی اکانت DirectAdmin خود جایگزین کنید:

```text
/home/YOUR_DA_USER/
├── domains/
│   └── emam.my/
│       ├── public_html/                 ← وب‌روت واقعی سایت (مسیر --root)
│       └── iraqyar-deploy-state/        ← وضعیت خصوصی 0700، قفل flock، ژورنال و قرنطینه (خودکار ساخته می‌شود)
├── iraqyar-deploy/
│   ├── iraqyar-deploy.php               ← نسخه ابزار v1.1.3 (از directadmin-deployment-tools.zip)
│   ├── test-iraqyar-deploy.php          ← مجموعه ۲۴ آزمون ایزوله (از directadmin-deployment-tools.zip)
│   ├── deploy-config.php                ← کپی ویرایش‌شده از deploy-config.example.php (مجوز 0600)
│   └── README-FA.md
├── iraqyar-releases/
│   └── v1.1.1/
│       ├── public_html.zip
│       ├── public_html.zip.sha256
│       └── deployment-manifest.json
├── iraqyar-tmp/                         ← پوشه موقت اختصاصی برای اجرای آزمون ایزوله (اختیاری)
└── iraqyar-logs/
    └── deploy.log                       ← لاگ خصوصی خارج از وب‌روت (مجوز 0600)
```

---

## ۳. اجرای مجموعه آزمون PHP روی محیط ایزوله و موقت (بدون دست‌زدن به `public_html`)

بسته `directadmin-deployment-tools.zip` شامل فایل `test-iraqyar-deploy.php` (۲۴ آزمون خودکار کامل) است. این اسکریپت **هرگز به `public_html` واقعی دست نمی‌زند** و تمام آزمون‌ها را داخل یک پوشه موقت اختصاصی اجرا و در پایان پاک‌سازی می‌کند.

### اجرا در Terminal/SSH:
```bash
/usr/local/php81/bin/php "$HOME/iraqyar-deploy/test-iraqyar-deploy.php" --tmp="$HOME/iraqyar-tmp"
```

### اجرا از طریق Cron Job یک‌باره در DirectAdmin (وقتی دسترسی SSH ندارید):
1. پوشه‌های `/home/YOUR_DA_USER/iraqyar-logs` و `/home/YOUR_DA_USER/iraqyar-tmp` را بسازید.
2. یک Cron یک‌باره برای چند دقیقه بعد با دستور زیر ثبت کنید:
   ```bash
   /usr/local/php81/bin/php /home/YOUR_DA_USER/iraqyar-deploy/test-iraqyar-deploy.php \
     --tmp=/home/YOUR_DA_USER/iraqyar-tmp > /home/YOUR_DA_USER/iraqyar-logs/deploy-test.out 2>&1
   ```
3. فایل `/home/YOUR_DA_USER/iraqyar-logs/deploy-test.out` را در File Manager بررسی کنید؛ باید `Summary: 24 passed, 0 failed.` را ببینید.
4. **بلافاصله این Cron Job موقت را از DirectAdmin حذف کنید.**

---

## ۴. آماده‌سازی فایل تنظیمات (یک‌بار)

1. بسته `directadmin-deployment-tools.zip` را داخل `/home/YOUR_DA_USER/iraqyar-deploy/` استخراج کنید.
2. از روی `deploy-config.example.php` یک کپی با نام `deploy-config.php` بسازید و مجوز آن را روی `0600` بگذارید.
3. تمام مسیرهای مطلق `root`، `state`، `zip`، `sha256`، `manifest` و `log` را مطابق اکانت خود تنظیم کنید.

---

## ۵. مراحل انتشار استاندارد (در محیط Terminal/SSH با `"$HOME"` یا مسیر مطلق)

### گام ۱: پیش‌نمایش غیرمخرب (`plan` — پیش‌فرض)
این دستور **هیچ فایلی را روی سایت تغییر نمی‌دهد** و ایجاد، جایگزینی، تعارض‌های ویرایش دستی، فایل‌های ناشناخته، دسته‌بندی فایل‌های محافظت‌شده (بدون افشای نام فایل‌های محرمانه) و فضای دیسک را گزارش می‌کند:

```bash
php "$HOME/iraqyar-deploy/iraqyar-deploy.php" plan \
  --config="$HOME/iraqyar-deploy/deploy-config.php" \
  --zip="$HOME/iraqyar-releases/v1.1.1/public_html.zip"
```

> **نکته اولین اجرا**: اگر نسخه قبلی را دارید می‌توانید `--previous="$HOME/iraqyar-releases/prev/public_html.zip"` را اضافه کنید. اگر نسخه قبلی را ندارید، ابزار به‌صورت محافظه‌کارانه فقط فایل‌های نسخه جدید را نصب و ثبت می‌کند و هیچ فایل ناشناخته‌ای را پاک نمی‌کند.

### گام ۲: اعمال انتشار (`apply` — تنها پس از بررسی گزارش `plan`)
```bash
php "$HOME/iraqyar-deploy/iraqyar-deploy.php" apply \
  --config="$HOME/iraqyar-deploy/deploy-config.php" \
  --zip="$HOME/iraqyar-releases/v1.1.1/public_html.zip"
```

- **محافظت از ویرایش دستی**: اگر یک فایل مدیریت‌شده پس از انتشار قبلی به‌صورت دستی روی هاست ویرایش شده باشد، `apply` پیش از نوشتن هر فایلی متوقف می‌شود و تعارض را گزارش می‌دهد. تنها پس از بررسی و در صورت اطمینان می‌توانید همان فایل را صریحاً با `--confirm-overwrite=path/to/file` تأیید کنید.
- در پایان یک **شناسه تراکنش** چاپ می‌شود؛ آن را یادداشت کنید.

### گام ۳: راستی‌آزمایی پس از انتشار (`verify`)
`verify` تنها در صورت وجود **Manifest معتبر، سالم و کامل** (دارای ساختار درست، تطابق `fileCount`، هش‌های ۶۴ رقمی معتبر، بدون مسیرهای محافظت‌شده و شامل همه فایل‌های هسته و `assets/`) و تطابق ۱۰۰٪ فایل‌ها نتیجه `PASS` می‌دهد؛ در نبود Manifest معتبر یا ناقص بودن آن همیشه `FAIL` برمی‌گرداند:

```bash
php "$HOME/iraqyar-deploy/iraqyar-deploy.php" verify \
  --config="$HOME/iraqyar-deploy/deploy-config.php" \
  --manifest="$HOME/iraqyar-releases/v1.1.1/deployment-manifest.json" \
  --url=https://emam.my
```

### گام ۴ (اختیاری و با فرمان صریح): پاک‌سازی به قرنطینه (`cleanup`)
- **شرط تطابق نسخه فعال**: `cleanup` تنها زمانی مجاز است که فایل ZIP ورودی **دقیقاً با نسخه نصب‌شده فعلی** (`current-release.json` و فایل‌های زنده هاست) مطابقت داشته باشد.
- **بررسی فایل‌های واقعی هاست**: `cleanup` علاوه بر محتوای ZIP، فایل‌های زنده `sw.js` و `.htaccess` روی خود `public_html` را مستقیماً بررسی می‌کند.
- **حداقل مهلت ۷ روزه غیرقابل کاهش و ثبت امن زمان بازنشستگی**: حداقل مقدار `--grace-days` برابر `7` روز است و امکان کاهش آن به کمتر از ۷ روز وجود ندارد. برای فایل‌های واجد شرایط قدیمی که هنوز تاریخ بازنشستگی ندارند، `cleanup` حتی در حالت `NO_OP` زمان شروع مهلت را در `retired.json` ثبت می‌کند (بدون دور زدن مهلت ۷ روزه و بدون ثبت زمان بازنشستگی برای فایل‌هایی که هنوز در `sw.js` زنده ارجاع دارند).
- **حفاظت فایل‌های ناشناخته (حتی Workboxهای قدیمی)**: هیچ فایل ناشناخته‌ای (از جمله `workbox-*.js` بدون مالکیت ثبت‌شده در Manifest) بدون تأیید صریح `--confirm-unowned=<filename>` قرنطینه نمی‌شود.

```bash
php "$HOME/iraqyar-deploy/iraqyar-deploy.php" cleanup \
  --config="$HOME/iraqyar-deploy/deploy-config.php" \
  --zip="$HOME/iraqyar-releases/v1.1.1/public_html.zip"
```

---

## ۶. روش انتشار بدون دسترسی Shell (از طریق Cron Job یک‌باره در DirectAdmin)

> **هشدار بسیار مهم**:
> - در DirectAdmin Cron **همیشه مسیر مطلق کامل** (`/home/YOUR_DA_USER/...`) بنویسید (از `~` استفاده نکنید).
> - **هرگز** دستور `apply` یا `cleanup` را بدون `--once-key` روی Cron نگذارید.
> - محافظ `--once-key` بلافاصله پیش از شروع عملیات وضعیت `in_progress` را ثبت می‌کند؛ بنابراین **حتی در صورت شکست عملیات یا قطع ناگهانی سرور** نیز از اجرای مجدد ناخواسته جلوگیری کرده و وضعیت `ONCE_KEY_BLOCKED` برمی‌گرداند. برای تلاش مجدد پس از رفع مشکل، از یک کلید جدید (مثل `release-v1.1.1-retry2`) استفاده کنید.
> - بلافاصله پس از اتمام هر مرحله، **Cron Job موقت را از DirectAdmin حذف کنید**.

### مرحله الف: اجرای `plan` با Cron یک‌باره
```bash
/usr/local/php81/bin/php /home/YOUR_DA_USER/iraqyar-deploy/iraqyar-deploy.php plan \
  --config=/home/YOUR_DA_USER/iraqyar-deploy/deploy-config.php \
  --zip=/home/YOUR_DA_USER/iraqyar-releases/v1.1.1/public_html.zip \
  --log=/home/YOUR_DA_USER/iraqyar-logs/deploy.log >> /home/YOUR_DA_USER/iraqyar-logs/deploy-plan.out 2>&1
```
پس از بررسی `deploy-plan.out` و `last-plan.json`، این Cron را حذف کنید.

### مرحله ب: اجرای `apply` با محافظ `--once-key`
```bash
/usr/local/php81/bin/php /home/YOUR_DA_USER/iraqyar-deploy/iraqyar-deploy.php apply \
  --config=/home/YOUR_DA_USER/iraqyar-deploy/deploy-config.php \
  --zip=/home/YOUR_DA_USER/iraqyar-releases/v1.1.1/public_html.zip \
  --once-key=release-v1.1.1 \
  --log=/home/YOUR_DA_USER/iraqyar-logs/deploy.log >> /home/YOUR_DA_USER/iraqyar-logs/deploy-apply.out 2>&1
```
بلافاصله پس از مشاهده نتیجه در `deploy-apply.out`:
1. **این Cron Job را فوراً از DirectAdmin حذف کنید.**
2. یک Cron یک‌باره برای `verify` اجرا (و سپس حذف) کنید.

---

## ۷. بازگشت به نسخه قبل (`rollback`) و بازیابی اضطراری (`Recovery`)

```bash
php "$HOME/iraqyar-deploy/iraqyar-deploy.php" rollback \
  --config="$HOME/iraqyar-deploy/deploy-config.php" \
  --transaction=<TX_ID>
```

- `rollback` فقط روی **جدیدترین تراکنش فعال** مجاز است.
- در صورت ویرایش دستی فایل پس از انتشار، `rollback` تعارض گزارش می‌دهد و ویرایش دستی را بازنویسی نمی‌کند.
- فایل‌های زنده و خصوصی (`rates.json`، `config.php`، `.env`، SQLite) در هیچ حالتی توسط `rollback` دستکاری نمی‌شوند.
- در صورت قطع ناگهانی حین اجرا، تراکنش در وضعیت `in_progress` می‌ماند و با اجرای همین دستور `rollback --transaction=<TX_ID>` بازیابی کامل از بکاپ‌های تأییدشده `transactions/<TX_ID>/original/` انجام می‌شود.
- پوشه قرنطینه و بکاپ تراکنش‌ها هرگز خودکار پاک نمی‌شود؛ حذف نسخه‌های قدیمی آن صرفاً پس از اطمینان کامل و به‌صورت دستی توسط مالک انجام می‌شود.
