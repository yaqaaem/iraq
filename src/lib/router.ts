import { isValidDossierId } from '../data/validDossiers';
import {
  findSeoEntryByCleanPath,
  findSeoEntryByInternalRoute,
  normalizePathname,
  STATIC_SEO_REGISTRY,
  type SeoRouteEntry,
} from './seoRegistry';

export const NOT_FOUND_ROUTE = '#/404';

/**
 * Merges query parameters from browser search (`?a=1`) and optional legacy hash query (`#/tool/1?b=2`)
 * without dropping useful application params during hash-to-clean-URL migration.
 */
export function mergeQueryStrings(locationSearch: string, hashQuery: string): string {
  const params = new URLSearchParams();
  const addFrom = (raw: string) => {
    const clean = raw.replace(/^\?/, '').trim();
    if (!clean) return;
    const parsed = new URLSearchParams(clean);
    parsed.forEach((value, key) => {
      params.set(key, value);
    });
  };
  addFrom(locationSearch);
  addFrom(hashQuery);
  const serialized = params.toString();
  return serialized ? `?${serialized}` : '';
}

/**
 * Converts any internal hash route (e.g. '#/tool/1?amount=50000', '#/community/ziyarat', '#/dossier/01-01-phone-registry-1405')
 * OR an already-clean pathname into its canonical clean pathname with trailing slash while preserving query strings.
 */
