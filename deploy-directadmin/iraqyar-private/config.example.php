<?php
declare(strict_types=1);

/**
 * =============================================================================
 * تنظیمات محرمانه سامانه عراقیار (emam.my) — ویژه هاست اشتراکی DirectAdmin
 * =============================================================================
 * راهنمای سریع نصب:
 * 1. در File Manager دایرکت‌ادمین، به مسیر کنار public_html بروید:
 *      /domains/emam.my/
 * 2. پوشه iraqyar-private را در آنجا بسازید (خارج از public_html!).
 * 3. این فایل را با نام config.php در آن پوشه ذخیره کنید:
 *      /domains/emam.my/iraqyar-private/config.php
 * 4. کلید واقعی Gemini API خود را در مقدار 'gemini_api_key' قرار دهید.
 * 5. سطح دسترسی (Permission) فایل config.php را روی 600 یا 640 بگذارید.
 *
 * هشدار امنیتی: این فایل را هرگز داخل public_html یا گیت عمومی قرار ندهید.
 */

if (!defined('IRAQYAR_APP')) {
    http_response_code(403);
    exit;
}

return [
    // کلید Gemini API خود را از Google AI Studio دریافت و اینجا وارد کنید:
    'gemini_api_key' => '',

    // مدل اصلی Gemini (قابل تغییر در آینده بدون نیاز به بیلد مجدد سایت):
    // مدل پیشنهادی برای API عمومی گوگل با Google Search Grounding:
    'gemini_model' => 'gemini-2.5-flash',
    'gemini_fallback_model' => 'gemini-helium',

    // حالت تماس با API:
    // 'auto' (پیشنهادی) | 'generate_content' | 'interactions'
    'gemini_api_mode' => 'auto',

    // حداکثر زمان انتظار برای پاسخ گوگل (ثانیه)
    'gemini_timeout_sec' => 35,

    // مدت اعتبار کش سمت سرور (ثانیه) — همگام با کرون‌جاب روزی دوبار (صبح و عصر) برای حفظ سهمیه رایگان:
    'gold_cache_ttl' => 43200,       // ۱۲ ساعت (طلا به‌طور پیش‌فرض مستقیماً از data/rates.json بدون مصرف Gemini خوانده می‌شود)
    'flight_cache_ttl' => 43200,     // ۱۲ ساعت (روزی ۲ بار صبح و عصر — فقط ۲ تماس Gemini در کل شبانه‌روز)
    'max_stale_ttl' => 259200,       // تا ۷۲ ساعت نمایش آخرین داده معتبر در صورت قطعی یا اتمام سهمیه API
    'force_refresh_cooldown' => 300, // حداقل فاصله بین دو استعلام اجباری در کل سایت (ثانیه)

    // سقف مصرف جهانی هوش مصنوعی (برای کنترل قطعی هزینه و سهمیه):
    'quota_hourly_limit' => 6,       // حداکثر ۶ تماس زنده در ساعت در کل سایت
    'quota_daily_limit' => 20,       // حداکثر ۲۰ تماس زنده در شبانه‌روز در کل سایت

    // محدودیت تعداد درخواست هر کاربر (Rate Limit):
    'rate_limit_ai_window' => 600,   // پنجره ۱۰ دقیقه‌ای
    'rate_limit_ai_max' => 25,       // حداکثر ۲۵ درخواست در ۱۰ دقیقه به ازای هر IP
    'rate_limit_force_max' => 3,     // حداکثر ۳ بار زدن دکمه «به‌روزرسانی مجدد» در ۱۰ دقیقه
    'rate_limit_stats_window' => 60, // پنجره ۱ دقیقه‌ای برای ثبت کلیک ابزارها
    'rate_limit_stats_max' => 45,    // حداکثر ۴۵ ثبت کلیک در دقیقه به ازای هر IP

    // دامنه‌های مجاز برای فراخوانی API (جلوگیری از سوءاستفاده دامنه‌های دیگر):
    'allowed_hosts' => [
        'emam.my',
        'www.emam.my',
    ],

    // اگر سایت پشت Cloudflare است روی true بگذارید تا IP واقعی کاربر برای Rate Limit خوانده شود:
    'trust_cloudflare_ip' => true,

    // اختیاری: توکن تصادفی (حداقل ۲۴ کاراکتر) فقط اگر بخواهید Cron را از طریق HTTP فراخوانی کنید.
    // برای Cron از نوع PHP CLI نیازی به پر کردن این فیلد نیست.
    'cron_token' => '',
];
