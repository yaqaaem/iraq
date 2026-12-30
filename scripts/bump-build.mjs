import fs from 'node:fs';
import path from 'node:path';

const metaPath = path.resolve(process.cwd(), 'src/build-meta.json');

let meta = {
  version: '1.0.0',
  buildNumber: 0,
  builtAt: new Date().toISOString(),
  builtAtFa: '',
};

if (fs.existsSync(metaPath)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
    if (parsed && typeof parsed === 'object') {
      meta = { ...meta, ...parsed };
    }
  } catch {
    // fallback to defaults
  }
}

const pkgPath = path.resolve(process.cwd(), 'package.json');
let pkgVersion = '';
if (fs.existsSync(pkgPath)) {
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
    if (typeof pkg?.version === 'string') pkgVersion = pkg.version.trim();
  } catch {
    // ignore
  }
}

const pinned = (process.env.PIN_VERSION || '').trim();
let nextVersion = '';
if (pinned) {
  nextVersion = pinned;
} else if (pkgVersion && process.env.INCREMENT_PATCH !== '1') {
  nextVersion = pkgVersion;
} else {
  const curParts = String(meta.version || '1.0.0').split('.').map((n) => parseInt(n, 10));
  const major = Number.isFinite(curParts[0]) ? curParts[0] : 1;
  const minor = Number.isFinite(curParts[1]) ? curParts[1] : 0;
  const patch = (Number.isFinite(curParts[2]) ? curParts[2] : 0) + 1;
  nextVersion = `${major}.${minor}.${patch}`;
}

const now = new Date();
let builtAtFa = now.toISOString().slice(0, 10);
try {
  builtAtFa = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(now);
} catch {
  // keep ISO fallback
}

const updated = {
  version: nextVersion,
  buildNumber: (Number(meta.buildNumber) || 0) + 1,
  builtAt: now.toISOString(),
  builtAtFa,
};

fs.writeFileSync(metaPath, `${JSON.stringify(updated, null, 2)}\n`, 'utf-8');
console.log(`[build-meta] Bumped to v${updated.version} (build #${updated.buildNumber}) at ${updated.builtAtFa}`);
