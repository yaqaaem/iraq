# IraqYar (emam.my) — DirectAdmin Deployment & Maintenance Architecture

## 1. Overview & Design Goals
IraqYar (`emam.my`) runs on shared DirectAdmin hosting (Apache + PHP 8.1+ + Cron) with a static-prerendered React/Vite + PWA frontend and lightweight PHP API endpoints (`public/api/*.php`).

The deployment infrastructure is permanently built into the repository and production build pipeline with five core invariants:

1. **Zero Host Runtime Dependencies Beyond PHP 8.1+ CLI & `ZipArchive`**: No Python, permanent Node.js, Composer, permanent SSH daemon, or GitHub Actions dependency on the DirectAdmin host.
2. **Zero Public Web Deployment Endpoints**: `scripts/deployment/iraqyar-deploy.php` enforces `PHP_SAPI === 'cli'` (returning HTTP `403` + `X-Robots-Tag: noindex, nofollow` if ever mislocated into webroot) and is strictly excluded from `public_html.zip` by both `scripts/pack-public-html.mjs` and `scripts/verify-deployment-tooling.ts`.
3. **Conservative Ownership & Protection**: Only files verified in a prior release manifest (or workbox assets past their retirement grace period) are ever candidates for cleanup, and cleanup moves files into outside-webroot quarantine — never permanently auto-deleting them.
4. **Full Transactional Backup & Journaled Rollback**: Every replaced or quarantined file is backed up outside `public_html` with SHA-256 verification before any live file is modified. Mid-deploy failures automatically roll back using the atomic transaction journal.
5. **Local/AI Studio Reproducibility**: `npm run build` locally produces all release artifacts (`public_html.zip`, `public_html.zip.sha256`, `deployment-manifest.json`, `directadmin-deployment-tools.zip`, `directadmin-deployment-tools.zip.sha256`) and gates delivery on both `npm run seo:check` and `npm run deploy:verify`.

---

## 2. Release Artifact Topology

| Artifact | Location on DirectAdmin Host | Purpose | Included in `public_html.zip`? |
| :--- | :--- | :--- | :--- |
| `public_html.zip` | Outside webroot (e.g. `/home/YOUR_DA_USER/iraqyar-releases/`) | Deterministic static + PHP API release archive | N/A |
| `public_html.zip.sha256` | Beside `public_html.zip` | Mandatory SHA-256 integrity sidecar verified before `apply` / `cleanup` | **NO** |
| `deployment-manifest.json` | Beside `public_html.zip` | Versioned outside-ZIP sidecar listing `package` SHA-256/size/count and canonical per-file `{ sha256, sizeBytes }` for 100% of entries in `public_html.zip` (avoids circular self-hashing) | **NO** |
| `directadmin-deployment-tools.zip` | Extracted outside webroot (e.g. `/home/YOUR_DA_USER/iraqyar-deploy/`) | Clean operator & verification kit: `iraqyar-deploy.php`, `deploy-config.example.php`, `test-iraqyar-deploy.php` (isolated temp-dir tests), `README-FA.md` (zero secrets, zero Python reference) | **NO** |
| `directadmin-deployment-tools.zip.sha256` | Beside `directadmin-deployment-tools.zip` | SHA-256 sidecar for operator tools archive | **NO** |

---

## 3. Protected Live, Runtime & Private Files (Derived from Production Code)

The protected rules in both `scripts/deployment/iraqyar-deploy.php` (`protectedCategory()`) and `scripts/pack-public-html.mjs` (`isExcludedFromPublicZip()`) are derived directly from IraqYar's actual PHP APIs, Cron scripts (`deploy-directadmin/cron/`), and `public/api/lib/` storage code:

1. **Live Cron & Runtime Data (`live_data`)**:
   - `data/rates.json` (written live by `update_emam_rates.php` & `rates_store.php`)
   - `data/rates-history.json`, `data/flights.json`, `data/flight-deals.json`, `data/flights-cache.json`, `data/gold-live.json`, `data/weather-cache.json`
   - Any `data/*` matching `(?:history|cache|runtime|live|backup|\.sqlite|\.db)(?:[._/-]|$)` (note: `data/rates.seed.json` is intentionally allowed as the static fallback seed)
