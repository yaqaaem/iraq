# بسته ابزارهای انتشار امن عراق‌یار روی DirectAdmin (PHP CLI)

این بسته باید **کاملاً خارج از `public_html`** (مثلاً در پوشه `~/iraqyar-deploy/`) استخراج شود. هرگز این فایل‌ها را داخل `public_html` قرار ندهید.

## پیش‌نیازها
- PHP CLI نسخه **8.1 یا بالاتر**
- افزونه **`ZipArchive` (`ext-zip`)** فعال باشد (بررسی: `php -m | grep -i zip`)
- بدون نیاز به Python، Node.js یا Composer روی هاست

## ترتیب امن انتشار هر نسخه
1. ابتدا یک **پشتیبان کامل** از `public_html` خارج از وب‌روت تهیه کنید.
2. سه فایل `public_html.zip`، `public_html.zip.sha256` و `deployment-manifest.json` را در پوشه‌ای بیرون از `public_html` (مثلاً `~/iraqyar-releases/`) آپلود کنید.
3. فایل `deploy-config.example.php` را با نام `deploy-config.php` کپی، مسیرهای واقعی DirectAdmin خود را تنظیم و مجوز آن را `0600` کنید.
4. **پیش‌نمایش غیرمخرب (`plan`):**
   ```bash
   php ~/iraqyar-deploy/iraqyar-deploy.php plan --config=~/iraqyar-deploy/deploy-config.php
   ```
5. پس از بررسی دقیق گزارش (`last-plan.json`)، **اجرای نصب (`apply`):**
   ```bash
   php ~/iraqyar-deploy/iraqyar-deploy.php apply --config=~/iraqyar-deploy/deploy-config.php
   ```
6. **بررسی سلامت (`verify`):**
   ```bash
   php ~/iraqyar-deploy/iraqyar-deploy.php verify --config=~/iraqyar-deploy/deploy-config.php --url=https://emam.my
   ```
7. **بازگشت در صورت مشکل (`rollback`):**
   ```bash
   php ~/iraqyar-deploy/iraqyar-deploy.php rollback --config=~/iraqyar-deploy/deploy-config.php --transaction=<TRANSACTION_ID>
   ```
8. **پاک‌سازی امن (قرنطینه) پس از گذشت مهلت ۷ روز (`cleanup`):**
   ```bash
   php ~/iraqyar-deploy/iraqyar-deploy.php cleanup --config=~/iraqyar-deploy/deploy-config.php
   ```

> **تذکر مهم درباره Cron بدون SSH:** اگر فقط به Cron Job در DirectAdmin دسترسی دارید، حتماً از `--once-key=v1.1.1-apply` و `--log=...` استفاده کنید تا اجرای تکراری متوقف شود و بلافاصله پس از اتمام، ردیف Cron را حذف کنید. راهنمای کامل در `docs/deployment/02-DIRECTADMIN-OPERATOR-GUIDE-FA.md` موجود است.
