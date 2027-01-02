# بسته ابزارهای انتشار امن عراق‌یار روی DirectAdmin (PHP CLI — نسخه ابزار v1.1.3)

این بسته باید **کاملاً خارج از `public_html`** (مثلاً در `/home/YOUR_DA_USER/iraqyar-deploy/`) استخراج شود. هرگز این فایل‌ها را داخل `public_html` قرار ندهید.

> **نکته مهم مسیرها در Shell و Cron:** در `/bin/sh` و Cron Job دایرکت‌ادمین، نماد `~` پس از علامت `=` در آرگومان‌ها توسعه نمی‌یابد. همیشه از **مسیر مطلق کامل** (`/home/YOUR_DA_USER/...`) یا در محیط Terminal از `"$HOME/..."` استفاده کنید.

## محتویات این بسته
- `iraqyar-deploy.php` — ابزار اصلی انتشار نسخه `v1.1.3` (`plan`، `apply`، `cleanup`، `rollback`، `verify`)
- `deploy-config.example.php` — نمونه تنظیمات بدون اطلاعات محرمانه
- `test-iraqyar-deploy.php` — مجموعه ۲۴ آزمون خودکار ایزوله (صرفاً در پوشه موقت اجرا می‌شود و هیچ تماسی با `public_html` واقعی ندارد)
- `README-FA.md` — همین راهنما

## پیش‌نیازها
- PHP CLI نسخه **8.1 یا بالاتر** (روی هاست‌های DirectAdmin معمولاً `/usr/local/php81/bin/php` یا `/usr/local/php82/bin/php`)
- افزونه **`ZipArchive` (`ext-zip`)** فعال باشد (بررسی: `/usr/local/php81/bin/php -m | grep -i zip`)
- بدون نیاز به Python، Node.js یا Composer روی هاست

## اجرای آزمون ایزوله پیش از اولین انتشار (قابل اجرا از طریق Cron یک‌باره)
این فرمان هیچ فایلی در `public_html` واقعی را نمی‌خواند و تغییر نمی‌دهد:
```bash
/usr/local/php81/bin/php /home/YOUR_DA_USER/iraqyar-deploy/test-iraqyar-deploy.php \
  --tmp=/home/YOUR_DA_USER/iraqyar-tmp > /home/YOUR_DA_USER/iraqyar-logs/deploy-test.out 2>&1
```
پس از مشاهده `Summary: 24 passed, 0 failed.` در فایل خروجی، ردیف Cron موقت را حذف کنید.

## ترتیب امن انتشار هر نسخه (در Shell با متغیر `"$HOME"` یا مسیر مطلق)
1. ابتدا یک **پشتیبان کامل** از `public_html` خارج از وب‌روت تهیه کنید.
2. سه فایل `public_html.zip`، `public_html.zip.sha256` و `deployment-manifest.json` را در `/home/YOUR_DA_USER/iraqyar-releases/` آپلود کنید.
3. از روی `deploy-config.example.php` یک کپی با نام `deploy-config.php` بسازید، مسیرهای مطلق اکانت خود را تنظیم و مجوز آن را `0600` کنید.
4. **پیش‌نمایش غیرمخرب (`plan`):**
   ```bash
   php "$HOME/iraqyar-deploy/iraqyar-deploy.php" plan --config="$HOME/iraqyar-deploy/deploy-config.php"
   ```
5. پس از بررسی دقیق گزارش (`last-plan.json`)، **اجرای نصب (`apply`):**
   - اگر فایل مدیریت‌شده‌ای پس از انتشار قبلی به‌صورت دستی روی هاست ویرایش شده باشد، `apply` متوقف می‌شود و آن را بدون `--confirm-overwrite=<path>` بازنویسی نمی‌کند.
   ```bash
   php "$HOME/iraqyar-deploy/iraqyar-deploy.php" apply --config="$HOME/iraqyar-deploy/deploy-config.php"
   ```
6. **بررسی سلامت (`verify` — نیازمند Manifest معتبر و کامل شامل همه فایل‌های هسته و `assets/`):**
   ```bash
   php "$HOME/iraqyar-deploy/iraqyar-deploy.php" verify --config="$HOME/iraqyar-deploy/deploy-config.php" --url=https://emam.my
   ```
7. **بازگشت در صورت مشکل (`rollback`):**
   ```bash
   php "$HOME/iraqyar-deploy/iraqyar-deploy.php" rollback --config="$HOME/iraqyar-deploy/deploy-config.php" --transaction=<TRANSACTION_ID>
   ```
8. **پاک‌سازی امن به قرنطینه پس از حداقل ۷ روز (`cleanup`):**
   - فقط زمانی مجاز است که فایل ZIP ورودی دقیقاً مطابق نسخه نصب‌شده فعلی باشد و فایل‌های واقعی `sw.js` و `.htaccess` روی هاست را بررسی می‌کند.
   - اگر فایل واجد شرایطی هنوز تاریخ بازنشستگی نداشته باشد، `cleanup` حتی در حالت `NO_OP` زمان شروع مهلت ۷ روزه را در `retired.json` ثبت می‌کند (بدون حذف زودهنگام و بدون لمس فایل‌های ارجاع‌شده در `sw.js`).
   - فایل‌های ناشناخته (حتی Workboxهای قدیمی بدون مالکیت) بدون `--confirm-unowned=<path>` قرنطینه نمی‌شوند و حداقل مهلت نگهداری ۷ روز غیرقابل کاهش است.
   ```bash
   php "$HOME/iraqyar-deploy/iraqyar-deploy.php" cleanup --config="$HOME/iraqyar-deploy/deploy-config.php"
   ```

> **تذکر مهم درباره Cron یک‌باره:** در DirectAdmin Cron حتماً از مسیر مطلق کامل (`/home/YOUR_DA_USER/...`) و `--once-key=release-v1.1.1` و `--log=/home/YOUR_DA_USER/iraqyar-logs/deploy.log` استفاده کنید. محافظ `--once-key` حتی در صورت شکست یا قطع ناگهانی از اجرای مجدد ناخواسته جلوگیری می‌کند (`ONCE_KEY_BLOCKED`). بلافاصله پس از اتمام، ردیف Cron را حذف کنید.
