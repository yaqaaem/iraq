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

// --- تنظیمات اصلی ---
// مسیر فایل جیسون سه‌نرخی برای سایت emam.my (والعراق):
$targetFile = '/home/miuiraqn/domains/emam.my/public_html/data/rates.json';

// اختیاری: اگر می‌خواهید با همین یک کرون‌جاب، فایل تک‌نرخی قدیمی زائر روی mohsenzadeh.ir هم هم‌زمان به‌روز شود،
// خط دوم را از کامنت خارج کنید (در این صورت دیگر نیازی به اجرای کرون جداگانه قبلی نخواهد بود):
$syncLegacyZaerFile = null;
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
$unknownArgs = [];
foreach (array_slice($argv ?? [], 1) as $arg) {
    if ($arg === '--force') {
        $forceUpdate = true;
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

        return [
            'rates'  => $rates,
            'extras' => $extras,
            'source' => $label,
        ];
    }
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
if ($syncLegacyPath !== null) {
    if (!validateTargetPath($syncLegacyPath, $logFile)) {
        exit(1);
    }
    if (isSameTargetFile($targetFile, $syncLegacyPath)) {
        writeLog($logFile, 'ERROR [config]: syncLegacyZaerFile must not point to the same file as targetFile.');
        exit(1);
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

// محاسبه برآورد طلای ۲۱ عیار عراق بر اساس اونس جهانی و نسبت دلار به دینار (بدون نیاز به API اضافه)
$iraqGold21kGramEstimatedIqd    = null;
$iraqGold21kMithqalEstimatedIqd = null;
if (isset($normalizedExtras['ons'], $normalizedRates['usd'], $normalizedRates['iqd'])) {
    $iqdPerUsdForGold = (float) $normalizedRates['usd'] / (float) $normalizedRates['iqd'];
    if (is_finite($iqdPerUsdForGold) && $iqdPerUsdForGold > 0.0) {
        $usdPerGram21k = ((float) $normalizedExtras['ons'] / TROY_OUNCE_GRAMS) * (21.0 / 24.0);
        $rawGramIqd    = $usdPerGram21k * $iqdPerUsdForGold;
        if (is_finite($rawGramIqd) && $rawGramIqd > 10000.0 && $rawGramIqd < 1000000.0) {
            $iraqGold21kGramEstimatedIqd    = (int) (round($rawGramIqd / 250.0) * 250);
            $iraqGold21kMithqalEstimatedIqd = (int) (round(($rawGramIqd * IRAQI_MITHQAL_GRAMS) / 1000.0) * 1000);
        }
    }
}

// --- ساخت و مقایسه محتوای جدید (سازگار ۱۰۰٪ با ساختار قبلی + فیلدهای جدید طلا و سکه) ---
[$gy, $gm, $gd] = array_map('intval', explode('-', date('Y-n-j')));
$jalaliToday    = gregorianToJalali($gy, $gm, $gd);
$tehranTime     = date('H:i');

$payload = [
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
$payload['updatedAt']     = $jalaliToday;
$payload['updatedAtTime'] = $tehranTime;
$payload['goldSource']    = stripos($source, 'navasan') !== false ? 'Navasan' : 'TGJU';
$payload['note']          = $noteText;

$summaryParts = [
    'IQD=' . formatRateValue($normalizedRates['iqd'], $currencies['iqd']['decimals']),
    'USD=' . formatRateValue($normalizedRates['usd'], $currencies['usd']['decimals']),
    'EUR=' . formatRateValue($normalizedRates['eur'], $currencies['eur']['decimals']),
];
if (isset($normalizedExtras['gold18'])) {
    $summaryParts[] = 'GOLD18=' . formatRateValue($normalizedExtras['gold18'], 0);
}
if (isset($normalizedExtras['mesghal'])) {
    $summaryParts[] = 'MESGHAL=' . formatRateValue($normalizedExtras['mesghal'], 0);
}
if (isset($normalizedExtras['ons'])) {
    $summaryParts[] = 'ONS=' . formatRateValue($normalizedExtras['ons'], 2);
}
$summaryStr = implode(', ', $summaryParts);

$mainUnchanged = false;
if ($existingDecoded !== null && count($existingDecoded) === count($payload)) {
    $allMatch = (
        isSameRateValue($existingDecoded['tomanPerDinar'] ?? null, $payload['tomanPerDinar'], $currencies['iqd']['decimals'])
        && isSameRateValue($existingDecoded['tomanPerDollar'] ?? null, $payload['tomanPerDollar'], $currencies['usd']['decimals'])
        && isSameRateValue($existingDecoded['tomanPerEuro'] ?? null, $payload['tomanPerEuro'], $currencies['eur']['decimals'])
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

// --- هم‌گام‌سازی اختیاری فایل تک‌نرخی قدیمی زائر ---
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
    : '';

if ($mainUpdated || $legacyUpdated) {
    $statusPrefix = $mainUpdated ? 'OK: Updated' : 'OK: Main unchanged, legacy updated';
    writeLog($logFile, sprintf('%s (%s) on %s [source=%s%s]', $statusPrefix, $summaryStr, $jalaliToday, $source, $legacyTag));
} else {
    writeLog($logFile, sprintf('OK: Unchanged (%s) on %s [source=%s%s]', $summaryStr, $jalaliToday, $source, $legacyTag));
}