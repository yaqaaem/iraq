<?php
declare(strict_types=1);

/**
 * GET /api/flight-deals (and CLI Cron entry point)
 * Zero-AI Direct Flight Fare Lookup (Tehran<->Najaf & Mashhad<->Najaf) — v5.0.1
 *
 * - Primary source: Charter724 live charter board HTML (zero Gemini, zero API key).
 * - Secondary fallback: lightweight direct Charter724 route pages when homepage omits return legs.
 * - Never fabricates prices: if a route has no listed numeric price, returns honest null
 *   with direct booking/comparison links.
 * - Strictly separates fetchedAt, storedAt, servedAt, ageMinutes, and freshness.
 * - Uses canonical cache key 'flight_deals_direct' (100% consistent with /api/health).
 */

define('IRAQYAR_APP', true);
require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/cache.php';

if (PHP_SAPI !== 'cli') {
    $method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
    if ($method !== 'GET' && $method !== 'OPTIONS') {
        iraqyar_json_response(405, ['ok' => false, 'error' => 'متد درخواست مجاز نیست.']);
    }
    iraqyar_enforce_same_origin(false);
}

const IRAQYAR_FLIGHT_CACHE_KEY = 'flight_deals_direct';
const IRAQYAR_FLIGHT_FRESH_SEC = 14400;   // <= 4h => fresh
const IRAQYAR_FLIGHT_STALE_SEC = 43200;   // > 12h => stale

/**
 * Deterministic discount tier classifier.
 *
 * @return array{discountPercent: float, tier: string}
 */
function iraqyar_classify_flight_tier(?float $foundPrice, ?float $normalPrice): array
{
    if ($foundPrice === null || $normalPrice === null || $normalPrice <= 0) {
        return ['discountPercent' => 0.0, 'tier' => 'normal'];
    }
    $pct = round((($normalPrice - $foundPrice) / $normalPrice) * 100.0, 1);
    if ($pct >= 12.0) {
        return ['discountPercent' => $pct, 'tier' => 'green'];
    }
    if ($pct >= 4.0) {
        return ['discountPercent' => $pct, 'tier' => 'yellow'];
    }
    return ['discountPercent' => $pct, 'tier' => 'normal'];
}

/**
 * Convert Persian/Arabic digits to ASCII digits and parse one-way flight price in Toman.
 */
function iraqyar_parse_price_thousands(string $raw): ?int
{
    $map = [
        '۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4',
        '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9',
        '٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4',
        '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9',
    ];
    $ascii = strtr($raw, $map);
    $digits = preg_replace('/[^\d]/', '', $ascii);
    if (!is_string($digits) || $digits === '') {
        return null;
    }
    $val = (int) $digits;
    if ($val <= 0) {
        return null;
    }
    // Charter724 homepage displays prices in thousands of Toman (e.g. 7,395 => 7,395,000 Toman).
    // Sanity bounds: 1,000,000 to 60,000,000 Toman for a one-way Iran<->Najaf flight.
    if ($val >= 1000 && $val <= 60000) {
        return $val * 1000;
    }
    if ($val >= 1000000 && $val <= 60000000) {
        return $val;
    }
    if ($val > 60000000 && $val <= 600000000) {
        return (int) round($val / 10);
    }
    return null;
}

/**
 * Fetch HTML directly via cURL (respecting open_basedir on shared DirectAdmin hosts).
 *
 * @return array{ok: bool, html: string, error: string}
 */
function iraqyar_fetch_url_html(string $url, int $timeout = 14): array
{
    if (!function_exists('curl_init')) {
        return ['ok' => false, 'html' => '', 'error' => 'curl_unavailable'];
    }
    $ch = curl_init($url);
    if ($ch === false) {
        return ['ok' => false, 'html' => '', 'error' => 'curl_init_failed'];
    }
    $openBasedir = trim((string) ini_get('open_basedir'));
    $opts = [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => min(8, $timeout),
        CURLOPT_TIMEOUT => $timeout,
        CURLOPT_ENCODING => '',
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_USERAGENT => 'Mozilla/5.0 (compatible; IraqYar/5.0.1; +https://emam.my)',
        CURLOPT_HTTPHEADER => [
            'Accept: text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
            'Accept-Language: fa-IR,fa;q=0.9,en;q=0.8',
        ],
    ];
    if ($openBasedir === '') {
        $opts[CURLOPT_FOLLOWLOCATION] = true;
        $opts[CURLOPT_MAXREDIRS] = 3;
    }
    curl_setopt_array($ch, $opts);
    $body = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err = curl_error($ch);
    curl_close($ch);

    if (!is_string($body) || $body === '' || $status < 200 || $status >= 400) {
        return ['ok' => false, 'html' => '', 'error' => $err !== '' ? $err : ('http_' . $status)];
    }
    return ['ok' => true, 'html' => $body, 'error' => ''];
}

