<?php
declare(strict_types=1);

/**
 * GET /api/health
 * Safe DirectAdmin diagnostics endpoint (exposes only non-sensitive status booleans, never secrets or paths).
 */

define('IRAQYAR_APP', true);
require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/cache.php';

$method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
if ($method !== 'GET' && $method !== 'OPTIONS') {
    iraqyar_json_response(405, ['ok' => false, 'error' => 'متد درخواست مجاز نیست.']);
}

iraqyar_enforce_same_origin(false);
iraqyar_check_rate_limit('health', 30, 60);

$cfg = iraqyar_config();
$now = time();

$goldEnv = iraqyar_cache_read('gold_live');
$flightEnv = iraqyar_cache_read('flight_deals');
$quota = iraqyar_consume_ai_quota(false);
$ratesPath = rtrim((string) ($cfg['_public_html_dir'] ?? ''), '/\\') . '/data/rates.json';
$sqliteAvailable = class_exists('PDO') && in_array('sqlite', PDO::getAvailableDrivers(), true);

iraqyar_json_response(200, [
    'ok' => true,
    'runtime' => 'php',
    'phpVersion' => PHP_MAJOR_VERSION . '.' . PHP_MINOR_VERSION,
    'curlEnabled' => function_exists('curl_init'),
    'jsonEnabled' => function_exists('json_encode'),
    'sqliteEnabled' => $sqliteAvailable,
    'storageWritable' => @is_writable((string) $cfg['storage_dir']),
    'geminiKeyConfigured' => trim((string) ($cfg['gemini_api_key'] ?? '')) !== '',
    'configSource' => (string) ($cfg['_config_source'] ?? 'missing'),
    'geminiModel' => (string) ($cfg['gemini_model'] ?? 'gemini-2.5-flash'),
    'ratesJsonPresent' => @is_file($ratesPath),
    'goldCache' => is_array($goldEnv)
        ? ($now < (int) ($goldEnv['expiresAt'] ?? 0) ? 'fresh' : 'stale_available')
        : 'empty',
    'flightCache' => is_array($flightEnv)
        ? ($now < (int) ($flightEnv['expiresAt'] ?? 0) ? 'fresh' : 'stale_available')
        : 'empty',
    'quotaRemainingHour' => $quota['remainingHour'],
    'quotaRemainingDay' => $quota['remainingDay'],
    'serverTimeUtc' => gmdate('c'),
]);
