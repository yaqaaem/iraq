#!/usr/bin/env php
<?php
declare(strict_types=1);

/**
 * IraqYar (emam.my) — Safe DirectAdmin PHP CLI Deployment & Maintenance Tool
 *
 * Security & operational guarantees:
 * - Strictly CLI-only (PHP_SAPI === 'cli'); returns HTTP 403 if ever reached via web.
 * - Zero external dependencies (PHP 8.1+ standard library + ZipArchive only; no Composer, Python, or Node).
 * - Must live and run strictly outside public_html (e.g. ~/iraqyar-deploy/iraqyar-deploy.php).
 * - Commands: plan (default, non-destructive), apply, cleanup (quarantine-only), rollback, verify.
 * - Never auto-deletes unknown, protected, live-runtime, or manually edited host files.
 * - Transactional backup-before-write with atomic per-file rename and journaled rollback.
 *   NOTE: File replacements are individually atomic; whole-site cutover across multiple files
 *   is NOT globally atomic (brief concurrency window documented in docs/deployment/01-ARCHITECTURE.md).
 */

if (PHP_SAPI !== 'cli') {
    if (!headers_sent()) {
        http_response_code(403);
        header('Content-Type: text/plain; charset=utf-8');
        header('X-Robots-Tag: noindex, nofollow');
    }
    echo "Forbidden: iraqyar-deploy.php is strictly CLI-only and must be stored outside public_html.\n";
    exit(1);
}

if (PHP_VERSION_ID < 80100) {
    fwrite(STDERR, "ERROR: PHP 8.1+ CLI is required (detected PHP " . PHP_VERSION . ").\n");
    exit(1);
}

if (!class_exists('ZipArchive')) {
    fwrite(
        STDERR,
        "ERROR: PHP ZipArchive extension (ext-zip) is not enabled in this PHP CLI binary.\n"
        . "How to check: php -m | grep -i zip\n"
        . "DirectAdmin fix: Account Manager -> Select PHP Version -> Extensions -> enable 'zip',\n"
        . "or run using the host's PHP 8.1+ CLI binary (e.g. /usr/local/php81/bin/php or /usr/local/php82/bin/php).\n"
    );
    exit(1);
}

final class DeployException extends RuntimeException
{
}

final class IraqYarDeployer
{
    public const VERSION = '1.1.3';
    public const MIN_GRACE_DAYS = 7;
    public const MAX_UNCOMPRESSED_BYTES = 524288000; // 500 MiB
    public const MAX_ARCHIVE_ENTRIES = 5000;
    public const MAX_ZIP_BOMB_RATIO = 100.0;
    public const ZIP_BOMB_MIN_BYTES = 10485760; // 10 MiB

    /** @var array<int, string> */
    public const REQUIRED_FILES = [
        'index.html',
        '.htaccess',
        'robots.txt',
        'sitemap.xml',
        'sw.js',
        '404.html',
        'api/health.php',
        'data/rates.seed.json',
    ];

    private const WORKBOX_REGEX = '/^workbox-[0-9a-f]{8,64}\.js$/i';
    private const OLD_ASSET_REGEX = '/^.+[-.][A-Za-z0-9_-]{8,}\.(?:js|css|woff2?|png|webp|svg|jpg|jpeg|avif)$/';
    private const OLD_PAGE_REGEX = '/^p\/(?:services\/\d+|dossiers\/[A-Za-z0-9_-]+)\.html$/';
    private const TX_ID_REGEX = '/^[0-9]{8}T[0-9]{6}Z-[0-9a-f]{8}-[0-9]+$/';

    private ?string $logFile = null;

    /**
     * Entry point from CLI argv.
     *
     * @param array<int, string> $argv
     */
    public function run(array $argv): int
    {
        umask(0077);

        $parsed = $this->parseArgs($argv);
        if ($parsed['help']) {
            $this->printUsage();
            return 0;
        }

        $config = $this->loadConfig($parsed['config']);
        $opts = $this->mergeConfigAndArgs($config, $parsed);
        $mode = $opts['mode'];

        $root = $this->validateRoot($opts['root']);
        $state = $this->prepareStateDir($opts['state'], $root);

        if ($opts['log'] !== null && $opts['log'] !== '') {
            $this->configureLogFile($opts['log'], $root);
        }

        $lockPath = $state . '/deploy.lock';
        $lockFp = @fopen($lockPath, 'c+');
        if ($lockFp === false) {
            throw new DeployException('Unable to open lock file: ' . $lockPath);
        }
        @chmod($lockPath, 0600);

        if (!flock($lockFp, LOCK_EX | LOCK_NB)) {
            fclose($lockFp);
            throw new DeployException('Another deployment process is already running (lock held: ' . $lockPath . ').');
        }

        try {
            $this->logLine("START mode={$mode} root={$root} state={$state}");
            $exitCode = match ($mode) {
                'plan' => $this->runPlanOrApply('plan', $root, $state, $opts),
                'apply' => $this->runPlanOrApply('apply', $root, $state, $opts),
                'cleanup' => $this->runCleanup($root, $state, $opts),
                'rollback' => $this->runRollback($root, $state, $opts),
                'verify' => $this->runVerify($root, $state, $opts),
                default => throw new DeployException('Unsupported command: ' . $mode),
            };
            $this->logLine("END mode={$mode} exit={$exitCode}");
            return $exitCode;
        } finally {
            flock($lockFp, LOCK_UN);
            fclose($lockFp);
        }
    }

    /**
     * @param array<int, string> $argv
     * @return array<string, mixed>
     */
    private function parseArgs(array $argv): array
    {
        $args = array_slice($argv, 1);
        $mode = 'plan';
        $modeSet = false;
        $out = [
            'help' => false,
            'mode' => 'plan',
            'root' => null,
            'zip' => null,
            'sha256' => null,
            'manifest' => null,
            'previous' => null,
            'previous_manifest' => null,
            'state' => null,
            'config' => null,
            'grace_days' => null,
            'transaction' => null,
            'url' => null,
            'log' => null,
            'once_key' => null,
            'confirm_overwrite' => null,
            'confirm_unowned' => null,
            'json' => false,
            'fail_after_count' => null, // Internal test hook for mid-deploy failure simulation
        ];

        $validModes = ['plan', 'apply', 'cleanup', 'rollback', 'verify'];
        $valueFlags = [
            '--root' => 'root',
            '--zip' => 'zip',
            '--sha256' => 'sha256',
            '--manifest' => 'manifest',
            '--previous' => 'previous',
            '--previous-manifest' => 'previous_manifest',
            '--state' => 'state',
            '--config' => 'config',
            '--grace-days' => 'grace_days',
            '--transaction' => 'transaction',
            '--url' => 'url',
            '--log' => 'log',
            '--once-key' => 'once_key',
            '--confirm-overwrite' => 'confirm_overwrite',
            '--confirm-unowned' => 'confirm_unowned',
            '--test-fail-after' => 'fail_after_count',
        ];

        $count = count($args);
        for ($i = 0; $i < $count; $i++) {
            $arg = $args[$i];
            if ($arg === '-h' || $arg === '--help') {
                $out['help'] = true;
                return $out;
            }
            if ($arg === '--json') {
                $out['json'] = true;
                continue;
            }
            if (!$modeSet && in_array($arg, $validModes, true)) {
                $mode = $arg;
                $modeSet = true;
                continue;
            }
            if (str_contains($arg, '=')) {
                [$flag, $val] = explode('=', $arg, 2);
                if (!isset($valueFlags[$flag])) {
                    throw new DeployException('Unknown option: ' . $flag);
                }
                $out[$valueFlags[$flag]] = $val;
                continue;
            }
            if (isset($valueFlags[$arg])) {
                if ($i + 1 >= $count) {
                    throw new DeployException('Missing value for option: ' . $arg);
                }
                $out[$valueFlags[$arg]] = $args[++$i];
                continue;
            }
            throw new DeployException('Unknown argument or command: ' . $arg);
        }

        $out['mode'] = $mode;
        return $out;
    }

    /**
     * @return array<string, mixed>
     */
    private function loadConfig(?string $configPath): array
    {
        if ($configPath === null || trim($configPath) === '') {
            return [];
        }
        $real = realpath($configPath);
        if ($real === false || !is_file($real)) {
            throw new DeployException('Config file not found: ' . $configPath);
        }
        if (is_link($configPath)) {
            throw new DeployException('Config file must not be a symlink: ' . $configPath);
        }
        $loaded = require $real;
        if (!is_array($loaded)) {
            throw new DeployException('Config file must return a PHP array: ' . $real);
        }
        return $loaded;
    }

    /**
     * @param array<string, mixed> $config
     * @param array<string, mixed> $args
     * @return array<string, mixed>
     */
    private function mergeConfigAndArgs(array $config, array $args): array
    {
        $home = getenv('HOME');
        $defaultRoot = ($home !== false && $home !== '')
            ? rtrim($home, '/') . '/domains/emam.my/public_html'
            : getcwd() . '/public_html';

        $pick = static function (string $key, mixed $fallback = null) use ($config, $args): mixed {
            if (array_key_exists($key, $args) && $args[$key] !== null && $args[$key] !== '') {
                return $args[$key];
            }
            if (array_key_exists($key, $config) && $config[$key] !== null && $config[$key] !== '') {
                return $config[$key];
            }
            return $fallback;
        };

        $graceRaw = $pick('grace_days', self::MIN_GRACE_DAYS);
        $graceStr = is_int($graceRaw) ? (string) $graceRaw : (is_string($graceRaw) ? trim($graceRaw) : '');
        if ($graceStr === '' || !ctype_digit($graceStr) || (int) $graceStr < self::MIN_GRACE_DAYS) {
            throw new DeployException(
                'Grace period (--grace-days) must be an integer >= ' . self::MIN_GRACE_DAYS . ' days (cannot be reduced below 7).'
            );
        }

        $failAfterRaw = $args['fail_after_count'];
        $failAfter = null;
        if ($failAfterRaw !== null && $failAfterRaw !== '') {
            if (!ctype_digit((string) $failAfterRaw)) {
                throw new DeployException('Invalid --test-fail-after value.');
            }
            $failAfter = (int) $failAfterRaw;
        }

        return [
            'mode' => (string) $args['mode'],
            'root' => (string) $pick('root', $defaultRoot),
            'zip' => $pick('zip', null),
            'sha256' => $pick('sha256', null),
            'manifest' => $pick('manifest', null),
            'previous' => $pick('previous', null),
            'previous_manifest' => $pick('previous_manifest', null),
            'state' => $pick('state', null),
            'grace_days' => (int) $graceStr,
            'transaction' => $pick('transaction', null),
            'url' => $pick('url', null),
            'log' => $pick('log', null),
            'once_key' => $pick('once_key', null),
            'confirm_overwrite' => $args['confirm_overwrite'],
            'confirm_unowned' => $args['confirm_unowned'],
            'json' => (bool) $args['json'],
            'fail_after_count' => $failAfter,
        ];
    }

    /**
     * Parses a comma-separated list of explicitly owner-confirmed relative paths.
     *
     * @return array<string, bool>
     */
    private function parseConfirmedRelList(?string $raw, string $flagName): array
    {
        if ($raw === null || trim($raw) === '') {
            return [];
        }
        $confirmed = [];
        foreach (explode(',', $raw) as $part) {
            $trimmed = trim($part);
            if ($trimmed === '') {
                continue;
            }
            $rel = self::checkedRel($trimmed);
            if (self::isProtected($rel)) {
                throw new DeployException("Refusing {$flagName} on protected file: {$rel}");
            }
            $confirmed[$rel] = true;
        }
        return $confirmed;
    }

    private function validateRoot(string $rootInput): string
    {
        if ($rootInput === '' || str_contains($rootInput, "\0")) {
            throw new DeployException('Root path is empty or invalid.');
        }
        $normalized = rtrim($rootInput, '/');
        if ($normalized === '' || !str_starts_with($normalized, '/')) {
            throw new DeployException('Root must be an absolute path: ' . $rootInput);
        }
        if (!is_dir($normalized) || is_link($normalized)) {
            throw new DeployException('Root must be an existing real public_html directory: ' . $normalized);
        }
        $real = realpath($normalized);
        if ($real === false || $real !== $normalized || basename($real) !== 'public_html') {
            throw new DeployException('Root must be a canonical real directory named public_html: ' . $normalized);
        }
        if (!is_file($real . '/index.html') || !is_dir($real . '/api')) {
            throw new DeployException('Root does not resemble an installed IraqYar public_html (missing index.html or api/).');
        }
        return $real;
    }

