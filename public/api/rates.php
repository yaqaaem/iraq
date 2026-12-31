<?php
declare(strict_types=1);

/**
 * GET /api/rates
 * Unified zero-AI currency & gold rates endpoint (v5.0.1).
 *
 * - Default GET: reads the single source of truth (/public_html/data/rates.json,
 *   or seed fallback if live file is not created yet) with strict timestamp separation.
 * - Optional ?refresh=1: triggers a rate-limited, single-flight direct TGJU fetch
 *   and atomically updates /public_html/data/rates.json (zero Gemini quota).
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
}

$cfg = iraqyar_config();
$isCron = iraqyar_is_authorized_cron();
$force = (($_GET['refresh'] ?? '') === '1') || (PHP_SAPI === 'cli');

if (!$isCron) {
    iraqyar_check_rate_limit(
        'rates_read',
        60,
        (int) ($cfg['rate_limit_ai_window'] ?? 600)
    );
    if ($force) {
        iraqyar_check_rate_limit(
            'rates_refresh',
            (int) ($cfg['rate_limit_force_max'] ?? 4),
            (int) ($cfg['rate_limit_ai_window'] ?? 600)
        );
    }
}

$refreshed = false;
$cooldownRemainingSec = 0;
$refreshErrorFa = null;

if ($force) {
    $res = iraqyar_refresh_rates_live($isCron);
    $refreshed = (bool) ($res['refreshed'] ?? false);
    $cooldownRemainingSec = (int) ($res['cooldownRemainingSec'] ?? 0);
    if (empty($res['ok']) && !empty($res['error'])) {
        $refreshErrorFa = (string) $res['error'];
    }
    $rates = is_array($res['rates'] ?? null) ? $res['rates'] : iraqyar_read_unified_rates();
} else {
    $rates = iraqyar_read_unified_rates();
}

if (!is_array($rates)) {
    iraqyar_json_response(503, [
        'ok' => false,
        'error' => $refreshErrorFa ?? 'فایل نرخ ارز و طلا در دسترس نیست. لطفاً کرون‌جاب نرخ‌ها را اجرا کنید.',
    ]);
}

iraqyar_json_response(200, array_merge($rates, [
    'ok' => true,
    'rates' => $rates,
    'refreshed' => $refreshed,
    'cooldownRemainingSec' => $cooldownRemainingSec,
    'refreshErrorFa' => $refreshErrorFa,
    'cached' => !$refreshed,
    'stale' => (bool) ($rates['stale'] ?? true),
    'freshness' => (string) ($rates['freshness'] ?? 'stale'),
    'servedAt' => (string) ($rates['servedAtUtc'] ?? gmdate('c')),
]));