/**
 * Extract minimum listed price in Toman for a specific route slug from Charter724 homepage HTML.
 */
function iraqyar_extract_charter724_route_price(string $html, string $slug): ?int
{
    $quotedSlug = preg_quote($slug, '/');
    $pattern = '/<a[^>]+href=["\'][^"\']*' . $quotedSlug . '["\'][^>]*>([\s\S]{0,700}?)<\/a>/i';
    if (!preg_match_all($pattern, $html, $matches)) {
        return null;
    }
    $prices = [];
    foreach ($matches[1] as $inner) {
        if (preg_match('/<span[^>]*class=["\'][^"\']*price[^"\']*["\'][^>]*>([\s\S]*?)<\/span>/i', $inner, $pm)) {
            $parsed = iraqyar_parse_price_thousands(strip_tags($pm[1]));
            if ($parsed !== null) {
                $prices[] = $parsed;
            }
        }
    }
    return empty($prices) ? null : min($prices);
}

/**
 * Extract minimum listed price in Toman from an individual Charter724 route page.
 */
function iraqyar_extract_charter724_detail_price(string $html): ?int
{
    $prices = [];
    // Pattern 1: explicit price spans inside flight cards/rows
    if (preg_match_all('/<span[^>]*class=["\'][^"\']*(?:price|cost|amount)[^"\']*["\'][^>]*>([\s\S]{1,80}?)<\/span>/i', $html, $m1)) {
        foreach ($m1[1] as $cell) {
            $parsed = iraqyar_parse_price_thousands(strip_tags($cell));
            if ($parsed !== null && $parsed >= 1500000 && $parsed <= 50000000) {
                $prices[] = $parsed;
            }
        }
    }
    // Pattern 2: explicit "تومان" numeric labels (e.g. "7,450,000 تومان" or "۷,۴۵۰ هزار تومان")
    if (empty($prices) && preg_match_all('/([0-9۰-۹,،]{4,14})\s*(?:هزار\s*)?تومان/u', $html, $m2)) {
        foreach ($m2[1] as $num) {
            $parsed = iraqyar_parse_price_thousands($num);
            if ($parsed !== null && $parsed >= 1500000 && $parsed <= 50000000) {
                $prices[] = $parsed;
            }
        }
    }
    return empty($prices) ? null : min($prices);
}

/**
 * Enriches a cached or live flight payload with accurate real-time age/freshness metadata.
 *
 * @param array<string, mixed> $payload
 * @return array<string, mixed>
 */
function iraqyar_decorate_flight_payload(
    array $payload,
    bool $cached,
    bool $refreshed,
    int $cooldownRemainingSec,
    int $staleAfterSec,
    ?string $staleReasonFa = null
): array {
    $now = time();
    $fetchedAtRaw = is_string($payload['fetchedAt'] ?? null) ? $payload['fetchedAt'] : '';
    $fetchedTs = $fetchedAtRaw !== '' ? strtotime($fetchedAtRaw) : false;
    $ageSec = ($fetchedTs !== false && $fetchedTs > 0) ? max(0, $now - $fetchedTs) : null;
    $ageMinutes = $ageSec !== null ? (int) floor($ageSec / 60) : null;

    if ($ageSec === null || $ageSec > $staleAfterSec) {
        $freshness = 'stale';
        $stale = true;
    } elseif ($ageSec <= IRAQYAR_FLIGHT_FRESH_SEC) {
        $freshness = 'fresh';
        $stale = false;
    } else {
        $freshness = 'aging';
        $stale = false;
    }

    $payload['storedAt'] = is_string($payload['storedAt'] ?? null) && $payload['storedAt'] !== ''
        ? $payload['storedAt']
        : ($fetchedAtRaw !== '' ? $fetchedAtRaw : gmdate('c', $now));
    $payload['servedAt'] = gmdate('c', $now);
    $payload['ageMinutes'] = $ageMinutes;
    $payload['freshness'] = $freshness;
    $payload['cached'] = $cached;
    $payload['refreshed'] = $refreshed;
    $payload['cooldownRemainingSec'] = $cooldownRemainingSec;
    $payload['stale'] = $stale || ($staleReasonFa !== null);
    if ($staleReasonFa !== null) {
        $payload['staleReasonFa'] = $staleReasonFa;
    } elseif ($stale && empty($payload['staleReasonFa'])) {
        $hoursOld = $ageMinutes !== null ? (int) floor($ageMinutes / 60) : 0;
        $payload['staleReasonFa'] = 'آخرین استعلام پرواز بیش از ' . max(12, $hoursOld) . ' ساعت قبل انجام شده است؛ برای نرخ لحظه‌ای دکمه «استعلام مجدد» را بزنید.';
    }

    return $payload;
}

