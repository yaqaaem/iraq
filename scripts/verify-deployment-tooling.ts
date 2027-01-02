import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

interface ZipEntryRecord {
  name: string;
  sizeBytes: number;
  sha256: string;
}

interface CheckResult {
  name: string;
  ok: boolean;
  detail: string;
}

const ROOT = process.cwd();

function sha256Buf(buf: Buffer): string {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function sha256File(filePath: string): string {
  return sha256Buf(fs.readFileSync(filePath));
}

/**
 * Pure-Node ZIP central directory & entry inflation reader (handles deflate & store).
 */
function inspectZipFile(zipPath: string): ZipEntryRecord[] {
  const buf = fs.readFileSync(zipPath);
  // Locate End of Central Directory (EOCD) signature 0x06054b50 from end
  let eocdOffset = -1;
  const minOffset = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= minOffset; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error(`Invalid ZIP archive (EOCD not found): ${zipPath}`);
  }

  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  const entries: ZipEntryRecord[] = [];
  let ptr = cdOffset;

  for (let i = 0; i < totalEntries; i++) {
    if (buf.readUInt32LE(ptr) !== 0x02014b50) {
      throw new Error(`Corrupt ZIP central directory header at index ${i} in ${zipPath}`);
    }
    const method = buf.readUInt16LE(ptr + 10);
    const compSize = buf.readUInt32LE(ptr + 20);
    const uncompSize = buf.readUInt32LE(ptr + 24);
    const nameLen = buf.readUInt16LE(ptr + 28);
    const extraLen = buf.readUInt16LE(ptr + 30);
    const commentLen = buf.readUInt16LE(ptr + 32);
    const localHeaderOffset = buf.readUInt32LE(ptr + 42);
    const name = buf.subarray(ptr + 46, ptr + 46 + nameLen).toString('utf-8');
    ptr += 46 + nameLen + extraLen + commentLen;

    if (name.endsWith('/')) {
      continue;
    }

    if (buf.readUInt32LE(localHeaderOffset) !== 0x04034b50) {
      throw new Error(`Corrupt local file header for ${name} in ${zipPath}`);
    }
    const localNameLen = buf.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const compData = buf.subarray(dataStart, dataStart + compSize);

    let raw: Buffer;
    if (method === 0) {
      raw = compData;
    } else if (method === 8) {
      raw = zlib.inflateRawSync(compData);
    } else {
      throw new Error(`Unsupported ZIP compression method ${method} for ${name}`);
    }
    if (raw.length !== uncompSize) {
      throw new Error(`Uncompressed size mismatch for ${name}: header=${uncompSize}, actual=${raw.length}`);
    }
    entries.push({
      name,
      sizeBytes: raw.length,
      sha256: sha256Buf(raw),
    });
  }

  return entries;
}

function readShaSidecar(shaPath: string): string {
  const raw = fs.readFileSync(shaPath, 'utf-8').trim();
  const token = raw.split(/\s+/)[0]?.toLowerCase() ?? '';
  if (!/^[0-9a-f]{64}$/.test(token)) {
    throw new Error(`Malformed SHA-256 sidecar: ${shaPath}`);
  }
  return token;
}