2. **Private API Storage (`private_api_storage`)**:
   - `api/_private/*` (local config fallback in `api/lib/bootstrap.php`)
   - `api/storage/*` **EXCEPT** the two static security guard files `api/storage/.htaccess` and `api/storage/index.php` (protects `rates_history.sqlite*`, `tool_stats.sqlite*`, `tool_stats.json`, `cache_*.json`, `rl_*.json`, `ai_quota.json`, `rates_refresh_meta.json`, `*.lock`, `*.log`)
3. **Host System & Verification Paths (`host_system_dirs`, `verification_or_well_known`)**:
   - `.well-known/*`, `cron/*`, `iraqyar-private/*`, `logs/*`, `cgi-bin/*`, `.git/*`, `google*.html`
4. **Secrets, Configs, DBs, Logs & Tooling (`secrets_or_config`, `logs_db_archives`)**:
   - `config.php`, `.env`, `.env.*`, `iraqyar-deploy.php`, `iraqyar-deploy.py`, `test-iraqyar-deploy.php`, `deploy-config*`, `deployment-manifest.json`
   - `*.sqlite`, `*.sqlite3`, `*.sqlite-wal`, `*.sqlite-shm`, `*.db`, `*.log`, `*.log.old`, `*.bak`, `*.sql`, `*.lock`, `*.secret`, `*.zip`, `*.tar`, `*.gz`, `*.sha256`

In `plan` output, individual filenames of protected/live/private items are **never printed** — only redacted category counts appear under `protected_categories_summary`.

---

## 4. Command Lifecycle & Safety Guarantees

- **`plan` (default, read-only)**: Validates ZIP security (traversal, absolute paths, backslash, NUL, Unix symlinks/devices/FIFOs via `getExternalAttributesIndex`, duplicates, case collisions, 500 MiB uncompressed cap, 5000 entry cap, zip-bomb ratio), verifies optional `.sha256` & `deployment-manifest.json`, checks free disk space, detects manual host edits on previously managed files (`install_conflicts`), reports unknown host files (including unowned `workbox-*.js`), and writes `$state/last-plan.json` without touching `public_html`.
- **`apply` (explicit, transactional)**:
  - Requires valid `.sha256` sidecar (and verifies `deployment-manifest.json` if present/specified).
  - Supports crash-safe & failure-safe `--once-key=<key>` for one-shot DirectAdmin Cron execution: claims `status='in_progress'` upfront before any mutation so a prior success returns `ALREADY_APPLIED` (`0`) and any prior failure or crash returns `ONCE_KEY_BLOCKED` (`2`) without automatic retry.
  - Acquires non-blocking exclusive `flock(LOCK_EX | LOCK_NB)` on `$state/deploy.lock` and rejects overlapping runs.
  - **Manual-edit conflict guard**: If any previously managed file was manually modified on the host since the last recorded release, `apply` aborts before writing ANY file unless the operator explicitly confirms that exact path via `--confirm-overwrite=<path>`.
  - First-run behavior: If no prior manifest exists in `$state/manifest.json` (and neither `--previous` nor `--previous-manifest` was supplied), installs/records release files conservatively without deleting any unknown host files.
  - Backs up every existing target file into `$state/transactions/<txId>/original/` and verifies SHA-256 **before** mutating `public_html`, records `$state/current-release.json` on commit (and restores it on rollback).
  - Installs in safe order: hashed `assets/*` & backend PHP/data files first → inner HTML pages → `index.html`, `sw.js`, `.htaccess` last.
  - Creates missing public directories with `0755` and installs files via temp file + atomic `rename()` with `0644` (or preserved existing permissions), avoiding broad recursive `chmod`.
  - Any mid-deploy error automatically triggers `performRollback()`; any secondary error during rollback is explicitly logged as `ROLLBACK_ERROR` with manual recovery instructions.
