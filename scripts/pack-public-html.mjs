import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

// Standard CRC32 table (works across all Node versions)
const crcTable = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[i] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function sha256Buffer(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

const LIVE_DATA_EXACT = new Set([
  'data/rates.json',
  'data/rates-history.json',
  'data/flights.json',
  'data/flight-deals.json',
  'data/flights-cache.json',
  'data/gold-live.json',
  'data/weather-cache.json',
]);

const FORBIDDEN_TOP_DIRS = new Set([
  '.well-known',
  'cron',
  'iraqyar-private',
  'logs',
  'cgi-bin',
  '.git',
  'scripts',
]);

export function isExcludedFromPublicZip(normalizedRel) {
  const clean = normalizedRel.replace(/^\/+/, '');
  const low = clean.toLowerCase();
  const first = low.split('/')[0];
  const baseName = path.posix.basename(low);

  if (FORBIDDEN_TOP_DIRS.has(first)) {
    return true;
  }
  // CRITICAL UPGRADE PROTECTION:
  // Never ship live Cron-updated data/rates.json or runtime caches inside public_html.zip!
  // Fresh installations automatically fall back to data/rates.seed.json until first Cron run.
  if (LIVE_DATA_EXACT.has(low)) {
    return true;
  }
  if (low.startsWith('data/') && /(?:history|cache|runtime|live|backup|\.sqlite|\.db)(?:[._/-]|$)/i.test(low)) {
    return true;
  }
  if (low === 'assets/aistudio' || low.startsWith('assets/aistudio/')) {
    return true;
  }
  if (low === 'api/_private' || low.startsWith('api/_private/')) {
    return true;
  }
  // Never ship runtime cache/rate-limit/sqlite files inside public_html.zip
  if (
    low.startsWith('api/storage/') &&
    low !== 'api/storage/.htaccess' &&
    low !== 'api/storage/index.php'
  ) {
    return true;
  }
  if (/^google[^/]*\.html$/i.test(baseName)) {
    return true;
  }
  // Never ship secrets, deployment tools, manifests, databases, logs, or nested archives inside public_html.zip
  if (
    baseName === 'config.php' ||
    baseName === '.env' ||
    baseName.startsWith('.env.') ||
    baseName === 'iraqyar-deploy.php' ||
    baseName === 'iraqyar-deploy.py' ||
    baseName === 'test-iraqyar-deploy.php' ||
    baseName.startsWith('deploy-config') ||
    baseName === 'deployment-manifest.json' ||
    baseName.endsWith('.sqlite') ||
    baseName.endsWith('.sqlite3') ||
    baseName.endsWith('.sqlite-wal') ||
    baseName.endsWith('.sqlite-shm') ||
    baseName.endsWith('.db') ||
    baseName.endsWith('.lock') ||
    baseName.endsWith('.log') ||
    baseName.endsWith('.log.old') ||
    baseName.endsWith('.bak') ||
    baseName.endsWith('.sql') ||
    baseName.endsWith('.secret') ||
    baseName.endsWith('.zip') ||
    baseName.endsWith('.tar') ||
    baseName.endsWith('.gz') ||
    baseName.endsWith('.sha256') ||
    baseName.endsWith('.woff')
  ) {
    return true;
  }
  return false;
}

function collectFiles(dir, base = '', excludeFn = isExcludedFromPublicZip) {
  const entries = [];
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const rel = base ? `${base}/${name}` : name;
    const normalizedRel = rel.replace(/\\/g, '/');
    if (excludeFn && excludeFn(normalizedRel)) {
      continue;
    }
    const stat = fs.lstatSync(full);
    if (stat.isSymbolicLink()) {
      throw new Error(`[pack-public-html] Refusing to pack symlink: ${normalizedRel}`);
    }
    if (stat.isDirectory()) {
      entries.push(...collectFiles(full, rel, excludeFn));
    } else if (stat.isFile()) {
      entries.push({ full, rel: normalizedRel, stat });
    }
  }
  // Canonical codepoint sort for deterministic ZIPs & manifests
  entries.sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
  return entries;
}

