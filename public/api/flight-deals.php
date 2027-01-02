<?php
declare(strict_types=1);

/**
 * GET /api/flight-deals (and CLI Cron entry point)
 * Resilient Multi-Source Flight Fare Lookup (Tehran<->Najaf & Mashhad<->Najaf) — v7.1.0
 *
 * - Queries 6 independent Iranian flight providers concurrently (Pateh, Respina24, Charter724,
 *   KishZoom, MrBilit API, Safarmarket Meta-Search API + Pateh Live Bridge API fallback).
 * - Zero AI quota, zero Composer dependencies, full DirectAdmin PHP 8.0–8.4 compatibility.
 * - Never fabricates prices and never overwrites previously priced routes with empty results.
 * - Strictly separates fetchedAt, storedAt, servedAt, ageMinutes, and freshness.
 * - Uses canonical cache key 'flight_deals_direct' (100% consistent with /api/health).
 */

define('IRAQYAR_APP', true);
require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/cache.php';
require_once __DIR__ . '/lib/flight_engine.php';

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
        $payload['staleNoticeFa'] = $staleReasonFa;
    } elseif ($stale && empty($payload['staleReasonFa'])) {
        $hoursOld = $ageMinutes !== null ? (int) floor($ageMinutes / 60) : 0;
        $msg = 'آخرین استعلام پرواز بیش از ' . max(12, $hoursOld) . ' ساعت قبل انجام شده است؛ برای نرخ لحظه‌ای دکمه «به‌روزرسانی نرخ» را بزنید.';
        $payload['staleReasonFa'] = $msg;
        $payload['staleNoticeFa'] = $msg;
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
$maxStaleTtl = max(43200, (int) ($cfg['max_stale_ttl'] ?? 259200));
$cooldown = max(15, min(300, (int) ($cfg['force_refresh_cooldown'] ?? 120)));

$cachedEnv = iraqyar_cache_read(IRAQYAR_FLIGHT_CACHE_KEY);
if (is_array($cachedEnv) && !$isCli) {
    $expiresAt = (int) ($cachedEnv['expiresAt'] ?? 0);
    $lastForceAt = (int) ($cachedEnv['lastForceAt'] ?? 0);
    $cachedPriced = (int) ($cachedEnv['payload']['pricedRoutesCount'] ?? 0);

    // If cached snapshot has valid priced routes and is still within TTL, serve immediately
    if (!$force && $now < $expiresAt && $cachedPriced > 0) {
        $out = iraqyar_decorate_flight_payload($cachedEnv['payload'], true, false, 0, $staleAfterSec);
        iraqyar_json_response(200, $out);
    }
    if ($force && !$isCron && $cachedPriced > 0 && ($now - $lastForceAt) < $cooldown) {
        $rem = max(1, $cooldown - ($now - $lastForceAt));
        $out = iraqyar_decorate_flight_payload($cachedEnv['payload'], true, false, $rem, $staleAfterSec);
        iraqyar_json_response(200, $out);
    }
}

$routeMeta = iraqyar_flight_routes_meta();
$lock = iraqyar_acquire_refresh_lock(IRAQYAR_FLIGHT_CACHE_KEY);

try {
    // Re-check cache after lock in case a concurrent visitor just populated it
    if (!$isCli) {
        $cachedEnv = iraqyar_cache_read(IRAQYAR_FLIGHT_CACHE_KEY);
        if (is_array($cachedEnv)) {
            $nowAfter = time();
            $cachedPriced = (int) ($cachedEnv['payload']['pricedRoutesCount'] ?? 0);
            if (!$force && $cachedPriced > 0 && $nowAfter < (int) ($cachedEnv['expiresAt'] ?? 0)) {
                iraqyar_release_refresh_lock($lock);
                iraqyar_json_response(200, iraqyar_decorate_flight_payload($cachedEnv['payload'], true, false, 0, $staleAfterSec));
            }
            if ($force && !$isCron && $cachedPriced > 0 && ($nowAfter - (int) ($cachedEnv['lastForceAt'] ?? 0)) < $cooldown) {
                $rem = max(1, $cooldown - ($nowAfter - (int) ($cachedEnv['lastForceAt'] ?? 0)));
                iraqyar_release_refresh_lock($lock);
                iraqyar_json_response(200, iraqyar_decorate_flight_payload($cachedEnv['payload'], true, false, $rem, $staleAfterSec));
            }
        }
    }

    // Load historical price baselines AND last-known-good per-route quotes (within max_stale_ttl)
    $prevBaselines = [];
    $prevDealsByCode = [];
    $prevPayloadAgeSec = null;
    if (is_array($cachedEnv) && is_array($cachedEnv['payload'] ?? null)) {
        $prevFetchedTs = is_string($cachedEnv['payload']['fetchedAt'] ?? null)
            ? strtotime($cachedEnv['payload']['fetchedAt'])
            : false;
        if ($prevFetchedTs !== false && $prevFetchedTs > 0) {
            $prevPayloadAgeSec = max(0, time() - $prevFetchedTs);
        }
        if (is_array($cachedEnv['payload']['deals'] ?? null)) {
            foreach ($cachedEnv['payload']['deals'] as $prevDeal) {
                if (is_array($prevDeal) && is_string($prevDeal['routeCode'] ?? null)) {
                    $rc = $prevDeal['routeCode'];
                    $prevNorm = iraqyar_to_positive_number($prevDeal['normalDailyPriceToman'] ?? null);
                    $prevFound = iraqyar_to_positive_number($prevDeal['foundPriceToman'] ?? null);
                    if ($prevNorm !== null) {
                        $prevBaselines[$rc] = $prevNorm;
                    } elseif ($prevFound !== null) {
                        $prevBaselines[$rc] = $prevFound;
                    }
                    if ($prevFound !== null && ($prevPayloadAgeSec === null || $prevPayloadAgeSec <= $maxStaleTtl)) {
                        $prevDealsByCode[$rc] = $prevDeal;
                    }
                }
            }
        }
    }

    // Execute resilient 6-source concurrent flight fetch
    $multi = iraqyar_fetch_multisource_flights($isCli);
    $quotesByRoute = $multi['quotesByRoute'];
    $activeProviders = $multi['activeProviders'];
    $checkedProvidersCount = $multi['checkedProvidersCount'];

    $normalizedDeals = [];
    $liveFoundCount = 0;
    $totalPricedCount = 0;

    foreach ($routeMeta as $code => $meta) {
        $selection = iraqyar_select_best_flight_quote($quotesByRoute[$code] ?? []);
        $best = $selection['best'];
        $validQuotes = $selection['validQuotes'];

        $foundPrice = null;
        $priceType = 'unavailable';
        $providerNameFa = 'جست‌وجوی مستقیم در سامانه‌های فروش';
        $dateHintFa = 'درج‌نشده در تابلو — بررسی تاریخ دلخواه';
        $noteFa = 'قیمت عددی این مسیر در این نوبت از منابع فعال دریافت نشد؛ از پیوندهای مستقیم زیر نرخ روز را بررسی کنید.';
        $bookingUrl = $meta['patehUrl'];
        $quotedProvidersFa = [];
        $providerQuotesSummary = [];

        if (is_array($best)) {
            $foundPrice = (int) $best['priceToman'];
            $liveFoundCount++;
            $totalPricedCount++;
            $priceType = count($validQuotes) >= 2 ? 'multisource_verified' : 'observed_board';
            $bookingUrl = (string) ($best['bookingUrl'] ?? $meta['patehUrl']);

            $seenProv = [];
            foreach ($validQuotes as $q) {
                $lbl = (string) ($q['providerLabelFa'] ?? '');
                if ($lbl !== '' && !isset($seenProv[$lbl])) {
                    $seenProv[$lbl] = true;
                    $quotedProvidersFa[] = $lbl;
                    $providerQuotesSummary[] = [
                        'provider' => $lbl,
                        'priceToman' => (int) $q['priceToman'],
                        'url' => (string) ($q['bookingUrl'] ?? $bookingUrl),
                    ];
                }
            }

            $airlineText = trim((string) ($best['airlineFa'] ?? ''));
            $bestProv = (string) ($best['providerLabelFa'] ?? 'سامانه پرواز');
            $providerNameFa = $airlineText !== ''
                ? ($bestProv . ' (' . $airlineText . ')')
                : $bestProv;
            if (count($quotedProvidersFa) > 1) {
                $providerNameFa .= ' • کفِ ' . iraqyar_to_persian_digits(count($quotedProvidersFa)) . ' منبع';
            }
            $dateHintFa = (string) ($best['dateHintFa'] ?? 'کمترین نرخ ثبت‌شده روزهای نزدیک');
            $noteFa = count($quotedProvidersFa) > 1
                ? 'کمترین نرخ مقایسه شده میان ' . implode('، ', $quotedProvidersFa) . ' است؛ پیش از خرید، ظرفیت لحظه‌ای و بار مجاز را بررسی کنید.'
                : 'کف نرخ دریافت‌شده از ' . $bestProv . ' است؛ پیش از خرید، ظرفیت لحظه‌ای و بار مجاز را در صفحه فروشنده بررسی کنید.';
        } elseif (isset($prevDealsByCode[$code])) {
            // Preserve last-known-good price for this route instead of wiping it to null
            $prev = $prevDealsByCode[$code];
            $foundPrice = (int) round((float) $prev['foundPriceToman']);
            $totalPricedCount++;
            $priceType = 'cached_fallback';
            $providerNameFa = (string) ($prev['airlineOrProvider'] ?? 'آخرین نرخ معتبر ذخیره‌شده');
            $dateHintFa = 'آخرین نرخ معتبر ذخیره‌شده (در انتظار پاسخ تازه)';
            $noteFa = 'در این نوبت نرخ تازه برای این مسیر دریافت نشد؛ آخرین نرخ معتبر ذخیره‌شده نمایش داده شده است.';
            $bookingUrl = (string) ($prev['bookingUrl'] ?? $meta['patehUrl']);
        }

        // Update exponential moving baseline only from real observed prices (never fabricated)
        $baseline = $prevBaselines[$code] ?? null;
        if ($foundPrice !== null && $baseline !== null && $priceType !== 'cached_fallback') {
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
            'priceType' => $priceType,
            'airlineOrProvider' => $providerNameFa,
            'dateHint' => $dateHintFa,
            'aiNoteFa' => $noteFa,
            'bookingUrl' => $bookingUrl,
            'quotedProvidersFa' => $quotedProvidersFa,
            'providerQuotes' => $providerQuotesSummary,
            'alternativeLinks' => [
                ['label' => 'پته', 'url' => $meta['patehUrl']],
                ['label' => 'مستربلیط', 'url' => $meta['mrbilitUrl']],
                ['label' => 'چارتر۷۲۴', 'url' => $meta['charterUrl']],
                ['label' => 'رسپینا۲۴', 'url' => $meta['respinaUrl']],
                ['label' => 'علی‌بابا', 'url' => $meta['alibabaUrl']],
                ['label' => 'سپهر۳۶۰', 'url' => $meta['sepehrUrl']],
            ],
        ];
    }

    // If live multi-source fetch yielded 0 live prices and we have a previously priced cached snapshot, keep it transparently
    $cachedPricedCount = is_array($cachedEnv) ? (int) ($cachedEnv['payload']['pricedRoutesCount'] ?? 0) : 0;
    if ($liveFoundCount === 0 && is_array($cachedEnv) && $cachedPricedCount > 0) {
        $staleOut = iraqyar_decorate_flight_payload(
            $cachedEnv['payload'],
            true,
            false,
            0,
            $staleAfterSec,
            'اتصال لحظه‌ای به سامانه‌های پرواز در این نوبت کامل نشد؛ آخرین نرخ‌های معتبر ذخیره‌شده نمایش داده می‌شود.'
        );
        iraqyar_release_refresh_lock($lock);
        if ($isCli) {
            iraqyar_write_flight_cli_log((string) $cfg['storage_dir'], 'WARN: 0 live quotes from all providers; kept previous priced snapshot (' . $cachedPricedCount . '/4).');
            echo "WARN: 0 live quotes from all providers; kept previous priced snapshot ({$cachedPricedCount}/4).\n";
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

    $activeProvidersListFa = $activeProviders !== [] ? implode('، ', $activeProviders) : 'سامانه‌های مستقیم فروش';
    $summaryFa = $liveFoundCount > 0
        ? 'کمترین نرخ معتبر برای ' . iraqyar_to_persian_digits($totalPricedCount) . ' از ' . iraqyar_to_persian_digits(count($routeMeta)) . ' مسیر از پایش هم‌زمان ' . iraqyar_to_persian_digits(count($activeProviders)) . ' منبع فعال (' . $activeProvidersListFa . ') دریافت شد.'
        : 'در این لحظه نرخ عددی از منابع برخط دریافت نشد؛ از پیوندهای مستقیم پته، مستربلیط، چارتر۷۲۴، رسپینا۲۴، علی‌بابا و سپهر۳۶۰ نرخ روز را بررسی کنید.';

    $fetchedUtc = gmdate('c');
    $basePayload = [
        'ok' => true,
        'deals' => $normalizedDeals,
        'pricedRoutesCount' => $totalPricedCount,
        'liveRoutesCount' => $liveFoundCount,
        'totalRoutesCount' => count($routeMeta),
        'activeProviders' => $activeProviders,
        'checkedProvidersCount' => $checkedProvidersCount,
        'summaryFa' => $summaryFa,
        'fetchedAt' => $fetchedUtc,
        'storedAt' => $fetchedUtc,
        'sources' => [
            ['url' => 'https://www.pateh.com/', 'title' => 'پته (تقویم و نرخ لحظه‌ای)'],
            ['url' => 'https://mrbilit.com/', 'title' => 'مستربلیط (پرواز نجف)'],
            ['url' => 'https://www.charter724.com/', 'title' => 'چارتر۷۲۴ (تابلوی چارتر)'],
            ['url' => 'https://respina24.ir/', 'title' => 'رسپینا۲۴ (تقویم پروازی)'],
            ['url' => 'https://safarmarket.com/', 'title' => 'سفرمارکت (مقایسه آژانس‌ها)'],
            ['url' => 'https://www.alibaba.ir/', 'title' => 'علی‌بابا (پروازهای خارجی)'],
            ['url' => 'https://sepehr360.ir/', 'title' => 'سپهر۳۶۰ (مقایسه پروازها)'],
        ],
        'confidence' => $liveFoundCount > 0 ? 'multisource_live_parsed' : 'direct_links_only',
    ];

    // Only write to long-TTL cache when we have live priced routes; otherwise short 5-minute TTL so next visit retries quickly
    if ($multi['anyNetworkSuccess'] || $totalPricedCount > 0) {
        $storeTtl = $liveFoundCount > 0 ? $ttl : 300;
        iraqyar_cache_write(IRAQYAR_FLIGHT_CACHE_KEY, $basePayload, $storeTtl);
    }

    $responsePayload = iraqyar_decorate_flight_payload($basePayload, false, true, 0, $staleAfterSec);
    iraqyar_release_refresh_lock($lock);

    if ($isCli) {
        $msg = 'OK: Updated multi-source flight cache (live=' . $liveFoundCount . '/' . count($routeMeta)
            . ', totalPriced=' . $totalPricedCount . '/' . count($routeMeta)
            . ', providers=' . implode(',', $activeProviders) . ')';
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
