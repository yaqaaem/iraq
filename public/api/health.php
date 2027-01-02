<?php
declare(strict_types=1);

/**
 * GET /api/health
 * Unified, hardened operational health endpoint (v5.0.1 / Schema v3).
 *
 * - Public response exposes ONLY safe operational status (version, storage writability,
 *   unified rates freshness + Iraq parallel & CBI summary, flight cache status using canonical
 *   key 'flight_deals_direct', and weather cache status). Never leaks secrets, Gemini config,
 *   quotas, PHP versions, or private filesystem paths.
 * - Authenticated Admin/CLI calls (X-Admin-Token / X-Cron-Token / CLI) receive extra
 *   non-secret diagnostics (PHP minor version, extensions, schema version, last flight log line).
 */

define('IRAQYAR_APP', true);
require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/cache.php';
require_once __DIR__ . '/lib/rates_store.php';

if (PHP_SAPI !== 'cli') {
    $method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
    if ($method !== 'GET' && $method !== 'OPTIONS') {
        iraqyar_json_response(405, ['ok' => false, 'error' => 'متد درخواست مجاز نیست.']);
    }
    iraqyar_enforce_same_origin(false);
    iraqyar_check_rate_limit('health', 30, 60);
}

$cfg = iraqyar_config();
$now = time();
$isAuthorized = iraqyar_is_authorized_cron();

$rates = iraqyar_read_unified_rates();
$flightEnv = iraqyar_cache_read('flight_deals_direct');
$weatherEnv = iraqyar_cache_read('weather_aqi_najaf');

$flightStaleSec = max(3600, (int) ($cfg['flight_stale_after_sec'] ?? 43200));
$flightStatus = 'empty';
$flightFetchedAt = null;
$flightAgeMin = null;
$flightPriced = 0;
$flightTotal = 4;

if (is_array($flightEnv) && is_array($flightEnv['payload'] ?? null)) {
    $fPayload = $flightEnv['payload'];
    $flightFetchedAt = is_string($fPayload['fetchedAt'] ?? null) ? $fPayload['fetchedAt'] : null;
    $fTs = $flightFetchedAt !== null ? strtotime($flightFetchedAt) : false;
    $fAgeSec = ($fTs !== false && $fTs > 0) ? max(0, $now - $fTs) : null;
    $flightAgeMin = $fAgeSec !== null ? (int) floor($fAgeSec / 60) : null;

    if ($now < (int) ($flightEnv['expiresAt'] ?? 0)) {
        $flightStatus = 'fresh';
    } elseif ($fAgeSec !== null && $fAgeSec <= $flightStaleSec) {
        $flightStatus = 'aging';
    } else {
        $flightStatus = 'stale_available';
    }

    if (is_array($fPayload['deals'] ?? null)) {
        $flightTotal = count($fPayload['deals']);
        foreach ($fPayload['deals'] as $d) {
            if (is_array($d) && isset($d['foundPriceToman']) && is_numeric($d['foundPriceToman']) && (float) $d['foundPriceToman'] > 0) {
                $flightPriced++;
            }
        }
    }
}

$weatherStatus = 'empty';
if (is_array($weatherEnv)) {
    $weatherStatus = $now < (int) ($weatherEnv['expiresAt'] ?? 0) ? 'fresh' : 'stale_available';
}

$pairs = (is_array($rates) && is_array($rates['pairs'] ?? null)) ? $rates['pairs'] : [];
$parallelPair = is_array($pairs['usd_iqd_parallel'] ?? null) ? $pairs['usd_iqd_parallel'] : null;
$cbiPair = is_array($pairs['usd_iqd_official'] ?? null) ? $pairs['usd_iqd_official'] : null;

