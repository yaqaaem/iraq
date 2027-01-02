export interface DossierUnit {
  id: string;
  title: string;
  summary: string;
  file: string;
  filename: string;
  revision: string;
  wave: number;
  category: string;
  routes: string[];
  checkedAt: string;
  confidence: string;
  sizeBytes: number;
  fieldGapIds: string[];
}

export interface DossierIndexFile {
  schemaVersion: string;
  project: string;
  updatedAt: string;
  updatedAtJalali: string;
  preservesLiveRatesJson: boolean;
  unitsCount: number;
  wave1ManifestFile: string;
  wave1SourcesFile: string;
  fieldChecklistFile: string;
  roadmapFile: string;
  units: DossierUnit[];
}

export interface Wave1SourcePortal {
  id: string;
  title: string;
  url: string;
}

export interface Wave1SourcesFile {
  schemaVersion: string;
  wave: number;
  checkedAt: string;
  primaryPortals: Wave1SourcePortal[];
}

import { getOfflineCachedText, putOfflineCachedText } from './offlinePack';

let cachedIndex: DossierIndexFile | null = null;
let cachedSources: Wave1SourcesFile | null = null;
const markdownCache = new Map<string, string>();

export function cleanDossierSummary(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/برچسب اعتماد پرونده\s*:\s*[a-z0-9_+-]+/gi, '')
    .replace(/\b(?:official_plus_cross_checked|official_source_anchored|high_official_anchored|medium_requires_field_check|mixed_requires_field_check|secondary_cross_checked)\b/gi, '')
    .replace(/^\s*[-–·()،:.\s]+/, '')
    .replace(/\s*\(\s*\)\s*/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function normalizeDossierIndex(json: DossierIndexFile): DossierIndexFile {
  return {
    ...json,
    units: json.units.map((u) => ({
      ...u,
      summary: cleanDossierSummary(u.summary || ''),
    })),
  };
}

export async function loadDossiersIndex(bustCache = false): Promise<DossierIndexFile | null> {
  if (!bustCache && cachedIndex) return cachedIndex;
  try {
    const suffix = bustCache ? `?t=${Date.now()}` : '';
    const res = await fetch(`./data/dossiers-index.json${suffix}`, { cache: 'no-cache' });
    if (res.ok) {
      const rawText = await res.text();
      const json = JSON.parse(rawText) as DossierIndexFile;
      if (json && Array.isArray(json.units)) {
        cachedIndex = normalizeDossierIndex(json);
        void putOfflineCachedText('data/dossiers-index.json', rawText);
        return cachedIndex;
      }
    }
  } catch {
    // Offline fallback below
  }
  const offlineRaw = await getOfflineCachedText('data/dossiers-index.json');
  if (offlineRaw) {
    try {
      const json = JSON.parse(offlineRaw) as DossierIndexFile;
      if (json && Array.isArray(json.units)) {
        cachedIndex = normalizeDossierIndex(json);
        return cachedIndex;
      }
    } catch {
      // ignore corrupted offline cache
    }
  }
  return cachedIndex;
}

export async function loadWave1Sources(bustCache = false): Promise<Wave1SourcesFile | null> {
  if (!bustCache && cachedSources) return cachedSources;
  try {
    const suffix = bustCache ? `?t=${Date.now()}` : '';
    const res = await fetch(`./data/wave-1-sources-index.json${suffix}`, { cache: 'no-cache' });
    if (!res.ok) return cachedSources;
    const json = (await res.json()) as Wave1SourcesFile;
    if (json && Array.isArray(json.primaryPortals)) {
      cachedSources = json;
      return json;
    }
    return cachedSources;
  } catch {
    return cachedSources;
  }
}

export async function loadDossierMarkdown(
  relativeFilePath: string,
  bustCache = false
): Promise<string | null> {
  const cleanPath = relativeFilePath.replace(/^\/+/, '');
  if (!cleanPath.startsWith('data/dossiers/')) return null;
  if (!bustCache && markdownCache.has(cleanPath)) {
    return markdownCache.get(cleanPath) ?? null;
  }
  try {
    const suffix = bustCache ? `?t=${Date.now()}` : '';
    const res = await fetch(`./${cleanPath}${suffix}`, { cache: 'no-cache' });
    if (res.ok) {
      const text = await res.text();
      markdownCache.set(cleanPath, text);
      void putOfflineCachedText(cleanPath, text);
      return text;
    }
  } catch {
    // Offline fallback below
  }
  const offlineText = await getOfflineCachedText(cleanPath);
  if (offlineText) {
    markdownCache.set(cleanPath, offlineText);
    return offlineText;
  }
  return null;
}

export function getDossiersForRoute(
  index: DossierIndexFile | null,
  route: string
): DossierUnit[] {
  if (!index || !route) return [];
  return index.units.filter((u) => u.routes.includes(route));
}

export function stripYamlFrontmatter(raw: string): {
  meta: Record<string, string>;
  body: string;
} {
  const normalized = raw.replace(/\r\n/g, '\n');
  if (!normalized.startsWith('---\n')) {
    return { meta: {}, body: normalized };
  }
  const endIdx = normalized.indexOf('\n---\n', 4);
  if (endIdx === -1) {
    return { meta: {}, body: normalized };
  }
  const header = normalized.slice(4, endIdx);
  const body = normalized.slice(endIdx + 5).trim();
  const meta: Record<string, string> = {};
  for (const line of header.split('\n')) {
    const colon = line.indexOf(':');
    if (colon > 0) {
      const key = line.slice(0, colon).trim();
      const val = line
        .slice(colon + 1)
        .trim()
        .replace(/^["']|["']$/g, '');
      if (key && val) meta[key] = val;
    }
  }
  return { meta, body };
}
