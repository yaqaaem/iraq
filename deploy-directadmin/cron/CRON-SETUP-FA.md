# راهنمای نهایی کرون‌جاب‌های عراقیار (`emam.my`) — نسخه ۵.۰.۱

این بسته شامل فایل‌های استاندارد و نهایی کرون‌جاب سرور شماست که **بدون نیاز به هیچ ویرایش دستی در کد PHP** آماده اجرا روی DirectAdmin است.

## ۱. محل قرارگیری فایل‌ها
محتویات فایل فشرده `cron-jobs-emam-my.zip` را مستقیماً در مسیر زیر Extract کنید (جایگزین فایل‌های قبلی شود):

```text
/home/miuiraqn/cron/
```

پس از Extract باید این دو فایل در پوشه وجود داشته باشند:
- `/home/miuiraqn/cron/update_emam_rates.php`
- `/home/miuiraqn/cron/update_emam_flights.php`

---

## ۲. جدول قطعی کرون‌جاب‌ها در DirectAdmin

> **نکته بسیار مهم:** کرون‌جاب قدیمی `update_zaer_rate.php` را **حذف یا غیرفعال** کنید؛ زیرا `update_emam_rates.php` در همان یک درخواست TGJU هم فایل اصلی عراقیار (`emam.my/public_html/data/rates.json`) و هم فایل زائر (`mohsenzadeh.ir/public_html/zaer-iqd-rate.json`) را هم‌زمان و اتمیک به‌روزرسانی می‌کند.

| ردیف | عنوان کرون | وضعیت | زمان‌بندی (تهران) | دستور نهایی در DirectAdmin |
|---|---|---|---|---|
| ۱ | `update_zaer_rate.php` | **حذف شود** (تکراری و هم‌پوشان) | — | حذف از فهرست Cron Jobs |
| ۲ | نرخ ارز، طلا، سکه و اونس عراقیار + همگام‌سازی زائر | **نگه‌داری با فایل جدید ۵.۰.۱** | روزی ۴ بار: `05 9,12,15,19 * * *` (یا دو بار `30 10,15 * * *`) | `/usr/local/bin/php /home/miuiraqn/cron/update_emam_rates.php >/dev/null 2>&1` |
| ۳ | نرخ پروازهای نجف (چارتر۷۲۴ — بدون هوش مصنوعی) | **به‌روزرسانی به رپر استاندارد** | روزی ۲ بار: `10 9,18 * * *` | `/usr/local/bin/php /home/miuiraqn/cron/update_emam_flights.php >/dev/null 2>&1` |

---

## ۳. آزمایش سریع پس از نصب (از طریق SSH یا Terminal)

```bash
/usr/local/bin/php /home/miuiraqn/cron/update_emam_rates.php --verbose
/usr/local/bin/php /home/miuiraqn/cron/update_emam_flights.php --verbose
tail -n 5 /home/miuiraqn/cron/emam-rates.log
tail -n 5 /home/miuiraqn/cron/emam-flights.log
```

در خروجی لاگ `emam-rates.log` باید عبارت زیر را ببینید:
`target=/home/miuiraqn/domains/emam.my/public_html/data/rates.json`
و سپس با باز کردن `https://emam.my/api/health` باید وضعیت `rates.freshness: "fresh"` و `flights.status: "fresh"` نمایش داده شود.
