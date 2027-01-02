# IraqYar (emam.my) — Deployment Port Test & Audit Report (Deployer v1.1.3)

- **Date (UTC):** `2027-01-02T12:00:16Z`
- **Base GitHub `main` Commit Synced:** `cfe1fb732e5c9e034bad7f7593de195b3c833490`
- **Website Release Version / Build:** `v1.1.1` (Build `#29`) | **Deployer Tool Version:** `v1.1.3`
- **Production Site (`emam.my`) Status:** **UNTOUCHED** (zero changes applied to live production)
- **GitHub Actions Status:** **UNTOUCHED** (no new workflow created; no Actions dependency introduced)
- **Python Reference (`scripts/deployment/reference/iraqyar-deploy.py`):** **PRESERVED** (retained until live PHP `v1.1.3` re-test `24/24 PASS` & owner sign-off)

---

## 1. Delivered Release Artifacts & Real SHA-256 Checksums (Build #29 / Deployer v1.1.3)

All artifacts below were produced locally by `npm run build` and verified by `npm run seo:check` + `npm run deploy:verify` (`12/12` checks passed):

| Artifact | Size (bytes) | Files | SHA-256 |
| :--- | ---: | ---: | :--- |
| `public_html.zip` | `3,405,539` | `418` | `db8b1626505cc7906daa6d17fc24ea8e01b1b475b6482fe091757628182474ba` |
| `public_html.zip.sha256` | `82` | sidecar | matches `public_html.zip` (`db8b1626...`) |
| `deployment-manifest.json` | `67,958` | `418` mapped | `f0beddf5428cbb7db75e2872ce27311c5bf9b35c9d7b0d41fc8dad88010f956c` |
| `directadmin-deployment-tools.zip` | `40,777` | `4` (`iraqyar-deploy.php`, `deploy-config.example.php`, `test-iraqyar-deploy.php`, `README-FA.md`) | `122c98fda6549d5baafe54586d941acbbdea7fb182093e22c5aed6b842574312` |
| `directadmin-deployment-tools.zip.sha256` | `99` | sidecar | matches `directadmin-deployment-tools.zip` (`122c98fd...`) |

---

## 2. Real DirectAdmin Host Audit Run (Deployer v1.1.2) & Root Cause Analysis

Before `v1.1.3`, the owner executed `v1.1.2` on the **real DirectAdmin host**:
- **Observed Live Host Environment:** PHP CLI `8.1.28`, executable `/usr/local/php81/bin/php`, `ZipArchive` enabled, `proc_open` enabled.
- **PHP Syntax Lint (`php -l`):** **PASS** for all 3 files (`iraqyar-deploy.php`, `deploy-config.example.php`, `test-iraqyar-deploy.php`).
- **Automated Test Suite (`v1.1.2`):** **`20 passed, 2 failed`**.

### Exact Root Causes & `v1.1.3` Fixes

