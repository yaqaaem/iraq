<?php
declare(strict_types=1);

/**
 * GET /api/gold-live
 * Live Tehran 18K Gold & Iraq 21K Gold comparator via direct PHP cURL -> Gemini Search Grounding.
 */

define('IRAQYAR_APP', true);
require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/cache.php';
require_once __DIR__ . '/lib/gemini.php';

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
$forceAi = (($_GET['forceAi'] ?? '') === '1');

// Primary zero-quota source: self-hosted /public_html/data/rates.json populated by the user's TGJU cron job
if (!$forceAi) {
    $ratesPath = rtrim((string) ($cfg['_public_html_dir'] ?? ''), '/\\') . '/data/rates.json';
    if (is_file($ratesPath) && is_readable($ratesPath)) {
        $rawRatesJson = @file_get_contents($ratesPath);
        if (is_string($rawRatesJson) && trim($rawRatesJson) !== '') {
            $ratesData = json_decode($rawRatesJson, true);
            if (is_array($ratesData)) {
                $fileGram18k = iraqyar_to_positive_number($ratesData['tehranGold18kToman'] ?? null);
                $fileMesghal = iraqyar_to_positive_number($ratesData['tehranGoldMesghalToman'] ?? null);
                $fileCoin = iraqyar_to_positive_number($ratesData['tehranEmamiCoinToman'] ?? null);
                $fileOunce = iraqyar_to_positive_number($ratesData['globalGoldOunceUsd'] ?? null);
                $fileIraqMithqal = iraqyar_to_positive_number($ratesData['iraqGold21kMithqalEstimatedIqd'] ?? null);

                if ($fileGram18k !== null || $fileMesghal !== null) {
                    $resolvedGram18k = $fileGram18k !== null
                        ? (int) round($fileGram18k)
                        : (int) round($fileMesghal / 4.3318);
                    $updatedDate = is_string($ratesData['updatedAt'] ?? null) ? trim($ratesData['updatedAt']) : '';
                    $updatedTime = is_string($ratesData['updatedAtTime'] ?? null) ? trim($ratesData['updatedAtTime']) : '';
                    $goldSource = is_string($ratesData['goldSource'] ?? null) && trim($ratesData['goldSource']) !== ''
                        ? trim($ratesData['goldSource'])
                        : 'TGJU';
                    $mtime = @filemtime($ratesPath);
                    $stampText = trim($updatedDate . ($updatedTime !== '' ? ' ساعت ' . $updatedTime : ''));

                    iraqyar_json_response(200, [
                        'ok' => true,
                        'iran18kGramToman' => $resolvedGram18k,
                        'iranMesghalToman' => $fileMesghal !== null ? (int) round($fileMesghal) : null,
                        'iranEmamiCoinToman' => $fileCoin !== null ? (int) round($fileCoin) : null,
                        'globalGoldOunceUsd' => $fileOunce !== null ? round($fileOunce, 2) : null,
                        'iraq21kMithqalIqd' => $fileIraqMithqal !== null ? (int) round($fileIraqMithqal) : null,
                        'summaryFa' => 'نرخ روز طلای ۱۸ عیار، مثقال و سکه تهران از جدول نرخ‌های به‌روزرسانی‌شده دریافت شد' . ($stampText !== '' ? ' (' . $stampText . ').' : '.'),
                        'fetchedAt' => is_int($mtime) && $mtime > 0 ? gmdate('c', $mtime) : gmdate('c'),
                        'sources' => [
                            [
                                'url' => 'https://www.tgju.org/',
                                'title' => 'شبکه اطلاع‌رسانی طلا و ارز',
                            ],
                        ],
                        'confidence' => 'direct_rates_feed',
                        'cached' => true,
                        'stale' => false,
                    ]);
                }
            }
        }
    }
}

