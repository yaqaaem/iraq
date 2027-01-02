# راهنمای عملی انتشار ایمن عراق‌یار (emam.my) روی DirectAdmin (نسخه PHP CLI)

این راهنما برای مالک و اپراتور هاست DirectAdmin نوشته شده است تا نسخه‌های جدید عراق‌یار را **بدون بازنویسی فایل‌های زنده (`rates.json`، SQLite، `config.php`، `.env`)**، **بدون وابستگی به Python، Node.js یا GitHub Actions روی هاست** و با قابلیت **بازگشت تراکنشی (`rollback`)** منتشر و نگهداری کند.

---

## ۱. هشدارها و پیش‌نیازهای حیاتی پیش از اولین اجرا

1. **پشتیبان کامل پیش از اولین استفاده**: پیش از اولین اجرای `apply` روی هاست زنده، از بخش `Admin Backup / Create/Restore Backups` در DirectAdmin یک بکاپ کامل از `public_html` و پوشه‌های خصوصی بگیرید.
2. **هیچ‌گاه ابزار انتشار را داخل `public_html` نگذارید**: فایل `iraqyar-deploy.php`، `deploy-config.php`، `public_html.zip`، `public_html.zip.sha256`، `deployment-manifest.json` و پوشه `iraqyar-deploy-state` باید **کاملاً بیرون از `public_html`** باشند (مثلاً داخل `~/iraqyar-deploy/` و `~/iraqyar-releases/`).
3. **بررسی نسخه PHP CLI (حداقل ۸.۱) و افزونه `ZipArchive`**:
   در Terminal / SSH (یا از طریق تست یک‌باره Cron) بررسی کنید:
   ```bash
   php -v
   php -m | grep -i zip
   ```
   - اگر `php` پیش‌فرض نسخه قدیمی‌تر از ۸.۱ بود، مسیر دقیق PHP 8.1+ هاست را به‌کار ببرید (معمولاً `/usr/local/php81/bin/php` یا `/usr/local/php82/bin/php` یا `/usr/local/bin/php`).
   - اگر افزونه `zip` (`ZipArchive`) فعال نبود، اسکریپت با خطای روشن متوقف می‌شود. برای فعال‌سازی در DirectAdmin:
     `Account Manager` ← `Select PHP Version` (یا `PHP Settings`) ← بخش `Extensions` ← تیک **`zip`** را فعال و ذخیره کنید.
4. **فضای دیسک کافی**: پیش از انتشار، حداقل حدود ۲.۵ برابر حجم `public_html.zip` (معمولاً ۳۰ تا ۵۰ مگابایت) فضای آزاد داشته باشید تا هم بکاپ تراکنش و هم استیج موقت بدون خطا انجام شود.

---

## ۲. چیدمان پیشنهادی پوشه‌ها روی هاست DirectAdmin (قابل تنظیم)

مسیر `HOME` نمونه زیر را با مسیر واقعی اکانت هاست خود جایگزین کنید (در تنظیمات زیر از `~` یا مسیر مطلق واقعی هاست استفاده کنید):

```text
/home/<USER>/
├── domains/
│   └── emam.my/
│       ├── public_html/                 ← وب‌روت واقعی سایت (مسیر --root)
│       └── iraqyar-deploy-state/        ← وضعیت خصوصی 0700، قفل flock، ژورنال و قرنطینه (خودکار ساخته می‌شود)
├── iraqyar-deploy/
│   ├── iraqyar-deploy.php               ← از directadmin-deployment-tools.zip
│   ├── deploy-config.php                ← کپی ویرایش‌شده از deploy-config.example.php (مجوز 0600)
│   └── README-FA.md
├── iraqyar-releases/
│   └── v1.1.1/
│       ├── public_html.zip
│       ├── public_html.zip.sha256
│       └── deployment-manifest.json
└── iraqyar-logs/
    └── deploy.log                       ← لاگ خصوصی خارج از وب‌روت (مجوز 0600)
```

---

## ۳. آماده‌سازی فایل تنظیمات (یک‌بار)

1. بسته `directadmin-deployment-tools.zip` را داخل `/home/<USER>/iraqyar-deploy/` استخراج کنید.
2. از روی `deploy-config.example.php` یک کپی با نام `deploy-config.php` بسازید و مجوز آن را روی `0600` بگذارید.
3. مسیر واقعی `root` (پوشه `public_html`)، `state` و `log` را در آن تنظیم کنید.

---

## ۴. مراحل انتشار استاندارد (اگر دسترسی Terminal/SSH دارید)

### گام ۱: پیش‌نمایش غیرمخرب (`plan` — پیش‌فرض)
این دستور **هیچ فایلی را روی سایت تغییر نمی‌دهد** و گزارش کامل ایجاد، جایگزینی، فایل‌های ناشناخته، تعارض‌ها (ویرایش دستی)، دسته‌بندی فایل‌های محافظت‌شده (بدون افشای نام فایل‌های محرمانه) و فضای دیسک را نشان می‌دهد:

