# IraqYar (emam.my) — Deployment Port Test & Audit Report

- **Date (UTC):** `2027-01-02T11:06:11Z`
- **Base GitHub `main` Commit Synced:** `cfe1fb732e5c9e034bad7f7593de195b3c833490`
- **Release Version / Build:** `v1.1.1` (Build `#26`)
- **Production Site (`emam.my`) Status:** **UNTOUCHED** (zero changes applied to live production)
- **GitHub Actions Status:** **UNTOUCHED** (no new workflow created; no Actions dependency introduced)
- **Python Reference (`scripts/deployment/reference/iraqyar-deploy.py`):** **PRESERVED** (retained until independent audit & PHP runtime sign-off)

---

## 1. Delivered Release Artifacts & Real SHA-256 Checksums

All artifacts below were produced locally by `npm run build` and verified by `npm run seo:check` + `npm run deploy:verify`:

| Artifact | Size (bytes) | Files | SHA-256 |
| :--- | ---: | ---: | :--- |
| `public_html.zip` | `3,405,903` | `418` | `61c14d2cd4e675ea9bafc8f3143cadb60c346ae1ad0a49c75d164d4435d6474a` |
| `public_html.zip.sha256` | `82` | sidecar | matches `public_html.zip` (`61c14d2c...`) |
| `deployment-manifest.json` | `67,958` | `418` mapped | `071a05b13a59c127e9834ff4b3ab391e76166da44bebb675c6af7d0521760a2e` |
| `directadmin-deployment-tools.zip` | `22,814` | `3` (`iraqyar-deploy.php`, `deploy-config.example.php`, `README-FA.md`) | `0f889360c5ff2a8f53cf788ea9a99fbb1b57bab9b8d578f5bcbc44add6ae01c4` |
| `directadmin-deployment-tools.zip.sha256` | `99` | sidecar | matches `directadmin-deployment-tools.zip` (`0f889360...`) |

All 418 entries inside `public_html.zip` were inflated and hashed 1:1 against `deployment-manifest.json` with zero circular self-hash, zero forbidden tools/secrets/live files, zero traversal/case-collision paths, and 100% required SEO/PWA/API files present.

---

## 2. Files Added or Modified

### Created
- `scripts/deployment/iraqyar-deploy.php` — Standalone PHP 8.1+ CLI deployer (`plan`, `apply`, `cleanup`, `rollback`, `verify`)
- `scripts/deployment/deploy-config.example.php` — Secret-free DirectAdmin config template (CLI-guarded)
- `scripts/deployment/README-FA.md` — Concise Persian quickstart bundled inside `directadmin-deployment-tools.zip`
- `scripts/deployment/test-iraqyar-deploy.php` — Standalone 17-scenario PHP 8.1+ CLI automated test suite (isolated temp sandboxes)
- `scripts/verify-deployment-tooling.ts` — Permanent `deploy:verify` build gate & ZIP/manifest/PHP invariant auditor
- `AGENTS.md` — Root architectural & release-gate preservation policy
- `docs/deployment/01-ARCHITECTURE.md` — Deployment architecture, protected files, atomicity boundary, Python provenance
- `docs/deployment/02-DIRECTADMIN-OPERATOR-GUIDE-FA.md` — Complete Persian DirectAdmin operator guide (CLI + one-shot Cron + rollback/recovery)
- `docs/deployment/03-TEST-AND-AUDIT-REPORT.md` — This audit report
- `docs/deployment/deployment-verify-report.json` — Machine-readable output of `npm run deploy:verify`
- `deployment-manifest.json` — Versioned outside-ZIP release manifest
- `directadmin-deployment-tools.zip` & `directadmin-deployment-tools.zip.sha256` — Standalone outside-webroot operator tools bundle

### Synced from GitHub `main` (`cfe1fb7`) & Preserved
- `scripts/deployment/reference/iraqyar-deploy.py` (preserved untouched)
- `docs/deployment/DEPLOYMENT-MASTER-PLAN.md` (preserved untouched)

### Modified
- `scripts/pack-public-html.mjs` — Deterministic sorting, expanded live/tool/secret exclusions, generation of `public_html.zip.sha256`, `deployment-manifest.json`, `directadmin-deployment-tools.zip`, and `directadmin-deployment-tools.zip.sha256`
- `package.json` — Added `"deploy:verify"` and chained `verify-deployment-tooling.ts` into `"build"` after `seo-check.ts`
- `server.ts` — Added `directadmin-deployment-tools.zip`, `public_html.zip.sha256`, and `deployment-manifest.json` to preview-only local `/api/dev-export/*` download list (zero production web endpoints)

