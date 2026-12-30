<?php
declare(strict_types=1);

/**
 * GET /api/stats/popular
 * Returns top tools ranked by click count.
 */

define('IRAQYAR_APP', true);
require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/stats_store.php';

$method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
if ($method !== 'GET' && $method !== 'OPTIONS') {
    iraqyar_json_response(405, ['ok' => false, 'error' => 'متد درخواست مجاز نیست.']);
}

iraqyar_enforce_same_origin(false);
iraqyar_check_rate_limit('stats_popular', 60, 60);

$items = iraqyar_stats_popular(100);
iraqyar_json_response(200, [
    'ok' => true,
    'items' => $items,
]);
