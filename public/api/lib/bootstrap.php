<?php
declare(strict_types=1);

/**
 * IraqYar (emam.my) — Hardened PHP 8.1+ API Bootstrap
 * Compatible with DirectAdmin shared hosting (Apache & LiteSpeed), zero Composer dependencies.
 */

if (!defined('IRAQYAR_APP')) {
    http_response_code(403);
    header('Content-Type: application/json; charset=utf-8');
    echo '{"ok":false,"error":"دسترسی مستقیم مجاز نیست."}';
    exit;
}

// Never display PHP internals or stack traces to clients
ini_set('display_errors', '0');
ini_set('html_errors', '0');
error_reporting(E_ALL);

/**
 * Loads configuration from environment variables and/or external private config file outside public_html.
 *
 * @return array<string, mixed>
 */
function iraqyar_config(): array
{
    static $config = null;
    if (is_array($config)) {
        return $config;
    }

    $apiDir = dirname(__DIR__);         // .../public_html/api
    $publicHtmlDir = dirname($apiDir);  // .../public_html

    $defaults = [
        'gemini_api_key' => '',
        'gemini_model' => 'gemini-2.5-flash',
        'gemini_fallback_model' => 'gemini-helium',
        'gemini_api_mode' => 'auto', // 'auto' | 'generate_content' | 'interactions'
        'gemini_timeout_sec' => 35,
        'gold_cache_ttl' => 14400,          // 4 hours freshness reference for rates
        'flight_cache_ttl' => 14400,        // 4 hours direct charter cache (0 AI calls)
        'rates_stale_after_sec' => 64800,   // 18 hours before rates are flagged stale
        'flight_stale_after_sec' => 43200,  // 12 hours before flights are flagged stale
        'max_stale_ttl' => 259200,          // 72 hours stale fallback on upstream outage
        'force_refresh_cooldown' => 120,    // seconds between global manual flight refreshes
        'rates_refresh_cooldown' => 180,    // seconds between global manual TGJU refreshes
        'quota_hourly_limit' => 6,          // max live Gemini API calls/hour globally (unused by rates/flights)
        'quota_daily_limit' => 20,          // max live Gemini API calls/day globally (unused by rates/flights)
        'rate_limit_ai_window' => 600,      // 10 minutes
        'rate_limit_ai_max' => 30,          // max requests per IP per 10 min
        'rate_limit_force_max' => 4,        // max manual refreshes per IP per 10 min
        'rate_limit_stats_window' => 60,    // 1 minute
        'rate_limit_stats_max' => 45,       // max click events per IP per minute
        'allowed_hosts' => ['emam.my', 'www.emam.my'],
        'trust_cloudflare_ip' => true,
        'cron_token' => '',
        'storage_dir' => '',
        '_config_source' => 'missing',
    ];

    $loaded = [];
    $configSource = 'missing';

    // Candidate private config locations (outside public_html first!)
    $candidates = [
        [dirname($publicHtmlDir, 1) . '/iraqyar-private/config.php', 'external_private'],
        [dirname($publicHtmlDir, 2) . '/iraqyar-private/config.php', 'external_private'],
        [dirname($publicHtmlDir, 3) . '/iraqyar-private/config.php', 'external_private'],
        [$apiDir . '/_private/config.php', 'local_private'],
    ];

    foreach ($candidates as [$path, $sourceLabel]) {
        if (@is_file($path) && @is_readable($path)) {
            $data = require $path;
            if (is_array($data)) {
                $loaded = $data;
                $configSource = $sourceLabel;
                break;
            }
        }
    }

    $merged = array_merge($defaults, $loaded);

    // Environment variables always override file config if set
    $envKey = trim((string) (getenv('GEMINI_API_KEY') ?: ($_SERVER['GEMINI_API_KEY'] ?? '')));
    if ($envKey !== '') {
        $merged['gemini_api_key'] = $envKey;
        $configSource = $configSource === 'missing' ? 'env' : $configSource . '+env';
    }

    $envModel = trim((string) (getenv('GEMINI_MODEL') ?: ($_SERVER['GEMINI_MODEL'] ?? '')));
    if ($envModel !== '') {
        $merged['gemini_model'] = $envModel;
    }

    $envCron = trim((string) (getenv('IRAQYAR_CRON_TOKEN') ?: ($_SERVER['IRAQYAR_CRON_TOKEN'] ?? '')));
    if ($envCron !== '') {
        $merged['cron_token'] = $envCron;
    }

    // Validate model name characters strictly to prevent URL path injection
    foreach (['gemini_model', 'gemini_fallback_model'] as $modelField) {
        $m = trim((string) ($merged[$modelField] ?? ''));
        if ($m === '' || !preg_match('/^[a-zA-Z0-9._-]{3,64}$/', $m)) {
            $merged[$modelField] = $defaults[$modelField];
        }
    }

    // Determine writable private storage directory (prefer outside public_html)
    $storageCandidates = [];
    if (is_string($merged['storage_dir']) && trim($merged['storage_dir']) !== '') {
        $storageCandidates[] = rtrim(trim($merged['storage_dir']), '/\\');
    }
    $externalPrivateDir = dirname($publicHtmlDir, 1) . '/iraqyar-private';
    if (@is_dir($externalPrivateDir) && @is_writable($externalPrivateDir)) {
        $storageCandidates[] = $externalPrivateDir . '/storage';
    }
    $storageCandidates[] = $apiDir . '/storage';

    $chosenStorage = $apiDir . '/storage';
    foreach ($storageCandidates as $dir) {
        if (!@is_dir($dir)) {
            @mkdir($dir, 0750, true);
        }
        if (@is_dir($dir) && @is_writable($dir)) {
            $chosenStorage = $dir;
            break;
        }
    }

    $merged['storage_dir'] = $chosenStorage;
    $merged['_config_source'] = $configSource;
    $merged['_public_html_dir'] = $publicHtmlDir;

    $config = $merged;
    return $config;
}

