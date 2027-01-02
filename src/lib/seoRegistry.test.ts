import { describe, expect, it } from 'vitest';
import { ACTIVE_ITEMS, CATEGORIES } from '../data/catalog';
import { getServiceEditorialContent } from '../data/serviceSeoContent';
import { VALID_DOSSIER_ID_SET } from '../data/validDossiers';
import { NOT_FOUND_ROUTE, resolveLocationToInternalRoute, toCleanPath } from './router';
import { buildJsonLdGraph } from './seoHead';
import {
  STATIC_SEO_REGISTRY,
  buildDossierSeoEntry,
  findSeoEntryByCleanPath,
  findSeoEntryByInternalRoute,
} from './seoRegistry';

const FORBIDDEN_PUBLIC_LEAKS = /public\/data\/|src\/data\/|\.json\b|\.tsx?\b|\/api\/|client-side|Firebase Firestore/i;

describe('SEO Registry, Clean URL Router & Content Quality', () => {
  it('covers 100% of active catalog items and all 12 categories with unique clean paths and real contentLastMod', () => {
    const cleanPaths = new Set<string>();
    const seoTitles = new Set<string>();

    for (const entry of STATIC_SEO_REGISTRY) {
      expect(entry.cleanPath.startsWith('/')).toBe(true);
      expect(entry.cleanPath.endsWith('/')).toBe(true);
      expect(entry.cleanPath).toBe(entry.cleanPath.toLowerCase());
      expect(entry.cleanPath).not.toContain('#');
      expect(cleanPaths.has(entry.cleanPath)).toBe(false);
      cleanPaths.add(entry.cleanPath);
      expect(entry.contentLastMod).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(entry.publicSourceLabel).not.toMatch(FORBIDDEN_PUBLIC_LEAKS);

      if (entry.indexable) {
        expect(seoTitles.has(entry.seoTitle)).toBe(false);
        seoTitles.add(entry.seoTitle);
        expect(entry.metaDescription.length).toBeGreaterThanOrEqual(70);
        expect(entry.metaDescription.length).toBeLessThanOrEqual(170);
      }
    }

    // Verify all 92 active catalog items exist in registry & have rich jargon-free editorial content
    for (const item of ACTIVE_ITEMS) {
      const found = findSeoEntryByInternalRoute(item.route);
      expect(found, `Missing SEO entry for catalog item ${item.id} (${item.route})`).not.toBeNull();
      expect(found?.indexable).toBe(true);
      const ed = getServiceEditorialContent(found!);
      expect(ed.purpose.length).toBeGreaterThan(25);
      expect(ed.howToUse.length).toBeGreaterThanOrEqual(2);
      expect(ed.credibleSources.length).toBeGreaterThan(15);
      expect(ed.limitations.length).toBeGreaterThan(20);
      const combined = `${ed.purpose} ${ed.howToUse.join(' ')} ${ed.methodOrCriteria} ${ed.credibleSources} ${ed.limitations}`;
      expect(combined, `Technical leak in editorial content for item ${item.id}`).not.toMatch(FORBIDDEN_PUBLIC_LEAKS);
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

  it('preserves query parameters in hash migration & clean routing, and routes invalid dossiers/services to 404', () => {
    expect(toCleanPath('#/tool/1')).toBe('/tools/iraqi-dinar-exchange/');
    expect(toCleanPath('#/community/ziyarat')).toBe('/community/free-carpool/');
    expect(toCleanPath('#/tool/62?from=THR&max=8000000')).toBe('/tools/najaf-flights/?from=THR&max=8000000');
    expect(toCleanPath('#/dossier/01-01-phone-registry-1405')).toBe('/dossiers/01-01-phone-registry-1405/');

    // Legacy hash with embedded query params must preserve query params!
    const legacyHashWithQuery = resolveLocationToInternalRoute('/', '#/tool/1?amount=50000&currency=IQD', '?utm=ref');
    expect(legacyHashWithQuery.internalRoute).toBe('#/tool/1');
    expect(legacyHashWithQuery.canonicalPath).toBe('/tools/iraqi-dinar-exchange/');
    expect(legacyHashWithQuery.canonicalSearch).toContain('amount=50000');
    expect(legacyHashWithQuery.canonicalSearch).toContain('currency=IQD');
    expect(legacyHashWithQuery.canonicalSearch).toContain('utm=ref');
    expect(legacyHashWithQuery.needsCanonicalReplace).toBe(true);

    const legacyStatic = resolveLocationToInternalRoute('/p/services/65.html', '', '?route=najaf-karbala');
    expect(legacyStatic.internalRoute).toBe('#/community/ziyarat');
    expect(legacyStatic.canonicalPath).toBe('/community/free-carpool/');
    expect(legacyStatic.canonicalSearch).toBe('?route=najaf-karbala');

    const cleanDirect = resolveLocationToInternalRoute('/community/free-carpool/', '', '?origin=mehran');
    expect(cleanDirect.internalRoute).toBe('#/community/ziyarat');
    expect(cleanDirect.canonicalSearch).toBe('?origin=mehran');
    expect(cleanDirect.needsCanonicalReplace).toBe(false);

    // Valid dossier resolves cleanly
    expect(VALID_DOSSIER_ID_SET.size).toBe(73);
    const validDossier = resolveLocationToInternalRoute('/dossiers/01-01-phone-registry-1405/');
    expect(validDossier.internalRoute).toBe('#/dossier/01-01-phone-registry-1405');
    expect(validDossier.canonicalPath).toBe('/dossiers/01-01-phone-registry-1405/');

    // Invalid dossiers, invalid legacy IDs, and unknown paths MUST return 404 (zero Soft 404)
    for (const invalidPath of [
      '/this-does-not-exist-404/',
      '/dossiers/does-not-exist-999/',
      '/p/dossiers/does-not-exist-999.html',
      '/p/services/99999.html',
    ]) {
      const r = resolveLocationToInternalRoute(invalidPath);
      expect(r.internalRoute, `Expected 404 for ${invalidPath}`).toBe(NOT_FOUND_ROUTE);
      expect(r.canonicalPath).toBeNull();
    }

    const invalidHashDossier = resolveLocationToInternalRoute('/', '#/dossier/invalid-id-xyz');
    expect(invalidHashDossier.internalRoute).toBe(NOT_FOUND_ROUTE);
    const invalidHashTool = resolveLocationToInternalRoute('/', '#/tool/99999');
    expect(invalidHashTool.internalRoute).toBe(NOT_FOUND_ROUTE);
  });

  it('builds rich, semantically valid Schema.org JSON-LD graphs with image and real dateModified', () => {
    const home = findSeoEntryByCleanPath('/')!;
    const homeLd = buildJsonLdGraph(home);
    expect(homeLd['@context']).toBe('https://schema.org');
    expect(Array.isArray(homeLd['@graph'])).toBe(true);

    const tool = findSeoEntryByCleanPath('/tools/iraqi-dinar-exchange/')!;
    const toolLd = buildJsonLdGraph(tool);
    const serialized = JSON.stringify(toolLd);
    expect(serialized).toContain('WebApplication');
    expect(serialized).toContain('BreadcrumbList');
    expect(serialized).toContain('og-iraqyar.jpg');
    expect(serialized).toContain(tool.contentLastMod);

    const dossier = buildDossierSeoEntry({
      id: '01-01-phone-registry-1405',
      title: 'رجیستری گوشی مسافری ایران ۱۴۰۵',
      summary: 'راهنمای کامل تعرفه و محاسبه رجیستری گوشی مسافری',
      checkedAt: '2026-12-25',
    });
    const dossierLd = buildJsonLdGraph(dossier);
    const dossierStr = JSON.stringify(dossierLd);
    expect(dossierStr).toContain('Article');
    expect(dossierStr).toContain('"dateModified":"2026-12-25"');
    expect(dossierStr).toContain('og-iraqyar.jpg');
    expect(dossierStr).not.toContain('AggregateRating');
  });
});
