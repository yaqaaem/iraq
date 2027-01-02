<?php
declare(strict_types=1);

// جلوگیری از اجرای تصادفی از طریق مرورگر
if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("CLI only.\n");
}

date_default_timezone_set('Asia/Tehran');
if (function_exists('ini_set')) {
    @ini_set('serialize_precision', '-1');
}

// --- تنظیمات اصلی (عراقیار نسخه ۵.۰.۱ — استاندارد واحد سرور emam.my) ---
// مسیر رسمی و واحد فایل نرخ ارز و طلا برای سایت emam.my:
$targetFile = '/home/miuiraqn/domains/emam.my/public_html/data/rates.json';

// همگام‌سازی خودکار فایل تک‌نرخی زائر روی mohsenzadeh.ir در همان یک درخواست TGJU
// (در نتیجه کرون جداگانه update_zaer_rate.php دیگر نیازی نیست و باید حذف شود).
// اگر مسیر mohsenzadeh.ir روی سرور دیگری موجود نباشد، فقط هشدار ثبت می‌شود و اجرای emam.my متوقف نمی‌شود.
$syncLegacyZaerFile = '/home/miuiraqn/domains/mohsenzadeh.ir/public_html/zaer-iqd-rate.json';

$logFile    = __DIR__ . '/emam-rates.log';
$lockFile   = __DIR__ . '/emam-rates.lock';
$noteText   = 'نرخ تقریبی بازار آزاد';
$maxJumpPct = 30.0; // حداکثر درصد اختلاف مجاز نسبت به نرخ قبلی هر ارز
define('MAX_LOG_SIZE', 204800);        // حدود ۲۰۰ کیلوبایت
define('MAX_EXISTING_BYTES', 1048576); // سقف ۱ مگابایت برای خواندن فایل فعلی جهت بررسی پرش

// --- تنظیمات سه ارز (همگی بر حسب تومان به ازای ۱ واحد ارز) ---
$currencies = [
    'iqd' => [
        'jsonKey'        => 'tomanPerDinar',
        'label'          => 'IQD',
        'tgjuKey'        => 'price_iqd',
        'tgjuDivisor'    => 10.0,       // ریال به تومان برای هر ۱ دینار
        'navasanKey'     => 'iqd',
        'navasanDivisor' => 1.0,        // در صورت فعال‌کردن نوسان، مطابق واحد واقعی تنظیم شود (1.0 / 10.0 / 100.0)
        'decimals'       => 1,          // مثال: 186.3
        'minRate'        => 50.0,       // کف منطقی (تومان) - خطای ۱/۱۰ را رد می‌کند
        'maxRate'        => 1000.0,     // سقف منطقی (تومان) - خطای ریال به‌جای تومان (مثل 1863) را رد می‌کند
    ],
    'usd' => [
        'jsonKey'        => 'tomanPerDollar',
        'label'          => 'USD',
        'tgjuKey'        => 'price_dollar_rl',
        'tgjuDivisor'    => 10.0,       // ریال به تومان برای هر ۱ دلار
        'navasanKey'     => 'usd',
        'navasanDivisor' => 1.0,
        'decimals'       => 0,          // عدد صحیح تومانی
        'minRate'        => 50000.0,    // کف منطقی (تومان)
        'maxRate'        => 1500000.0,  // سقف منطقی (تومان) - خطای ۱۰ برابری ریال را رد می‌کند
    ],
    'eur' => [
        'jsonKey'        => 'tomanPerEuro',
        'label'          => 'EUR',
        'tgjuKey'        => 'price_eur',
        'tgjuDivisor'    => 10.0,       // ریال به تومان برای هر ۱ یورو
        'navasanKey'     => 'eur',
        'navasanDivisor' => 1.0,
        'decimals'       => 0,          // عدد صحیح تومانی
        'minRate'        => 50000.0,    // کف منطقی (تومان)
        'maxRate'        => 1800000.0,  // سقف منطقی (تومان) - خطای ۱۰ برابری ریال را رد می‌کند
    ],
];

// --- تنظیمات طلا، سکه و اونس جهانی (اختیاری/غیرمسدودکننده: در همان درخواست واحد TGJU خوانده می‌شوند) ---
// اگر هر یک از این کلیدها موقتاً در منبع در دسترس نباشد، به‌روزرسانی ارزهای اصلی (IQD/USD/EUR) متوقف نمی‌شود
// و مقدار معتبر قبلی آن در فایل rates.json (در صورت وجود) حفظ می‌گردد.
$extraAssets = [
    'gold18' => [
        'jsonKey'        => 'tehranGold18kToman',
        'label'          => 'GOLD18',
        'tgjuKey'        => 'geram18',
        'tgjuDivisor'    => 10.0,        // ریال به تومان برای هر ۱ گرم طلای ۱۸ عیار تهران
        'navasanKey'     => '18ayar',
        'navasanDivisor' => 1.0,
        'decimals'       => 0,
        'minRate'        => 2000000.0,   // کف منطقی (تومان)
        'maxRate'        => 500000000.0, // سقف منطقی (تومان) - خطای ریال به‌جای تومان را رد می‌کند
    ],
    'mesghal' => [
        'jsonKey'        => 'tehranGoldMesghalToman',
        'label'          => 'MESGHAL',
        'tgjuKey'        => 'mesghal',
        'tgjuDivisor'    => 10.0,         // ریال به تومان برای هر ۱ مثقال طلای تهران
        'navasanKey'     => 'abshodeh',
        'navasanDivisor' => 1.0,
        'decimals'       => 0,
        'minRate'        => 8000000.0,
        'maxRate'        => 2000000000.0,
    ],
    'sekee' => [
        'jsonKey'        => 'tehranEmamiCoinToman',
        'label'          => 'SEKEE',
        'tgjuKey'        => 'sekee',
        'tgjuDivisor'    => 10.0,         // ریال به تومان برای سکه امامی
        'navasanKey'     => 'sekkeh',
        'navasanDivisor' => 1.0,
        'decimals'       => 0,
        'minRate'        => 20000000.0,
        'maxRate'        => 5000000000.0,
    ],
    'ons' => [
        'jsonKey'        => 'globalGoldOunceUsd',
        'label'          => 'ONS_USD',
        'tgjuKey'        => 'ons',
        'tgjuDivisor'    => 1.0,          // دلار آمریکا به ازای هر اونس تروا (31.1034768 گرم خالص ۲۴ عیار)
        'navasanKey'     => 'ons',
        'navasanDivisor' => 1.0,
        'decimals'       => 2,
        'minRate'        => 1000.0,
        'maxRate'        => 20000.0,
    ],
];

// نسبت منطقی مثقال طلای تهران به هر گرم ۱۸ عیار (به‌طور طبیعی حدود 4.3318 است)
define('MIN_MESGHAL_PER_GRAM18', 3.8);
define('MAX_MESGHAL_PER_GRAM18', 4.8);
define('TROY_OUNCE_GRAMS', 31.1034768);
define('IRAQI_MITHQAL_GRAMS', 5.0);

// محدوده بسیار باز نسبت‌های متقاطع جهت کشف اشتباه در واحد یا جابه‌جایی کلید ارزها (قابل عبور با --force)
define('MIN_IQD_PER_USD', 400.0);
define('MAX_IQD_PER_USD', 4000.0);
define('MIN_EUR_TO_USD', 0.5);
define('MAX_EUR_TO_USD', 2.0);

// --- تنظیمات وب‌سرویس نوسان (اختیاری) ---
define('USE_NAVASAN', false);
define('NAVASAN_API_KEY', 'YOUR_NAVASAN_API_KEY');
// اگر نوسان فعال بود و خطای شبکه/سرویس داد، موقتاً از TGJU استفاده شود؟
define('FALLBACK_TO_TGJU', true);

$forceUpdate = false;
$verboseCli  = false;
$unknownArgs = [];
foreach (array_slice($argv ?? [], 1) as $arg) {
    if ($arg === '--force') {
        $forceUpdate = true;
    } elseif ($arg === '--verbose' || $arg === '-v') {
        $verboseCli = true;
    } else {
        $unknownArgs[] = (string) $arg;
    }
}

function redactSecret(string $text): string
{
    $clean = $text;

    // ۱) ماسک‌کردن نسخه‌های دقیق کلید در یک گذر (از طولانی به کوتاه) با پرش از [REDACTED]
    $key = trim((string) NAVASAN_API_KEY);
    if ($key !== '' && strcasecmp($key, 'YOUR_NAVASAN_API_KEY') !== 0 && strlen($key) >= 6) {
        $variants = [
            $key,
            urlencode($key),
            rawurlencode($key),
            htmlspecialchars($key, ENT_QUOTES, 'UTF-8'),
            str_replace('/', '\\/', $key),
        ];
        $jsonEncoded = json_encode($key, JSON_UNESCAPED_UNICODE);
        if (is_string($jsonEncoded) && strlen($jsonEncoded) >= 2) {
            $unquoted = substr($jsonEncoded, 1, -1);
            if ($unquoted !== false && $unquoted !== '') {
                $variants[] = $unquoted;
            }
        }
        $variants = array_values(array_unique(array_filter($variants, static function (string $v): bool {
            return strlen($v) >= 6;
        }), SORT_STRING));
        usort($variants, static function (string $a, string $b): int {
            return strlen($b) <=> strlen($a);
        });
        if ($variants !== []) {
            $quoted = array_map(static function (string $v): string {
                return preg_quote($v, '/');
            }, $variants);
            $variantPattern = '/\[REDACTED\](*SKIP)(*F)|(?:' . implode('|', $quoted) . ')/i';
            $masked = @preg_replace($variantPattern, '[REDACTED]', $clean);
            $clean = is_string($masked) ? $masked : str_ireplace($variants, '[REDACTED]', $clean);
        }
    }

    // ۲) الگوی عمومی پارامتر api_key (کلید کوتاه، فاصله اطراف =، مقدار نقل‌قول‌شده، JSON escapeشده، URL-encoded و HTML-escaped)
    $pattern = '/(^|[?&\s\'"(;{\[]|%3F|%26)(api_key(?:\s*=\s*(?:["\']|\\\\["\'])?|%3D|(?:\\\\?["\'])?\s*:\s*(?:\\\\?["\'])?))(?!\[REDACTED\](?:$|%26|&amp;|\\\\["\']|[&\s"\'<>),}\]]))(?:(?!%26|&amp;|\\\\["\']|\[REDACTED\])[^&\s"\'<>),}\]]|\[REDACTED\])++/i';
    $replaced = @preg_replace($pattern, '$1$2[REDACTED]', $clean);

    return is_string($replaced) ? $replaced : $clean;
}

function sanitizeLogText(string $text, int $maxChars = 160): string
{
    $redacted = redactSecret($text);

    $clean = @preg_replace('/[\x00-\x1F\x7F]+/', ' ', $redacted);
    if (!is_string($clean)) {
        $clean = str_replace(["\r", "\n", "\t", "\0"], ' ', $redacted);
    }
    $clean = trim($clean);
    if ($clean === '') {
        return '';
    }

    if (function_exists('mb_substr')) {
        return mb_substr($clean, 0, $maxChars, 'UTF-8');
    }
    if (@preg_match('/^.{0,' . $maxChars . '}/us', $clean, $m) === 1) {
        return $m[0];
    }

    $slice = substr($clean, 0, $maxChars);
    return $slice === false ? '' : $slice;
}

function writeLog(string $logFile, string $message): void
{
    $safeMessage = sanitizeLogText($message, 500);
    $line = '[' . date('Y-m-d H:i:s') . '] ' . $safeMessage . PHP_EOL;

    if (is_link($logFile)) {
        if (defined('STDERR')) {
            @fwrite(STDERR, $line);
        }
        return;
    }

    clearstatcache(true, $logFile);
    if (is_file($logFile)) {
        $size = @filesize($logFile);
        if ($size !== false && $size > MAX_LOG_SIZE) {
            @rename($logFile, $logFile . '.old');
        }
    }

    $written = @file_put_contents($logFile, $line, FILE_APPEND | LOCK_EX);
    if (($written !== strlen($line) || strncmp($safeMessage, 'ERROR', 5) === 0) && defined('STDERR')) {
        @fwrite(STDERR, $line);
    }
}

