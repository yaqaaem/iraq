<?php
declare(strict_types=1);

/**
 * IraqYar (emam.my) — Unified Multi-Reference Rates Store & Zero-AI Fetcher (v5.0.1 / Schema v3)
 *
 * Single source of truth for:
 *   - /api/rates
 *   - /api/gold-live
 *   - /api/health
 *   - /home/miuiraqn/domains/emam.my/public_html/data/rates.json
 *
 * Multi-reference direct-pair FX architecture:
 *   - Iran free market (IQD/TOMAN, USD/TOMAN, EUR/TOMAN, Gold/Coin/Ounce, EUR/USD): TGJU
 *   - Iraq parallel market (USD/IQD Baghdad Al-Kifah & Al-Harithiya + retail buy/sell + Erbil): Shafaq News (EN -> AR fallback)
 *   - Iraq official market (CBI USD/IQD & EUR/IQD): Central Bank of Iraq (cbi.iq -> open.er-api.com fallback)
 *   - Cross-rate divergence validation between Iraq direct USD/IQD and Iran Toman-implied USD/IQD
 *
 * Compatible with PHP 8.0, 8.1, 8.2, 8.3, and 8.4 (zero Composer, zero Gemini quota).
 */

if (!defined('IRAQYAR_APP')) {
    http_response_code(403);
    exit;
}

const IRAQYAR_RATES_FRESH_SEC = 21600;     // <= 6h  => fresh
const IRAQYAR_RATES_STALE_SEC = 64800;     // > 18h  => stale (warn user, never label "نرخ روز بازار")
const IRAQYAR_TROY_OUNCE_GRAMS = 31.1034768;
const IRAQYAR_MITHQAL_GRAMS = 5.0;

/**
 * Converts Gregorian (Y, m, d) to Jalali string YYYY-MM-DD.
 */
function iraqyar_gregorian_to_jalali(int $gy, int $gm, int $gd): string
{
    $gdm = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    $gy2 = ($gm > 2) ? ($gy + 1) : $gy;
    $days = 355666 + (365 * $gy)
        + intdiv($gy2 + 3, 4)
        - intdiv($gy2 + 99, 100)
        + intdiv($gy2 + 399, 400)
        + $gd
        + $gdm[$gm - 1];
    $jy = -1595 + (33 * intdiv($days, 12053));
    $days %= 12053;
    $jy += 4 * intdiv($days, 1461);
    $days %= 1461;
    if ($days > 365) {
        $jy += intdiv($days - 1, 365);
        $days = ($days - 1) % 365;
    }
    if ($days < 186) {
        $jm = 1 + intdiv($days, 31);
        $jd = 1 + ($days % 31);
    } else {
        $jm = 7 + intdiv($days - 186, 30);
        $jd = 1 + (($days - 186) % 30);
    }
    return sprintf('%04d-%02d-%02d', $jy, $jm, $jd);
}

/**
 * Converts Jalali (Y, m, d) to Gregorian [Y, m, d] for accurate legacy timestamp parsing.
 *
 * @return array{0: int, 1: int, 2: int}
 */