if (!$isCron) {
    iraqyar_check_rate_limit(
        'gold_read',
        (int) ($cfg['rate_limit_ai_max'] ?? 25),
        (int) ($cfg['rate_limit_ai_window'] ?? 600)
    );
    if ($force) {
        iraqyar_check_rate_limit(
            'gold_force',
            (int) ($cfg['rate_limit_force_max'] ?? 3),
            (int) ($cfg['rate_limit_ai_window'] ?? 600)
        );
    }
}

$now = time();
$ttl = max(300, (int) ($cfg['gold_cache_ttl'] ?? 43200));
$cooldown = max(15, (int) ($cfg['force_refresh_cooldown'] ?? 60));

$cachedEnv = iraqyar_cache_read('gold_live');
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

// Acquire single-flight lock so concurrent visitors do not trigger duplicate Gemini API calls
$lock = iraqyar_acquire_refresh_lock('gold_live');
try {
    // Re-check cache after acquiring lock (another request may have just populated it)
    $cachedEnv = iraqyar_cache_read('gold_live');
    if (is_array($cachedEnv)) {
        $nowAfterLock = time();
        if (!$force && $nowAfterLock < (int) ($cachedEnv['expiresAt'] ?? 0)) {
            $out = $cachedEnv['payload'];
            $out['cached'] = true;
            $out['stale'] = false;
            iraqyar_release_refresh_lock($lock);
            iraqyar_json_response(200, $out);
        }
        if ($force && !$isCron && ($nowAfterLock - (int) ($cachedEnv['lastForceAt'] ?? 0)) < $cooldown) {
            $out = $cachedEnv['payload'];
            $out['cached'] = true;
            $out['stale'] = false;
            iraqyar_release_refresh_lock($lock);
            iraqyar_json_response(200, $out);
        }
    }

    // Enforce global hourly/daily AI quota cap before hitting Gemini
    $quota = iraqyar_consume_ai_quota(true);
    if (!$quota['allowed']) {
        $stale = iraqyar_cache_stale_fallback(
            $cachedEnv,
            'سقف سهمیه ساعتی/روزانه استعلام آنلاین تکمیل شده است؛ آخرین نرخ معتبر ذخیره‌شده نمایش داده می‌شود.'
        );
        iraqyar_release_refresh_lock($lock);
        if ($stale !== null) {
            iraqyar_json_response(200, $stale);
        }
        iraqyar_json_response(429, [
            'ok' => false,
            'error' => 'سقف سهمیه ساعتی یا روزانه استعلام آنلاین تکمیل شده است. لطفاً ساعتی دیگر تلاش کنید یا نرخ طلای تهران را دستی وارد نمایید.',
        ]);
    }

    // Strictly server-defined prompt (never accepts arbitrary user prompts)
    $prompt = implode("\n", [
        'با استفاده از جستجوی گوگل، قیمت روز و لحظه‌ای امروز طلای ۱۸ عیار تهران (هر گرم به تومان)، قیمت مثقال طلا در بازار تهران (به تومان) و در صورت وجود قیمت امروز مثقال طلای ۲۱ عیار عراق (۵ گرمی به دینار عراق در بازار بغداد/نجف) را از سایت‌های معتبر مانند tgju.org، tala.ir یا خبرگزاری‌های معتبر پیدا کن.',
        'نکته بسیار مهم: قیمت‌ها را دقیقاً به **تومان** (نه ریال؛ اگر منبع به ریال بود بر ۱۰ تقسیم کن) گزارش کن. اگر نرخ معتبر امروز پیدا نشد مقدار آن را null بگذار و هرگز عدد ساختگی نساز.',
        'خروجی را فقط به صورت یک آبجکت JSON معتبر با ساختار زیر برگردان (بدون متن اضافه):',
        '{',
        '  "iran18kGramToman": number | null,',
        '  "iranMesghalToman": number | null,',
        '  "iraq21kMithqalIqd": number | null,',
        '  "summaryFa": "توضیح کوتاه فارسی درباره نرخ پیدا شده و زمان آن"',
        '}',
    ]);

    $aiResult = iraqyar_gemini_search_query($prompt);
    if (!$aiResult['ok']) {
        $stale = iraqyar_cache_stale_fallback(
            $cachedEnv,
            'ارتباط لحظه‌ای با سرویس هوش مصنوعی برقرار نشد؛ آخرین نرخ معتبر ذخیره‌شده نمایش داده می‌شود.'
        );
        iraqyar_release_refresh_lock($lock);
        if ($stale !== null) {
            iraqyar_json_response(200, $stale);
        }
        iraqyar_json_response(
            (int) ($aiResult['httpStatus'] ?? 502),
            [
                'ok' => false,
                'error' => (string) ($aiResult['errorMessageFa'] ?? 'خطا در استعلام زنده قیمت طلا.'),
            ]
        );
    }

    $parsed = iraqyar_extract_json_object((string) ($aiResult['text'] ?? ''));
    $sources = is_array($aiResult['sources'] ?? null) ? $aiResult['sources'] : [];

    $gram18k = iraqyar_to_positive_number($parsed['iran18kGramToman'] ?? null);
    if ($gram18k !== null && $gram18k > 100000000) {
        $gram18k = round($gram18k / 10);
    }
    $mesghal = iraqyar_to_positive_number($parsed['iranMesghalToman'] ?? null);
    if ($mesghal !== null && $mesghal > 500000000) {
        $mesghal = round($mesghal / 10);
    }
    $iraq21k = iraqyar_to_positive_number($parsed['iraq21kMithqalIqd'] ?? null);

    if ($gram18k === null && $mesghal === null) {
        $stale = iraqyar_cache_stale_fallback(
            $cachedEnv,
            'نرخ عددی جدید از منابع وب استخراج نشد؛ آخرین نرخ معتبر ذخیره‌شده نمایش داده می‌شود.'
        );
        iraqyar_release_refresh_lock($lock);
        if ($stale !== null) {
            iraqyar_json_response(200, $stale);
        }
        iraqyar_json_response(502, [
            'ok' => false,
            'error' => 'نرخ عددی معتبر طلای امروز از منابع وب دریافت نشد. لطفاً لحظاتی دیگر مجدداً تلاش کنید یا نرخ را دستی وارد نمایید.',
        ]);
    }

    $summaryRaw = is_string($parsed['summaryFa'] ?? null) ? trim($parsed['summaryFa']) : '';
    $payload = [
        'ok' => true,
        'iran18kGramToman' => $gram18k !== null ? (int) round($gram18k) : ($mesghal !== null ? (int) round($mesghal / 4.3318) : null),
        'iranMesghalToman' => $mesghal !== null ? (int) round($mesghal) : null,
        'iraq21kMithqalIqd' => $iraq21k !== null ? (int) round($iraq21k) : null,
        'summaryFa' => $summaryRaw !== ''
            ? mb_substr($summaryRaw, 0, 400, 'UTF-8')
            : 'نرخ زنده طلای ۱۸ عیار تهران از منابع وب استخراج شد.',
        'fetchedAt' => gmdate('c'),
        'sources' => $sources,
        'confidence' => count($sources) >= 2 ? 'grounded_multi_source' : (count($sources) === 1 ? 'grounded_single_source' : 'search_assisted'),
        'cached' => false,
        'stale' => false,
    ];

    iraqyar_cache_write('gold_live', $payload, $ttl);
    iraqyar_release_refresh_lock($lock);
    iraqyar_json_response(200, $payload);
} catch (Throwable) {
    iraqyar_release_refresh_lock($lock);
    $stale = iraqyar_cache_stale_fallback(
        $cachedEnv,
        'خطای موقت در استعلام جدید رخ داد؛ آخرین نرخ معتبر ذخیره‌شده نمایش داده می‌شود.'
    );
    if ($stale !== null) {
        iraqyar_json_response(200, $stale);
    }
    iraqyar_json_response(502, [
        'ok' => false,
        'error' => 'ارتباط با سرویس استعلام زنده طلا برقرار نشد. لطفاً نرخ تهران را دستی وارد کنید یا دوباره تلاش نمایید.',
    ]);
}
