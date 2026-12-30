<?php
declare(strict_types=1);

if (!defined('IRAQYAR_APP')) {
    http_response_code(403);
    exit;
}

/**
 * Tool click analytics store:
 * Automatically uses PDO SQLite if available on the DirectAdmin host,
 * with seamless atomic flock() JSON fallback when SQLite is unavailable.
 */

function iraqyar_stats_pdo(): ?PDO
{
    static $checked = false;
    static $pdo = null;
    if ($checked) {
        return $pdo;
    }
    $checked = true;

    if (!class_exists('PDO') || !in_array('sqlite', PDO::getAvailableDrivers(), true)) {
        return null;
    }

    try {
        $cfg = iraqyar_config();
        $dbPath = rtrim((string) $cfg['storage_dir'], '/\\') . '/tool_stats.sqlite';
        $conn = new PDO('sqlite:' . $dbPath, null, null, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);
        $conn->exec('PRAGMA busy_timeout = 3000');
        $conn->exec('PRAGMA journal_mode = WAL');
        $conn->exec(
            'CREATE TABLE IF NOT EXISTS tool_stats (
                tool_id TEXT PRIMARY KEY,
                clicks INTEGER NOT NULL DEFAULT 0,
                last_clicked_at TEXT NOT NULL
            )'
        );
        $conn->exec(
            'CREATE TABLE IF NOT EXISTS click_cooldowns (
                cooldown_key TEXT PRIMARY KEY,
                last_hit INTEGER NOT NULL
            )'
        );
        @chmod($dbPath, 0640);
        $pdo = $conn;
        return $pdo;
    } catch (Throwable) {
        return null;
    }
}

/**
 * Records a click with 10-second per-client-per-tool cooldown.
 *
 * @return array{clicks: int, throttled: bool}
 */
function iraqyar_stats_record_click(string $toolId): array
{
    $now = time();
    $nowIso = gmdate('c');
    $cooldownKey = iraqyar_client_fingerprint() . ':' . $toolId;

    $pdo = iraqyar_stats_pdo();
    if ($pdo !== null) {
        try {
            $pdo->beginTransaction();

            $stmt = $pdo->prepare('SELECT last_hit FROM click_cooldowns WHERE cooldown_key = :k');
            $stmt->execute([':k' => $cooldownKey]);
            $row = $stmt->fetch();
            if (is_array($row) && ($now - (int) $row['last_hit']) < 10) {
                $cStmt = $pdo->prepare('SELECT clicks FROM tool_stats WHERE tool_id = :id');
                $cStmt->execute([':id' => $toolId]);
                $cRow = $cStmt->fetch();
                $pdo->commit();
                return ['clicks' => is_array($cRow) ? (int) $cRow['clicks'] : 0, 'throttled' => true];
            }

            $upCool = $pdo->prepare(
                'INSERT INTO click_cooldowns (cooldown_key, last_hit) VALUES (:k, :t)
                 ON CONFLICT(cooldown_key) DO UPDATE SET last_hit = excluded.last_hit'
            );
            $upCool->execute([':k' => $cooldownKey, ':t' => $now]);

            // Opportunistic cleanup of old cooldown rows
            if (random_int(1, 50) === 1) {
                $clean = $pdo->prepare('DELETE FROM click_cooldowns WHERE last_hit < :cutoff');
                $clean->execute([':cutoff' => $now - 600]);
            }

            $upStat = $pdo->prepare(
                'INSERT INTO tool_stats (tool_id, clicks, last_clicked_at) VALUES (:id, 1, :ts)
                 ON CONFLICT(tool_id) DO UPDATE SET clicks = clicks + 1, last_clicked_at = excluded.last_clicked_at'
            );
            $upStat->execute([':id' => $toolId, ':ts' => $nowIso]);

            $read = $pdo->prepare('SELECT clicks FROM tool_stats WHERE tool_id = :id');
            $read->execute([':id' => $toolId]);
            $newRow = $read->fetch();
            $pdo->commit();

            return ['clicks' => is_array($newRow) ? (int) $newRow['clicks'] : 1, 'throttled' => false];
        } catch (Throwable) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            // Fall through to JSON store
        }
    }

    // Atomic flock() JSON fallback
    $cfg = iraqyar_config();
    $file = rtrim((string) $cfg['storage_dir'], '/\\') . '/tool_stats.json';
    $fp = @fopen($file, 'c+');
    if ($fp === false) {
        return ['clicks' => 0, 'throttled' => false];
    }

    $clicks = 0;
    $throttled = false;

    if (@flock($fp, LOCK_EX)) {
        $raw = (string) stream_get_contents($fp);
        $state = $raw !== '' ? json_decode($raw, true) : [];
        if (!is_array($state)) {
            $state = [];
        }
        $stats = is_array($state['stats'] ?? null) ? $state['stats'] : [];
        $cooldowns = is_array($state['cooldowns'] ?? null) ? $state['cooldowns'] : [];

        $lastHit = (int) ($cooldowns[$cooldownKey] ?? 0);
        if (($now - $lastHit) < 10) {
            $throttled = true;
            $clicks = (int) ($stats[$toolId]['clicks'] ?? 0);
        } else {
            $cooldowns[$cooldownKey] = $now;
            if (count($cooldowns) > 1500) {
                $cooldowns = array_filter($cooldowns, static fn ($t): bool => is_int($t) && ($now - $t) < 120);
            }
            $prev = (int) ($stats[$toolId]['clicks'] ?? 0);
            $clicks = $prev + 1;
            $stats[$toolId] = [
                'clicks' => $clicks,
                'lastClickedAt' => $nowIso,
            ];
            ftruncate($fp, 0);
            rewind($fp);
            fwrite($fp, (string) json_encode(['stats' => $stats, 'cooldowns' => $cooldowns]));
            fflush($fp);
        }
        flock($fp, LOCK_UN);
    }
    fclose($fp);

    return ['clicks' => $clicks, 'throttled' => $throttled];
}

