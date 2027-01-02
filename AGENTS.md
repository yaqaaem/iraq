# AGENTS.md — IraqYar (`emam.my`) Permanent Architecture & Release Rules

These rules are **mandatory** for all future human engineers and AI coding agents working on `yaqaaem/iraq` (IraqYar / `emam.my`). No rule below may be removed, weakened, or bypassed without an **explicit written decision from the repository owner**.

---

## 1. Hosting & Runtime Compatibility (DirectAdmin + PHP 8.1+)
- Production runs on shared **DirectAdmin** hosting (Apache + `.htaccess` + PHP 8.1+ + Cron Jobs).
- **Never** require Python, permanent Node.js, Composer, Docker, or permanent SSH on the production host. Node.js is used **only** during local/AI Studio build time.
- **Never** introduce a hard dependency on GitHub Actions or re-enable/add CI workflows unless explicitly requested by the owner. Every build, test, SEO check, and deployment verification gate MUST run cleanly locally / in AI Studio (`npm test`, `npm run lint`, `npm run build`, `npm run seo:check`, `npm run deploy:verify`).
- **Never** push directly to live production (`emam.my`) or force-push / delete protected branches.

---

## 2. Permanent Deployment Infrastructure & Packaging Gates
Every future build (`npm run build`) and release MUST preserve:
1. **`scripts/deployment/iraqyar-deploy.php`** — Standalone PHP 8.1+ CLI deployment & maintenance tool (`v1.1.3`: `plan`, `apply`, `cleanup`, `rollback`, `verify`) with hard `PHP_SAPI === 'cli'` (HTTP `403` guard), `ZipArchive` check, `flock`, crash/failure-safe `--once-key`, `>= 7`-day hard minimum grace period, strict hex `WORKBOX_REGEX`, installed-release-matched `cleanup` inspecting live host `sw.js` & `.htaccess` and persisting missing retirement timestamps safely even on `NO_OP`, apply manual-edit conflict protection (`--confirm-overwrite`), unowned-file protection (`--confirm-unowned`), strict complete/schema-validated manifest-required `verify`, transactional backup, quarantine-only cleanup, and rollback conflict detection.
2. **`scripts/deployment/deploy-config.example.php`** & **`scripts/deployment/README-FA.md`** — Secret-free operator configuration template and Persian operator quickstart (using absolute paths or `"$HOME/..."`, never unexpanded `--flag=~/...`).
3. **`scripts/deployment/test-iraqyar-deploy.php`** — Automated 24-scenario isolated PHP CLI test suite (also bundled inside `directadmin-deployment-tools.zip` for safe Cron verification on DirectAdmin without touching `public_html`).
4. **`scripts/pack-public-html.mjs`** producing on every build:
   - `public_html.zip` (deterministic, sorted, strictly free of live data, secrets, and deployment tools)
   - `public_html.zip.sha256`
   - `deployment-manifest.json` (versioned outside-ZIP sidecar matching 100% of files/hashes/sizes in `public_html.zip`, with zero circular self-hash)
   - `directadmin-deployment-tools.zip` and `directadmin-deployment-tools.zip.sha256` (strictly containing only `iraqyar-deploy.php`, `deploy-config.example.php`, `test-iraqyar-deploy.php`, and `README-FA.md` outside `public_html`)
5. **`npm run deploy:verify` (`scripts/verify-deployment-tooling.ts`)** wired into `npm run build` as a blocking gate right after `npm run seo:check`.

### Hard Security Prohibitions
- **Zero Public Web Deployment Endpoints**: Never create HTTP routes, admin panels, or PHP web scripts that extract ZIPs or modify `public_html` over HTTP.
- **Zero Tools Inside Webroot**: `iraqyar-deploy.php`, `deploy-config*.php`, `deployment-manifest.json`, and test scripts must NEVER be packaged inside `public_html.zip` or uploaded inside `public_html/`.
- **Zero Secrets or Live Data in Repo or Public ZIP**: Never commit or pack `config.php`, `.env`, `data/rates.json`, `data/rates-history.json`, `data/flights*.json`, `api/_private/*`, runtime `api/storage/*` (`*.sqlite*`, `*.json`, `*.lock`, `*.log`), `.well-known/*`, `google*.html`, or private host usernames/credentials.
- **Reference Script Retention**: Keep `scripts/deployment/reference/iraqyar-deploy.py` intact until the owner explicitly approves its removal after independent PHP runtime audit; if ever removed later, preserve its architectural provenance in `docs/deployment/01-ARCHITECTURE.md`.

---

## 3. SEO, PWA & Service Integrity Gates
- Preserve all 92 active services, clean canonical URLs (`/tools/.../`, `/dossiers/.../`), legacy `/p/*` `301` redirect rules in `.htaccess`, `404.html` handling, `robots.txt` / `X-Robots-Tag` consistency, and PWA Service Worker (`sw.js`) precache alignment.
- **`npm run seo:check` (`scripts/seo-check.ts`)** MUST remain wired into `npm run build` and fail the build on any SEO, schema, precache, or broken-link regression.
- **Never** break live runtime data fallbacks (`data/rates.seed.json` fallback when `data/rates.json` is absent on fresh installs).

---

## 4. Verification Discipline & Honesty
- Never report a test or check as `PASS` unless it was genuinely executed in the current session.
- If a runtime binary (such as `php` CLI) is unavailable in the build container, record that check explicitly as **`BLOCKED`** with the exact reason and reproduction command for the operator/auditor.