    private function prepareStateDir(?string $stateInput, string $root): string
    {
        $raw = ($stateInput !== null && $stateInput !== '')
            ? rtrim($stateInput, '/')
            : dirname($root) . '/iraqyar-deploy-state';

        if ($raw === '' || !str_starts_with($raw, '/') || str_contains($raw, "\0")) {
            throw new DeployException('State directory must be an absolute path outside public_html.');
        }
        if (is_link($raw)) {
            throw new DeployException('State directory must not be a symlink: ' . $raw);
        }

        $parent = dirname($raw);
        if (!is_dir($parent) || is_link($parent)) {
            throw new DeployException('Parent of state directory must exist and not be a symlink: ' . $parent);
        }
        $realParent = realpath($parent);
        if ($realParent === false || $realParent !== $parent) {
            throw new DeployException('Parent of state directory must be canonical (no symlinks): ' . $parent);
        }

        $candidate = $realParent . '/' . basename($raw);
        if (
            $candidate === $root
            || str_starts_with($candidate . '/', $root . '/')
            || str_starts_with($root . '/', $candidate . '/')
        ) {
            throw new DeployException('State directory must be private, outside public_html, and not an ancestor/descendant.');
        }

        if (!is_dir($candidate)) {
            if (!mkdir($candidate, 0700, false)) {
                throw new DeployException('Unable to create state directory: ' . $candidate);
            }
            @chmod($candidate, 0700);
        }

        $realState = realpath($candidate);
        if ($realState === false || $realState !== $candidate || is_link($candidate)) {
            throw new DeployException('State directory failed canonical realpath check: ' . $candidate);
        }

        clearstatcache(true, $realState);
        $perms = @fileperms($realState);
        if ($perms === false || ($perms & 0077) !== 0) {
            throw new DeployException('State directory must have permissions 0700: ' . $realState);
        }

        return $realState;
    }

    private function configureLogFile(string $logPath, string $root): void
    {
        if (str_contains($logPath, "\0") || !str_starts_with($logPath, '/')) {
            throw new DeployException('Log file path must be absolute and outside public_html.');
        }
        $dir = dirname($logPath);
        if (!is_dir($dir) || is_link($dir)) {
            throw new DeployException('Log directory must exist and not be a symlink: ' . $dir);
        }
        $realDir = realpath($dir);
        if ($realDir === false || str_starts_with($realDir . '/', $root . '/')) {
            throw new DeployException('Log file must be stored strictly outside public_html.');
        }
        $full = $realDir . '/' . basename($logPath);
        if (is_link($full)) {
            throw new DeployException('Log file must not be a symlink: ' . $full);
        }
        $this->logFile = $full;
    }

    private function logLine(string $msg): void
    {
        if ($this->logFile === null) {
            return;
        }
        $line = '[' . gmdate('Y-m-d\TH:i:s\Z') . '] [pid=' . getmypid() . '] ' . $msg . "\n";
        @file_put_contents($this->logFile, $line, FILE_APPEND | LOCK_EX);
        @chmod($this->logFile, 0600);
    }

    public static function sha256File(string $path): string
    {
        $h = @hash_file('sha256', $path);
        if ($h === false) {
            throw new DeployException('Unable to compute SHA-256 for file: ' . $path);
        }
        return strtolower($h);
    }

    /**
     * @param mixed $data
     */
    public static function atomicWriteJson(string $path, mixed $data): void
    {
        $dir = dirname($path);
        if (!is_dir($dir)) {
            if (!mkdir($dir, 0700, true)) {
                throw new DeployException('Unable to create directory for JSON: ' . $dir);
            }
        }
        $tmp = tempnam($dir, '.journal-');
        if ($tmp === false) {
            throw new DeployException('Unable to create temp file in: ' . $dir);
        }
        try {
            $encoded = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
            if ($encoded === false) {
                throw new DeployException('JSON encoding failed: ' . json_last_error_msg());
            }
            $fp = @fopen($tmp, 'wb');
            if ($fp === false) {
                throw new DeployException('Unable to open temp JSON file for writing: ' . $tmp);
            }
            try {
                $bytes = fwrite($fp, $encoded . "\n");
                if ($bytes === false) {
                    throw new DeployException('Failed writing temp JSON file: ' . $tmp);
                }
                fflush($fp);
                if (function_exists('fsync')) {
                    @fsync($fp);
                }
            } finally {
                fclose($fp);
            }
            @chmod($tmp, 0600);
            if (!rename($tmp, $path)) {
                throw new DeployException('Atomic rename failed for JSON: ' . $path);
            }
        } finally {
            if (file_exists($tmp)) {
                @unlink($tmp);
            }
        }
    }

    /**
     * @param mixed $default
     * @return mixed
     */
    public static function readJson(string $path, mixed $default = null): mixed
    {
        if (!is_file($path)) {
            return $default;
        }
        $raw = @file_get_contents($path);
        if ($raw === false) {
            throw new DeployException('Unable to read JSON file: ' . $path);
        }
        $decoded = json_decode($raw, true);
        if (json_last_error() !== JSON_ERROR_NONE) {
            throw new DeployException('Corrupt JSON file (' . json_last_error_msg() . '): ' . $path);
        }
        return $decoded;
    }

    /**
     * Protected live/runtime/private paths extracted from real IraqYar PHP, Cron & Pack code.
     */
    public static function protectedCategory(string $rel): ?string
    {
        $clean = ltrim($rel, '/');
        if ($clean === '') {
            return 'host_system_dirs';
        }
        $parts = explode('/', $clean);
        $first = strtolower($parts[0]);
        $base = strtolower($parts[count($parts) - 1]);
        $low = strtolower($clean);

        if (in_array($first, ['.well-known', 'cron', 'iraqyar-private', 'logs', 'cgi-bin', '.git'], true)) {
            return $first === '.well-known' ? 'verification_or_well_known' : 'host_system_dirs';
        }
        if (str_starts_with($low, 'api/_private/')) {
            return 'private_api_storage';
        }
        if (
            str_starts_with($low, 'api/storage/')
            && $low !== 'api/storage/.htaccess'
            && $low !== 'api/storage/index.php'
        ) {
            return 'private_api_storage';
        }
        $liveDataExact = [
            'data/rates.json',
            'data/rates-history.json',
            'data/flights.json',
            'data/flight-deals.json',
            'data/flights-cache.json',
            'data/gold-live.json',
            'data/weather-cache.json',
        ];
        if (in_array($low, $liveDataExact, true)) {
            return 'live_data';
        }
        if (str_starts_with($low, 'data/') && preg_match('/(?:history|cache|runtime|live|backup|\.sqlite|\.db)(?:[._\/-]|$)/i', $low) === 1) {
            return 'live_data';
        }
        if (preg_match('/^google[^\/]*\.html$/i', $base) === 1) {
            return 'verification_or_well_known';
        }
        if (
            $base === 'config.php'
            || $base === '.env'
            || str_starts_with($base, '.env.')
            || $base === 'iraqyar-deploy.php'
            || $base === 'iraqyar-deploy.py'
            || $base === 'test-iraqyar-deploy.php'
            || str_starts_with($base, 'deploy-config')
            || $base === 'deployment-manifest.json'
        ) {
            return 'secrets_or_config';
        }
        if (preg_match('/\.(?:sqlite|sqlite3|sqlite-wal|sqlite-shm|db|log|log\.old|bak|sql|lock|secret|zip|tar|gz|sha256)$/i', $base) === 1) {
            return 'logs_db_archives';
        }
        return null;
    }

    public static function isProtected(string $rel): bool
    {
        return self::protectedCategory($rel) !== null;
    }

    public static function checkedRel(string $raw): string
    {
        if (
            $raw === ''
            || str_contains($raw, '\\')
            || str_contains($raw, "\0")
            || str_starts_with($raw, '/')
            || preg_match('/^[A-Za-z]:/', $raw) === 1
        ) {
            throw new DeployException('Unsafe ZIP/relative path: ' . $raw);
        }
        $trimmed = rtrim($raw, '/');
        if ($trimmed === '') {
            throw new DeployException('Empty ZIP/relative path: ' . $raw);
        }
        $parts = explode('/', $trimmed);
        foreach ($parts as $part) {
            if ($part === '' || $part === '.' || $part === '..') {
                throw new DeployException('Unsafe path segment in: ' . $raw);
            }
        }
        return implode('/', $parts);
    }

    /**
     * Resolves a safe path strictly inside $root, forbidding any symlink component or non-dir parent.
     */
    public static function inside(string $root, string $rel, bool $allowNonRegularTarget = false): string
    {
        $clean = self::checkedRel($rel);
        $parts = explode('/', $clean);
        $cur = $root;
        $lastIdx = count($parts) - 1;

        foreach ($parts as $idx => $segment) {
            $cur .= '/' . $segment;
            if (is_link($cur)) {
                throw new DeployException('Symlink not allowed in target path: ' . $cur);
            }
            if ($idx < $lastIdx) {
                if (file_exists($cur) && !is_dir($cur)) {
                    throw new DeployException('Parent component is not a directory: ' . $cur);
                }
            } elseif (!$allowNonRegularTarget && file_exists($cur) && !is_file($cur)) {
                throw new DeployException('Target path exists and is not a regular file: ' . $cur);
            }
        }

        return $cur;
    }

