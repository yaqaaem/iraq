<?php
declare(strict_types=1);

/**
 * GET /api/rates-history?days=30
 * Serves up to 180 daily FX & Gold historical snapshots from private SQLite/JSON storage.
 */

define('IRAQYAR_APP', true);
require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/rates_store.php';

if (PHP_SAPI !== 'cli') {
    $method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
    if ($method !== 'GET' && $method !== 'OPTIONS') {
        iraqyar_json_response(405, ['ok' => false, 'error' => 'متد درخواست مجاز نیست.']);
    }
    iraqyar_enforce_same_origin(false);
    iraqyar_check_rate_limit('rates_history', 60, 60);
}

$daysRaw = isset($_GET['days']) ? (int) $_GET['days'] : 30;
$days = max(1, min(180, $daysRaw));
$points = iraqyar_read_rate_history($days);

iraqyar_json_response(200, [
    'ok' => true,
    'days' => $days,
    'count' => count($points),
    'points' => $points,
    'serverTimeUtc' => gmdate('c'),
]);
