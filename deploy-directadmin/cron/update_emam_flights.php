<?php
declare(strict_types=1);

/**
 * IraqYar (emam.my) — Canonical Flight Deals Cron Wrapper (v5.0.1)
 *
 * Deployment path on DirectAdmin:
 *   /home/miuiraqn/cron/update_emam_flights.php
 *
 * DirectAdmin Cron command (twice daily, e.g. 09:05 & 18:05 Asia/Tehran):
 *   /usr/local/bin/php /home/miuiraqn/cron/update_emam_flights.php >/dev/null 2>&1
 *
 * - Runs public_html/api/flight-deals.php directly in PHP CLI mode (zero HTTP overhead, zero Gemini quota).
 * - Uses flock to prevent overlapping runs.
 * - Writes concise rotated logs to /home/miuiraqn/cron/emam-flights.log.
 * - Compatible with PHP 8.0, 8.1, 8.2, 8.3, and 8.4.
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("CLI only.\n");
}

date_default_timezone_set('Asia/Tehran');

$flightEndpoint = '/home/miuiraqn/domains/emam.my/public_html/api/flight-deals.php';
$logFile        = __DIR__ . '/emam-flights.log';
$lockFile       = __DIR__ . '/emam-flights.lock';
$maxLogBytes    = 204800; // 200 KB

function flightCronLog(string $logFile, string $message, int $maxLogBytes): void
{
    $line = '[' . date('Y-m-d H:i:s') . '] ' . trim($message) . PHP_EOL;
    if (is_link($logFile)) {
        return;
    }
    clearstatcache(true, $logFile);
    if (@is_file($logFile)) {
        $size = @filesize($logFile);
        if ($size !== false && $size > $maxLogBytes) {
            @rename($logFile, $logFile . '.old');
        }
    }
    @file_put_contents($logFile, $line, FILE_APPEND | LOCK_EX);
}

if (!@is_file($flightEndpoint) || !@is_readable($flightEndpoint)) {
    $err = "ERROR: Flight endpoint not found or unreadable: {$flightEndpoint}";
    flightCronLog($logFile, $err, $maxLogBytes);
    fwrite(STDERR, $err . "\n");
    exit(1);
}

if (is_link($lockFile)) {
    $err = "ERROR: Lock path is a symlink; refusing to open: {$lockFile}";
    flightCronLog($logFile, $err, $maxLogBytes);
    exit(1);
}

$lockFp = @fopen($lockFile, 'c');
if ($lockFp === false) {
    $err = "ERROR: Could not open lock file: {$lockFile}";
    flightCronLog($logFile, $err, $maxLogBytes);
    exit(1);
}

$wouldBlock = 0;
if (!@flock($lockFp, LOCK_EX | LOCK_NB, $wouldBlock)) {
    @fclose($lockFp);
    if ($wouldBlock === 1) {
        exit(0);
    }
    flightCronLog($logFile, "ERROR: flock failed on {$lockFile}", $maxLogBytes);
    exit(1);
}

register_shutdown_function(static function () use ($lockFp): void {
    if (is_resource($lockFp)) {
        @flock($lockFp, LOCK_UN);
        @fclose($lockFp);
    }
});

// Execute the flight endpoint in a clean child PHP CLI process using the exact same PHP binary
$phpBin = defined('PHP_BINARY') && is_string(PHP_BINARY) && PHP_BINARY !== ''
    ? PHP_BINARY
    : '/usr/local/bin/php';

$verbose = in_array('--verbose', array_slice($argv ?? [], 1), true);

if (function_exists('proc_open')) {
    $cmd = escapeshellarg($phpBin) . ' -q ' . escapeshellarg($flightEndpoint);
    $descriptors = [
        0 => ['pipe', 'r'],
        1 => ['pipe', 'w'],
        2 => ['pipe', 'w'],
    ];
    $proc = @proc_open($cmd, $descriptors, $pipes);
    if (is_resource($proc)) {
        fclose($pipes[0]);
        $stdout = trim((string) stream_get_contents($pipes[1]));
        $stderr = trim((string) stream_get_contents($pipes[2]));
        fclose($pipes[1]);
        fclose($pipes[2]);
        $code = proc_close($proc);

        $summary = $stdout !== '' ? $stdout : ($stderr !== '' ? $stderr : 'Completed with empty output');
        if ($code === 0) {
            flightCronLog($logFile, $summary . " [target={$flightEndpoint}]", $maxLogBytes);
            if ($verbose) {
                echo $summary . "\n";
            }
            exit(0);
        }

        flightCronLog($logFile, "ERROR (exit={$code}): {$summary}", $maxLogBytes);
        fwrite(STDERR, "ERROR (exit={$code}): {$summary}\n");
        exit($code);
    }
}

// Fallback when proc_open is disabled in php.ini: include endpoint directly in-process
ob_start();
try {
    require $flightEndpoint;
    $out = trim((string) ob_get_clean());
    if ($out !== '') {
        flightCronLog($logFile, $out . " [in-process]", $maxLogBytes);
        if ($verbose) {
            echo $out . "\n";
        }
    }
    exit(0);
} catch (Throwable $e) {
    ob_end_clean();
    $err = 'ERROR [in-process]: ' . $e->getMessage();
    flightCronLog($logFile, $err, $maxLogBytes);
    fwrite(STDERR, $err . "\n");
    exit(1);
}