    /**
     * Validates a ZIP archive against traversal, symlinks, devices, duplicates, case collisions,
     * zip bombs, protected files, and missing required SEO/PWA/API files.
     * Optionally extracts safely into private staging directory with streaming SHA-256.
     *
     * @return array<string, array{sha256: string, size: int}>
     */
    public function inspectAndStageArchive(string $zipPath, ?string $stageDir = null, bool $requireSeoRelease = true): array
    {
        $zip = new ZipArchive();
        $flags = defined('ZipArchive::RDONLY') ? ZipArchive::RDONLY : 0;
        $opened = $zip->open($zipPath, $flags);
        if ($opened !== true) {
            throw new DeployException('Failed to open ZIP archive (code=' . (string) $opened . '): ' . $zipPath);
        }

        $files = [];
        $seenLower = [];
        $totalHeaderSize = 0;
        $totalActualSize = 0;
        $numEntries = $zip->numFiles;

        if ($numEntries > self::MAX_ARCHIVE_ENTRIES) {
            $zip->close();
            throw new DeployException('ZIP exceeds maximum entry count safety limit (' . self::MAX_ARCHIVE_ENTRIES . ').');
        }

        try {
            for ($i = 0; $i < $numEntries; $i++) {
                $stat = $zip->statIndex($i);
                if (!is_array($stat) || !isset($stat['name'])) {
                    throw new DeployException('Unable to read ZIP entry metadata at index ' . $i);
                }
                $rawName = (string) $stat['name'];
                $isDirEntry = str_ends_with($rawName, '/');
                $rel = self::checkedRel($rawName);

                $opsys = 0;
                $attr = 0;
                if ($zip->getExternalAttributesIndex($i, $opsys, $attr) && $opsys === ZipArchive::OPSYS_UNIX) {
                    $mode = ($attr >> 16) & 0xFFFF;
                    $kind = $mode & 0170000;
                    if (!in_array($kind, [0, 0100000, 0040000], true)) {
                        throw new DeployException('ZIP contains a non-regular entry (symlink/device/fifo): ' . $rel);
                    }
                    if (!$isDirEntry && $kind === 0040000) {
                        throw new DeployException('Malformed ZIP directory entry without trailing slash: ' . $rel);
                    }
                }

                if ($isDirEntry) {
                    continue;
                }

                if (isset($files[$rel])) {
                    throw new DeployException('Duplicate ZIP path detected: ' . $rel);
                }
                $lower = strtolower($rel);
                if (isset($seenLower[$lower])) {
                    throw new DeployException('Case-collision detected in ZIP: ' . $rel . ' vs ' . $seenLower[$lower]);
                }
                $seenLower[$lower] = $rel;

                if (self::isProtected($rel)) {
                    throw new DeployException('Package contains protected/forbidden file: ' . $rel);
                }

                $entryHeaderSize = (int) ($stat['size'] ?? 0);
                $entryCompSize = (int) ($stat['comp_size'] ?? 0);
                if ($entryHeaderSize < 0) {
                    throw new DeployException('Negative file size in ZIP entry: ' . $rel);
                }
                $totalHeaderSize += $entryHeaderSize;
                if ($totalHeaderSize > self::MAX_UNCOMPRESSED_BYTES) {
                    throw new DeployException('Uncompressed ZIP size exceeds 500 MiB safety limit.');
                }

                $targetFile = null;
                if ($stageDir !== null) {
                    $targetFile = self::inside($stageDir, $rel);
                    $parentDir = dirname($targetFile);
                    if (!is_dir($parentDir) && !mkdir($parentDir, 0700, true)) {
                        throw new DeployException('Unable to create staging directory: ' . $parentDir);
                    }
                }

                $srcStream = $zip->getStream($rawName);
                if ($srcStream === false) {
                    throw new DeployException('Unable to stream ZIP entry: ' . $rel);
                }

                $outFp = null;
                $hashCtx = hash_init('sha256');
                $actualEntryBytes = 0;

                try {
                    if ($targetFile !== null) {
                        $outFp = @fopen($targetFile, 'xb');
                        if ($outFp === false) {
                            throw new DeployException('Unable to create exclusive staging file: ' . $targetFile);
                        }
                    }

                    while (!feof($srcStream)) {
                        $chunk = fread($srcStream, 1048576);
                        if ($chunk === false) {
                            throw new DeployException('Error reading stream for ZIP entry: ' . $rel);
                        }
                        if ($chunk === '') {
                            continue;
                        }
                        $len = strlen($chunk);
                        $actualEntryBytes += $len;
                        $totalActualSize += $len;
                        if ($totalActualSize > self::MAX_UNCOMPRESSED_BYTES) {
                            throw new DeployException('Streamed uncompressed ZIP size exceeds 500 MiB zip-bomb limit.');
                        }
                        if (
                            $actualEntryBytes >= self::ZIP_BOMB_MIN_BYTES
                            && $entryCompSize > 0
                            && ($actualEntryBytes / $entryCompSize) > self::MAX_ZIP_BOMB_RATIO
                        ) {
                            throw new DeployException('Suspicious zip-bomb compression ratio detected in: ' . $rel);
                        }
                        hash_update($hashCtx, $chunk);
                        if ($outFp !== null && fwrite($outFp, $chunk) === false) {
                            throw new DeployException('Failed writing staging file: ' . $targetFile);
                        }
                    }
                } finally {
                    fclose($srcStream);
                    if ($outFp !== null) {
                        fclose($outFp);
                    }
                }

                $files[$rel] = [
                    'sha256' => strtolower(hash_final($hashCtx)),
                    'size' => $actualEntryBytes,
                ];
            }
        } finally {
            $zip->close();
        }

        if ($requireSeoRelease) {
            $missing = [];
            foreach (self::REQUIRED_FILES as $req) {
                if (!isset($files[$req])) {
                    $missing[] = $req;
                }
            }
            if ($missing !== []) {
                throw new DeployException('Not a complete IraqYar SEO release; missing required files: ' . implode(', ', $missing));
            }
            $hasAssets = false;
            foreach (array_keys($files) as $relPath) {
                if (str_starts_with($relPath, 'assets/')) {
                    $hasAssets = true;
                    break;
                }
            }
            if (!$hasAssets) {
                throw new DeployException('Package lacks assets/ directory.');
            }
        }

        ksort($files, SORT_STRING);
        return $files;
    }

    private function verifyZipChecksum(string $zipPath, ?string $shaFileInput, bool $mandatory): string
    {
        $actual = self::sha256File($zipPath);
        $shaFile = ($shaFileInput !== null && $shaFileInput !== '') ? $shaFileInput : ($zipPath . '.sha256');

        if (!is_file($shaFile)) {
            if ($mandatory) {
                throw new DeployException('SHA-256 sidecar is required for this command: ' . $shaFile);
            }
            fwrite(STDERR, "WARNING: SHA-256 sidecar not found ({$shaFile}); preview-only mode continues.\n");
            return $actual;
        }

        $content = trim((string) @file_get_contents($shaFile));
        $tokens = preg_split('/\s+/', $content);
        $expected = is_array($tokens) && isset($tokens[0]) ? strtolower(trim($tokens[0])) : '';
        if (preg_match('/^[0-9a-f]{64}$/', $expected) !== 1) {
            throw new DeployException('Malformed SHA-256 sidecar file: ' . $shaFile);
        }
        if (!hash_equals($expected, $actual)) {
            throw new DeployException("SHA-256 mismatch for {$zipPath}: expected {$expected}, got {$actual}.");
        }
        return $actual;
    }

    /**
     * Verifies optional/sibling deployment-manifest.json against the verified ZIP & file hashes.
     *
     * @param array<string, array{sha256: string, size: int}> $zipFiles
     */
    private function verifyReleaseManifest(string $zipPath, string $zipSha, array $zipFiles, ?string $manifestInput, bool $strict): ?string
    {
        $manifestPath = null;
        if ($manifestInput !== null && $manifestInput !== '') {
            if (!is_file($manifestInput)) {
                throw new DeployException('Specified deployment manifest not found: ' . $manifestInput);
            }
            $manifestPath = $manifestInput;
        } else {
            $sibling = dirname($zipPath) . '/deployment-manifest.json';
            if (is_file($sibling)) {
                $manifestPath = $sibling;
            }
        }

        if ($manifestPath === null) {
            return null;
        }

        $data = self::readJson($manifestPath);
        if (!is_array($data) || !isset($data['package']) || !isset($data['files']) || !is_array($data['files'])) {
            throw new DeployException('Invalid deployment-manifest.json schema: ' . $manifestPath);
        }
        $pkgSha = strtolower((string) ($data['package']['sha256'] ?? ''));
        if ($strict && ($pkgSha === '' || !hash_equals($pkgSha, $zipSha))) {
            throw new DeployException("Manifest package SHA-256 mismatch ({$pkgSha} !== {$zipSha}).");
        }
        $manifestFiles = $data['files'];
        if (count($manifestFiles) !== count($zipFiles)) {
            throw new DeployException(
                'Manifest file count (' . count($manifestFiles) . ') does not match ZIP file count (' . count($zipFiles) . ').'
            );
        }
        foreach ($zipFiles as $rel => $meta) {
            if (!isset($manifestFiles[$rel]) || !is_array($manifestFiles[$rel])) {
                throw new DeployException('ZIP file missing from deployment-manifest.json: ' . $rel);
            }
            $mSha = strtolower((string) ($manifestFiles[$rel]['sha256'] ?? ''));
            $mSize = (int) ($manifestFiles[$rel]['sizeBytes'] ?? $manifestFiles[$rel]['size'] ?? -1);
            if (!hash_equals($mSha, $meta['sha256']) || $mSize !== $meta['size']) {
                throw new DeployException('Manifest hash/size mismatch for ZIP entry: ' . $rel);
            }
        }
        return $manifestPath;
    }

    /**
     * Copies a regular file to $dest atomically via temp file + rename, ensuring 0755 public dirs
     * and Apache-readable 0644 (or preserved existing) file permissions without broad recursive chmod.
     */
    public static function safeAtomicCopy(string $src, string $dest, string $root): void
    {
        $missingDirs = [];
        $parent = dirname($dest);
        while (!is_dir($parent)) {
            if ($parent === $root || $parent === '/' || $parent === '.') {
                break;
            }
            if (is_link($parent)) {
                throw new DeployException('Symlink detected while creating parent directory: ' . $parent);
            }
            $missingDirs[] = $parent;
            $parent = dirname($parent);
        }
        foreach (array_reverse($missingDirs) as $dir) {
            if (!mkdir($dir, 0755, false)) {
                throw new DeployException('Unable to create public directory: ' . $dir);
            }
            @chmod($dir, 0755);
        }

        $destParent = dirname($dest);
        $tmp = tempnam($destParent, '.iraqyar-');
        if ($tmp === false) {
            throw new DeployException('Unable to create temp file in: ' . $destParent);
        }

        try {
            if (!copy($src, $tmp)) {
                throw new DeployException("Failed copying {$src} to temp file {$tmp}");
            }
            $mode = 0644;
            if (is_file($dest)) {
                clearstatcache(true, $dest);
                $existingPerms = @fileperms($dest);
                if ($existingPerms !== false) {
                    $mode = $existingPerms & 0777;
                }
            }
            @chmod($tmp, $mode);
            if (!rename($tmp, $dest)) {
                throw new DeployException("Atomic rename failed: {$tmp} -> {$dest}");
            }
        } finally {
            if (file_exists($tmp)) {
                @unlink($tmp);
            }
        }
    }

    /**
     * Extracts asset/file URLs referenced in active sw.js so cleanup never quarantines live precache deps.
     *
     * @return array<string, bool>
     */
    private function extractSwReferencedPaths(string $swPath): array
    {
        $refs = [];
        if (!is_file($swPath)) {
            return $refs;
        }
        $content = (string) @file_get_contents($swPath);
        if (preg_match_all('/url:"([^"]+)"/', $content, $m)) {
            foreach ($m[1] as $u) {
                $norm = ltrim((string) $u, '/');
                if ($norm !== '') {
                    $refs[$norm] = true;
                }
            }
        }
        if (preg_match_all('/workbox-[0-9a-f]{8,64}\.js/i', $content, $wm)) {
            foreach ($wm[0] as $wb) {
                $refs[(string) $wb] = true;
            }
        }
        return $refs;
    }