function checkPhpStructuralBalance(phpCode: string, label: string): { ok: boolean; detail: string } {
  let braces = 0;
  let parens = 0;
  let brackets = 0;
  let inSingle = false;
  let inDouble = false;
  let inLineComment = false;
  let inBlockComment = false;
  let heredocEnd: string | null = null;

  const lines = phpCode.split('\n');
  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    if (heredocEnd !== null) {
      if (line.trim() === heredocEnd || line.trim() === `${heredocEnd};`) {
        heredocEnd = null;
      }
      continue;
    }
    inLineComment = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      const next = line[i + 1] ?? '';

      if (inBlockComment) {
        if (ch === '*' && next === '/') {
          inBlockComment = false;
          i++;
        }
        continue;
      }
      if (inLineComment) {
        break;
      }
      if (inSingle) {
        if (ch === '\\' && (next === '\\' || next === "'")) {
          i++;
          continue;
        }
        if (ch === "'") {
          inSingle = false;
        }
        continue;
      }
      if (inDouble) {
        if (ch === '\\') {
          i++;
          continue;
        }
        if (ch === '"') {
          inDouble = false;
        }
        continue;
      }

      if (ch === '/' && next === '/') {
        inLineComment = true;
        break;
      }
      if (ch === '#' && !(li === 0 && i === 0)) {
        inLineComment = true;
        break;
      }
      if (ch === '/' && next === '*') {
        inBlockComment = true;
        i++;
        continue;
      }
      if (ch === '<' && line.slice(i, i + 3) === '<<<') {
        const m = line.slice(i + 3).match(/^['"]?([A-Za-z_][A-Za-z0-9_]*)['"]?\s*$/);
        if (m) {
          heredocEnd = m[1];
          break;
        }
      }
      if (ch === "'") {
        inSingle = true;
        continue;
      }
      if (ch === '"') {
        inDouble = true;
        continue;
      }
      if (ch === '{') braces++;
      else if (ch === '}') braces--;
      else if (ch === '(') parens++;
      else if (ch === ')') parens--;
      else if (ch === '[') brackets++;
      else if (ch === ']') brackets--;

      if (braces < 0 || parens < 0 || brackets < 0) {
        return {
          ok: false,
          detail: `${label}: negative delimiter nesting at line ${li + 1}`,
        };
      }
    }
  }

  const ok =
    braces === 0 &&
    parens === 0 &&
    brackets === 0 &&
    !inSingle &&
    !inDouble &&
    !inBlockComment &&
    heredocEnd === null;

  return {
    ok,
    detail: ok
      ? `${label}: balanced delimiters & string/heredoc literals`
      : `${label}: imbalance detected (braces=${braces}, parens=${parens}, brackets=${brackets}, single=${inSingle}, double=${inDouble}, block=${inBlockComment}, heredoc=${heredocEnd})`,
  };
}