function toDosTimeDate(date) {
  const dosTime =
    ((date.getHours() & 0x1f) << 11) |
    ((date.getMinutes() & 0x3f) << 5) |
    ((Math.floor(date.getSeconds() / 2)) & 0x1f);
  const dosDate =
    (((Math.max(1980, date.getFullYear()) - 1980) & 0x7f) << 9) |
    (((date.getMonth() + 1) & 0x0f) << 5) |
    (date.getDate() & 0x1f);
  return { dosTime, dosDate };
}

function buildZipArchive(sourceDir, targetZip, excludeFn) {
  const files = collectFiles(sourceDir, '', excludeFn);
  const localParts = [];
  const centralParts = [];
  const fileInventory = {};
  let offset = 0;

  for (const file of files) {
    const raw = fs.readFileSync(file.full);
    const compressed = zlib.deflateRawSync(raw, { level: 9 });
    const nameBuf = Buffer.from(file.rel, 'utf-8');
    const fileCrc = crc32(raw);
    const { dosTime, dosDate } = toDosTimeDate(file.stat.mtime);

    fileInventory[file.rel] = {
      sha256: sha256Buffer(raw),
      sizeBytes: raw.length,
    };

    // Local file header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(fileCrc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    // Central directory header (46 bytes + filename)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(fileCrc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralSize = centralParts.reduce((s, b) => s + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  const zipBuffer = Buffer.concat([...localParts, ...centralParts, eocd]);
  fs.writeFileSync(targetZip, zipBuffer);
  return {
    count: files.length,
    bytes: zipBuffer.length,
    sha256: sha256Buffer(zipBuffer),
    files: fileInventory,
  };
}

function readBuildMetadata(rootDir) {
  let version = '1.1.1';
  let buildNumber = 1;
  let builtAt = new Date().toISOString();

  try {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(rootDir, 'package.json'), 'utf-8'));
    if (typeof pkg.version === 'string' && pkg.version.trim()) {
      version = pkg.version.trim();
    }
  } catch {
    // fallback
  }

  try {
    const meta = JSON.parse(fs.readFileSync(path.resolve(rootDir, 'src/build-meta.json'), 'utf-8'));
    if (typeof meta.version === 'string' && meta.version.trim()) {
      version = meta.version.trim();
    }
    if (typeof meta.buildNumber === 'number' && Number.isFinite(meta.buildNumber)) {
      buildNumber = meta.buildNumber;
    }
    if (typeof meta.builtAtIso === 'string' && meta.builtAtIso.trim()) {
      builtAt = meta.builtAtIso.trim();
    }
  } catch {
    // fallback
  }

  return { version, buildNumber, builtAt };
}