    /**
     * Checks whether .htaccess has an exact R=301 RewriteRule matching the legacy /p/* relative path.
     */
    private function hasExact301Rule(string $htaccessContent, string $rel): bool
    {
        $lines = preg_split('/\r?\n/', $htaccessContent) ?: [];
        foreach ($lines as $line) {
            $trimmed = trim($line);
            if ($trimmed === '' || str_starts_with($trimmed, '#')) {
                continue;
            }
            $parts = preg_split('/\s+/', $trimmed);
            if (!is_array($parts) || count($parts) < 4) {
                continue;
            }
            if ($parts[0] === 'RewriteRule' && str_contains($parts[count($parts) - 1], 'R=301')) {
                $pattern = $parts[1];
                if (str_starts_with($pattern, '^') && str_ends_with($pattern, '$')) {
                    $unescaped = str_replace(['\\.', '\\-'], ['.', '-'], substr($pattern, 1, -1));
                    if ($unescaped === $rel) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    /**
     * Scans host public_html to identify unknown unmanaged files and protected category summaries
     * (never exposes private/live individual filenames in plan reports).
     *
     * @param array<string, string> $oldManifest
     * @param array<string, array{sha256: string, size: int}> $newFiles
     * @return array{unknown: array<int, string>, protected_categories: array<string, int>}
     */
    private function scanHostInventory(string $root, array $oldManifest, array $newFiles): array
    {
        $unknown = [];
        $protectedCategories = [];

        $it = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS),
            RecursiveIteratorIterator::SELF_FIRST
        );

        /** @var SplFileInfo $item */
        foreach ($it as $item) {
            $full = $item->getPathname();
            $rel = ltrim(substr($full, strlen($root)), '/');
            if ($rel === '') {
                continue;
            }
            if ($item->isLink()) {
                // Report only non-protected symlink presence safely without dereferencing
                $cat = self::protectedCategory($rel);
                if ($cat !== null) {
                    $protectedCategories[$cat] = ($protectedCategories[$cat] ?? 0) + 1;
                } else {
                    $unknown[] = $rel . ' (symlink)';
                }
                continue;
            }
            if ($item->isDir()) {
                continue;
            }
            $cat = self::protectedCategory($rel);
            if ($cat !== null) {
                $protectedCategories[$cat] = ($protectedCategories[$cat] ?? 0) + 1;
                continue;
            }
            if (!isset($newFiles[$rel]) && !isset($oldManifest[$rel])) {
                // Unknown files — INCLUDING unowned workbox-*.js — are ALWAYS reported as unknown and never auto-owned.
                $unknown[] = $rel;
            }
        }

        sort($unknown, SORT_STRING);
        ksort($protectedCategories, SORT_STRING);
        return [
            'unknown' => $unknown,
            'protected_categories' => $protectedCategories,
        ];
    }

    /**
     * Evaluates cleanup candidates strictly based on verified prior manifest ownership (or explicit owner
     * confirmation via --confirm-unowned), exact hash match, retirement grace period (>= 7 days),
     * live host + staged sw.js reference union, and live host + staged .htaccess exact 301 rules.
     *
     * @param array<string, string> $oldManifest
     * @param array<string, array{sha256: string, size: int}> $newFiles
     * @param array<string, float> $retired
     * @param array<string, bool> $confirmUnowned
     * @return array{
     *   quarantine: array<int, array<string, mixed>>,
     *   deferred: array<int, string>,
     *   sw_referenced: array<string, bool>,
     *   conflicts: array<int, array{path: string, reason: string}>
     * }
     */
    private function evaluateCleanupCandidates(
        string $root,
        string $stageDir,
        array $oldManifest,
        array $newFiles,
        float $cutoffTs,
        array $retired,
        array $confirmUnowned = [],
        bool $requireLiveHostHtaccess = false
    ): array {
        $stagedHtaccess = (string) @file_get_contents($stageDir . '/.htaccess');
        $liveHtaccessPath = $root . '/.htaccess';
        $liveHtaccess = (is_file($liveHtaccessPath) && !is_link($liveHtaccessPath))
            ? (string) @file_get_contents($liveHtaccessPath)
            : '';

        // Protect any asset referenced by EITHER the live host sw.js OR the staged release sw.js
        $stagedSwRefs = $this->extractSwReferencedPaths($stageDir . '/sw.js');
        $liveSwPath = $root . '/sw.js';
        $liveSwRefs = (is_file($liveSwPath) && !is_link($liveSwPath))
            ? $this->extractSwReferencedPaths($liveSwPath)
            : [];
        $swRefs = $stagedSwRefs + $liveSwRefs;

        // Candidate pool: ONLY manifest-owned paths plus explicitly owner-confirmed unowned paths.
        // Unknown files (even old workbox-*.js) are NEVER auto-added without ownership or explicit confirmation.
        $candidates = array_values(array_unique(array_merge(
            array_keys($oldManifest),
            array_keys($confirmUnowned)
        )));
        sort($candidates, SORT_STRING);

        $quarantine = [];
        $deferred = [];
        $swReferenced = [];
        $conflicts = [];

        foreach ($candidates as $rel) {
            if (isset($newFiles[$rel]) || self::isProtected($rel)) {
                continue;
            }
            $dest = self::inside($root, $rel);
            if (!is_file($dest)) {
                continue;
            }
            $actualSha = self::sha256File($dest);

            // Conflict check: previously managed file was manually modified on host!
            if (isset($oldManifest[$rel]) && !hash_equals($oldManifest[$rel], $actualSha)) {
                $conflicts[] = [
                    'path' => $rel,
                    'reason' => 'manually_modified_on_host',
                ];
                continue;
            }

            // Never quarantine any file still referenced by live host sw.js or staged sw.js
            if (isset($swRefs[$rel])) {
                $deferred[] = $rel;
                $swReferenced[$rel] = true;
                continue;
            }

            $isOwned = isset($oldManifest[$rel]);
            $isConfirmedUnowned = !$isOwned && isset($confirmUnowned[$rel]);
            if (!$isOwned && !$isConfirmedUnowned) {
                continue;
            }

            $isWorkbox = preg_match(self::WORKBOX_REGEX, $rel) === 1;
            $isOldHashedAsset = str_starts_with($rel, 'assets/') && preg_match(self::OLD_ASSET_REGEX, basename($rel)) === 1;
            $isLegacyPage = preg_match(self::OLD_PAGE_REGEX, $rel) === 1;

            if ($isWorkbox || $isOldHashedAsset) {
                $retiredAt = $retired[$rel] ?? INF;
                if ($retiredAt <= $cutoffTs) {
                    $quarantine[] = [
                        'path' => $rel,
                        'action' => 'quarantine',
                        'before' => $actualSha,
                        'after' => null,
                        'size' => (int) (@filesize($dest) ?: 0),
                    ];
                } else {
                    $deferred[] = $rel;
                }
                continue;
            }

            if ($isLegacyPage && ($isOwned || $isConfirmedUnowned)) {
                $stagedHas301 = $this->hasExact301Rule($stagedHtaccess, $rel);
                $liveHas301 = $this->hasExact301Rule($liveHtaccess, $rel);
                $redirectVerified = $requireLiveHostHtaccess
                    ? ($stagedHas301 && $liveHas301)
                    : $stagedHas301;
                if ($redirectVerified) {
                    $quarantine[] = [
                        'path' => $rel,
                        'action' => 'quarantine',
                        'before' => $actualSha,
                        'after' => null,
                        'size' => (int) (@filesize($dest) ?: 0),
                    ];
                } else {
                    $deferred[] = $rel;
                }
                continue;
            }

            if ($isConfirmedUnowned) {
                $quarantine[] = [
                    'path' => $rel,
                    'action' => 'quarantine',
                    'before' => $actualSha,
                    'after' => null,
                    'size' => (int) (@filesize($dest) ?: 0),
                ];
                continue;
            }

            // Conservative default: retain any other removed file unless explicitly handled above
            $deferred[] = $rel;
        }

        return [
            'quarantine' => $quarantine,
            'deferred' => $deferred,
            'sw_referenced' => $swReferenced,
            'conflicts' => $conflicts,
        ];
    }

    /**
     * Loads old managed manifest from state + optional --previous ZIP or --previous-manifest baseline.
     *
     * @return array<string, string>
     */
    private function loadOldManifest(string $state, string $root, array $opts): array
    {
        $manifestPath = $state . '/manifest.json';
        $raw = self::readJson($manifestPath, []);
        $old = is_array($raw) ? $raw : [];

        // Normalize if manifest stores structured entries
        $normalized = [];
        foreach ($old as $k => $v) {
            if (is_string($k) && is_string($v)) {
                $normalized[$k] = strtolower($v);
            } elseif (is_string($k) && is_array($v) && is_string($v['sha256'] ?? null)) {
                $normalized[$k] = strtolower($v['sha256']);
            }
        }

        if ($opts['previous_manifest'] !== null && $opts['previous_manifest'] !== '') {
            $pmPath = realpath((string) $opts['previous_manifest']);
            if ($pmPath === false || !is_file($pmPath)) {
                throw new DeployException('Previous manifest file not found: ' . (string) $opts['previous_manifest']);
            }
            if (str_starts_with($pmPath, $root . '/')) {
                throw new DeployException('Keep previous manifest outside public_html.');
            }
            $pmData = self::readJson($pmPath);
            $pmFiles = is_array($pmData['files'] ?? null) ? $pmData['files'] : $pmData;
            if (!is_array($pmFiles)) {
                throw new DeployException('Invalid previous manifest format: ' . $pmPath);
            }
            $prior = [];
            foreach ($pmFiles as $rel => $val) {
                $safeRel = self::checkedRel((string) $rel);
                if (self::isProtected($safeRel)) {
                    continue;
                }
                if (is_string($val)) {
                    $prior[$safeRel] = strtolower($val);
                } elseif (is_array($val) && is_string($val['sha256'] ?? null)) {
                    $prior[$safeRel] = strtolower($val['sha256']);
                }
            }
            $normalized = array_merge($prior, $normalized);
        }

        if ($opts['previous'] !== null && $opts['previous'] !== '') {
            $prevPath = realpath((string) $opts['previous']);
            if ($prevPath === false || !is_file($prevPath)) {
                throw new DeployException('Previous ZIP archive not found: ' . (string) $opts['previous']);
            }
            if (str_starts_with($prevPath, $root . '/')) {
                throw new DeployException('Keep previous ZIP outside public_html.');
            }
            $prevEntries = $this->inspectAndStageArchive($prevPath, null, true);
            $prior = [];
            foreach ($prevEntries as $rel => $meta) {
                $prior[$rel] = $meta['sha256'];
            }
            $normalized = array_merge($prior, $normalized);
        }

        return $normalized;
    }

    private function assertNoIncompleteTransactions(string $state): void
    {
        $txDir = $state . '/transactions';
        if (!is_dir($txDir)) {
            return;
        }
        $entries = @scandir($txDir) ?: [];
        foreach ($entries as $entry) {
            if ($entry === '.' || $entry === '..') {
                continue;
            }
            $jp = $txDir . '/' . $entry . '/journal.json';
            if (is_file($jp)) {
                $j = self::readJson($jp, []);
                if (is_array($j) && ($j['status'] ?? '') === 'in_progress') {
                    throw new DeployException('Incomplete transaction found; run rollback first: ' . $entry);
                }
            }
        }
    }

    private function resolveZipPath(array $opts, string $root): string
    {
        $zipInput = $opts['zip'];
        if ($zipInput === null || $zipInput === '' || !is_file((string) $zipInput)) {
            throw new DeployException('Specify an existing trusted --zip outside public_html.');
        }
        $real = realpath((string) $zipInput);
        if ($real === false || !is_file($real)) {
            throw new DeployException('Unable to resolve --zip path: ' . (string) $zipInput);
        }
        if (str_starts_with($real, $root . '/')) {
            throw new DeployException('Keep deployment ZIP strictly outside public_html: ' . $real);
        }
        return $real;
    }

    private function makePrivateTempDir(string $state, string $prefix): string
    {
        $dir = $state . '/' . $prefix . bin2hex(random_bytes(8));
        if (!mkdir($dir, 0700, false)) {
            throw new DeployException('Unable to create private staging dir: ' . $dir);
        }
        @chmod($dir, 0700);
        return $dir;
    }

    private function removeTree(string $dir): void
    {
        if (!is_dir($dir) || is_link($dir)) {
            return;
        }
        $it = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS),
            RecursiveIteratorIterator::CHILD_FIRST
        );
        /** @var SplFileInfo $item */
        foreach ($it as $item) {
            if ($item->isDir() && !$item->isLink()) {
                @rmdir($item->getPathname());
            } else {
                @unlink($item->getPathname());
            }
        }
        @rmdir($dir);
    }

    /**
     * Crash-safe and failure-safe one-shot Cron guard.
     * Claims the key on disk with status='in_progress' BEFORE any mutation so even a crash/SIGKILL
     * or failed attempt prevents subsequent Cron firings from re-running automatically.
     *
     * @return array{marker_path: ?string, early_exit: ?int}
     */
    private function claimOnceKey(string $state, string $mode, array $opts): array
    {
        if ($opts['once_key'] === null || $opts['once_key'] === '') {
            return ['marker_path' => null, 'early_exit' => null];
        }
        $safeKey = preg_replace('/[^A-Za-z0-9._-]/', '_', (string) $opts['once_key']);
        $onceDir = $state . '/once-keys';
        if (!is_dir($onceDir)) {
            if (!mkdir($onceDir, 0700, true)) {
                throw new DeployException('Unable to create once-keys directory: ' . $onceDir);
            }
            @chmod($onceDir, 0700);
        }
        $markerPath = $onceDir . '/' . $safeKey . '.json';
        if (is_file($markerPath)) {
            $marker = self::readJson($markerPath, []);
            $prevStatus = (string) ($marker['status'] ?? 'unknown');
            if ($prevStatus === 'succeeded') {
                $this->emitOutput($opts['json'], [
                    'status' => 'ALREADY_APPLIED',
                    'once_key' => $safeKey,
                    'mode' => $marker['mode'] ?? $mode,
                    'applied_at' => $marker['applied_at'] ?? null,
                    'transaction' => $marker['transaction'] ?? null,
                ], "ALREADY_APPLIED: once-key '{$safeKey}' already succeeded. Remove this Cron job now.");
                return ['marker_path' => $markerPath, 'early_exit' => 0];
            }
            $this->emitOutput($opts['json'], [
                'status' => 'ONCE_KEY_BLOCKED',
                'once_key' => $safeKey,
                'previous_status' => $prevStatus,
                'started_at' => $marker['started_at'] ?? null,
                'failed_at' => $marker['failed_at'] ?? null,
                'error' => $marker['error'] ?? null,
                'action_required' => 'Previous run failed or terminated abruptly. Inspect logs/rollback, remove Cron job, and use a new --once-key after resolving.',
            ], "ONCE_KEY_BLOCKED: once-key '{$safeKey}' has previous status '{$prevStatus}' (failed or interrupted). Refusing automatic retry. Remove Cron, inspect logs/rollback, and use a new --once-key.");
            return ['marker_path' => $markerPath, 'early_exit' => 2];
        }

        // Atomically claim the once-key BEFORE running the operation (protects against crash/SIGKILL)
        self::atomicWriteJson($markerPath, [
            'once_key' => $safeKey,
            'mode' => $mode,
            'status' => 'in_progress',
            'pid' => getmypid(),
            'started_at' => gmdate('c'),
            'transaction' => null,
        ]);
        return ['marker_path' => $markerPath, 'early_exit' => null];
    }

