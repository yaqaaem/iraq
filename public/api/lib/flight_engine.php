<?php
declare(strict_types=1);

/**
 * IraqYar (emam.my) — Resilient Multi-Source Flight Fare Engine (v7.2.0)
 *
 * Hardened for DirectAdmin shared PHP 8.0–8.4 hosts (including strict open_basedir):
 *   - Uses direct canonical 200-OK endpoints (trailing slashes on Pateh, kish4.ir for Charter724).
 *   - Implements safe manual HTTP 301/302/307/308 redirect resolution (up to 2 hops) so open_basedir
 *     disabling CURLOPT_FOLLOWLOCATION NEVER breaks upstream fetches.
 *   - Uses PHP 8.0–8.4 safe CURLOPT_WRITEFUNCTION byte cap (no strict-types TypeError from CURLOPT_PROGRESSFUNCTION).
 *   - Queries 6 independent Iranian flight providers concurrently via curl_multi:
 *       1. Pateh SSR Schema.org floor (all 4 routes: IKA/MHD <-> NJF)
 *       2. Respina24 SSR calendar floor (all 4 routes)
 *       3. Charter724 canonical live charter board (kish4.ir — THR->NJF, MHD->NJF)
 *       4. MrBilit public flight JSON API (flight.atighgasht.com/api/Flights — all 4 routes)
 *       5. Safarmarket meta-search JSON API (safarmarket.com/api/flight/v3/search — all 4 routes)
 *       6. Pateh live bridge JSON API (api.pateh.com — all 4 routes fallback)
 *   - Zero AI quota, zero Composer dependencies, never fabricates prices.
 */

if (!defined('IRAQYAR_APP')) {
    http_response_code(403);
    exit;
}

const IRAQYAR_FLIGHT_MIN_TOMAN = 2000000;   // 2M Toman sanity floor
const IRAQYAR_FLIGHT_MAX_TOMAN = 60000000;  // 60M Toman sanity ceiling
const IRAQYAR_FLIGHT_MAX_BODY  = 1800000;   // 1.8 MB safety cap per upstream response

/**
 * Convert Western ASCII digits to Persian digits for clean Persian UI labels.
 */
function iraqyar_to_persian_digits(string|int $value): string
{
    $en = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
    $fa = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
    return str_replace($en, $fa, (string) $value);
}

/**
 * Canonical route metadata for all 4 IraqYar Iran <-> Najaf routes.
 * Note: Pateh URLs include trailing slash to return direct HTTP 200 without 301 redirect.
 *
 * @return array<string, array<string, string>>
 */