export function packPublicHtml(rootDir = process.cwd()) {
  const targetDist = path.resolve(rootDir, 'dist');
  const targetZip = path.resolve(rootDir, 'public_html.zip');
  const targetZipSha = path.resolve(rootDir, 'public_html.zip.sha256');
  const targetManifest = path.resolve(rootDir, 'deployment-manifest.json');

  if (!fs.existsSync(targetDist)) {
    throw new Error('[pack-public-html] dist/ directory not found. Run vite build first.');
  }

  const pub = buildZipArchive(targetDist, targetZip, isExcludedFromPublicZip);
  fs.writeFileSync(targetZipSha, `${pub.sha256}  public_html.zip\n`, 'utf-8');

  const meta = readBuildMetadata(rootDir);
  // Outside-ZIP sidecar manifest (strictly outside public_html.zip — zero circular hash!)
  const manifest = {
    schemaVersion: 1,
    app: 'IraqYar',
    domain: 'emam.my',
    version: meta.version,
    buildNumber: meta.buildNumber,
    builtAt: meta.builtAt,
    protectedRulesVersion: 1,
    requiredFiles: [
      'index.html',
      '.htaccess',
      'robots.txt',
      'sitemap.xml',
      'sw.js',
      '404.html',
      'api/health.php',
      'data/rates.seed.json',
    ],
    package: {
      file: 'public_html.zip',
      sha256: pub.sha256,
      sizeBytes: pub.bytes,
      fileCount: pub.count,
    },
    files: pub.files,
  };
  fs.writeFileSync(targetManifest, `${JSON.stringify(manifest, null, 2)}\n`, 'utf-8');

  console.log(
    `[pack-public-html] Packed ${pub.count} files from dist/ into public_html.zip (${(
      pub.bytes /
      1024 /
      1024
    ).toFixed(2)} MB) [sha256=${pub.sha256.slice(0, 16)}...]`
  );
  console.log('[pack-public-html] Wrote sidecars: public_html.zip.sha256 & deployment-manifest.json');

  // Package standalone DirectAdmin PHP CLI deployment tools bundle (strictly outside public_html)
  const deployToolsDir = path.resolve(rootDir, 'scripts/deployment');
  if (fs.existsSync(deployToolsDir)) {
    const allowedToolFiles = new Set([
      'iraqyar-deploy.php',
      'deploy-config.example.php',
      'test-iraqyar-deploy.php',
      'README-FA.md',
    ]);
    const toolsZip = path.resolve(rootDir, 'directadmin-deployment-tools.zip');
    const toolsZipSha = path.resolve(rootDir, 'directadmin-deployment-tools.zip.sha256');
    const tools = buildZipArchive(deployToolsDir, toolsZip, (rel) => !allowedToolFiles.has(rel));
    fs.writeFileSync(toolsZipSha, `${tools.sha256}  directadmin-deployment-tools.zip\n`, 'utf-8');
    console.log(
      `[pack-public-html] Packed ${tools.count} files into directadmin-deployment-tools.zip (${(
        tools.bytes / 1024
      ).toFixed(1)} KB) [sha256=${tools.sha256.slice(0, 16)}...]`
    );
  }

  // Package outside-public_html private setup kit (excluding cron/ and real secrets)
  const privateTemplateDir = path.resolve(rootDir, 'deploy-directadmin');
  if (fs.existsSync(privateTemplateDir)) {
    const privateZip = path.resolve(rootDir, 'directadmin-private-setup.zip');
    const priv = buildZipArchive(privateTemplateDir, privateZip, (rel) => {
      if (rel === 'cron' || rel.startsWith('cron/')) {
        return true;
      }
      const base = path.posix.basename(rel).toLowerCase();
      return base === 'config.php' || base === '.env' || base.endsWith('.secret') || base.endsWith('.log') || base.endsWith('.lock');
    });
    console.log(
      `[pack-public-html] Packed ${priv.count} files from deploy-directadmin/ into directadmin-private-setup.zip (${(
        priv.bytes / 1024
      ).toFixed(1)} KB)`
    );
  }

  // Package standalone canonical DirectAdmin Cron Jobs bundle
  const cronDir = path.resolve(rootDir, 'deploy-directadmin/cron');
  if (fs.existsSync(cronDir)) {
    const cronZip = path.resolve(rootDir, 'cron-jobs-emam-my.zip');
    const cron = buildZipArchive(cronDir, cronZip, (rel) => {
      const base = path.posix.basename(rel).toLowerCase();
      return base.endsWith('.log') || base.endsWith('.lock') || base.endsWith('.old');
    });
    console.log(
      `[pack-public-html] Packed ${cron.count} files from deploy-directadmin/cron/ into cron-jobs-emam-my.zip (${(
        cron.bytes / 1024
      ).toFixed(1)} KB)`
    );
  }
}

// Run when invoked directly via `node scripts/pack-public-html.mjs`
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  packPublicHtml();
}