    /**
     * Implements `plan` (non-destructive preview) and `apply` (install/update release files).
     */
    private function runPlanOrApply(string $mode, string $root, string $state, array $opts): int
    {
        $onceMarkerPath = null;
        if ($mode === 'apply') {
            $claim = $this->claimOnceKey($state, 'apply', $opts);
            if ($claim['early_exit'] !== null) {
                return $claim['early_exit'];
            }
            $onceMarkerPath = $claim['marker_path'];
        }

        try {
            $this->assertNoIncompleteTransactions($state);

            $confirmOverwrite = $this->parseConfirmedRelList($opts['confirm_overwrite'], '--confirm-overwrite');
            $confirmUnowned = $this->parseConfirmedRelList($opts['confirm_unowned'], '--confirm-unowned');

            $zipPath = $this->resolveZipPath($opts, $root);
            $zipSha = $this->verifyZipChecksum($zipPath, $opts['sha256'], $mode === 'apply');

            $oldManifest = $this->loadOldManifest($state, $root, $opts);
            $firstRunNoBaseline = ($oldManifest === []);

            $stageDir = $this->makePrivateTempDir($state, 'stage-');
            try {
                $newFiles = $this->inspectAndStageArchive($zipPath, $stageDir, true);
                $verifiedManifest = $this->verifyReleaseManifest($zipPath, $zipSha, $newFiles, $opts['manifest'], $mode === 'apply');

                $installChanges = [];
                $installConflicts = [];
                $requiredInstallBytes = 0;
                $requiredBackupBytes = 0;

                foreach ($newFiles as $rel => $meta) {
                    $dest = self::inside($root, $rel);
                    if (!file_exists($dest)) {
                        $installChanges[] = [
                            'path' => $rel,
                            'action' => 'create',
                            'before' => null,
                            'after' => $meta['sha256'],
                            'size' => $meta['size'],
                        ];
                        $requiredInstallBytes += $meta['size'];
                    } else {
                        $beforeSha = self::sha256File($dest);
                        if (!hash_equals($beforeSha, $meta['sha256'])) {
                            // Detect manual post-deploy edits to previously managed files!
                            $manuallyModified = isset($oldManifest[$rel]) && !hash_equals($oldManifest[$rel], $beforeSha);
                            if ($manuallyModified && !isset($confirmOverwrite[$rel])) {
                                $installConflicts[] = [
                                    'path' => $rel,
                                    'reason' => 'managed_file_manually_modified_on_host',
                                ];
                                continue;
                            }
                            $oldSize = (int) (@filesize($dest) ?: 0);
                            $installChanges[] = [
                                'path' => $rel,
                                'action' => 'replace',
                                'before' => $beforeSha,
                                'after' => $meta['sha256'],
                                'size' => $meta['size'],
                            ];
                            $requiredInstallBytes += $meta['size'];
                            $requiredBackupBytes += $oldSize;
                        }
                    }
                }

                $retiredRaw = self::readJson($state . '/retired.json', []);
                $retired = is_array($retiredRaw) ? $retiredRaw : [];
                $now = (float) time();
                $cutoffTs = $now - ((int) $opts['grace_days'] * 86400);

                $cleanupEval = $this->evaluateCleanupCandidates(
                    $root,
                    $stageDir,
                    $oldManifest,
                    $newFiles,
                    $cutoffTs,
                    $retired,
                    $confirmUnowned,
                    false
                );
                $hostInventory = $this->scanHostInventory($root, $oldManifest, $newFiles);

                // Track retirement timestamps for newly retired owned/confirmed hashed assets & workbox files
                // (never mark an asset retired while live or staged sw.js still references it)
                $swReferenced = $cleanupEval['sw_referenced'];
                $nextRetired = [];
                foreach ($retired as $k => $ts) {
                    if (!isset($newFiles[$k]) && !isset($swReferenced[$k]) && is_numeric($ts)) {
                        $nextRetired[(string) $k] = (float) $ts;
                    }
                }
                foreach ($cleanupEval['deferred'] as $rel) {
                    if (isset($swReferenced[$rel])) {
                        continue;
                    }
                    if (
                        preg_match(self::WORKBOX_REGEX, $rel) === 1
                        || (str_starts_with($rel, 'assets/') && preg_match(self::OLD_ASSET_REGEX, basename($rel)) === 1)
                    ) {
                        if (!isset($nextRetired[$rel])) {
                            $nextRetired[$rel] = $now;
                        }
                    }
                }

                $allConflicts = array_merge($installConflicts, $cleanupEval['conflicts']);

                $freeRootBytes = @disk_free_space($root);
                $freeStateBytes = @disk_free_space($state);
                $estimatedTotalNeed = $requiredInstallBytes + $requiredBackupBytes + (10 * 1024 * 1024);
                $diskSufficient = (
                    ($freeRootBytes === false || $freeRootBytes >= ($requiredInstallBytes + 5 * 1024 * 1024))
                    && ($freeStateBytes === false || $freeStateBytes >= ($requiredBackupBytes + 5 * 1024 * 1024))
                );

                $counts = [
                    'create' => 0,
                    'replace' => 0,
                    'install_conflicts' => count($installConflicts),
                    'cleanup_eligible_quarantine' => count($cleanupEval['quarantine']),
                    'deferred_grace_or_retained' => count($cleanupEval['deferred']),
                    'conflicts' => count($allConflicts),
                    'unknown_host_files' => count($hostInventory['unknown']),
                ];
                foreach ($installChanges as $ch) {
                    $counts[$ch['action']]++;
                }

                $report = [
                    'tool_version' => self::VERSION,
                    'mode' => $mode,
                    'timestamp_utc' => gmdate('c'),
                    'root' => $root,
                    'zip_sha256' => $zipSha,
                    'release_manifest_verified' => $verifiedManifest !== null,
                    'first_run_without_prior_manifest' => $firstRunNoBaseline,
                    'package_files' => count($newFiles),
                    'counts' => $counts,
                    'disk_space' => [
                        'install_bytes' => $requiredInstallBytes,
                        'backup_bytes' => $requiredBackupBytes,
                        'estimated_need_bytes' => $estimatedTotalNeed,
                        'free_root_bytes' => $freeRootBytes !== false ? (int) $freeRootBytes : null,
                        'free_state_bytes' => $freeStateBytes !== false ? (int) $freeStateBytes : null,
                        'sufficient' => $diskSufficient,
                    ],
                    'protected_categories_summary' => $hostInventory['protected_categories'],
                    'changes' => $installChanges,
                    'install_conflicts' => $installConflicts,
                    'cleanup_eligible' => $cleanupEval['quarantine'],
                    'retained_old_managed_files' => $cleanupEval['deferred'],
                    'conflicts' => $allConflicts,
                    'unknown_host_files' => $hostInventory['unknown'],
                ];

                self::atomicWriteJson($state . '/last-plan.json', $report);

                if ($mode === 'plan') {
                    $textLines = [
                        '=== IRAQYAR DEPLOY PLAN (PREVIEW ONLY — NO LIVE FILES CHANGED) ===',
                        'Root: ' . $root,
                        'ZIP SHA-256: ' . $zipSha,
                        'Release Manifest Verified: ' . ($verifiedManifest !== null ? 'YES' : 'NO (optional on plan)'),
                        'Package Files: ' . count($newFiles),
                        'Create: ' . $counts['create'] . ' | Replace: ' . $counts['replace'],
                        'Install Conflicts (manual edits blocking apply): ' . $counts['install_conflicts'],
                        'Cleanup Eligible (run explicit cleanup): ' . $counts['cleanup_eligible_quarantine'],
                        'Deferred / Grace-Retained: ' . $counts['deferred_grace_or_retained'],
                        'Total Conflicts (manual edits, preserved): ' . $counts['conflicts'],
                        'Unknown Host Files (preserved): ' . $counts['unknown_host_files'],
                        'Protected Categories (filenames redacted): ' . json_encode($hostInventory['protected_categories'], JSON_UNESCAPED_SLASHES),
                        'Disk Space Sufficient: ' . ($diskSufficient ? 'YES' : 'WARNING — LOW SPACE'),
                        'Report: ' . $state . '/last-plan.json',
                    ];
                    if ($firstRunNoBaseline) {
                        $textLines[] = 'NOTE: First run with no prior manifest. Apply will install & record release files without deleting unknown files.';
                    }
                    foreach ($installConflicts as $ic) {
                        $textLines[] = 'CONFLICT (manual edit on host) ' . $ic['path'];
                    }
                    foreach ($installChanges as $ch) {
                        $textLines[] = strtoupper($ch['action']) . ' ' . $ch['path'];
                    }
                    $textLines[] = 'PREVIEW ONLY: no website files changed.';
                    $this->emitOutput($opts['json'], $report, implode("\n", $textLines));
                    return 0;
                }

                if ($installConflicts !== []) {
                    $conflictPaths = array_map(static fn(array $c): string => (string) $c['path'], $installConflicts);
                    throw new DeployException(
                        'Apply aborted: previously managed file(s) were manually modified on host: '
                        . implode(', ', $conflictPaths)
                        . '. Inspect differences first or explicitly confirm via --confirm-overwrite='
                        . implode(',', $conflictPaths)
                    );
                }

                if (!$diskSufficient) {
                    throw new DeployException('Insufficient free disk space on webroot or state filesystem.');
                }

                $txId = $this->executeTransaction(
                    'apply',
                    $root,
                    $state,
                    $stageDir,
                    $newFiles,
                    $oldManifest,
                    $installChanges,
                    $zipSha,
                    $nextRetired,
                    $opts['fail_after_count']
                );

                if ($onceMarkerPath !== null) {
                    self::atomicWriteJson($onceMarkerPath, [
                        'once_key' => (string) $opts['once_key'],
                        'mode' => 'apply',
                        'status' => 'succeeded',
                        'transaction' => $txId,
                        'zip_sha256' => $zipSha,
                        'applied_at' => gmdate('c'),
                    ]);
                }

                $result = [
                    'status' => 'SUCCESS',
                    'mode' => 'apply',
                    'transaction' => $txId,
                    'zip_sha256' => $zipSha,
                    'created' => $counts['create'],
                    'replaced' => $counts['replace'],
                    'cleanup_eligible_pending' => $counts['cleanup_eligible_quarantine'],
                    'conflicts_preserved' => $counts['conflicts'],
                    'report' => $state . '/last-plan.json',
                ];
                $msg = "SUCCESS. Transaction: {$txId} (created={$counts['create']}, replaced={$counts['replace']}).\n"
                    . "To rollback if needed: php /path/to/iraqyar-deploy.php rollback --root={$root} --state={$state} --transaction={$txId}";
                if ($counts['cleanup_eligible_quarantine'] > 0) {
                    $msg .= "\nNote: {$counts['cleanup_eligible_quarantine']} retired/legacy file(s) are eligible for explicit 'cleanup' (quarantine).";
                }
                $this->emitOutput($opts['json'], $result, $msg);
                return 0;
            } finally {
                $this->removeTree($stageDir);
            }
        } catch (Throwable $e) {
            if ($onceMarkerPath !== null) {
                self::atomicWriteJson($onceMarkerPath, [
                    'once_key' => (string) $opts['once_key'],
                    'mode' => 'apply',
                    'status' => 'failed',
                    'failed_at' => gmdate('c'),
                    'error' => $e->getMessage(),
                ]);
            }
            throw $e;
        }
    }

