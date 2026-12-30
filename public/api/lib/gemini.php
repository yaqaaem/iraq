<?php
declare(strict_types=1);

if (!defined('IRAQYAR_APP')) {
    http_response_code(403);
    exit;
}

/**
 * Direct PHP cURL client for Google Gemini REST API with Google Search Grounding.
 * Zero Composer dependencies, PHP 8.1–8.4 compatible.
 */

/**
 * Executes a Google-Search-grounded Gemini request using PHP cURL.
 * Supports both v1beta generateContent (standard public Gemini API) and v1beta interactions API.
 *
 * @return array{
 *   ok: bool,
 *   text?: string,
 *   sources?: array<int, array{url: string, title?: string}>,
 *   model?: string,
 *   httpStatus?: int,
 *   errorCode?: string,
 *   errorMessageFa?: string
 * }
 */
function iraqyar_gemini_search_query(string $prompt): array
{
    $cfg = iraqyar_config();
    $apiKey = trim((string) ($cfg['gemini_api_key'] ?? ''));
    if ($apiKey === '') {
        return [
            'ok' => false,
            'httpStatus' => 503,
            'errorCode' => 'missing_api_key',
            'errorMessageFa' => 'کلید هوش مصنوعی روی سرور تنظیم نشده است. لطفاً فایل تنظیمات محرمانه (config.php) را در خارج از public_html قرار دهید.',
        ];
    }

    if (!function_exists('curl_init')) {
        return [
            'ok' => false,
            'httpStatus' => 503,
            'errorCode' => 'missing_curl',
            'errorMessageFa' => 'افزونه PHP cURL روی هاست فعال نیست. لطفاً از پنل DirectAdmin افزونه cURL را فعال کنید.',
        ];
    }

    $primaryModel = (string) ($cfg['gemini_model'] ?? 'gemini-2.5-flash');
    $fallbackModel = (string) ($cfg['gemini_fallback_model'] ?? 'gemini-helium');
    $mode = strtolower(trim((string) ($cfg['gemini_api_mode'] ?? 'auto')));
    $timeout = max(10, min(55, (int) ($cfg['gemini_timeout_sec'] ?? 35)));

    $attempts = [];
    if ($mode === 'interactions') {
        $attempts[] = ['mode' => 'interactions', 'model' => $primaryModel];
        if ($fallbackModel !== $primaryModel) {
            $attempts[] = ['mode' => 'interactions', 'model' => $fallbackModel];
        }
    } elseif ($mode === 'generate_content') {
        $attempts[] = ['mode' => 'generate_content', 'model' => $primaryModel];
        if ($fallbackModel !== $primaryModel) {
            $attempts[] = ['mode' => 'generate_content', 'model' => $fallbackModel];
        }
    } else {
        // Auto mode: prefer standard public generateContent first for gemini-2.5/3.x, or interactions for helium/gemini-4
        if (str_contains($primaryModel, 'helium') || str_starts_with($primaryModel, 'gemini-4')) {
            $attempts[] = ['mode' => 'interactions', 'model' => $primaryModel];
            $attempts[] = ['mode' => 'generate_content', 'model' => $fallbackModel];
        } else {
            $attempts[] = ['mode' => 'generate_content', 'model' => $primaryModel];
            $attempts[] = ['mode' => 'interactions', 'model' => $fallbackModel];
        }
    }

    $lastFailure = [
        'ok' => false,
        'httpStatus' => 502,
        'errorCode' => 'upstream_error',
        'errorMessageFa' => 'ارتباط با سرویس هوش مصنوعی برقرار نشد. لطفاً لحظاتی دیگر مجدداً تلاش کنید.',
    ];

    foreach ($attempts as $attempt) {
        $res = $attempt['mode'] === 'interactions'
            ? iraqyar_call_gemini_interactions($apiKey, $attempt['model'], $prompt, $timeout)
            : iraqyar_call_gemini_generate_content($apiKey, $attempt['model'], $prompt, $timeout);

        if ($res['ok']) {
            return $res;
        }

        $lastFailure = $res;
        // Do not retry other models on auth failure or hard quota exhaustion
        if (in_array($res['errorCode'] ?? '', ['invalid_api_key', 'quota_exhausted'], true)) {
            return $res;
        }
    }

    return $lastFailure;
}