function iraqyar_flight_routes_meta(): array
{
    return [
        'THR-NJF' => [
            'routeTitleFa' => 'تهران ← نجف',
            'originFa' => 'تهران',
            'destinationFa' => 'نجف',
            'originIata' => 'THR',
            'destIata' => 'NJF',
            'patehOrigin' => 'IKA',
            'patehDest' => 'NJF',
            'patehUrl' => 'https://www.pateh.com/flight/int-ika-njf/',
            'respinaUrl' => 'https://respina24.ir/flight/IKA-NJF',
            'charterSlug' => 'Ticket-Tehran-Najaf.html',
            'charterUrl' => 'https://www.charter724.com/Ticket-Tehran-Najaf.html',
            'kish4Url' => 'https://kish4.ir/Ticket-Tehran-Najaf.html',
            'alibabaUrl' => 'https://www.alibaba.ir/international/THR-NJF',
            'mrbilitUrl' => 'https://mrbilit.com/flights/THR-NJF',
            'sepehrUrl' => 'https://sepehr360.ir/fa/flight/THR-NJF',
            'safarmarketUrl' => 'https://safarmarket.com/flights/thr-njf',
        ],
        'NJF-THR' => [
            'routeTitleFa' => 'نجف ← تهران',
            'originFa' => 'نجف',
            'destinationFa' => 'تهران',
            'originIata' => 'NJF',
            'destIata' => 'THR',
            'patehOrigin' => 'NJF',
            'patehDest' => 'IKA',
            'patehUrl' => 'https://www.pateh.com/flight/int-njf-ika/',
            'respinaUrl' => 'https://respina24.ir/flight/NJF-IKA',
            'charterSlug' => 'Ticket-Najaf-Tehran.html',
            'charterUrl' => 'https://www.charter724.com/Ticket-Najaf-Tehran.html',
            'kish4Url' => 'https://kish4.ir/Ticket-Najaf-Tehran.html',
            'alibabaUrl' => 'https://www.alibaba.ir/international/NJF-THR',
            'mrbilitUrl' => 'https://mrbilit.com/flights/NJF-THR',
            'sepehrUrl' => 'https://sepehr360.ir/fa/flight/NJF-THR',
            'safarmarketUrl' => 'https://safarmarket.com/flights/njf-thr',
        ],
        'MHD-NJF' => [
            'routeTitleFa' => 'مشهد ← نجف',
            'originFa' => 'مشهد',
            'destinationFa' => 'نجف',
            'originIata' => 'MHD',
            'destIata' => 'NJF',
            'patehOrigin' => 'MHD',
            'patehDest' => 'NJF',
            'patehUrl' => 'https://www.pateh.com/flight/int-mhd-njf/',
            'respinaUrl' => 'https://respina24.ir/flight/MHD-NJF',
            'charterSlug' => 'Ticket-Mashhad-Najaf.html',
            'charterUrl' => 'https://www.charter724.com/Ticket-Mashhad-Najaf.html',
            'kish4Url' => 'https://kish4.ir/Ticket-Mashhad-Najaf.html',
            'alibabaUrl' => 'https://www.alibaba.ir/international/MHD-NJF',
            'mrbilitUrl' => 'https://mrbilit.com/flights/MHD-NJF',
            'sepehrUrl' => 'https://sepehr360.ir/fa/flight/MHD-NJF',
            'safarmarketUrl' => 'https://safarmarket.com/flights/mhd-njf',
        ],
        'NJF-MHD' => [
            'routeTitleFa' => 'نجف ← مشهد',
            'originFa' => 'نجف',
            'destinationFa' => 'مشهد',
            'originIata' => 'NJF',
            'destIata' => 'MHD',
            'patehOrigin' => 'NJF',
            'patehDest' => 'MHD',
            'patehUrl' => 'https://www.pateh.com/flight/int-njf-mhd/',
            'respinaUrl' => 'https://respina24.ir/flight/NJF-MHD',
            'charterSlug' => 'Ticket-Najaf-Mashhad.html',
            'charterUrl' => 'https://www.charter724.com/Ticket-Najaf-Mashhad.html',
            'kish4Url' => 'https://kish4.ir/Ticket-Najaf-Mashhad.html',
            'alibabaUrl' => 'https://www.alibaba.ir/international/NJF-MHD',
            'mrbilitUrl' => 'https://mrbilit.com/flights/NJF-MHD',
            'sepehrUrl' => 'https://sepehr360.ir/fa/flight/NJF-MHD',
            'safarmarketUrl' => 'https://safarmarket.com/flights/njf-mhd',
        ],
    ];
}

/**
 * Normalize a raw numeric price (in thousands-of-Toman, Toman, or Rial) into Toman.
 */
function iraqyar_normalize_flight_price_toman(mixed $raw, string $unitHint = 'auto'): ?int
{
    if (is_int($raw) || is_float($raw)) {
        if (!is_finite((float) $raw) || $raw <= 0) {
            return null;
        }
        $val = (int) round((float) $raw);
    } elseif (is_string($raw)) {
        $map = [
            '۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4',
            '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9',
            '٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4',
            '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9',
        ];
        $ascii = strtr($raw, $map);
        $digits = preg_replace('/[^\d]/', '', $ascii);
        if (!is_string($digits) || $digits === '' || strlen($digits) > 12) {
            return null;
        }
        $val = (int) $digits;
    } else {
        return null;
    }

    if ($val <= 0) {
        return null;
    }

    if ($unitHint === 'rial') {
        $toman = (int) round($val / 10);
    } elseif ($unitHint === 'thousands_toman') {
        $toman = ($val >= 1000 && $val <= 60000) ? ($val * 1000) : $val;
    } elseif ($unitHint === 'toman') {
        $toman = $val;
    } else {
        if ($val >= 2000 && $val <= 60000) {
            $toman = $val * 1000;
        } elseif ($val >= IRAQYAR_FLIGHT_MIN_TOMAN && $val <= IRAQYAR_FLIGHT_MAX_TOMAN) {
            $toman = $val;
        } elseif ($val > IRAQYAR_FLIGHT_MAX_TOMAN && $val <= IRAQYAR_FLIGHT_MAX_TOMAN * 10) {
            $toman = (int) round($val / 10);
        } else {
            return null;
        }
    }

    if ($toman < IRAQYAR_FLIGHT_MIN_TOMAN || $toman > IRAQYAR_FLIGHT_MAX_TOMAN) {
        return null;
    }

    return $toman;
}