    /**
     * Explicit `cleanup` command:
     * - Permitted ONLY when the input ZIP exactly matches the currently installed release on host.
     * - Inspects LIVE host sw.js and .htaccess (in addition to staged release copies).
     * - Quarantines ONLY manifest-owned (or explicitly owner-confirmed via --confirm-unowned) retired
     *   assets (>= 7 days) and legacy /p/* files whose exact 301 redirect is active on live host .htaccess.
     * - NEVER permanently deletes quarantine backups automatically.
     */
    private function runCleanup(string $root, string $state, array $opts): int
    {
        $claim = $this->claimOnceKey($state, 'cleanup', $opts);
        if ($claim['early_exit'] !== null) {
            return $claim['early_exit'];
        }
        $onceMarkerPath = $claim['marker_path'];

        try {
            $this->assertNoIncompleteTransactions($state);

            $confirmUnowned = $this->parseConfirmedRelList($opts['confirm_unowned'], '--confirm-unowned');

            $zipPath = $this->resolveZipPath($opts, $root);
            $zipSha = $this->verifyZipChecksum($zipPath, $opts['sha256'], true);
            $oldManifest = $this->loadOldManifest($state, $root, $opts);

            if ($oldManifest === []) {
                throw new DeployException('Cleanup refused: no prior managed manifest exists. Refusing to quarantine unmanaged host files.');
            }

            // Mandatory active-release check: input ZIP MUST match currently installed release!
            $currentReleasePath = $state . '/current-release.json';
            if (!is_file($currentReleasePath)) {
                throw new DeployException(
                    'Cleanup refused: no installed release record (current-release.json) found in state. Run apply with this release first.'
                );
            }
            $currentRelease = self::readJson($currentReleasePath);
            $installedSha = is_array($currentRelease) ? strtolower((string) ($currentRelease['package_sha256'] ?? '')) : '';
            if ($installedSha === '' || !hash_equals($installedSha, $zipSha)) {
                throw new DeployException(
                    "Cleanup refused: input ZIP SHA-256 ({$zipSha}) does not match currently installed release ({$installedSha})."
                );
            }

            $stageDir = $this->makePrivateTempDir($state, 'stage-');
            try {
                $newFiles = $this->inspectAndStageArchive($zipPath, $stageDir, true);
                $this->verifyReleaseManifest($zipPath, $zipSha, $newFiles, $opts['manifest'], true);

                // Verify live host entrypoints exist and live index.html matches the installed release
                foreach (['index.html', 'sw.js', '.htaccess'] as $liveKey) {
                    $livePath = self::inside($root, $liveKey);
                    if (!is_file($livePath)) {
                        throw new DeployException("Cleanup refused: live host is missing required file {$liveKey}.");
                    }
                }
                $liveIndexSha = self::sha256File(self::inside($root, 'index.html'));
                if (!hash_equals($newFiles['index.html']['sha256'], $liveIndexSha)) {
                    throw new DeployException(
                        'Cleanup refused: live host index.html does not match the installed release ZIP.'
                    );
                }

                $retiredRaw = self::readJson($state . '/retired.json', []);
                $retired = is_array($retiredRaw) ? $retiredRaw : [];
                $now = (float) time();
                $cutoffTs = $now - ((int) $opts['grace_days'] * 86400);

                $eval = $this->evaluateCleanupCandidates(
                    $root,
                    $stageDir,
                    $oldManifest,
                    $newFiles,
                    $cutoffTs,
                    $retired,
                    $confirmUnowned,
                    true
                );

                // Safely compute next retired.json map:
                // - Keep existing retired entries ONLY if not back in release and NOT referenced by live/staged sw.js
                // - Record retirement start timestamp ($now) for newly deferred eligible hashed assets / workbox files
                //   that do not yet have a retirement timestamp (NEVER overwriting earlier timestamps, NEVER bypassing
                //   the hard 7-day minimum grace period, and NEVER marking sw.js-referenced assets as retired).
                $swReferenced = $eval['sw_referenced'];
                $nextRetired = [];
                foreach ($retired as $k => $ts) {
                    if (is_string($k) && !isset($newFiles[$k]) && !isset($swReferenced[$k]) && is_numeric($ts)) {
                        $nextRetired[$k] = (float) $ts;
                    }
                }
                $newlyRetiredPaths = [];
                foreach ($eval['deferred'] as $rel) {
                    if (isset($swReferenced[$rel])) {
                        continue;
                    }
                    if (
                        preg_match(self::WORKBOX_REGEX, $rel) === 1
                        || (str_starts_with($rel, 'assets/') && preg_match(self::OLD_ASSET_REGEX, basename($rel)) === 1)
                    ) {
                        if (!isset($nextRetired[$rel])) {
                            $nextRetired[$rel] = $now;
                            $newlyRetiredPaths[] = $rel;
                        }
                    }
                }
                ksort($nextRetired, SORT_STRING);

                $normalizedOldRetired = [];
                foreach ($retired as $k => $ts) {
                    if (is_string($k) && is_numeric($ts)) {
                        $normalizedOldRetired[$k] = (float) $ts;
                    }
                }
                ksort($normalizedOldRetired, SORT_STRING);

                if ($eval['quarantine'] === []) {
                    if ($nextRetired !== $normalizedOldRetired) {
                        self::atomicWriteJson($state . '/retired.json', $nextRetired);
                        $this->logLine(
                            'RETIRED_TIMESTAMPS_UPDATED recorded=' . count($newlyRetiredPaths)
                            . ' total_tracked=' . count($nextRetired)
                        );
                    }
                    if ($onceMarkerPath !== null) {
                        self::atomicWriteJson($onceMarkerPath, [
                            'once_key' => (string) $opts['once_key'],
                            'mode' => 'cleanup',
                            'status' => 'succeeded',
                            'transaction' => null,
                            'applied_at' => gmdate('c'),
                        ]);
                    }
                    $payload = [
                        'status' => 'NO_OP',
                        'mode' => 'cleanup',
                        'quarantined' => 0,
                        'deferred' => count($eval['deferred']),
                        'retirement_timestamps_recorded' => count($newlyRetiredPaths),
                        'newly_retired_paths' => $newlyRetiredPaths,
                        'conflicts_preserved' => $eval['conflicts'],
                    ];
                    $this->emitOutput(
                        $opts['json'],
                        $payload,
                        'CLEANUP NO-OP: 0 files eligible for quarantine (deferred=' . count($eval['deferred'])
                        . ', retirement_timestamps_recorded=' . count($newlyRetiredPaths)
                        . ', conflicts=' . count($eval['conflicts']) . ').'
                    );
                    return 0;
                }

                foreach ($eval['quarantine'] as $q) {
                    unset($nextRetired[$q['path']]);
                }

                $txId = $this->executeTransaction(
                    'cleanup',
                    $root,
                    $state,
                    $stageDir,
                    $newFiles,
                    $oldManifest,
                    $eval['quarantine'],
                    $zipSha,
                    $nextRetired,
                    $opts['fail_after_count']
                );

                if ($onceMarkerPath !== null) {
                    self::atomicWriteJson($onceMarkerPath, [
                        'once_key' => (string) $opts['once_key'],
                        'mode' => 'cleanup',
                        'status' => 'succeeded',
                        'transaction' => $txId,
                        'applied_at' => gmdate('c'),
                    ]);
                }

                $payload = [
                    'status' => 'SUCCESS',
                    'mode' => 'cleanup',
                    'transaction' => $txId,
                    'quarantined' => count($eval['quarantine']),
                    'quarantine_dir' => $state . '/transactions/' . $txId . '/original',
                    'deferred' => count($eval['deferred']),
                    'retirement_timestamps_recorded' => count($newlyRetiredPaths),
                    'newly_retired_paths' => $newlyRetiredPaths,
                    'conflicts_preserved' => $eval['conflicts'],
                ];
                $msg = "CLEANUP SUCCESS. Transaction: {$txId} | Quarantined: " . count($eval['quarantine'])
                    . " file(s) preserved in {$state}/transactions/{$txId}/original (never auto-deleted).";
                $this->emitOutput($opts['json'], $payload, $msg);
                return 0;
            } finally {
                $this->removeTree($stageDir);
            }
        } catch (Throwable $e) {
            if ($onceMarkerPath !== null) {
                self::atomicWriteJson($onceMarkerPath, [
                    'once_key' => (string) $opts['once_key'],
                    'mode' => 'cleanup',
                    'status' => 'failed',
                    'failed_at' => gmdate('c'),
                    'error' => $e->getMessage(),
                ]);
            }
            throw $e;
        }
    }

    /**
     * Executes backup-before-write transactional install/quarantine with atomic per-file swap
     * and automatic rollback on any failure.
     *
     * @param array<string, array{sha256: string, size: int}> $newFiles
     * @param array<string, string> $oldManifest
     * @param array<int, array<string, mixed>> $changes
     * @param array<string, float> $nextRetired
     */
    private function executeTransaction(
        string $txType,
        string $root,
        string $state,
        string $stageDir,
        array $newFiles,
        array $oldManifest,
        array $changes,
        string $packageSha,
        array $nextRetired,
        ?int $failAfterCount
    ): string {
        $manifestPath = $state . '/manifest.json';
        $txId = gmdate('Ymd\THis\Z') . '-' . substr($packageSha, 0, 8) . '-' . getmypid();
        $txDir = $state . '/transactions/' . $txId;
        $origDir = $txDir . '/original';

        if (!mkdir($origDir, 0700, true)) {
            throw new DeployException('Unable to create transaction directory: ' . $txDir);
        }
        @chmod($txDir, 0700);
        @chmod($origDir, 0700);

        $entries = [];
        foreach ($changes as $ch) {
            $entries[] = [
                'path' => $ch['path'],
                'action' => $ch['action'],
                'before' => $ch['before'],
                'after' => $ch['after'],
                'state' => 'pending',
            ];
        }

        // Order: assets first (0), inner HTML pages (1), index.html/sw.js/.htaccess (2), quarantine (3)
        usort($entries, static function (array $a, array $b): int {
            $rank = static function (array $e): int {
                if ($e['action'] === 'quarantine') {
                    return 3;
                }
                if (in_array($e['path'], ['index.html', 'sw.js', '.htaccess'], true)) {
                    return 2;
                }
                if (str_ends_with((string) $e['path'], '.html')) {
                    return 1;
                }
                return 0;
            };
            $ra = $rank($a);
            $rb = $rank($b);
            return $ra !== $rb ? ($ra <=> $rb) : strcmp((string) $a['path'], (string) $b['path']);
        });

        $journal = [
            'transaction' => $txId,
            'type' => $txType,
            'root' => $root,
            'status' => 'in_progress',
            'started_at' => gmdate('c'),
            'package_sha256' => $packageSha,
            'manifest_before' => $oldManifest,
            'retired_before' => self::readJson($state . '/retired.json', []),
            'current_release_before' => self::readJson($state . '/current-release.json', null),
            'entries' => $entries,
        ];
        self::atomicWriteJson($txDir . '/journal.json', $journal);
        $this->logLine("TRANSACTION_STARTED id={$txId} type={$txType} entries=" . count($entries));

        try {
            // Phase 1: Verify every target unchanged & create verified backups BEFORE touching live site
            foreach ($journal['entries'] as $entry) {
                if (self::isProtected($entry['path'])) {
                    throw new DeployException('Refusing transaction on protected file: ' . $entry['path']);
                }
                $dest = self::inside($root, $entry['path']);
                $actual = file_exists($dest) ? self::sha256File($dest) : null;
                if ($actual !== $entry['before']) {
                    throw new DeployException('File changed during planning (abort before write): ' . $entry['path']);
                }
                if ($actual !== null) {
                    $backupPath = self::inside($origDir, $entry['path']);
                    $backupParent = dirname($backupPath);
                    if (!is_dir($backupParent) && !mkdir($backupParent, 0700, true)) {
                        throw new DeployException('Unable to create backup dir: ' . $backupParent);
                    }
                    if (!copy($dest, $backupPath)) {
                        throw new DeployException('Failed creating backup for: ' . $entry['path']);
                    }
                    @chmod($backupPath, 0600);
                    if (!hash_equals($actual, self::sha256File($backupPath))) {
                        throw new DeployException('Backup SHA-256 verification failed: ' . $entry['path']);
                    }
                }
            }

            // Phase 2: Execute ordered atomic replacements / quarantine
            $completed = 0;
            foreach ($journal['entries'] as $idx => $entry) {
                if ($failAfterCount !== null && $completed >= $failAfterCount) {
                    throw new DeployException('Simulated mid-deploy failure after ' . $completed . ' operations (--test-fail-after).');
                }
                $dest = self::inside($root, $entry['path']);
                $actual = file_exists($dest) ? self::sha256File($dest) : null;
                if ($actual !== $entry['before']) {
                    throw new DeployException('File changed mid-deployment: ' . $entry['path']);
                }

                $journal['entries'][$idx]['state'] = 'started';
                self::atomicWriteJson($txDir . '/journal.json', $journal);

                if ($entry['action'] === 'quarantine') {
                    if (!unlink($dest)) {
                        throw new DeployException('Unable to move file to quarantine (unlink failed): ' . $entry['path']);
                    }
                } else {
                    $staged = self::inside($stageDir, $entry['path']);
                    self::safeAtomicCopy($staged, $dest, $root);
                    if (!hash_equals((string) $entry['after'], self::sha256File($dest))) {
                        throw new DeployException('Post-install SHA-256 mismatch: ' . $entry['path']);
                    }
                }

                $journal['entries'][$idx]['state'] = 'done';
                self::atomicWriteJson($txDir . '/journal.json', $journal);
                $completed++;
            }

            // Phase 3: Commit merged manifest (keeping deferred old ownership; dropping quarantined files)
            $merged = [];
            foreach ($oldManifest as $k => $v) {
                if (!self::isProtected($k)) {
                    $merged[$k] = $v;
                }
            }
            if ($txType === 'apply') {
                foreach ($newFiles as $rel => $meta) {
                    $merged[$rel] = $meta['sha256'];
                }
            }
            foreach ($journal['entries'] as $entry) {
                if ($entry['action'] === 'quarantine') {
                    unset($merged[$entry['path']]);
                }
            }
            ksort($merged, SORT_STRING);

            self::atomicWriteJson($manifestPath, $merged);
            self::atomicWriteJson($state . '/retired.json', $nextRetired);
            if ($txType === 'apply') {
                self::atomicWriteJson($state . '/current-release.json', [
                    'package_sha256' => $packageSha,
                    'transaction' => $txId,
                    'applied_at' => gmdate('c'),
                    'key_files' => [
                        'index.html' => $newFiles['index.html']['sha256'] ?? null,
                        'sw.js' => $newFiles['sw.js']['sha256'] ?? null,
                        '.htaccess' => $newFiles['.htaccess']['sha256'] ?? null,
                    ],
                ]);
            }
            $journal['status'] = 'committed';
            $journal['committed_at'] = gmdate('c');
            self::atomicWriteJson($txDir . '/journal.json', $journal);
            $this->logLine("TRANSACTION_COMMITTED id={$txId}");
        } catch (Throwable $deployError) {
            fwrite(STDERR, "Deployment failed ({$deployError->getMessage()}); attempting automatic rollback of {$txId}...\n");
            $this->logLine("TRANSACTION_FAILED id={$txId} error=" . $deployError->getMessage());
            try {
                $this->performRollback($root, $state, $txDir, $journal, $manifestPath);
                fwrite(STDERR, "Automatic rollback completed cleanly for {$txId}.\n");
            } catch (Throwable $rbError) {
                fwrite(STDERR, "CRITICAL ROLLBACK_ERROR for {$txId}: {$rbError->getMessage()}\n");
                $this->logLine("ROLLBACK_ERROR id={$txId} error=" . $rbError->getMessage());
                throw new DeployException(
                    "Deployment failed ({$deployError->getMessage()}) AND automatic rollback failed ({$rbError->getMessage()}). "
                    . "Inspect {$txDir}/journal.json and restore manually from {$origDir} or full backup."
                );
            }
            throw $deployError;
        }

        return $txId;
    }