function iraqyar_jalali_to_gregorian(int $jy, int $jm, int $jd): array
{
    $jy += 1595;
    $days = -355668 + (365 * $jy) + (intdiv($jy, 33) * 8) + intdiv(($jy % 33) + 3, 4) + $jd
        + ($jm < 7 ? ($jm - 1) * 31 : (($jm - 7) * 30) + 186);
    $gy = 400 * intdiv($days, 146097);
    $days %= 146097;
    if ($days > 36524) {
        $days--;
        $gy += 100 * intdiv($days, 36524);
        $days %= 36524;
        if ($days >= 365) {
            $days++;
        }
    }
    $gy += 4 * intdiv($days, 1461);
    $days %= 1461;
    if ($days > 365) {
        $jyStep = intdiv($days - 1, 365);
        $gy += $jyStep;
        $days = ($days - 1) % 365;
    }
    $gd = $days + 1;
    $leap = (($gy % 4 === 0 && $gy % 100 !== 0) || ($gy % 400 === 0));
    $salA = [0, 31, $leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    $gm = 0;
    for ($i = 1; $i <= 12; $i++) {
        if ($gd <= $salA[$i]) {
            $gm = $i;
            break;
        }
        $gd -= $salA[$i];
    }
    return [$gy, $gm, $gd];
}

/**
 * Parses Jalali updatedAt ("1405-10-10" or "1405/10/10") + optional Tehran time ("14:35") to Unix UTC timestamp.
 */
function iraqyar_parse_jalali_tehran_ts(string $jalaliDate, string $tehranTime = ''): ?int
{
    $norm = str_replace('/', '-', trim($jalaliDate));
    if (!preg_match('/^(1[34]\d{2})-(\d{1,2})-(\d{1,2})$/', $norm, $m)) {
        return null;
    }
    $jy = (int) $m[1];
    $jm = (int) $m[2];
    $jd = (int) $m[3];
    if ($jm < 1 || $jm > 12 || $jd < 1 || $jd > 31) {
        return null;
    }
    [$gy, $gm, $gd] = iraqyar_jalali_to_gregorian($jy, $jm, $jd);

    $hour = 12;
    $min = 0;
    if (preg_match('/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/', trim($tehranTime), $tm)) {
        $hour = max(0, min(23, (int) $tm[1]));
        $min = max(0, min(59, (int) $tm[2]));
    }

    try {
        $tz = new DateTimeZone('Asia/Tehran');
        $dt = new DateTimeImmutable(
            sprintf('%04d-%02d-%02d %02d:%02d:00', $gy, $gm, $gd, $hour, $min),
            $tz
        );
        return $dt->getTimestamp();
    } catch (Throwable) {
        return null;
    }
}

/**
 * Parses an ISO-8601 UTC/offset timestamp string safely to Unix timestamp.
 */
function iraqyar_parse_iso_ts(mixed $raw): ?int
{
    if (!is_string($raw) || trim($raw) === '') {
        return null;
    }
    $ts = strtotime(trim($raw));
    return ($ts !== false && $ts > 1577836800) ? $ts : null; // after 2020-01-01
}

/**
 * Normalizes Persian/Arabic-Indic numerals to ASCII digits.
 */
function iraqyar_normalize_digits(string $text): string
{
    $map = [
        '۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4',
        '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9',
        '٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4',
        '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9',
        '٬' => ',', '،' => ',', '٫' => '.',
    ];
    return strtr($text, $map);
}

/**
 * Safe HTTPS GET helper returning raw response text (respects open_basedir, size caps, TLS verification).
 *
 * @param array<int, string> $headers
 * @return array{ok: bool, body: string, httpCode: int, error: string}
 */
function iraqyar_http_get_raw(string $url, array $headers = [], int $timeout = 14, int $maxBytes = 1572864): array
{
    if (function_exists('iraqyar_is_allowed_upstream_url') && !iraqyar_is_allowed_upstream_url($url)) {
        return ['ok' => false, 'body' => '', 'httpCode' => 0, 'error' => 'نشانی منبع خارجی در فهرست مجاز نیست.'];
    }
    if (!function_exists('curl_init')) {
        return ['ok' => false, 'body' => '', 'httpCode' => 0, 'error' => 'افزونه cURL فعال نیست.'];
    }
    $ch = curl_init($url);
    if ($ch === false) {
        return ['ok' => false, 'body' => '', 'httpCode' => 0, 'error' => 'خطا در آغاز درخواست شبکه.'];
    }

    $body = '';
    $tooLarge = false;
    $openBasedir = trim((string) ini_get('open_basedir'));
    $defaultHeaders = [
        'User-Agent: Mozilla/5.0 (compatible; IraqYar/7.0.0; +https://emam.my)',
    ];
    $allHeaders = array_merge($defaultHeaders, $headers);

    $opts = [
        CURLOPT_RETURNTRANSFER => false,
        CURLOPT_CONNECTTIMEOUT => 7,
        CURLOPT_TIMEOUT => $timeout,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_ENCODING => '',
        CURLOPT_HTTPHEADER => $allHeaders,
        CURLOPT_WRITEFUNCTION => static function ($curlHandle, string $chunk) use (&$body, &$tooLarge, $maxBytes): int {
            $len = strlen($chunk);
            if (strlen($body) + $len > $maxBytes) {
                $tooLarge = true;
                return 0;
            }
            $body .= $chunk;
            return $len;
        },
    ];
    if ($openBasedir === '') {
        $opts[CURLOPT_FOLLOWLOCATION] = true;
        $opts[CURLOPT_MAXREDIRS] = 3;
    }

    curl_setopt_array($ch, $opts);
    $ok = curl_exec($ch);
    $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlErr = curl_error($ch);
    curl_close($ch);

    if ($tooLarge) {
        return ['ok' => false, 'body' => '', 'httpCode' => $httpCode, 'error' => 'حجم پاسخ بیش از حد مجاز بود.'];
    }
    if ($ok === false || $httpCode !== 200) {
        return [
            'ok' => false,
            'body' => '',
            'httpCode' => $httpCode,
            'error' => $curlErr !== '' ? $curlErr : ('HTTP ' . $httpCode),
        ];
    }

    if (strncmp($body, "\xEF\xBB\xBF", 3) === 0) {
        $body = substr($body, 3);
    }

    return ['ok' => true, 'body' => $body, 'httpCode' => $httpCode, 'error' => ''];
}

/**
 * Computes freshness status ('fresh' | 'aging' | 'stale' | 'seed' | 'unavailable') for a single timestamp.
 *
 * @return array{status: string, stale: bool, ageMinutes: ?int}
 */
function iraqyar_evaluate_pair_freshness(?int $effectiveTs, bool $isSeed, int $now, int $staleAfterSec): array
{
    if ($isSeed) {
        $ageMin = $effectiveTs !== null ? (int) floor(max(0, $now - $effectiveTs) / 60) : null;
        return ['status' => 'seed', 'stale' => true, 'ageMinutes' => $ageMin];
    }
    if ($effectiveTs === null) {
        return ['status' => 'stale', 'stale' => true, 'ageMinutes' => null];
    }
    $ageSec = max(0, $now - $effectiveTs);
    $ageMin = (int) floor($ageSec / 60);
    if ($ageSec > $staleAfterSec) {
        return ['status' => 'stale', 'stale' => true, 'ageMinutes' => $ageMin];
    }
    if ($ageSec <= IRAQYAR_RATES_FRESH_SEC) {
        return ['status' => 'fresh', 'stale' => false, 'ageMinutes' => $ageMin];
    }
    return ['status' => 'aging', 'stale' => false, 'ageMinutes' => $ageMin];
}

/**
 * Computes cross-rate divergence between Iraq direct parallel USD/IQD, Iran Toman-implied USD/IQD, and CBI official USD/IQD.
 *
 * @return array<string, mixed>
 */
function iraqyar_compute_divergence(?float $iqdToman, ?float $usdToman, ?float $iraqParallelPerUsd, ?float $cbiOfficialPerUsd): array
{
    $iranImpliedPerUsd = ($iqdToman !== null && $iqdToman > 0 && $usdToman !== null && $usdToman > 0)
        ? round($usdToman / $iqdToman, 2)
        : null;
    $iranImpliedPer100 = $iranImpliedPerUsd !== null ? (int) round($iranImpliedPerUsd * 100.0) : null;

    $parallelPerUsd = ($iraqParallelPerUsd !== null && $iraqParallelPerUsd > 0) ? round($iraqParallelPerUsd, 2) : null;
    $parallelPer100 = $parallelPerUsd !== null ? (int) round($parallelPerUsd * 100.0) : null;

    $cbiPerUsd = ($cbiOfficialPerUsd !== null && $cbiOfficialPerUsd > 0) ? round($cbiOfficialPerUsd, 2) : null;
    $cbiPer100 = $cbiPerUsd !== null ? (int) round($cbiPerUsd * 100.0) : null;

    $deltaPer100 = null;
    $deltaPct = null;
    $hasSignificant = false;
    $explanationFa = 'نرخ تبدیل مستقیم دلار به دینار در بازار عراق جدا از نرخ بازار ایران نگهداری می‌شود.';

    if ($parallelPerUsd !== null && $iranImpliedPerUsd !== null && $iranImpliedPerUsd > 0) {
        $deltaPer100 = (int) round(($parallelPerUsd - $iranImpliedPerUsd) * 100.0);
        $deltaPct = round((($parallelPerUsd - $iranImpliedPerUsd) / $iranImpliedPerUsd) * 100.0, 2);
        $hasSignificant = abs($deltaPct) >= 2.0;
        $absPct = number_format(abs($deltaPct), 1, '.', '');
        $direction = $deltaPer100 >= 0 ? 'بالاتر' : 'پایین‌تر';
        $explanationFa = "نرخ مستقیم بازار آزاد عراق حدود {$absPct}٪ {$direction} از نرخ متقاطع مبتنی بر تومان ایران است؛ تبدیل دلار به دینار مستقیماً با نرخ بازار عراق محاسبه می‌شود.";
    }

    $parallelVsCbiPct = null;
    if ($parallelPerUsd !== null && $cbiPerUsd !== null && $cbiPerUsd > 0) {
        $parallelVsCbiPct = round((($parallelPerUsd - $cbiPerUsd) / $cbiPerUsd) * 100.0, 2);
    }

    return [
        'iranImpliedIqdPerUsd' => $iranImpliedPerUsd,
        'iranImpliedIqdPer100Usd' => $iranImpliedPer100,
        'iraqParallelIqdPerUsd' => $parallelPerUsd,
        'iraqParallelIqdPer100Usd' => $parallelPer100,
        'deltaIqdPer100Usd' => $deltaPer100,
        'deltaPct' => $deltaPct,
        'cbiOfficialIqdPerUsd' => $cbiPerUsd,
        'cbiOfficialIqdPer100Usd' => $cbiPer100,
        'parallelVsCbiPct' => $parallelVsCbiPct,
        'hasSignificantDivergence' => $hasSignificant,
        'explanationFa' => $explanationFa,
    ];
}

/**
 * Returns canonical paths for live rates.json and fallback rates.seed.json.
 *
 * @return array{livePath: string, seedPath: string}
 */
function iraqyar_rates_paths(): array
{
    $cfg = iraqyar_config();
    $pub = rtrim((string) ($cfg['_public_html_dir'] ?? ''), '/\\');
    return [
        'livePath' => $pub . '/data/rates.json',
        'seedPath' => $pub . '/data/rates.seed.json',
    ];
}

/**
 * Normalizes a stored pair block from rates.json with fresh runtime age evaluation.
 *
 * @param array<string, mixed>|null $rawPair
 * @return array<string, mixed>|null
 */
function iraqyar_normalize_stored_pair(?array $rawPair, bool $fileIsSeed, int $now, int $staleAfterSec, ?int $fallbackTs): ?array
{
    if (!is_array($rawPair)) {
        return null;
    }
    $rate = iraqyar_to_positive_number($rawPair['rate'] ?? null);
    if ($rate === null) {
        return null;
    }

    $pairFetchedTs = iraqyar_parse_iso_ts($rawPair['fetchedAtUtc'] ?? null)
        ?? iraqyar_parse_iso_ts($rawPair['sourcePublishedAt'] ?? null)
        ?? $fallbackTs;
    $pairIsSeed = $fileIsSeed || (($rawPair['status'] ?? '') === 'seed');
    $eval = iraqyar_evaluate_pair_freshness($pairFetchedTs, $pairIsSeed, $now, $staleAfterSec);

    $out = [
        'base' => (string) ($rawPair['base'] ?? ''),
        'quote' => (string) ($rawPair['quote'] ?? ''),
        'rate' => $rate,
        'buy' => iraqyar_to_positive_number($rawPair['buy'] ?? null),
        'sell' => iraqyar_to_positive_number($rawPair['sell'] ?? null),
        'unit' => (string) ($rawPair['unit'] ?? ''),
        'marketType' => (string) ($rawPair['marketType'] ?? 'direct'),
        'rateType' => (string) ($rawPair['rateType'] ?? 'direct'),
        'source' => (string) ($rawPair['source'] ?? ''),
        'sourceUrl' => is_string($rawPair['sourceUrl'] ?? null) ? $rawPair['sourceUrl'] : null,
        'updatedAtJalali' => (string) ($rawPair['updatedAtJalali'] ?? ''),
        'updatedAtTime' => (string) ($rawPair['updatedAtTime'] ?? ''),
        'fetchedAtUtc' => $pairFetchedTs !== null ? gmdate('c', $pairFetchedTs) : null,
        'sourcePublishedAt' => is_string($rawPair['sourcePublishedAt'] ?? null) ? $rawPair['sourcePublishedAt'] : null,
        'status' => $eval['status'],
        'stale' => $eval['stale'],
        'ageMinutes' => $eval['ageMinutes'],
    ];

    foreach (['per100', 'buyPer100', 'sellPer100', 'erbilBuyPer100', 'erbilSellPer100'] as $k) {
        $v = iraqyar_to_positive_number($rawPair[$k] ?? null);
        if ($v !== null) {
            $out[$k] = (int) round($v);
        }
    }
    if (is_string($rawPair['marketCity'] ?? null) && trim($rawPair['marketCity']) !== '') {
        $out['marketCity'] = trim($rawPair['marketCity']);
    }

    return $out;
}

/**
 * Reads and normalizes the unified rates record (Schema v3 backward-compatible with v1/v2)
 * with strict separation of sourceUpdatedAt, fetchedAtUtc, storedAtUtc, and servedAtUtc.
 *
 * @return array<string, mixed>|null
 */
function iraqyar_read_unified_rates(): ?array
{
    $paths = iraqyar_rates_paths();
    $chosenPath = null;
    $isSeedFallback = false;

    if (@is_file($paths['livePath']) && @is_readable($paths['livePath'])) {
        $chosenPath = $paths['livePath'];
    } elseif (@is_file($paths['seedPath']) && @is_readable($paths['seedPath'])) {
        $chosenPath = $paths['seedPath'];
        $isSeedFallback = true;
    }

    if ($chosenPath === null) {
        return null;
    }

    $raw = @file_get_contents($chosenPath);
    if (!is_string($raw) || trim($raw) === '') {
        return null;
    }
    if (strncmp($raw, "\xEF\xBB\xBF", 3) === 0) {
        $raw = substr($raw, 3);
    }

    $data = json_decode($raw, true);
    if (!is_array($data)) {
        return null;
    }

    if (!empty($data['isSeed'])) {
        $isSeedFallback = true;
    }

    $iqd = iraqyar_to_positive_number($data['tomanPerDinar'] ?? null);
    $usd = iraqyar_to_positive_number($data['tomanPerDollar'] ?? null);
    $eur = iraqyar_to_positive_number($data['tomanPerEuro'] ?? null);
    $gold18 = iraqyar_to_positive_number($data['tehranGold18kToman'] ?? null);
    $mesghal = iraqyar_to_positive_number($data['tehranGoldMesghalToman'] ?? null);
    $coin = iraqyar_to_positive_number($data['tehranEmamiCoinToman'] ?? null);
    $ounce = iraqyar_to_positive_number($data['globalGoldOunceUsd'] ?? null);
    $iraqGramEst = iraqyar_to_positive_number($data['iraqGold21kGramEstimatedIqd'] ?? null);
    $iraqMithqalEst = iraqyar_to_positive_number($data['iraqGold21kMithqalEstimatedIqd'] ?? null);

    if ($gold18 === null && $mesghal !== null) {
        $gold18 = round($mesghal / 4.3318);
    }

    $updatedAt = is_string($data['updatedAt'] ?? null) ? trim($data['updatedAt']) : '';
    $updatedAtTime = is_string($data['updatedAtTime'] ?? null) ? trim($data['updatedAtTime']) : '';
    $sourceUpdatedAt = is_string($data['sourceUpdatedAt'] ?? null) && trim($data['sourceUpdatedAt']) !== ''
        ? trim($data['sourceUpdatedAt'])
        : null;
    $sourceName = is_string($data['source'] ?? null) && trim($data['source']) !== ''
        ? trim($data['source'])
        : (is_string($data['goldSource'] ?? null) && trim($data['goldSource']) !== '' ? trim($data['goldSource']) : 'TGJU');
    $goldSource = is_string($data['goldSource'] ?? null) && trim($data['goldSource']) !== ''
        ? trim($data['goldSource'])
        : 'TGJU';

    $fetchedTs = iraqyar_parse_iso_ts($data['fetchedAtUtc'] ?? null);
    $storedTs = iraqyar_parse_iso_ts($data['storedAtUtc'] ?? null);
    $jalaliTs = $updatedAt !== '' ? iraqyar_parse_jalali_tehran_ts($updatedAt, $updatedAtTime) : null;

    $effectiveTs = $fetchedTs ?? $jalaliTs ?? $storedTs;
    $mtime = @filemtime($chosenPath);
    if ($effectiveTs === null && is_int($mtime) && $mtime > 0) {
        $effectiveTs = $mtime;
    }

    $now = time();
    $cfg = iraqyar_config();
    $staleAfterSec = max(3600, (int) ($cfg['rates_stale_after_sec'] ?? IRAQYAR_RATES_STALE_SEC));

    $mainEval = iraqyar_evaluate_pair_freshness($effectiveTs, $isSeedFallback, $now, $staleAfterSec);
    $freshness = $mainEval['status'];
    $stale = $mainEval['stale'];
    $ageMinutes = $mainEval['ageMinutes'];

    $fetchedAtUtc = $effectiveTs !== null ? gmdate('c', $effectiveTs) : null;
    $storedAtUtc = $storedTs !== null
        ? gmdate('c', $storedTs)
        : (is_int($mtime) && $mtime > 0 ? gmdate('c', $mtime) : $fetchedAtUtc);

    // Normalize pairs block (or synthesize Iran direct pairs for legacy v1/v2 files)
    $rawPairs = is_array($data['pairs'] ?? null) ? $data['pairs'] : [];
    $pairs = [];

    $pairKeys = [
        'iqd_toman',
        'usd_toman',
        'eur_toman',
        'usd_iqd_parallel',
        'usd_iqd_official',
        'eur_usd',
        'eur_iqd_parallel',
        'eur_iqd_official',
    ];
    foreach ($pairKeys as $pk) {
        if (isset($rawPairs[$pk]) && is_array($rawPairs[$pk])) {
            $norm = iraqyar_normalize_stored_pair($rawPairs[$pk], $isSeedFallback, $now, $staleAfterSec, $effectiveTs);
            if ($norm !== null) {
                $pairs[$pk] = $norm;
            }
        }
    }

    // Ensure Iran free-market direct pairs always exist when flat values exist
    $makeIranPair = static function (string $base, float $val, string $unit) use ($updatedAt, $updatedAtTime, $fetchedAtUtc, $sourceUpdatedAt, $sourceName, $freshness, $stale, $ageMinutes): array {
        return [
            'base' => $base,
            'quote' => 'TOMAN',
            'rate' => $val,
            'buy' => null,
            'sell' => null,
            'unit' => $unit,
            'marketType' => 'iran_free_market',
            'rateType' => 'direct',
            'source' => $sourceName === 'seed' ? 'نمونه اولیه' : 'TGJU',
            'sourceUrl' => 'https://www.tgju.org/',
            'updatedAtJalali' => $updatedAt,
            'updatedAtTime' => $updatedAtTime,
            'fetchedAtUtc' => $fetchedAtUtc,
            'sourcePublishedAt' => $sourceUpdatedAt,
            'status' => $freshness,
            'stale' => $stale,
            'ageMinutes' => $ageMinutes,
        ];
    };
    if (!isset($pairs['iqd_toman']) && $iqd !== null) {
        $pairs['iqd_toman'] = $makeIranPair('IQD', round($iqd, 1), 'toman_per_1_iqd');
    }
    if (!isset($pairs['usd_toman']) && $usd !== null) {
        $pairs['usd_toman'] = $makeIranPair('USD', (int) round($usd), 'toman_per_1_usd');
    }
    if (!isset($pairs['eur_toman']) && $eur !== null) {
        $pairs['eur_toman'] = $makeIranPair('EUR', (int) round($eur), 'toman_per_1_eur');
    }

    $iraqParallelRate = isset($pairs['usd_iqd_parallel']['rate']) ? (float) $pairs['usd_iqd_parallel']['rate'] : null;
    $cbiOfficialRate = isset($pairs['usd_iqd_official']['rate']) ? (float) $pairs['usd_iqd_official']['rate'] : null;

    // Derive estimated Iraq 21K gold cleanly: prefer direct Iraq parallel USD/IQD over Iran-Toman cross
    $iraqGoldBasis = is_string($data['iraqGoldEstimateBasis'] ?? null) && trim($data['iraqGoldEstimateBasis']) !== ''
        ? trim($data['iraqGoldEstimateBasis'])
        : 'calculated_from_ounce_and_iran_cross_usd_iqd';

    if ($iraqMithqalEst === null && $ounce !== null) {
        $iqdPerUsd = $iraqParallelRate ?? (($usd !== null && $iqd !== null && $iqd > 0) ? ($usd / $iqd) : null);
        if ($iqdPerUsd !== null && $iqdPerUsd > 0) {
            $usdPerGram21k = ($ounce / IRAQYAR_TROY_OUNCE_GRAMS) * (21.0 / 24.0);
            $rawGramIqd = $usdPerGram21k * $iqdPerUsd;
            if (is_finite($rawGramIqd) && $rawGramIqd > 10000 && $rawGramIqd < 1000000) {
                $iraqGramEst = round($rawGramIqd / 250.0) * 250.0;
                $iraqMithqalEst = round(($rawGramIqd * IRAQYAR_MITHQAL_GRAMS) / 1000.0) * 1000.0;
                $iraqGoldBasis = $iraqParallelRate !== null
                    ? 'calculated_from_ounce_and_iraq_parallel_usd_iqd'
                    : 'calculated_from_ounce_and_iran_cross_usd_iqd';
            }
        }
    }

    $divergence = iraqyar_compute_divergence($iqd, $usd, $iraqParallelRate, $cbiOfficialRate);

    $stampText = trim($updatedAt . ($updatedAtTime !== '' ? ' ساعت ' . $updatedAtTime : ''));
    $staleNoticeFa = null;
    if ($isSeedFallback) {
        $staleNoticeFa = 'فایل نرخ زنده هنوز ساخته نشده است؛ مقادیر نمونه اولیه نمایش داده می‌شود. برای دریافت نرخ واقعی دکمه «استعلام نرخ جدید» را بزنید یا کرون‌جاب را اجرا کنید.';
    } elseif ($stale) {
        $hoursOld = $ageMinutes !== null ? (int) floor($ageMinutes / 60) : 0;
        $staleNoticeFa = 'این نرخ متعلق به '
            . ($stampText !== '' ? $stampText : 'زمان قبلی')
            . ($hoursOld >= 24 ? ' (بیش از ' . (int) floor($hoursOld / 24) . ' روز پیش)' : ($hoursOld > 0 ? ' (حدود ' . $hoursOld . ' ساعت پیش)' : ''))
            . ' است و به‌روز نیست؛ لطفاً نرخ جدید را استعلام بگیرید یا نرخ صرافی محله را دستی وارد کنید.';
    }

    return [
        'schemaVersion' => (int) ($data['schemaVersion'] ?? 1),
        'tomanPerDinar' => $iqd !== null ? round($iqd, 1) : null,
        'tomanPerDollar' => $usd !== null ? (int) round($usd) : null,
        'tomanPerEuro' => $eur !== null ? (int) round($eur) : null,
        'tehranGold18kToman' => $gold18 !== null ? (int) round($gold18) : null,
        'tehranGoldMesghalToman' => $mesghal !== null ? (int) round($mesghal) : null,
        'tehranEmamiCoinToman' => $coin !== null ? (int) round($coin) : null,
        'globalGoldOunceUsd' => $ounce !== null ? round($ounce, 2) : null,
        'iraqGold21kGramEstimatedIqd' => $iraqGramEst !== null ? (int) round($iraqGramEst) : null,
        'iraqGold21kMithqalEstimatedIqd' => $iraqMithqalEst !== null ? (int) round($iraqMithqalEst) : null,
        'iraqGoldIsEstimated' => true,
        'iraqGoldEstimateBasis' => $iraqGoldBasis,
        'pairs' => $pairs,
        'divergence' => $divergence,
        'updatedAt' => $updatedAt,
        'updatedAtTime' => $updatedAtTime,
        'sourceUpdatedAt' => $sourceUpdatedAt,
        'fetchedAtUtc' => $fetchedAtUtc,
        'storedAtUtc' => $storedAtUtc,
        'servedAtUtc' => gmdate('c', $now),
        'ageMinutes' => $ageMinutes,
        'freshness' => $freshness,
        'stale' => $stale,
        'isSeedFallback' => $isSeedFallback,
        'staleNoticeFa' => $staleNoticeFa,
        'source' => $sourceName,
        'goldSource' => $goldSource,
        'note' => is_string($data['note'] ?? null) ? trim($data['note']) : 'نرخ تقریبی بازار آزاد',
        'hasGold' => ($gold18 !== null || $mesghal !== null),
    ];
}

/**
 * Fetches live Iran market rates + Gold + global EUR/USD directly from TGJU (zero Gemini, zero API key).
 *
 * @return array{ok: bool, source?: string, rates?: array<string, float>, extras?: array<string, float>, eurUsd?: ?float, sourceUpdatedAt?: ?string, error?: string}
 */
function iraqyar_fetch_tgju_direct(): array
{
    $endpoints = [
        'tgju-call1' => 'https://call1.tgju.org/ajax.json',
        'tgju-call'  => 'https://call.tgju.org/ajax.json',
    ];

    $lastError = 'پاسخ معتبری از منبع نرخ دریافت نشد.';

    foreach ($endpoints as $label => $url) {
        $resp = iraqyar_http_get_raw($url, [
            'Accept: application/json',
            'Referer: https://www.tgju.org/',
        ], 18, 2097152);

        if (!$resp['ok']) {
            $lastError = $resp['error'] !== '' ? ('خطای ارتباطی: ' . $resp['error']) : 'خطای ارتباط با TGJU';
            continue;
        }

        $decoded = json_decode($resp['body'], true);
        if (!is_array($decoded) || !is_array($decoded['current'] ?? null)) {
            $lastError = 'ساختار داده منبع نامعتبر بود.';
            continue;
        }

        $current = $decoded['current'];
        $extract = static function (array $node, string $key, float $divisor): ?float {
            $row = $node[$key] ?? null;
            if (!is_array($row)) {
                return null;
            }
            $val = iraqyar_to_positive_number($row['p'] ?? null);
            return $val !== null ? ($val / $divisor) : null;
        };

        $iqd = $extract($current, 'price_iqd', 10.0);
        $usd = $extract($current, 'price_dollar_rl', 10.0);
        $eur = $extract($current, 'price_eur', 10.0);

        if ($iqd === null || $usd === null || $eur === null) {
            $lastError = 'نرخ ارزهای اصلی در پاسخ منبع ناقص بود.';
            continue;
        }

        $extras = [];
        foreach ([
            ['gold18', 'geram18', 10.0],
            ['mesghal', 'mesghal', 10.0],
            ['sekee', 'sekee', 10.0],
            ['ons', 'ons', 1.0],
        ] as [$alias, $key, $div]) {
            $v = $extract($current, $key, $div);
            if ($v !== null) {
                $extras[$alias] = $v;
            }
        }

        $eurUsd = $extract($current, 'eur-usd-ask', 1.0);
        if ($eurUsd !== null && ($eurUsd < 0.7 || $eurUsd > 1.6)) {
            $eurUsd = null;
        }

        $sourceTs = null;
        foreach (['geram18', 'price_iqd', 'price_dollar_rl'] as $tsKey) {
            $tsVal = $current[$tsKey]['ts'] ?? null;
            if (is_string($tsVal) && trim($tsVal) !== '') {
                $sourceTs = trim($tsVal);
                break;
            }
        }

        return [
            'ok' => true,
            'source' => $label,
            'rates' => [
                'iqd' => $iqd,
                'usd' => $usd,
                'eur' => $eur,
            ],
            'extras' => $extras,
            'eurUsd' => $eurUsd,
            'sourceUpdatedAt' => $sourceTs,
        ];
    }

    return ['ok' => false, 'error' => $lastError];
}

/**
 * Parses a Baghdad/Erbil parallel USD/IQD quote from Shafaq News English article HTML.
 *
 * @return array<string, mixed>|null
 */
function iraqyar_parse_shafaq_en_article(string $html, string $articleUrl): ?array
{
    $decodedHtml = html_entity_decode($html, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    $published = null;
    if (preg_match('/"datePublished"\s*:\s*"([^"]+)"/i', $decodedHtml, $dm)) {
        $published = trim($dm[1]);
    }

    $plain = preg_replace('/<script\b[^>]*>.*?<\/script>/is', ' ', $decodedHtml) ?? $decodedHtml;
    $plain = preg_replace('/<style\b[^>]*>.*?<\/style>/is', ' ', $plain) ?? $plain;
    $plain = preg_replace('/\s+/u', ' ', strip_tags($plain)) ?? '';
    $plain = iraqyar_normalize_digits($plain);

    $kifah = null;
    $baghdadSell = null;
    $baghdadBuy = null;
    $erbilSell = null;
    $erbilBuy = null;

    if (preg_match('/(\d{3},\d{3})\s*(?:Iraqi\s+)?dinars?\s+per\s+\$?100[^.]{0,160}(?:Al-?Kifah|Kifah|Harithiya|central\s+exchanges?)/i', $plain, $m)) {
        $kifah = (int) str_replace(',', '', $m[1]);
    } elseif (preg_match('/(?:Al-?Kifah|Kifah|Harithiya)[^.]{0,160}?(\d{3},\d{3})\s*(?:Iraqi\s+)?dinars?/i', $plain, $m)) {
        $kifah = (int) str_replace(',', '', $m[1]);
    }

    if (preg_match('/Baghdad[^.]{0,160}?sold[^.]{0,80}?(\d{3},\d{3})[^.]{0,80}?bought[^.]{0,80}?(\d{3},\d{3})/i', $plain, $m)) {
        $baghdadSell = (int) str_replace(',', '', $m[1]);
        $baghdadBuy = (int) str_replace(',', '', $m[2]);
    } elseif (preg_match('/selling\s+price[^.]{0,100}?(\d{3},\d{3})[^.]{0,100}?buying\s+price[^.]{0,100}?(\d{3},\d{3})/i', $plain, $m)) {
        $baghdadSell = (int) str_replace(',', '', $m[1]);
        $baghdadBuy = (int) str_replace(',', '', $m[2]);
    }

    if (preg_match('/Erbil[^.]{0,160}?selling[^.]{0,80}?(\d{3},\d{3})[^.]{0,80}?buying[^.]{0,80}?(\d{3},\d{3})/i', $plain, $m)) {
        $erbilSell = (int) str_replace(',', '', $m[1]);
        $erbilBuy = (int) str_replace(',', '', $m[2]);
    }

    $central = $kifah ?? (($baghdadSell !== null && $baghdadBuy !== null) ? (int) round(($baghdadSell + $baghdadBuy) / 2.0) : null);
    if ($central === null || $central < 120000 || $central > 250000) {
        return null;
    }
    if ($baghdadBuy !== null && $baghdadSell !== null && ($baghdadBuy > $baghdadSell || ($baghdadSell - $baghdadBuy) > 10000)) {
        $baghdadBuy = null;
        $baghdadSell = null;
    }

    return [
        'per100' => $central,
        'rate' => round($central / 100.0, 2),
        'buyPer100' => $baghdadBuy,
        'sellPer100' => $baghdadSell,
        'buy' => $baghdadBuy !== null ? round($baghdadBuy / 100.0, 2) : null,
        'sell' => $baghdadSell !== null ? round($baghdadSell / 100.0, 2) : null,
        'erbilBuyPer100' => ($erbilBuy !== null && $erbilBuy >= 120000 && $erbilBuy <= 250000) ? $erbilBuy : null,
        'erbilSellPer100' => ($erbilSell !== null && $erbilSell >= 120000 && $erbilSell <= 250000) ? $erbilSell : null,
        'marketCity' => 'بغداد (بورس الکفاح و الحارثیه)',
        'source' => 'Shafaq News (Baghdad Al-Kifah)',
        'sourceUrl' => $articleUrl,
        'sourcePublishedAt' => $published,
    ];
}

/**
 * Parses a Baghdad/Erbil parallel USD/IQD quote from Shafaq News Arabic article HTML (fallback).
 *
 * @return array<string, mixed>|null
 */
function iraqyar_parse_shafaq_ar_article(string $html, string $articleUrl): ?array
{
    $decodedHtml = html_entity_decode($html, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    $published = null;
    if (preg_match('/"datePublished"\s*:\s*"([^"]+)"/i', $decodedHtml, $dm)) {
        $published = trim($dm[1]);
    }

    $plain = preg_replace('/<script\b[^>]*>.*?<\/script>/is', ' ', $decodedHtml) ?? $decodedHtml;
    $plain = preg_replace('/<style\b[^>]*>.*?<\/style>/is', ' ', $plain) ?? $plain;
    $plain = preg_replace('/\s+/u', ' ', strip_tags($plain)) ?? '';
    $plain = iraqyar_normalize_digits($plain);

    $kifah = null;
    $baghdadSell = null;
    $baghdadBuy = null;

    if (preg_match('/(?:الكفاح|الحارثية)[^.]{0,160}?(\d{3},\d{3})\s*دينار/u', $plain, $m)) {
        $kifah = (int) str_replace(',', '', $m[1]);
    }
    if (preg_match('/البيع[^.]{0,80}?(\d{3},\d{3})[^.]{0,100}?الشراء[^.]{0,80}?(\d{3},\d{3})/u', $plain, $m)) {
        $baghdadSell = (int) str_replace(',', '', $m[1]);
        $baghdadBuy = (int) str_replace(',', '', $m[2]);
    }

    $central = $kifah ?? (($baghdadSell !== null && $baghdadBuy !== null) ? (int) round(($baghdadSell + $baghdadBuy) / 2.0) : null);
    if ($central === null || $central < 120000 || $central > 250000) {
        return null;
    }
    if ($baghdadBuy !== null && $baghdadSell !== null && ($baghdadBuy > $baghdadSell || ($baghdadSell - $baghdadBuy) > 10000)) {
        $baghdadBuy = null;
        $baghdadSell = null;
    }

    return [
        'per100' => $central,
        'rate' => round($central / 100.0, 2),
        'buyPer100' => $baghdadBuy,
        'sellPer100' => $baghdadSell,
        'buy' => $baghdadBuy !== null ? round($baghdadBuy / 100.0, 2) : null,
        'sell' => $baghdadSell !== null ? round($baghdadSell / 100.0, 2) : null,
        'erbilBuyPer100' => null,
        'erbilSellPer100' => null,
        'marketCity' => 'بغداد (بورس الکفاح و الحارثیه)',
        'source' => 'Shafaq News AR (Baghdad Al-Kifah)',
        'sourceUrl' => $articleUrl,
        'sourcePublishedAt' => $published,
    ];
}

/**
 * Fetches live Iraq parallel market USD/IQD rate from Shafaq News (EN Economy index -> AR fallback).
 * Non-blocking: returns null on transient network/parse issues so Iran rates still succeed.
 *
 * @return array<string, mixed>|null
 */
function iraqyar_fetch_iraq_parallel_usd_iqd(): ?array
{
    // 1) Primary: Shafaq English Economy feed (clean structured prose for Baghdad Al-Kifah + Erbil)
    $enIndex = iraqyar_http_get_raw('https://shafaq.com/en/Economy', ['Accept: text/html'], 12, 1048576);
    if ($enIndex['ok']) {
        if (preg_match_all('/href="(\/en\/Economy\/[^"]+)"/i', $enIndex['body'], $matches)) {
            $seen = [];
            $tried = 0;
            foreach ($matches[1] as $rel) {
                if (isset($seen[$rel])) {
                    continue;
                }
                $seen[$rel] = true;
                if (!preg_match('/(?:usd-iqd|dollar|dinar|exchange-rates)/i', $rel)) {
                    continue;
                }
                $articleUrl = 'https://shafaq.com' . $rel;
                $articleResp = iraqyar_http_get_raw($articleUrl, ['Accept: text/html'], 12, 1048576);
                $tried++;
                if ($articleResp['ok']) {
                    $parsed = iraqyar_parse_shafaq_en_article($articleResp['body'], $articleUrl);
                    if ($parsed !== null) {
                        return $parsed;
                    }
                }
                if ($tried >= 3) {
                    break;
                }
            }
        }
    }

    // 2) Secondary fallback: Shafaq Arabic Economy links
    $arIndex = iraqyar_http_get_raw('https://shafaq.com/ar', ['Accept: text/html'], 12, 1048576);
    if ($arIndex['ok']) {
        if (preg_match_all('/href="(\/ar\/[^"]+)"/i', $arIndex['body'], $matches)) {
            $seen = [];
            $tried = 0;
            foreach ($matches[1] as $rel) {
                if (isset($seen[$rel])) {
                    continue;
                }
                $seen[$rel] = true;
                $decodedRel = rawurldecode($rel);
                if (!preg_match('/(?:الدولار|دولار|الدينار)/u', $decodedRel)) {
                    continue;
                }
                $articleUrl = 'https://shafaq.com' . $rel;
                $articleResp = iraqyar_http_get_raw($articleUrl, ['Accept: text/html'], 12, 1048576);
                $tried++;
                if ($articleResp['ok']) {
                    $parsed = iraqyar_parse_shafaq_ar_article($articleResp['body'], $articleUrl);
                    if ($parsed !== null) {
                        return $parsed;
                    }
                }
                if ($tried >= 2) {
                    break;
                }
            }
        }
    }

    return null;
}

/**
 * Fetches Central Bank of Iraq (CBI) official USD/IQD & EUR/IQD rates (cbi.iq primary -> open.er-api.com fallback).
 *
 * @return array{usdIqd: float, eurIqd: ?float, eurUsd: ?float, source: string, sourceUrl: string, sourcePublishedAt: ?string}|null
 */
function iraqyar_fetch_cbi_official_rates(): ?array
{
    // 1) Primary: Central Bank of Iraq official homepage table
    $cbiResp = iraqyar_http_get_raw('https://cbi.iq/', ['Accept: text/html'], 12, 1048576);
    if ($cbiResp['ok']) {
        $plain = preg_replace('/\s+/u', ' ', strip_tags(html_entity_decode($cbiResp['body'], ENT_QUOTES | ENT_HTML5, 'UTF-8'))) ?? '';
        $plain = iraqyar_normalize_digits($plain);
        $usdIqd = null;
        $eurIqd = null;

        if (preg_match('/\bUSD\s+(\d{3,4}(?:\.\d{1,4})?)/i', $plain, $m)) {
            $v = (float) $m[1];
            if ($v >= 1000.0 && $v <= 2200.0) {
                $usdIqd = round($v, 2);
            }
        }
        if (preg_match('/\bEUR\s+(\d{3,4}(?:\.\d{1,4})?)/i', $plain, $m)) {
            $v = (float) $m[1];
            if ($v >= 1000.0 && $v <= 2600.0) {
                $eurIqd = round($v, 2);
            }
        }
        if ($usdIqd !== null) {
            return [
                'usdIqd' => $usdIqd,
                'eurIqd' => $eurIqd,
                'eurUsd' => ($eurIqd !== null && $usdIqd > 0) ? round($eurIqd / $usdIqd, 4) : null,
                'source' => 'Central Bank of Iraq (CBI)',
                'sourceUrl' => 'https://cbi.iq/',
                'sourcePublishedAt' => null,
            ];
        }
    }

    // 2) Secondary fallback: open.er-api.com official/interbank reference feed
    $erResp = iraqyar_http_get_raw('https://open.er-api.com/v6/latest/USD', ['Accept: application/json'], 12, 524288);
    if ($erResp['ok']) {
        $decoded = json_decode($erResp['body'], true);
        if (is_array($decoded) && is_array($decoded['rates'] ?? null)) {
            $iqdRate = iraqyar_to_positive_number($decoded['rates']['IQD'] ?? null);
            $eurPerUsd = iraqyar_to_positive_number($decoded['rates']['EUR'] ?? null);
            if ($iqdRate !== null && $iqdRate >= 1000.0 && $iqdRate <= 2200.0) {
                $eurUsd = ($eurPerUsd !== null && $eurPerUsd > 0.5 && $eurPerUsd < 1.5) ? round(1.0 / $eurPerUsd, 4) : null;
                $eurIqd = $eurUsd !== null ? round($iqdRate * $eurUsd, 2) : null;
                return [
                    'usdIqd' => round($iqdRate, 2),
                    'eurIqd' => $eurIqd,
                    'eurUsd' => $eurUsd,
                    'source' => 'Open Exchange Rates (Official Ref)',
                    'sourceUrl' => 'https://open.er-api.com/v6/latest/USD',
                    'sourcePublishedAt' => is_string($decoded['time_last_update_utc'] ?? null) ? trim($decoded['time_last_update_utc']) : null,
                ];
            }
        }
    }

    return null;
}

/**
 * Validates and atomically updates public_html/data/rates.json (Schema v3) via single-flight lock & global cooldown.
 * Fetches Iran TGJU + Iraq Parallel (Shafaq) + CBI Official (non-blocking preservation of previous Iraq pairs on transient error).
 *
 * @return array{ok: bool, refreshed: bool, cooldownRemainingSec: int, error?: string, rates: ?array<string, mixed>}
 */
function iraqyar_refresh_rates_live(bool $bypassCooldown = false): array
{
    $cfg = iraqyar_config();
    $cooldown = max(30, (int) ($cfg['rates_refresh_cooldown'] ?? 180));
    $metaPath = rtrim((string) $cfg['storage_dir'], '/\\') . '/rates_refresh_meta.json';
    $now = time();

    if (!$bypassCooldown && @is_file($metaPath) && @is_readable($metaPath)) {
        $metaRaw = @file_get_contents($metaPath);
        $meta = is_string($metaRaw) ? json_decode($metaRaw, true) : null;
        if (is_array($meta)) {
            $lastAttempt = (int) ($meta['lastAttemptAt'] ?? 0);
            $elapsed = $now - $lastAttempt;
            if ($lastAttempt > 0 && $elapsed < $cooldown) {
                return [
                    'ok' => true,
                    'refreshed' => false,
                    'cooldownRemainingSec' => max(1, $cooldown - $elapsed),
                    'rates' => iraqyar_read_unified_rates(),
                ];
            }
        }
    }

    $lock = iraqyar_acquire_refresh_lock('rates_live_refresh');
    try {
        $nowAfterLock = time();
        if (!$bypassCooldown && @is_file($metaPath) && @is_readable($metaPath)) {
            $metaRaw = @file_get_contents($metaPath);
            $meta = is_string($metaRaw) ? json_decode($metaRaw, true) : null;
            if (is_array($meta)) {
                $lastAttempt = (int) ($meta['lastAttemptAt'] ?? 0);
                $elapsed = $nowAfterLock - $lastAttempt;
                if ($lastAttempt > 0 && $elapsed < $cooldown) {
                    iraqyar_release_refresh_lock($lock);
                    return [
                        'ok' => true,
                        'refreshed' => false,
                        'cooldownRemainingSec' => max(1, $cooldown - $elapsed),
                        'rates' => iraqyar_read_unified_rates(),
                    ];
                }
            }
        }

        @file_put_contents(
            $metaPath,
            (string) json_encode(['lastAttemptAt' => $nowAfterLock, 'updatedAtUtc' => gmdate('c', $nowAfterLock)]),
            LOCK_EX
        );

        $existing = iraqyar_read_unified_rates();
        $existingPairs = (is_array($existing) && is_array($existing['pairs'] ?? null)) ? $existing['pairs'] : [];

        $fetched = iraqyar_fetch_tgju_direct();
        if (!$fetched['ok']) {
            iraqyar_release_refresh_lock($lock);
            return [
                'ok' => false,
                'refreshed' => false,
                'cooldownRemainingSec' => 0,
                'error' => (string) ($fetched['error'] ?? 'ارتباط با منبع نرخ برقرار نشد.'),
                'rates' => $existing,
            ];
        }

        $iqd = round((float) $fetched['rates']['iqd'], 1);
        $usd = (int) round((float) $fetched['rates']['usd']);
        $eur = (int) round((float) $fetched['rates']['eur']);

        if ($iqd < 50.0 || $iqd > 1000.0 || $usd < 50000 || $usd > 1500000 || $eur < 50000 || $eur > 1800000) {
            iraqyar_release_refresh_lock($lock);
            return [
                'ok' => false,
                'refreshed' => false,
                'cooldownRemainingSec' => 0,
                'error' => 'اعداد دریافتی از منبع خارج از بازه منطقی بودند و ذخیره نشدند.',
                'rates' => $existing,
            ];
        }

        $iqdPerUsdIran = $usd / $iqd;
        $eurToUsdIran = $eur / $usd;
        if ($iqdPerUsdIran < 400.0 || $iqdPerUsdIran > 4000.0 || $eurToUsdIran < 0.5 || $eurToUsdIran > 2.0) {
            iraqyar_release_refresh_lock($lock);
            return [
                'ok' => false,
                'refreshed' => false,
                'cooldownRemainingSec' => 0,
                'error' => 'نسبت میان ارزهای دریافتی نامعتبر بود؛ نرخ قبلی حفظ شد.',
                'rates' => $existing,
            ];
        }

        // Anomaly Quarantine Guard against existing non-seed live file (> 15% single-step jump rejected)
        if (is_array($existing) && empty($existing['isSeedFallback'])) {
            $checks = [
                [$existing['tomanPerDinar'] ?? null, $iqd],
                [$existing['tomanPerDollar'] ?? null, (float) $usd],
                [$existing['tomanPerEuro'] ?? null, (float) $eur],
            ];
            foreach ($checks as [$oldV, $newV]) {
                if (is_numeric($oldV) && (float) $oldV > 0) {
                    $jumpPct = abs($newV - (float) $oldV) / (float) $oldV * 100.0;
                    if ($jumpPct > 15.0) {
                        iraqyar_release_refresh_lock($lock);
                        return [
                            'ok' => false,
                            'refreshed' => false,
                            'cooldownRemainingSec' => 0,
                            'error' => 'جهش غیرعادی بیش از ۱۵٪ در نرخ دریافتی شناسایی و قرنطینه شد؛ نرخ معتبر قبلی حفظ شد.',
                            'rates' => $existing,
                        ];
                    }
                }
            }
        }

        $extras = is_array($fetched['extras'] ?? null) ? $fetched['extras'] : [];
        $validateExtra = static function (?float $val, float $min, float $max, int $decimals, mixed $prev): mixed {
            if ($val !== null && is_finite($val) && $val >= $min && $val <= $max) {
                return $decimals === 0 ? (int) round($val) : round($val, $decimals);
            }
            if (is_numeric($prev) && (float) $prev >= $min && (float) $prev <= $max) {
                return $decimals === 0 ? (int) round((float) $prev) : round((float) $prev, $decimals);
            }
            return null;
        };

        $gold18 = $validateExtra($extras['gold18'] ?? null, 2000000.0, 500000000.0, 0, $existing['tehranGold18kToman'] ?? null);
        $mesghal = $validateExtra($extras['mesghal'] ?? null, 8000000.0, 2000000000.0, 0, $existing['tehranGoldMesghalToman'] ?? null);
        $sekee = $validateExtra($extras['sekee'] ?? null, 20000000.0, 5000000000.0, 0, $existing['tehranEmamiCoinToman'] ?? null);
        $ons = $validateExtra($extras['ons'] ?? null, 1000.0, 20000.0, 2, $existing['globalGoldOunceUsd'] ?? null);

        if ($gold18 !== null && $mesghal !== null) {
            $ratio = (float) $mesghal / (float) $gold18;
            if ($ratio < 3.8 || $ratio > 4.8) {
                $mesghal = null;
            }
        }

        // Non-blocking multi-reference Iraq parallel & CBI official fetchers
        $iraqParallel = iraqyar_fetch_iraq_parallel_usd_iqd();
        $cbiOfficial = iraqyar_fetch_cbi_official_rates();

        $tehranTz = new DateTimeZone('Asia/Tehran');
        $tehranNow = new DateTimeImmutable('now', $tehranTz);
        $jalaliToday = iraqyar_gregorian_to_jalali(
            (int) $tehranNow->format('Y'),
            (int) $tehranNow->format('n'),
            (int) $tehranNow->format('j')
        );
        $tehranTime = $tehranNow->format('H:i');
        $utcNow = gmdate('c');
        $srcUpdated = is_string($fetched['sourceUpdatedAt'] ?? null) ? $fetched['sourceUpdatedAt'] : null;

        // Build Schema v3 pairs map
        $pairs = [
            'iqd_toman' => [
                'base' => 'IQD',
                'quote' => 'TOMAN',
                'rate' => $iqd,
                'buy' => null,
                'sell' => null,
                'unit' => 'toman_per_1_iqd',
                'marketType' => 'iran_free_market',
                'rateType' => 'direct',
                'source' => 'TGJU',
                'sourceUrl' => 'https://www.tgju.org/',
                'updatedAtJalali' => $jalaliToday,
                'updatedAtTime' => $tehranTime,
                'fetchedAtUtc' => $utcNow,
                'sourcePublishedAt' => $srcUpdated,
                'status' => 'fresh',
            ],
            'usd_toman' => [
                'base' => 'USD',
                'quote' => 'TOMAN',
                'rate' => $usd,
                'buy' => null,
                'sell' => null,
                'unit' => 'toman_per_1_usd',
                'marketType' => 'iran_free_market',
                'rateType' => 'direct',
                'source' => 'TGJU',
                'sourceUrl' => 'https://www.tgju.org/',
                'updatedAtJalali' => $jalaliToday,
                'updatedAtTime' => $tehranTime,
                'fetchedAtUtc' => $utcNow,
                'sourcePublishedAt' => $srcUpdated,
                'status' => 'fresh',
            ],
            'eur_toman' => [
                'base' => 'EUR',
                'quote' => 'TOMAN',
                'rate' => $eur,
                'buy' => null,
                'sell' => null,
                'unit' => 'toman_per_1_eur',
                'marketType' => 'iran_free_market',
                'rateType' => 'direct',
                'source' => 'TGJU',
                'sourceUrl' => 'https://www.tgju.org/',
                'updatedAtJalali' => $jalaliToday,
                'updatedAtTime' => $tehranTime,
                'fetchedAtUtc' => $utcNow,
                'sourcePublishedAt' => $srcUpdated,
                'status' => 'fresh',
            ],
        ];

        // Iraq parallel USD/IQD (Baghdad Al-Kifah) — or preserve previous valid record with original fetchedAtUtc
        if (is_array($iraqParallel)) {
            $pairs['usd_iqd_parallel'] = [
                'base' => 'USD',
                'quote' => 'IQD',
                'rate' => $iraqParallel['rate'],
                'per100' => $iraqParallel['per100'],
                'buy' => $iraqParallel['buy'],
                'sell' => $iraqParallel['sell'],
                'buyPer100' => $iraqParallel['buyPer100'],
                'sellPer100' => $iraqParallel['sellPer100'],
                'erbilBuyPer100' => $iraqParallel['erbilBuyPer100'],
                'erbilSellPer100' => $iraqParallel['erbilSellPer100'],
                'marketCity' => $iraqParallel['marketCity'],
                'unit' => 'iqd_per_1_usd',
                'marketType' => 'iraq_parallel_market',
                'rateType' => 'direct',
                'source' => $iraqParallel['source'],
                'sourceUrl' => $iraqParallel['sourceUrl'],
                'updatedAtJalali' => $jalaliToday,
                'updatedAtTime' => $tehranTime,
                'fetchedAtUtc' => $utcNow,
                'sourcePublishedAt' => $iraqParallel['sourcePublishedAt'],
                'status' => 'fresh',
            ];
        } elseif (isset($existingPairs['usd_iqd_parallel']) && is_array($existingPairs['usd_iqd_parallel']) && ($existingPairs['usd_iqd_parallel']['status'] ?? '') !== 'seed') {
            $pairs['usd_iqd_parallel'] = $existingPairs['usd_iqd_parallel'];
        }

        // CBI Official USD/IQD & EUR/IQD
        if (is_array($cbiOfficial)) {
            $pairs['usd_iqd_official'] = [
                'base' => 'USD',
                'quote' => 'IQD',
                'rate' => $cbiOfficial['usdIqd'],
                'per100' => (int) round($cbiOfficial['usdIqd'] * 100.0),
                'buy' => null,
                'sell' => null,
                'unit' => 'iqd_per_1_usd',
                'marketType' => 'iraq_official_cbi',
                'rateType' => 'official',
                'source' => $cbiOfficial['source'],
                'sourceUrl' => $cbiOfficial['sourceUrl'],
                'updatedAtJalali' => $jalaliToday,
                'updatedAtTime' => $tehranTime,
                'fetchedAtUtc' => $utcNow,
                'sourcePublishedAt' => $cbiOfficial['sourcePublishedAt'],
                'status' => 'fresh',
            ];
            if ($cbiOfficial['eurIqd'] !== null) {
                $pairs['eur_iqd_official'] = [
                    'base' => 'EUR',
                    'quote' => 'IQD',
                    'rate' => $cbiOfficial['eurIqd'],
                    'per100' => (int) round($cbiOfficial['eurIqd'] * 100.0),
                    'buy' => null,
                    'sell' => null,
                    'unit' => 'iqd_per_1_eur',
                    'marketType' => 'iraq_official_cbi',
                    'rateType' => 'official',
                    'source' => $cbiOfficial['source'],
                    'sourceUrl' => $cbiOfficial['sourceUrl'],
                    'updatedAtJalali' => $jalaliToday,
                    'updatedAtTime' => $tehranTime,
                    'fetchedAtUtc' => $utcNow,
                    'sourcePublishedAt' => $cbiOfficial['sourcePublishedAt'],
                    'status' => 'fresh',
                ];
            }
        } else {
            foreach (['usd_iqd_official', 'eur_iqd_official'] as $cbiKey) {
                if (isset($existingPairs[$cbiKey]) && is_array($existingPairs[$cbiKey]) && ($existingPairs[$cbiKey]['status'] ?? '') !== 'seed') {
                    $pairs[$cbiKey] = $existingPairs[$cbiKey];
                }
            }
        }

        // Global direct EUR/USD (from TGJU eur-usd-ask or CBI/ER-API)
        $eurUsdDirect = $fetched['eurUsd'] ?? ($cbiOfficial['eurUsd'] ?? null);
        if ($eurUsdDirect !== null && $eurUsdDirect >= 0.7 && $eurUsdDirect <= 1.6) {
            $pairs['eur_usd'] = [
                'base' => 'EUR',
                'quote' => 'USD',
                'rate' => round((float) $eurUsdDirect, 4),
                'buy' => null,
                'sell' => null,
                'unit' => 'usd_per_1_eur',
                'marketType' => 'global_direct',
                'rateType' => 'direct',
                'source' => isset($fetched['eurUsd']) && $fetched['eurUsd'] !== null ? 'TGJU (eur-usd-ask)' : ($cbiOfficial['source'] ?? 'Global Ref'),
                'sourceUrl' => 'https://www.tgju.org/',
                'updatedAtJalali' => $jalaliToday,
                'updatedAtTime' => $tehranTime,
                'fetchedAtUtc' => $utcNow,
                'sourcePublishedAt' => $srcUpdated,
                'status' => 'fresh',
            ];
        } elseif (isset($existingPairs['eur_usd']) && is_array($existingPairs['eur_usd']) && ($existingPairs['eur_usd']['status'] ?? '') !== 'seed') {
            $pairs['eur_usd'] = $existingPairs['eur_usd'];
        }

        // Computed Iraq Parallel EUR/IQD = usd_iqd_parallel * eur_usd (explicitly marked cross_estimated)
        $parallelUsdIqdRate = isset($pairs['usd_iqd_parallel']['rate']) ? (float) $pairs['usd_iqd_parallel']['rate'] : null;
        $eurUsdForCross = isset($pairs['eur_usd']['rate']) ? (float) $pairs['eur_usd']['rate'] : ($eur / $usd);
        if ($parallelUsdIqdRate !== null && $eurUsdForCross > 0.7 && $eurUsdForCross < 1.6) {
            $eurIqdEst = round($parallelUsdIqdRate * $eurUsdForCross, 2);
            $pairs['eur_iqd_parallel'] = [
                'base' => 'EUR',
                'quote' => 'IQD',
                'rate' => $eurIqdEst,
                'per100' => (int) round($eurIqdEst * 100.0),
                'buy' => null,
                'sell' => null,
                'unit' => 'iqd_per_1_eur',
                'marketType' => 'cross_estimated',
                'rateType' => 'cross_estimated',
                'source' => 'محاسباتی از دلار بازار آزاد عراق × یورو/دلار جهانی',
                'sourceUrl' => null,
                'updatedAtJalali' => $jalaliToday,
                'updatedAtTime' => $tehranTime,
                'fetchedAtUtc' => $pairs['usd_iqd_parallel']['fetchedAtUtc'] ?? $utcNow,
                'sourcePublishedAt' => $pairs['usd_iqd_parallel']['sourcePublishedAt'] ?? null,
                'status' => $pairs['usd_iqd_parallel']['status'] ?? 'fresh',
            ];
        }

        // Estimate Iraq 21K gold using direct Iraq parallel USD/IQD when available (fallback to Iran cross)
        $iraqGramEst = null;
        $iraqMithqalEst = null;
        $iraqGoldBasis = 'calculated_from_ounce_and_iran_cross_usd_iqd';
        if ($ons !== null && $iqd > 0) {
            $iqdPerUsdForGold = $parallelUsdIqdRate ?? ($usd / $iqd);
            $iraqGoldBasis = $parallelUsdIqdRate !== null
                ? 'calculated_from_ounce_and_iraq_parallel_usd_iqd'
                : 'calculated_from_ounce_and_iran_cross_usd_iqd';
            $usdPerGram21k = ((float) $ons / IRAQYAR_TROY_OUNCE_GRAMS) * (21.0 / 24.0);
            $rawGramIqd = $usdPerGram21k * $iqdPerUsdForGold;
            if (is_finite($rawGramIqd) && $rawGramIqd > 10000.0 && $rawGramIqd < 1000000.0) {
                $iraqGramEst = (int) (round($rawGramIqd / 250.0) * 250);
                $iraqMithqalEst = (int) (round(($rawGramIqd * IRAQYAR_MITHQAL_GRAMS) / 1000.0) * 1000);
            }
        }

        $cbiUsdIqdRate = isset($pairs['usd_iqd_official']['rate']) ? (float) $pairs['usd_iqd_official']['rate'] : null;
        $divergence = iraqyar_compute_divergence($iqd, (float) $usd, $parallelUsdIqdRate, $cbiUsdIqdRate);

        $payload = [
            'schemaVersion' => 3,
            'tomanPerDinar' => $iqd,
            'tomanPerDollar' => $usd,
            'tomanPerEuro' => $eur,
        ];
        if ($gold18 !== null) {
            $payload['tehranGold18kToman'] = $gold18;
        }
        if ($mesghal !== null) {
            $payload['tehranGoldMesghalToman'] = $mesghal;
        }
        if ($sekee !== null) {
            $payload['tehranEmamiCoinToman'] = $sekee;
        }
        if ($ons !== null) {
            $payload['globalGoldOunceUsd'] = $ons;
        }
        if ($iraqGramEst !== null) {
            $payload['iraqGold21kGramEstimatedIqd'] = $iraqGramEst;
        }
        if ($iraqMithqalEst !== null) {
            $payload['iraqGold21kMithqalEstimatedIqd'] = $iraqMithqalEst;
        }
        $payload['iraqGoldEstimateBasis'] = $iraqGoldBasis;
        $payload['pairs'] = $pairs;
        $payload['divergence'] = $divergence;
        $payload['updatedAt'] = $jalaliToday;
        $payload['updatedAtTime'] = $tehranTime;
        $payload['sourceUpdatedAt'] = $srcUpdated;
        $payload['fetchedAtUtc'] = $utcNow;
        $payload['storedAtUtc'] = $utcNow;
        $payload['source'] = (string) ($fetched['source'] ?? 'tgju-call1');
        $payload['goldSource'] = 'TGJU';
        $payload['isSeed'] = false;
        $payload['note'] = 'نرخ تقریبی بازار آزاد';

        $paths = iraqyar_rates_paths();
        $targetDir = dirname($paths['livePath']);
        if (!@is_dir($targetDir)) {
            @mkdir($targetDir, 0755, true);
        }

        $encoded = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT | JSON_PRESERVE_ZERO_FRACTION);
        if (!is_string($encoded)) {
            iraqyar_release_refresh_lock($lock);
            return [
                'ok' => false,
                'refreshed' => false,
                'cooldownRemainingSec' => 0,
                'error' => 'خطا در آماده‌سازی فایل نرخ.',
                'rates' => $existing,
            ];
        }

        $tmp = $paths['livePath'] . '.tmp.' . getmypid() . '.' . bin2hex(random_bytes(4));
        if (@file_put_contents($tmp, $encoded . "\n", LOCK_EX) !== false) {
            @chmod($tmp, 0644);
            if (!@rename($tmp, $paths['livePath'])) {
                @unlink($tmp);
            } else {
                iraqyar_record_rate_history($payload);
            }
        }

        iraqyar_release_refresh_lock($lock);
        return [
            'ok' => true,
            'refreshed' => true,
            'cooldownRemainingSec' => 0,
            'rates' => iraqyar_read_unified_rates(),
        ];
    } catch (Throwable) {
        iraqyar_release_refresh_lock($lock);
        return [
            'ok' => false,
            'refreshed' => false,
            'cooldownRemainingSec' => 0,
            'error' => 'خطای موقت در به‌روزرسانی نرخ رخ داد؛ آخرین نرخ معتبر حفظ شد.',
            'rates' => iraqyar_read_unified_rates(),
        ];
    }
}

/**
 * Records one daily FX & Gold snapshot in private SQLite (with JSON ring-buffer fallback).
 *
 * @param array<string, mixed> $payload
 */
function iraqyar_record_rate_history(array $payload): void
{
    $iqd = isset($payload['tomanPerDinar']) && is_numeric($payload['tomanPerDinar']) ? (float) $payload['tomanPerDinar'] : null;
    $usd = isset($payload['tomanPerDollar']) && is_numeric($payload['tomanPerDollar']) ? (int) round((float) $payload['tomanPerDollar']) : null;
    if ($iqd === null || $iqd <= 0 || $usd === null || $usd <= 0) {
        return;
    }

    $pairs = is_array($payload['pairs'] ?? null) ? $payload['pairs'] : [];
    $parallelPer100 = isset($pairs['usd_iqd_parallel']['per100']) && is_numeric($pairs['usd_iqd_parallel']['per100'])
        ? (int) round((float) $pairs['usd_iqd_parallel']['per100'])
        : null;
    $cbiPerUsd = isset($pairs['usd_iqd_official']['rate']) && is_numeric($pairs['usd_iqd_official']['rate'])
        ? round((float) $pairs['usd_iqd_official']['rate'], 2)
        : null;
    $divPct = isset($payload['divergence']['deltaPct']) && is_numeric($payload['divergence']['deltaPct'])
        ? round((float) $payload['divergence']['deltaPct'], 2)
        : null;
    $gold18 = isset($payload['tehranGold18kToman']) && is_numeric($payload['tehranGold18kToman'])
        ? (int) round((float) $payload['tehranGold18kToman'])
        : null;

    $dateUtc = gmdate('Y-m-d');
    $jalaliDate = is_string($payload['updatedAt'] ?? null) ? trim($payload['updatedAt']) : '';
    $iqd1000Toman = (int) round($iqd * 1000.0);
    $recordedAtUtc = gmdate('c');

    $cfg = iraqyar_config();
    $storageDir = rtrim((string) $cfg['storage_dir'], '/\\');
    if ($storageDir === '' || !@is_dir($storageDir) || !@is_writable($storageDir)) {
        return;
    }

    $hasSqlite = class_exists('PDO') && in_array('sqlite', PDO::getAvailableDrivers(), true);
    if ($hasSqlite) {
        try {
            $dbPath = $storageDir . '/rates_history.sqlite';
            $pdo = new PDO('sqlite:' . $dbPath, null, null, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_TIMEOUT => 5,
            ]);
            $pdo->exec('CREATE TABLE IF NOT EXISTS daily_rates (
                date_utc TEXT PRIMARY KEY,
                jalali_date TEXT NOT NULL,
                iqd_1000_toman INTEGER NOT NULL,
                usd_toman INTEGER NOT NULL,
                iraq_parallel_100 INTEGER,
                cbi_official_usd REAL,
                divergence_pct REAL,
                gold_18k_toman INTEGER,
                recorded_at_utc TEXT NOT NULL
            )');
            $stmt = $pdo->prepare('INSERT INTO daily_rates (
                date_utc, jalali_date, iqd_1000_toman, usd_toman, iraq_parallel_100, cbi_official_usd, divergence_pct, gold_18k_toman, recorded_at_utc
            ) VALUES (
                :date_utc, :jalali_date, :iqd_1000_toman, :usd_toman, :iraq_parallel_100, :cbi_official_usd, :divergence_pct, :gold_18k_toman, :recorded_at_utc
            ) ON CONFLICT(date_utc) DO UPDATE SET
                jalali_date = excluded.jalali_date,
                iqd_1000_toman = excluded.iqd_1000_toman,
                usd_toman = excluded.usd_toman,
                iraq_parallel_100 = COALESCE(excluded.iraq_parallel_100, daily_rates.iraq_parallel_100),
                cbi_official_usd = COALESCE(excluded.cbi_official_usd, daily_rates.cbi_official_usd),
                divergence_pct = COALESCE(excluded.divergence_pct, daily_rates.divergence_pct),
                gold_18k_toman = COALESCE(excluded.gold_18k_toman, daily_rates.gold_18k_toman),
                recorded_at_utc = excluded.recorded_at_utc');
            $stmt->execute([
                ':date_utc' => $dateUtc,
                ':jalali_date' => $jalaliDate,
                ':iqd_1000_toman' => $iqd1000Toman,
                ':usd_toman' => $usd,
                ':iraq_parallel_100' => $parallelPer100,
                ':cbi_official_usd' => $cbiPerUsd,
                ':divergence_pct' => $divPct,
                ':gold_18k_toman' => $gold18,
                ':recorded_at_utc' => $recordedAtUtc,
            ]);
            // Keep at most 180 days of history
            $pdo->exec("DELETE FROM daily_rates WHERE date_utc < date('now', '-180 days')");
            return;
        } catch (Throwable) {
            // Fall through to JSON ring buffer
        }
    }

    $jsonPath = $storageDir . '/rates_history.json';
    $list = [];
    if (@is_file($jsonPath) && @is_readable($jsonPath)) {
        $raw = @file_get_contents($jsonPath);
        $decoded = is_string($raw) ? json_decode($raw, true) : null;
        if (is_array($decoded)) {
            $list = $decoded;
        }
    }
    $entry = [
        'date' => $dateUtc,
        'jalaliDate' => $jalaliDate,
        'iqd1000Toman' => $iqd1000Toman,
        'usdToman' => $usd,
        'iraqParallelPer100Usd' => $parallelPer100,
        'cbiOfficialPerUsd' => $cbiPerUsd,
        'divergencePct' => $divPct,
        'gold18kToman' => $gold18,
    ];
    $replaced = false;
    foreach ($list as $idx => $row) {
        if (is_array($row) && ($row['date'] ?? '') === $dateUtc) {
            $list[$idx] = $entry;
            $replaced = true;
            break;
        }
    }
    if (!$replaced) {
        $list[] = $entry;
    }
    usort($list, static fn ($a, $b): int => strcmp((string) ($a['date'] ?? ''), (string) ($b['date'] ?? '')));
    if (count($list) > 180) {
        $list = array_slice($list, -180);
    }
    @file_put_contents($jsonPath, (string) json_encode($list, JSON_UNESCAPED_UNICODE), LOCK_EX);
}

/**
 * Reads up to $days daily rate history points from SQLite (or JSON fallback).
 *
 * @return array<int, array<string, mixed>>
 */
function iraqyar_read_rate_history(int $days = 30): array
{
    $limit = max(1, min(180, $days));
    $cfg = iraqyar_config();
    $storageDir = rtrim((string) $cfg['storage_dir'], '/\\');
    $points = [];

    $dbPath = $storageDir . '/rates_history.sqlite';
    $hasSqlite = class_exists('PDO') && in_array('sqlite', PDO::getAvailableDrivers(), true);
    if ($hasSqlite && @is_file($dbPath) && @is_readable($dbPath)) {
        try {
            $pdo = new PDO('sqlite:' . $dbPath, null, null, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_TIMEOUT => 5,
            ]);
            $stmt = $pdo->prepare('SELECT date_utc, jalali_date, iqd_1000_toman, usd_toman, iraq_parallel_100, cbi_official_usd, divergence_pct, gold_18k_toman
                FROM daily_rates
                ORDER BY date_utc DESC
                LIMIT :lim');
            $stmt->bindValue(':lim', $limit, PDO::PARAM_INT);
            $stmt->execute();
            $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
            if (is_array($rows)) {
                $rows = array_reverse($rows);
                foreach ($rows as $r) {
                    $points[] = [
                        'date' => (string) ($r['date_utc'] ?? ''),
                        'jalaliDate' => (string) ($r['jalali_date'] ?? ''),
                        'iqd1000Toman' => (int) ($r['iqd_1000_toman'] ?? 0),
                        'usdToman' => (int) ($r['usd_toman'] ?? 0),
                        'iraqParallelPer100Usd' => $r['iraq_parallel_100'] !== null ? (int) $r['iraq_parallel_100'] : null,
                        'cbiOfficialPerUsd' => $r['cbi_official_usd'] !== null ? (float) $r['cbi_official_usd'] : null,
                        'divergencePct' => $r['divergence_pct'] !== null ? (float) $r['divergence_pct'] : null,
                        'gold18kToman' => $r['gold_18k_toman'] !== null ? (int) $r['gold_18k_toman'] : null,
                    ];
                }
            }
        } catch (Throwable) {
            // Fall back to JSON
        }
    }

    if ($points === []) {
        $jsonPath = $storageDir . '/rates_history.json';
        if (@is_file($jsonPath) && @is_readable($jsonPath)) {
            $raw = @file_get_contents($jsonPath);
            $decoded = is_string($raw) ? json_decode($raw, true) : null;
            if (is_array($decoded)) {
                $points = array_slice($decoded, -$limit);
            }
        }
    }

    // Ensure at least today's snapshot is present when live rates.json exists
    if ($points === []) {
        $live = iraqyar_read_unified_rates();
        if (is_array($live) && isset($live['tomanPerDinar'], $live['tomanPerDollar'])) {
            $pairs = is_array($live['pairs'] ?? null) ? $live['pairs'] : [];
            $points[] = [
                'date' => gmdate('Y-m-d'),
                'jalaliDate' => (string) ($live['updatedAt'] ?? ''),
                'iqd1000Toman' => (int) round((float) $live['tomanPerDinar'] * 1000.0),
                'usdToman' => (int) round((float) $live['tomanPerDollar']),
                'iraqParallelPer100Usd' => isset($pairs['usd_iqd_parallel']['per100']) ? (int) $pairs['usd_iqd_parallel']['per100'] : null,
                'cbiOfficialPerUsd' => isset($pairs['usd_iqd_official']['rate']) ? (float) $pairs['usd_iqd_official']['rate'] : null,
                'divergencePct' => isset($live['divergence']['deltaPct']) ? (float) $live['divergence']['deltaPct'] : null,
                'gold18kToman' => isset($live['tehranGold18kToman']) ? (int) $live['tehranGold18kToman'] : null,
            ];
        }
    }

    return $points;
}