/**
 * Calls https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent with Google Search Grounding.
 *
 * @return array<string, mixed>
 */
function iraqyar_call_gemini_generate_content(string $apiKey, string $model, string $prompt, int $timeout): array
{
    $url = 'https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode($model) . ':generateContent';
    $body = [
        'contents' => [
            [
                'role' => 'user',
                'parts' => [
                    ['text' => $prompt],
                ],
            ],
        ],
        'tools' => [
            ['google_search' => new stdClass()],
        ],
    ];

    $http = iraqyar_curl_post_json($url, $apiKey, $body, $timeout);
    if (!$http['ok']) {
        return $http;
    }

    $data = $http['data'];
    $textParts = [];
    $sources = [];
    $seenUrls = [];

    $candidates = is_array($data['candidates'] ?? null) ? $data['candidates'] : [];
    foreach ($candidates as $cand) {
        $parts = is_array($cand['content']['parts'] ?? null) ? $cand['content']['parts'] : [];
        foreach ($parts as $part) {
            if (is_string($part['text'] ?? null)) {
                $textParts[] = $part['text'];
            }
        }

        $chunks = is_array($cand['groundingMetadata']['groundingChunks'] ?? null)
            ? $cand['groundingMetadata']['groundingChunks']
            : [];
        foreach ($chunks as $chunk) {
            $uri = $chunk['web']['uri'] ?? null;
            $title = $chunk['web']['title'] ?? null;
            if (iraqyar_is_safe_public_url($uri) && !isset($seenUrls[$uri])) {
                $seenUrls[$uri] = true;
                $entry = ['url' => (string) $uri];
                if (is_string($title) && trim($title) !== '') {
                    $entry['title'] = mb_substr(trim($title), 0, 120, 'UTF-8');
                }
                $sources[] = $entry;
            }
        }
    }

    $outputText = trim(implode("\n", $textParts));
    if ($outputText === '') {
        return [
            'ok' => false,
            'httpStatus' => 502,
            'errorCode' => 'empty_response',
            'errorMessageFa' => 'پاسخ معتبری از سرویس هوش مصنوعی دریافت نشد.',
        ];
    }

    return [
        'ok' => true,
        'text' => $outputText,
        'sources' => array_slice($sources, 0, 10),
        'model' => $model,
    ];
}

/**
 * Calls https://generativelanguage.googleapis.com/v1beta/interactions with Google Search Grounding.
 *
 * @return array<string, mixed>
 */
function iraqyar_call_gemini_interactions(string $apiKey, string $model, string $prompt, int $timeout): array
{
    $url = 'https://generativelanguage.googleapis.com/v1beta/interactions';
    $body = [
        'model' => $model,
        'input' => $prompt,
        'tools' => [
            ['type' => 'google_search'],
        ],
        'store' => false,
    ];

    $http = iraqyar_curl_post_json($url, $apiKey, $body, $timeout);
    if (!$http['ok']) {
        return $http;
    }

    $data = $http['data'];
    $textParts = [];
    $sources = [];
    $seenUrls = [];

    if (is_string($data['output_text'] ?? null) && trim($data['output_text']) !== '') {
        $textParts[] = $data['output_text'];
    }

    $steps = is_array($data['steps'] ?? null)
        ? $data['steps']
        : (is_array($data['outputs'] ?? null) ? $data['outputs'] : []);

    foreach ($steps as $step) {
        if (!is_array($step)) {
            continue;
        }
        $blocks = is_array($step['content'] ?? null) ? $step['content'] : [$step];
        foreach ($blocks as $block) {
            if (!is_array($block)) {
                continue;
            }
            if (($block['type'] ?? '') === 'text') {
                if ($textParts === [] && is_string($block['text'] ?? null)) {
                    $textParts[] = $block['text'];
                }
                $annotations = is_array($block['annotations'] ?? null) ? $block['annotations'] : [];
                foreach ($annotations as $ann) {
                    if (!is_array($ann)) {
                        continue;
                    }
                    $uri = $ann['url'] ?? ($ann['uri'] ?? null);
                    $title = $ann['title'] ?? null;
                    if (iraqyar_is_safe_public_url($uri) && !isset($seenUrls[$uri])) {
                        $seenUrls[$uri] = true;
                        $entry = ['url' => (string) $uri];
                        if (is_string($title) && trim($title) !== '') {
                            $entry['title'] = mb_substr(trim($title), 0, 120, 'UTF-8');
                        }
                        $sources[] = $entry;
                    }
                }
            }
        }
    }

    $outputText = trim(implode("\n", $textParts));
    if ($outputText === '') {
        return [
            'ok' => false,
            'httpStatus' => 502,
            'errorCode' => 'empty_response',
            'errorMessageFa' => 'پاسخ معتبری از سرویس هوش مصنوعی دریافت نشد.',
        ];
    }

    return [
        'ok' => true,
        'text' => $outputText,
        'sources' => array_slice($sources, 0, 10),
        'model' => $model,
    ];
}