    private function runRollback(string $root, string $state, array $opts): int
    {
        $txId = (string) ($opts['transaction'] ?? '');
        if ($txId === '' || preg_match(self::TX_ID_REGEX, $txId) !== 1) {
            throw new DeployException('Specify a valid --transaction ID printed by apply/cleanup.');
        }
        $txsDir = $state . '/transactions';
        $txDir = $txsDir . '/' . $txId;
        $journalPath = $txDir . '/journal.json';
        if (!is_file($journalPath)) {
            throw new DeployException('Transaction journal not found: ' . $txId);
        }
        $journal = self::readJson($journalPath);
        if (!is_array($journal) || ($journal['root'] ?? '') !== $root || ($journal['status'] ?? '') === 'rolled_back') {
            throw new DeployException('Unknown, wrong-root, or already rolled-back transaction: ' . $txId);
        }

        // Enforce newest active (committed or in_progress) transaction only
        $active = [];
        $items = @scandir($txsDir) ?: [];
        foreach ($items as $item) {
            if ($item === '.' || $item === '..') {
                continue;
            }
            $jp = $txsDir . '/' . $item . '/journal.json';
            if (is_file($jp)) {
                $j = self::readJson($jp, []);
                if (is_array($j) && in_array($j['status'] ?? '', ['committed', 'in_progress'], true)) {
                    $active[] = $item;
                }
            }
        }
        sort($active, SORT_STRING);
        $newest = $active !== [] ? $active[count($active) - 1] : null;
        if ($newest === null || $txId !== $newest) {
            throw new DeployException('Rollback is only permitted on the newest active transaction (' . ($newest ?? 'none') . ').');
        }

        $this->performRollback($root, $state, $txDir, $journal, $state . '/manifest.json');
        $this->emitOutput($opts['json'], [
            'status' => 'ROLLED_BACK',
            'transaction' => $txId,
            'root' => $root,
        ], "ROLLBACK SUCCESS: {$txId}");
        return 0;
    }

    /**
     * @param array<string, mixed> $journal
     */
    private function performRollback(string $root, string $state, string $txDir, array $journal, string $manifestPath): void
    {
        $entries = is_array($journal['entries'] ?? null) ? $journal['entries'] : [];
        $origDir = $txDir . '/original';

        // Preflight conflict detection & backup verification BEFORE mutating any file
        foreach ($entries as $entry) {
            if (($entry['state'] ?? 'pending') === 'pending') {
                continue;
            }
            $rel = (string) $entry['path'];
            if (self::isProtected($rel)) {
                continue; // Never mutate protected/runtime files during rollback
            }
            $dest = self::inside($root, $rel);
            $actual = is_file($dest) ? self::sha256File($dest) : null;
            $allowed = [$entry['before'], $entry['after']];
            if (!in_array($actual, $allowed, true)) {
                throw new DeployException('Rollback conflict: file was modified outside this transaction: ' . $rel);
            }
            if ($entry['before'] !== null) {
                $backup = self::inside($origDir, $rel);
                if (!is_file($backup) || !hash_equals((string) $entry['before'], self::sha256File($backup))) {
                    throw new DeployException('Rollback backup missing or corrupt: ' . $rel);
                }
            }
        }

        // Revert in reverse order
        for ($i = count($entries) - 1; $i >= 0; $i--) {
            $entry = $entries[$i];
            if (($entry['state'] ?? 'pending') === 'pending') {
                continue;
            }
            $rel = (string) $entry['path'];
            if (self::isProtected($rel)) {
                continue;
            }
            $dest = self::inside($root, $rel);
            if ($entry['before'] === null) {
                // File was newly created by this transaction — delete ONLY if hash still matches 'after'
                if (is_file($dest) && hash_equals((string) $entry['after'], self::sha256File($dest))) {
                    if (!unlink($dest)) {
                        throw new DeployException('Rollback failed to remove created file: ' . $rel);
                    }
                }
            } else {
                if (!is_file($dest) || !hash_equals((string) $entry['before'], self::sha256File($dest))) {
                    $backup = self::inside($origDir, $rel);
                    self::safeAtomicCopy($backup, $dest, $root);
                    if (!hash_equals((string) $entry['before'], self::sha256File($dest))) {
                        throw new DeployException('Rollback post-restore hash mismatch: ' . $rel);
                    }
                }
            }
            $journal['entries'][$i]['state'] = 'rolled_back';
            self::atomicWriteJson($txDir . '/journal.json', $journal);
        }

        self::atomicWriteJson($manifestPath, $journal['manifest_before'] ?? []);
        self::atomicWriteJson($state . '/retired.json', $journal['retired_before'] ?? []);
        $currentReleasePath = $state . '/current-release.json';
        if (array_key_exists('current_release_before', $journal)) {
            if (is_array($journal['current_release_before'])) {
                self::atomicWriteJson($currentReleasePath, $journal['current_release_before']);
            } elseif (is_file($currentReleasePath)) {
                @unlink($currentReleasePath);
            }
        }
        $journal['status'] = 'rolled_back';
        $journal['rolled_back_at'] = gmdate('c');
        self::atomicWriteJson($txDir . '/journal.json', $journal);
        $this->logLine('ROLLBACK_COMMITTED id=' . (string) ($journal['transaction'] ?? basename($txDir)));
    }