/**
 * Resolves a redirect Location header against the originating HTTPS URL.
 */
function iraqyar_resolve_redirect_url(string $baseUrl, string $location): ?string
{
    $loc = trim($location);
    if ($loc === '') {
        return null;
    }
    if (preg_match('/^https:\/\//i', $loc) === 1) {
        return $loc;
    }
    $parts = parse_url($baseUrl);
    if (!is_array($parts) || empty($parts['host'])) {
        return null;
    }
    $scheme = 'https';
    $host = (string) $parts['host'];
    $port = isset($parts['port']) ? (':' . (int) $parts['port']) : '';
    if (str_starts_with($loc, '//')) {
        return $scheme . ':' . $loc;
    }
    if (str_starts_with($loc, '/')) {
        return $scheme . '://' . $host . $port . $loc;
    }
    $basePath = (string) ($parts['path'] ?? '/');
    $dir = rtrim(dirname($basePath), '/');
    return $scheme . '://' . $host . $port . $dir . '/' . $loc;
}

/**
 * Executes a single concurrent batch of allowlisted HTTPS requests with PHP 8.0–8.4 safe
 * byte limits and manual redirect capture (immune to DirectAdmin open_basedir restrictions).
 *
 * @param array<string, array{url: string, method?: string, headers?: array<int, string>, body?: string, timeout?: int}> $requests
 * @return array<string, array{ok: bool, status: int, body: string, redirect: string, error: string}>
 */
function iraqyar_flight_multi_fetch_once(array $requests): array
{
    $results = [];
    if ($requests === [] || !function_exists('curl_multi_init')) {
        foreach ($requests as $key => $_) {
            $results[$key] = ['ok' => false, 'status' => 0, 'body' => '', 'redirect' => '', 'error' => 'curl_unavailable'];
        }
        return $results;
    }

    $mh = curl_multi_init();
    $handles = [];
    $buffers = [];
    $redirects = [];

    foreach ($requests as $key => $req) {
        $url = (string) ($req['url'] ?? '');
        if (!iraqyar_is_allowed_upstream_url($url)) {
            $results[$key] = ['ok' => false, 'status' => 0, 'body' => '', 'redirect' => '', 'error' => 'host_not_allowed'];
            continue;
        }

        $ch = curl_init($url);
        if ($ch === false) {
            $results[$key] = ['ok' => false, 'status' => 0, 'body' => '', 'redirect' => '', 'error' => 'curl_init_failed'];
            continue;
        }

        $buffers[$key] = '';
        $redirects[$key] = '';

        $timeout = max(4, min(14, (int) ($req['timeout'] ?? 9)));
        $method = strtoupper((string) ($req['method'] ?? 'GET'));
        $headers = array_merge([
            'Accept: text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
            'Accept-Language: fa-IR,fa;q=0.9,en;q=0.8',
        ], $req['headers'] ?? []);

        $opts = [
            CURLOPT_RETURNTRANSFER => false,
            CURLOPT_CONNECTTIMEOUT => min(5, $timeout),
            CURLOPT_TIMEOUT => $timeout,
            CURLOPT_ENCODING => '',
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_USERAGENT => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            CURLOPT_HTTPHEADER => $headers,
            CURLOPT_HEADERFUNCTION => static function ($curl, string $headerLine) use (&$redirects, $key): int {
                if (stripos($headerLine, 'Location:') === 0) {
                    $redirects[$key] = trim(substr($headerLine, 9));
                }
                return strlen($headerLine);
            },
            CURLOPT_WRITEFUNCTION => static function ($curl, string $chunk) use (&$buffers, $key): int {
                $len = strlen($chunk);
                if (strlen($buffers[$key]) + $len > IRAQYAR_FLIGHT_MAX_BODY) {
                    return 0; // cleanly abort oversized response
                }
                $buffers[$key] .= $chunk;
                return $len;
            },
        ];

        if ($method === 'POST') {
            $opts[CURLOPT_POST] = true;
            $opts[CURLOPT_POSTFIELDS] = (string) ($req['body'] ?? '{}');
        }

        curl_setopt_array($ch, $opts);
        curl_multi_add_handle($mh, $ch);
        $handles[$key] = $ch;
    }

    if ($handles !== []) {
        $running = null;
        do {
            $mrc = curl_multi_exec($mh, $running);
            if ($running > 0) {
                curl_multi_select($mh, 0.25);
            }
        } while ($running > 0 && $mrc === CURLM_OK);

        foreach ($handles as $key => $ch) {
            $body = $buffers[$key] ?? '';
            $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
            $err = curl_error($ch);
            $loc = $redirects[$key] ?? '';
            curl_multi_remove_handle($mh, $ch);
            curl_close($ch);

            if ($status >= 300 && $status < 400 && $loc !== '') {
                $results[$key] = [
                    'ok' => false,
                    'status' => $status,
                    'body' => '',
                    'redirect' => $loc,
                    'error' => 'http_' . $status,
                ];
            } elseif ($body === '' || $status < 200 || $status >= 400) {
                $results[$key] = [
                    'ok' => false,
                    'status' => $status,
                    'body' => '',
                    'redirect' => '',
                    'error' => $err !== '' ? $err : ('http_' . $status),
                ];
            } else {
                $results[$key] = [
                    'ok' => true,
                    'status' => $status,
                    'body' => $body,
                    'redirect' => '',
                    'error' => '',
                ];
            }
        }
    }

    curl_multi_close($mh);
    return $results;
}