/**
 * Writes a rotated CLI execution log into storage_dir/flight-deals.log.
 */
function iraqyar_write_flight_cli_log(string $storageDir, string $line): void
{
    $logFile = rtrim($storageDir, '/\\') . '/flight-deals.log';
    try {
        $tz = new DateTimeZone('Asia/Tehran');
        $stamp = (new DateTimeImmutable('now', $tz))->format('Y-m-d H:i:s');
    } catch (Throwable) {
        $stamp = gmdate('Y-m-d H:i:s');
    }
    @file_put_contents($logFile, '[' . $stamp . '] ' . $line . "\n", FILE_APPEND | LOCK_EX);
    if (@is_file($logFile) && @filesize($logFile) > 512 * 1024) {
        $lines = @file($logFile, FILE_IGNORE_NEW_LINES);
        if (is_array($lines) && count($lines) > 200) {
            @file_put_contents($logFile, implode("\n", array_slice($lines, -200)) . "\n", LOCK_EX);
        }
    }
}

$cfg = iraqyar_config();
$isCli = (PHP_SAPI === 'cli');
$isCron = iraqyar_is_authorized_cron();
$force = (($_GET['refresh'] ?? '') === '1') || $isCli;

if (!$isCron) {
    iraqyar_check_rate_limit(
        'flight_read',
        (int) ($cfg['rate_limit_ai_max'] ?? 40),
        (int) ($cfg['rate_limit_ai_window'] ?? 600)
    );
    if ($force) {
        iraqyar_check_rate_limit(
            'flight_force',
            (int) ($cfg['rate_limit_force_max'] ?? 6),
            (int) ($cfg['rate_limit_ai_window'] ?? 600)
        );
    }
}

$now = time();
$ttl = max(300, min(43200, (int) ($cfg['flight_cache_ttl'] ?? 14400)));
$staleAfterSec = max(3600, (int) ($cfg['flight_stale_after_sec'] ?? IRAQYAR_FLIGHT_STALE_SEC));
$cooldown = max(15, min(300, (int) ($cfg['force_refresh_cooldown'] ?? 120)));

$cachedEnv = iraqyar_cache_read(IRAQYAR_FLIGHT_CACHE_KEY);
if (is_array($cachedEnv) && !$isCli) {
    $expiresAt = (int) ($cachedEnv['expiresAt'] ?? 0);
    $lastForceAt = (int) ($cachedEnv['lastForceAt'] ?? 0);

    if (!$force && $now < $expiresAt) {
        $out = iraqyar_decorate_flight_payload($cachedEnv['payload'], true, false, 0, $staleAfterSec);
        iraqyar_json_response(200, $out);
    }
    if ($force && !$isCron && ($now - $lastForceAt) < $cooldown) {
        $rem = max(1, $cooldown - ($now - $lastForceAt));
        $out = iraqyar_decorate_flight_payload($cachedEnv['payload'], true, false, $rem, $staleAfterSec);
        iraqyar_json_response(200, $out);
    }
}

