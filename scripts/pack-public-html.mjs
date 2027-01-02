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

function isExcludedFromPublicZip(normalizedRel) {
  // CRITICAL UPGRADE PROTECTION (v5.0.1):
  // Never ship live data/rates.json inside public_html.zip so extracting an upgrade
  // on DirectAdmin NEVER overwrites the server's live Cron-updated rates.json!
  // Fresh installations automatically fall back to data/rates.seed.json until first Cron run.
  if (normalizedRel === 'data/rates.json') {
    return true;
  }
  if (normalizedRel === 'assets/aistudio' || normalizedRel.startsWith('assets/aistudio/')) {
    return true;
  }
  if (normalizedRel === 'api/_private' || normalizedRel.startsWith('api/_private/')) {
    return true;
  }
  // Never ship runtime cache/rate-limit/sqlite files inside public_html.zip
  if (
    normalizedRel.startsWith('api/storage/') &&
    normalizedRel !== 'api/storage/.htaccess' &&
    normalizedRel !== 'api/storage/index.php'
  ) {
    return true;
  }
  const baseName = path.posix.basename(normalizedRel).toLowerCase();
  if (
    baseName === 'config.php' ||
    baseName === '.env' ||
    baseName.startsWith('.env.') ||
    baseName.endsWith('.sqlite') ||
    baseName.endsWith('.sqlite3') ||
    baseName.endsWith('.lock') ||
    baseName.endsWith('.log') ||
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
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      entries.push(...collectFiles(full, rel, excludeFn));
    } else if (stat.isFile()) {
      entries.push({ full, rel: normalizedRel, stat });
    }
  }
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
  let offset = 0;

  for (const file of files) {
    const raw = fs.readFileSync(file.full);
    const compressed = zlib.deflateRawSync(raw, { level: 9 });
    const nameBuf = Buffer.from(file.rel, 'utf-8');
    const fileCrc = crc32(raw);
    const { dosTime, dosDate } = toDosTimeDate(file.stat.mtime);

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
  return { count: files.length, bytes: zipBuffer.length };
}

export function packPublicHtml(rootDir = process.cwd()) {
  const targetDist = path.resolve(rootDir, 'dist');
  const targetZip = path.resolve(rootDir, 'public_html.zip');

  if (!fs.existsSync(targetDist)) {
    throw new Error('[pack-public-html] dist/ directory not found. Run vite build first.');
  }

  const pub = buildZipArchive(targetDist, targetZip, isExcludedFromPublicZip);
  console.log(
    `[pack-public-html] Packed ${pub.count} files from dist/ into public_html.zip (${(
      pub.bytes /
      1024 /
      1024
    ).toFixed(2)} MB) [data/rates.json excluded to protect live rates]`
  );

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
