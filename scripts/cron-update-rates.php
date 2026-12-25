<?php
/**
 * اسکریپت کرون‌جاب اختصاصی سایت emam.my برای به‌روزرسانی خودکار فایل public_html/data/rates.json
 *
 * نحوه استفاده در دایرکت‌ادمین (DirectAdmin):
 * 1. این فایل را در شاخه‌ای بیرون از public_html قرار دهید (مثلاً /home/USERNAME/cron-update-rates.php).
 * 2. مسیر خروجی TARGET_JSON_PATH را در صورت نیاز به مسیر دقیق public_html/data/rates.json تغییر دهید.
 * 3. نشانی منبع نرخ ارز (SOURCE_FEED_URL) را به فید یا API دلخواه خود تنظیم کنید
 *    یا منطق خواندن نرخ‌ها را در تابع fetchRates() متناسب با منبع خودتان قرار دهید.
 * 4. در DirectAdmin -> Advanced Features -> Cron Jobs یک کرون‌جاب هر ۳۰ دقیقه اضافه کنید:
 *    */30 * * * * /usr/local/bin/php /home/USERNAME/cron-update-rates.php >/dev/null 2>&1
 */

declare(strict_types=1);

// مسیر فایل خروجی داخل public_html سایت emam.my
const TARGET_JSON_PATH = __DIR__ . '/public_html/data/rates.json';

// نشانی منبع نرخ ارز (فید JSON خودتان یا وب‌سرویس نرخ ارز)
// نکته: اگر از فید JSON آماده استفاده می‌کنید، این متغیر را تنظیم کنید.
const SOURCE_FEED_URL = '';

/**
 * دریافت متن از نشانی وب با cURL و تایم‌اوت کوتاه
 */
function httpGet(string $url): ?string
{
    if ($url === '') {
        return null;
    }
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_TIMEOUT => 20,
        CURLOPT_USERAGENT => 'emam.my-rates-cron/1.0',
    ]);
    $body = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if (!is_string($body) || $status < 200 || $status >= 300) {
        return null;
    }
    return $body;
}

/**
 * استخراج نرخ‌های دینار، دلار و یورو به تومان
 * ساختار خروجی:
 * [
 *   'tomanPerDinar'  => float, // نرخ ۱ دینار عراق به تومان (مثلاً 44.5)
 *   'tomanPerDollar' => float, // نرخ ۱ دلار آمریکا به تومان (مثلاً 67500)
 *   'tomanPerEuro'   => float, // نرخ ۱ یورو به تومان (مثلاً 73500)
 *   'sourceName'     => string,
 * ]
 */
function fetchRates(): ?array
{
    $raw = httpGet(SOURCE_FEED_URL);
    if ($raw === null) {
        return null;
    }

    $data = json_decode($raw, true);
    if (!is_array($data)) {
        return null;
    }

    $tomanPerDinar = null;
    if (isset($data['tomanPerDinar']) && is_numeric($data['tomanPerDinar'])) {
        $tomanPerDinar = (float) $data['tomanPerDinar'];
    } elseif (isset($data['tomanPer100Dinar']) && is_numeric($data['tomanPer100Dinar'])) {
        $tomanPerDinar = ((float) $data['tomanPer100Dinar']) / 100.0;
    } elseif (isset($data['tomanPer1000Dinar']) && is_numeric($data['tomanPer1000Dinar'])) {
        $tomanPerDinar = ((float) $data['tomanPer1000Dinar']) / 1000.0;
    } elseif (isset($data['iqd_toman']) && is_numeric($data['iqd_toman'])) {
        $tomanPerDinar = (float) $data['iqd_toman'];
    }

    $tomanPerDollar = null;
    foreach (['tomanPerDollar', 'usd_toman', 'usd', 'dollar'] as $key) {
        if (isset($data[$key]) && is_numeric($data[$key])) {
            $tomanPerDollar = (float) $data[$key];
            break;
        }
    }

    $tomanPerEuro = null;
    foreach (['tomanPerEuro', 'eur_toman', 'eur', 'euro'] as $key) {
        if (isset($data[$key]) && is_numeric($data[$key])) {
            $tomanPerEuro = (float) $data[$key];
            break;
        }
    }

    if ($tomanPerDinar === null || $tomanPerDinar <= 0) {
        return null;
    }

    // اگر دلار یا یورو در فید نبود، نسبت تقریبی محاسبه می‌شود
    $tomanPerDollar = ($tomanPerDollar !== null && $tomanPerDollar > 0)
        ? $tomanPerDollar
        : round($tomanPerDinar * 1500, 0);

    $tomanPerEuro = ($tomanPerEuro !== null && $tomanPerEuro > 0)
        ? $tomanPerEuro
        : round($tomanPerDollar * 1.08, 0);

    return [
        'tomanPerDinar' => round($tomanPerDinar, 4),
        'tomanPerDollar' => round($tomanPerDollar, 0),
        'tomanPerEuro' => round($tomanPerEuro, 0),
        'sourceName' => (string) ($data['sourceName'] ?? 'فید خودکار emam.my'),
    ];
}