$routeMeta = [
    'THR-NJF' => [
        'routeTitleFa' => 'تهران ← نجف',
        'originFa' => 'تهران',
        'destinationFa' => 'نجف',
        'charterSlug' => 'Ticket-Tehran-Najaf.html',
        'charterUrl' => 'https://www.charter724.com/Ticket-Tehran-Najaf.html',
        'alibabaUrl' => 'https://www.alibaba.ir/international/THR-NJF',
        'mrbilitUrl' => 'https://mrbilit.com/flights/THR-NJF',
        'sepehrUrl' => 'https://sepehr360.ir/fa/flight/THR-NJF',
    ],
    'NJF-THR' => [
        'routeTitleFa' => 'نجف ← تهران',
        'originFa' => 'نجف',
        'destinationFa' => 'تهران',
        'charterSlug' => 'Ticket-Najaf-Tehran.html',
        'charterUrl' => 'https://www.charter724.com/Ticket-Najaf-Tehran.html',
        'alibabaUrl' => 'https://www.alibaba.ir/international/NJF-THR',
        'mrbilitUrl' => 'https://mrbilit.com/flights/NJF-THR',
        'sepehrUrl' => 'https://sepehr360.ir/fa/flight/NJF-THR',
    ],
    'MHD-NJF' => [
        'routeTitleFa' => 'مشهد ← نجف',
        'originFa' => 'مشهد',
        'destinationFa' => 'نجف',
        'charterSlug' => 'Ticket-Mashhad-Najaf.html',
        'charterUrl' => 'https://www.charter724.com/Ticket-Mashhad-Najaf.html',
        'alibabaUrl' => 'https://www.alibaba.ir/international/MHD-NJF',
        'mrbilitUrl' => 'https://mrbilit.com/flights/MHD-NJF',
        'sepehrUrl' => 'https://sepehr360.ir/fa/flight/MHD-NJF',
    ],
    'NJF-MHD' => [
        'routeTitleFa' => 'نجف ← مشهد',
        'originFa' => 'نجف',
        'destinationFa' => 'مشهد',
        'charterSlug' => 'Ticket-Najaf-Mashhad.html',
        'charterUrl' => 'https://www.charter724.com/Ticket-Najaf-Mashhad.html',
        'alibabaUrl' => 'https://www.alibaba.ir/international/NJF-MHD',
        'mrbilitUrl' => 'https://mrbilit.com/flights/NJF-MHD',
        'sepehrUrl' => 'https://sepehr360.ir/fa/flight/NJF-MHD',
    ],
];