export function toCleanPath(routeOrPath: string): string {
  const raw = (routeOrPath || '').trim();
  if (!raw || raw === '#' || raw === '#/' || raw === '/') return '/';

  if (raw.startsWith('#/')) {
    const queryIdx = raw.indexOf('?');
    const hashOnly = queryIdx >= 0 ? raw.slice(0, queryIdx) : raw;
    const query = queryIdx >= 0 ? raw.slice(queryIdx) : '';

    // Special legacy alias: #/guide/26 maps to item 26 (#/tool/26)
    if (hashOnly === '#/guide/26') {
      return `/tools/rental-handover-checklist/${query}`;
    }

    const entry = findSeoEntryByInternalRoute(hashOnly);
    if (entry) {
      return `${entry.cleanPath}${query}`;
    }
    const dossierMatch = hashOnly.match(/^#\/dossier\/([a-zA-Z0-9_-]+)$/);
    if (dossierMatch && isValidDossierId(dossierMatch[1])) {
      return `/dossiers/${dossierMatch[1].toLowerCase()}/${query}`;
    }
    return '/404/';
  }

  // Already a pathname
  const queryIdx = raw.indexOf('?');
  const pathPart = queryIdx >= 0 ? raw.slice(0, queryIdx) : raw;
  const queryPart = queryIdx >= 0 ? raw.slice(queryIdx) : '';
  const norm = normalizePathname(pathPart);
  return `${norm}${queryPart}`;
}

/**
 * Resolves a browser pathname + optional legacy hash + search query into the internal React route token.
 * - Preserves query parameters from both `search` and legacy `#/route?query`
 * - Rejects unknown paths AND unknown dossier/service IDs directly to '#/404' (zero Soft 404).
 */
export function resolveLocationToInternalRoute(
  pathname: string,
  hash: string = '',
  search: string = ''
): {
  internalRoute: string;
  canonicalPath: string | null;
  canonicalSearch: string;
  needsCanonicalReplace: boolean;
} {
  const cleanHash = (hash || '').trim();

  // 1. Legacy Hash URL migration (e.g., /#/tool/1?amount=50000, /#/community/ziyarat, /#/dossier/...)
  if (cleanHash.startsWith('#/') && cleanHash !== '#/') {
    const qIdx = cleanHash.indexOf('?');
    const hashNoQuery = qIdx >= 0 ? cleanHash.slice(0, qIdx) : cleanHash;
    const hashQuery = qIdx >= 0 ? cleanHash.slice(qIdx) : '';
    const mergedSearch = mergeQueryStrings(search, hashQuery);

    if (hashNoQuery === '#/guide/26') {
      return {
        internalRoute: '#/tool/26',
        canonicalPath: '/tools/rental-handover-checklist/',
        canonicalSearch: mergedSearch,
        needsCanonicalReplace: true,
      };
    }

    const entry = findSeoEntryByInternalRoute(hashNoQuery);
    if (entry) {
      return {
        internalRoute: entry.legacyHash,
        canonicalPath: entry.cleanPath,
        canonicalSearch: mergedSearch,
        needsCanonicalReplace: true,
      };
    }

    const dossierMatch = hashNoQuery.match(/^#\/dossier\/([a-zA-Z0-9_-]+)$/);
    if (dossierMatch && isValidDossierId(dossierMatch[1])) {
      const id = dossierMatch[1].toLowerCase();
      return {
        internalRoute: `#/dossier/${id}`,
        canonicalPath: `/dossiers/${id}/`,
        canonicalSearch: mergedSearch,
        needsCanonicalReplace: true,
      };
    }

    return {
      internalRoute: NOT_FOUND_ROUTE,
      canonicalPath: null,
      canonicalSearch: mergedSearch,
      needsCanonicalReplace: false,
    };
  }

  // 2. Clean Pathname routing
  const qIdx = (pathname || '/').indexOf('?');
  const rawPath = qIdx >= 0 ? pathname.slice(0, qIdx) : pathname || '/';
  const inlineSearch = qIdx >= 0 ? pathname.slice(qIdx) : '';
  const mergedSearch = mergeQueryStrings(search, inlineSearch);

  if (rawPath === '/' || rawPath === '/index.html') {
    return {
      internalRoute: '#/',
      canonicalPath: '/',
      canonicalSearch: mergedSearch,
      needsCanonicalReplace: rawPath === '/index.html' || cleanHash === '#/',
    };
  }

  // Legacy /p/services/{id}.html or /p/dossiers/{id}.html client fallback (server also sends 301)
  const legacyService = rawPath.match(/^\/p\/services\/(\d+)\.html$/i);
  if (legacyService) {
    const id = Number(legacyService[1]);
    const entry = STATIC_SEO_REGISTRY.find((e) => e.catalogId === id);
    if (entry) {
      return {
        internalRoute: entry.legacyHash,
        canonicalPath: entry.cleanPath,
        canonicalSearch: mergedSearch,
        needsCanonicalReplace: true,
      };
    }
    return {
      internalRoute: NOT_FOUND_ROUTE,
      canonicalPath: null,
      canonicalSearch: mergedSearch,
      needsCanonicalReplace: false,
    };
  }

  const legacyDossier = rawPath.match(/^\/p\/dossiers\/([a-zA-Z0-9_-]+)\.html$/i);
  if (legacyDossier) {
    const id = legacyDossier[1].toLowerCase();
    if (isValidDossierId(id)) {
      return {
        internalRoute: `#/dossier/${id}`,
        canonicalPath: `/dossiers/${id}/`,
        canonicalSearch: mergedSearch,
        needsCanonicalReplace: true,
      };
    }
    return {
      internalRoute: NOT_FOUND_ROUTE,
      canonicalPath: null,
      canonicalSearch: mergedSearch,
      needsCanonicalReplace: false,
    };
  }

  const norm = normalizePathname(rawPath);
  const entry: SeoRouteEntry | null = findSeoEntryByCleanPath(norm);
  if (entry) {
    const needsCanonicalReplace = rawPath !== entry.cleanPath || cleanHash === '#/';
    return {
      internalRoute: entry.legacyHash,
      canonicalPath: entry.cleanPath,
      canonicalSearch: mergedSearch,
      needsCanonicalReplace,
    };
  }

  return {
    internalRoute: NOT_FOUND_ROUTE,
    canonicalPath: null,
    canonicalSearch: mergedSearch,
    needsCanonicalReplace: false,
  };
}
