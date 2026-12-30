<?php
declare(strict_types=1);

/**
 * POST /api/stats/click
 * Records a validated tool/section click into SQLite (or atomic JSON fallback).
 */

define('IRAQYAR_APP', true);
require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/stats_store.php';

$method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
if ($method === 'OPTIONS') {
    iraqyar_enforce_same_origin(false);
    iraqyar_json_response(204, []);
}
if ($method !== 'POST') {
    iraqyar_json_response(405, ['ok' => false, 'error' => 'فقط درخواست POST مجاز است.']);
}

iraqyar_enforce_same_origin(true);

$cfg = iraqyar_config();
iraqyar_check_rate_limit(
    'stats_click',
    (int) ($cfg['rate_limit_stats_max'] ?? 45),
    (int) ($cfg['rate_limit_stats_window'] ?? 60)
);

$body = iraqyar_read_json_body(2048);
$rawId = is_array($body) && is_string($body['toolId'] ?? null) ? trim($body['toolId']) : '';

if (!preg_match('/^[a-zA-Z0-9_-]{1,40}$/', $rawId)) {
    iraqyar_json_response(400, ['ok' => false, 'error' => 'invalid_tool_id']);
}

$result = iraqyar_stats_record_click($rawId);
iraqyar_json_response(200, [
    'ok' => true,
    'toolId' => $rawId,
    'clicks' => $result['clicks'],
    'throttled' => $result['throttled'],
]);
