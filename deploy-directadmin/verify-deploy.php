<?php
declare(strict_types=1);

/**
 * IraqYar v7.0.0 — DirectAdmin Post-Deploy Self-Check Script
 * Run via CLI: php verify-deploy.php
 * Or via HTTPS with X-Admin-Token / X-Cron-Token header matching iraqyar-private/config.php.
 */

define('IRAQYAR_APP', true);

$publicHtmlCandidates = [
    __DIR__ . '/public_html',
    dirname(__DIR__) . '/public_html',
    '/home/miuiraqn/domains/emam.my/public_html',
];
$publicHtml = null;
foreach ($publicHtmlCandidates as $cand) {
    if (is_file($cand . '/api/lib/bootstrap.php')) {
        $publicHtml = $cand;
        break;
    }
}

if ($publicHtml === null) {
    $msg = "ERROR: Could not locate public_html/api/lib/bootstrap.php\n";
    if (PHP_SAPI === 'cli') {
        fwrite(STDERR, $msg);
        exit(1);
    }
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['ok' => false, 'error' => trim($msg)], JSON_UNESCAPED_UNICODE);
    exit;
}

require_once $publicHtml . '/api/lib/bootstrap.php';
require_once $publicHtml . '/api/lib/rates_store.php';

if (!iraqyar_is_authorized_cron()) {
    iraqyar_json_response(403, ['ok' => false, 'error' => 'دسترسی غیرمجاز. این اسکریپت فقط از طریق CLI یا توکن مدیر قابل اجراست.']);
}

$cfg = iraqyar_config();
$rates = iraqyar_read_unified_rates();
$history = iraqyar_read_rate_history(30);

$checks = [
    'php_version_ok' => version_compare(PHP_VERSION, '8.0.0', '>='),
    'ext_curl' => extension_loaded('curl'),
    'ext_json' => extension_loaded('json'),
    'ext_mbstring' => extension_loaded('mbstring'),
    'ext_pdo_sqlite' => class_exists('PDO') && in_array('sqlite', PDO::getAvailableDrivers(), true),
    'storage_writable' => is_dir((string) $cfg['storage_dir']) && is_writable((string) $cfg['storage_dir']),
    'htaccess_present' => is_file($publicHtml . '/.htaccess'),
    'rates_history_api_present' => is_file($publicHtml . '/api/rates-history.php'),
    'sitemap_present' => is_file($publicHtml . '/sitemap.xml'),
    'robots_present' => is_file($publicHtml . '/robots.txt'),
    'rates_json_present' => is_file($publicHtml . '/data/rates.json'),
    'rates_fresh_or_aging' => is_array($rates) && empty($rates['stale']) && empty($rates['isSeedFallback']),
    'dossiers_index_present' => is_file($publicHtml . '/data/dossiers-index.json'),
];

$allPassed = !in_array(false, $checks, true);
$report = [
    'ok' => $allPassed,
    'version' => '7.0.0',
    'phpVersion' => PHP_MAJOR_VERSION . '.' . PHP_MINOR_VERSION,
    'checks' => $checks,
    'ratesAgeMinutes' => is_array($rates) ? ($rates['ageMinutes'] ?? null) : null,
    'historyPoints30d' => count($history),
    'checkedAtUtc' => gmdate('c'),
];

if (PHP_SAPI === 'cli') {
    echo json_encode($report, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT) . "\n";
    exit($allPassed ? 0 : 1);
}

iraqyar_json_response($allPassed ? 200 : 503, $report);