```bash
php ~/iraqyar-deploy/iraqyar-deploy.php plan \
  --config=~/iraqyar-deploy/deploy-config.php \
  --zip=~/iraqyar-releases/v1.1.1/public_html.zip
```

> **نکته اولین اجرا**: اگر پیش‌تر نسخه‌ای با این ابزار منتشر نکرده‌اید، در صورت در دسترس بودن فایل ZIP نسخه قبلی می‌توانید گزینه `--previous=~/iraqyar-releases/prev/public_html.zip` (یا `--previous-manifest=...`) را اضافه کنید. اگر نسخه قبلی را ندارید هیچ ایرادی ندارد؛ ابزار به‌صورت محافظه‌کارانه فقط فایل‌های نسخه جدید را نصب و ثبت می‌کند و هیچ فایل ناشناخته‌ای را پاک نمی‌کند.

### گام ۲: اعمال انتشار (`apply` — تنها پس از بررسی گزارش `plan`)
پس از آنکه گزارش `plan` را دیدید و از صحت آن مطمئن شدید:

```bash
php ~/iraqyar-deploy/iraqyar-deploy.php apply \
  --config=~/iraqyar-deploy/deploy-config.php \
  --zip=~/iraqyar-releases/v1.1.1/public_html.zip
```

- اسکریپت ابتدا امضای `.sha256` و `deployment-manifest.json` را کنترل می‌کند.
- سپس از همه فایل‌هایی که قرار است جایگزین شوند بیرون از `public_html` بکاپ می‌گیرد و هش بکاپ را تأیید می‌کند.
- فایل‌های `assets/` را اول و فایل‌های `index.html`، `sw.js` و `.htaccess` را در انتها به‌صورت اتمی جایگزین می‌کند.
- در پایان یک **شناسه تراکنش** (مثلاً `20270102T120000Z-a1b2c3d4-12345`) چاپ می‌شود؛ آن را یادداشت کنید.

### گام ۳: راستی‌آزمایی پس از انتشار (`verify`)
بررسی محلی تمام فایل‌ها، هش‌ها، نبود ابزار انتشار در `public_html` و تست غیرمخرب HTTP سایت:

```bash
php ~/iraqyar-deploy/iraqyar-deploy.php verify \
  --config=~/iraqyar-deploy/deploy-config.php \
  --manifest=~/iraqyar-releases/v1.1.1/deployment-manifest.json \
  --url=https://emam.my
```

### گام ۴ (اختیاری و با فرمان صریح): پاک‌سازی به قرنطینه (`cleanup`)
پس از گذشت حداقل **۷ روز** از بازنشستگی فایل‌های قدیمی `assets/*` یا `workbox-*.js` (و برای مسیرهای قدیمی `/p/*` تنها در صورتی که ریدایرکت دقیق `301` در `.htaccess` وجود داشته باشد):

```bash
php ~/iraqyar-deploy/iraqyar-deploy.php cleanup \
  --config=~/iraqyar-deploy/deploy-config.php \
  --zip=~/iraqyar-releases/v1.1.1/public_html.zip
```

- **مهم**: دستور `cleanup` هیچ فایلی را به‌طور دائم حذف نمی‌کند؛ بلکه فایل‌های واجد شرایط را به پوشه قرنطینه بیرون از وب‌روت (`iraqyar-deploy-state/transactions/<TX_ID>/original/`) منتقل می‌کند.
- فایل‌های ویرایش‌شده دستی روی هاست (`conflict`)، فایل‌های ناشناخته، فایل‌های زنده (`rates.json`، SQLite، `config.php`، `.env`) و فایل‌هایی که هنوز در `sw.js` ارجاع دارند، **هرگز** به قرنطینه منتقل نمی‌شوند.
- حذف دائمی محتویات پوشه قرنطینه فقط پس از بررسی و تصمیم دستی مالک انجام می‌شود.

---

## ۵. روش انتشار بدون دسترسی Shell (از طریق Cron Job یک‌باره در DirectAdmin)

اگر روی هاست دسترسی Terminal/SSH ندارید، می‌توانید از بخش **Advanced Features → Cron Jobs** در DirectAdmin به‌صورت **یک‌باره و محافظت‌شده با `--once-key`** استفاده کنید.

> **هشدار بسیار مهم امنیتی و عملیاتی**:
> - **هرگز** دستور `apply` را بدون `--once-key` روی Cron هر دقیقه‌ای نگذارید؛ اجرای مکرر و بدون محافظ `apply` خطرناک است.
> - این اسکریپت خودش هرگز Cron دائمی ایجاد نمی‌کند.
> - بلافاصله پس از مشاهده نتیجه در فایل لاگ خصوصی، **Cron Job موقت را از DirectAdmin حذف کنید**.

