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

const parts = String(meta.version || '1.0.0')
  .split('.')
  .map((n) => parseInt(n, 10));
const major = Number.isFinite(parts[0]) ? parts[0] : 1;
const minor = Number.isFinite(parts[1]) ? parts[1] : 0;
const patch = (Number.isFinite(parts[2]) ? parts[2] : 0) + 1;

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
  version: `${major}.${minor}.${patch}`,
  buildNumber: (Number(meta.buildNumber) || 0) + 1,
  builtAt: now.toISOString(),
  builtAtFa,
};

fs.writeFileSync(metaPath, `${JSON.stringify(updated, null, 2)}\n`, 'utf-8');
console.log(`[build-meta] Bumped to v${updated.version} (build #${updated.buildNumber}) at ${updated.builtAtFa}`);
