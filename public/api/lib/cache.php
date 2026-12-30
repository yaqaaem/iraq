<?php
declare(strict_types=1);

if (!defined('IRAQYAR_APP')) {
    http_response_code(403);
    exit;
}

/**
 * Atomic file-based JSON cache with TTL, stale-on-error fallback, and single-flight refresh lock.
 */

function iraqyar_cache_path(string $key): string
{
    $cfg = iraqyar_config();
    $safe = preg_replace('/[^a-zA-Z0-9_-]/', '_', $key) ?? 'cache';
    return rtrim((string) $cfg['storage_dir'], '/\\') . '/cache_' . $safe . '.json';
}

/**
 * Reads cache envelope: ['payload' => array, 'storedAt' => int, 'expiresAt' => int, 'lastForceAt' => int]
 *
 * @return array<string, mixed>|null
 */
function iraqyar_cache_read(string $key): ?array
{
    $path = iraqyar_cache_path($key);
    if (!@is_file($path) || !@is_readable($path)) {
        return null;
    }
    $fp = @fopen($path, 'r');
    if ($fp === false) {
        return null;
    }
    $raw = '';
    if (@flock($fp, LOCK_SH)) {
        $raw = (string) stream_get_contents($fp);
        flock($fp, LOCK_UN);
    }
    fclose($fp);

    if ($raw === '') {
        return null;
    }
    $decoded = json_decode($raw, true);
    if (!is_array($decoded) || !isset($decoded['payload']) || !is_array($decoded['payload'])) {
        return null;
    }
    return $decoded;
}

/**
 * Atomically writes cache envelope with TTL metadata.
 *
 * @param array<string, mixed> $payload
 */
function iraqyar_cache_write(string $key, array $payload, int $ttlSeconds): void
{
    $path = iraqyar_cache_path($key);
    $now = time();
    $envelope = [
        'storedAt' => $now,
        'expiresAt' => $now + max(60, $ttlSeconds),
        'lastForceAt' => $now,
        'payload' => $payload,
    ];
    $encoded = json_encode($envelope, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if (!is_string($encoded)) {
        return;
    }
    $tmp = $path . '.tmp.' . bin2hex(random_bytes(4));
    if (@file_put_contents($tmp, $encoded, LOCK_EX) !== false) {
        @chmod($tmp, 0640);
        @rename($tmp, $path);
    }
}

/**
 * Acquires a non-blocking or blocking single-flight lock to prevent thundering-herd Gemini calls.
 *
 * @return resource|null
 */
function iraqyar_acquire_refresh_lock(string $key)
{
    $cfg = iraqyar_config();
    $safe = preg_replace('/[^a-zA-Z0-9_-]/', '_', $key) ?? 'lock';
    $lockPath = rtrim((string) $cfg['storage_dir'], '/\\') . '/lock_' . $safe . '.lock';
    $fp = @fopen($lockPath, 'c+');
    if ($fp === false) {
        return null;
    }
    if (!@flock($fp, LOCK_EX)) {
        fclose($fp);
        return null;
    }
    return $fp;
}

/**
 * Releases a refresh lock acquired by iraqyar_acquire_refresh_lock().
 *
 * @param resource|null $fp
 */
function iraqyar_release_refresh_lock($fp): void
{
    if (is_resource($fp)) {
        @flock($fp, LOCK_UN);
        @fclose($fp);
    }
}

/**
 * Returns stale cached payload if still within max_stale_ttl, clearly flagged as stale.
 *
 * @param array<string, mixed>|null $envelope
 * @return array<string, mixed>|null
 */
function iraqyar_cache_stale_fallback(?array $envelope, string $noticeFa): ?array
{
    if (!is_array($envelope) || !isset($envelope['payload']) || !is_array($envelope['payload'])) {
        return null;
    }
    $cfg = iraqyar_config();
    $maxStale = max(600, (int) ($cfg['max_stale_ttl'] ?? 86400));
    $storedAt = (int) ($envelope['storedAt'] ?? 0);
    if ($storedAt <= 0 || (time() - $storedAt) > $maxStale) {
        return null;
    }
    $payload = $envelope['payload'];
    $payload['cached'] = true;
    $payload['stale'] = true;
    $payload['staleNoticeFa'] = $noticeFa;
    return $payload;
}
