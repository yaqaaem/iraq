import {
  findSeoEntryByCleanPath,
  findSeoEntryByInternalRoute,
  normalizePathname,
  STATIC_SEO_REGISTRY,
  type SeoRouteEntry,
} from './seoRegistry';

export const NOT_FOUND_ROUTE = '#/404';

/**
 * Converts any internal hash route (e.g. '#/tool/1', '#/community/ziyarat', '#/dossier/u01')
 * OR an already-clean pathname into its canonical clean pathname with trailing slash.
 */
export function toCleanPath(routeOrPath: string): string {
  const raw = (routeOrPath || '').trim();
  if (!raw || raw === '#' || raw === '#/' || raw === '/') return '/';

  if (raw.startsWith('#/')) {
    const hashOnly = raw.split('?')[0];
    const queryIdx = raw.indexOf('?');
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
    if (dossierMatch) {
      return `/dossiers/${dossierMatch[1].toLowerCase()}/${query}`;
    }
    return '/';
  }

  // Already a pathname
  const [pathPart, queryPart] = raw.split('?');
  const norm = normalizePathname(pathPart);
  return queryPart ? `${norm}?${queryPart}` : norm;
}

/**
 * Resolves a browser pathname + optional legacy hash into the internal React route token.
 * Unknown paths explicitly return '#/404' (never silently falling back to Home as Soft 404).
 */
export function resolveLocationToInternalRoute(
  pathname: string,
  hash: string = ''
): { internalRoute: string; canonicalPath: string | null; needsCanonicalReplace: boolean } {
  const cleanHash = (hash || '').trim();

  // 1. Legacy Hash URL migration (e.g., /#/tool/1, /#/community/ziyarat, /#/dossier/...)
  if (cleanHash.startsWith('#/') && cleanHash !== '#/') {
    const hashNoQuery = cleanHash.split('?')[0];
    if (hashNoQuery === '#/guide/26') {
      return {
        internalRoute: '#/tool/26',
        canonicalPath: '/tools/rental-handover-checklist/',
        needsCanonicalReplace: true,
      };
    }
    const entry = findSeoEntryByInternalRoute(hashNoQuery);
    if (entry) {
      return {
        internalRoute: entry.legacyHash,
        canonicalPath: entry.cleanPath,
        needsCanonicalReplace: true,
      };
    }
    const dossierMatch = hashNoQuery.match(/^#\/dossier\/([a-zA-Z0-9_-]+)$/);
    if (dossierMatch) {
      const id = dossierMatch[1];
      return {
        internalRoute: `#/dossier/${id}`,
        canonicalPath: `/dossiers/${id.toLowerCase()}/`,
        needsCanonicalReplace: true,
      };
    }
    return {
      internalRoute: NOT_FOUND_ROUTE,
      canonicalPath: null,
      needsCanonicalReplace: false,
    };
  }

  // 2. Clean Pathname routing
  const rawPath = (pathname || '/').split('?')[0];
  if (rawPath === '/' || rawPath === '/index.html') {
    return {
      internalRoute: '#/',
      canonicalPath: '/',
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
        needsCanonicalReplace: true,
      };
    }
  }
  const legacyDossier = rawPath.match(/^\/p\/dossiers\/([a-zA-Z0-9_-]+)\.html$/i);
  if (legacyDossier) {
    const id = legacyDossier[1];
    return {
      internalRoute: `#/dossier/${id}`,
      canonicalPath: `/dossiers/${id.toLowerCase()}/`,
      needsCanonicalReplace: true,
    };
  }

  const norm = normalizePathname(rawPath);
  const entry: SeoRouteEntry | null = findSeoEntryByCleanPath(norm);
  if (entry) {
    const needsCanonicalReplace = rawPath !== entry.cleanPath || cleanHash === '#/';
    return {
      internalRoute: entry.legacyHash,
      canonicalPath: entry.cleanPath,
      needsCanonicalReplace,
    };
  }

  return {
    internalRoute: NOT_FOUND_ROUTE,
    canonicalPath: null,
    needsCanonicalReplace: false,
  };
}