- **`cleanup` (explicit, quarantine-only)**:
  - **Installed release match required**: Refuses execution unless the input ZIP SHA-256 matches `$state/current-release.json` and live host `index.html` matches the installed release.
  - **Live host inspection**: Inspects LIVE host `sw.js` (union with staged `sw.js`) and LIVE host `.htaccess` (requiring exact `R=301` RewriteRule on the live host `.htaccess` before quarantining any legacy `/p/*` file).
  - **Zero auto-quarantine of unowned files**: Unknown files — including old `workbox-*.js` not present in a prior verified manifest — are NEVER quarantined unless explicitly confirmed via `--confirm-unowned=<path>`.
  - **Hard 7-day minimum grace period & safe retirement clock tracking**: `--grace-days` cannot be reduced below `7` days (`MIN_GRACE_DAYS = 7`). Eligible owned (or explicitly `--confirm-unowned`) retired hashed assets and strict-hex `workbox-[0-9a-f]{8,64}.js` files that lack a prior timestamp in `retired.json` have their retirement start timestamp safely recorded even when `cleanup` returns `NO_OP` — never bypassing the 7-day minimum grace period and never marking `sw.js`-referenced assets as retired.
  - Moves quarantined files to `$state/transactions/<txId>/original/` outside webroot. **Never permanently auto-deletes quarantine.**
- **`rollback` (explicit, newest active transaction only)**:
  - Refuses non-newest active transactions.
  - Performs preflight conflict detection: aborts cleanly without mutating files if any file in the transaction was manually modified outside the transaction.
  - Skips protected/runtime files; removes newly created files only if their current SHA-256 still matches the transaction's `after` hash.
- **`verify` (non-destructive audit)**:
  - **Requires a valid, complete, schema-conforming manifest** (`--manifest` or `$state/manifest.json`); explicitly reports `FAIL` if the manifest is missing, malformed, has non-64-hex hashes, mismatches `package.fileCount`, lists protected paths, or omits any core `REQUIRED_FILES` (`index.html`, `.htaccess`, `robots.txt`, `sitemap.xml`, `sw.js`, `404.html`, `api/health.php`, `data/rates.seed.json`) or `assets/` entries.
  - Verifies required SEO/PWA/API files, verifies zero deployment tools exist inside `public_html`, and verifies SHA-256 of every managed file.
  - When explicitly given `--url=https://emam.my`, runs read-only HTTP smoke tests on `/`, `/tools/iraqi-dinar-exchange/`, `/robots.txt`, `/sitemap.xml`, and `/api/health`, cleanly separating `network_error` from `http_status_error` and `content_error`.

---

## 5. Atomicity Boundary & Concurrency Window (Honest Limitation)

On shared DirectAdmin hosting where `public_html` is a fixed real directory (and not a blue/green symlink swap):
- **Each individual file replacement IS atomic** (`tempnam` in same directory → write → `chmod` → `rename`). Readers never see a half-written file.
- **The whole-site cutover across multiple files is NOT globally atomic.** Between replacing the first asset and replacing `index.html` / `sw.js` / `.htaccess`, a brief multi-hundred-millisecond to few-second concurrency window exists.
- To minimize impact during this window, `iraqyar-deploy.php` installs hashed `assets/*` first (so old `index.html` continues serving old assets while new assets land) and swaps `index.html`, `sw.js`, and `.htaccess` last.
- Operators are strongly advised to run deployments during low-traffic minutes and take a full DirectAdmin backup before first use.

---

## 6. Provenance of Reference Python Implementation
- `scripts/deployment/reference/iraqyar-deploy.py` was provided by ChatGPT as the tested reference design for IraqYar's deployment safety model.
- All safety guarantees from that reference have been ported to standalone PHP 8.1+ CLI in `scripts/deployment/iraqyar-deploy.php` alongside the additional requirements of `docs/deployment/DEPLOYMENT-MASTER-PLAN.md` (`cleanup` split, `verify`, `--config`, `--once-key`, `--log`, `deployment-manifest.json` verification, `sw.js` reference protection, disk space checks).
- Per `DEPLOYMENT-MASTER-PLAN.md`, `scripts/deployment/reference/iraqyar-deploy.py` **must remain intact** until independent audit & approval of the PHP equivalent on a real PHP 8.1+ runtime.
