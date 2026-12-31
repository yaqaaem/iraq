<?php
declare(strict_types=1);

/**
 * GET /api/weather-aqi?city=najaf
 * Zero-AI, key-free live weather, heat index & dust/AQI lookup for Iraqi cities via Open-Meteo.
 * Cached on disk for 30 minutes to keep shared DirectAdmin hosting fast and resilient.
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

$CITIES = [
    'نجف'    => ['slug' => 'najaf',    'lat' => 32.0000, 'lon' => 44.3360, 'label' => 'نجف اشرف'],
    'کربلا'  => ['slug' => 'karbala',  'lat' => 32.6160, 'lon' => 44.0249, 'label' => 'کربلای معلی'],
    'بغداد'  => ['slug' => 'baghdad',  'lat' => 33.3152, 'lon' => 44.3661, 'label' => 'بغداد'],
    'کاظمین' => ['slug' => 'kazemain', 'lat' => 33.3790, 'lon' => 44.3370, 'label' => 'کاظمین'],
    'سامرا'  => ['slug' => 'samarra',  'lat' => 34.1983, 'lon' => 43.8742, 'label' => 'سامرا'],
];

$rawCity = trim((string) ($_GET['city'] ?? 'نجف'));
$selectedKey = isset($CITIES[$rawCity]) ? $rawCity : 'نجف';
foreach ($CITIES as $k => $meta) {
    if (strtolower($rawCity) === $meta['slug']) {
        $selectedKey = $k;
        break;
    }
}
$cityMeta = $CITIES[$selectedKey];
$cacheKey = 'weather_aqi_' . $cityMeta['slug'];
$force = (($_GET['refresh'] ?? '') === '1');
$now = time();
$ttl = 1800; // 30 minutes

$cachedEnv = iraqyar_cache_read($cacheKey);
if (is_array($cachedEnv) && !$force && $now < (int) ($cachedEnv['expiresAt'] ?? 0)) {
    $out = $cachedEnv['payload'];
    $out['cached'] = true;
    $out['stale'] = false;
    iraqyar_json_response(200, $out);
}

function iraqyar_http_get_json(string $url): ?array
{
    if (!function_exists('curl_init')) {
        return null;
    }
    $ch = curl_init($url);
    if ($ch === false) {
        return null;
    }
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 10,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_USERAGENT => 'IraqYar/5.0 (+https://emam.my)',
        CURLOPT_HTTPHEADER => ['Accept: application/json'],
    ]);
    $raw = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if (!is_string($raw) || $status < 200 || $status >= 300) {
        return null;
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : null;
}

$lat = $cityMeta['lat'];
$lon = $cityMeta['lon'];

$weatherUrl = sprintf(
    'https://api.open-meteo.com/v1/forecast?latitude=%.4f&longitude=%.4f&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=Asia%%2FBaghdad&forecast_days=3',
    $lat,
    $lon
);
$aqiUrl = sprintf(
    'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=%.4f&longitude=%.4f&current=pm10,pm2_5,dust,european_aqi&timezone=Asia%%2FBaghdad',
    $lat,
    $lon
);

$weather = iraqyar_http_get_json($weatherUrl);
$aqi = iraqyar_http_get_json($aqiUrl);

if ($weather === null && $aqi === null) {
    $stale = iraqyar_cache_stale_fallback(
        $cachedEnv,
        'اتصال لحظه‌ای به سرویس هواشناسی برقرار نشد؛ آخرین داده ذخیره‌شده نمایش داده می‌شود.'
    );
    if ($stale !== null) {
        iraqyar_json_response(200, $stale);
    }
    iraqyar_json_response(503, [
        'ok' => false,
        'error' => 'دریافت زنده وضعیت هوا و گردوغبار در این لحظه ممکن نیست.',
    ]);
}

$currW = is_array($weather['current'] ?? null) ? $weather['current'] : [];
$currA = is_array($aqi['current'] ?? null) ? $aqi['current'] : [];
$daily = is_array($weather['daily'] ?? null) ? $weather['daily'] : [];

$tempC = isset($currW['temperature_2m']) && is_numeric($currW['temperature_2m']) ? round((float) $currW['temperature_2m'], 1) : null;
$feelsC = isset($currW['apparent_temperature']) && is_numeric($currW['apparent_temperature']) ? round((float) $currW['apparent_temperature'], 1) : null;
$humidity = isset($currW['relative_humidity_2m']) && is_numeric($currW['relative_humidity_2m']) ? (int) round((float) $currW['relative_humidity_2m']) : null;
$windKmh = isset($currW['wind_speed_10m']) && is_numeric($currW['wind_speed_10m']) ? round((float) $currW['wind_speed_10m'], 1) : null;
$pm10 = isset($currA['pm10']) && is_numeric($currA['pm10']) ? round((float) $currA['pm10'], 1) : null;
$pm25 = isset($currA['pm2_5']) && is_numeric($currA['pm2_5']) ? round((float) $currA['pm2_5'], 1) : null;
$dust = isset($currA['dust']) && is_numeric($currA['dust']) ? round((float) $currA['dust'], 1) : null;
$eaqi = isset($currA['european_aqi']) && is_numeric($currA['european_aqi']) ? (int) round((float) $currA['european_aqi']) : null;

$dustLevel = 'normal';
$advisoryFa = 'شرایط هوا برای تردد روزمره و سفر بین‌شهری مناسب است.';
if (($dust !== null && $dust >= 250) || ($pm10 !== null && $pm10 >= 150) || ($eaqi !== null && $eaqi >= 100)) {
    $dustLevel = 'severe';
    $advisoryFa = 'هشدار گردوغبار شدید: ماسک فیلتردار بزنید، از تردد غیرضروری جاده‌ای و حضور بیماران تنفسی در فضای باز خودداری کنید.';
} elseif (($dust !== null && $dust >= 90) || ($pm10 !== null && $pm10 >= 75) || ($eaqi !== null && $eaqi >= 60)) {
    $dustLevel = 'moderate';
    $advisoryFa = 'هوای غبارآلود و ناسالم برای گروه‌های حساس: در ترددهای بیرونی و مسیر نجف–کربلا احتیاط کنید و آب کافی بنوشید.';
} elseif ($tempC !== null && $tempC >= 43) {
    $dustLevel = 'heat';
    $advisoryFa = 'گرمای شدید هوا: از تردد پیاده بین ساعات ۱۱ تا ۱۶ پرهیز کنید و نوشیدن آب و الکترولیت را جدی بگیرید.';
}

$forecastDays = [];
$dates = is_array($daily['time'] ?? null) ? $daily['time'] : [];
$maxs = is_array($daily['temperature_2m_max'] ?? null) ? $daily['temperature_2m_max'] : [];
$mins = is_array($daily['temperature_2m_min'] ?? null) ? $daily['temperature_2m_min'] : [];
for ($i = 0; $i < min(3, count($dates)); $i++) {
    $forecastDays[] = [
        'date' => (string) $dates[$i],
        'maxC' => isset($maxs[$i]) && is_numeric($maxs[$i]) ? round((float) $maxs[$i], 1) : null,
        'minC' => isset($mins[$i]) && is_numeric($mins[$i]) ? round((float) $mins[$i], 1) : null,
    ];
}

$payload = [
    'ok' => true,
    'city' => $selectedKey,
    'cityLabel' => $cityMeta['label'],
    'temperatureC' => $tempC,
    'apparentTempC' => $feelsC,
    'humidityPct' => $humidity,
    'windKmh' => $windKmh,
    'pm10' => $pm10,
    'pm25' => $pm25,
    'dustUgM3' => $dust,
    'aqi' => $eaqi,
    'dustLevel' => $dustLevel,
    'advisoryFa' => $advisoryFa,
    'forecast' => $forecastDays,
    'source' => 'Open-Meteo (Weather & Air Quality)',
    'fetchedAt' => gmdate('c'),
    'cached' => false,
    'stale' => false,
];

iraqyar_cache_write($cacheKey, $payload, $ttl);
iraqyar_json_response(200, $payload);
