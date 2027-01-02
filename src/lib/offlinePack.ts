/**
 * Zero-Signal Offline Pilgrim / Border Pack (IraqYar v7.0)
 * Downloads and persists all 73 dossier markdown files + core JSON datasets
 * into IndexedDB so travelers at border crossings or without signal retain
 * complete offline access to guides, phrases, USSD codes, and prayer times.
 */

import buildMeta from '../build-meta.json';

const OFFLINE_DB_NAME = 'iraqyar_offline_v7';
const STORE_FILES = 'files';
const STORE_META = 'meta';
const META_KEY = 'pack_status';

export interface OfflinePackStatus {
  installedAt: string | null;
  dossierCount: number;
  dataFileCount: number;
  totalBytes: number;
  version: string;
}

const CORE_DATA_PATHS = [
  'data/site.json',
  'data/rates.seed.json',
  'data/registry-rules.json',
  'data/holidays.json',
  'data/lunar-overrides.json',
  'data/countdowns.json',
  'data/prayer-cities.json',
  'data/notices.json',
  'data/schools-iraq.json',
  'data/seminaries-and-libraries.json',
  'data/missions-iraq.json',
  'data/healthcare.json',
  'data/guides-admin.json',
  'data/official-links.json',
  'data/borders-routes.json',
  'data/emergency-contacts.json',
  'data/telecom-ussd.json',
  'data/glossary-phrases.json',
  'data/fiqh-units.json',
  'data/templates.json',
  'data/dossiers-index.json',
];

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(OFFLINE_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_FILES)) {
        db.createObjectStore(STORE_FILES);
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getOfflineCachedText(relPath: string): Promise<string | null> {
  if (typeof indexedDB === 'undefined') return null;
  try {
    const db = await openOfflineDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_FILES, 'readonly');
      const req = tx.objectStore(STORE_FILES).get(relPath);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function putOfflineCachedText(relPath: string, text: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_FILES, 'readwrite');
      tx.objectStore(STORE_FILES).put(text, relPath);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // non-fatal
  }
}

export async function getOfflinePackStatus(): Promise<OfflinePackStatus | null> {
  if (typeof indexedDB === 'undefined') return null;
  try {
    const db = await openOfflineDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).get(META_KEY);
      req.onsuccess = () => resolve((req.result as OfflinePackStatus) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function clearOfflinePack(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_FILES, STORE_META], 'readwrite');
    tx.objectStore(STORE_FILES).clear();
    tx.objectStore(STORE_META).delete(META_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function downloadFullOfflinePack(
  onProgress?: (done: number, total: number, currentLabel: string) => void
): Promise<OfflinePackStatus> {
  const rawBase = import.meta.env.BASE_URL || '/';
  const base = rawBase.startsWith('/') ? rawBase : '/';
  const fetchText = async (rel: string): Promise<string | null> => {
    try {
      const res = await fetch(`${base}${rel.replace(/^\/+/, '')}`, { cache: 'no-cache' });
      if (!res.ok) return null;
      return await res.text();
    } catch {
      return null;
    }
  };

  // 1. Load dossiers index to discover all 73 dossier markdown paths
  const indexText = await fetchText('data/dossiers-index.json');
  let dossierFiles: string[] = [];
  if (indexText) {
    try {
      const parsed = JSON.parse(indexText) as { units?: Array<{ file?: string }> };
      dossierFiles = (parsed.units ?? [])
        .map((u) => u.file)
        .filter((f): f is string => typeof f === 'string' && f.startsWith('data/dossiers/'));
    } catch {
      dossierFiles = [];
    }
  }

  const allPaths = Array.from(new Set([...CORE_DATA_PATHS, ...dossierFiles]));
  const total = allPaths.length;
  let done = 0;
  let totalBytes = 0;
  let dossierCount = 0;
  let dataFileCount = 0;

  // Fetch in small batches of 6 so mobile connections stay responsive
  const batchSize = 6;
  for (let i = 0; i < allPaths.length; i += batchSize) {
    const slice = allPaths.slice(i, i + batchSize);
    await Promise.all(
      slice.map(async (rel) => {
        const txt = rel === 'data/dossiers-index.json' && indexText ? indexText : await fetchText(rel);
        if (txt !== null) {
          await putOfflineCachedText(rel, txt);
          totalBytes += new TextEncoder().encode(txt).length;
          if (rel.startsWith('data/dossiers/')) dossierCount++;
          else dataFileCount++;
        }
        done++;
        onProgress?.(done, total, rel);
      })
    );
  }

  const status: OfflinePackStatus = {
    installedAt: new Date().toISOString(),
    dossierCount,
    dataFileCount,
    totalBytes,
    version: buildMeta.version,
  };

  const db = await openOfflineDb();
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_META, 'readwrite');
    tx.objectStore(STORE_META).put(status, META_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });

  return status;
}