/**
 * Returns top 100 tools ranked by click count.
 *
 * @return array<int, array{toolId: string, clicks: int, lastClickedAt: string}>
 */
function iraqyar_stats_popular(int $limit = 100): array
{
    $safeLimit = max(1, min(100, $limit));
    $pdo = iraqyar_stats_pdo();
    if ($pdo !== null) {
        try {
            $stmt = $pdo->prepare(
                'SELECT tool_id AS toolId, clicks, last_clicked_at AS lastClickedAt
                 FROM tool_stats
                 ORDER BY clicks DESC
                 LIMIT :lim'
            );
            $stmt->bindValue(':lim', $safeLimit, PDO::PARAM_INT);
            $stmt->execute();
            $rows = $stmt->fetchAll();
            $out = [];
            foreach ($rows as $r) {
                $out[] = [
                    'toolId' => (string) $r['toolId'],
                    'clicks' => (int) $r['clicks'],
                    'lastClickedAt' => (string) $r['lastClickedAt'],
                ];
            }
            return $out;
        } catch (Throwable) {
            // Fall through to JSON store
        }
    }

    $cfg = iraqyar_config();
    $file = rtrim((string) $cfg['storage_dir'], '/\\') . '/tool_stats.json';
    if (!@is_file($file) || !@is_readable($file)) {
        return [];
    }
    $raw = (string) @file_get_contents($file);
    $state = $raw !== '' ? json_decode($raw, true) : [];
    $stats = is_array($state['stats'] ?? null) ? $state['stats'] : [];

    $items = [];
    foreach ($stats as $toolId => $entry) {
        if (!is_array($entry)) {
            continue;
        }
        $items[] = [
            'toolId' => (string) $toolId,
            'clicks' => (int) ($entry['clicks'] ?? 0),
            'lastClickedAt' => (string) ($entry['lastClickedAt'] ?? ''),
        ];
    }

    usort($items, static fn (array $a, array $b): int => $b['clicks'] <=> $a['clicks']);
    return array_slice($items, 0, $safeLimit);
}