function main(): void {
  const checks: CheckResult[] = [];
  const record = (name: string, ok: boolean, detail: string) => {
    checks.push({ name, ok, detail });
    console.log(`[deploy:verify] ${ok ? 'PASS' : 'FAIL'} | ${name} — ${detail}`);
  };

  const publicZipPath = path.join(ROOT, 'public_html.zip');
  const publicShaPath = path.join(ROOT, 'public_html.zip.sha256');
  const manifestPath = path.join(ROOT, 'deployment-manifest.json');
  const toolsZipPath = path.join(ROOT, 'directadmin-deployment-tools.zip');
  const toolsShaPath = path.join(ROOT, 'directadmin-deployment-tools.zip.sha256');
  const phpDeployerPath = path.join(ROOT, 'scripts/deployment/iraqyar-deploy.php');
  const phpTestPath = path.join(ROOT, 'scripts/deployment/test-iraqyar-deploy.php');
  const pyReferencePath = path.join(ROOT, 'scripts/deployment/reference/iraqyar-deploy.py');
  const agentsPath = path.join(ROOT, 'AGENTS.md');

  // 1. Required release artifacts exist
  const requiredArtifacts = [
    publicZipPath,
    publicShaPath,
    manifestPath,
    toolsZipPath,
    toolsShaPath,
    phpDeployerPath,
    phpTestPath,
    pyReferencePath,
    agentsPath,
  ];
  const missingArtifacts = requiredArtifacts.filter((p) => !fs.existsSync(p)).map((p) => path.relative(ROOT, p));
  record(
    'required_artifacts_present',
    missingArtifacts.length === 0,
    missingArtifacts.length === 0
      ? 'All 9 required deployment artifacts & reference files exist'
      : `Missing: ${missingArtifacts.join(', ')}`
  );

  if (missingArtifacts.length > 0) {
    process.exit(1);
  }

  // 2. Verify ZIP SHA-256 sidecars
  const actualPubSha = sha256File(publicZipPath);
  const sidecarPubSha = readShaSidecar(publicShaPath);
  record(
    'public_zip_sha256_sidecar',
    actualPubSha === sidecarPubSha,
    `sha256=${actualPubSha}`
  );

  const actualToolsSha = sha256File(toolsZipPath);
  const sidecarToolsSha = readShaSidecar(toolsShaPath);
  record(
    'tools_zip_sha256_sidecar',
    actualToolsSha === sidecarToolsSha,
    `sha256=${actualToolsSha}`
  );

  // 3. Inspect public_html.zip contents
  const pubEntries = inspectZipFile(publicZipPath);
  const pubMap = new Map<string, ZipEntryRecord>();
  const seenLower = new Set<string>();
  const unsafePaths: string[] = [];
  const duplicates: string[] = [];
  const caseCollisions: string[] = [];
  const forbiddenInPublic: string[] = [];

  for (const e of pubEntries) {
    if (e.name.startsWith('/') || e.name.includes('\\') || e.name.includes('..') || e.name.includes('\0')) {
      unsafePaths.push(e.name);
    }
    if (pubMap.has(e.name)) {
      duplicates.push(e.name);
    }
    const low = e.name.toLowerCase();
    if (seenLower.has(low)) {
      caseCollisions.push(e.name);
    }
    seenLower.add(low);
    pubMap.set(e.name, e);

    const base = path.posix.basename(low);
    const isForbiddenLive =
      low === 'data/rates.json' ||
      low === 'data/rates-history.json' ||
      low === 'data/flights.json' ||
      low === 'data/flight-deals.json' ||
      low === 'data/flights-cache.json' ||
      low === 'data/gold-live.json' ||
      low === 'data/weather-cache.json' ||
      low.startsWith('api/_private/') ||
      (low.startsWith('api/storage/') && low !== 'api/storage/.htaccess' && low !== 'api/storage/index.php') ||
      low.startsWith('.well-known/') ||
      low.startsWith('cron/') ||
      low.startsWith('scripts/') ||
      /^google[^/]*\.html$/i.test(base) ||
      base === 'config.php' ||
      base === '.env' ||
      base.startsWith('.env.') ||
      base === 'iraqyar-deploy.php' ||
      base === 'iraqyar-deploy.py' ||
      base === 'test-iraqyar-deploy.php' ||
      base.startsWith('deploy-config') ||
      base === 'deployment-manifest.json' ||
      /\.(?:sqlite|sqlite3|sqlite-wal|sqlite-shm|db|log|lock|secret|zip|sha256|bak|sql)$/i.test(base);

    if (isForbiddenLive) {
      forbiddenInPublic.push(e.name);
    }
  }

  record(
    'public_zip_path_safety',
    unsafePaths.length === 0 && duplicates.length === 0 && caseCollisions.length === 0,
    `entries=${pubEntries.length}, unsafe=${unsafePaths.length}, duplicates=${duplicates.length}, caseCollisions=${caseCollisions.length}`
  );
  record(
    'public_zip_no_tools_secrets_or_live_data',
    forbiddenInPublic.length === 0,
    forbiddenInPublic.length === 0
      ? 'Zero deployment tools, manifests, secrets, or live runtime files inside public_html.zip'
      : `Forbidden files inside public_html.zip: ${forbiddenInPublic.join(', ')}`
  );

  // 4. Required SEO/PWA/API files inside public_html.zip
  const requiredInPub = [
    'index.html',
    '.htaccess',
    'robots.txt',
    'sitemap.xml',
    'sw.js',
    '404.html',
    'api/health.php',
    'data/rates.seed.json',
  ];
  const missingReqInPub = requiredInPub.filter((f) => !pubMap.has(f));
  const hasAssets = pubEntries.some((e) => e.name.startsWith('assets/'));
  record(
    'public_zip_required_files',
    missingReqInPub.length === 0 && hasAssets,
    missingReqInPub.length === 0 && hasAssets
      ? 'All required SEO/PWA/API files and assets/ present'
      : `Missing: ${missingReqInPub.join(', ')}; hasAssets=${hasAssets}`
  );

  // 5. Verify deployment-manifest.json 1:1 parity with public_html.zip (and zero circular hash)
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8')) as {
    schemaVersion?: number;
    version?: string;
    buildNumber?: number;
    package?: { file?: string; sha256?: string; sizeBytes?: number; fileCount?: number };
    files?: Record<string, { sha256?: string; sizeBytes?: number }>;
  };

  const pubSizeBytes = fs.statSync(publicZipPath).size;
  const manifestFiles = manifest.files ?? {};
  const manifestKeys = Object.keys(manifestFiles);
  const manifestMismatches: string[] = [];

  if (manifest.package?.sha256 !== actualPubSha) {
    manifestMismatches.push(`package.sha256 mismatch`);
  }
  if (manifest.package?.sizeBytes !== pubSizeBytes) {
    manifestMismatches.push(`package.sizeBytes mismatch`);
  }
  if (manifest.package?.fileCount !== pubEntries.length) {
    manifestMismatches.push(`package.fileCount mismatch (${manifest.package?.fileCount} vs ${pubEntries.length})`);
  }
  if (manifestKeys.length !== pubEntries.length) {
    manifestMismatches.push(`files count mismatch (${manifestKeys.length} vs ${pubEntries.length})`);
  }
  if (Object.prototype.hasOwnProperty.call(manifestFiles, 'deployment-manifest.json')) {
    manifestMismatches.push('circular self-hash detected: deployment-manifest.json inside files');
  }
  for (const e of pubEntries) {
    const m = manifestFiles[e.name];
    if (!m || m.sha256 !== e.sha256 || m.sizeBytes !== e.sizeBytes) {
      manifestMismatches.push(`entry mismatch: ${e.name}`);
    }
  }
  record(
    'deployment_manifest_exact_parity',
    manifestMismatches.length === 0,
    manifestMismatches.length === 0
      ? `version=${manifest.version} build=#${manifest.buildNumber} verified ${pubEntries.length} files 1:1 (zero circular hash)`
      : manifestMismatches.slice(0, 5).join('; ')
  );

  // 6. Inspect directadmin-deployment-tools.zip
  const toolsEntries = inspectZipFile(toolsZipPath).map((e) => e.name).sort();
  const expectedToolsEntries = [
    'README-FA.md',
    'deploy-config.example.php',
    'iraqyar-deploy.php',
    'test-iraqyar-deploy.php',
  ];
  const toolsExactMatch =
    toolsEntries.length === expectedToolsEntries.length &&
    toolsEntries.every((v, idx) => v === expectedToolsEntries[idx]);
  record(
    'tools_zip_exact_clean_contents',
    toolsExactMatch,
    `entries=[${toolsEntries.join(', ')}]`
  );

  // 7. Static & security assertions on PHP CLI deployer & test suite
  const phpCode = fs.readFileSync(phpDeployerPath, 'utf-8');
  const phpTestCode = fs.readFileSync(phpTestPath, 'utf-8');
  const requiredPhpPatterns: Array<[string, RegExp]> = [
    ['deployer_version_1_1_3', /public\s+const\s+VERSION\s*=\s*'1\.1\.3';/],
    ['strict_types', /declare\(strict_types=1\);/],
    ['cli_only_403_guard', /PHP_SAPI\s*!==\s*'cli'[\s\S]{0,160}http_response_code\(403\)/],
    ['php81_guard', /PHP_VERSION_ID\s*<\s*80100/],
    ['ziparchive_guard', /class_exists\('ZipArchive'\)/],
    ['flock_nonblocking', /flock\([^)]*LOCK_EX\s*\|\s*LOCK_NB/],
    ['once_key_crash_safe_guard', /ONCE_KEY_BLOCKED/],
    ['min_grace_7_days', /MIN_GRACE_DAYS\s*=\s*7;/],
    ['workbox_strict_hex_regex', /WORKBOX_REGEX\s*=\s*'\/\^workbox-\[0-9a-f\]\{8,64\}\\\.js\$\/i';/],
    ['cleanup_installed_release_match', /current-release\.json/],
    ['cleanup_noop_retirement_persistence', /retirement_timestamps_recorded/],
    ['apply_manual_edit_conflict_guard', /managed_file_manually_modified_on_host/],
    ['confirm_overwrite_flag', /--confirm-overwrite/],
    ['confirm_unowned_flag', /--confirm-unowned/],
    ['verify_requires_valid_manifest', /missing_valid_manifest/],
    ['verify_strict_manifest_completeness', /incomplete_manifest_missing_required/],
    ['verify_strict_manifest_schema', /invalid_manifest_schema/],
    ['verify_strict_protected_manifest_rejection', /protected_path_in_manifest/],
    ['commands_all_five', /'plan'\s*=>[\s\S]*'apply'\s*=>[\s\S]*'cleanup'\s*=>[\s\S]*'rollback'\s*=>[\s\S]*'verify'\s*=>/],
    ['no_hardcoded_private_username', /^(?!.*miuiraqn).*$/s],
  ];
  const requiredPhpTestPatterns: Array<[string, RegExp]> = [
    ['test_clearstatcache_after_proc_close', /proc_close\(\$proc\);\s*clearstatcache\(true\);/],
    ['test_hex_workbox_generator', /private\s+function\s+workboxName\(/],
    ['test_23_cleanup_noop_retirement', /23_cleanup_noop_records_retirement_timestamps_and_sw_grace/],
    ['test_24_verify_incomplete_manifest', /24_verify_rejects_incomplete_or_malformed_manifests/],
  ];
  const failedPhpPatterns = [
    ...requiredPhpPatterns.filter(([, re]) => !re.test(phpCode)).map(([label]) => label),
    ...requiredPhpTestPatterns.filter(([, re]) => !re.test(phpTestCode)).map(([label]) => label),
  ];
  record(
    'php_deployer_security_invariants',
    failedPhpPatterns.length === 0,
    failedPhpPatterns.length === 0
      ? 'v1.1.3 invariants verified (CLI-only 403, PHP 8.1+, ZipArchive, flock, crash-safe once-key, >=7d grace, strict hex Workbox, cleanup NO_OP retirement tracking, apply conflict guard, strict complete verify manifest, clearstatcache + 24 tests, zero private usernames)'
      : `Failed invariants: ${failedPhpPatterns.join(', ')}`
  );

  // 7b. Ensure operator guides do not contain unexpanded --flag=~/... shell tilde anti-pattern
  const docPathsToCheck = [
    path.join(ROOT, 'scripts/deployment/README-FA.md'),
    path.join(ROOT, 'docs/deployment/02-DIRECTADMIN-OPERATOR-GUIDE-FA.md'),
  ];
  const badTildeDocs = docPathsToCheck
    .filter((p) => fs.existsSync(p) && /--[a-z0-9-]+=~\//i.test(fs.readFileSync(p, 'utf-8')))
    .map((p) => path.relative(ROOT, p));
  record(
    'operator_docs_safe_path_expansion',
    badTildeDocs.length === 0,
    badTildeDocs.length === 0
      ? 'Zero unexpanded --flag=~/... tilde patterns in operator guides'
      : `Found unexpanded --flag=~/... in: ${badTildeDocs.join(', ')}`
  );

  const bal1 = checkPhpStructuralBalance(phpCode, 'iraqyar-deploy.php');
  const bal2 = checkPhpStructuralBalance(phpTestCode, 'test-iraqyar-deploy.php');
  record('php_structural_balance', bal1.ok && bal2.ok, `${bal1.detail}; ${bal2.detail}`);

  // 8. Verify AGENTS.md preservation rules
  const agentsContent = fs.readFileSync(agentsPath, 'utf-8');
  const requiredAgentTerms = [
    'deployment-manifest.json',
    'directadmin-deployment-tools.zip',
    'public_html.zip.sha256',
    'iraqyar-deploy.php',
    'deploy:verify',
    'seo:check',
    'DirectAdmin',
  ];
  const missingAgentTerms = requiredAgentTerms.filter((t) => !agentsContent.includes(t));
  record(
    'agents_md_preservation_rules',
    missingAgentTerms.length === 0,
    missingAgentTerms.length === 0
      ? 'AGENTS.md enforces permanent preservation of deployment & SEO gates'
      : `AGENTS.md missing terms: ${missingAgentTerms.join(', ')}`
  );

  // Write audit report
  const reportDir = path.join(ROOT, 'docs/deployment');
  fs.mkdirSync(reportDir, { recursive: true });
  const report = {
    generatedAtUtc: new Date().toISOString(),
    ok: checks.every((c) => c.ok),
    version: manifest.version,
    buildNumber: manifest.buildNumber,
    artifacts: {
      public_html_zip: {
        sizeBytes: pubSizeBytes,
        sha256: actualPubSha,
        fileCount: pubEntries.length,
      },
      directadmin_deployment_tools_zip: {
        sizeBytes: fs.statSync(toolsZipPath).size,
        sha256: actualToolsSha,
        entries: toolsEntries,
      },
      deployment_manifest_json: {
        sizeBytes: fs.statSync(manifestPath).size,
        sha256: sha256File(manifestPath),
      },
    },
    checks,
  };
  fs.writeFileSync(
    path.join(reportDir, 'deployment-verify-report.json'),
    `${JSON.stringify(report, null, 2)}\n`,
    'utf-8'
  );

  const failed = checks.filter((c) => !c.ok);
  if (failed.length > 0) {
    console.error(`[deploy:verify] FAILED (${failed.length}/${checks.length} checks failed).`);
    process.exit(1);
  }
  console.log(`[deploy:verify] ALL ${checks.length} CHECKS PASSED.`);
}

main();