/**
 * Concurrent multi-fetch with safe manual redirect resolution (up to 2 allowlisted hops).
 *
 * @param array<string, array{url: string, method?: string, headers?: array<int, string>, body?: string, timeout?: int}> $requests
 * @return array<string, array{ok: bool, status: int, body: string, error: string}>
 */
function iraqyar_flight_multi_fetch(array $requests): array
{
    $pending = $requests;
    $final = [];

    for ($hop = 0; $hop <= 2 && $pending !== []; $hop++) {
        $batch = iraqyar_flight_multi_fetch_once($pending);
        $nextPending = [];

        foreach ($batch as $key => $res) {
            if (!$res['ok'] && $res['redirect'] !== '' && $hop < 2) {
                $resolved = iraqyar_resolve_redirect_url((string) $pending[$key]['url'], $res['redirect']);
                if ($resolved !== null && iraqyar_is_allowed_upstream_url($resolved)) {
                    $nextReq = $pending[$key];
                    $nextReq['url'] = $resolved;
                    $nextPending[$key] = $nextReq;
                    continue;
                }
            }
            $final[$key] = [
                'ok' => $res['ok'],
                'status' => $res['status'],
                'body' => $res['body'],
                'error' => $res['error'],
            ];
        }
        $pending = $nextPending;
    }

    return $final;
}

/**
 * Parser 1: Charter724 / Kish4 charter board homepage HTML.
 * Correctly handles nested <span class="charteri"></span> inside <span class="price">.
 */
function iraqyar_parse_charter_board_price(string $html, string $slug): ?int
{
    $quotedSlug = preg_quote($slug, '/');
    $pattern = '/<a[^>]+href=["\'][^"\']*' . $quotedSlug . '["\'][^>]*>([\s\S]{0,900}?)<\/a>/i';
    if (!preg_match_all($pattern, $html, $matches)) {
        return null;
    }
    $prices = [];
    foreach ($matches[1] as $inner) {
        if (preg_match('/<span[^>]*class=["\'][^"\']*price[^"\']*["\'][^>]*>([\s\S]{1,160}?)(?:<\/span>|<span)/i', $inner, $pm)) {
            $parsed = iraqyar_normalize_flight_price_toman(strip_tags($pm[1]), 'thousands_toman');
            if ($parsed !== null) {
                $prices[] = $parsed;
            }
        }
    }
    return $prices === [] ? null : min($prices);
}