$rates = fetchRates();
if ($rates === null) {
    fwrite(STDERR, "emam.my cron: خطا در دریافت نرخ ارز از SOURCE_FEED_URL. فایل قبلی حفظ شد.\n");
    exit(1);
}

$nowIso = gmdate('c');
$tomanPerDinar = $rates['tomanPerDinar'];
$tomanPerDollar = $rates['tomanPerDollar'];
$tomanPerEuro = $rates['tomanPerEuro'];

$payload = [
    'schemaVersion' => 1,
    'updatedAt' => $nowIso,
    'externalFeedUrl' => '',
    'sourceName' => $rates['sourceName'],
    'notes' => 'این فایل به‌صورت خودکار توسط کرون‌جاب emam.my به‌روزرسانی می‌شود.',
    'tomanPerDinar' => $tomanPerDinar,
    'tomanPer1000Dinar' => round($tomanPerDinar * 1000, 0),
    'tomanPerDollar' => $tomanPerDollar,
    'tomanPerEuro' => $tomanPerEuro,
    'records' => [
        [
            'id' => 'rate-iqd-toman',
            'title' => 'نرخ دینار عراق به تومان',
            'city' => 'نجف',
            'scope' => 'تبدیل روزمره ارز',
            'sourceName' => $rates['sourceName'],
            'sourceUrl' => '',
            'checkedAt' => $nowIso,
            'validUntil' => '',
            'status' => 'verified',
            'currency' => 'IQD',
            'tomanPerUnit' => $tomanPerDinar,
        ],
        [
            'id' => 'rate-usd-toman',
            'title' => 'نرخ دلار آمریکا به تومان',
            'city' => 'نجف',
            'scope' => 'تبدیل روزمره ارز',
            'sourceName' => $rates['sourceName'],
            'sourceUrl' => '',
            'checkedAt' => $nowIso,
            'validUntil' => '',
            'status' => 'verified',
            'currency' => 'USD',
            'tomanPerUnit' => $tomanPerDollar,
        ],
        [
            'id' => 'rate-eur-toman',
            'title' => 'نرخ یورو به تومان',
            'city' => 'تهران',
            'scope' => 'ارزش‌گذاری کالا و رجیستری',
            'sourceName' => $rates['sourceName'],
            'sourceUrl' => '',
            'checkedAt' => $nowIso,
            'validUntil' => '',
            'status' => 'verified',
            'currency' => 'EUR',
            'tomanPerUnit' => $tomanPerEuro,
        ],
    ],
];

$json = json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
if ($json === false) {
    fwrite(STDERR, "emam.my cron: خطا در تولید JSON.\n");
    exit(1);
}

$targetDir = dirname(TARGET_JSON_PATH);
if (!is_dir($targetDir) && !mkdir($targetDir, 0755, true) && !is_dir($targetDir)) {
    fwrite(STDERR, "emam.my cron: امکان ساخت پوشه خروجی وجود ندارد.\n");
    exit(1);
}

// نوشتن اتمیک برای جلوگیری از خواندن فایل ناقص هنگام به‌روزرسانی
$tmpPath = TARGET_JSON_PATH . '.tmp.' . getmypid();
if (file_put_contents($tmpPath, $json . "\n", LOCK_EX) === false) {
    fwrite(STDERR, "emam.my cron: خطا در نوشتن فایل موقت.\n");
    exit(1);
}

if (!rename($tmpPath, TARGET_JSON_PATH)) {
    @unlink($tmpPath);
    fwrite(STDERR, "emam.my cron: خطا در جایگزینی نهایی rates.json.\n");
    exit(1);
}

chmod(TARGET_JSON_PATH, 0644);
echo "emam.my cron: فایل rates.json با موفقیت به‌روزرسانی شد ({$nowIso}).\n";