/**
 * Sends a clean JSON response with security headers and terminates execution.
 * Uses void return type for full PHP 8.0–8.4 compatibility.
 *
 * @param array<string, mixed> $payload
 * @param array<string, string> $extraHeaders
 */
function iraqyar_json_response(int $status, array $payload, array $extraHeaders = []): void
{
    if (!headers_sent()) {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
        header('Pragma: no-cache');
        header('Vary: Origin');
        foreach ($extraHeaders as $k => $v) {
            header($k . ': ' . $v);
        }
    }
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/**
 * Restricts API mutations & cross-origin fetches to allowed hosts (no wildcard CORS),
 * while permitting top-level read-only GET link navigations (e.g., opening /api/health
 * or /api/rates from a chat, bookmark, or uptime monitor that sends an external Referer).
 */
function iraqyar_enforce_same_origin(bool $requireCustomHeaderForMutation = false): void
{
    $cfg = iraqyar_config();
    $allowedHosts = array_map('strtolower', (array) ($cfg['allowed_hosts'] ?? []));
    $currentHost = strtolower((string) ($_SERVER['HTTP_HOST'] ?? ''));
    $currentHostNoPort = preg_replace('/:\d+$/', '', $currentHost) ?? $currentHost;
    if ($currentHostNoPort !== '' && !in_array($currentHostNoPort, $allowedHosts, true)) {
        $allowedHosts[] = $currentHostNoPort;
    }

    $method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
    $isRefreshAction = (($_GET['refresh'] ?? '') === '1');
    $isMutation = ($method !== 'GET' && $method !== 'HEAD' && $method !== 'OPTIONS')
        || $requireCustomHeaderForMutation
        || $isRefreshAction;

    // 1. Always enforce Origin header if present (browsers send Origin on cross-origin CORS fetches and POSTs)
    $origin = trim((string) ($_SERVER['HTTP_ORIGIN'] ?? ''));
    if ($origin !== '') {
        $parsedHost = strtolower((string) (parse_url($origin, PHP_URL_HOST) ?? ''));
        if ($parsedHost === '' || !in_array($parsedHost, $allowedHosts, true)) {
            iraqyar_json_response(403, [
                'ok' => false,
                'error' => 'درخواست از مبدا غیرمجاز مسدود شد.',
            ]);
        }
    }

    // 2. Enforce Referer on state-changing/refresh requests and cross-site subresource embeds,
    //    but allow top-level read-only GET browser navigations (e.g., clicking a link to /api/health).
    $referer = trim((string) ($_SERVER['HTTP_REFERER'] ?? ''));
    $secFetchMode = strtolower(trim((string) ($_SERVER['HTTP_SEC_FETCH_MODE'] ?? '')));
    $isSubresourceFetch = ($secFetchMode !== '' && $secFetchMode !== 'navigate');
    if ($origin === '' && $referer !== '' && ($isMutation || $isSubresourceFetch)) {
        $refHost = strtolower((string) (parse_url($referer, PHP_URL_HOST) ?? ''));
        if ($refHost !== '' && !in_array($refHost, $allowedHosts, true)) {
            iraqyar_json_response(403, [
                'ok' => false,
                'error' => 'ارجاع درخواست از دامنه غیرمجاز مسدود شد.',
            ]);
        }
    }

    if ($method === 'OPTIONS') {
        iraqyar_json_response(204, []);
    }

    if ($requireCustomHeaderForMutation && $method !== 'GET') {
        $xrw = strtolower(trim((string) ($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '')));
        $secFetchSite = strtolower(trim((string) ($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '')));
        if ($xrw !== 'xmlhttprequest' && $secFetchSite !== 'same-origin') {
            iraqyar_json_response(403, [
                'ok' => false,
                'error' => 'هدر امنیتی درخواست نامعتبر است.',
            ]);
        }
    }
}

/**
 * Returns a privacy-preserving hashed client identifier (never stores raw IP addresses).
 */
function iraqyar_client_fingerprint(): string
{
    $cfg = iraqyar_config();
    $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
    if (!empty($cfg['trust_cloudflare_ip'])) {
        $cfIp = trim((string) ($_SERVER['HTTP_CF_CONNECTING_IP'] ?? ''));
        if ($cfIp !== '' && filter_var($cfIp, FILTER_VALIDATE_IP) !== false) {
            $ip = $cfIp;
        }
    }
    $salt = hash('sha256', (string) ($cfg['_public_html_dir'] ?? __DIR__) . '|iraqyar-v4');
    return substr(hash_hmac('sha256', $ip, $salt), 0, 24);
}

/**
 * Atomic file-backed sliding-window rate limiter per client fingerprint.
 */
function iraqyar_check_rate_limit(string $bucket, int $maxRequests, int $windowSeconds): void
{
    $cfg = iraqyar_config();
    $safeBucket = preg_replace('/[^a-zA-Z0-9_-]/', '_', $bucket) ?? 'default';
    $file = rtrim((string) $cfg['storage_dir'], '/\\') . '/rl_' . $safeBucket . '.json';
    $fp = @fopen($file, 'c+');
    if ($fp === false) {
        return;
    }

    $now = time();
    $clientId = iraqyar_client_fingerprint();
    $retryAfter = 0;
    $blocked = false;

    if (@flock($fp, LOCK_EX)) {
        $raw = stream_get_contents($fp);
        $data = is_string($raw) && $raw !== '' ? json_decode($raw, true) : [];
        if (!is_array($data)) {
            $data = [];
        }

        // Prune expired buckets to keep file compact
        foreach ($data as $cid => $timestamps) {
            if (!is_array($timestamps)) {
                unset($data[$cid]);
                continue;
            }
            $fresh = array_values(array_filter(
                $timestamps,
                static fn ($ts): bool => is_int($ts) && ($now - $ts) < $windowSeconds
            ));
            if ($fresh === []) {
                unset($data[$cid]);
            } else {
                $data[$cid] = $fresh;
            }
        }

        $hits = $data[$clientId] ?? [];
        if (count($hits) >= $maxRequests) {
            $blocked = true;
            $oldest = (int) min($hits);
            $retryAfter = max(1, $windowSeconds - ($now - $oldest));
        } else {
            $hits[] = $now;
            $data[$clientId] = $hits;
        }

        // Cap total tracked clients to prevent storage bloat under flood
        if (count($data) > 2000) {
            $data = array_slice($data, -1000, null, true);
        }

        ftruncate($fp, 0);
        rewind($fp);
        fwrite($fp, (string) json_encode($data));
        fflush($fp);
        flock($fp, LOCK_UN);
    }
    fclose($fp);

    if ($blocked) {
        iraqyar_json_response(
            429,
            [
                'ok' => false,
                'error' => 'تعداد درخواست‌های شما بیش از حد مجاز است. لطفاً کمی بعد دوباره تلاش کنید.',
                'retryAfterSec' => $retryAfter,
            ],
            ['Retry-After' => (string) $retryAfter]
        );
    }
}

/**
 * Checks and increments global hourly/daily Gemini API call budget.
 *
 * @return array{allowed: bool, remainingHour: int, remainingDay: int}
 */
function iraqyar_consume_ai_quota(bool $consume = true): array
{
    $cfg = iraqyar_config();
    $hourlyLimit = max(1, (int) ($cfg['quota_hourly_limit'] ?? 30));
    $dailyLimit = max(1, (int) ($cfg['quota_daily_limit'] ?? 180));
    $file = rtrim((string) $cfg['storage_dir'], '/\\') . '/ai_quota.json';

    $fp = @fopen($file, 'c+');
    if ($fp === false) {
        return ['allowed' => true, 'remainingHour' => $hourlyLimit, 'remainingDay' => $dailyLimit];
    }

    $hourKey = gmdate('Y-m-d-H');
    $dayKey = gmdate('Y-m-d');
    $allowed = true;
    $remHour = $hourlyLimit;
    $remDay = $dailyLimit;

    if (@flock($fp, LOCK_EX)) {
        $raw = stream_get_contents($fp);
        $state = is_string($raw) && $raw !== '' ? json_decode($raw, true) : [];
        if (!is_array($state)) {
            $state = [];
        }

        $hourCount = (int) (($state['hourKey'] ?? '') === $hourKey ? ($state['hourCount'] ?? 0) : 0);
        $dayCount = (int) (($state['dayKey'] ?? '') === $dayKey ? ($state['dayCount'] ?? 0) : 0);

        if ($hourCount >= $hourlyLimit || $dayCount >= $dailyLimit) {
            $allowed = false;
        } elseif ($consume) {
            $hourCount++;
            $dayCount++;
            $state = [
                'hourKey' => $hourKey,
                'hourCount' => $hourCount,
                'dayKey' => $dayKey,
                'dayCount' => $dayCount,
                'updatedAt' => gmdate('c'),
            ];
            ftruncate($fp, 0);
            rewind($fp);
            fwrite($fp, (string) json_encode($state));
            fflush($fp);
        }

        $remHour = max(0, $hourlyLimit - $hourCount);
        $remDay = max(0, $dailyLimit - $dayCount);
        flock($fp, LOCK_UN);
    }
    fclose($fp);

    return [
        'allowed' => $allowed,
        'remainingHour' => $remHour,
        'remainingDay' => $remDay,
    ];
}

/**
 * Validates and decodes a size-limited JSON request body.
 *
 * @return array<string, mixed>|null
 */
function iraqyar_read_json_body(int $maxBytes = 4096): ?array
{
    $raw = file_get_contents('php://input', false, null, 0, $maxBytes + 1);
    if (!is_string($raw) || $raw === '' || strlen($raw) > $maxBytes) {
        return null;
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : null;
}

/**
 * Strict safe HTTP(S) URL validator (blocks javascript:, data:, private/loopback targets).
 */
function iraqyar_is_safe_public_url(mixed $url): bool
{
    if (!is_string($url)) {
        return false;
    }
    $trimmed = trim($url);
    if ($trimmed === '' || strlen($trimmed) > 500) {
        return false;
    }
    $parts = parse_url($trimmed);
    if (!is_array($parts)) {
        return false;
    }
    $scheme = strtolower((string) ($parts['scheme'] ?? ''));
    $host = strtolower((string) ($parts['host'] ?? ''));
    if (($scheme !== 'https' && $scheme !== 'http') || $host === '') {
        return false;
    }
    if (in_array($host, ['localhost', '127.0.0.1', '::1', '0.0.0.0'], true)) {
        return false;
    }
    if (filter_var($host, FILTER_VALIDATE_IP) !== false) {
        if (filter_var($host, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) === false) {
            return false;
        }
    }
    return true;
}

/**
 * Enforces an explicit HTTPS allowlist for server-side outbound data fetches.
 */
function iraqyar_is_allowed_upstream_url(string $url): bool
{
    if (!iraqyar_is_safe_public_url($url)) {
        return false;
    }
    $parts = parse_url($url);
    if (!is_array($parts)) {
        return false;
    }
    $scheme = strtolower((string) ($parts['scheme'] ?? ''));
    $host = strtolower((string) ($parts['host'] ?? ''));
    if ($scheme !== 'https' || $host === '') {
        return false;
    }
    $allowedHosts = [
        'call.tgju.org',
        'call1.tgju.org',
        'www.tgju.org',
        'tgju.org',
        'shafaq.com',
        'www.shafaq.com',
        'cbi.iq',
        'www.cbi.iq',
        'open.er-api.com',
        'api.open-meteo.com',
        'air-quality-api.open-meteo.com',
        'www.charter724.com',
        'charter724.com',
        'kish4.ir',
        'www.kish4.ir',
        'kishzoom.com',
        'www.kishzoom.com',
        'kishzoom.net',
        'www.kishzoom.net',
        'www.pateh.com',
        'pateh.com',
        'api.pateh.com',
        'respina24.ir',
        'www.respina24.ir',
        'flight.atighgasht.com',
        'safarmarket.com',
        'www.safarmarket.com',
        'generativelanguage.googleapis.com',
    ];
    return in_array($host, $allowedHosts, true);
}

/**
 * Converts a string/number into a positive float or null.
 */
function iraqyar_to_positive_number(mixed $val): ?float
{
    if (is_int($val) || is_float($val)) {
        return (is_finite((float) $val) && (float) $val > 0) ? (float) $val : null;
    }
    if (is_string($val)) {
        $persian = ['۰','۱','۲','۳','۴','۵','۶','۷','۸','۹','٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
        $latin   = ['0','1','2','3','4','5','6','7','8','9','0','1','2','3','4','5','6','7','8','9'];
        $norm = str_replace($persian, $latin, $val);
        $cleaned = preg_replace('/[^\d.]/', '', $norm) ?? '';
        if ($cleaned !== '' && is_numeric($cleaned)) {
            $n = (float) $cleaned;
            if (is_finite($n) && $n > 0) {
                return $n;
            }
        }
    }
    return null;
}

/**
 * Verifies optional cron/admin secret token for CLI, scheduled jobs, or protected health diagnostics.
 */
function iraqyar_is_authorized_cron(): bool
{
    if (PHP_SAPI === 'cli') {
        return true;
    }
    $cfg = iraqyar_config();
    $expected = trim((string) ($cfg['cron_token'] ?? ''));
    if ($expected === '' || strlen($expected) < 16) {
        return false;
    }
    $provided = trim((string) (
        $_SERVER['HTTP_X_ADMIN_TOKEN']
        ?? ($_SERVER['HTTP_X_CRON_TOKEN'] ?? '')
    ));
    return $provided !== '' && hash_equals($expected, $provided);
}
