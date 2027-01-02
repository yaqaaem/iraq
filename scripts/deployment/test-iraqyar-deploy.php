#!/usr/bin/env php
<?php
declare(strict_types=1);

/**
 * IraqYar (emam.my) — Standalone PHP 8.1+ CLI Automated Test Suite for iraqyar-deploy.php
 *
 * SAFE FOR DIRECTADMIN CRON EXECUTION:
 * - Runs strictly in isolated temporary directories (sys_get_temp_dir() or optional --tmp=<abs-path>
 *   outside public_html) and cleans up everything in finally{}.
 * - NEVER reads, writes, or touches the live production public_html directory.
 *
 * Covers all 24 scenarios required by DEPLOYMENT-MASTER-PLAN.md & independent audits:
 *   1. plan is strictly non-destructive & redacts live/private filenames to categories
 *   2. First install without prior manifest (conservative: installs & records release, keeps unknown files)
 *   3. Controlled upgrade/overwrite + 0755 creation of nested public directories
 *   4. Missing or mismatched .sha256 sidecar rejected on apply & cleanup
 *   5. ZIP path traversal (../), absolute path, backslash rejected
 *   6. ZIP Unix symlink entry rejected + target host symlink rejected
 *   7. Protected live/runtime/private files rejected inside ZIP & preserved untouched on host
 *   8. Unknown host file preserved + manually modified retired managed file reported as conflict & never deleted
 *   9. Duplicate / case-collision entries & zip-bomb compression ratio rejected
 *  10. Concurrent flock lock blocks overlapping deployer process
 *  11. One-shot Cron --once-key idempotency guard on success + private --log outside webroot
 *  12. PWA grace period before (< 7 days -> deferred) & after (>= 7 days -> quarantined) + SW-referenced asset protected
 *  13. Manifest-based cleanup quarantines outside webroot & never permanently auto-deletes
 *  14. Legacy /p/services/1.html quarantined ONLY when exact 301 RewriteRule exists (retained otherwise)
 *  15. Mid-deploy failure (--test-fail-after=2) triggers automatic rollback & exact restoration
 *  16. Rollback conflict detection (manual edit after apply blocks rollback) & non-newest transaction refused
 *  17. verify passes on clean install, fails on tampered file or webroot deployment tool, never leaks secrets
 *  18. cleanup rejects mismatched ZIP & inspects LIVE host sw.js and .htaccess (not only ZIP copies)
 *  19. Unowned workbox-*.js is treated as unknown & preserved unless explicitly confirmed (--confirm-unowned)
 *  20. apply detects manually edited managed files as conflicts & requires explicit --confirm-overwrite
 *  21. Minimum PWA grace period is strictly >= 7 days (cannot be reduced below 7)
 *  22. Crash/failure-safe --once-key blocks retry after failure/crash AND verify fails without valid manifest
 *  23. cleanup NO_OP safely records missing retirement timestamps while protecting sw.js assets & >= 7d grace
 *  24. verify rejects incomplete, schema-invalid, count-mismatched, or protected-path manifests
 */

if (PHP_SAPI !== 'cli') {
    if (!headers_sent()) {
        http_response_code(403);
        header('Content-Type: text/plain; charset=utf-8');
        header('X-Robots-Tag: noindex, nofollow');
    }
    echo "Forbidden: CLI test suite only.\n";
    exit(1);
}

if (PHP_VERSION_ID < 80100) {
    fwrite(STDERR, "ERROR: PHP 8.1+ CLI is required (detected PHP " . PHP_VERSION . ").\n");
    exit(1);
}

if (!class_exists('ZipArchive')) {
    fwrite(STDERR, "ERROR: PHP ZipArchive extension (ext-zip) is required to run this test suite.\n");
    exit(1);
}

final class DeployTestRunner
{
    private string $deployerScript;
    private string $phpBin;
    private string $tmpBase;
    private int $passed = 0;
    private int $failed = 0;
    /** @var array<int, string> */
    private array $failures = [];
    /** @var array<int, string> */
    private array $tempDirs = [];

    /**
     * @param array<int, string> $argv
     */
    public function __construct(array $argv)
    {
        $this->deployerScript = __DIR__ . '/iraqyar-deploy.php';
        if (!is_file($this->deployerScript)) {
            throw new RuntimeException('Deployer script not found: ' . $this->deployerScript);
        }
        $this->phpBin = PHP_BINARY ?: 'php';
        $this->tmpBase = rtrim(sys_get_temp_dir(), '/');

        foreach (array_slice($argv, 1) as $arg) {
            if (str_starts_with($arg, '--tmp=')) {
                $customTmp = rtrim(substr($arg, 6), '/');
                if ($customTmp === '' || !str_starts_with($customTmp, '/') || str_contains($customTmp, 'public_html')) {
                    throw new RuntimeException('Invalid --tmp directory (must be an absolute path outside public_html): ' . $customTmp);
                }
                if (!is_dir($customTmp)) {
                    if (!mkdir($customTmp, 0700, true)) {
                        throw new RuntimeException('Unable to create --tmp directory: ' . $customTmp);
                    }
                }
                $realTmp = realpath($customTmp);
                if ($realTmp === false || str_contains($realTmp, 'public_html')) {
                    throw new RuntimeException('Invalid canonical --tmp directory: ' . $customTmp);
                }
                $this->tmpBase = $realTmp;
            }
        }
    }

    public function runAll(): int
    {
        $tests = [
            '01_plan_non_destructive_and_redacts_secrets' => fn() => $this->testPlanNonDestructive(),
            '02_first_install_conservative_without_baseline' => fn() => $this->testFirstInstallConservative(),
            '03_controlled_upgrade_and_0755_nested_dirs' => fn() => $this->testControlledUpgradeAndDirs(),
            '04_invalid_or_missing_sha256_rejected' => fn() => $this->testSha256Enforcement(),
            '05_zip_traversal_absolute_backslash_rejected' => fn() => $this->testZipTraversalRejected(),
            '06_zip_symlink_and_host_symlink_rejected' => fn() => $this->testSymlinkRejected(),
            '07_protected_live_and_private_files' => fn() => $this->testProtectedFiles(),
            '08_unknown_file_and_manual_edit_cleanup_conflict' => fn() => $this->testUnknownAndManualEditConflict(),
            '09_case_collision_and_zip_bomb_rejected' => fn() => $this->testCollisionAndZipBomb(),
            '10_concurrent_flock_lock_blocks_second_run' => fn() => $this->testConcurrentFlockLock(),
            '11_oneshot_cron_once_key_success_and_private_log' => fn() => $this->testOneShotCronOnceKey(),
            '12_pwa_grace_period_and_sw_reference_protection' => fn() => $this->testPwaGraceAndSwProtection(),
            '13_cleanup_quarantine_only_never_auto_deletes' => fn() => $this->testCleanupQuarantineOnly(),
            '14_legacy_p_page_requires_exact_301_rule' => fn() => $this->testLegacyPageExact301(),
            '15_mid_deploy_failure_auto_rollback' => fn() => $this->testMidDeployAutoRollback(),
            '16_rollback_conflict_and_newest_only' => fn() => $this->testRollbackConflictAndNewestOnly(),
            '17_verify_pass_tamper_webroot_tool_and_no_secret_leak' => fn() => $this->testVerifySuite(),
            '18_cleanup_requires_installed_release_and_live_host_files' => fn() => $this->testCleanupReleaseMatchAndLiveHostInspection(),
            '19_unowned_workbox_preserved_unless_confirmed' => fn() => $this->testUnownedWorkboxProtection(),
            '20_apply_blocks_manual_edit_conflict_until_confirmed' => fn() => $this->testApplyManualEditConflictProtection(),
            '21_grace_period_hard_minimum_7_days' => fn() => $this->testGracePeriodMinimum7Days(),
            '22_once_key_blocks_after_failure_crash_and_verify_needs_manifest' => fn() => $this->testOnceKeyFailureCrashAndVerifyManifest(),
            '23_cleanup_noop_records_retirement_timestamps_and_sw_grace' => fn() => $this->testCleanupNoopRecordsRetirementTimestamps(),
            '24_verify_rejects_incomplete_or_malformed_manifests' => fn() => $this->testVerifyRejectsIncompleteOrMalformedManifests(),
        ];

        echo "Running IraqYar PHP CLI Deployer Test Suite (" . count($tests) . " isolated tests)\n";
        echo "PHP Binary: {$this->phpBin} (PHP " . PHP_VERSION . ")\n";
        echo "Temp Sandbox Base: {$this->tmpBase} (real public_html is NEVER touched)\n";
        echo str_repeat('=', 76) . "\n";

        try {
            foreach ($tests as $name => $fn) {
                try {
                    $fn();
                    $this->passed++;
                    echo "[PASS] {$name}\n";
                } catch (Throwable $e) {
                    $this->failed++;
                    $msg = "{$name}: {$e->getMessage()}";
                    $this->failures[] = $msg;
                    echo "[FAIL] {$msg}\n";
                }
            }
        } finally {
            foreach ($this->tempDirs as $d) {
                $this->removeTree($d);
            }
        }

        echo str_repeat('=', 76) . "\n";
        echo "Summary: {$this->passed} passed, {$this->failed} failed.\n";
        return $this->failed === 0 ? 0 : 1;
    }