---

## 3. Executed Checks & Honest `BLOCKED` Registry

| Check / Test Suite | Command | Result | Evidence / Notes |
| :--- | :--- | :--- | :--- |
| TypeScript Type Check | `npm run lint` (`tsc --noEmit`) | **PASS** | Exit `0`, 0 errors |
| Unit Test Suite | `npm test` (`vitest run`) | **PASS** | `7` test files, `48/48` tests passed |
| Service Catalog & Engine Integrity | `npx tsx scripts/verify-v5-engines.ts` | **PASS** | `3/3` passed (`92` active services verified) |
| Content Integrity & Runtime Checks | `node scripts/check-content-upgrade.mjs && node scripts/check-content-runtime.mjs` | **PASS** | `73` dossiers, `92` routes, `6` schools, all calculators passed |
| Firestore Security Rules Lint | `npx eslint firestore.rules` | **PASS** | Exit `0`, 0 errors |
| Full Production Build + SEO Gate + Deploy Tooling Gate | `npm run build` | **PASS** | Exit `0`; `seo:check` passed; `deploy:verify` `11/11` checks passed (see `docs/deployment/deployment-verify-report.json`) |
| Python Reference Cross-Check against Built `public_html.zip` | `python3 scripts/deployment/reference/iraqyar-deploy.py plan/apply/rollback` in isolated `/tmp` sandbox | **PASS** | `plan` + `apply` (`418` files, preserved `data/rates.json` & `config.php`) + `rollback` (restored original `index.html`) exited `0` |
| **PHP Syntax Check (`php -l`)** | `php -l scripts/deployment/iraqyar-deploy.php && php -l scripts/deployment/deploy-config.example.php && php -l scripts/deployment/test-iraqyar-deploy.php` | **BLOCKED** | `php` binary is NOT installed in the AI Studio sandbox container (`command -v php` → `MISSING`). Static structural & security invariant audit passed in `deploy:verify`, which does **not** substitute for real PHP runtime execution. |
| **PHP CLI 17-Scenario Live Runtime Test Suite** | `php scripts/deployment/test-iraqyar-deploy.php` | **BLOCKED** | `php` 8.1+ CLI & `ext-zip` (`ZipArchive`) are NOT installed in the AI Studio sandbox container. Must be executed on a PHP 8.1+ host/dev machine before live rollout. |

---

## 4. Exact Verification Commands for Independent Audit / PHP 8.1+ Host

Run the following on any PHP 8.1+ environment (with `ext-zip` enabled) prior to running `plan` on DirectAdmin:

```bash
# 1. Verify PHP version and ZipArchive extension
php -v
php -m | grep -i zip

# 2. PHP syntax lint on all PHP deployment files
php -l scripts/deployment/iraqyar-deploy.php
php -l scripts/deployment/deploy-config.example.php
php -l scripts/deployment/test-iraqyar-deploy.php

# 3. Execute the full 17-scenario isolated temporary sandbox test suite
php scripts/deployment/test-iraqyar-deploy.php

# 4. Verify local build, SEO gate, and deployment tooling gate (no GitHub Actions required)
npm test && npm run lint && npm run seo:check && npm run deploy:verify
```

---

## 5. Operator Handoff Next Steps (After Audit Sign-Off Only)
1. Take a full DirectAdmin backup before first use.
2. Upload `directadmin-deployment-tools.zip` outside `public_html` (e.g. `~/iraqyar-deploy/`), verify its `.sha256`, extract it, and create `deploy-config.php` (`0600`) from `deploy-config.example.php`.
3. Upload `public_html.zip`, `public_html.zip.sha256`, and `deployment-manifest.json` to `~/iraqyar-releases/v1.1.1/` (outside `public_html`).
4. Run **`plan`** first and inspect `iraqyar-deploy-state/last-plan.json`.
5. Run **`apply`** ONLY after approving the `plan` report, then run **`verify --url=https://emam.my`**.
6. Keep `scripts/deployment/reference/iraqyar-deploy.py` in the repository until the PHP CLI runtime test suite passes and the owner approves removing the reference script.