    /**
     * Implements `verify`: local inventory/hash/permission verification + optional owner-provided HTTP smoke test.
     */
    private function runVerify(string $root, string $state, array $opts): int
    {
        $issues = [];
        $requiredStatus = [];

        foreach (self::REQUIRED_FILES as $req) {
            $p = self::inside($root, $req);
            $ok = is_file($p) && is_readable($p);
            $requiredStatus[$req] = $ok;
            if (!$ok) {
                $issues[] = ['type' => 'missing_required_file', 'path' => $req];
            }
        }

        // Ensure deployment tools were NEVER placed inside public_html
        $forbiddenInWebroot = [
            'iraqyar-deploy.php',
            'iraqyar-deploy.py',
            'test-iraqyar-deploy.php',
            'deploy-config.php',
            'deploy-config.example.php',
            'deployment-manifest.json',
        ];
        foreach ($forbiddenInWebroot as $bad) {
            if (file_exists($root . '/' . $bad)) {
                $issues[] = ['type' => 'deployment_tool_exposed_in_webroot', 'path' => $bad];
            }
        }

        // Verify managed files against specified --manifest or state/manifest.json.
        // A valid, complete, schema-conforming manifest is MANDATORY for verify to report PASS.
        $expectedMap = [];
        $manifestSource = 'none';
        if ($opts['manifest'] !== null && $opts['manifest'] !== '') {
            $manifestSource = (string) $opts['manifest'];
            if (!is_file($manifestSource) || !is_readable($manifestSource)) {
                $issues[] = ['type' => 'missing_valid_manifest', 'path' => $manifestSource];
            } else {
                try {
                    $mData = self::readJson($manifestSource);
                    if (!is_array($mData) || !is_array($mData['files'] ?? null)) {
                        $issues[] = ['type' => 'invalid_manifest_schema', 'path' => $manifestSource];
                    } else {
                        $filesNode = $mData['files'];
                        if (isset($mData['package'])) {
                            if (!is_array($mData['package'])) {
                                $issues[] = ['type' => 'invalid_manifest_schema', 'path' => $manifestSource];
                            } else {
                                if (
                                    array_key_exists('fileCount', $mData['package'])
                                    && (!is_int($mData['package']['fileCount']) || $mData['package']['fileCount'] !== count($filesNode))
                                ) {
                                    $issues[] = ['type' => 'manifest_file_count_mismatch', 'path' => $manifestSource];
                                }
                                if (
                                    array_key_exists('sha256', $mData['package'])
                                    && (
                                        !is_string($mData['package']['sha256'])
                                        || preg_match('/^[0-9a-f]{64}$/i', $mData['package']['sha256']) !== 1
                                    )
                                ) {
                                    $issues[] = ['type' => 'invalid_manifest_schema', 'path' => $manifestSource];
                                }
                            }
                        }

                        foreach ($filesNode as $rel => $meta) {
                            if (!is_string($rel) || $rel === '') {
                                $issues[] = ['type' => 'invalid_manifest_entry', 'path' => (string) $rel];
                                continue;
                            }
                            try {
                                $safeRel = self::checkedRel($rel);
                            } catch (DeployException $e) {
                                $issues[] = ['type' => 'invalid_manifest_entry', 'path' => $rel];
                                continue;
                            }
                            if (self::isProtected($safeRel)) {
                                $issues[] = ['type' => 'protected_path_in_manifest', 'path' => $safeRel];
                                continue;
                            }
                            $shaValid = is_array($meta)
                                && is_string($meta['sha256'] ?? null)
                                && preg_match('/^[0-9a-f]{64}$/i', $meta['sha256']) === 1;
                            $sizeValid = is_array($meta)
                                && (!array_key_exists('sizeBytes', $meta) || (is_int($meta['sizeBytes']) && $meta['sizeBytes'] >= 0));
                            if (!$shaValid || !$sizeValid) {
                                $issues[] = ['type' => 'invalid_manifest_entry', 'path' => $safeRel];
                                continue;
                            }
                            $expectedMap[$safeRel] = strtolower((string) $meta['sha256']);
                        }
                    }
                } catch (Throwable $e) {
                    $issues[] = ['type' => 'invalid_manifest_json', 'path' => $manifestSource];
                }
            }
        } elseif (is_file($state . '/manifest.json')) {
            $manifestSource = $state . '/manifest.json';
            try {
                $mData = self::readJson($manifestSource);
                if (!is_array($mData) || array_is_list($mData)) {
                    $issues[] = ['type' => 'invalid_manifest_schema', 'path' => $manifestSource];
                } else {
                    foreach ($mData as $rel => $sha) {
                        if (!is_string($rel) || $rel === '') {
                            $issues[] = ['type' => 'invalid_manifest_entry', 'path' => (string) $rel];
                            continue;
                        }
                        try {
                            $safeRel = self::checkedRel($rel);
                        } catch (DeployException $e) {
                            $issues[] = ['type' => 'invalid_manifest_entry', 'path' => $rel];
                            continue;
                        }
                        if (self::isProtected($safeRel)) {
                            $issues[] = ['type' => 'protected_path_in_manifest', 'path' => $safeRel];
                            continue;
                        }
                        if (!is_string($sha) || preg_match('/^[0-9a-f]{64}$/i', $sha) !== 1) {
                            $issues[] = ['type' => 'invalid_manifest_entry', 'path' => $safeRel];
                            continue;
                        }
                        $expectedMap[$safeRel] = strtolower($sha);
                    }
                }
            } catch (Throwable $e) {
                $issues[] = ['type' => 'invalid_manifest_json', 'path' => $manifestSource];
            }
        }

        if ($expectedMap === []) {
            $issues[] = ['type' => 'missing_valid_manifest', 'path' => $manifestSource];
        } else {
            // Manifest MUST cover every core REQUIRED_FILE and at least one assets/ entry (reject partial manifests)
            foreach (self::REQUIRED_FILES as $req) {
                if (!isset($expectedMap[$req])) {
                    $issues[] = ['type' => 'incomplete_manifest_missing_required', 'path' => $req];
                }
            }
            $hasAssetEntry = false;
            foreach (array_keys($expectedMap) as $k) {
                if (str_starts_with($k, 'assets/')) {
                    $hasAssetEntry = true;
                    break;
                }
            }
            if (!$hasAssetEntry) {
                $issues[] = ['type' => 'incomplete_manifest_missing_assets', 'path' => 'assets/'];
            }
        }

        $verifiedFiles = 0;
        $hashMismatches = [];
        $missingManaged = [];
        foreach ($expectedMap as $rel => $expectedSha) {
            if (self::isProtected($rel)) {
                continue;
            }
            $p = self::inside($root, $rel);
            if (!is_file($p)) {
                $missingManaged[] = $rel;
                $issues[] = ['type' => 'missing_managed_file', 'path' => $rel];
                continue;
            }
            $actual = self::sha256File($p);
            if (!hash_equals($expectedSha, $actual)) {
                $hashMismatches[] = $rel;
                $issues[] = ['type' => 'hash_mismatch', 'path' => $rel];
                continue;
            }
            $verifiedFiles++;
        }

        // Optional read-only HTTP smoke test when explicitly requested via --url
        $httpResults = null;
        $httpNetworkErrors = 0;
        $httpStatusErrors = 0;
        if ($opts['url'] !== null && $opts['url'] !== '') {
            $httpResults = $this->runHttpSmokeTest((string) $opts['url']);
            foreach ($httpResults as $res) {
                if ($res['error_kind'] === 'network_error') {
                    $httpNetworkErrors++;
                } elseif ($res['error_kind'] !== null) {
                    $httpStatusErrors++;
                }
            }
        }

        $localOk = ($issues === []);
        $httpOk = ($httpNetworkErrors === 0 && $httpStatusErrors === 0);
        $overallOk = $localOk && $httpOk;

        $report = [
            'status' => $overallOk ? 'PASS' : 'FAIL',
            'local_status' => $localOk ? 'PASS' : 'FAIL',
            'http_status' => $httpResults === null ? 'SKIPPED' : ($httpOk ? 'PASS' : ($httpNetworkErrors > 0 ? 'NETWORK_ERROR' : 'HTTP_ERROR')),
            'root' => $root,
            'state' => $state,
            'manifest_source' => $manifestSource,
            'managed_files_checked' => count($expectedMap),
            'managed_files_verified' => $verifiedFiles,
            'missing_managed_count' => count($missingManaged),
            'hash_mismatch_count' => count($hashMismatches),
            'required_files' => $requiredStatus,
            'issues' => $issues,
            'http_smoke' => $httpResults,
            'checked_at_utc' => gmdate('c'),
        ];

        $lines = [
            '=== IRAQYAR DEPLOY VERIFY ===',
            'Overall Status: ' . $report['status'],
            'Local File/Hash Check: ' . $report['local_status'] . " ({$verifiedFiles}/" . count($expectedMap) . ' managed files matched)',
            'HTTP Smoke Check: ' . $report['http_status'],
        ];
        if ($issues !== []) {
            $lines[] = 'Local Issues: ' . count($issues);
            foreach (array_slice($issues, 0, 20) as $iss) {
                $lines[] = '  - [' . $iss['type'] . '] ' . $iss['path'];
            }
        }
        if ($httpResults !== null) {
            foreach ($httpResults as $hr) {
                $lines[] = '  - HTTP ' . $hr['path'] . ' => code=' . ($hr['http_code'] ?? 'ERR') . ' kind=' . ($hr['error_kind'] ?? 'OK');
            }
        }

        $this->emitOutput($opts['json'], $report, implode("\n", $lines));
        return $overallOk ? 0 : 1;
    }

    /**
     * Non-destructive read-only HTTP smoke test separating network errors from HTTP/content errors.
     *
     * @return array<int, array{path: string, url: string, http_code: ?int, error_kind: ?string, detail: string}>
     */
    private function runHttpSmokeTest(string $baseUrl): array
    {
        $parsed = parse_url(trim($baseUrl));
        if (
            !is_array($parsed)
            || !in_array(strtolower((string) ($parsed['scheme'] ?? '')), ['http', 'https'], true)
            || empty($parsed['host'])
        ) {
            throw new DeployException('Invalid --url for HTTP smoke test (must be http:// or https://): ' . $baseUrl);
        }
        $origin = strtolower($parsed['scheme']) . '://' . $parsed['host']
            . (isset($parsed['port']) ? ':' . (int) $parsed['port'] : '');

        $targets = [
            ['path' => '/', 'expect_substr' => 'عراقیار'],
            ['path' => '/tools/iraqi-dinar-exchange/', 'expect_substr' => 'دینار'],
            ['path' => '/robots.txt', 'expect_substr' => 'Sitemap:'],
            ['path' => '/sitemap.xml', 'expect_substr' => '<sitemapindex'],
            ['path' => '/api/health', 'expect_substr' => '"ok"'],
        ];

        $results = [];
        foreach ($targets as $t) {
            $url = $origin . $t['path'];
            $httpCode = null;
            $body = '';
            $netErr = null;

            if (function_exists('curl_init')) {
                $ch = curl_init($url);
                if ($ch === false) {
                    $netErr = 'curl_init failed';
                } else {
                    curl_setopt_array($ch, [
                        CURLOPT_RETURNTRANSFER => true,
                        CURLOPT_FOLLOWLOCATION => false,
                        CURLOPT_CONNECTTIMEOUT => 5,
                        CURLOPT_TIMEOUT => 8,
                        CURLOPT_USERAGENT => 'IraqYar-Deploy-Verify/' . self::VERSION,
                        CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS,
                    ]);
                    $resp = curl_exec($ch);
                    if ($resp === false) {
                        $netErr = curl_error($ch);
                    } else {
                        $body = substr((string) $resp, 0, 65536);
                        $httpCode = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
                    }
                    curl_close($ch);
                }
            } else {
                $ctx = stream_context_create([
                    'http' => [
                        'method' => 'GET',
                        'timeout' => 8,
                        'follow_location' => 0,
                        'ignore_errors' => true,
                        'header' => "User-Agent: IraqYar-Deploy-Verify/" . self::VERSION . "\r\n",
                    ],
                ]);
                $resp = @file_get_contents($url, false, $ctx, 0, 65536);
                if ($resp === false) {
                    $netErr = 'HTTP stream request failed';
                } else {
                    $body = $resp;
                    if (isset($http_response_header) && is_array($http_response_header) && isset($http_response_header[0])) {
                        if (preg_match('/HTTP\/\S+\s+(\d{3})/', $http_response_header[0], $hm) === 1) {
                            $httpCode = (int) $hm[1];
                        }
                    }
                }
            }

            if ($netErr !== null) {
                $results[] = [
                    'path' => $t['path'],
                    'url' => $url,
                    'http_code' => null,
                    'error_kind' => 'network_error',
                    'detail' => $netErr,
                ];
            } elseif ($httpCode !== 200) {
                $results[] = [
                    'path' => $t['path'],
                    'url' => $url,
                    'http_code' => $httpCode,
                    'error_kind' => 'http_status_error',
                    'detail' => 'Expected HTTP 200, got ' . (string) $httpCode,
                ];
            } elseif (!str_contains($body, $t['expect_substr'])) {
                $results[] = [
                    'path' => $t['path'],
                    'url' => $url,
                    'http_code' => $httpCode,
                    'error_kind' => 'content_error',
                    'detail' => 'Expected marker missing in response body.',
                ];
            } else {
                $results[] = [
                    'path' => $t['path'],
                    'url' => $url,
                    'http_code' => $httpCode,
                    'error_kind' => null,
                    'detail' => 'OK',
                ];
            }
        }

        return $results;
    }

    /**
     * @param array<string, mixed> $jsonPayload
     */
    private function emitOutput(bool $asJson, array $jsonPayload, string $humanText): void
    {
        if ($asJson) {
            echo json_encode($jsonPayload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT) . "\n";
        } else {
            echo $humanText . "\n";
        }
    }

    private function printUsage(): void
    {
        echo <<<TEXT
IraqYar Safe DirectAdmin PHP CLI Deployer v1.1.3

Usage:
  php /home/USERNAME/iraqyar-deploy/iraqyar-deploy.php <command> [options]

Commands:
  plan       (default) Non-destructive preview of create/replace/cleanup/conflicts/disk space.
  apply      Install/update files from verified ZIP + mandatory SHA-256 sidecar (transactional backup).
             Aborts on manual host edits to managed files unless confirmed via --confirm-overwrite.
  cleanup    Permitted ONLY when input ZIP matches currently installed release. Inspects live host
             sw.js and .htaccess; moves ONLY eligible manifest-owned (or --confirm-unowned) retired
             assets (>= 7 days) and legacy /p/* files with exact live 301 rules to quarantine.
  rollback   Revert ONLY the newest active transaction (with conflict detection).
  verify     Require valid manifest; check local files/hashes/permissions + optional HTTP smoke (--url).

Options:
  --root=<abs-path>               Real public_html path (default: "\$HOME/domains/emam.my/public_html")
  --zip=<abs-path>                Trusted public_html.zip outside public_html
  --sha256=<abs-path>             Optional explicit .sha256 file (default: <zip>.sha256)
  --manifest=<abs-path>           Optional deployment-manifest.json (auto-detected beside ZIP)
  --previous=<abs-path>           Optional prior trusted public_html.zip for first-run ownership baseline
  --previous-manifest=<abs-path>  Optional prior deployment-manifest.json for first-run ownership baseline
  --state=<abs-path>              Private 0700 state dir outside public_html (default: sibling iraqyar-deploy-state)
  --config=<abs-path>             Optional PHP config array file (avoid --config=~/...; use absolute path or "\$HOME/...")
  --grace-days=<int>              Minimum retirement days before quarantining old assets (default: 7, hard min: 7)
  --confirm-overwrite=<paths>     Explicit comma-separated paths confirming overwrite of manually edited managed files
  --confirm-unowned=<paths>       Explicit comma-separated non-protected unowned paths approved for cleanup quarantine
  --transaction=<id>              Transaction ID required for rollback
  --url=<https://...>             Optional site origin for non-destructive HTTP smoke test in verify
  --log=<abs-path>                Private log file path outside public_html (useful for one-shot Cron)
  --once-key=<key>                Crash/failure-safe idempotency guard key for one-shot Cron apply/cleanup
  --json                          Print machine-readable JSON output
  -h, --help                      Show this help

TEXT;
    }
}

try {
    $deployer = new IraqYarDeployer();
    exit($deployer->run($argv));
} catch (Throwable $e) {
    fwrite(STDERR, 'ERROR: ' . $e->getMessage() . "\n");
    exit(1);
}