    /**
     * @return array{base: string, root: string, state: string, releases: string}
     */
    private function makeSandbox(): array
    {
        $base = $this->tmpBase . '/iraqyar-deploy-test-' . bin2hex(random_bytes(6));
        $root = $base . '/public_html';
        $state = $base . '/iraqyar-deploy-state';
        $releases = $base . '/releases';

        foreach ([$base, $root, $root . '/api', $root . '/data', $root . '/assets', $releases] as $dir) {
            if (!mkdir($dir, 0755, true) && !is_dir($dir)) {
                throw new RuntimeException('Failed creating sandbox dir: ' . $dir);
            }
        }
        $this->tempDirs[] = $base;

        // Seed minimal installed IraqYar skeleton
        file_put_contents($root . '/index.html', "<!doctype html><title>v0</title>\n");
        file_put_contents($root . '/api/health.php', "<?php echo json_encode(['ok'=>true]);\n");
        file_put_contents($root . '/data/rates.seed.json', "{\"seed\":true}\n");
        file_put_contents($root . '/data/rates.json', "{\"live\":999999,\"secret_marker\":\"DO_NOT_TOUCH_RATES\"}\n");
        file_put_contents($root . '/config.php', "<?php return ['api_key' => 'SUPER_SECRET_KEY_12345'];\n");
        file_put_contents($root . '/.env', "GEMINI_API_KEY=SUPER_SECRET_ENV_999\n");
        mkdir($root . '/api/storage', 0755, true);
        file_put_contents($root . '/api/storage/tool_stats.sqlite', "SQLITE_LIVE_DATA");
        mkdir($root . '/.well-known/acme-challenge', 0755, true);
        file_put_contents($root . '/.well-known/acme-challenge/token1', "ACME_OK");
        file_put_contents($root . '/google1234567890abcdef.html', "google-site-verification: google1234567890abcdef.html");

        return [
            'base' => $base,
            'root' => $root,
            'state' => $state,
            'releases' => $releases,
        ];
    }

    /**
     * Generates a distinct, strictly hexadecimal Workbox filename compatible with production WORKBOX_REGEX.
     */
    private function workboxName(string $tag): string
    {
        return 'workbox-' . substr(hash('sha256', 'iraqyar-workbox-' . $tag), 0, 8) . '.js';
    }

    /**
     * @param array<string, ?string> $overrides
     * @return array<string, string>
     */
    private function baseReleaseFiles(string $tag = 'v1', array $overrides = []): array
    {
        $wbFile = $this->workboxName($tag);
        $files = [
            'index.html' => "<!doctype html><html lang=\"fa\"><title>عراقیار {$tag}</title></html>\n",
            '.htaccess' => "RewriteEngine On\nRewriteRule ^p/services/1\\.html$ /tools/iraqi-dinar-exchange/ [R=301,L]\n",
            'robots.txt' => "User-agent: *\nSitemap: https://emam.my/sitemap.xml\n",
            'sitemap.xml' => "<sitemapindex><sitemap><loc>https://emam.my/sitemap-tools.xml</loc></sitemap></sitemapindex>\n",
            'sw.js' => "self.__WB_MANIFEST=[{url:\"assets/app-{$tag}hash1234.js\",revision:null}];\n",
            '404.html' => "<!doctype html><title>404</title>\n",
            'api/health.php' => "<?php header('Content-Type: application/json'); echo json_encode(['ok'=>true,'v'=>'{$tag}']);\n",
            'api/storage/.htaccess' => "Require all denied\n",
            'api/storage/index.php' => "<?php http_response_code(403);\n",
            'data/rates.seed.json' => "{\"seed\":true,\"tag\":\"{$tag}\"}\n",
            "assets/app-{$tag}hash1234.js" => "console.log('iraqyar {$tag}');\n",
            $wbFile => "/* workbox {$tag} */\n",
            'tools/iraqi-dinar-exchange/index.html' => "<!doctype html><h1>تبدیل دینار {$tag}</h1>\n",
        ];
        foreach ($overrides as $k => $v) {
            if ($v === null) {
                unset($files[$k]);
            } else {
                $files[$k] = $v;
            }
        }
        return $files;
    }