### مرحله الف: اجرای `plan` با Cron یک‌باره
یک Cron با زمان چند دقیقه آینده بسازید (مثلاً دقیقه مشخص ساعت فعلی) و پس از اجرا حذف کنید:
```bash
/usr/local/php82/bin/php /home/<USER>/iraqyar-deploy/iraqyar-deploy.php plan \
  --config=/home/<USER>/iraqyar-deploy/deploy-config.php \
  --zip=/home/<USER>/iraqyar-releases/v1.1.1/public_html.zip \
  --log=/home/<USER>/iraqyar-logs/deploy.log >> /home/<USER>/iraqyar-logs/deploy-plan.out 2>&1
```
سپس در File Manager فایل `/home/<USER>/iraqyar-logs/deploy-plan.out` و `iraqyar-deploy-state/last-plan.json` را بخوانید و این Cron را حذف کنید.

### مرحله ب: اجرای `apply` با محافظ `--once-key`
کلید یکتا (`--once-key=release-v1.1.1`) تضمین می‌کند حتی اگر Cron دو بار اجرا شود، بار دوم بدون هیچ تغییری با پیام `ALREADY_APPLIED` خارج شود:
```bash
/usr/local/php82/bin/php /home/<USER>/iraqyar-deploy/iraqyar-deploy.php apply \
  --config=/home/<USER>/iraqyar-deploy/deploy-config.php \
  --zip=/home/<USER>/iraqyar-releases/v1.1.1/public_html.zip \
  --once-key=release-v1.1.1 \
  --log=/home/<USER>/iraqyar-logs/deploy.log >> /home/<USER>/iraqyar-logs/deploy-apply.out 2>&1
```
بلافاصله پس از مشاهده `SUCCESS. Transaction: ...` در `deploy-apply.out`:
1. **این Cron Job را فوراً از DirectAdmin حذف کنید.**
2. یک Cron یک‌باره دیگر برای `verify` اجرا کنید (و سپس آن را هم حذف کنید) تا سلامت فایل‌ها و HTTP سایت تأیید شود.

---

## ۶. بازگشت به نسخه قبل (`rollback`) و بازیابی اضطراری (`Recovery`)

### بازگشت تراکنشی استاندارد
اگر پس از `apply` یا `cleanup` مشکلی مشاهده کردید، با شناسه جدیدترین تراکنش فعال:

```bash
php ~/iraqyar-deploy/iraqyar-deploy.php rollback \
  --config=~/iraqyar-deploy/deploy-config.php \
  --transaction=<TX_ID>
```

- `rollback` فقط روی **جدیدترین تراکنش فعال** مجاز است.
- اگر فایلی پس از انتشار به صورت دستی ویرایش شده باشد، `rollback` تعارض (`Rollback conflict`) گزارش می‌دهد و از بازنویسی ویرایش دستی خودداری می‌کند.
- فایل‌های زنده و خصوصی (`rates.json`، `config.php`، `.env`، SQLite) در هیچ حالتی توسط `rollback` دستکاری نمی‌شوند.

### بازیابی در صورت قطع ناگهانی سرور حین اجرا
اگر اتصال یا پردازش سرور وسط عملیات قطع شود:
1. تراکنش در حالت `in_progress` باقی می‌ماند و `iraqyar-deploy.php` از اجرای تراکنش جدید جلوگیری می‌کند.
2. کافی است همان دستور `rollback --transaction=<TX_ID>` را اجرا کنید تا فایل‌های تغییریافته از بکاپ تأییدشده `transactions/<TX_ID>/original/` بازیابی و فایل‌های جدید حذف شوند.
3. در صورت بروز هرگونه خطای نادر در خود `rollback`، پیام صریح `ROLLBACK_ERROR` ثبت می‌شود؛ در آن حالت می‌توانید فایل‌های اصلی را مستقیماً از `transactions/<TX_ID>/original/` یا از بکاپ کامل DirectAdmin بازیابی کنید.

---

## ۷. مدیریت دستی قرنطینه و نگهداری دیسک
- پوشه `iraqyar-deploy-state/transactions/` شامل بکاپ نسخه‌های قبلی و فایل‌های قرنطینه‌شده است.
- ابزار هرگز این پوشه را به‌طور خودکار پاک نمی‌کند.
- پس از گذشت چند هفته و اطمینان کامل از پایداری سایت و ریدایرکت‌ها، مالک می‌تواند به صورت دستی پوشه‌های `transactions/<OLD_TX_ID>/` قدیمی‌تر را از File Manager پاک کند تا فضای دیسک آزاد شود.
