# راهنمای بازگشت اضطراری (Rollback Guide) — عراقیار (`14-ROLLBACK-GUIDE`)

در صورت بروز هرگونه خطای غیرمنتظره پس از استقرار نسخه `v1.1.0` روی هاست DirectAdmin (مانند خطای `500 Internal Server Error` ناشی از `.htaccess`، اختلال در PHP API یا مشکل ریدایرکت در Cloudflare)، ظرف کمتر از ۲ دقیقه می‌توانید سایت را به وضعیت پایدار قبلی برگردانید.

---

## ۱. نشانه‌های نیاز فوری به Rollback
- بازگرداندن کد `500` یا حلقه ریدایرکت (`ERR_TOO_MANY_REDIRECTS`) روی صفحه اصلی یا ابزارها
- خطا در پاسخ `/api/rates` یا `/api/health`
- ناتوانی در بارگذاری فایل‌های `/assets/*.js` یا `/data/*.json`

---

## ۲. گام‌های بازگشت سریع در DirectAdmin
1. وارد `DirectAdmin → File Manager` شوید و به مسیر `public_html` بروید.
2. **اگر خطا صرفاً خطای `500` روی `.htaccess` است**:
   - فایل `.htaccess` فعلی را به `.htaccess.seo-failed` تغییر نام دهید و فایل پشتیبان `.htaccess` قبلی را بازگردانید.
   - بررسی کنید که آیا ماژول `mod_headers` یا `mod_deflate` روی هاست محدودیت دارد (در `.htaccess` جدید هر دو داخل `<IfModule>` محافظت شده‌اند).
3. **برای بازگشت کامل (Full Rollback)**:
   - فایل‌های حساس زنده را دست نزنید (`data/rates.json`, `api/config.php`, `.env`, `.well-known/`, `google*.html`).
   - پوشه‌های جدید پیش‌رندر‌شده (`tools/`, `guides/`, `dossiers/`, `directory/`, `links/`, `community/`, `categories/`, `about/`, `contact/`, `privacy/`, `terms/`, `editorial-policy/`, `newcomer/`, `offline/`, `feedback/`, `admin/`, `vault/`, `bookmarks/`, `settings/`) و فایل‌های `sitemap-*.xml`، `llms.txt` و `404.html` را حذف یا به پوشه موقت منتقل کنید.
   - فایل پشتیبان `backup-public_html-pre-seo-YYYYMMDD.zip` را مجدداً در `public_html` Extract کنید (مطمئن شوید `data/rates.json` و `api/config.php` با نسخه قدیمی‌تر جایگزین نشوند یا بلافاصله نسخه جاری آن‌ها را برگردانید).
4. **پاک‌سازی کش Cloudflare و مرورگر**:
   - در Cloudflare گزینه `Caching → Configuration → Purge Everything` را اجرا کنید.
   - چون Service Worker جدید (`sw.js`) در نسخه `v1.1.0` تنظیم شده است، در بازگشت کامل، فایل `sw.js` نسخه قبلی جایگزین شده و مرورگر کاربران در بازدید بعدی به‌طور خودکار Service Worker را به‌روزرسانی می‌کند.

---

## ۳. تأیید سلامت پس از Rollback
```bash
curl -sI https://emam.my/ | head -n 1
curl -s https://emam.my/api/rates | head -c 200
```
اگر هر دو با `200 OK` و JSON معتبر پاسخ دهند، بازگشت اضطراری با موفقیت کامل شده است. سپس علت خطا (مثلاً لاگ `Error Log` در DirectAdmin) را بررسی و پیش از تلاش مجدد رفع کنید.