/**
 * Low-level hardened PHP cURL JSON POST helper.
 * Sends API key strictly via HTTP header (x-goog-api-key), never in URL query strings.
 *
 * @param array<string, mixed> $body
 * @return array<string, mixed>
 */
function iraqyar_curl_post_json(string $url, string $apiKey, array $body, int $timeout): array
{
    $payload = json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if (!is_string($payload)) {
        return [
            'ok' => false,
            'httpStatus' => 500,
            'errorCode' => 'encode_error',
            'errorMessageFa' => 'خطای داخلی در آماده‌سازی درخواست.',
        ];
    }

    $ch = curl_init($url);
    if ($ch === false) {
        return [
            'ok' => false,
            'httpStatus' => 502,
            'errorCode' => 'curl_init_failed',
            'errorMessageFa' => 'خطا در برقراری ارتباط با سرویس هوش مصنوعی.',
        ];
    }

    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => $payload,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER => [
            'Content-Type: application/json; charset=utf-8',
            'x-goog-api-key: ' . $apiKey,
            'User-Agent: IraqYar-PHP-Client/4.1',
        ],
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_TIMEOUT => $timeout,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_MAXREDIRS => 0,
    ]);

    $responseBody = curl_exec($ch);
    $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlErrNo = curl_errno($ch);
    curl_close($ch);

    if ($responseBody === false || $curlErrNo !== 0) {
        return [
            'ok' => false,
            'httpStatus' => 504,
            'errorCode' => 'network_timeout',
            'errorMessageFa' => 'پاسخی از سرورهای گوگل در زمان مجاز دریافت نشد. لطفاً لحظاتی دیگر دوباره تلاش کنید.',
        ];
    }

    $decoded = json_decode((string) $responseBody, true);
    if ($httpCode === 401 || $httpCode === 403) {
        return [
            'ok' => false,
            'httpStatus' => 503,
            'errorCode' => 'invalid_api_key',
            'errorMessageFa' => 'کلید Gemini API روی سرور معتبر نیست یا دسترسی آن محدود شده است.',
        ];
    }
    if ($httpCode === 429) {
        return [
            'ok' => false,
            'httpStatus' => 429,
            'errorCode' => 'quota_exhausted',
            'errorMessageFa' => 'سهمیه موقت استعلام هوش مصنوعی تکمیل شده است. لطفاً دقایقی دیگر مجدداً تلاش کنید.',
        ];
    }
    if ($httpCode < 200 || $httpCode >= 300 || !is_array($decoded)) {
        return [
            'ok' => false,
            'httpStatus' => 502,
            'errorCode' => 'upstream_http_' . $httpCode,
            'errorMessageFa' => 'سرویس استعلام هوش مصنوعی موقتاً پاسخگو نیست. لطفاً دوباره تلاش کنید.',
        ];
    }

    return [
        'ok' => true,
        'data' => $decoded,
    ];
}

/**
 * Extracts a JSON object cleanly from Gemini text output (strips optional markdown fences).
 *
 * @return array<string, mixed>|null
 */
function iraqyar_extract_json_object(string $text): ?array
{
    if ($text === '') {
        return null;
    }
    $candidate = trim($text);
    if (preg_match('/```(?:json)?\s*([\s\S]*?)```/i', $candidate, $m) === 1) {
        $candidate = trim($m[1]);
    }
    $start = strpos($candidate, '{');
    $end = strrpos($candidate, '}');
    if ($start === false || $end === false || $end <= $start) {
        return null;
    }
    $slice = substr($candidate, $start, $end - $start + 1);
    $parsed = json_decode($slice, true);
    return is_array($parsed) ? $parsed : null;
}