function stripUtf8Bom(string $text): string
{
    if (strncmp($text, "\xEF\xBB\xBF", 3) !== 0) {
        return $text;
    }
    if (strlen($text) === 3) {
        return '';
    }
    $rest = substr($text, 3);
    return $rest === false ? '' : $rest;
}

function extractJsonErrorHint(array $data): string
{
    if (isset($data['error'])) {
        if (is_string($data['error'])) {
            $msg = sanitizeLogText($data['error'], 120);
            return $msg !== '' ? "error={$msg}" : '';
        }
        if (is_array($data['error']) && isset($data['error']['message']) && is_string($data['error']['message'])) {
            $msg = sanitizeLogText($data['error']['message'], 120);
            return $msg !== '' ? "error={$msg}" : '';
        }
    }
    if (isset($data['message']) && is_string($data['message'])) {
        $msg = sanitizeLogText($data['message'], 120);
        return $msg !== '' ? "message={$msg}" : '';
    }
    return '';
}

function looksLikeHtml(string $contentType, string $body): bool
{
    if (stripos($contentType, 'html') !== false) {
        return true;
    }
    $head = strlen($body) > 2048 ? substr($body, 0, 2048) : $body;
    if ($head === false || $head === '') {
        return false;
    }
    $head = ltrim($head);
    return stripos($head, '<!doctype html') !== false || stripos($head, '<html') !== false;
}

function extractHtmlTitle(string $body): string
{
    $head = strlen($body) > 65536 ? substr($body, 0, 65536) : $body;
    if ($head === false || preg_match('/<title[^>]*>(.*?)<\/title>/is', $head, $m) !== 1) {
        return '';
    }
    $decoded = html_entity_decode(strip_tags($m[1]), ENT_QUOTES | ENT_HTML5 | ENT_SUBSTITUTE, 'UTF-8');
    return sanitizeLogText($decoded, 100);
}

function gregorianToJalali(int $gy, int $gm, int $gd): string
{
    $g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    $gy2 = ($gm > 2) ? ($gy + 1) : $gy;
    $days = 355666 + (365 * $gy)
        + intdiv($gy2 + 3, 4)
        - intdiv($gy2 + 99, 100)
        + intdiv($gy2 + 399, 400)
        + $gd
        + $g_d_m[$gm - 1];
    $jy = -1595 + (33 * intdiv($days, 12053));
    $days %= 12053;
    $jy += 4 * intdiv($days, 1461);
    $days %= 1461;
    if ($days > 365) {
        $jy += intdiv($days - 1, 365);
        $days = ($days - 1) % 365;
    }
    if ($days < 186) {
        $jm = 1 + intdiv($days, 31);
        $jd = 1 + ($days % 31);
    } else {
        $jm = 7 + intdiv($days - 186, 30);
        $jd = 1 + (($days - 186) % 30);
    }
    return sprintf('%04d-%02d-%02d', $jy, $jm, $jd);
}

function parseNumeric($raw): ?float
{
    if (is_int($raw) || is_float($raw)) {
        $val = (float) $raw;
        return ($val > 0.0 && is_finite($val)) ? $val : null;
    }
    if (!is_string($raw)) {
        return null;
    }

    $str = strtr($raw, [
        '۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4',
        '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9',
        '٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4',
        '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9',
        '٫' => '.',
        '٬' => ',',
        ' ' => '',
        "\t" => '',
        "\r" => '',
        "\n" => '',
        "\xEF\xBB\xBF" => '',
        "\xC2\xA0"     => '',
        "\xE2\x80\xAF" => '',
        "\xE2\x80\x8C" => '',
        "\xE2\x80\x8E" => '',
        "\xE2\x80\x8F" => '',
    ]);

    if ($str === '') {
        return null;
    }

    if (strpos($str, ',') !== false) {
        if (!preg_match('/^[1-9]\d{0,2}(?:,\d{3})+(?:\.\d+)?\z/', $str)) {
            return null;
        }
        $str = str_replace(',', '', $str);
    } elseif (!preg_match('/^\d+(?:\.\d+)?\z/', $str)) {
        return null;
    }

    $val = (float) $str;
    return ($val > 0.0 && is_finite($val)) ? $val : null;
}

function normalizeRateValue(float $rate, int $decimals)
{
    $rounded = round($rate, $decimals);
    if ($decimals === 0) {
        return (int) $rounded;
    }
    return (float) $rounded;
}

function formatRateValue($value, int $decimals): string
{
    if ($decimals === 0) {
        return (string) (int) round((float) $value);
    }
    return number_format((float) $value, $decimals, '.', '');
}

function isSameRateValue($existingVal, $newVal, int $decimals): bool
{
    if ($decimals === 0) {
        return is_int($existingVal) && is_int($newVal) && $existingVal === $newVal;
    }
    return is_float($existingVal) && is_float($newVal) && $existingVal === $newVal;
}

