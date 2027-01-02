# IraqYar (emam.my) — Deployment Port Test & Audit Report (Post-Audit Hardening)

- **Date (UTC):** `2027-01-02T11:22:51Z`
- **Base GitHub `main` Commit Synced:** `cfe1fb732e5c9e034bad7f7593de195b3c833490`
- **Release Version / Build:** `v1.1.1` (Build `#28`) | **Deployer Tool Version:** `v1.1.2`
- **Production Site (`emam.my`) Status:** **UNTOUCHED** (zero changes applied to live production)
- **GitHub Actions Status:** **UNTOUCHED** (no new workflow created; no Actions dependency introduced)
- **Python Reference (`scripts/deployment/reference/iraqyar-deploy.py`):** **PRESERVED** (retained until live PHP runtime test execution & owner sign-off)

---

## 1. Delivered Release Artifacts & Real SHA-256 Checksums

All artifacts below were produced locally by `npm run build` and verified by `npm run seo:check` + `npm run deploy:verify` (`12/12` checks passed):

| Artifact | Size (bytes) | Files | SHA-256 |
| :--- | ---: | ---: | :--- |
| `public_html.zip` | `3,405,632` | `418` | `26bdbd6ac24c3c248af6f024cfe239f629892c1d613cb908f2249c780034809d` |
| `public_html.zip.sha256` | `82` | sidecar | matches `public_html.zip` (`26bdbd6a...`) |
| `deployment-manifest.json` | `67,958` | `418` mapped | `6ab4e134dd5af764373b235b19ddc7c81140666d7936da59cab598194169f20e` |
| `directadmin-deployment-tools.zip` | `37,441` | `4` (`iraqyar-deploy.php`, `deploy-config.example.php`, `test-iraqyar-deploy.php`, `README-FA.md`) | `0b0d414db8cf87e910f72a17aaf5abf8179c4f3e3bdc0c648a1a57a7a97789fb` |
| `directadmin-deployment-tools.zip.sha256` | `99` | sidecar | matches `directadmin-deployment-tools.zip` (`0b0d414d...`) |

---

## 2. ChatGPT Audit Findings Resolution Checklist (8/8 Implemented)

| # | Audit Requirement | Implementation Summary | Automated Test Coverage |
| :-: | :--- | :--- | :--- |
| 1 | `cleanup` allowed ONLY when input ZIP matches currently installed release + inspects LIVE host `sw.js` & `.htaccess` | `apply` records `$state/current-release.json` (restored on rollback). `runCleanup` verifies `package_sha256` matches input ZIP and live `index.html` matches; `evaluateCleanupCandidates` takes union of live + staged `sw.js` refs and requires exact `R=301` rule in **live** host `.htaccess` before quarantining legacy `/p/*`. | `test-iraqyar-deploy.php` #18 + `deploy:verify` |
| 2 | Unknown files (even old `workbox-*.js`) never quarantined without ownership or explicit confirmation | Removed root `workbox-*.js` auto-scan; `scanHostInventory` reports unowned `workbox-*.js` under `unknown_host_files`; `cleanup` only considers manifest-owned paths or explicitly approved `--confirm-unowned=<paths>`. | `test-iraqyar-deploy.php` #19 |
| 3 | `apply` detects manually edited previously-managed files as conflicts & never overwrites without explicit confirmation | `runPlanOrApply` compares host SHA-256 vs `$oldManifest[$rel]`; reports `install_conflicts` in `plan` and aborts `apply` before writing any file unless explicitly confirmed via `--confirm-overwrite=<paths>`. | `test-iraqyar-deploy.php` #20 + `deploy:verify` |
| 4 | Hard minimum PWA grace period of 7 days (cannot be lowered below 7) | Enforced `MIN_GRACE_DAYS = 7` with strict integer validation (`ctype_digit` & `>= 7`); rejects `< 7` and floats. | `test-iraqyar-deploy.php` #21 + `deploy:verify` |
| 5 | Crash-safe & failure-safe one-shot Cron `--once-key` guard | `claimOnceKey()` atomically writes `status: "in_progress"` BEFORE any mutation; subsequent calls see `ALREADY_APPLIED` (`0`) on prior success or `ONCE_KEY_BLOCKED` (`2`) on prior failure/crash without retrying. Applied to both `apply` and `cleanup`. | `test-iraqyar-deploy.php` #11, #22 + `deploy:verify` |
| 6 | `verify` must NOT report `PASS` without a valid manifest | `runVerify` requires a valid non-empty manifest (`--manifest` or `$state/manifest.json`) with valid 64-hex SHA-256 entries; otherwise records `missing_valid_manifest` / `invalid_manifest_json` and exits `1` (`FAIL`). | `test-iraqyar-deploy.php` #22 + `deploy:verify` |
| 7 | Bundle `test-iraqyar-deploy.php` inside `directadmin-deployment-tools.zip` for isolated DirectAdmin Cron execution | Added `test-iraqyar-deploy.php` (with `--tmp=<abs-path>` outside `public_html` + CLI-only `403` guard) to `directadmin-deployment-tools.zip` while keeping it strictly excluded from `public_html.zip`. | `pack-public-html.mjs` + `deploy:verify` |
| 8 | Command examples use absolute paths or properly expanded `"$HOME/..."` (never unexpanded `--flag=~/...`) | Updated `scripts/deployment/README-FA.md`, `deploy-config.example.php`, `iraqyar-deploy.php` usage text, `01-ARCHITECTURE.md`, and `02-DIRECTADMIN-OPERATOR-GUIDE-FA.md`; added blocking `operator_docs_safe_path_expansion` gate in `deploy:verify`. | `deploy:verify` (`operator_docs_safe_path_expansion`) |