| Item | Real Host Finding / Requirement | Confirmed Root Cause | `v1.1.3` Fix (No Security Weakening) |
| :-: | :--- | :--- | :--- |
| **1** | `[FAIL] 12_pwa_grace_period_and_sw_reference_protection` | Test fixture created `"workbox-{$tag}abcdef12.js"` → `workbox-v1abcdef12.js`, containing non-hex character `v`. Production `WORKBOX_REGEX` (`/^workbox-[0-9a-f]{8,64}\.js$/i`) rightly rejected it. | Kept production `WORKBOX_REGEX` completely unchanged. Added `workboxName($tag)` in `test-iraqyar-deploy.php` producing distinct 8-char hex hashes per release (`v1`/`v2`/`v3`) and verified exact `quarantined === 2`, `quarantine_dir`, and SHA-256 of both backups. |
| **2** | `[FAIL] 19_unowned_workbox_preserved_unless_confirmed` | Parent test process called `is_file($sb['root'] . '/workbox-deadbeef99.js')` (populating PHP's per-process `stat()` cache with `true`), then ran `cleanup --confirm-unowned=...` in a `proc_open()` child process which unlinked the file cleanly, then checked `!is_file(...)` without clearing the parent's stale stat cache. | Added `clearstatcache(true);` immediately after `proc_close($proc)` in `execDeploy()`. Strengthened Test #19 to verify JSON `status === 'SUCCESS'`, `quarantined === 1`, `quarantine_dir` outside `public_html`, `!is_file(...)`, backup file presence, and exact SHA-256 match. |
| **3** | `cleanup` retirement timestamp persistence | Previously, `cleanup` did not record initial retirement timestamps in `retired.json` for eligible deferred assets/workbox files lacking a retirement date (especially on `NO_OP`). | `runCleanup()` now computes `$nextRetired` and atomically writes `retired.json` even on `NO_OP`, recording `$now` for eligible owned or `--confirm-unowned` retired assets/workbox files without an existing timestamp — while **never** overwriting earlier timestamps, **never** bypassing the hard 7-day minimum grace period, and **never** starting retirement for files still referenced in live/staged `sw.js`. Covered by Regression Test **#23**. |
| **4** | Hardened `verify` manifest validation | Previously, `verify` only required non-empty `$expectedMap`, so partial manifests (missing `sw.js`, `.htaccess`, `assets/`, etc.), bad hashes, mismatched `package.fileCount`, or protected entries could slip through. | Hardened `runVerify()` for both `--manifest` and `$state/manifest.json` to reject invalid schema, non-64-hex hashes, negative/invalid `sizeBytes`, mismatched `package.fileCount`, protected paths (`protected_path_in_manifest`), missing core `REQUIRED_FILES` (`incomplete_manifest_missing_required`), and missing `assets/` entries (`incomplete_manifest_missing_assets`). Covered by Regression Test **#24**. |

---

## 3. Executed Checks & Honest `BLOCKED` Registry (Deployer v1.1.3 / Build #29)

| Check / Test Suite | Command | Result | Evidence / Notes |
| :--- | :--- | :--- | :--- |
| TypeScript Type Check | `npm run lint` (`tsc --noEmit`) | **PASS** | Exit `0`, 0 errors |
| Unit Test Suite | `npm test` (`vitest run`) | **PASS** | `7` test files, `48/48` tests passed |
| Service Catalog & Engine Integrity | `npx tsx scripts/verify-v5-engines.ts` | **PASS** | `3/3` passed (`92` active services verified) |
| Content Integrity & Runtime Checks | `node scripts/check-content-upgrade.mjs && node scripts/check-content-runtime.mjs` | **PASS** | `73` dossiers, `92` routes, `6` schools, all calculators passed |
| Firestore Security Rules Lint | `npx eslint firestore.rules` | **PASS** | Exit `0`, 0 errors |
| Full Production Build + SEO Gate + Deploy Tooling Gate | `npm run build` | **PASS** | Exit `0`; `seo:check` passed; `deploy:verify` `12/12` checks passed (including `v1.1.3` static & structural balance invariants) |
| Python Reference Cross-Check against Build `#29` `public_html.zip` | `python3 scripts/deployment/reference/iraqyar-deploy.py plan/apply/rollback` in `/tmp` sandbox | **PASS** | `plan` + `apply` (`418` files, preserved `data/rates.json` & `config.php`) + `rollback` (`tx=20270102T120025Z-db8b1626-9505`) exited `0` |
| **Previous Real DirectAdmin Host Run (`v1.1.2`)** | `/usr/local/php81/bin/php` (PHP `8.1.28`, `ZipArchive`, `proc_open`) | **HISTORICAL (`20/22`, `php -l PASS`)** | Confirmed real host PHP 8.1.28 compatibility and exposed the 2 test issues fixed in `v1.1.3`. |
| **`v1.1.3` PHP Syntax Check (`php -l`) in AI Studio Sandbox** | `php -l scripts/deployment/iraqyar-deploy.php && php -l scripts/deployment/deploy-config.example.php && php -l scripts/deployment/test-iraqyar-deploy.php` | **BLOCKED** | `php` binary is NOT installed in the AI Studio sandbox container (`command -v php` → `PHP_BINARY=MISSING`). Must be re-run on DirectAdmin (`/usr/local/php81/bin/php`). |
| **`v1.1.3` PHP CLI 24-Scenario Live Runtime Re-Test in AI Studio Sandbox** | `/usr/local/php81/bin/php test-iraqyar-deploy.php` | **BLOCKED** | `php` 8.1+ CLI & `ZipArchive` are NOT installed in the AI Studio sandbox container. Re-test on DirectAdmin in isolated `--tmp` using the freshly built `directadmin-deployment-tools.zip` (`v1.1.3`) to verify `24 passed, 0 failed`. |

---

## 4. Exact Re-Verification Commands on DirectAdmin Host (`/usr/local/php81/bin/php`)

Extract the updated `directadmin-deployment-tools.zip` (`v1.1.3`, SHA-256 `122c98fda6549d5baafe54586d941acbbdea7fb182093e22c5aed6b842574312`) into `/home/YOUR_DA_USER/iraqyar-deploy` (strictly outside `public_html`), then run:

```bash
# 1. Verify PHP CLI syntax on all 3 PHP files
/usr/local/php81/bin/php -l /home/YOUR_DA_USER/iraqyar-deploy/iraqyar-deploy.php
/usr/local/php81/bin/php -l /home/YOUR_DA_USER/iraqyar-deploy/deploy-config.example.php
/usr/local/php81/bin/php -l /home/YOUR_DA_USER/iraqyar-deploy/test-iraqyar-deploy.php

# 2. Run all 24 isolated PHP CLI tests (Terminal or one-shot DirectAdmin Cron; NEVER touches public_html)
/usr/local/php81/bin/php /home/YOUR_DA_USER/iraqyar-deploy/test-iraqyar-deploy.php \
  --tmp=/home/YOUR_DA_USER/iraqyar-tmp > /home/YOUR_DA_USER/iraqyar-logs/deploy-test-v113.out 2>&1
```

Expected result on DirectAdmin: `Summary: 24 passed, 0 failed.`