$ratesSummary = [
    'available' => is_array($rates),
    'isSeedFallback' => is_array($rates) ? (bool) ($rates['isSeedFallback'] ?? false) : true,
    'freshness' => is_array($rates) ? (string) ($rates['freshness'] ?? 'stale') : 'missing',
    'stale' => is_array($rates) ? (bool) ($rates['stale'] ?? true) : true,
    'hasGold' => is_array($rates) ? (bool) ($rates['hasGold'] ?? false) : false,
    'updatedAtJalali' => is_array($rates) ? (string) ($rates['updatedAt'] ?? '') : '',
    'updatedAtTime' => is_array($rates) ? (string) ($rates['updatedAtTime'] ?? '') : '',
    'fetchedAtUtc' => is_array($rates) ? ($rates['fetchedAtUtc'] ?? null) : null,
    'ageMinutes' => is_array($rates) ? ($rates['ageMinutes'] ?? null) : null,
    'iraqParallel' => [
        'available' => $parallelPair !== null,
        'freshness' => $parallelPair !== null ? (string) ($parallelPair['status'] ?? 'stale') : 'missing',
        'stale' => $parallelPair !== null ? (bool) ($parallelPair['stale'] ?? true) : true,
        'per100Usd' => $parallelPair !== null ? ($parallelPair['per100'] ?? null) : null,
        'fetchedAtUtc' => $parallelPair !== null ? ($parallelPair['fetchedAtUtc'] ?? null) : null,
    ],
    'cbiOfficial' => [
        'available' => $cbiPair !== null,
        'ratePerUsd' => $cbiPair !== null ? ($cbiPair['rate'] ?? null) : null,
    ],
];

$response = [
    'ok' => true,
    'version' => '7.2.0',
    'runtime' => 'php',
    'storageWritable' => @is_writable((string) $cfg['storage_dir']),
    'rates' => $ratesSummary,
    'goldFeed' => $ratesSummary['hasGold']
        ? ($ratesSummary['isSeedFallback'] ? 'seed_fallback' : $ratesSummary['freshness'])
        : 'missing',
    'flights' => [
        'status' => $flightStatus,
        'fetchedAtUtc' => $flightFetchedAt,
        'ageMinutes' => $flightAgeMin,
        'pricedRoutes' => $flightPriced,
        'totalRoutes' => $flightTotal,
        'activeProvidersCount' => is_array($flightEnv['payload']['activeProviders'] ?? null)
            ? count($flightEnv['payload']['activeProviders'])
            : 0,
    ],
    'weather' => [
        'status' => $weatherStatus,
    ],
    'serverTimeUtc' => gmdate('c'),
];

if ($isAuthorized) {
    $sqliteAvailable = class_exists('PDO') && in_array('sqlite', PDO::getAvailableDrivers(), true);
    $lastFlightLog = null;
    $flightLogPath = rtrim((string) $cfg['storage_dir'], '/\\') . '/flight-deals.log';
    if (@is_file($flightLogPath) && @is_readable($flightLogPath)) {
        $lines = @file($flightLogPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        if (is_array($lines) && !empty($lines)) {
            $lastFlightLog = (string) end($lines);
        }
    }
    $historyCount = count(iraqyar_read_rate_history(30));

    $response['diagnostics'] = [
        'phpVersion' => PHP_MAJOR_VERSION . '.' . PHP_MINOR_VERSION,
        'curlEnabled' => function_exists('curl_init'),
        'jsonEnabled' => function_exists('json_encode'),
        'sqliteEnabled' => $sqliteAvailable,
        'configLoaded' => (($cfg['_config_source'] ?? 'missing') !== 'missing'),
        'ratesSchemaVersion' => is_array($rates) ? (int) ($rates['schemaVersion'] ?? 1) : 0,
        'ratesSource' => is_array($rates) ? (string) ($rates['source'] ?? '') : '',
        'pairsCount' => count($pairs),
        'historyPoints30d' => $historyCount,
        'lastFlightLog' => $lastFlightLog,
    ];
}

iraqyar_json_response(200, $response);