---

## 3. Executed Checks & Honest `BLOCKED` Registry

| Check / Test Suite | Command | Result | Evidence / Notes |
| :--- | :--- | :--- | :--- |
| TypeScript Type Check | `npm run lint` (`tsc --noEmit`) | **PASS** | Exit `0`, 0 errors |
| Unit Test Suite | `npm test` (`vitest run`) | **PASS** | `7` test files, `48/48` tests passed |
| Service Catalog & Engine Integrity | `npx tsx scripts/verify-v5-engines.ts` | **PASS** | `3/3` passed (`92` active services verified) |
| Content Integrity & Runtime Checks | `node scripts/check-content-upgrade.mjs && node scripts/check-content-runtime.mjs` | **PASS** | `73` dossiers, `92` routes, `6` schools, all calculators passed |
| Firestore Security Rules Lint | `npx eslint firestore.rules` | **PASS** | Exit `0`, 0 errors |
| Full Production Build + SEO Gate + Deploy Tooling Gate | `npm run build` | **PASS** | Exit `0`; `seo:check` passed (`194` HTML, `189` sitemap URLs, `0` critical/warnings); `deploy:verify` `12/12` checks passed |
| Python Reference Cross-Check against Built `public_html.zip` | `python3 scripts/deployment/reference/iraqyar-deploy.py plan/apply/rollback` in `/tmp` sandbox | **PASS** | `plan` + `apply` (`418` files, preserved `data/rates.json` & `config.php`) + `rollback` (restored original `index.html`) exited `0` |
| **PHP Syntax Check (`php -l`)** | `php -l scripts/deployment/iraqyar-deploy.php && php -l scripts/deployment/deploy-config.example.php && php -l scripts/deployment/test-iraqyar-deploy.php` | **BLOCKED** | `php` binary is NOT installed in the AI Studio sandbox container (`command -v php` → `MISSING`). Static structural & security invariant audit passed in `deploy:verify`, which does **not** substitute for real PHP runtime execution. |
| **PHP CLI 22-Scenario Live Runtime Test Suite** | `php scripts/deployment/test-iraqyar-deploy.php` (or via one-shot DirectAdmin Cron using `directadmin-deployment-tools.zip`) | **BLOCKED** | `php` 8.1+ CLI & `ext-zip` (`ZipArchive`) are NOT installed in the AI Studio sandbox container. Now bundled inside `directadmin-deployment-tools.zip` so it can be run directly on DirectAdmin via one-shot Cron in an isolated temporary directory without touching `public_html`. |

---

## 4. Exact Verification Commands on DirectAdmin / PHP 8.1+ Host

```bash
# 1. Verify PHP 8.1+ CLI and ZipArchive extension
/usr/local/php82/bin/php -v
/usr/local/php82/bin/php -m | grep -i zip

# 2. PHP syntax lint (after extracting directadmin-deployment-tools.zip to /home/YOUR_DA_USER/iraqyar-deploy)
/usr/local/php82/bin/php -l /home/YOUR_DA_USER/iraqyar-deploy/iraqyar-deploy.php
/usr/local/php82/bin/php -l /home/YOUR_DA_USER/iraqyar-deploy/deploy-config.example.php
/usr/local/php82/bin/php -l /home/YOUR_DA_USER/iraqyar-deploy/test-iraqyar-deploy.php

# 3. Run all 22 isolated PHP CLI tests safely (Terminal or one-shot DirectAdmin Cron; NEVER touches public_html)
/usr/local/php82/bin/php /home/YOUR_DA_USER/iraqyar-deploy/test-iraqyar-deploy.php \
  --tmp=/home/YOUR_DA_USER/iraqyar-tmp > /home/YOUR_DA_USER/iraqyar-logs/deploy-test.out 2>&1
```