/**
 * Parser 2: Pateh SSR route page Schema.org AggregateOffer lowPrice (Rial -> Toman).
 */
function iraqyar_parse_pateh_ssr_price(string $html): ?int
{
    $prices = [];
    if (preg_match_all('/"lowPrice"\s*:\s*"?(\d{7,10})"?/i', $html, $m)) {
        foreach ($m[1] as $raw) {
            $toman = iraqyar_normalize_flight_price_toman($raw, 'rial');
            if ($toman !== null) {
                $prices[] = $toman;
            }
        }
    }
    return $prices === [] ? null : min($prices);
}

/**
 * Parser 3: Respina24 SSR calendar min_price JSON embedded in route HTML (Rial -> Toman).
 *
 * @return array{priceToman: int, dateHintFa: string}|null
 */
function iraqyar_parse_respina_ssr_price(string $html): ?array
{
    $prices = [];
    if (preg_match_all('/"min_price"\s*:\s*"?(\d{7,10})"?/i', $html, $m)) {
        foreach ($m[1] as $raw) {
            $toman = iraqyar_normalize_flight_price_toman($raw, 'rial');
            if ($toman !== null) {
                $prices[] = $toman;
            }
        }
    }
    if ($prices === []) {
        return null;
    }
    return [
        'priceToman' => min($prices),
        'dateHintFa' => 'کمترین نرخ تقویم روزهای نزدیک',
    ];
}

/**
 * Parser 4: MrBilit public flight JSON API (flight.atighgasht.com/api/Flights).
 *
 * @return array{priceToman: int, airlineFa: string}|null
 */
function iraqyar_parse_mrbilit_api_price(string $json): ?array
{
    $decoded = json_decode($json, true);
    if (!is_array($decoded) || !is_array($decoded['Flights'] ?? null)) {
        return null;
    }
    $bestPrice = null;
    $bestAirline = '';

    foreach ($decoded['Flights'] as $flight) {
        if (!is_array($flight)) {
            continue;
        }
        $airline = '';
        $seg0 = $flight['Segments'][0]['Legs'][0] ?? null;
        if (is_array($seg0)) {
            $airline = trim((string) ($seg0['Airline']['PersianTitle'] ?? ($seg0['AirlineCode'] ?? '')));
        }
        $priceEntries = is_array($flight['Prices'] ?? null) ? $flight['Prices'] : [];
        foreach ($priceEntries as $entry) {
            if (!is_array($entry)) {
                continue;
            }
            $raw = $entry['PassengerFares'][0]['TotalFare']
                ?? ($entry['TotalFare'] ?? ($entry['Price'] ?? null));
            $toman = iraqyar_normalize_flight_price_toman($raw, 'rial');
            if ($toman !== null && ($bestPrice === null || $toman < $bestPrice)) {
                $bestPrice = $toman;
                $bestAirline = $airline;
            }
        }
    }

    if ($bestPrice === null) {
        return null;
    }
    return [
        'priceToman' => $bestPrice,
        'airlineFa' => $bestAirline,
    ];
}

/**
 * Parser 5: Safarmarket meta-search JSON API (safarmarket.com/api/flight/v3/search).
 *
 * @return array{priceToman: int, providersCount: int}|null
 */
function iraqyar_parse_safarmarket_api_price(string $json): ?array
{
    $decoded = json_decode($json, true);
    $flights = $decoded['result']['flights'] ?? null;
    if (!is_array($flights)) {
        return null;
    }
    $bestPrice = null;
    $providerHits = 0;

    foreach ($flights as $flight) {
        if (!is_array($flight)) {
            continue;
        }
        $providers = is_array($flight['providers'] ?? null) ? $flight['providers'] : [];
        foreach ($providers as $prov) {
            if (!is_array($prov)) {
                continue;
            }
            $toman = iraqyar_normalize_flight_price_toman($prov['price'] ?? null, 'rial');
            if ($toman !== null) {
                $providerHits++;
                if ($bestPrice === null || $toman < $bestPrice) {
                    $bestPrice = $toman;
                }
            }
        }
    }

    if ($bestPrice === null) {
        return null;
    }
    return [
        'priceToman' => $bestPrice,
        'providersCount' => $providerHits,
    ];
}