function httpGetJson(string $url, string $label, string $logFile, array $headers = [], bool $allowRedirects = true): ?array
{
    $body         = '';
    $bodyTooLarge = false;
    $maxBytes     = 10 * 1024 * 1024;

    $openBasedir  = trim((string) ini_get('open_basedir'));
    $canFollow    = $allowRedirects && $openBasedir === '';

    // CURLOPT_RETURNTRANSFER حتماً قبل از CURLOPT_WRITEFUNCTION باشد تا در PHP 7.4 کالبک بازنویسی نشود
    $options = [
        CURLOPT_RETURNTRANSFER => false,
        CURLOPT_TIMEOUT        => 25,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_WRITEFUNCTION  => static function ($ch, string $chunk) use (&$body, &$bodyTooLarge, $maxBytes): int {
            $len = strlen($chunk);
            if (strlen($body) + $len > $maxBytes) {
                $bodyTooLarge = true;
                return 0;
            }
            $body .= $chunk;
            return $len;
        },
        CURLOPT_HTTPHEADER     => array_merge([
            'Accept: application/json',
            'User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        ], $headers),
    ];

    $optNames = [
        CURLOPT_RETURNTRANSFER => 'CURLOPT_RETURNTRANSFER',
        CURLOPT_TIMEOUT        => 'CURLOPT_TIMEOUT',
        CURLOPT_CONNECTTIMEOUT => 'CURLOPT_CONNECTTIMEOUT',
        CURLOPT_SSL_VERIFYPEER => 'CURLOPT_SSL_VERIFYPEER',
        CURLOPT_SSL_VERIFYHOST => 'CURLOPT_SSL_VERIFYHOST',
        CURLOPT_WRITEFUNCTION  => 'CURLOPT_WRITEFUNCTION',
        CURLOPT_HTTPHEADER     => 'CURLOPT_HTTPHEADER',
    ];

    if ($canFollow) {
        $options[CURLOPT_FOLLOWLOCATION]  = true;
        $optNames[CURLOPT_FOLLOWLOCATION] = 'CURLOPT_FOLLOWLOCATION';
        $options[CURLOPT_MAXREDIRS]       = 3;
        $optNames[CURLOPT_MAXREDIRS]      = 'CURLOPT_MAXREDIRS';
    }
    if (defined('CURLOPT_PROTOCOLS_STR')) {
        $options[CURLOPT_PROTOCOLS_STR]  = 'https';
        $optNames[CURLOPT_PROTOCOLS_STR] = 'CURLOPT_PROTOCOLS_STR';
    } elseif (defined('CURLOPT_PROTOCOLS') && defined('CURLPROTO_HTTPS')) {
        $options[CURLOPT_PROTOCOLS]  = CURLPROTO_HTTPS;
        $optNames[CURLOPT_PROTOCOLS] = 'CURLOPT_PROTOCOLS';
    }
    if (defined('CURLOPT_REDIR_PROTOCOLS_STR')) {
        $options[CURLOPT_REDIR_PROTOCOLS_STR]  = 'https';
        $optNames[CURLOPT_REDIR_PROTOCOLS_STR] = 'CURLOPT_REDIR_PROTOCOLS_STR';
    } elseif (defined('CURLOPT_REDIR_PROTOCOLS') && defined('CURLPROTO_HTTPS')) {
        $options[CURLOPT_REDIR_PROTOCOLS]  = CURLPROTO_HTTPS;
        $optNames[CURLOPT_REDIR_PROTOCOLS] = 'CURLOPT_REDIR_PROTOCOLS';
    }
    if (defined('CURLOPT_ENCODING')) {
        $options[CURLOPT_ENCODING]  = '';
        $optNames[CURLOPT_ENCODING] = 'CURLOPT_ENCODING';
    }

    $ch = curl_init($url);
    if ($ch === false) {
        writeLog($logFile, "WARN [{$label}]: curl_init failed.");
        return null;
    }

    foreach ($options as $opt => $val) {
        if (!curl_setopt($ch, $opt, $val)) {
            $optName = $optNames[$opt] ?? ('opt#' . $opt);
            $optErr  = sanitizeLogText(curl_error($ch), 120);
            if (PHP_VERSION_ID < 80000) {
                curl_close($ch);
            }
            $errDetail = $optErr !== '' ? ": {$optErr}" : '';
            writeLog($logFile, "WARN [{$label}]: curl_setopt failed for {$optName}{$errDetail}");
            return null;
        }
    }

    $ok              = curl_exec($ch);
    $curlErrNo       = curl_errno($ch);
    $curlErr         = sanitizeLogText(curl_error($ch), 180);
    $httpCode        = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $contentType     = sanitizeLogText((string) curl_getinfo($ch, CURLINFO_CONTENT_TYPE), 80);
    $redirectUrl     = sanitizeLogText((string) curl_getinfo($ch, CURLINFO_REDIRECT_URL), 180);
    $effectiveUrlRaw = (string) curl_getinfo($ch, CURLINFO_EFFECTIVE_URL);

    if (PHP_VERSION_ID < 80000) {
        curl_close($ch);
    }

    if ($bodyTooLarge) {
        writeLog($logFile, "WARN [{$label}]: Response exceeded {$maxBytes} bytes limit.");
        return null;
    }
    if ($ok === false || $curlErrNo !== 0) {
        writeLog($logFile, "WARN [{$label}]: cURL error ({$curlErrNo}): {$curlErr}");
        return null;
    }

    $cleanBody = stripUtf8Bom($body);
    $jsonFlags = JSON_BIGINT_AS_STRING | JSON_INVALID_UTF8_SUBSTITUTE;

    if ($httpCode !== 200) {
        $extra = '';
        if (in_array($httpCode, [301, 302, 303, 307, 308], true)) {
            if (!$allowRedirects) {
                $followNote = 'redirects disabled for this source';
            } elseif ($openBasedir !== '') {
                $followNote = 'open_basedir disabled followlocation';
            } else {
                $followNote = 'redirect stopped';
            }
            $extra = " ({$followNote}" . ($redirectUrl !== '' ? ", location={$redirectUrl}" : '') . ')';
        } else {
            $details = [];
            if ($contentType !== '') {
                $details[] = "content-type={$contentType}";
            }
            if (trim($cleanBody) !== '') {
                $errJson = json_decode($cleanBody, true, 16, $jsonFlags);
                if (json_last_error() === JSON_ERROR_NONE && is_array($errJson)) {
                    $hint = extractJsonErrorHint($errJson);
                    if ($hint !== '') {
                        $details[] = $hint;
                    }
                } elseif (looksLikeHtml($contentType, $cleanBody)) {
                    $title = extractHtmlTitle($cleanBody);
                    if ($title !== '') {
                        $details[] = "title={$title}";
                    }
                }
            }
            if ($details !== []) {
                $extra = ' (' . implode(', ', $details) . ')';
            }
        }
        writeLog($logFile, "WARN [{$label}]: HTTP status {$httpCode}{$extra}");
        return null;
    }

    if (trim($cleanBody) === '') {
        writeLog($logFile, "WARN [{$label}]: Empty response body.");
        return null;
    }

    $decoded = json_decode($cleanBody, true, 64, $jsonFlags);
    if (json_last_error() !== JSON_ERROR_NONE) {
        $details = [];
        if ($contentType !== '') {
            $details[] = "content-type={$contentType}";
        }
        if ($effectiveUrlRaw !== '' && $effectiveUrlRaw !== $url) {
            $details[] = 'effective-url=' . sanitizeLogText($effectiveUrlRaw, 180);
        }
        if (looksLikeHtml($contentType, $cleanBody)) {
            $title = extractHtmlTitle($cleanBody);
            if ($title !== '') {
                $details[] = "title={$title}";
            }
        }
        $detailStr = $details !== [] ? ', ' . implode(', ', $details) : '';
        writeLog($logFile, "WARN [{$label}]: Invalid JSON (" . json_last_error_msg() . $detailStr . ')');
        return null;
    }
    if (!is_array($decoded)) {
        $ctInfo = $contentType !== '' ? ", content-type={$contentType}" : '';
        writeLog($logFile, "WARN [{$label}]: Unexpected JSON root type (" . gettype($decoded) . $ctInfo . ')');
        return null;
    }

    return $decoded;
}

function fetchFromTgju(array $currencies, array $extraAssets, string $logFile): ?array
{
    $endpoints = [
        'tgju-call1' => 'https://call1.tgju.org/ajax.json',
        'tgju-call'  => 'https://call.tgju.org/ajax.json',
    ];
    foreach ($endpoints as $label => $url) {
        $data = httpGetJson($url, $label, $logFile, ['Referer: https://www.tgju.org/'], true);
        if ($data === null) {
            continue;
        }
        $current = $data['current'] ?? null;
        if (!is_array($current)) {
            writeLog($logFile, "WARN [{$label}]: Missing or invalid current node");
            continue;
        }

        $rates   = [];
        $missing = [];
        foreach ($currencies as $code => $cfg) {
            $tgjuKey  = $cfg['tgjuKey'];
            $priceRow = $current[$tgjuKey] ?? null;
            $rial     = is_array($priceRow) ? parseNumeric($priceRow['p'] ?? null) : null;
            if ($rial === null) {
                $missing[] = "current.{$tgjuKey}.p";
                continue;
            }
            $rates[$code] = $rial / (float) $cfg['tgjuDivisor'];
        }

        if ($missing !== []) {
            $candidates = [];
            foreach (array_keys($current) as $k) {
                $ks = (string) $k;
                if (preg_match('/(?:iqd|usd|dollar|eur)/i', $ks) === 1) {
                    $candidates[] = sanitizeLogText($ks, 32);
                    if (count($candidates) >= 8) {
                        break;
                    }
                }
            }
            $hint = $candidates !== [] ? ' (candidates: ' . implode(', ', $candidates) . ')' : '';
            writeLog($logFile, "WARN [{$label}]: Missing or invalid " . implode(', ', $missing) . $hint);
            continue;
        }

        // دریافت اختیاری طلا، مثقال، سکه و اونس از همان پاسخ واحد TGJU (بدون درخواست شبکه اضافه)
        $extras = [];
        foreach ($extraAssets as $code => $cfg) {
            $tgjuKey  = $cfg['tgjuKey'];
            $priceRow = $current[$tgjuKey] ?? null;
            $rawVal   = is_array($priceRow) ? parseNumeric($priceRow['p'] ?? null) : null;
            if ($rawVal === null) {
                writeLog($logFile, "WARN [{$label}/{$cfg['label']}]: Optional key current.{$tgjuKey}.p missing or invalid.");
                continue;
            }
            $extras[$code] = $rawVal / (float) $cfg['tgjuDivisor'];
        }

        // ثبت نرخ جهانی یورو/دلار مستقیم از همان پاسخ TGJU
        $eurUsdDirect = null;
        if (isset($current['eur-usd-ask']) && is_array($current['eur-usd-ask'])) {
            $eurUsdCandidate = parseNumeric($current['eur-usd-ask']['p'] ?? null);
            if ($eurUsdCandidate !== null && $eurUsdCandidate >= 0.7 && $eurUsdCandidate <= 1.6) {
                $eurUsdDirect = round($eurUsdCandidate, 4);
            }
        }

        // ثبت زمان واقعی اعلام‌شده توسط خود منبع TGJU (در صورت وجود کلید ts)
        $sourceUpdatedAt = null;
        foreach (['geram18', 'price_iqd', 'price_dollar_rl'] as $tsKey) {
            $tsVal = $current[$tsKey]['ts'] ?? null;
            if (is_string($tsVal) && trim($tsVal) !== '') {
                $sourceUpdatedAt = trim($tsVal);
                break;
            }
        }

        return [
            'rates'           => $rates,
            'extras'          => $extras,
            'eurUsd'          => $eurUsdDirect,
            'source'          => $label,
            'sourceUpdatedAt' => $sourceUpdatedAt,
        ];
    }
    return null;
}

function normalizeLocalDigits(string $text): string
{
    return strtr($text, [
        '۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4',
        '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9',
        '٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4',
        '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9',
        '٬' => ',', '،' => ',', '٫' => '.',
    ]);
}

function httpGetText(string $url, string $label, string $logFile, array $extraHeaders = [], int $timeout = 14): ?string
{
    if (!function_exists('curl_init')) {
        return null;
    }
    $ch = curl_init($url);
    if ($ch === false) {
        return null;
    }
    $body        = '';
    $tooLarge    = false;
    $maxBytes    = 1572864;
    $openBasedir = trim((string) ini_get('open_basedir'));
    $headers     = array_merge([
        'User-Agent: Mozilla/5.0 (compatible; IraqYar/5.0.1; +https://emam.my)',
    ], $extraHeaders);

    $opts = [
        CURLOPT_RETURNTRANSFER => false,
        CURLOPT_CONNECTTIMEOUT => 7,
        CURLOPT_TIMEOUT        => $timeout,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_ENCODING       => '',
        CURLOPT_HTTPHEADER     => $headers,
        CURLOPT_WRITEFUNCTION  => static function ($curlHandle, string $chunk) use (&$body, &$tooLarge, $maxBytes): int {
            $len = strlen($chunk);
            if (strlen($body) + $len > $maxBytes) {
                $tooLarge = true;
                return 0;
            }
            $body .= $chunk;
            return $len;
        },
    ];
    if ($openBasedir === '') {
        $opts[CURLOPT_FOLLOWLOCATION] = true;
        $opts[CURLOPT_MAXREDIRS]      = 3;
    }
    curl_setopt_array($ch, $opts);
    $ok       = curl_exec($ch);
    $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err      = sanitizeLogText(curl_error($ch), 140);
    if (PHP_VERSION_ID < 80000) {
        curl_close($ch);
    }

    if ($tooLarge || $ok === false || $httpCode !== 200) {
        writeLog($logFile, "WARN [{$label}]: HTTP fetch failed (status={$httpCode}" . ($err !== '' ? ", err={$err}" : '') . ')');
        return null;
    }
    return stripUtf8Bom($body);
}

function parseShafaqEnArticle(string $html, string $articleUrl): ?array
{
    $decodedHtml = html_entity_decode($html, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    $published   = null;
    if (preg_match('/"datePublished"\s*:\s*"([^"]+)"/i', $decodedHtml, $dm)) {
        $published = trim($dm[1]);
    }
    $plain = preg_replace('/<script\b[^>]*>.*?<\/script>/is', ' ', $decodedHtml) ?? $decodedHtml;
    $plain = preg_replace('/<style\b[^>]*>.*?<\/style>/is', ' ', $plain) ?? $plain;
    $plain = preg_replace('/\s+/u', ' ', strip_tags($plain)) ?? '';
    $plain = normalizeLocalDigits($plain);

    $kifah       = null;
    $baghdadSell = null;
    $baghdadBuy  = null;
    $erbilSell   = null;
    $erbilBuy    = null;

    if (preg_match('/(\d{3},\d{3})\s*(?:Iraqi\s+)?dinars?\s+per\s+\$?100[^.]{0,160}(?:Al-?Kifah|Kifah|Harithiya|central\s+exchanges?)/i', $plain, $m)) {
        $kifah = (int) str_replace(',', '', $m[1]);
    } elseif (preg_match('/(?:Al-?Kifah|Kifah|Harithiya)[^.]{0,160}?(\d{3},\d{3})\s*(?:Iraqi\s+)?dinars?/i', $plain, $m)) {
        $kifah = (int) str_replace(',', '', $m[1]);
    }
    if (preg_match('/Baghdad[^.]{0,160}?sold[^.]{0,80}?(\d{3},\d{3})[^.]{0,80}?bought[^.]{0,80}?(\d{3},\d{3})/i', $plain, $m)) {
        $baghdadSell = (int) str_replace(',', '', $m[1]);
        $baghdadBuy  = (int) str_replace(',', '', $m[2]);
    } elseif (preg_match('/selling\s+price[^.]{0,100}?(\d{3},\d{3})[^.]{0,100}?buying\s+price[^.]{0,100}?(\d{3},\d{3})/i', $plain, $m)) {
        $baghdadSell = (int) str_replace(',', '', $m[1]);
        $baghdadBuy  = (int) str_replace(',', '', $m[2]);
    }
    if (preg_match('/Erbil[^.]{0,160}?selling[^.]{0,80}?(\d{3},\d{3})[^.]{0,80}?buying[^.]{0,80}?(\d{3},\d{3})/i', $plain, $m)) {
        $erbilSell = (int) str_replace(',', '', $m[1]);
        $erbilBuy  = (int) str_replace(',', '', $m[2]);
    }

    $central = $kifah ?? (($baghdadSell !== null && $baghdadBuy !== null) ? (int) round(($baghdadSell + $baghdadBuy) / 2.0) : null);
    if ($central === null || $central < 120000 || $central > 250000) {
        return null;
    }
    if ($baghdadBuy !== null && $baghdadSell !== null && ($baghdadBuy > $baghdadSell || ($baghdadSell - $baghdadBuy) > 10000)) {
        $baghdadBuy  = null;
        $baghdadSell = null;
    }

    return [
        'per100'            => $central,
        'rate'              => round($central / 100.0, 2),
        'buyPer100'         => $baghdadBuy,
        'sellPer100'        => $baghdadSell,
        'buy'               => $baghdadBuy !== null ? round($baghdadBuy / 100.0, 2) : null,
        'sell'              => $baghdadSell !== null ? round($baghdadSell / 100.0, 2) : null,
        'erbilBuyPer100'    => ($erbilBuy !== null && $erbilBuy >= 120000 && $erbilBuy <= 250000) ? $erbilBuy : null,
        'erbilSellPer100'   => ($erbilSell !== null && $erbilSell >= 120000 && $erbilSell <= 250000) ? $erbilSell : null,
        'marketCity'        => 'بغداد (بورس الکفاح و الحارثیه)',
        'source'            => 'Shafaq News (Baghdad Al-Kifah)',
        'sourceUrl'         => $articleUrl,
        'sourcePublishedAt' => $published,
    ];
}

function parseShafaqArArticle(string $html, string $articleUrl): ?array
{
    $decodedHtml = html_entity_decode($html, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    $published   = null;
    if (preg_match('/"datePublished"\s*:\s*"([^"]+)"/i', $decodedHtml, $dm)) {
        $published = trim($dm[1]);
    }
    $plain = preg_replace('/<script\b[^>]*>.*?<\/script>/is', ' ', $decodedHtml) ?? $decodedHtml;
    $plain = preg_replace('/<style\b[^>]*>.*?<\/style>/is', ' ', $plain) ?? $plain;
    $plain = preg_replace('/\s+/u', ' ', strip_tags($plain)) ?? '';
    $plain = normalizeLocalDigits($plain);

    $kifah       = null;
    $baghdadSell = null;
    $baghdadBuy  = null;
    if (preg_match('/(?:الكفاح|الحارثية)[^.]{0,160}?(\d{3},\d{3})\s*دينار/u', $plain, $m)) {
        $kifah = (int) str_replace(',', '', $m[1]);
    }
    if (preg_match('/البيع[^.]{0,80}?(\d{3},\d{3})[^.]{0,100}?الشراء[^.]{0,80}?(\d{3},\d{3})/u', $plain, $m)) {
        $baghdadSell = (int) str_replace(',', '', $m[1]);
        $baghdadBuy  = (int) str_replace(',', '', $m[2]);
    }

    $central = $kifah ?? (($baghdadSell !== null && $baghdadBuy !== null) ? (int) round(($baghdadSell + $baghdadBuy) / 2.0) : null);
    if ($central === null || $central < 120000 || $central > 250000) {
        return null;
    }
    if ($baghdadBuy !== null && $baghdadSell !== null && ($baghdadBuy > $baghdadSell || ($baghdadSell - $baghdadBuy) > 10000)) {
        $baghdadBuy  = null;
        $baghdadSell = null;
    }

    return [
        'per100'            => $central,
        'rate'              => round($central / 100.0, 2),
        'buyPer100'         => $baghdadBuy,
        'sellPer100'        => $baghdadSell,
        'buy'               => $baghdadBuy !== null ? round($baghdadBuy / 100.0, 2) : null,
        'sell'              => $baghdadSell !== null ? round($baghdadSell / 100.0, 2) : null,
        'erbilBuyPer100'    => null,
        'erbilSellPer100'   => null,
        'marketCity'        => 'بغداد (بورس الکفاح و الحارثیه)',
        'source'            => 'Shafaq News AR (Baghdad Al-Kifah)',
        'sourceUrl'         => $articleUrl,
        'sourcePublishedAt' => $published,
    ];
}

function fetchIraqParallelUsdIqd(string $logFile): ?array
{
    $enHtml = httpGetText('https://shafaq.com/en/Economy', 'shafaq-en-index', $logFile, ['Accept: text/html'], 12);
    if ($enHtml !== null && preg_match_all('/href="(\/en\/Economy\/[^"]+)"/i', $enHtml, $matches)) {
        $seen  = [];
        $tried = 0;
        foreach ($matches[1] as $rel) {
            if (isset($seen[$rel])) {
                continue;
            }
            $seen[$rel] = true;
            if (!preg_match('/(?:usd-iqd|dollar|dinar|exchange-rates)/i', $rel)) {
                continue;
            }
            $articleUrl = 'https://shafaq.com' . $rel;
            $article    = httpGetText($articleUrl, 'shafaq-en-article', $logFile, ['Accept: text/html'], 12);
            $tried++;
            if ($article !== null) {
                $parsed = parseShafaqEnArticle($article, $articleUrl);
                if ($parsed !== null) {
                    return $parsed;
                }
            }
            if ($tried >= 3) {
                break;
            }
        }
    }

    $arHtml = httpGetText('https://shafaq.com/ar', 'shafaq-ar-index', $logFile, ['Accept: text/html'], 12);
    if ($arHtml !== null && preg_match_all('/href="(\/ar\/[^"]+)"/i', $arHtml, $matches)) {
        $seen  = [];
        $tried = 0;
        foreach ($matches[1] as $rel) {
            if (isset($seen[$rel])) {
                continue;
            }
            $seen[$rel] = true;
            $decodedRel = rawurldecode($rel);
            if (!preg_match('/(?:الدولار|دولار|الدينار)/u', $decodedRel)) {
                continue;
            }
            $articleUrl = 'https://shafaq.com' . $rel;
            $article    = httpGetText($articleUrl, 'shafaq-ar-article', $logFile, ['Accept: text/html'], 12);
            $tried++;
            if ($article !== null) {
                $parsed = parseShafaqArArticle($article, $articleUrl);
                if ($parsed !== null) {
                    return $parsed;
                }
            }
            if ($tried >= 2) {
                break;
            }
        }
    }

    writeLog($logFile, 'WARN [iraq-parallel]: Could not fetch live Iraq parallel USD/IQD; previous valid rate will be preserved if present.');
    return null;
}

function fetchCbiOfficialRates(string $logFile): ?array
{
    $cbiHtml = httpGetText('https://cbi.iq/', 'cbi-official', $logFile, ['Accept: text/html'], 12);
    if ($cbiHtml !== null) {
        $plain  = preg_replace('/\s+/u', ' ', strip_tags(html_entity_decode($cbiHtml, ENT_QUOTES | ENT_HTML5, 'UTF-8'))) ?? '';
        $plain  = normalizeLocalDigits($plain);
        $usdIqd = null;
        $eurIqd = null;
        if (preg_match('/\bUSD\s+(\d{3,4}(?:\.\d{1,4})?)/i', $plain, $m)) {
            $v = (float) $m[1];
            if ($v >= 1000.0 && $v <= 2200.0) {
                $usdIqd = round($v, 2);
            }
        }
        if (preg_match('/\bEUR\s+(\d{3,4}(?:\.\d{1,4})?)/i', $plain, $m)) {
            $v = (float) $m[1];
            if ($v >= 1000.0 && $v <= 2600.0) {
                $eurIqd = round($v, 2);
            }
        }
        if ($usdIqd !== null) {
            return [
                'usdIqd'            => $usdIqd,
                'eurIqd'            => $eurIqd,
                'eurUsd'            => ($eurIqd !== null && $usdIqd > 0) ? round($eurIqd / $usdIqd, 4) : null,
                'source'            => 'Central Bank of Iraq (CBI)',
                'sourceUrl'         => 'https://cbi.iq/',
                'sourcePublishedAt' => null,
            ];
        }
    }

    $erData = httpGetJson('https://open.er-api.com/v6/latest/USD', 'er-api-official', $logFile, [], true);
    if (is_array($erData) && is_array($erData['rates'] ?? null)) {
        $iqdVal = parseNumeric($erData['rates']['IQD'] ?? null);
        $eurVal = parseNumeric($erData['rates']['EUR'] ?? null);
        if ($iqdVal !== null && $iqdVal >= 1000.0 && $iqdVal <= 2200.0) {
            $eurUsd = ($eurVal !== null && $eurVal > 0.5 && $eurVal < 1.5) ? round(1.0 / $eurVal, 4) : null;
            $eurIqd = $eurUsd !== null ? round($iqdVal * $eurUsd, 2) : null;
            return [
                'usdIqd'            => round($iqdVal, 2),
                'eurIqd'            => $eurIqd,
                'eurUsd'            => $eurUsd,
                'source'            => 'Open Exchange Rates (Official Ref)',
                'sourceUrl'         => 'https://open.er-api.com/v6/latest/USD',
                'sourcePublishedAt' => is_string($erData['time_last_update_utc'] ?? null) ? trim($erData['time_last_update_utc']) : null,
            ];
        }
    }

    writeLog($logFile, 'WARN [cbi-official]: Could not fetch CBI official rates; previous valid rate will be preserved if present.');
    return null;
}

function fetchFromNavasan(array $currencies, array $extraAssets, string $logFile): ?array
{
    $key = trim((string) NAVASAN_API_KEY);
    // دریافت یک‌باره همه ارزها بدون دنبال‌کردن ریدایرکت تا api_key نشت نکند
    $url  = 'https://api.navasan.tech/latest/?api_key=' . urlencode($key);
    $data = httpGetJson($url, 'navasan', $logFile, [], false);
    if ($data === null) {
        return null;
    }

    $rates   = [];
    $missing = [];
    foreach ($currencies as $code => $cfg) {
        $navKey = $cfg['navasanKey'];
        $node   = $data[$navKey] ?? null;
        $val    = is_array($node) ? parseNumeric($node['value'] ?? null) : null;
        if ($val === null) {
            $missing[] = "{$navKey}.value";
            continue;
        }
        $rates[$code] = $val / (float) $cfg['navasanDivisor'];
    }

    if ($missing !== []) {
        $safeKeys = [];
        foreach (array_slice(array_keys($data), 0, 6) as $k) {
            $safeKeys[] = sanitizeLogText((string) $k, 32);
        }
        $keys    = implode(', ', $safeKeys);
        $hint    = extractJsonErrorHint($data);
        $errPart = $hint !== '' ? ", {$hint}" : '';
        writeLog($logFile, 'WARN [navasan]: Missing or invalid ' . implode(', ', $missing) . " (keys: {$keys}{$errPart})");
        return null;
    }

    $extras = [];
    foreach ($extraAssets as $code => $cfg) {
        $navKey = $cfg['navasanKey'];
        $node   = $data[$navKey] ?? null;
        $val    = is_array($node) ? parseNumeric($node['value'] ?? null) : null;
        if ($val === null) {
            writeLog($logFile, "WARN [navasan/{$cfg['label']}]: Optional key {$navKey}.value missing or invalid.");
            continue;
        }
        $extras[$code] = $val / (float) $cfg['navasanDivisor'];
    }

    return [
        'rates'  => $rates,
        'extras' => $extras,
        'source' => 'navasan',
    ];
}

function resolveCanonicalTargetPath(string $filePath): ?string
{
    $trimmed = trim($filePath);
    if ($trimmed === '' || strpos($trimmed, "\0") !== false) {
        return null;
    }
    $lastChar = substr($trimmed, -1);
    if ($lastChar === '/' || $lastChar === '\\') {
        return null;
    }
    $base = basename($trimmed);
    if ($base === '' || $base === '.' || $base === '..') {
        return null;
    }
    $dirReal = @realpath(dirname($trimmed));
    if ($dirReal === false) {
        return null;
    }
    $sep = ($dirReal === '/' || $dirReal === '\\') ? '' : DIRECTORY_SEPARATOR;
    return $dirReal . $sep . $base;
}

function isSameTargetFile(string $pathA, string $pathB): bool
{
    $canonA = resolveCanonicalTargetPath($pathA);
    $canonB = resolveCanonicalTargetPath($pathB);
    if ($canonA !== null && $canonB !== null && $canonA === $canonB) {
        return true;
    }
    if (is_file($pathA) && is_file($pathB)) {
        $statA = @stat($pathA);
        $statB = @stat($pathB);
        if (is_array($statA) && is_array($statB) && $statA['dev'] === $statB['dev'] && $statA['ino'] === $statB['ino']) {
            return true;
        }
    }
    return false;
}

function validateTargetPath(string $filePath, string $logFile): bool
{
    if (trim($filePath) === '' || strpos($filePath, "\0") !== false) {
        writeLog($logFile, 'ERROR: Target path is empty or contains invalid characters.');
        return false;
    }
    $lastChar = substr($filePath, -1);
    if ($lastChar === '/' || $lastChar === '\\') {
        writeLog($logFile, "ERROR: Target path must be a file, not a directory: {$filePath}");
        return false;
    }
    $base = basename($filePath);
    if ($base === '' || $base === '.' || $base === '..') {
        writeLog($logFile, "ERROR: Target filename is invalid: {$filePath}");
        return false;
    }
    $dir = dirname($filePath);
    if (!is_dir($dir) || !is_writable($dir)) {
        writeLog($logFile, "ERROR: Target directory missing or not writable: {$dir}");
        return false;
    }
    if (is_link($filePath)) {
        writeLog($logFile, "ERROR: Target path is a symlink; refusing to replace: {$filePath}");
        return false;
    }
    if (file_exists($filePath) && !is_file($filePath)) {
        writeLog($logFile, "ERROR: Target path is not a regular file: {$filePath}");
        return false;
    }
    return true;
}

function readExistingJsonFile(string $filePath, string $logFile): ?array
{
    if (!is_file($filePath)) {
        return null;
    }
    if (!is_readable($filePath)) {
        writeLog($logFile, "WARN: Existing target file is not readable; skipping compare/jump check: {$filePath}");
        return null;
    }
    $existingSize = @filesize($filePath);
    if ($existingSize !== false && $existingSize > MAX_EXISTING_BYTES) {
        writeLog($logFile, 'WARN: Existing target file exceeds ' . MAX_EXISTING_BYTES . ' bytes; skipping compare/jump check.');
        return null;
    }
    $existingRaw = @file_get_contents($filePath);
    if ($existingRaw === false) {
        writeLog($logFile, "WARN: Could not read existing target JSON; skipping compare/jump check: {$filePath}");
        return null;
    }
    $existingClean = stripUtf8Bom($existingRaw);
    if (trim($existingClean) === '') {
        return null;
    }
    $parsed = json_decode($existingClean, true, 64, JSON_BIGINT_AS_STRING | JSON_INVALID_UTF8_SUBSTITUTE);
    if (json_last_error() !== JSON_ERROR_NONE || !is_array($parsed)) {
        writeLog($logFile, "WARN: Existing target JSON is invalid; skipping compare/jump check: {$filePath}");
        return null;
    }
    return $parsed;
}

function writeFileAtomically(string $tmpFile, string $targetFile, string $data, string $logFile, ?string &$activeTmpFile): bool
{
    $activeTmpFile = $tmpFile;
    $fp = @fopen($tmpFile, 'xb');
    if ($fp === false) {
        $activeTmpFile = null;
        writeLog($logFile, "ERROR: Could not create temp file exclusively: {$tmpFile}");
        return false;
    }

    $total   = strlen($data);
    $offset  = 0;
    $writeOk = true;

    while ($offset < $total) {
        $chunk = ($offset === 0) ? $data : substr($data, $offset);
        if ($chunk === false) {
            $writeOk = false;
            break;
        }
        $n = @fwrite($fp, $chunk);
        if ($n === false || $n === 0) {
            $writeOk = false;
            break;
        }
        $offset += $n;
    }

    if ($writeOk && !@fflush($fp)) {
        $writeOk = false;
    }
    if ($writeOk && function_exists('fsync') && !@fsync($fp)) {
        writeLog($logFile, "WARN: fsync failed on temp file: {$tmpFile}");
    }
    if (!@fclose($fp)) {
        $writeOk = false;
    }

    if (!$writeOk) {
        @unlink($tmpFile);
        $activeTmpFile = null;
        writeLog($logFile, "ERROR: Incomplete write or flush to temp file: {$tmpFile}");
        return false;
    }

    $chmodOk = function_exists('chmod') ? @chmod($tmpFile, 0644) : false;
    if (!$chmodOk) {
        clearstatcache(true, $tmpFile);
        $perms     = @fileperms($tmpFile);
        $permsText = ($perms !== false) ? sprintf('0%o', $perms & 0777) : 'unknown';
        if ($perms === false || ($perms & 0004) === 0) {
            @unlink($tmpFile);
            $activeTmpFile = null;
            writeLog($logFile, "ERROR: chmod(0644) unavailable/failed and temp file is not world-readable (perms={$permsText}); refusing to replace live file.");
            return false;
        }
        writeLog($logFile, "WARN: chmod(0644) unavailable/failed on temp file (perms={$permsText}), continuing since world-read bit is set.");
    }

    if (!@rename($tmpFile, $targetFile)) {
        @unlink($tmpFile);
        $activeTmpFile = null;
        writeLog($logFile, "ERROR: Could not rename temp file to {$targetFile}");
        return false;
    }

    $activeTmpFile = null;
    return true;
}

// --- بررسی پیش‌نیازهای PHP CLI ---
if (
    !extension_loaded('curl')
    || !extension_loaded('json')
    || !function_exists('curl_init')
    || !function_exists('curl_setopt')
    || !function_exists('curl_exec')
) {
    writeLog($logFile, 'ERROR: Required PHP extensions/functions (curl/json) are missing or disabled in CLI.');
    exit(1);
}

// --- جلوگیری از اجرای هم‌زمان دو کرون ---
if (is_link($lockFile)) {
    writeLog($logFile, "ERROR: Lock path is a symlink; refusing to open: {$lockFile}");
    exit(1);
}
$lockFp = @fopen($lockFile, 'c');
if ($lockFp === false) {
    writeLog($logFile, "ERROR: Could not open lock file: {$lockFile}");
    exit(1);
}
$wouldBlock = 0;
if (!@flock($lockFp, LOCK_EX | LOCK_NB, $wouldBlock)) {
    @fclose($lockFp);
    if ($wouldBlock === 1) {
        exit(0);
    }
    writeLog($logFile, "ERROR: flock failed on lock file: {$lockFile}");
    exit(1);
}

// بافر رزرو ۶۴ کیلوبایتی برای ثبت لاگ و پاک‌سازی فایل موقت در صورت خطای کمبود حافظه
$oomReserve    = str_repeat(' ', 65536);
$activeTmpFile = null;
register_shutdown_function(static function () use ($lockFp, &$activeTmpFile, $logFile, &$oomReserve): void {
    $oomReserve = null;
    if (is_string($activeTmpFile) && $activeTmpFile !== '') {
        @unlink($activeTmpFile);
        $activeTmpFile = null;
    }
    $lastError = error_get_last();
    if (
        is_array($lastError)
        && in_array($lastError['type'], [E_ERROR, E_CORE_ERROR, E_COMPILE_ERROR, E_USER_ERROR, E_RECOVERABLE_ERROR], true)
    ) {
        writeLog($logFile, 'ERROR [fatal]: ' . ($lastError['message'] ?? 'Unknown fatal error'));
    }
    if (is_resource($lockFp)) {
        @flock($lockFp, LOCK_UN);
        @fclose($lockFp);
    }
});

foreach ($unknownArgs as $uArg) {
    writeLog($logFile, 'WARN: Unknown CLI argument ignored: ' . sanitizeLogText($uArg, 64));
}

// --- اعتبارسنجی پیکربندی ارزها و نوسان ---
if ((!is_int($maxJumpPct) && !is_float($maxJumpPct)) || !is_finite((float) $maxJumpPct) || (float) $maxJumpPct <= 0.0) {
    writeLog($logFile, 'ERROR [config]: maxJumpPct must be a finite positive number.');
    exit(1);
}
$maxJumpPctFloat = (float) $maxJumpPct;

if ($currencies === []) {
    writeLog($logFile, 'ERROR [config]: currencies list cannot be empty.');
    exit(1);
}

$seenJsonKeys = [];
foreach ($currencies as $code => $cfg) {
    if (!is_array($cfg)) {
        writeLog($logFile, 'ERROR [config]: invalid currency entry for ' . sanitizeLogText((string) $code, 16) . '.');
        exit(1);
    }
    foreach (['jsonKey', 'label', 'tgjuKey', 'navasanKey'] as $strField) {
        if (!isset($cfg[$strField]) || !is_string($cfg[$strField]) || trim($cfg[$strField]) === '') {
            writeLog($logFile, "ERROR [config]: {$strField} must be a non-empty string for " . sanitizeLogText((string) $code, 16) . '.');
            exit(1);
        }
    }
    if (isset($seenJsonKeys[$cfg['jsonKey']])) {
        writeLog($logFile, "ERROR [config]: duplicate jsonKey {$cfg['jsonKey']}.");
        exit(1);
    }
    $seenJsonKeys[$cfg['jsonKey']] = true;

    $tgjuDiv = $cfg['tgjuDivisor'] ?? null;
    if ((!is_int($tgjuDiv) && !is_float($tgjuDiv)) || !is_finite((float) $tgjuDiv) || (float) $tgjuDiv <= 0.0) {
        writeLog($logFile, "ERROR [config]: tgjuDivisor must be a finite positive number for {$cfg['label']}.");
        exit(1);
    }
    $decimals = $cfg['decimals'] ?? null;
    if (!is_int($decimals) || $decimals < 0) {
        writeLog($logFile, "ERROR [config]: decimals must be a non-negative integer for {$cfg['label']}.");
        exit(1);
    }
    $minR = $cfg['minRate'] ?? null;
    $maxR = $cfg['maxRate'] ?? null;
    if (
        (!is_int($minR) && !is_float($minR)) || !is_finite((float) $minR) || (float) $minR <= 0.0
        || (!is_int($maxR) && !is_float($maxR)) || !is_finite((float) $maxR) || (float) $maxR <= (float) $minR
    ) {
        writeLog($logFile, "ERROR [config]: invalid minRate/maxRate range for {$cfg['label']}.");
        exit(1);
    }
    if (USE_NAVASAN) {
        $navDiv = $cfg['navasanDivisor'] ?? null;
        if ((!is_int($navDiv) && !is_float($navDiv)) || !is_finite((float) $navDiv) || (float) $navDiv <= 0.0) {
            writeLog($logFile, "ERROR [navasan]: navasanDivisor must be a finite positive number for {$cfg['label']}.");
            exit(1);
        }
    }
}

if (USE_NAVASAN) {
    $navasanKey = trim((string) NAVASAN_API_KEY);
    if ($navasanKey === '' || strcasecmp($navasanKey, 'YOUR_NAVASAN_API_KEY') === 0) {
        writeLog($logFile, 'ERROR [navasan]: API key is not configured.');
        exit(1);
    }
}

// --- بررسی مسیرهای خروجی ---
$syncLegacyPath = null;
if ($syncLegacyZaerFile !== null) {
    if (!is_string($syncLegacyZaerFile)) {
        writeLog($logFile, 'ERROR [config]: syncLegacyZaerFile must be null or a file path string.');
        exit(1);
    }
    $trimmedLegacy = trim($syncLegacyZaerFile);
    if ($trimmedLegacy !== '') {
        $syncLegacyPath = $trimmedLegacy;
    }
}

if (!validateTargetPath($targetFile, $logFile)) {
    exit(1);
}
$resolvedTargetPath = resolveCanonicalTargetPath($targetFile) ?? $targetFile;
if ($syncLegacyPath !== null) {
    if (!validateTargetPath($syncLegacyPath, $logFile)) {
        writeLog($logFile, "WARN: Legacy Zaer path unavailable ({$syncLegacyPath}); continuing emam.my update without legacy sync.");
        $syncLegacyPath = null;
    } elseif (isSameTargetFile($targetFile, $syncLegacyPath)) {
        writeLog($logFile, 'WARN: syncLegacyZaerFile pointed to targetFile; disabling legacy sync.');
        $syncLegacyPath = null;
    }
}

// --- دریافت هم‌زمان سه نرخ از یک منبع واحد ---
$result = null;
if (USE_NAVASAN) {
    $result = fetchFromNavasan($currencies, $extraAssets, $logFile);
    if ($result === null && FALLBACK_TO_TGJU) {
        writeLog($logFile, 'INFO: Falling back to TGJU.');
        $result = fetchFromTgju($currencies, $extraAssets, $logFile);
    }
} else {
    $result = fetchFromTgju($currencies, $extraAssets, $logFile);
}

if ($result === null) {
    writeLog($logFile, 'ERROR: Failed to fetch rates (IQD/USD/EUR) from all configured sources.');
    exit(1);
}

$source          = $result['source'];
$rawRates        = $result['rates'];
$normalizedRates = [];

// ۱) بررسی معتبر بودن عدد و بازه منطقی هر ارز
foreach ($currencies as $code => $cfg) {
    $rawVal = (float) ($rawRates[$code] ?? 0.0);
    if (!is_finite($rawVal) || $rawVal <= 0.0) {
        writeLog($logFile, "ERROR [{$source}/{$cfg['label']}]: Non-finite or non-positive rate rejected.");
        exit(1);
    }
    $val = normalizeRateValue($rawVal, $cfg['decimals']);
    if ($val < (float) $cfg['minRate'] || $val > (float) $cfg['maxRate']) {
        writeLog($logFile, sprintf(
            'ERROR [%s/%s]: Out-of-range rate rejected: %s (allowed: %s-%s)',
            $source,
            $cfg['label'],
            formatRateValue($val, $cfg['decimals']),
            (string) $cfg['minRate'],
            (string) $cfg['maxRate']
        ));
        exit(1);
    }
    $normalizedRates[$code] = $val;
}

// ۱.۵) بررسی منطقی نسبت‌های متقاطع جهت کشف خطای واحد یا جابه‌جایی کلید ارزها
if (isset($normalizedRates['iqd'], $normalizedRates['usd'], $normalizedRates['eur'])) {
    $iqdPerUsd = (float) $normalizedRates['usd'] / (float) $normalizedRates['iqd'];
    if (!is_finite($iqdPerUsd) || $iqdPerUsd < MIN_IQD_PER_USD || $iqdPerUsd > MAX_IQD_PER_USD) {
        if ($forceUpdate) {
            writeLog($logFile, sprintf('WARN [%s/cross-check]: USD/IQD ratio bypassed via --force (%.1F IQD per USD).', $source, $iqdPerUsd));
        } else {
            writeLog($logFile, sprintf('ERROR [%s/cross-check]: Implausible USD/IQD ratio rejected (%.1F IQD per USD; expected %.0F-%.0F).', $source, $iqdPerUsd, MIN_IQD_PER_USD, MAX_IQD_PER_USD));
            exit(1);
        }
    }
    $eurToUsd = (float) $normalizedRates['eur'] / (float) $normalizedRates['usd'];
    if (!is_finite($eurToUsd) || $eurToUsd < MIN_EUR_TO_USD || $eurToUsd > MAX_EUR_TO_USD) {
        if ($forceUpdate) {
            writeLog($logFile, sprintf('WARN [%s/cross-check]: EUR/USD ratio bypassed via --force (%.3F USD per EUR).', $source, $eurToUsd));
        } else {
            writeLog($logFile, sprintf('ERROR [%s/cross-check]: Implausible EUR/USD ratio rejected (%.3F USD per EUR; expected %.1F-%.1F).', $source, $eurToUsd, MIN_EUR_TO_USD, MAX_EUR_TO_USD));
            exit(1);
        }
    }
}

// ۲) بررسی پرش ناگهانی روی فایل اصلی سه‌نرخی
$existingDecoded = readExistingJsonFile($targetFile, $logFile);
if ($existingDecoded !== null) {
    foreach ($currencies as $code => $cfg) {
        $jsonKey = $cfg['jsonKey'];
        $oldRate = parseNumeric($existingDecoded[$jsonKey] ?? null);
        if ($oldRate === null) {
            writeLog($logFile, "WARN: Existing target JSON has missing/invalid {$jsonKey}; skipping jump check for {$cfg['label']}.");
            continue;
        }
        $newVal  = (float) $normalizedRates[$code];
        $jumpPct = abs($newVal - $oldRate) / $oldRate * 100.0;
        if ($jumpPct > $maxJumpPctFloat) {
            if ($forceUpdate) {
                writeLog($logFile, sprintf(
                    'WARN [%s/%s]: Jump check bypassed via --force (old=%s, new=%s, diff=%.1F%%).',
                    $source,
                    $cfg['label'],
                    formatRateValue($oldRate, $cfg['decimals']),
                    formatRateValue($newVal, $cfg['decimals']),
                    $jumpPct
                ));
            } else {
                writeLog($logFile, sprintf(
                    'ERROR [%s/%s]: Jump too large (old=%s, new=%s, diff=%.1F%%).',
                    $source,
                    $cfg['label'],
                    formatRateValue($oldRate, $cfg['decimals']),
                    formatRateValue($newVal, $cfg['decimals']),
                    $jumpPct
                ));
                exit(1);
            }
        }
    }
}

// اگر هم‌گام‌سازی فایل قدیمی زائر فعال است، پیش از نوشتن هر فایلی، پرش دینار روی آن را هم بررسی کن
$existingLegacy = null;
if ($syncLegacyPath !== null) {
    $existingLegacy = readExistingJsonFile($syncLegacyPath, $logFile);
    if ($existingLegacy !== null) {
        $oldLegacyIqd = parseNumeric($existingLegacy['tomanPerDinar'] ?? null);
        if ($oldLegacyIqd === null) {
            writeLog($logFile, 'WARN: Existing legacy JSON has missing/invalid tomanPerDinar; skipping jump check for legacy IQD.');
        } else {
            $newIqd    = (float) $normalizedRates['iqd'];
            $legacyPct = abs($newIqd - $oldLegacyIqd) / $oldLegacyIqd * 100.0;
            if ($legacyPct > $maxJumpPctFloat) {
                if ($forceUpdate) {
                    writeLog($logFile, sprintf('WARN [%s/legacy-IQD]: Jump check bypassed via --force (old=%.1F, new=%.1F, diff=%.1F%%).', $source, $oldLegacyIqd, $newIqd, $legacyPct));
                } else {
                    writeLog($logFile, sprintf('ERROR [%s/legacy-IQD]: Jump too large (old=%.1F, new=%.1F, diff=%.1F%%).', $source, $oldLegacyIqd, $newIqd, $legacyPct));
                    exit(1);
                }
            }
        }
    }
}

// ۲.۵) اعتبارسنجی نرم (غیرمسدودکننده) نرخ‌های طلا، مثقال، سکه و اونس جهانی
$rawExtras        = is_array($result['extras'] ?? null) ? $result['extras'] : [];
$normalizedExtras = [];
foreach ($extraAssets as $code => $cfg) {
    $jsonKey  = $cfg['jsonKey'];
    $rawVal   = $rawExtras[$code] ?? null;
    $accepted = null;

    if (is_float($rawVal) || is_int($rawVal)) {
        $fVal = (float) $rawVal;
        if (is_finite($fVal) && $fVal > 0.0) {
            $norm = normalizeRateValue($fVal, $cfg['decimals']);
            if ($norm >= (float) $cfg['minRate'] && $norm <= (float) $cfg['maxRate']) {
                $jumpRejected = false;
                if ($existingDecoded !== null) {
                    $oldVal = parseNumeric($existingDecoded[$jsonKey] ?? null);
                    if ($oldVal !== null) {
                        $jumpPct = abs((float) $norm - $oldVal) / $oldVal * 100.0;
                        if ($jumpPct > $maxJumpPctFloat && !$forceUpdate) {
                            writeLog($logFile, sprintf(
                                'WARN [%s/%s]: Extra asset jump too large; keeping previous value (old=%s, new=%s, diff=%.1F%%).',
                                $source,
                                $cfg['label'],
                                formatRateValue($oldVal, $cfg['decimals']),
                                formatRateValue($norm, $cfg['decimals']),
                                $jumpPct
                            ));
                            $jumpRejected = true;
                        }
                    }
                }
                if (!$jumpRejected) {
                    $accepted = $norm;
                }
            } else {
                writeLog($logFile, sprintf(
                    'WARN [%s/%s]: Out-of-range optional rate ignored: %s (allowed: %s-%s)',
                    $source,
                    $cfg['label'],
                    formatRateValue($norm, $cfg['decimals']),
                    (string) $cfg['minRate'],
                    (string) $cfg['maxRate']
                ));
            }
        }
    }

    // اگر مقدار تازه برای یکی از دارایی‌های طلا در دسترس نبود، مقدار معتبر قبلی فایل حفظ می‌شود
    if ($accepted === null && $existingDecoded !== null) {
        $prevVal = parseNumeric($existingDecoded[$jsonKey] ?? null);
        if ($prevVal !== null) {
            $prevNorm = normalizeRateValue($prevVal, $cfg['decimals']);
            if ($prevNorm >= (float) $cfg['minRate'] && $prevNorm <= (float) $cfg['maxRate']) {
                $accepted = $prevNorm;
            }
        }
    }

    if ($accepted !== null) {
        $normalizedExtras[$code] = $accepted;
    }
}

// بررسی نسبت منطقی مثقال به گرم ۱۸ عیار تهران (حدود 4.33)
if (isset($normalizedExtras['gold18'], $normalizedExtras['mesghal'])) {
    $mesghalRatio = (float) $normalizedExtras['mesghal'] / (float) $normalizedExtras['gold18'];
    if (!is_finite($mesghalRatio) || $mesghalRatio < MIN_MESGHAL_PER_GRAM18 || $mesghalRatio > MAX_MESGHAL_PER_GRAM18) {
        if (!$forceUpdate) {
            writeLog($logFile, sprintf(
                'WARN [%s/gold-check]: Implausible mesghal/gold18 ratio (%.3F); omitting mesghal.',
                $source,
                $mesghalRatio
            ));
            unset($normalizedExtras['mesghal']);
        }
    }
}

// --- دریافت غیرمسدودکننده نرخ بازار آزاد عراق (بغداد) و نرخ رسمی بانک مرکزی عراق ---
$iraqParallel = fetchIraqParallelUsdIqd($logFile);
$cbiOfficial  = fetchCbiOfficialRates($logFile);
$existingPairs = (is_array($existingDecoded) && is_array($existingDecoded['pairs'] ?? null))
    ? $existingDecoded['pairs']
    : [];

[$gy, $gm, $gd] = array_map('intval', explode('-', date('Y-n-j')));
$jalaliToday    = gregorianToJalali($gy, $gm, $gd);
$tehranTime     = date('H:i');
$utcNow         = gmdate('c');
$sourceUpdated  = isset($result['sourceUpdatedAt']) && is_string($result['sourceUpdatedAt']) && trim($result['sourceUpdatedAt']) !== ''
    ? trim($result['sourceUpdatedAt'])
    : null;

$pairs = [
    'iqd_toman' => [
        'base'              => 'IQD',
        'quote'             => 'TOMAN',
        'rate'              => $normalizedRates['iqd'],
        'buy'               => null,
        'sell'              => null,
        'unit'              => 'toman_per_1_iqd',
        'marketType'        => 'iran_free_market',
        'rateType'          => 'direct',
        'source'            => stripos($source, 'navasan') !== false ? 'Navasan' : 'TGJU',
        'sourceUrl'         => 'https://www.tgju.org/',
        'updatedAtJalali'   => $jalaliToday,
        'updatedAtTime'     => $tehranTime,
        'fetchedAtUtc'      => $utcNow,
        'sourcePublishedAt' => $sourceUpdated,
        'status'            => 'fresh',
    ],
    'usd_toman' => [
        'base'              => 'USD',
        'quote'             => 'TOMAN',
        'rate'              => $normalizedRates['usd'],
        'buy'               => null,
        'sell'              => null,
        'unit'              => 'toman_per_1_usd',
        'marketType'        => 'iran_free_market',
        'rateType'          => 'direct',
        'source'            => stripos($source, 'navasan') !== false ? 'Navasan' : 'TGJU',
        'sourceUrl'         => 'https://www.tgju.org/',
        'updatedAtJalali'   => $jalaliToday,
        'updatedAtTime'     => $tehranTime,
        'fetchedAtUtc'      => $utcNow,
        'sourcePublishedAt' => $sourceUpdated,
        'status'            => 'fresh',
    ],
    'eur_toman' => [
        'base'              => 'EUR',
        'quote'             => 'TOMAN',
        'rate'              => $normalizedRates['eur'],
        'buy'               => null,
        'sell'              => null,
        'unit'              => 'toman_per_1_eur',
        'marketType'        => 'iran_free_market',
        'rateType'          => 'direct',
        'source'            => stripos($source, 'navasan') !== false ? 'Navasan' : 'TGJU',
        'sourceUrl'         => 'https://www.tgju.org/',
        'updatedAtJalali'   => $jalaliToday,
        'updatedAtTime'     => $tehranTime,
        'fetchedAtUtc'      => $utcNow,
        'sourcePublishedAt' => $sourceUpdated,
        'status'            => 'fresh',
    ],
];

if (is_array($iraqParallel)) {
    $pairs['usd_iqd_parallel'] = [
        'base'              => 'USD',
        'quote'             => 'IQD',
        'rate'              => $iraqParallel['rate'],
        'per100'            => $iraqParallel['per100'],
        'buy'               => $iraqParallel['buy'],
        'sell'              => $iraqParallel['sell'],
        'buyPer100'         => $iraqParallel['buyPer100'],
        'sellPer100'        => $iraqParallel['sellPer100'],
        'erbilBuyPer100'    => $iraqParallel['erbilBuyPer100'],
        'erbilSellPer100'   => $iraqParallel['erbilSellPer100'],
        'marketCity'        => $iraqParallel['marketCity'],
        'unit'              => 'iqd_per_1_usd',
        'marketType'        => 'iraq_parallel_market',
        'rateType'          => 'direct',
        'source'            => $iraqParallel['source'],
        'sourceUrl'         => $iraqParallel['sourceUrl'],
        'updatedAtJalali'   => $jalaliToday,
        'updatedAtTime'     => $tehranTime,
        'fetchedAtUtc'      => $utcNow,
        'sourcePublishedAt' => $iraqParallel['sourcePublishedAt'],
        'status'            => 'fresh',
    ];
} elseif (isset($existingPairs['usd_iqd_parallel']) && is_array($existingPairs['usd_iqd_parallel']) && ($existingPairs['usd_iqd_parallel']['status'] ?? '') !== 'seed') {
    $pairs['usd_iqd_parallel'] = $existingPairs['usd_iqd_parallel'];
}

if (is_array($cbiOfficial)) {
    $pairs['usd_iqd_official'] = [
        'base'              => 'USD',
        'quote'             => 'IQD',
        'rate'              => $cbiOfficial['usdIqd'],
        'per100'            => (int) round($cbiOfficial['usdIqd'] * 100.0),
        'buy'               => null,
        'sell'              => null,
        'unit'              => 'iqd_per_1_usd',
        'marketType'        => 'iraq_official_cbi',
        'rateType'          => 'official',
        'source'            => $cbiOfficial['source'],
        'sourceUrl'         => $cbiOfficial['sourceUrl'],
        'updatedAtJalali'   => $jalaliToday,
        'updatedAtTime'     => $tehranTime,
        'fetchedAtUtc'      => $utcNow,
        'sourcePublishedAt' => $cbiOfficial['sourcePublishedAt'],
        'status'            => 'fresh',
    ];
    if ($cbiOfficial['eurIqd'] !== null) {
        $pairs['eur_iqd_official'] = [
            'base'              => 'EUR',
            'quote'             => 'IQD',
            'rate'              => $cbiOfficial['eurIqd'],
            'per100'            => (int) round($cbiOfficial['eurIqd'] * 100.0),
            'buy'               => null,
            'sell'              => null,
            'unit'              => 'iqd_per_1_eur',
            'marketType'        => 'iraq_official_cbi',
            'rateType'          => 'official',
            'source'            => $cbiOfficial['source'],
            'sourceUrl'         => $cbiOfficial['sourceUrl'],
            'updatedAtJalali'   => $jalaliToday,
            'updatedAtTime'     => $tehranTime,
            'fetchedAtUtc'      => $utcNow,
            'sourcePublishedAt' => $cbiOfficial['sourcePublishedAt'],
            'status'            => 'fresh',
        ];
    }
} else {
    foreach (['usd_iqd_official', 'eur_iqd_official'] as $ck) {
        if (isset($existingPairs[$ck]) && is_array($existingPairs[$ck]) && ($existingPairs[$ck]['status'] ?? '') !== 'seed') {
            $pairs[$ck] = $existingPairs[$ck];
        }
    }
}

$eurUsdDirect = isset($result['eurUsd']) && is_float($result['eurUsd'])
    ? $result['eurUsd']
    : (is_array($cbiOfficial) && isset($cbiOfficial['eurUsd']) && is_float($cbiOfficial['eurUsd']) ? $cbiOfficial['eurUsd'] : null);
if ($eurUsdDirect !== null && $eurUsdDirect >= 0.7 && $eurUsdDirect <= 1.6) {
    $pairs['eur_usd'] = [
        'base'              => 'EUR',
        'quote'             => 'USD',
        'rate'              => round($eurUsdDirect, 4),
        'buy'               => null,
        'sell'              => null,
        'unit'              => 'usd_per_1_eur',
        'marketType'        => 'global_direct',
        'rateType'          => 'direct',
        'source'            => isset($result['eurUsd']) && is_float($result['eurUsd']) ? 'TGJU (eur-usd-ask)' : ($cbiOfficial['source'] ?? 'Global Ref'),
        'sourceUrl'         => 'https://www.tgju.org/',
        'updatedAtJalali'   => $jalaliToday,
        'updatedAtTime'     => $tehranTime,
        'fetchedAtUtc'      => $utcNow,
        'sourcePublishedAt' => $sourceUpdated,
        'status'            => 'fresh',
    ];
} elseif (isset($existingPairs['eur_usd']) && is_array($existingPairs['eur_usd']) && ($existingPairs['eur_usd']['status'] ?? '') !== 'seed') {
    $pairs['eur_usd'] = $existingPairs['eur_usd'];
}

$parallelUsdIqdRate = isset($pairs['usd_iqd_parallel']['rate']) ? (float) $pairs['usd_iqd_parallel']['rate'] : null;
$eurUsdForCross     = isset($pairs['eur_usd']['rate']) ? (float) $pairs['eur_usd']['rate'] : ((float) $normalizedRates['eur'] / (float) $normalizedRates['usd']);
if ($parallelUsdIqdRate !== null && $eurUsdForCross > 0.7 && $eurUsdForCross < 1.6) {
    $eurIqdEst = round($parallelUsdIqdRate * $eurUsdForCross, 2);
    $pairs['eur_iqd_parallel'] = [
        'base'              => 'EUR',
        'quote'             => 'IQD',
        'rate'              => $eurIqdEst,
        'per100'            => (int) round($eurIqdEst * 100.0),
        'buy'               => null,
        'sell'              => null,
        'unit'              => 'iqd_per_1_eur',
        'marketType'        => 'cross_estimated',
        'rateType'          => 'cross_estimated',
        'source'            => 'محاسباتی از دلار بازار آزاد عراق × یورو/دلار جهانی',
        'sourceUrl'         => null,
        'updatedAtJalali'   => $jalaliToday,
        'updatedAtTime'     => $tehranTime,
        'fetchedAtUtc'      => $pairs['usd_iqd_parallel']['fetchedAtUtc'] ?? $utcNow,
        'sourcePublishedAt' => $pairs['usd_iqd_parallel']['sourcePublishedAt'] ?? null,
        'status'            => $pairs['usd_iqd_parallel']['status'] ?? 'fresh',
    ];
}

// محاسبه برآورد طلای ۲۱ عیار عراق: اولویت با نرخ مستقیم بازار آزاد دلار عراق (در نبود آن نسبت متقاطع)
$iraqGold21kGramEstimatedIqd    = null;
$iraqGold21kMithqalEstimatedIqd = null;
$iraqGoldEstimateBasis          = 'calculated_from_ounce_and_iran_cross_usd_iqd';
if (isset($normalizedExtras['ons'], $normalizedRates['usd'], $normalizedRates['iqd'])) {
    $iqdPerUsdForGold = $parallelUsdIqdRate ?? ((float) $normalizedRates['usd'] / (float) $normalizedRates['iqd']);
    $iraqGoldEstimateBasis = $parallelUsdIqdRate !== null
        ? 'calculated_from_ounce_and_iraq_parallel_usd_iqd'
        : 'calculated_from_ounce_and_iran_cross_usd_iqd';
    if (is_finite($iqdPerUsdForGold) && $iqdPerUsdForGold > 0.0) {
        $usdPerGram21k = ((float) $normalizedExtras['ons'] / TROY_OUNCE_GRAMS) * (21.0 / 24.0);
        $rawGramIqd    = $usdPerGram21k * $iqdPerUsdForGold;
        if (is_finite($rawGramIqd) && $rawGramIqd > 10000.0 && $rawGramIqd < 1000000.0) {
            $iraqGold21kGramEstimatedIqd    = (int) (round($rawGramIqd / 250.0) * 250);
            $iraqGold21kMithqalEstimatedIqd = (int) (round(($rawGramIqd * IRAQI_MITHQAL_GRAMS) / 1000.0) * 1000);
        }
    }
}

// محاسبه و اعتبارسنجی اختلاف نرخ مستقیم بازار آزاد عراق با نرخ متقاطع بازار ایران
$iranImpliedPerUsd = round((float) $normalizedRates['usd'] / (float) $normalizedRates['iqd'], 2);
$cbiUsdIqdRate     = isset($pairs['usd_iqd_official']['rate']) ? (float) $pairs['usd_iqd_official']['rate'] : null;
$deltaPer100       = $parallelUsdIqdRate !== null ? (int) round(($parallelUsdIqdRate - $iranImpliedPerUsd) * 100.0) : null;
$deltaPct          = ($parallelUsdIqdRate !== null && $iranImpliedPerUsd > 0)
    ? round((($parallelUsdIqdRate - $iranImpliedPerUsd) / $iranImpliedPerUsd) * 100.0, 2)
    : null;
$parallelVsCbiPct  = ($parallelUsdIqdRate !== null && $cbiUsdIqdRate !== null && $cbiUsdIqdRate > 0)
    ? round((($parallelUsdIqdRate - $cbiUsdIqdRate) / $cbiUsdIqdRate) * 100.0, 2)
    : null;
$divergenceExpl = 'نرخ تبدیل مستقیم دلار به دینار در بازار عراق جدا از نرخ بازار ایران نگهداری می‌شود.';
if ($deltaPct !== null && $deltaPer100 !== null) {
    $absPct    = number_format(abs($deltaPct), 1, '.', '');
    $direction = $deltaPer100 >= 0 ? 'بالاتر' : 'پایین‌تر';
    $divergenceExpl = "نرخ مستقیم بازار آزاد عراق حدود {$absPct}٪ {$direction} از نرخ متقاطع مبتنی بر تومان ایران است؛ تبدیل دلار به دینار مستقیماً با نرخ بازار عراق محاسبه می‌شود.";
}
$divergence = [
    'iranImpliedIqdPerUsd'    => $iranImpliedPerUsd,
    'iranImpliedIqdPer100Usd' => (int) round($iranImpliedPerUsd * 100.0),
    'iraqParallelIqdPerUsd'   => $parallelUsdIqdRate,
    'iraqParallelIqdPer100Usd' => $parallelUsdIqdRate !== null ? (int) round($parallelUsdIqdRate * 100.0) : null,
    'deltaIqdPer100Usd'       => $deltaPer100,
    'deltaPct'                => $deltaPct,
    'cbiOfficialIqdPerUsd'    => $cbiUsdIqdRate,
    'cbiOfficialIqdPer100Usd' => $cbiUsdIqdRate !== null ? (int) round($cbiUsdIqdRate * 100.0) : null,
    'parallelVsCbiPct'        => $parallelVsCbiPct,
    'hasSignificantDivergence' => ($deltaPct !== null && abs($deltaPct) >= 2.0),
    'explanationFa'           => $divergenceExpl,
];

// --- ساخت و مقایسه محتوای جدید (ساختار چندمرجعی v5.0.1 / schemaVersion 3) ---
$payload = [
    'schemaVersion'  => 3,
    'tomanPerDinar'  => $normalizedRates['iqd'],
    'tomanPerDollar' => $normalizedRates['usd'],
    'tomanPerEuro'   => $normalizedRates['eur'],
];
if (isset($normalizedExtras['gold18'])) {
    $payload['tehranGold18kToman'] = $normalizedExtras['gold18'];
}
if (isset($normalizedExtras['mesghal'])) {
    $payload['tehranGoldMesghalToman'] = $normalizedExtras['mesghal'];
}
if (isset($normalizedExtras['sekee'])) {
    $payload['tehranEmamiCoinToman'] = $normalizedExtras['sekee'];
}
if (isset($normalizedExtras['ons'])) {
    $payload['globalGoldOunceUsd'] = $normalizedExtras['ons'];
}
if ($iraqGold21kGramEstimatedIqd !== null) {
    $payload['iraqGold21kGramEstimatedIqd'] = $iraqGold21kGramEstimatedIqd;
}
if ($iraqGold21kMithqalEstimatedIqd !== null) {
    $payload['iraqGold21kMithqalEstimatedIqd'] = $iraqGold21kMithqalEstimatedIqd;
}
$payload['iraqGoldEstimateBasis'] = $iraqGoldEstimateBasis;
$payload['pairs']                 = $pairs;
$payload['divergence']            = $divergence;
$payload['updatedAt']             = $jalaliToday;
$payload['updatedAtTime']         = $tehranTime;
$payload['sourceUpdatedAt']       = $sourceUpdated;
$payload['fetchedAtUtc']          = $utcNow;
$payload['storedAtUtc']           = $utcNow;
$payload['source']                = $source;
$payload['goldSource']            = stripos($source, 'navasan') !== false ? 'Navasan' : 'TGJU';
$payload['isSeed']                = false;
$payload['note']                  = $noteText;

$summaryParts = [
    'IQD=' . formatRateValue($normalizedRates['iqd'], $currencies['iqd']['decimals']),
    'USD=' . formatRateValue($normalizedRates['usd'], $currencies['usd']['decimals']),
    'EUR=' . formatRateValue($normalizedRates['eur'], $currencies['eur']['decimals']),
];
if (isset($pairs['usd_iqd_parallel']['per100'])) {
    $summaryParts[] = 'IRAQ_USD100=' . (int) $pairs['usd_iqd_parallel']['per100'];
}
if (isset($pairs['usd_iqd_official']['rate'])) {
    $summaryParts[] = 'CBI_USD=' . formatRateValue((float) $pairs['usd_iqd_official']['rate'], 0);
}
if (isset($normalizedExtras['gold18'])) {
    $summaryParts[] = 'GOLD18=' . formatRateValue($normalizedExtras['gold18'], 0);
}
if (isset($normalizedExtras['mesghal'])) {
    $summaryParts[] = 'MESGHAL=' . formatRateValue($normalizedExtras['mesghal'], 0);
}
if (isset($normalizedExtras['sekee'])) {
    $summaryParts[] = 'COIN=' . formatRateValue($normalizedExtras['sekee'], 0);
}
if (isset($normalizedExtras['ons'])) {
    $summaryParts[] = 'ONS=' . formatRateValue($normalizedExtras['ons'], 2);
}
$summaryStr = implode(', ', $summaryParts);

$existingFetchedTs = is_array($existingDecoded) && is_string($existingDecoded['fetchedAtUtc'] ?? null)
    ? strtotime((string) $existingDecoded['fetchedAtUtc'])
    : false;
$needsFreshnessTouch = (
    !is_array($existingDecoded)
    || ((int) ($existingDecoded['schemaVersion'] ?? 1)) < 3
    || !empty($existingDecoded['isSeed'])
    || $existingFetchedTs === false
    || (time() - $existingFetchedTs) >= 1800
);

$mainUnchanged = false;
if (!$needsFreshnessTouch && $existingDecoded !== null) {
    $oldParallel = $existingDecoded['pairs']['usd_iqd_parallel']['per100'] ?? null;
    $newParallel = $payload['pairs']['usd_iqd_parallel']['per100'] ?? null;
    $allMatch = (
        isSameRateValue($existingDecoded['tomanPerDinar'] ?? null, $payload['tomanPerDinar'], $currencies['iqd']['decimals'])
        && isSameRateValue($existingDecoded['tomanPerDollar'] ?? null, $payload['tomanPerDollar'], $currencies['usd']['decimals'])
        && isSameRateValue($existingDecoded['tomanPerEuro'] ?? null, $payload['tomanPerEuro'], $currencies['eur']['decimals'])
        && $oldParallel === $newParallel
        && ($existingDecoded['updatedAt'] ?? null) === $payload['updatedAt']
        && ($existingDecoded['goldSource'] ?? null) === $payload['goldSource']
        && ($existingDecoded['note'] ?? null) === $payload['note']
    );
    if ($allMatch) {
        foreach ($extraAssets as $code => $cfg) {
            $jk = $cfg['jsonKey'];
            if (array_key_exists($jk, $payload)) {
                if (!isSameRateValue($existingDecoded[$jk] ?? null, $payload[$jk], $cfg['decimals'])) {
                    $allMatch = false;
                    break;
                }
            } elseif (array_key_exists($jk, $existingDecoded)) {
                $allMatch = false;
                break;
            }
        }
    }
    if ($allMatch) {
        foreach (['iraqGold21kGramEstimatedIqd', 'iraqGold21kMithqalEstimatedIqd'] as $ek) {
            if (($existingDecoded[$ek] ?? null) !== ($payload[$ek] ?? null)) {
                $allMatch = false;
                break;
            }
        }
    }
    $mainUnchanged = $allMatch;
}

$mainUpdated = false;
if (!$mainUnchanged) {
    $json = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT | JSON_PRESERVE_ZERO_FRACTION);
    if ($json === false) {
        writeLog($logFile, 'ERROR: JSON encoding failed (' . json_last_error_msg() . ').');
        exit(1);
    }

    $outputData = $json . "\n";
    $suffix     = getmypid() . '.' . bin2hex(random_bytes(4));
    $tmpFile    = $targetFile . '.tmp.' . $suffix;

    if (!writeFileAtomically($tmpFile, $targetFile, $outputData, $logFile, $activeTmpFile)) {
        exit(1);
    }
    $mainUpdated = true;
}

// --- هم‌گام‌سازی فایل تک‌نرخی قدیمی زائر (mohsenzadeh.ir) ---
$legacyUpdated = false;
if ($syncLegacyPath !== null) {
    $legacyPayload = [
        'tomanPerDinar' => $normalizedRates['iqd'],
        'updatedAt'     => $jalaliToday,
        'note'          => $noteText,
    ];
    $legacyUnchanged = (
        $existingLegacy !== null
        && count($existingLegacy) === 3
        && isSameRateValue($existingLegacy['tomanPerDinar'] ?? null, $legacyPayload['tomanPerDinar'], $currencies['iqd']['decimals'])
        && ($existingLegacy['updatedAt'] ?? null) === $legacyPayload['updatedAt']
        && ($existingLegacy['note'] ?? null) === $legacyPayload['note']
    );
    if (!$legacyUnchanged) {
        $legacyJson = json_encode($legacyPayload, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT | JSON_PRESERVE_ZERO_FRACTION);
        if ($legacyJson === false) {
            writeLog($logFile, 'ERROR: Legacy JSON encoding failed (' . json_last_error_msg() . ').');
            exit(1);
        }
        $legacySuffix = getmypid() . '.' . bin2hex(random_bytes(4));
        $legacyTmp    = $syncLegacyPath . '.tmp.' . $legacySuffix;
        if (!writeFileAtomically($legacyTmp, $syncLegacyPath, $legacyJson . "\n", $logFile, $activeTmpFile)) {
            exit(1);
        }
        $legacyUpdated = true;
    }
}

$legacyTag = $syncLegacyPath !== null
    ? ($legacyUpdated ? ', legacy=updated' : ', legacy=unchanged')
    : ', legacy=skipped';

if ($mainUpdated || $legacyUpdated) {
    $statusPrefix = $mainUpdated ? 'OK: Updated' : 'OK: Main unchanged, legacy updated';
    $finalLine = sprintf('%s (%s) on %s %s [source=%s, target=%s%s]', $statusPrefix, $summaryStr, $jalaliToday, $tehranTime, $source, $resolvedTargetPath, $legacyTag);
} else {
    $finalLine = sprintf('OK: Unchanged (%s) on %s %s [source=%s, target=%s%s]', $summaryStr, $jalaliToday, $tehranTime, $source, $resolvedTargetPath, $legacyTag);
}
writeLog($logFile, $finalLine);
if ($verboseCli) {
    echo $finalLine . "\n";
}

// --- v7.0.0: ثبت سابقه روزانه در SQLite برای نمودار ۳۰ روزه (/api/rates-history) ---
if (class_exists('PDO') && in_array('sqlite', PDO::getAvailableDrivers(), true)) {
    $historyStorageDirs = [
        dirname($targetFile, 3) . '/iraqyar-private/storage',
        dirname($targetFile, 2) . '/api/storage',
        __DIR__,
    ];
    foreach ($historyStorageDirs as $hDir) {
        if (!@is_dir($hDir) && $hDir !== __DIR__) {
            continue;
        }
        if (!@is_writable($hDir)) {
            continue;
        }
        try {
            $pdo = new PDO('sqlite:' . rtrim($hDir, '/\\') . '/rates_history.sqlite', null, null, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_TIMEOUT => 5,
            ]);
            $pdo->exec('CREATE TABLE IF NOT EXISTS daily_rates (
                date_utc TEXT PRIMARY KEY,
                jalali_date TEXT NOT NULL,
                iqd_1000_toman INTEGER NOT NULL,
                usd_toman INTEGER NOT NULL,
                iraq_parallel_100 INTEGER,
                cbi_official_usd REAL,
                divergence_pct REAL,
                gold_18k_toman INTEGER,
                recorded_at_utc TEXT NOT NULL
            )');
            $stmt = $pdo->prepare('INSERT INTO daily_rates (
                date_utc, jalali_date, iqd_1000_toman, usd_toman, iraq_parallel_100, cbi_official_usd, divergence_pct, gold_18k_toman, recorded_at_utc
            ) VALUES (
                :date_utc, :jalali_date, :iqd_1000_toman, :usd_toman, :iraq_parallel_100, :cbi_official_usd, :divergence_pct, :gold_18k_toman, :recorded_at_utc
            ) ON CONFLICT(date_utc) DO UPDATE SET
                jalali_date = excluded.jalali_date,
                iqd_1000_toman = excluded.iqd_1000_toman,
                usd_toman = excluded.usd_toman,
                iraq_parallel_100 = COALESCE(excluded.iraq_parallel_100, daily_rates.iraq_parallel_100),
                cbi_official_usd = COALESCE(excluded.cbi_official_usd, daily_rates.cbi_official_usd),
                divergence_pct = COALESCE(excluded.divergence_pct, daily_rates.divergence_pct),
                gold_18k_toman = COALESCE(excluded.gold_18k_toman, daily_rates.gold_18k_toman),
                recorded_at_utc = excluded.recorded_at_utc');
            $stmt->execute([
                ':date_utc'          => gmdate('Y-m-d'),
                ':jalali_date'       => $jalaliToday,
                ':iqd_1000_toman'    => (int) round((float) $normalizedRates['iqd'] * 1000.0),
                ':usd_toman'         => (int) round((float) $normalizedRates['usd']),
                ':iraq_parallel_100' => isset($pairs['usd_iqd_parallel']['per100']) ? (int) $pairs['usd_iqd_parallel']['per100'] : null,
                ':cbi_official_usd'  => isset($pairs['usd_iqd_official']['rate']) ? round((float) $pairs['usd_iqd_official']['rate'], 2) : null,
                ':divergence_pct'    => isset($divergence['deltaPct']) && is_numeric($divergence['deltaPct']) ? round((float) $divergence['deltaPct'], 2) : null,
                ':gold_18k_toman'    => isset($normalizedExtras['gold18']) ? (int) round((float) $normalizedExtras['gold18']) : null,
                ':recorded_at_utc'   => $utcNow,
            ]);
            $pdo->exec("DELETE FROM daily_rates WHERE date_utc < date('now', '-180 days')");
            break;
        } catch (Throwable $e) {
            writeLog($logFile, 'WARN [history-sqlite]: ' . sanitizeLogText($e->getMessage(), 120));
        }
    }
}

// --- v7.0.0: Dead-Man's Switch (پایش کهنگی نرخ بیش از ۱۸ ساعت + وب‌هوک اختیاری) ---
$currentTargetData = readExistingJsonFile($targetFile, $logFile);
$targetFetchedTs = is_array($currentTargetData) && is_string($currentTargetData['fetchedAtUtc'] ?? null)
    ? strtotime((string) $currentTargetData['fetchedAtUtc'])
    : false;
if ($targetFetchedTs === false || (time() - $targetFetchedTs) > 64800) {
    $ageHours = $targetFetchedTs !== false ? (int) floor((time() - $targetFetchedTs) / 3600) : -1;
    writeLog($logFile, "ALERT [DEADMAN]: rates.json is stale (ageHours={$ageHours}). Check upstream connectivity.");
    $alertWebhook = trim((string) (getenv('IRAQYAR_ALERT_WEBHOOK') ?: ''));
    if ($alertWebhook !== '' && stripos($alertWebhook, 'https://') === 0 && function_exists('curl_init')) {
        $chAlert = curl_init($alertWebhook);
        if ($chAlert !== false) {
            curl_setopt_array($chAlert, [
                CURLOPT_POST           => true,
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT        => 6,
                CURLOPT_HTTPHEADER     => ['Content-Type: application/json'],
                CURLOPT_POSTFIELDS     => (string) json_encode([
                    'text' => "[IraqYar Dead-Man Alert] rates.json stale for {$ageHours}h on " . date('Y-m-d H:i'),
                ], JSON_UNESCAPED_UNICODE),
            ]);
            @curl_exec($chAlert);
            if (PHP_VERSION_ID < 80000) {
                curl_close($chAlert);
            }
        }
    }
}