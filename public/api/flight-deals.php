<?php
declare(strict_types=1);

/**
 * GET /api/flight-deals
 * Zero-AI Direct Flight Fare Lookup (Tehran<->Najaf & Mashhad<->Najaf)
 * Fetches live charter fares directly from Charter724 HTML (no Gemini / no AI quota).
 * If a route has no listed numeric price or source is unreachable, returns honest null
 * with direct search links to trusted Iranian flight booking portals (never fabricates prices).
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
 * Convert Persian/Arabic digits to ASCII digits and parse integer.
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
    if ($val >= 500 && $val <= 60000) {
        return $val * 1000;
    }
    if ($val >= 500000 && $val <= 60000000) {
        return $val;
    }
    if ($val > 60000000 && $val <= 600000000) {
        return (int) round($val / 10);
    }
    return null;
}

/**
 * Fetch Charter724 homepage HTML directly via cURL (zero AI, zero external proxy).
 *
 * @return array{ok: bool, html: string, error: string}
 */
function iraqyar_fetch_charter724_html(): array
{
    if (!function_exists('curl_init')) {
        return ['ok' => false, 'html' => '', 'error' => 'curl_unavailable'];
    }
    $ch = curl_init('https://www.charter724.com/');
    if ($ch === false) {
        return ['ok' => false, 'html' => '', 'error' => 'curl_init_failed'];
    }
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_MAXREDIRS => 3,
        CURLOPT_CONNECTTIMEOUT => 8,
        CURLOPT_TIMEOUT => 14,
        CURLOPT_ENCODING => '',
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_USERAGENT => 'Mozilla/5.0 (compatible; IraqYar/5.0; +https://emam.my)',
        CURLOPT_HTTPHEADER => [
            'Accept: text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
            'Accept-Language: fa-IR,fa;q=0.9,en;q=0.8',
        ],
    ]);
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
 * Extract minimum listed price in Toman for a specific route slug from Charter724 HTML.
 */
function iraqyar_extract_charter724_route_price(string $html, string $slug): ?int
{
    $quotedSlug = preg_quote($slug, '/');
    // Match anchor pointing to Ticket-<Origin>-<Dest>.html and capture inner price span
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
    if (empty($prices)) {
        return null;
    }
    return min($prices);
}

$cfg = iraqyar_config();
$isCron = iraqyar_is_authorized_cron();
$force = (($_GET['refresh'] ?? '') === '1') || (PHP_SAPI === 'cli');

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
// Refresh charter board every 30 minutes automatically (no AI quota cost)
$ttl = max(300, min(3600, (int) ($cfg['flight_cache_ttl'] ?? 1800)));
$cooldown = max(15, min(120, (int) ($cfg['force_refresh_cooldown'] ?? 60)));

$cachedEnv = iraqyar_cache_read('flight_deals_direct');
if (is_array($cachedEnv)) {
    $expiresAt = (int) ($cachedEnv['expiresAt'] ?? 0);
    $lastForceAt = (int) ($cachedEnv['lastForceAt'] ?? 0);

    if (!$force && $now < $expiresAt) {
        $out = $cachedEnv['payload'];
        $out['cached'] = true;
        $out['stale'] = false;
        iraqyar_json_response(200, $out);
    }
    if ($force && !$isCron && ($now - $lastForceAt) < $cooldown) {
        $out = $cachedEnv['payload'];
        $out['cached'] = true;
        $out['stale'] = false;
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

$lock = iraqyar_acquire_refresh_lock('flight_deals_direct');
try {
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

    $fetched = iraqyar_fetch_charter724_html();
    $normalizedDeals = [];
    $foundCount = 0;

    foreach ($routeMeta as $code => $meta) {
        $foundPrice = $fetched['ok']
            ? iraqyar_extract_charter724_route_price($fetched['html'], $meta['charterSlug'])
            : null;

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
            'airlineOrProvider' => $foundPrice !== null ? 'تابلوی لحظه‌ای چارتر۷۲۴' : 'جست‌وجوی مستقیم در سامانه‌های فروش',
            'dateHint' => $foundPrice !== null ? 'کمترین نرخ ثبت‌شده روزهای نزدیک' : 'نیاز به بررسی تاریخ دلخواه',
            'aiNoteFa' => $foundPrice !== null
                ? 'کف نرخ ثبت‌شده در تابلوی چارتر۷۲۴ است؛ پیش از خرید، ظرفیت لحظه‌ای و بار مجاز را بررسی کنید.'
                : 'قیمت لحظه‌ای این مسیر در تابلوی اصلی درج نشده است؛ از لینک‌های مستقیم زیر نرخ روز را بررسی کنید.',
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
        $stale = iraqyar_cache_stale_fallback(
            $cachedEnv,
            'اتصال لحظه‌ای به تابلوی پروازها برقرار نشد؛ آخرین نرخ‌های ذخیره‌شده نمایش داده می‌شود.'
        );
        iraqyar_release_refresh_lock($lock);
        if ($stale !== null) {
            iraqyar_json_response(200, $stale);
        }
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
        ? 'کمترین نرخ ثبت‌شده در تابلوی مستقیم چارتر برای مسیرهای فعال دریافت شد. برای مسیرهای برگشت یا تاریخ مشخص از پیوندهای جست‌وجوی مستقیم استفاده کنید.'
        : 'تابلوی لحظه‌ای در این لحظه قیمت عددی نمایش نداد؛ از پیوندهای مستقیم چارتر۷۲۴، سپهر۳۶۰، علی‌بابا و مستربلیط نرخ روز را بررسی کنید.';

    $payload = [
        'ok' => true,
        'deals' => $normalizedDeals,
        'summaryFa' => $summaryFa,
        'fetchedAt' => gmdate('c'),
        'sources' => [
            ['url' => 'https://www.charter724.com/', 'title' => 'چارتر۷۲۴ (تابلوی نرخ لحظه‌ای)'],
            ['url' => 'https://sepehr360.ir/', 'title' => 'سپهر۳۶۰ (مقایسه پروازها)'],
            ['url' => 'https://www.alibaba.ir/', 'title' => 'علی‌بابا (پروازهای خارجی)'],
            ['url' => 'https://mrbilit.com/', 'title' => 'مستربلیط (پرواز نجف)'],
        ],
        'confidence' => $foundCount > 0 ? 'direct_board_parsed' : 'direct_links_only',
        'cached' => false,
        'stale' => false,
    ];

    if ($foundCount > 0) {
        iraqyar_cache_write('flight_deals_direct', $payload, $ttl);
    }
    iraqyar_release_refresh_lock($lock);
    iraqyar_json_response(200, $payload);
} catch (Throwable) {
    iraqyar_release_refresh_lock($lock);
    $stale = iraqyar_cache_stale_fallback(
        $cachedEnv,
        'خطای موقت در دریافت نرخ جدید رخ داد؛ آخرین نتیجه معتبر نمایش داده می‌شود.'
    );
    if ($stale !== null) {
        iraqyar_json_response(200, $stale);
    }
    iraqyar_json_response(502, [
        'ok' => false,
        'error' => 'در حال حاضر امکان دریافت نرخ پروازها وجود ندارد. لطفاً چند لحظه بعد دوباره تلاش کنید.',
    ]);
}
