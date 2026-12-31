<?php
declare(strict_types=1);

/**
 * GET /api/gold-live
 * Unified zero-AI Tehran 18K Gold, Mesghal, Emami Coin, Global Ounce & Estimated Iraq 21K Gold (v5.0.1 / Schema v3).
 *
 * Reads exclusively from the single source of truth (/public_html/data/rates.json via rates_store.php).
 * Uses Iraq parallel market USD/IQD (when available) for Iraq 21K gold estimation instead of Toman-pivot distortion.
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
        'gold_read',
        (int) ($cfg['rate_limit_ai_max'] ?? 40),
        (int) ($cfg['rate_limit_ai_window'] ?? 600)
    );
    if ($force) {
        iraqyar_check_rate_limit(
            'gold_force',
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

if (!is_array($rates) || empty($rates['hasGold'])) {
    iraqyar_json_response(503, [
        'ok' => false,
        'error' => $refreshErrorFa ?? 'نرخ طلا در فایل نرخ‌های سرور موجود نیست. لطفاً دکمه «استعلام نرخ جدید» را بزنید یا کرون‌جاب نرخ‌ها را اجرا کنید.',
    ]);
}

$isSeed = !empty($rates['isSeedFallback']);
$stale = !empty($rates['stale']);
$updatedAt = (string) ($rates['updatedAt'] ?? '');
$updatedAtTime = (string) ($rates['updatedAtTime'] ?? '');
$stampText = trim($updatedAt . ($updatedAtTime !== '' ? ' ساعت ' . $updatedAtTime : ''));
$pairs = is_array($rates['pairs'] ?? null) ? $rates['pairs'] : [];
$parallelPair = is_array($pairs['usd_iqd_parallel'] ?? null) ? $pairs['usd_iqd_parallel'] : null;
$cbiPair = is_array($pairs['usd_iqd_official'] ?? null) ? $pairs['usd_iqd_official'] : null;
$estimateBasis = (string) ($rates['iraqGoldEstimateBasis'] ?? 'calculated_from_ounce_and_iran_cross_usd_iqd');

$sources = [
    [
        'url' => 'https://www.tgju.org/',
        'title' => 'شبکه اطلاع‌رسانی طلا و ارز (TGJU)',
    ],
];
if ($parallelPair !== null && !empty($parallelPair['sourceUrl'])) {
    $sources[] = [
        'url' => (string) $parallelPair['sourceUrl'],
        'title' => 'نرخ بازار آزاد دلار عراق (' . (string) ($parallelPair['source'] ?? 'Shafaq') . ')',
    ];
}

if ($isSeed) {
    $summaryFa = (string) ($rates['staleNoticeFa'] ?? 'مقادیر اولیه نمونه نمایش داده می‌شود؛ لطفاً نرخ جدید را استعلام بگیرید.');
} elseif ($stale) {
    $summaryFa = (string) ($rates['staleNoticeFa'] ?? 'این نرخ قدیمی است و نیاز به به‌روزرسانی دارد.');
} else {
    $basisFa = $estimateBasis === 'calculated_from_ounce_and_iraq_parallel_usd_iqd'
        ? 'اونس جهانی و نرخ مستقیم دلار بازار آزاد عراق'
        : 'اونس جهانی و نسبت محاسباتی دلار/دینار';
    $summaryFa = 'نرخ طلای ۱۸ عیار، مثقال و سکه تهران از جدول یکپارچه نرخ‌های عراقیار خوانده شد'
        . ($stampText !== '' ? ' (' . $stampText . ').' : '.')
        . ' نرخ طلای ۲۱ عیار عراق برآورد محاسباتی بدون اجرت بر مبنای ' . $basisFa . ' است.';
}

iraqyar_json_response(200, [
    'ok' => true,
    'iran18kGramToman' => $rates['tehranGold18kToman'],
    'iranMesghalToman' => $rates['tehranGoldMesghalToman'],
    'iranEmamiCoinToman' => $rates['tehranEmamiCoinToman'],
    'globalGoldOunceUsd' => $rates['globalGoldOunceUsd'],
    'iraq21kGramEstimatedIqd' => $rates['iraqGold21kGramEstimatedIqd'],
    'iraq21kMithqalIqd' => $rates['iraqGold21kMithqalEstimatedIqd'],
    'iraq21kMithqalIsEstimated' => true,
    'iraqGoldEstimateBasis' => $estimateBasis,
    'tomanPerDinar' => $rates['tomanPerDinar'],
    'tomanPerDollar' => $rates['tomanPerDollar'],
    'tomanPerEuro' => $rates['tomanPerEuro'],
    'iraqParallelIqdPerUsd' => $parallelPair !== null ? ($parallelPair['rate'] ?? null) : null,
    'iraqParallelIqdPer100Usd' => $parallelPair !== null ? ($parallelPair['per100'] ?? null) : null,
    'cbiOfficialIqdPerUsd' => $cbiPair !== null ? ($cbiPair['rate'] ?? null) : null,
    'pairs' => $pairs,
    'divergence' => $rates['divergence'] ?? null,
    'updatedAt' => $updatedAt,
    'updatedAtTime' => $updatedAtTime,
    'sourceUpdatedAt' => $rates['sourceUpdatedAt'],
    'fetchedAt' => $rates['fetchedAtUtc'],
    'storedAt' => $rates['storedAtUtc'],
    'servedAt' => $rates['servedAtUtc'],
    'ageMinutes' => $rates['ageMinutes'],
    'freshness' => $rates['freshness'],
    'stale' => $stale,
    'isSeedFallback' => $isSeed,
    'staleNoticeFa' => $rates['staleNoticeFa'],
    'summaryFa' => $summaryFa,
    'sources' => $sources,
    'confidence' => $isSeed ? 'seed_fallback' : 'direct_rates_feed',
    'cached' => !$refreshed,
    'refreshed' => $refreshed,
    'cooldownRemainingSec' => $cooldownRemainingSec,
    'refreshErrorFa' => $refreshErrorFa,
]);
