import { describe, expect, it } from 'vitest';
import { ACTIVE_ITEMS, CATEGORIES } from '../data/catalog';
import { NOT_FOUND_ROUTE, resolveLocationToInternalRoute, toCleanPath } from './router';
import { buildJsonLdGraph } from './seoHead';
import {
  STATIC_SEO_REGISTRY,
  buildDossierSeoEntry,
  findSeoEntryByCleanPath,
  findSeoEntryByInternalRoute,
} from './seoRegistry';

describe('SEO Registry & Clean URL Router', () => {
  it('covers 100% of active catalog items and all 12 categories with unique clean paths', () => {
    const cleanPaths = new Set<string>();
    const seoTitles = new Set<string>();

    for (const entry of STATIC_SEO_REGISTRY) {
      expect(entry.cleanPath.startsWith('/')).toBe(true);
      expect(entry.cleanPath.endsWith('/')).toBe(true);
      expect(entry.cleanPath).toBe(entry.cleanPath.toLowerCase());
      expect(entry.cleanPath).not.toContain('#');
      expect(cleanPaths.has(entry.cleanPath)).toBe(false);
      cleanPaths.add(entry.cleanPath);

      if (entry.indexable) {
        expect(seoTitles.has(entry.seoTitle)).toBe(false);
        seoTitles.add(entry.seoTitle);
        expect(entry.metaDescription.length).toBeGreaterThanOrEqual(70);
        expect(entry.metaDescription.length).toBeLessThanOrEqual(170);
      }
    }

    // Verify all 92 active catalog items exist in registry
    for (const item of ACTIVE_ITEMS) {
      const found = findSeoEntryByInternalRoute(item.route);
      expect(found, `Missing SEO entry for catalog item ${item.id} (${item.route})`).not.toBeNull();
      expect(found?.indexable).toBe(true);
    }

    // Verify all 12 categories exist in registry
    for (const cat of CATEGORIES) {
      const found = findSeoEntryByInternalRoute(`#/category/${cat.id}`);
      expect(found, `Missing SEO entry for category ${cat.id}`).not.toBeNull();
      expect(found?.indexable).toBe(true);
    }
  });

  it('keeps private and admin routes strictly noindex and excluded from sitemaps', () => {
    const privatePaths = ['/admin/', '/vault/', '/bookmarks/', '/settings/', '/feedback/'];
    for (const p of privatePaths) {
      const entry = findSeoEntryByCleanPath(p);
      expect(entry).not.toBeNull();
      expect(entry?.indexable).toBe(false);
      expect(entry?.robots.startsWith('noindex')).toBe(true);
      expect(entry?.sitemapGroup).toBe('none');
    }
  });

  it('migrates legacy hash routes and /p/* paths cleanly and returns 404 for unknown paths', () => {
    expect(toCleanPath('#/tool/1')).toBe('/tools/iraqi-dinar-exchange/');
    expect(toCleanPath('#/community/ziyarat')).toBe('/community/free-carpool/');
    expect(toCleanPath('#/tool/62?from=THR')).toBe('/tools/najaf-flights/?from=THR');
    expect(toCleanPath('#/dossier/01-01-phone-registry-1405')).toBe('/dossiers/01-01-phone-registry-1405/');

    const legacyHash = resolveLocationToInternalRoute('/', '#/tool/1');
    expect(legacyHash.internalRoute).toBe('#/tool/1');
    expect(legacyHash.canonicalPath).toBe('/tools/iraqi-dinar-exchange/');
    expect(legacyHash.needsCanonicalReplace).toBe(true);

    const legacyStatic = resolveLocationToInternalRoute('/p/services/65.html');
    expect(legacyStatic.internalRoute).toBe('#/community/ziyarat');
    expect(legacyStatic.canonicalPath).toBe('/community/free-carpool/');

    const cleanDirect = resolveLocationToInternalRoute('/community/free-carpool/');
    expect(cleanDirect.internalRoute).toBe('#/community/ziyarat');
    expect(cleanDirect.needsCanonicalReplace).toBe(false);

    const unknown = resolveLocationToInternalRoute('/this-does-not-exist-404/');
    expect(unknown.internalRoute).toBe(NOT_FOUND_ROUTE);
    expect(unknown.canonicalPath).toBeNull();
  });

  it('builds valid Schema.org JSON-LD graphs for tools, home, and dossiers', () => {
    const home = findSeoEntryByCleanPath('/')!;
    const homeLd = buildJsonLdGraph(home);
    expect(homeLd['@context']).toBe('https://schema.org');
    expect(Array.isArray(homeLd['@graph'])).toBe(true);

    const tool = findSeoEntryByCleanPath('/tools/iraqi-dinar-exchange/')!;
    const toolLd = buildJsonLdGraph(tool, '2027-01-02');
    const serialized = JSON.stringify(toolLd);
    expect(serialized).toContain('WebApplication');
    expect(serialized).toContain('BreadcrumbList');
    expect(serialized).toContain('https://emam.my/tools/iraqi-dinar-exchange/');

    const dossier = buildDossierSeoEntry({
      id: '01-01-phone-registry-1405',
      title: 'رجیستری گوشی مسافری ایران ۱۴۰۵',
      summary: 'راهنمای کامل تعرفه و محاسبه رجیستری گوشی مسافری',
    });
    const dossierLd = buildJsonLdGraph(dossier, '2026-12-25');
    expect(JSON.stringify(dossierLd)).toContain('Article');
    expect(JSON.stringify(dossierLd)).toContain('https://emam.my/dossiers/01-01-phone-registry-1405/');
  });
});