/**
 * Parser 6: Pateh live bridge JSON API (api.pateh.com/gateway/api/v2/bridge/flight/search).
 *
 * @return array{priceToman: int, airlineFa: string}|null
 */
function iraqyar_parse_pateh_api_price(string $json): ?array
{
    $decoded = json_decode($json, true);
    $items = $decoded['items'] ?? null;
    if (!is_array($items)) {
        return null;
    }
    $bestPrice = null;
    $bestAirline = '';

    foreach ($items as $item) {
        if (!is_array($item)) {
            continue;
        }
        if (!empty($item['is_sold_out'])) {
            continue;
        }
        $rawFare = $item['fare'] ?? ($item['price'] ?? ($item['total_price'] ?? null));
        if (is_array($rawFare)) {
            $rawFare = $rawFare['total'] ?? ($rawFare['adult'] ?? ($rawFare['price'] ?? null));
        }
        $toman = iraqyar_normalize_flight_price_toman($rawFare, 'rial');
        if ($toman !== null && ($bestPrice === null || $toman < $bestPrice)) {
            $bestPrice = $toman;
            $bestAirline = trim((string) ($item['depart'][0]['airline_info']['name'] ?? ''));
        }
    }

    if ($bestPrice === null) {
        return null;
    }
    return [
        'priceToman' => $bestPrice,
        'airlineFa' => $bestAirline,
    ];
}

/**
 * Selects the best verified quote from a list of multi-source quotes for one route,
 * rejecting single extreme low outliers (< 40% of median) when 3+ quotes exist.
 *
 * @param array<int, array<string, mixed>> $quotes
 * @return array{best: array<string, mixed>|null, validQuotes: array<int, array<string, mixed>>}
 */
function iraqyar_select_best_flight_quote(array $quotes): array
{
    $valid = [];
    foreach ($quotes as $q) {
        $p = (int) ($q['priceToman'] ?? 0);
        if ($p >= IRAQYAR_FLIGHT_MIN_TOMAN && $p <= IRAQYAR_FLIGHT_MAX_TOMAN) {
            $valid[] = $q;
        }
    }
    if ($valid === []) {
        return ['best' => null, 'validQuotes' => []];
    }

    usort($valid, static fn (array $a, array $b): int => (int) $a['priceToman'] <=> (int) $b['priceToman']);

    if (count($valid) >= 3) {
        $prices = array_map(static fn (array $q): int => (int) $q['priceToman'], $valid);
        $mid = (int) floor(count($prices) / 2);
        $median = $prices[$mid];
        $filtered = array_values(array_filter(
            $valid,
            static fn (array $q): bool => (int) $q['priceToman'] >= (int) round($median * 0.40)
        ));
        if ($filtered !== []) {
            $valid = $filtered;
        }
    }

    return ['best' => $valid[0], 'validQuotes' => $valid];
}

/**
 * Executes the full multi-source flight fare collection across all 4 routes.
 *
 * @return array{
 *   quotesByRoute: array<string, array<int, array<string, mixed>>>,
 *   activeProviders: array<int, string>,
 *   checkedProvidersCount: int,
 *   anyNetworkSuccess: bool,
 *   diagnostics: array<string, string>
 * }
 */