$lock = iraqyar_acquire_refresh_lock(IRAQYAR_FLIGHT_CACHE_KEY);
try {
    // Re-check cache after lock in case a concurrent visitor just populated it
    if (!$isCli) {
        $cachedEnv = iraqyar_cache_read(IRAQYAR_FLIGHT_CACHE_KEY);
        if (is_array($cachedEnv)) {
            $nowAfter = time();
            if (!$force && $nowAfter < (int) ($cachedEnv['expiresAt'] ?? 0)) {
                iraqyar_release_refresh_lock($lock);
                iraqyar_json_response(200, iraqyar_decorate_flight_payload($cachedEnv['payload'], true, false, 0, $staleAfterSec));
            }
            if ($force && !$isCron && ($nowAfter - (int) ($cachedEnv['lastForceAt'] ?? 0)) < $cooldown) {
                $rem = max(1, $cooldown - ($nowAfter - (int) ($cachedEnv['lastForceAt'] ?? 0)));
                iraqyar_release_refresh_lock($lock);
                iraqyar_json_response(200, iraqyar_decorate_flight_payload($cachedEnv['payload'], true, false, $rem, $staleAfterSec));
            }
        }
    }

    // Load historical price baselines from previous cache if available
    $prevBaselines = [];
    if (is_array($cachedEnv) && is_array($cachedEnv['payload']['deals'] ?? null)) {
        foreach ($cachedEnv['payload']['deals'] as $prevDeal) {
            if (is_array($prevDeal) && is_string($prevDeal['routeCode'] ?? null)) {
                $prevNorm = iraqyar_to_positive_number($prevDeal['normalDailyPriceToman'] ?? null);
                $prevFound = iraqyar_to_positive_number($prevDeal['foundPriceToman'] ?? null);
                if ($prevNorm !== null) {
                    $prevBaselines[$prevDeal['routeCode']] = $prevNorm;
                } elseif ($prevFound !== null) {
                    $prevBaselines[$prevDeal['routeCode']] = $prevFound;
                }
            }
        }
    }

    $fetched = iraqyar_fetch_url_html('https://www.charter724.com/', 14);
    $normalizedDeals = [];
    $foundCount = 0;
    $detailLookups = 0;
    $maxDetailLookups = $isCli ? 4 : 2;

    foreach ($routeMeta as $code => $meta) {
        $foundPrice = $fetched['ok']
            ? iraqyar_extract_charter724_route_price($fetched['html'], $meta['charterSlug'])
            : null;

        // Secondary route-page lookup when homepage omits a leg (e.g. return leg NJF->THR / NJF->MHD)
        if ($foundPrice === null && $fetched['ok'] && $detailLookups < $maxDetailLookups) {
            $detailLookups++;
            $detailResp = iraqyar_fetch_url_html($meta['charterUrl'], 6);
            if ($detailResp['ok']) {
                $foundPrice = iraqyar_extract_charter724_detail_price($detailResp['html']);
            }
        }

        if ($foundPrice !== null) {
            $foundCount++;
        }

        // Update exponential moving baseline only from real observed prices (never fabricated)
        $baseline = $prevBaselines[$code] ?? null;
        if ($foundPrice !== null && $baseline !== null) {
            $normalPrice = (int) round(($baseline * 0.7) + ($foundPrice * 0.3));
        } else {
            $normalPrice = null;
        }

        $tierInfo = iraqyar_classify_flight_tier(
            $foundPrice !== null ? (float) $foundPrice : null,
            $normalPrice !== null ? (float) $normalPrice : null
        );

        $normalizedDeals[] = [
            'id' => $code,
            'routeCode' => $code,
            'routeTitleFa' => $meta['routeTitleFa'],
            'originFa' => $meta['originFa'],
            'destinationFa' => $meta['destinationFa'],
            'foundPriceToman' => $foundPrice,
            'normalDailyPriceToman' => $normalPrice,
            'discountPercent' => $tierInfo['discountPercent'],
            'tier' => $tierInfo['tier'],
            'priceType' => $foundPrice !== null ? 'observed_board' : 'unavailable',
            'airlineOrProvider' => $foundPrice !== null ? 'تابلوی لحظه‌ای چارتر۷۲۴' : 'جست‌وجوی مستقیم در سامانه‌های فروش',
            'dateHint' => $foundPrice !== null ? 'کمترین نرخ ثبت‌شده روزهای نزدیک' : 'درج‌نشده در تابلو — بررسی تاریخ دلخواه',
            'aiNoteFa' => $foundPrice !== null
                ? 'کف نرخ ثبت‌شده در تابلوی چارتر۷۲۴ است؛ پیش از خرید، ظرفیت لحظه‌ای و بار مجاز را بررسی کنید.'
                : 'قیمت عددی این مسیر در این نوبت در تابلو درج نشده است؛ از لینک‌های مستقیم زیر نرخ روز را بررسی کنید.',
            'bookingUrl' => $meta['charterUrl'],
            'alternativeLinks' => [
                ['label' => 'چارتر۷۲۴', 'url' => $meta['charterUrl']],
                ['label' => 'سپهر۳۶۰', 'url' => $meta['sepehrUrl']],
                ['label' => 'علی‌بابا', 'url' => $meta['alibabaUrl']],
                ['label' => 'مستربلیط', 'url' => $meta['mrbilitUrl']],
            ],
        ];
    }

    // If live fetch failed completely and we have a cached snapshot, return stale snapshot transparently
    if (!$fetched['ok'] && is_array($cachedEnv)) {
        $staleOut = iraqyar_decorate_flight_payload(
            $cachedEnv['payload'],
            true,
            false,
            0,
            $staleAfterSec,
            'اتصال لحظه‌ای به تابلوی پروازها برقرار نشد؛ آخرین نرخ‌های ذخیره‌شده نمایش داده می‌شود.'
        );
        iraqyar_release_refresh_lock($lock);
        if ($isCli) {
            iraqyar_write_flight_cli_log((string) $cfg['storage_dir'], 'WARN: Charter724 unreachable (' . $fetched['error'] . '); kept cached snapshot.');
            echo "WARN: Charter724 unreachable (" . $fetched['error'] . "); kept cached snapshot.\n";
            exit(0);
        }
        iraqyar_json_response(200, $staleOut);
    }

    // Sort routes with available prices and higher discounts first
    $tierWeight = ['green' => 0, 'yellow' => 1, 'normal' => 2];
    usort($normalizedDeals, static function (array $a, array $b) use ($tierWeight): int {
        $aHas = $a['foundPriceToman'] !== null ? 0 : 1;
        $bHas = $b['foundPriceToman'] !== null ? 0 : 1;
        if ($aHas !== $bHas) {
            return $aHas <=> $bHas;
        }
        $wa = $tierWeight[$a['tier']] ?? 2;
        $wb = $tierWeight[$b['tier']] ?? 2;
        if ($wa !== $wb) {
            return $wa <=> $wb;
        }
        return $b['discountPercent'] <=> $a['discountPercent'];
    });

    $summaryFa = $foundCount > 0
        ? 'کمترین نرخ ثبت‌شده در تابلوی مستقیم چارتر برای ' . $foundCount . ' از ' . count($routeMeta) . ' مسیر دریافت شد. برای مسیرهای بدون قیمت یا تاریخ مشخص از پیوندهای جست‌وجوی مستقیم استفاده کنید.'
        : 'تابلوی لحظه‌ای در این لحظه قیمت عددی نمایش نداد؛ از پیوندهای مستقیم چارتر۷۲۴، سپهر۳۶۰، علی‌بابا و مستربلیط نرخ روز را بررسی کنید.';

    $fetchedUtc = gmdate('c');
    $basePayload = [
        'ok' => true,
        'deals' => $normalizedDeals,
        'pricedRoutesCount' => $foundCount,
        'totalRoutesCount' => count($routeMeta),
        'summaryFa' => $summaryFa,
        'fetchedAt' => $fetchedUtc,
        'storedAt' => $fetchedUtc,
        'sources' => [
            ['url' => 'https://www.charter724.com/', 'title' => 'چارتر۷۲۴ (تابلوی نرخ لحظه‌ای)'],
            ['url' => 'https://sepehr360.ir/', 'title' => 'سپهر۳۶۰ (مقایسه پروازها)'],
            ['url' => 'https://www.alibaba.ir/', 'title' => 'علی‌بابا (پروازهای خارجی)'],
            ['url' => 'https://mrbilit.com/', 'title' => 'مستربلیط (پرواز نجف)'],
        ],
        'confidence' => $foundCount > 0 ? 'direct_board_parsed' : 'direct_links_only',
    ];

    // Save cache whenever fetch succeeded (even if 0 prices listed, store short 20m TTL so health reflects fresh check)
    if ($fetched['ok']) {
        $storeTtl = $foundCount > 0 ? $ttl : 1200;
        iraqyar_cache_write(IRAQYAR_FLIGHT_CACHE_KEY, $basePayload, $storeTtl);
    }

    $responsePayload = iraqyar_decorate_flight_payload($basePayload, false, true, 0, $staleAfterSec);
    iraqyar_release_refresh_lock($lock);

    if ($isCli) {
        $msg = 'OK: Updated flight cache (priced=' . $foundCount . '/' . count($routeMeta) . ', fetchOk=' . ($fetched['ok'] ? 'yes' : 'no') . ')';
        iraqyar_write_flight_cli_log((string) $cfg['storage_dir'], $msg);
        echo $msg . "\n";
        exit(0);
    }

    iraqyar_json_response(200, $responsePayload);
} catch (Throwable $e) {
    iraqyar_release_refresh_lock($lock);
    if ($isCli) {
        iraqyar_write_flight_cli_log((string) $cfg['storage_dir'], 'ERR: ' . $e->getMessage());
        fwrite(STDERR, 'ERR: ' . $e->getMessage() . "\n");
        exit(1);
    }
    if (is_array($cachedEnv)) {
        $staleOut = iraqyar_decorate_flight_payload(
            $cachedEnv['payload'],
            true,
            false,
            0,
            $staleAfterSec,
            'خطای موقت در دریافت نرخ جدید رخ داد؛ آخرین نتیجه معتبر نمایش داده می‌شود.'
        );
        iraqyar_json_response(200, $staleOut);
    }
    iraqyar_json_response(502, [
        'ok' => false,
        'error' => 'در حال حاضر امکان دریافت نرخ پروازها وجود ندارد. لطفاً چند لحظه بعد دوباره تلاش کنید.',
    ]);
}
