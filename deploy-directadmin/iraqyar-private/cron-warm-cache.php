<?php
declare(strict_types=1);

/**
 * اسکریپت اختیاری Cron Job برای گرم نگه داشتن کش طلا و بلیط در DirectAdmin
 * (کاملاً بدون نیاز به exec/shell_exec؛ سازگار با هاست‌هایی که توابع اجرایی PHP را بسته‌اند)
 * --------------------------------------------------------------------------
 * روش ۱ (ساده‌ترین — بدون نیاز به cron_token، دو دستور مستقیم در DirectAdmin Cron Jobs):
 *   php -q /home/USERNAME/domains/emam.my/public_html/api/gold-live.php >/dev/null 2>&1
 *   php -q /home/USERNAME/domains/emam.my/public_html/api/flight-deals.php >/dev/null 2>&1
 *
 * روش ۲ (تک‌دستور از طریق همین فایل با تنظیم 'cron_token' در config.php):
 *   php -q /home/USERNAME/domains/emam.my/iraqyar-private/cron-warm-cache.php >/dev/null 2>&1
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('CLI only');
}

define('IRAQYAR_APP', true);

$configPath = __DIR__ . '/config.php';
if (!is_file($configPath) || !is_readable($configPath)) {
    fwrite(STDERR, "[cron-warm-cache] config.php not found in " . __DIR__ . "\n");
    exit(1);
}

$cfg = require $configPath;
if (!is_array($cfg)) {
    fwrite(STDERR, "[cron-warm-cache] Invalid config.php\n");
    exit(1);
}

$token = trim((string) ($cfg['cron_token'] ?? ''));
if (strlen($token) < 16) {
    fwrite(STDERR, "[cron-warm-cache] Set a 24+ char cron_token in config.php OR run gold-live.php and flight-deals.php directly via php -q.\n");
    exit(1);
}

if (!function_exists('curl_init')) {
    fwrite(STDERR, "[cron-warm-cache] PHP cURL extension is required.\n");
    exit(1);
}

$baseUrl = 'https://emam.my';
$targets = [
    'gold-live' => $baseUrl . '/api/gold-live?refresh=1',
    'flight-deals' => $baseUrl . '/api/flight-deals?refresh=1',
];

foreach ($targets as $name => $url) {
    $ch = curl_init($url);
    if ($ch === false) {
        fwrite(STDERR, "[cron-warm-cache] curl_init failed for {$name}\n");
        continue;
    }
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 45,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_HTTPHEADER => [
            'X-Cron-Token: ' . $token,
            'Origin: ' . $baseUrl,
            'User-Agent: IraqYar-Cron-Warmer/4.1',
        ],
    ]);
    $raw = curl_exec($ch);
    $http = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    $decoded = is_string($raw) ? json_decode($raw, true) : null;
    $ok = is_array($decoded) && !empty($decoded['ok']);
    echo sprintf(
        "[%s] %s => %s (http=%d)\n",
        gmdate('Y-m-d H:i:s'),
        $name,
        $ok ? 'OK' : 'FAIL',
        $http
    );
}