function iraqyar_fetch_multisource_flights(bool $isCli = false): array
{
    $routes = iraqyar_flight_routes_meta();
    $quotesByRoute = [];
    foreach ($routes as $code => $_) {
        $quotesByRoute[$code] = [];
    }

    try {
        $tz = new DateTimeZone('Asia/Tehran');
        $depDate = (new DateTimeImmutable('now', $tz))->modify('+2 days')->format('Y-m-d');
    } catch (Throwable) {
        $depDate = gmdate('Y-m-d', time() + 2 * 86400);
    }

    // Phase 1: Direct 200-OK concurrent requests across 4 independent providers
    $phase1 = [
        'kish4_board' => [
            'url' => 'https://kish4.ir/',
            'timeout' => 8,
        ],
    ];

    foreach ($routes as $code => $meta) {
        $phase1['pateh_ssr_' . $code] = [
            'url' => $meta['patehUrl'],
            'timeout' => 8,
        ];
        $phase1['respina_ssr_' . $code] = [
            'url' => $meta['respinaUrl'],
            'timeout' => 8,
        ];
        $phase1['mrbilit_api_' . $code] = [
            'url' => 'https://flight.atighgasht.com/api/Flights',
            'method' => 'POST',
            'timeout' => 9,
            'headers' => ['Content-Type: application/json', 'Accept: application/json'],
            'body' => (string) json_encode([
                'AdultCount' => 1,
                'ChildCount' => 0,
                'InfantCount' => 0,
                'CabinClass' => 'All',
                'Routes' => [[
                    'OriginCode' => $meta['originIata'],
                    'DestinationCode' => $meta['destIata'],
                    'DepartureDate' => $depDate,
                ]],
                'BilitType' => 'All',
                'IncludeClosed' => false,
            ]),
        ];
    }

    $res1 = iraqyar_flight_multi_fetch($phase1);
    $anyNetworkSuccess = false;
    $activeProvidersMap = [];
    $diagnostics = [];

    foreach ($res1 as $k => $r) {
        if ($r['ok']) {
            $anyNetworkSuccess = true;
        } else {
            $diagnostics[$k] = $r['error'];
        }
    }

    $c724Html = $res1['kish4_board']['ok'] ? $res1['kish4_board']['body'] : '';

    foreach ($routes as $code => $meta) {
        if ($c724Html !== '') {
            $p = iraqyar_parse_charter_board_price($c724Html, $meta['charterSlug']);
            if ($p !== null) {
                $quotesByRoute[$code][] = [
                    'providerId' => 'charter724',
                    'providerLabelFa' => 'چارتر۷۲۴',
                    'priceToman' => $p,
                    'airlineFa' => '',
                    'dateHintFa' => 'کف نرخ تابلوی چارتر روزهای نزدیک',
                    'bookingUrl' => $meta['charterUrl'],
                    'kind' => 'calendar_floor',
                ];
                $activeProvidersMap['چارتر۷۲۴'] = true;
            }
        }

        $patehRes = $res1['pateh_ssr_' . $code] ?? null;
        if (is_array($patehRes) && $patehRes['ok']) {
            $p = iraqyar_parse_pateh_ssr_price($patehRes['body']);
            if ($p !== null) {
                $quotesByRoute[$code][] = [
                    'providerId' => 'pateh',
                    'providerLabelFa' => 'پته',
                    'priceToman' => $p,
                    'airlineFa' => '',
                    'dateHintFa' => 'کمترین نرخ تقویم پروازهای نزدیک',
                    'bookingUrl' => $meta['patehUrl'],
                    'kind' => 'calendar_floor',
                ];
                $activeProvidersMap['پته'] = true;
            }
        }

        $respRes = $res1['respina_ssr_' . $code] ?? null;
        if (is_array($respRes) && $respRes['ok']) {
            $parsed = iraqyar_parse_respina_ssr_price($respRes['body']);
            if ($parsed !== null) {
                $quotesByRoute[$code][] = [
                    'providerId' => 'respina24',
                    'providerLabelFa' => 'رسپینا۲۴',
                    'priceToman' => $parsed['priceToman'],
                    'airlineFa' => '',
                    'dateHintFa' => $parsed['dateHintFa'],
                    'bookingUrl' => $meta['respinaUrl'],
                    'kind' => 'calendar_floor',
                ];
                $activeProvidersMap['رسپینا۲۴'] = true;
            }
        }

        $mrRes = $res1['mrbilit_api_' . $code] ?? null;
        if (is_array($mrRes) && $mrRes['ok']) {
            $parsed = iraqyar_parse_mrbilit_api_price($mrRes['body']);
            if ($parsed !== null) {
                $quotesByRoute[$code][] = [
                    'providerId' => 'mrbilit',
                    'providerLabelFa' => 'مستربلیط',
                    'priceToman' => $parsed['priceToman'],
                    'airlineFa' => $parsed['airlineFa'],
                    'dateHintFa' => 'نرخ زنده پرواز نزدیک (' . $depDate . ')',
                    'bookingUrl' => $meta['mrbilitUrl'],
                    'kind' => 'live_search',
                ];
                $activeProvidersMap['مستربلیط'] = true;
            }
        }
    }

    // Phase 2: Safarmarket Meta-Search API + Pateh Live Bridge API for routes needing backup (or all routes in CLI)
    $phase2 = [];
    foreach ($routes as $code => $meta) {
        $qCount = count($quotesByRoute[$code]);
        if ($isCli || $qCount < 2) {
            $phase2['safarmarket_' . $code] = [
                'url' => 'https://safarmarket.com/api/flight/v3/search',
                'method' => 'POST',
                'timeout' => 9,
                'headers' => [
                    'Content-Type: application/json',
                    'Accept: application/json',
                    'Origin: https://safarmarket.com',
                    'Referer: https://safarmarket.com/',
                ],
                'body' => (string) json_encode([
                    'platform' => 'WEB_DESKTOP',
                    'productType' => 'IFLI',
                    'searchFilter' => [
                        'sourceAirportCode' => $meta['originIata'],
                        'targetAirportCode' => $meta['destIata'],
                        'leaveDate' => $depDate,
                        'adultCount' => 1,
                        'childCount' => 0,
                        'infantCount' => 0,
                        'economy' => true,
                        'business' => false,
                    ],
                ]),
            ];
        }
        if ($qCount === 0) {
            $phase2['pateh_api_' . $code] = [
                'url' => 'https://api.pateh.com/gateway/api/v2/bridge/flight/search?origin='
                    . rawurlencode($meta['patehOrigin'])
                    . '&destination=' . rawurlencode($meta['patehDest'])
                    . '&departure_date=' . rawurlencode($depDate)
                    . '&adult_count=1&child_count=0&infant_count=0&group_offers=true',
                'timeout' => 9,
                'headers' => [
                    'Accept: application/json',
                    'Origin: https://www.pateh.com',
                    'Referer: https://www.pateh.com/',
                ],
            ];
        }
    }

    if ($phase2 !== []) {
        $res2 = iraqyar_flight_multi_fetch($phase2);
        foreach ($res2 as $k => $r) {
            if ($r['ok']) {
                $anyNetworkSuccess = true;
            } else {
                $diagnostics[$k] = $r['error'];
            }
        }

        foreach ($routes as $code => $meta) {
            $smRes = $res2['safarmarket_' . $code] ?? null;
            if (is_array($smRes) && $smRes['ok']) {
                $parsed = iraqyar_parse_safarmarket_api_price($smRes['body']);
                if ($parsed !== null) {
                    $quotesByRoute[$code][] = [
                        'providerId' => 'safarmarket',
                        'providerLabelFa' => 'سفرمارکت',
                        'priceToman' => $parsed['priceToman'],
                        'airlineFa' => '',
                        'dateHintFa' => 'نرخ زنده متاسرچ (' . $depDate . ')',
                        'bookingUrl' => $meta['safarmarketUrl'],
                        'kind' => 'live_search',
                    ];
                    $activeProvidersMap['سفرمارکت'] = true;
                }
            }

            $paRes = $res2['pateh_api_' . $code] ?? null;
            if (is_array($paRes) && $paRes['ok']) {
                $parsed = iraqyar_parse_pateh_api_price($paRes['body']);
                if ($parsed !== null) {
                    $quotesByRoute[$code][] = [
                        'providerId' => 'pateh_api',
                        'providerLabelFa' => 'پته (API زنده)',
                        'priceToman' => $parsed['priceToman'],
                        'airlineFa' => $parsed['airlineFa'],
                        'dateHintFa' => 'نرخ زنده پرواز نزدیک (' . $depDate . ')',
                        'bookingUrl' => $meta['patehUrl'],
                        'kind' => 'live_search',
                    ];
                    $activeProvidersMap['پته'] = true;
                }
            }
        }
    }

    return [
        'quotesByRoute' => $quotesByRoute,
        'activeProviders' => array_keys($activeProvidersMap),
        'checkedProvidersCount' => $phase2 !== [] ? 6 : 4,
        'anyNetworkSuccess' => $anyNetworkSuccess,
        'diagnostics' => $diagnostics,
    ];
}