    /**
     * @param array<string, string> $files
     * @return array{zip: string, sha256: string, manifest: string, digest: string}
     */
    private function createReleaseBundle(
        string $dir,
        string $name,
        array $files,
        bool $writeSha = true,
        bool $writeManifest = true
    ): array {
        $zipPath = $dir . '/' . $name . '.zip';
        $zip = new ZipArchive();
        if ($zip->open($zipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            throw new RuntimeException('Cannot create test ZIP: ' . $zipPath);
        }
        $manifestFiles = [];
        ksort($files, SORT_STRING);
        foreach ($files as $rel => $content) {
            $zip->addFromString($rel, $content);
            $manifestFiles[$rel] = [
                'sha256' => hash('sha256', $content),
                'sizeBytes' => strlen($content),
            ];
        }
        $zip->close();

        $digest = strtolower((string) hash_file('sha256', $zipPath));
        $shaPath = $zipPath . '.sha256';
        if ($writeSha) {
            file_put_contents($shaPath, $digest . "  " . basename($zipPath) . "\n");
        }
        $manifestPath = $dir . '/deployment-manifest.json';
        if ($writeManifest) {
            $manifest = [
                'schemaVersion' => 1,
                'version' => '1.1.3',
                'buildNumber' => 1,
                'builtAt' => gmdate('c'),
                'package' => [
                    'file' => basename($zipPath),
                    'sha256' => $digest,
                    'sizeBytes' => filesize($zipPath),
                    'fileCount' => count($manifestFiles),
                ],
                'files' => $manifestFiles,
            ];
            file_put_contents($manifestPath, json_encode($manifest, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . "\n");
        }

        return [
            'zip' => $zipPath,
            'sha256' => $shaPath,
            'manifest' => $manifestPath,
            'digest' => $digest,
        ];
    }

    /**
     * @param array<int, string> $args
     * @return array{code: int, stdout: string, stderr: string}
     */
    private function execDeploy(array $args): array
    {
        $cmdParts = [escapeshellarg($this->phpBin), escapeshellarg($this->deployerScript)];
        foreach ($args as $a) {
            $cmdParts[] = escapeshellarg($a);
        }
        $cmd = implode(' ', $cmdParts);
        $spec = [
            0 => ['pipe', 'r'],
            1 => ['pipe', 'w'],
            2 => ['pipe', 'w'],
        ];
        $proc = proc_open($cmd, $spec, $pipes);
        if (!is_resource($proc)) {
            throw new RuntimeException('proc_open failed for: ' . $cmd);
        }
        fclose($pipes[0]);
        $stdout = (string) stream_get_contents($pipes[1]);
        $stderr = (string) stream_get_contents($pipes[2]);
        fclose($pipes[1]);
        fclose($pipes[2]);
        $code = proc_close($proc);
        clearstatcache(true);
        return ['code' => $code, 'stdout' => $stdout, 'stderr' => $stderr];
    }

    private function assert(bool $cond, string $msg): void
    {
        if (!$cond) {
            throw new RuntimeException($msg);
        }
    }

    private function testPlanNonDestructive(): void
    {
        $sb = $this->makeSandbox();
        $bundle = $this->createReleaseBundle($sb['releases'], 'rel-v1', $this->baseReleaseFiles('v1'));
        $beforeIndex = file_get_contents($sb['root'] . '/index.html');

        $res = $this->execDeploy([
            'plan',
            '--root=' . $sb['root'],
            '--state=' . $sb['state'],
            '--zip=' . $bundle['zip'],
            '--json',
        ]);
        $this->assert($res['code'] === 0, 'plan should exit 0: ' . $res['stderr']);
        $this->assert(file_get_contents($sb['root'] . '/index.html') === $beforeIndex, 'plan mutated public_html/index.html');
        $this->assert(!file_exists($sb['root'] . '/sw.js'), 'plan created sw.js in public_html');
        $this->assert(!str_contains($res['stdout'], 'SUPER_SECRET_KEY_12345'), 'plan leaked config.php secret');
        $this->assert(!str_contains($res['stdout'], 'rates.json'), 'plan printed private/live filename rates.json');

        $json = json_decode($res['stdout'], true);
        $this->assert(is_array($json) && $json['mode'] === 'plan', 'plan JSON malformed');
        $this->assert(($json['protected_categories_summary']['live_data'] ?? 0) >= 1, 'live_data category count missing');
        $this->assert(($json['protected_categories_summary']['secrets_or_config'] ?? 0) >= 2, 'secrets_or_config category count missing');
    }

    private function testFirstInstallConservative(): void
    {
        $sb = $this->makeSandbox();
        file_put_contents($sb['root'] . '/owner-custom-note.txt', "keep-me-forever\n");
        $bundle = $this->createReleaseBundle($sb['releases'], 'rel-v1', $this->baseReleaseFiles('v1'));

        $res = $this->execDeploy([
            'apply',
            '--root=' . $sb['root'],
            '--state=' . $sb['state'],
            '--zip=' . $bundle['zip'],
            '--json',
        ]);
        $this->assert($res['code'] === 0, 'first apply failed: ' . $res['stderr']);
        $this->assert(is_file($sb['root'] . '/owner-custom-note.txt'), 'unknown host file was deleted on first install');
        $this->assert(is_file($sb['state'] . '/manifest.json'), 'state manifest.json not recorded');
        $this->assert(is_file($sb['state'] . '/current-release.json'), 'state current-release.json not recorded');
        $this->assert(file_get_contents($sb['root'] . '/data/rates.json') === "{\"live\":999999,\"secret_marker\":\"DO_NOT_TOUCH_RATES\"}\n", 'live rates.json altered');
    }

    private function testControlledUpgradeAndDirs(): void
    {
        $sb = $this->makeSandbox();
        $v1Dir = $sb['releases'] . '/v1';
        $v2Dir = $sb['releases'] . '/v2';
        mkdir($v1Dir, 0755, true);
        mkdir($v2Dir, 0755, true);

        $b1 = $this->createReleaseBundle($v1Dir, 'rel-v1', $this->baseReleaseFiles('v1'));
        $r1 = $this->execDeploy(['apply', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b1['zip']]);
        $this->assert($r1['code'] === 0, 'v1 apply failed: ' . $r1['stderr']);

        $v2Files = $this->baseReleaseFiles('v2', [
            'dossiers/najaf-hawza/index.html' => "<!doctype html><h1>حوزه نجف v2</h1>\n",
        ]);
        $b2 = $this->createReleaseBundle($v2Dir, 'rel-v2', $v2Files);
        $r2 = $this->execDeploy(['apply', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b2['zip']]);
        $this->assert($r2['code'] === 0, 'v2 apply failed: ' . $r2['stderr']);
        $this->assert(str_contains((string) file_get_contents($sb['root'] . '/index.html'), 'v2'), 'index.html not updated to v2');
        $newDir = $sb['root'] . '/dossiers/najaf-hawza';
        $this->assert(is_dir($newDir), 'nested public dir not created');
        $perms = fileperms($newDir) & 0777;
        $this->assert($perms === 0755, sprintf('nested public dir perms expected 0755, got %04o', $perms));
    }

    private function testSha256Enforcement(): void
    {
        $sb = $this->makeSandbox();
        $noSha = $this->createReleaseBundle($sb['releases'], 'no-sha', $this->baseReleaseFiles('v1'), false, false);
        $r1 = $this->execDeploy(['apply', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $noSha['zip']]);
        $this->assert($r1['code'] !== 0, 'apply must reject missing .sha256 sidecar');

        file_put_contents($noSha['zip'] . '.sha256', str_repeat('a', 64) . "  no-sha.zip\n");
        $r2 = $this->execDeploy(['apply', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $noSha['zip']]);
        $this->assert($r2['code'] !== 0, 'apply must reject mismatched .sha256');
        $this->assert(str_contains($r2['stderr'], 'SHA-256 mismatch'), 'expected SHA-256 mismatch message');
    }

    private function testZipTraversalRejected(): void
    {
        $sb = $this->makeSandbox();
        foreach (['../evil.php', '/etc/passwd', 'assets\\evil.js'] as $idx => $badName) {
            $zipPath = $sb['releases'] . "/bad-{$idx}.zip";
            $zip = new ZipArchive();
            $zip->open($zipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE);
            $zip->addFromString($badName, 'evil');
            $zip->close();
            file_put_contents($zipPath . '.sha256', hash_file('sha256', $zipPath) . "  bad.zip\n");

            $r = $this->execDeploy(['plan', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $zipPath]);
            $this->assert($r['code'] !== 0, "Unsafe ZIP path '{$badName}' was not rejected");
        }
    }

    private function testSymlinkRejected(): void
    {
        $sb = $this->makeSandbox();
        $zipPath = $sb['releases'] . '/symlink.zip';
        $zip = new ZipArchive();
        $zip->open($zipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE);
        foreach ($this->baseReleaseFiles('v1') as $k => $v) {
            $zip->addFromString($k, $v);
        }
        $zip->addFromString('assets/link.js', '/etc/passwd');
        $zip->setExternalAttributesName('assets/link.js', ZipArchive::OPSYS_UNIX, (0120777 << 16));
        $zip->close();
        file_put_contents($zipPath . '.sha256', hash_file('sha256', $zipPath) . "  symlink.zip\n");

        $r1 = $this->execDeploy(['plan', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $zipPath]);
        $this->assert($r1['code'] !== 0, 'ZIP symlink entry must be rejected');

        $bundle = $this->createReleaseBundle($sb['releases'], 'clean-v1', $this->baseReleaseFiles('v1'));
        symlink('/etc/hosts', $sb['root'] . '/robots.txt');
        $r2 = $this->execDeploy(['apply', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $bundle['zip']]);
        $this->assert($r2['code'] !== 0, 'Host target symlink must be rejected');
    }

    private function testProtectedFiles(): void
    {
        $sb = $this->makeSandbox();
        $forbidden = [
            'data/rates.json',
            'api/storage/tool_stats.sqlite',
            'config.php',
            '.env',
            '.well-known/acme-challenge/x',
            'google9999.html',
            'iraqyar-deploy.php',
            'test-iraqyar-deploy.php',
        ];
        foreach ($forbidden as $i => $badRel) {
            $files = $this->baseReleaseFiles('v1', [$badRel => 'override']);
            $b = $this->createReleaseBundle($sb['releases'], "prot-{$i}", $files, true, false);
            $r = $this->execDeploy(['plan', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b['zip']]);
            $this->assert($r['code'] !== 0, "Protected path in ZIP should be rejected: {$badRel}");
        }
    }

    private function testUnknownAndManualEditConflict(): void
    {
        $sb = $this->makeSandbox();
        $v1Dir = $sb['releases'] . '/v1';
        $v2Dir = $sb['releases'] . '/v2';
        mkdir($v1Dir, 0755, true);
        mkdir($v2Dir, 0755, true);

        $b1 = $this->createReleaseBundle($v1Dir, 'rel-v1', $this->baseReleaseFiles('v1', [
            'assets/legacy-12345678.js' => "/* v1 asset */\n",
        ]));
        $this->assert($this->execDeploy(['apply', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b1['zip']])['code'] === 0, 'v1 apply failed');

        $b2 = $this->createReleaseBundle($v2Dir, 'rel-v2', $this->baseReleaseFiles('v2'));
        $this->assert($this->execDeploy(['apply', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b2['zip']])['code'] === 0, 'v2 apply failed');

        // Unknown file & manually modified retired previously-managed file
        file_put_contents($sb['root'] . '/assets/owner-unknown.js', "/* custom */\n");
        file_put_contents($sb['root'] . '/assets/legacy-12345678.js', "/* MANUALLY EDITED ON HOST */\n");

        // Backdate retired.json to 10 days ago
        file_put_contents($sb['state'] . '/retired.json', json_encode(['assets/legacy-12345678.js' => time() - 10 * 86400]));

        $plan = $this->execDeploy(['plan', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b2['zip'], '--json']);
        $this->assert($plan['code'] === 0, 'v2 plan failed');
        $pdata = json_decode($plan['stdout'], true);
        $this->assert(($pdata['counts']['conflicts'] ?? 0) === 1, 'Expected 1 conflict for manually edited retired managed file');
        $this->assert(in_array('assets/owner-unknown.js', $pdata['unknown_host_files'] ?? [], true), 'Unknown host file not reported');

        $clean = $this->execDeploy(['cleanup', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b2['zip'], '--json']);
        $this->assert($clean['code'] === 0, 'cleanup failed: ' . $clean['stderr']);
        $this->assert(is_file($sb['root'] . '/assets/legacy-12345678.js'), 'Manually edited conflict file must NOT be quarantined');
        $this->assert(is_file($sb['root'] . '/assets/owner-unknown.js'), 'Unknown file must NOT be quarantined');
    }

    private function testCollisionAndZipBomb(): void
    {
        $sb = $this->makeSandbox();
        $colFiles = $this->baseReleaseFiles('v1', [
            'assets/Demo-12345678.js' => 'A',
            'assets/demo-12345678.js' => 'B',
        ]);
        $bCol = $this->createReleaseBundle($sb['releases'], 'collision', $colFiles, true, false);
        $rCol = $this->execDeploy(['plan', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $bCol['zip']]);
        $this->assert($rCol['code'] !== 0, 'Case-collision ZIP must be rejected');

        $bombPath = $sb['releases'] . '/bomb.zip';
        $zip = new ZipArchive();
        $zip->open($bombPath, ZipArchive::CREATE | ZipArchive::OVERWRITE);
        foreach ($this->baseReleaseFiles('v1') as $k => $v) {
            $zip->addFromString($k, $v);
        }
        $zip->addFromString('assets/zeros.bin', str_repeat("\0", 11 * 1024 * 1024));
        $zip->close();
        file_put_contents($bombPath . '.sha256', hash_file('sha256', $bombPath) . "  bomb.zip\n");
        $rBomb = $this->execDeploy(['plan', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $bombPath]);
        $this->assert($rBomb['code'] !== 0, 'Zip-bomb ratio must be rejected');
    }

    private function testConcurrentFlockLock(): void
    {
        $sb = $this->makeSandbox();
        mkdir($sb['state'], 0700, true);
        $lockFp = fopen($sb['state'] . '/deploy.lock', 'c+');
        $this->assert($lockFp !== false && flock($lockFp, LOCK_EX | LOCK_NB), 'Test failed to acquire lock');
        try {
            $bundle = $this->createReleaseBundle($sb['releases'], 'rel-lock', $this->baseReleaseFiles('v1'));
            $r = $this->execDeploy(['plan', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $bundle['zip']]);
            $this->assert($r['code'] !== 0, 'Concurrent run while lock held must fail');
            $this->assert(str_contains($r['stderr'], 'already running'), 'Expected lock contention message');
        } finally {
            flock($lockFp, LOCK_UN);
            fclose($lockFp);
        }
    }

    private function testOneShotCronOnceKey(): void
    {
        $sb = $this->makeSandbox();
        $bundle = $this->createReleaseBundle($sb['releases'], 'rel-cron', $this->baseReleaseFiles('v1'));
        $logPath = $sb['base'] . '/deploy-cron.log';

        $r1 = $this->execDeploy([
            'apply',
            '--root=' . $sb['root'],
            '--state=' . $sb['state'],
            '--zip=' . $bundle['zip'],
            '--once-key=release-1.1.2-ok',
            '--log=' . $logPath,
            '--json',
        ]);
        $this->assert($r1['code'] === 0, 'First once-key apply failed: ' . $r1['stderr']);
        $this->assert(is_file($logPath), 'Private log file not created');

        $r2 = $this->execDeploy([
            'apply',
            '--root=' . $sb['root'],
            '--state=' . $sb['state'],
            '--zip=' . $bundle['zip'],
            '--once-key=release-1.1.2-ok',
            '--log=' . $logPath,
            '--json',
        ]);
        $this->assert($r2['code'] === 0, 'Second once-key apply after success should exit 0 safely');
        $d2 = json_decode($r2['stdout'], true);
        $this->assert(($d2['status'] ?? '') === 'ALREADY_APPLIED', 'Second run did not return ALREADY_APPLIED');
    }

    private function testPwaGraceAndSwProtection(): void
    {
        $sb = $this->makeSandbox();
        $v1Dir = $sb['releases'] . '/v1';
        $v2Dir = $sb['releases'] . '/v2';
        mkdir($v1Dir, 0755, true);
        mkdir($v2Dir, 0755, true);

        $v1Wb = $this->workboxName('v1');
        $v2Wb = $this->workboxName('v2');
        $this->assert($v1Wb !== $v2Wb, 'Test workbox names must be distinct across releases');
        $this->assert(preg_match('/^workbox-[0-9a-f]{8,64}\.js$/i', $v1Wb) === 1, 'v1 workbox name must be valid hex');

        $b1 = $this->createReleaseBundle($v1Dir, 'rel-v1', $this->baseReleaseFiles('v1', [
            'assets/oldchunk-11112222.js' => "/* old chunk */\n",
            'assets/stillsw-33334444.js' => "/* still in sw */\n",
        ]));
        $this->assert($this->execDeploy(['apply', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b1['zip']])['code'] === 0, 'v1 apply failed');

        $b2 = $this->createReleaseBundle($v2Dir, 'rel-v2', $this->baseReleaseFiles('v2', [
            'sw.js' => "self.__WB_MANIFEST=[{url:\"assets/app-v2hash1234.js\",revision:null},{url:\"assets/stillsw-33334444.js\",revision:null}];\n",
        ]));
        $this->assert($this->execDeploy(['apply', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b2['zip']])['code'] === 0, 'v2 apply failed');

        $cEarly = $this->execDeploy(['cleanup', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b2['zip'], '--json']);
        $this->assert($cEarly['code'] === 0, 'early cleanup failed: ' . $cEarly['stderr']);
        $dEarly = json_decode($cEarly['stdout'], true);
        $this->assert(($dEarly['quarantined'] ?? -1) === 0, 'Asset retired < 7 days ago must NOT be quarantined');
        $this->assert(is_file($sb['root'] . '/assets/oldchunk-11112222.js'), 'oldchunk deleted too early');
        $this->assert(is_file($sb['root'] . '/' . $v1Wb), 'old owned workbox deleted too early');

        $oldChunkSha = (string) hash_file('sha256', $sb['root'] . '/assets/oldchunk-11112222.js');
        $oldWbSha = (string) hash_file('sha256', $sb['root'] . '/' . $v1Wb);

        file_put_contents($sb['state'] . '/retired.json', json_encode([
            'assets/oldchunk-11112222.js' => time() - 8 * 86400,
            'assets/stillsw-33334444.js' => time() - 8 * 86400,
            $v1Wb => time() - 8 * 86400,
        ]));

        $cLate = $this->execDeploy(['cleanup', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b2['zip'], '--json']);
        $this->assert($cLate['code'] === 0, 'late cleanup failed: ' . $cLate['stderr']);
        $dLate = json_decode($cLate['stdout'], true);
        $this->assert(($dLate['quarantined'] ?? 0) === 2, 'Expected exact 2 files (oldchunk + owned old workbox) quarantined after grace period');
        $qDir = (string) ($dLate['quarantine_dir'] ?? '');
        $this->assert($qDir !== '' && is_dir($qDir) && !str_starts_with($qDir, $sb['root'] . '/'), 'Quarantine dir missing or inside webroot');
        $this->assert(!is_file($sb['root'] . '/assets/oldchunk-11112222.js'), 'oldchunk should be quarantined after 8 days');
        $this->assert(!is_file($sb['root'] . '/' . $v1Wb), 'owned old workbox should be quarantined after 8 days');
        $this->assert(is_file($qDir . '/assets/oldchunk-11112222.js') && hash_file('sha256', $qDir . '/assets/oldchunk-11112222.js') === $oldChunkSha, 'oldchunk quarantine backup SHA-256 mismatch');
        $this->assert(is_file($qDir . '/' . $v1Wb) && hash_file('sha256', $qDir . '/' . $v1Wb) === $oldWbSha, 'owned old workbox quarantine backup SHA-256 mismatch');
        $this->assert(is_file($sb['root'] . '/assets/stillsw-33334444.js'), 'SW-referenced asset MUST remain protected even after grace');
    }

    private function testCleanupQuarantineOnly(): void
    {
        $sb = $this->makeSandbox();
        $v1Dir = $sb['releases'] . '/v1';
        $v2Dir = $sb['releases'] . '/v2';
        mkdir($v1Dir, 0755, true);
        mkdir($v2Dir, 0755, true);

        $b1 = $this->createReleaseBundle($v1Dir, 'rel-v1', $this->baseReleaseFiles('v1', [
            'assets/retireme-87654321.js' => "/* retire backup check */\n",
        ]));
        $this->assert($this->execDeploy(['apply', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b1['zip']])['code'] === 0, 'v1 apply failed');

        $b2 = $this->createReleaseBundle($v2Dir, 'rel-v2', $this->baseReleaseFiles('v2'));
        $this->assert($this->execDeploy(['apply', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b2['zip']])['code'] === 0, 'v2 apply failed');
        file_put_contents($sb['state'] . '/retired.json', json_encode(['assets/retireme-87654321.js' => time() - 10 * 86400]));

        $c = $this->execDeploy(['cleanup', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b2['zip'], '--json']);
        $this->assert($c['code'] === 0, 'cleanup failed: ' . $c['stderr']);
        $dc = json_decode($c['stdout'], true);
        $qDir = (string) ($dc['quarantine_dir'] ?? '');
        $this->assert($qDir !== '' && is_file($qDir . '/assets/retireme-87654321.js'), 'Quarantined file backup missing outside webroot');
        $this->assert(!str_starts_with($qDir, $sb['root'] . '/'), 'Quarantine dir must be outside public_html');
    }

    private function testLegacyPageExact301(): void
    {
        $sb = $this->makeSandbox();
        $v1Dir = $sb['releases'] . '/v1';
        $v2Dir = $sb['releases'] . '/v2';
        mkdir($v1Dir, 0755, true);
        mkdir($v2Dir, 0755, true);

        $b1 = $this->createReleaseBundle($v1Dir, 'rel-v1', $this->baseReleaseFiles('v1', [
            'p/services/1.html' => "<html>legacy 1</html>\n",
            'p/services/99.html' => "<html>legacy 99 no redirect</html>\n",
        ]));
        $this->assert($this->execDeploy(['apply', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b1['zip']])['code'] === 0, 'v1 apply failed');

        $b2 = $this->createReleaseBundle($v2Dir, 'rel-v2', $this->baseReleaseFiles('v2'));
        $this->assert($this->execDeploy(['apply', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b2['zip']])['code'] === 0, 'v2 apply failed');

        $c = $this->execDeploy(['cleanup', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b2['zip'], '--json']);
        $this->assert($c['code'] === 0, 'legacy cleanup failed: ' . $c['stderr']);
        $this->assert(!is_file($sb['root'] . '/p/services/1.html'), 'p/services/1.html with exact 301 should be quarantined');
        $this->assert(is_file($sb['root'] . '/p/services/99.html'), 'p/services/99.html WITHOUT 301 redirect MUST be preserved');
    }

    private function testMidDeployAutoRollback(): void
    {
        $sb = $this->makeSandbox();
        $v1Dir = $sb['releases'] . '/v1';
        $v2Dir = $sb['releases'] . '/v2';
        mkdir($v1Dir, 0755, true);
        mkdir($v2Dir, 0755, true);

        $b1 = $this->createReleaseBundle($v1Dir, 'rel-v1', $this->baseReleaseFiles('v1'));
        $this->assert($this->execDeploy(['apply', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b1['zip']])['code'] === 0, 'v1 apply failed');
        $v1IndexSha = hash_file('sha256', $sb['root'] . '/index.html');
        $v1ApiSha = hash_file('sha256', $sb['root'] . '/api/health.php');

        $b2 = $this->createReleaseBundle($v2Dir, 'rel-v2', $this->baseReleaseFiles('v2'));
        $rFail = $this->execDeploy([
            'apply',
            '--root=' . $sb['root'],
            '--state=' . $sb['state'],
            '--zip=' . $b2['zip'],
            '--test-fail-after=2',
        ]);
        $this->assert($rFail['code'] !== 0, 'Mid-deploy simulated failure must exit non-zero');
        $this->assert(str_contains($rFail['stderr'], 'Automatic rollback completed cleanly'), 'Expected clean automatic rollback');
        $this->assert(hash_file('sha256', $sb['root'] . '/index.html') === $v1IndexSha, 'index.html not restored after rollback');
        $this->assert(hash_file('sha256', $sb['root'] . '/api/health.php') === $v1ApiSha, 'api/health.php not restored after rollback');
        $this->assert(!file_exists($sb['root'] . '/assets/app-v2hash1234.js'), 'Newly created v2 asset not cleaned up by rollback');
    }

    private function testRollbackConflictAndNewestOnly(): void
    {
        $sb = $this->makeSandbox();
        $v1Dir = $sb['releases'] . '/v1';
        $v2Dir = $sb['releases'] . '/v2';
        mkdir($v1Dir, 0755, true);
        mkdir($v2Dir, 0755, true);

        $b1 = $this->createReleaseBundle($v1Dir, 'rel-v1', $this->baseReleaseFiles('v1'));
        $r1 = $this->execDeploy(['apply', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b1['zip'], '--json']);
        $this->assert($r1['code'] === 0, 'v1 apply failed');
        $tx1 = (string) (json_decode($r1['stdout'], true)['transaction'] ?? '');

        sleep(1);
        $b2 = $this->createReleaseBundle($v2Dir, 'rel-v2', $this->baseReleaseFiles('v2'));
        $r2 = $this->execDeploy(['apply', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b2['zip'], '--json']);
        $this->assert($r2['code'] === 0, 'v2 apply failed');
        $tx2 = (string) (json_decode($r2['stdout'], true)['transaction'] ?? '');

        $rOld = $this->execDeploy(['rollback', '--root=' . $sb['root'], '--state=' . $sb['state'], '--transaction=' . $tx1]);
        $this->assert($rOld['code'] !== 0, 'Rollback of non-newest transaction must be rejected');

        file_put_contents($sb['root'] . '/index.html', "<!-- MANUAL HOTFIX -->\n");
        $rConflict = $this->execDeploy(['rollback', '--root=' . $sb['root'], '--state=' . $sb['state'], '--transaction=' . $tx2]);
        $this->assert($rConflict['code'] !== 0, 'Rollback must abort on manual post-deploy edit conflict');
        $this->assert(str_contains((string) file_get_contents($sb['root'] . '/index.html'), 'MANUAL HOTFIX'), 'Rollback overwrote manual edit');
    }

    private function testVerifySuite(): void
    {
        $sb = $this->makeSandbox();
        $bundle = $this->createReleaseBundle($sb['releases'], 'rel-verify', $this->baseReleaseFiles('v1'));
        $this->assert($this->execDeploy(['apply', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $bundle['zip']])['code'] === 0, 'apply failed');

        $vOk = $this->execDeploy(['verify', '--root=' . $sb['root'], '--state=' . $sb['state'], '--manifest=' . $bundle['manifest'], '--json']);
        $this->assert($vOk['code'] === 0, 'verify should pass on clean install: ' . $vOk['stdout']);
        $this->assert(!str_contains($vOk['stdout'], 'SUPER_SECRET_KEY_12345'), 'verify leaked secret');

        file_put_contents($sb['root'] . '/iraqyar-deploy.php', "<?php // bad\n");
        $vTool = $this->execDeploy(['verify', '--root=' . $sb['root'], '--state=' . $sb['state'], '--json']);
        $this->assert($vTool['code'] !== 0, 'verify must fail when iraqyar-deploy.php is placed inside public_html');
        unlink($sb['root'] . '/iraqyar-deploy.php');

        file_put_contents($sb['root'] . '/robots.txt', "Tampered\n");
        $vTamper = $this->execDeploy(['verify', '--root=' . $sb['root'], '--state=' . $sb['state'], '--json']);
        $this->assert($vTamper['code'] !== 0, 'verify must fail on tampered managed file');
    }

    private function testCleanupReleaseMatchAndLiveHostInspection(): void
    {
        $sb = $this->makeSandbox();
        $v1Dir = $sb['releases'] . '/v1';
        $v2Dir = $sb['releases'] . '/v2';
        $v3Dir = $sb['releases'] . '/v3';
        mkdir($v1Dir, 0755, true);
        mkdir($v2Dir, 0755, true);
        mkdir($v3Dir, 0755, true);

        $b1 = $this->createReleaseBundle($v1Dir, 'rel-v1', $this->baseReleaseFiles('v1', [
            'assets/livekeep-44445555.js' => "/* referenced on live sw.js */\n",
            'p/services/1.html' => "<html>legacy 1</html>\n",
        ]));
        $this->assert($this->execDeploy(['apply', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b1['zip']])['code'] === 0, 'v1 apply failed');

        $b2 = $this->createReleaseBundle($v2Dir, 'rel-v2', $this->baseReleaseFiles('v2'));
        $b3 = $this->createReleaseBundle($v3Dir, 'rel-v3', $this->baseReleaseFiles('v3'));
        $this->assert($this->execDeploy(['apply', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b2['zip']])['code'] === 0, 'v2 apply failed');

        // 1. Cleanup with UNINSTALLED v3 ZIP (or older v1 ZIP) MUST be rejected!
        $rMismatch3 = $this->execDeploy(['cleanup', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b3['zip']]);
        $this->assert($rMismatch3['code'] !== 0, 'cleanup must reject ZIP that does not match currently installed release (v3)');
        $rMismatch1 = $this->execDeploy(['cleanup', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b1['zip']]);
        $this->assert($rMismatch1['code'] !== 0, 'cleanup must reject older ZIP that does not match currently installed release (v1)');

        // 2. Backdate retired.json to 10 days, BUT live host sw.js references livekeep-44445555.js
        //    AND live host .htaccess has removed the 301 rule for p/services/1.html (even though v2 ZIP has it!)
        file_put_contents($sb['state'] . '/retired.json', json_encode([
            'assets/livekeep-44445555.js' => time() - 10 * 86400,
        ]));
        file_put_contents(
            $sb['root'] . '/sw.js',
            "self.__WB_MANIFEST=[{url:\"assets/app-v2hash1234.js\",revision:null},{url:\"assets/livekeep-44445555.js\",revision:null}];\n"
        );
        file_put_contents($sb['root'] . '/.htaccess', "RewriteEngine On\n# 301 rule removed on live host\n");

        $c = $this->execDeploy(['cleanup', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b2['zip'], '--json']);
        $this->assert($c['code'] === 0, 'cleanup with matching v2 ZIP failed: ' . $c['stderr']);
        $this->assert(is_file($sb['root'] . '/assets/livekeep-44445555.js'), 'cleanup must protect asset referenced by LIVE host sw.js');
        $this->assert(is_file($sb['root'] . '/p/services/1.html'), 'cleanup must NOT quarantine /p/services/1.html when LIVE host .htaccess lacks exact 301 rule');
    }

    private function testUnownedWorkboxProtection(): void
    {
        $sb = $this->makeSandbox();
        $bundle = $this->createReleaseBundle($sb['releases'], 'rel-v1', $this->baseReleaseFiles('v1'));
        $this->assert($this->execDeploy(['apply', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $bundle['zip']])['code'] === 0, 'v1 apply failed');

        // Unowned workbox file present on host (not in manifest)
        $unownedWb = 'workbox-deadbeef99.js';
        file_put_contents($sb['root'] . '/' . $unownedWb, "/* unowned pre-existing workbox */\n");
        $unownedSha = (string) hash_file('sha256', $sb['root'] . '/' . $unownedWb);
        file_put_contents($sb['state'] . '/retired.json', json_encode([$unownedWb => time() - 10 * 86400]));

        // plan MUST list it under unknown_host_files
        $plan = $this->execDeploy(['plan', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $bundle['zip'], '--json']);
        $this->assert($plan['code'] === 0, 'plan failed');
        $pdata = json_decode($plan['stdout'], true);
        $this->assert(in_array($unownedWb, $pdata['unknown_host_files'] ?? [], true), 'Unowned workbox must be listed in unknown_host_files');

        // cleanup WITHOUT --confirm-unowned MUST NOT quarantine it
        $c1 = $this->execDeploy(['cleanup', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $bundle['zip'], '--json']);
        $this->assert($c1['code'] === 0, 'cleanup without confirmation failed');
        $dc1 = json_decode($c1['stdout'], true);
        $this->assert(($dc1['quarantined'] ?? -1) === 0, 'Unowned workbox cleanup without confirmation must report quarantined=0');
        $this->assert(is_file($sb['root'] . '/' . $unownedWb), 'Unowned workbox must NOT be quarantined without owner confirmation');

        // cleanup WITH explicit --confirm-unowned=<file> quarantines it cleanly and preserves verified SHA-256 backup
        $c2 = $this->execDeploy([
            'cleanup',
            '--root=' . $sb['root'],
            '--state=' . $sb['state'],
            '--zip=' . $bundle['zip'],
            '--confirm-unowned=' . $unownedWb,
            '--json',
        ]);
        $this->assert($c2['code'] === 0, 'cleanup with --confirm-unowned failed: ' . $c2['stderr']);
        $dc2 = json_decode($c2['stdout'], true);
        $this->assert(is_array($dc2) && ($dc2['status'] ?? '') === 'SUCCESS', 'Expected cleanup SUCCESS status for confirmed unowned workbox');
        $this->assert(($dc2['quarantined'] ?? 0) === 1, 'Expected quarantined=1 in JSON output for confirmed unowned workbox');
        $qDir = (string) ($dc2['quarantine_dir'] ?? '');
        $this->assert($qDir !== '' && is_dir($qDir) && !str_starts_with($qDir, $sb['root'] . '/'), 'Quarantine dir missing or inside public_html');
        $this->assert(!is_file($sb['root'] . '/' . $unownedWb), 'Explicitly confirmed unowned workbox should be quarantined');
        $this->assert(is_file($qDir . '/' . $unownedWb), 'Quarantined backup of unowned workbox missing in quarantine_dir');
        $this->assert(hash_file('sha256', $qDir . '/' . $unownedWb) === $unownedSha, 'Quarantined backup SHA-256 mismatch for unowned workbox');
    }

    private function testApplyManualEditConflictProtection(): void
    {
        $sb = $this->makeSandbox();
        $v1Dir = $sb['releases'] . '/v1';
        $v2Dir = $sb['releases'] . '/v2';
        mkdir($v1Dir, 0755, true);
        mkdir($v2Dir, 0755, true);

        $b1 = $this->createReleaseBundle($v1Dir, 'rel-v1', $this->baseReleaseFiles('v1'));
        $this->assert($this->execDeploy(['apply', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b1['zip']])['code'] === 0, 'v1 apply failed');

        // Owner manually modifies managed robots.txt on host
        file_put_contents($sb['root'] . '/robots.txt', "User-agent: *\nDisallow: /temp-hotfix/\n");

        // v2 changes robots.txt as well
        $b2 = $this->createReleaseBundle($v2Dir, 'rel-v2', $this->baseReleaseFiles('v2', [
            'robots.txt' => "User-agent: *\nSitemap: https://emam.my/sitemap.xml\n# v2\n",
        ]));

        // plan reports install_conflicts = 1
        $plan = $this->execDeploy(['plan', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b2['zip'], '--json']);
        $this->assert($plan['code'] === 0, 'plan failed');
        $pdata = json_decode($plan['stdout'], true);
        $this->assert(($pdata['counts']['install_conflicts'] ?? 0) === 1, 'Expected 1 install conflict in plan');

        // apply WITHOUT --confirm-overwrite MUST ABORT and preserve manual host edit
        $rAbort = $this->execDeploy(['apply', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b2['zip']]);
        $this->assert($rAbort['code'] !== 0, 'apply must abort on manually modified managed file');
        $this->assert(str_contains((string) file_get_contents($sb['root'] . '/robots.txt'), '/temp-hotfix/'), 'apply overwrote manual host edit without confirmation');

        // apply WITH explicit --confirm-overwrite=robots.txt succeeds
        $rConfirm = $this->execDeploy([
            'apply',
            '--root=' . $sb['root'],
            '--state=' . $sb['state'],
            '--zip=' . $b2['zip'],
            '--confirm-overwrite=robots.txt',
        ]);
        $this->assert($rConfirm['code'] === 0, 'apply with --confirm-overwrite failed: ' . $rConfirm['stderr']);
        $this->assert(str_contains((string) file_get_contents($sb['root'] . '/robots.txt'), '# v2'), 'Confirmed overwrite did not update robots.txt');
    }

    private function testGracePeriodMinimum7Days(): void
    {
        $sb = $this->makeSandbox();
        $bundle = $this->createReleaseBundle($sb['releases'], 'rel-grace', $this->baseReleaseFiles('v1'));

        foreach (['6', '1', '0', '-2', '6.5'] as $badGrace) {
            $r = $this->execDeploy([
                'plan',
                '--root=' . $sb['root'],
                '--state=' . $sb['state'],
                '--zip=' . $bundle['zip'],
                '--grace-days=' . $badGrace,
            ]);
            $this->assert($r['code'] !== 0, "Grace period < 7 ('{$badGrace}') must be rejected");
        }

        $rOk = $this->execDeploy([
            'plan',
            '--root=' . $sb['root'],
            '--state=' . $sb['state'],
            '--zip=' . $bundle['zip'],
            '--grace-days=14',
        ]);
        $this->assert($rOk['code'] === 0, 'Grace period >= 7 (14) should be accepted');
    }

    private function testOnceKeyFailureCrashAndVerifyManifest(): void
    {
        $sb = $this->makeSandbox();

        // 1. verify WITHOUT any manifest MUST FAIL (never return 0/0 PASS)
        $vNoManifest = $this->execDeploy(['verify', '--root=' . $sb['root'], '--state=' . $sb['state'], '--json']);
        $this->assert($vNoManifest['code'] !== 0, 'verify must FAIL when no valid manifest exists');
        $vData = json_decode($vNoManifest['stdout'], true);
        $this->assert(($vData['status'] ?? '') === 'FAIL', 'verify JSON status must be FAIL without manifest');

        // 2. --once-key after FAILED apply must block automatic Cron retry!
        $bundle = $this->createReleaseBundle($sb['releases'], 'rel-once-fail', $this->baseReleaseFiles('v1'));
        $rFail = $this->execDeploy([
            'apply',
            '--root=' . $sb['root'],
            '--state=' . $sb['state'],
            '--zip=' . $bundle['zip'],
            '--once-key=cron-fail-test',
            '--test-fail-after=1',
        ]);
        $this->assert($rFail['code'] !== 0, 'Simulated mid-deploy failure should exit non-zero');

        $rBlockedFail = $this->execDeploy([
            'apply',
            '--root=' . $sb['root'],
            '--state=' . $sb['state'],
            '--zip=' . $bundle['zip'],
            '--once-key=cron-fail-test',
            '--json',
        ]);
        $this->assert($rBlockedFail['code'] === 2, 'Repeat --once-key after failure must return exit 2 (ONCE_KEY_BLOCKED)');
        $bfData = json_decode($rBlockedFail['stdout'], true);
        $this->assert(($bfData['status'] ?? '') === 'ONCE_KEY_BLOCKED', 'Expected ONCE_KEY_BLOCKED status after prior failure');

        // 3. Simulated sudden crash/SIGKILL (in_progress marker left on disk) must ALSO block retry!
        $onceDir = $sb['state'] . '/once-keys';
        if (!is_dir($onceDir)) {
            mkdir($onceDir, 0700, true);
        }
        file_put_contents($onceDir . '/cron-crash-test.json', json_encode([
            'once_key' => 'cron-crash-test',
            'mode' => 'apply',
            'status' => 'in_progress',
            'started_at' => gmdate('c'),
        ]));
        $rBlockedCrash = $this->execDeploy([
            'apply',
            '--root=' . $sb['root'],
            '--state=' . $sb['state'],
            '--zip=' . $bundle['zip'],
            '--once-key=cron-crash-test',
            '--json',
        ]);
        $this->assert($rBlockedCrash['code'] === 2, 'Repeat --once-key after simulated crash must return exit 2');
        $bcData = json_decode($rBlockedCrash['stdout'], true);
        $this->assert(($bcData['status'] ?? '') === 'ONCE_KEY_BLOCKED', 'Expected ONCE_KEY_BLOCKED status after prior crash');
    }

    private function testCleanupNoopRecordsRetirementTimestamps(): void
    {
        $sb = $this->makeSandbox();
        $v1Dir = $sb['releases'] . '/v1';
        $v2Dir = $sb['releases'] . '/v2';
        mkdir($v1Dir, 0755, true);
        mkdir($v2Dir, 0755, true);

        $v1Wb = $this->workboxName('v1');
        $b1 = $this->createReleaseBundle($v1Dir, 'rel-v1', $this->baseReleaseFiles('v1', [
            'assets/needclock-a1b2c3d4.js' => "/* needs retirement clock */\n",
            'assets/keepinsw-e5f60718.js' => "/* still referenced in live sw */\n",
        ]));
        $this->assert($this->execDeploy(['apply', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b1['zip']])['code'] === 0, 'v1 apply failed');

        $b2 = $this->createReleaseBundle($v2Dir, 'rel-v2', $this->baseReleaseFiles('v2', [
            'sw.js' => "self.__WB_MANIFEST=[{url:\"assets/app-v2hash1234.js\",revision:null},{url:\"assets/keepinsw-e5f60718.js\",revision:null}];\n",
        ]));
        $this->assert($this->execDeploy(['apply', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $b2['zip']])['code'] === 0, 'v2 apply failed');

        // Add a confirmed unowned workbox without any retirement timestamp & wipe retired.json
        $confirmedWb = 'workbox-cafebabe12.js';
        file_put_contents($sb['root'] . '/' . $confirmedWb, "/* confirmed unowned wb */\n");
        if (is_file($sb['state'] . '/retired.json')) {
            unlink($sb['state'] . '/retired.json');
        }

        // First cleanup returns NO_OP (hard 7-day grace NOT bypassed), yet MUST record retirement timestamps!
        $c1 = $this->execDeploy([
            'cleanup',
            '--root=' . $sb['root'],
            '--state=' . $sb['state'],
            '--zip=' . $b2['zip'],
            '--confirm-unowned=' . $confirmedWb,
            '--json',
        ]);
        $this->assert($c1['code'] === 0, 'cleanup NO_OP timestamp recording failed: ' . $c1['stderr']);
        $d1 = json_decode($c1['stdout'], true);
        $this->assert(($d1['status'] ?? '') === 'NO_OP', 'Expected NO_OP before 7-day grace expires');
        $this->assert(($d1['quarantined'] ?? -1) === 0, 'Must NOT quarantine before 7-day grace expires');
        $this->assert(($d1['retirement_timestamps_recorded'] ?? 0) >= 3, 'Expected retirement timestamps recorded on NO_OP');

        $retiredAfter1 = json_decode((string) file_get_contents($sb['state'] . '/retired.json'), true);
        $this->assert(is_array($retiredAfter1), 'retired.json must be written on cleanup NO_OP');
        $this->assert(isset($retiredAfter1['assets/needclock-a1b2c3d4.js']), 'Missing retirement timestamp for assets/needclock-a1b2c3d4.js');
        $this->assert(isset($retiredAfter1[$v1Wb]), 'Missing retirement timestamp for owned old workbox');
        $this->assert(isset($retiredAfter1[$confirmedWb]), 'Missing retirement timestamp for confirmed unowned workbox');
        $this->assert(!isset($retiredAfter1['assets/keepinsw-e5f60718.js']), 'SW-referenced asset MUST NOT get a retirement timestamp');
        $this->assert(is_file($sb['root'] . '/assets/needclock-a1b2c3d4.js'), 'needclock asset must remain until >= 7 days');
        $this->assert(is_file($sb['root'] . '/' . $confirmedWb), 'confirmed unowned workbox must remain until >= 7 days');

        // Second immediate cleanup must remain NO_OP and preserve exact original timestamps
        sleep(1);
        $c2 = $this->execDeploy([
            'cleanup',
            '--root=' . $sb['root'],
            '--state=' . $sb['state'],
            '--zip=' . $b2['zip'],
            '--confirm-unowned=' . $confirmedWb,
            '--json',
        ]);
        $this->assert($c2['code'] === 0, 'second cleanup NO_OP failed');
        $d2 = json_decode($c2['stdout'], true);
        $this->assert(($d2['status'] ?? '') === 'NO_OP' && ($d2['retirement_timestamps_recorded'] ?? -1) === 0, 'Second cleanup should not re-record existing timestamps');
        $retiredAfter2 = json_decode((string) file_get_contents($sb['state'] . '/retired.json'), true);
        $this->assert($retiredAfter2['assets/needclock-a1b2c3d4.js'] === $retiredAfter1['assets/needclock-a1b2c3d4.js'], 'Existing retirement timestamp must never be overwritten');
    }

    private function testVerifyRejectsIncompleteOrMalformedManifests(): void
    {
        $sb = $this->makeSandbox();
        $bundle = $this->createReleaseBundle($sb['releases'], 'rel-verify-strict', $this->baseReleaseFiles('v1'));
        $this->assert($this->execDeploy(['apply', '--root=' . $sb['root'], '--state=' . $sb['state'], '--zip=' . $bundle['zip']])['code'] === 0, 'apply failed');

        $baseManifest = json_decode((string) file_get_contents($bundle['manifest']), true);
        $this->assert(is_array($baseManifest), 'Failed reading base manifest');

        $hasIssueType = static function (array $decoded, string $type): bool {
            foreach (($decoded['issues'] ?? []) as $iss) {
                if (($iss['type'] ?? '') === $type) {
                    return true;
                }
            }
            return false;
        };

        // A. Incomplete manifest missing required core file (sw.js)
        $mMissingSw = $baseManifest;
        unset($mMissingSw['files']['sw.js']);
        $mMissingSw['package']['fileCount'] = count($mMissingSw['files']);
        $pA = $sb['releases'] . '/manifest-missing-sw.json';
        file_put_contents($pA, json_encode($mMissingSw));
        $rA = $this->execDeploy(['verify', '--root=' . $sb['root'], '--state=' . $sb['state'], '--manifest=' . $pA, '--json']);
        $dA = json_decode($rA['stdout'], true);
        $this->assert($rA['code'] !== 0 && $hasIssueType($dA, 'incomplete_manifest_missing_required'), 'verify must reject manifest missing required sw.js');

        // B. Incomplete manifest missing assets/
        $mNoAssets = $baseManifest;
        foreach (array_keys($mNoAssets['files']) as $k) {
            if (str_starts_with((string) $k, 'assets/')) {
                unset($mNoAssets['files'][$k]);
            }
        }
        $mNoAssets['package']['fileCount'] = count($mNoAssets['files']);
        $pB = $sb['releases'] . '/manifest-no-assets.json';
        file_put_contents($pB, json_encode($mNoAssets));
        $rB = $this->execDeploy(['verify', '--root=' . $sb['root'], '--state=' . $sb['state'], '--manifest=' . $pB, '--json']);
        $dB = json_decode($rB['stdout'], true);
        $this->assert($rB['code'] !== 0 && $hasIssueType($dB, 'incomplete_manifest_missing_assets'), 'verify must reject manifest missing assets/');

        // C. Malformed non-64-hex hash
        $mBadHash = $baseManifest;
        $mBadHash['files']['index.html']['sha256'] = 'not-a-valid-sha256';
        $pC = $sb['releases'] . '/manifest-bad-hash.json';
        file_put_contents($pC, json_encode($mBadHash));
        $rC = $this->execDeploy(['verify', '--root=' . $sb['root'], '--state=' . $sb['state'], '--manifest=' . $pC, '--json']);
        $dC = json_decode($rC['stdout'], true);
        $this->assert($rC['code'] !== 0 && $hasIssueType($dC, 'invalid_manifest_entry'), 'verify must reject manifest with invalid sha256 entry');

        // D. package.fileCount mismatch
        $mBadCount = $baseManifest;
        $mBadCount['package']['fileCount'] = 999;
        $pD = $sb['releases'] . '/manifest-bad-count.json';
        file_put_contents($pD, json_encode($mBadCount));
        $rD = $this->execDeploy(['verify', '--root=' . $sb['root'], '--state=' . $sb['state'], '--manifest=' . $pD, '--json']);
        $dD = json_decode($rD['stdout'], true);
        $this->assert($rD['code'] !== 0 && $hasIssueType($dD, 'manifest_file_count_mismatch'), 'verify must reject manifest with mismatched package.fileCount');

        // E. Protected path included in manifest
        $mProtected = $baseManifest;
        $mProtected['files']['config.php'] = ['sha256' => str_repeat('a', 64), 'sizeBytes' => 16];
        $mProtected['package']['fileCount'] = count($mProtected['files']);
        $pE = $sb['releases'] . '/manifest-protected.json';
        file_put_contents($pE, json_encode($mProtected));
        $rE = $this->execDeploy(['verify', '--root=' . $sb['root'], '--state=' . $sb['state'], '--manifest=' . $pE, '--json']);
        $dE = json_decode($rE['stdout'], true);
        $this->assert($rE['code'] !== 0 && $hasIssueType($dE, 'protected_path_in_manifest'), 'verify must reject manifest containing protected path config.php');

        // F. Incomplete state/manifest.json (missing required robots.txt)
        $stateManifest = json_decode((string) file_get_contents($sb['state'] . '/manifest.json'), true);
        unset($stateManifest['robots.txt']);
        file_put_contents($sb['state'] . '/manifest.json', json_encode($stateManifest));
        $rF = $this->execDeploy(['verify', '--root=' . $sb['root'], '--state=' . $sb['state'], '--json']);
        $dF = json_decode($rF['stdout'], true);
        $this->assert($rF['code'] !== 0 && $hasIssueType($dF, 'incomplete_manifest_missing_required'), 'verify must reject incomplete state/manifest.json');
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
}

$runner = new DeployTestRunner($argv);
exit($runner->runAll());
