import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { isValidDossierId, VALID_DOSSIER_DATES } from '../src/data/validDossiers';
import {
  buildDossierSeoEntry,
  getCanonicalUrl,
  SITE_ORIGIN,
  STATIC_SEO_REGISTRY,
  type SeoRouteEntry,
} from '../src/lib/seoRegistry';

interface CheckFailure {
  level: 'critical' | 'warning';
  code: string;
  target: string;
  message: string;
}

const failures: CheckFailure[] = [];

function addError(code: string, target: string, message: string) {
  failures.push({ level: 'critical', code, target, message });
}

function addWarning(code: string, target: string, message: string) {
  failures.push({ level: 'warning', code, target, message });
}

function extractTag(html: string, regex: RegExp): string | null {
  const m = html.match(regex);
  return m ? m[1].trim() : null;
}

function stripHtmlText(html: string): string {
  const rootMatch = html.match(/<div\s+id=["']root["']>([\s\S]*?)<\/div>\s*<script/i);
  const target = rootMatch ? rootMatch[1] : html;
  return target
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractInternalLinks(html: string): string[] {
  const links: string[] = [];
  const re = /<a\s+[^>]*href=["'](\/[^"'#?]*)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    links.push(m[1]);
  }
  return links;
}

const TECHNICAL_LEAK_REGEX = /public\/data\/|src\/data\/|\.json\b|\.tsx?\b|\/api\/|client-side|Firebase Firestore/i;

/**
 * Deep Semantic Schema.org validator (beyond JSON.parse syntax check).
 */
function validateSchemaGraph(
  parsed: Record<string, unknown>,
  entry: SeoRouteEntry,
  validPathSet: Set<string>
): boolean {
  const target = entry.cleanPath;
  const expectedCanonical = getCanonicalUrl(entry.cleanPath);

  if (parsed['@context'] !== 'https://schema.org' || !Array.isArray(parsed['@graph']) || parsed['@graph'].length === 0) {
    addError('SCHEMA_BAD_ROOT', target, 'JSON-LD missing @context="https://schema.org" or non-empty @graph');
    return false;
  }

  const graph = parsed['@graph'] as Array<Record<string, unknown>>;
  const ids = new Set<string>();
  let ok = true;

  for (const node of graph) {
    const type = String(node['@type'] || '');
    const id = String(node['@id'] || '');
    if (!type) {
      addError('SCHEMA_MISSING_TYPE', target, 'JSON-LD node missing @type');
      ok = false;
      continue;
    }
    if (!id) {
      addError('SCHEMA_MISSING_ID', target, `JSON-LD ${type} missing @id`);
      ok = false;
    } else if (ids.has(id)) {
      addError('SCHEMA_DUP_ID', target, `Duplicate @id in @graph: ${id}`);
      ok = false;
    } else {
      ids.add(id);
    }

    // Strictly prohibit fake ratings / fabricated reviews
    if ('aggregateRating' in node || 'review' in node || type === 'AggregateRating' || type === 'Review') {
      addError('SCHEMA_FAKE_RATING', target, 'Fabricated AggregateRating or Review schema is strictly forbidden');
      ok = false;
    }

    if (type === 'Organization') {
      const logo = node.logo as Record<string, unknown> | undefined;
      if (!node.name || !String(node.url || '').startsWith(SITE_ORIGIN) || !String(logo?.url || '').startsWith(SITE_ORIGIN)) {
        addError('SCHEMA_ORG_INVALID', target, 'Organization node missing name, canonical url, or ImageObject logo.url');
        ok = false;
      }
    }

    if (type === 'WebSite') {
      if (!node.name || node.url !== `${SITE_ORIGIN}/` || !node.publisher) {
        addError('SCHEMA_WEBSITE_INVALID', target, 'WebSite node missing name, canonical root url, or publisher');
        ok = false;
      }
    }

    if (type === 'WebApplication' || type === 'SoftwareApplication') {
      const offers = node.offers as Record<string, unknown> | undefined;
      if (
        !node.name ||
        node.url !== expectedCanonical ||
        !node.applicationCategory ||
        !node.operatingSystem ||
        !offers ||
        offers['@type'] !== 'Offer' ||
        offers.price !== '0'
      ) {
        addError('SCHEMA_WEBAPP_INVALID', target, `${type} missing required name, canonical url, category, OS, or free Offer`);
        ok = false;
      }
    }

    if (type === 'Article') {
      const author = node.author as Record<string, unknown> | undefined;
      const pub = node.publisher as Record<string, unknown> | undefined;
      const img = node.image as Record<string, unknown> | undefined;
      const mainEntity = node.mainEntityOfPage as Record<string, unknown> | string | undefined;
      const mainEntityId = typeof mainEntity === 'string' ? mainEntity : String(mainEntity?.['@id'] || '');
      const dateMod = String(node.dateModified || '');
      if (
        !node.headline ||
        !node.description ||
        !author?.name ||
        !pub?.name ||
        !String(img?.url || '').startsWith(SITE_ORIGIN) ||
        mainEntityId !== expectedCanonical ||
        !/^\d{4}-\d{2}-\d{2}$/.test(dateMod)
      ) {
        addError(
          'SCHEMA_ARTICLE_INVALID',
          target,
          'Article missing required headline, description, author, publisher, image, mainEntityOfPage, or ISO dateModified'
        );
        ok = false;
      }
    }

    if (type === 'BreadcrumbList') {
      const items = node.itemListElement as Array<Record<string, unknown>> | undefined;
      if (!Array.isArray(items) || items.length < 2) {
        addError('SCHEMA_BREADCRUMB_EMPTY', target, 'BreadcrumbList must contain at least 2 ListItems');
        ok = false;
      } else {
        items.forEach((li, idx) => {
          const itemUrl = String(li.item || '');
          const relPath = itemUrl.startsWith(SITE_ORIGIN) ? itemUrl.slice(SITE_ORIGIN.length) : '';
          if (
            li['@type'] !== 'ListItem' ||
            li.position !== idx + 1 ||
            !li.name ||
            !itemUrl.startsWith(SITE_ORIGIN) ||
            !validPathSet.has(relPath)
          ) {
            addError(
              'SCHEMA_BREADCRUMB_ITEM_INVALID',
              target,
              `Invalid BreadcrumbList item at position ${idx + 1}: ${itemUrl}`
            );
            ok = false;
          }
        });
      }
    }
  }

  // Verify primary expected schema type exists in @graph
  const expectedPrimary = entry.kind === 'home' ? 'WebSite' : entry.schemaType;
  if (!graph.some((n) => n['@type'] === expectedPrimary)) {
    addError('SCHEMA_MISSING_PRIMARY', target, `Expected primary @type "${expectedPrimary}" in @graph`);
    ok = false;
  }

  return ok;
}

/**
 * Starts an ephemeral local HTTP server serving dist/ with exact production routing rules
 * (301 legacy redirects, trailing slash 301, X-Robots-Tag on private routes, true HTTP 404)
 * so seo:check verifies real HTTP responses in addition to static file audits.
 */
function startEphemeralAuditServer(
  distDir: string
): Promise<{ server: http.Server; baseUrl: string }> {
  const serviceById = new Map<number, string>();
  for (const e of STATIC_SEO_REGISTRY) {
    if (e.catalogId !== undefined) serviceById.set(e.catalogId, e.cleanPath);
  }

  const mimeFor = (file: string): string => {
    const ext = path.extname(file).toLowerCase();
    if (ext === '.html') return 'text/html; charset=utf-8';
    if (ext === '.xml') return 'application/xml; charset=utf-8';
    if (ext === '.txt') return 'text/plain; charset=utf-8';
    if (ext === '.js') return 'application/javascript; charset=utf-8';
    if (ext === '.css') return 'text/css; charset=utf-8';
    if (ext === '.json' || ext === '.webmanifest') return 'application/json; charset=utf-8';
    if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
    if (ext === '.png') return 'image/png';
    if (ext === '.svg') return 'image/svg+xml';
    return 'application/octet-stream';
  };

  const server = http.createServer((req, res) => {
    const rawUrl = req.url || '/';
    const qIdx = rawUrl.indexOf('?');
    const reqPath = qIdx >= 0 ? rawUrl.slice(0, qIdx) : rawUrl;
    const qs = qIdx >= 0 ? rawUrl.slice(qIdx) : '';

    if (/^\/(admin|vault|bookmarks|settings)(\/|$)/i.test(reqPath)) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    }

    // Legacy /p/* 301s
    if (/^\/p\/dossiers\/?$/i.test(reqPath)) {
      res.writeHead(301, { Location: `/dossiers/${qs}` });
      res.end();
      return;
    }
    const legacyDossier = reqPath.match(/^\/p\/dossiers\/([a-zA-Z0-9_-]+)\.html$/i);
    if (legacyDossier) {
      const id = legacyDossier[1].toLowerCase();
      if (isValidDossierId(id)) {
        res.writeHead(301, { Location: `/dossiers/${id}/${qs}` });
        res.end();
        return;
      }
      const p404 = path.join(distDir, '404.html');
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(fs.existsSync(p404) ? fs.readFileSync(p404) : '404');
      return;
    }
    const legacyService = reqPath.match(/^\/p\/services\/(\d+)\.html$/i);
    if (legacyService) {
      const target = serviceById.get(Number(legacyService[1]));
      if (target) {
        res.writeHead(301, { Location: `${target}${qs}` });
        res.end();
        return;
      }
      const p404 = path.join(distDir, '404.html');
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(fs.existsSync(p404) ? fs.readFileSync(p404) : '404');
      return;
    }

    // Direct file or clean directory index.html
    const safeRel = reqPath.replace(/^\/+/, '');
    const directFile = path.join(distDir, safeRel);
    if (safeRel && fs.existsSync(directFile) && fs.statSync(directFile).isFile()) {
      res.writeHead(200, { 'Content-Type': mimeFor(directFile) });
      res.end(fs.readFileSync(directFile));
      return;
    }

    if (reqPath.length > 1 && !reqPath.endsWith('/') && fs.existsSync(path.join(distDir, safeRel, 'index.html'))) {
      res.writeHead(301, { Location: `${reqPath}/${qs}` });
      res.end();
      return;
    }

    const dirIndex = reqPath === '/' ? path.join(distDir, 'index.html') : path.join(distDir, safeRel, 'index.html');
    if (fs.existsSync(dirIndex) && fs.statSync(dirIndex).isFile()) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(fs.readFileSync(dirIndex));
      return;
    }

    const p404 = path.join(distDir, '404.html');
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(fs.existsSync(p404) ? fs.readFileSync(p404) : '404');
  });

  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        reject(new Error('Failed to bind ephemeral audit port'));
        return;
      }
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function runSeoCheck(rootDir = process.cwd()) {
  const distDir = path.resolve(rootDir, 'dist');
  if (!fs.existsSync(distDir)) {
    throw new Error('dist/ not found. Run npm run build first.');
  }

  // 1. Load complete expected registry & verify validDossiers.ts sync
  const dossiersIndexPath = path.resolve(rootDir, 'public/data/dossiers-index.json');
  const dossiersRaw = JSON.parse(fs.readFileSync(dossiersIndexPath, 'utf-8'));
  const dossiers = Array.isArray(dossiersRaw.units) ? dossiersRaw.units : [];

  for (const d of dossiers) {
    const id = String(d.id || '').toLowerCase();
    if (!isValidDossierId(id)) {
      addError('DOSSIER_REGISTRY_DESYNC', id, `Dossier ${id} exists in dossiers-index.json but missing from validDossiers.ts`);
    } else if (d.checkedAt && VALID_DOSSIER_DATES[id] !== d.checkedAt) {
      addError('DOSSIER_DATE_DESYNC', id, `Date mismatch for ${id}: validDossiers=${VALID_DOSSIER_DATES[id]}, index=${d.checkedAt}`);
    }
  }
  if (Object.keys(VALID_DOSSIER_DATES).length !== dossiers.length) {
    addError(
      'DOSSIER_COUNT_DESYNC',
      'validDossiers.ts',
      `validDossiers count (${Object.keys(VALID_DOSSIER_DATES).length}) !== dossiers-index.json (${dossiers.length})`
    );
  }

  const allEntries: SeoRouteEntry[] = [
    ...STATIC_SEO_REGISTRY,
    ...dossiers.map((d: Record<string, string>) => buildDossierSeoEntry(d)),
  ];

  const indexableEntries = allEntries.filter((e) => e.indexable);
  const noindexEntries = allEntries.filter((e) => !e.indexable);
  const validPathSet = new Set(allEntries.map((e) => e.cleanPath));

  const seenTitles = new Map<string, string>();
  const seenDescs = new Map<string, string>();
  const seenCanonicals = new Map<string, string>();

  let checkedHtmlFiles = 0;
  let brokenInternalLinks = 0;
  let jsonLdSemanticValidCount = 0;

  // 2. Validate every prerendered HTML page in dist/
  for (const entry of allEntries) {
    const filePath =
      entry.cleanPath === '/'
        ? path.join(distDir, 'index.html')
        : path.join(distDir, entry.cleanPath.replace(/^\/|\/$/g, ''), 'index.html');

    if (!fs.existsSync(filePath)) {
      addError('MISSING_HTML', entry.cleanPath, `Prerendered HTML file missing at ${filePath}`);
      continue;
    }

    checkedHtmlFiles += 1;
    const html = fs.readFileSync(filePath, 'utf-8');

    if (/window\.location\.replace\s*\(/i.test(html)) {
      addError('JS_REDIRECT_SHELL', entry.cleanPath, 'Contains forbidden window.location.replace redirect shell');
    }
    if (/http-equiv=["']refresh["']/i.test(html)) {
      addError('META_REFRESH_SHELL', entry.cleanPath, 'Contains forbidden meta http-equiv=refresh redirect');
    }
    if (!/<html[^>]*lang=["']fa["'][^>]*dir=["']rtl["']/i.test(html)) {
      addError('MISSING_FA_RTL', entry.cleanPath, 'Missing lang="fa" dir="rtl" on <html>');
    }

    const title = extractTag(html, /<title>([\s\S]*?)<\/title>/i);
    const desc = extractTag(html, /<meta\s+name=["']description["']\s+content=["']([^"']*)["']/i);
    const robots = extractTag(html, /<meta\s+name=["']robots["']\s+content=["']([^"']*)["']/i);
    const canonical = extractTag(html, /<link\s+rel=["']canonical["']\s+href=["']([^"']*)["']/i);
    const ogTitle = extractTag(html, /<meta\s+property=["']og:title["']\s+content=["']([^"']*)["']/i);
    const ogImage = extractTag(html, /<meta\s+property=["']og:image["']\s+content=["']([^"']*)["']/i);
    const expectedCanonical = getCanonicalUrl(entry.cleanPath);

    if (!title) addError('MISSING_TITLE', entry.cleanPath, 'Missing <title>');
    if (!desc) addError('MISSING_DESC', entry.cleanPath, 'Missing <meta name="description">');
    if (canonical !== expectedCanonical) {
      addError('BAD_CANONICAL', entry.cleanPath, `Expected canonical ${expectedCanonical}, got ${canonical}`);
    }
    if (canonical && canonical.includes('#')) {
      addError('HASH_CANONICAL', entry.cleanPath, `Canonical contains hash fragment: ${canonical}`);
    }

    if (entry.indexable) {
      if (robots !== 'index, follow') {
        addError('BAD_ROBOTS_INDEXABLE', entry.cleanPath, `Expected robots="index, follow", got "${robots}"`);
      }
      if (!ogTitle || !ogImage?.endsWith('/og-iraqyar.jpg')) {
        addError('BAD_OG_TAGS', entry.cleanPath, `Missing og:title or branded og-iraqyar.jpg (got ${ogImage})`);
      }

      if (title) {
        if (seenTitles.has(title)) {
          addError('DUP_TITLE', entry.cleanPath, `Duplicate <title> with ${seenTitles.get(title)}: "${title}"`);
        } else {
          seenTitles.set(title, entry.cleanPath);
        }
      }
      if (desc) {
        if (seenDescs.has(desc)) {
          addError('DUP_DESC', entry.cleanPath, `Duplicate meta description with ${seenDescs.get(desc)}`);
        } else {
          seenDescs.set(desc, entry.cleanPath);
        }
        if (desc.length < 70 || desc.length > 175) {
          addWarning('DESC_LENGTH', entry.cleanPath, `Description length ${desc.length} outside ideal 70-175`);
        }
      }
      if (canonical) {
        if (seenCanonicals.has(canonical)) {
          addError('DUP_CANONICAL', entry.cleanPath, `Duplicate canonical with ${seenCanonicals.get(canonical)}`);
        } else {
          seenCanonicals.set(canonical, entry.cleanPath);
        }
      }

      const h1Matches = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/gi) ?? [];
      if (h1Matches.length !== 1) {
        addError('H1_COUNT', entry.cleanPath, `Expected exactly 1 <h1>, found ${h1Matches.length}`);
      }
      const plainBody = stripHtmlText(html);
      if (plainBody.length < 220) {
        addError('THIN_PRERENDER', entry.cleanPath, `Prerendered text too thin (${plainBody.length} chars)`);
      }
      if (TECHNICAL_LEAK_REGEX.test(plainBody)) {
        const leak = plainBody.match(TECHNICAL_LEAK_REGEX)?.[0];
        addError('TECHNICAL_LEAK_IN_HTML', entry.cleanPath, `User-visible HTML contains technical token "${leak}"`);
      }

      const internalLinks = extractInternalLinks(html);
      if (internalLinks.length < 2) {
        addError('LOW_INTERNAL_LINKS', entry.cleanPath, `Expected >=2 internal <a href> links, got ${internalLinks.length}`);
      }
      for (const href of internalLinks) {
        if (href === '/rss.xml' || href === '/sitemap.xml') continue;
        if (!validPathSet.has(href)) {
          brokenInternalLinks += 1;
          addError('BROKEN_INTERNAL_LINK', entry.cleanPath, `Broken internal href="${href}"`);
        }
      }

      // Deep semantic JSON-LD validation (Item #9)
      const ldMatch = html.match(/<script\s+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i);
      if (!ldMatch) {
        addError('MISSING_JSONLD', entry.cleanPath, 'Missing application/ld+json');
      } else {
        try {
          const parsed = JSON.parse(ldMatch[1]) as Record<string, unknown>;
          if (validateSchemaGraph(parsed, entry, validPathSet)) {
            jsonLdSemanticValidCount += 1;
          }
        } catch (err) {
          addError('INVALID_JSONLD_SYNTAX', entry.cleanPath, `JSON-LD parse failed: ${String(err)}`);
        }
      }
    } else {
      if (!robots || !robots.includes('noindex')) {
        addError('PRIVATE_INDEXABLE', entry.cleanPath, `Private route missing noindex (got "${robots}")`);
      }
    }
  }

  // 3. Validate dist/404.html
  const notFoundPath = path.join(distDir, '404.html');
  if (!fs.existsSync(notFoundPath)) {
    addError('MISSING_404', '/404.html', 'dist/404.html is missing');
  } else {
    const html404 = fs.readFileSync(notFoundPath, 'utf-8');
    const robots404 = extractTag(html404, /<meta\s+name=["']robots["']\s+content=["']([^"']*)["']/i);
    if (!robots404?.includes('noindex')) {
      addError('404_INDEXABLE', '/404.html', `404.html must be noindex, got "${robots404}"`);
    }
  }

  // 4. Validate robots.txt (no robots.txt vs noindex contradiction!), llms.txt, rss.xml, og-iraqyar.jpg, .htaccess
  for (const requiredFile of ['robots.txt', 'llms.txt', 'rss.xml', 'og-iraqyar.jpg', '.htaccess', 'sw.js', 'manifest.webmanifest']) {
    if (!fs.existsSync(path.join(distDir, requiredFile))) {
      addError('MISSING_ASSET', requiredFile, `dist/${requiredFile} is missing`);
    }
  }

  const robotsContent = fs.existsSync(path.join(distDir, 'robots.txt'))
    ? fs.readFileSync(path.join(distDir, 'robots.txt'), 'utf-8')
    : '';
  if (!robotsContent.includes(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`)) {
    addError('ROBOTS_NO_SITEMAP', 'robots.txt', 'robots.txt missing canonical Sitemap directive');
  }
  for (const dis of ['/api/', '/cron/', '/data/rates.json']) {
    if (!robotsContent.includes(`Disallow: ${dis}`)) {
      addError('ROBOTS_MISSING_DISALLOW', 'robots.txt', `robots.txt missing Disallow: ${dis}`);
    }
  }
  // Verify NO robots.txt vs noindex contradiction on HTML private routes!
  for (const noindexRoute of ['/admin/', '/vault/', '/bookmarks/', '/settings/']) {
    if (robotsContent.includes(`Disallow: ${noindexRoute}`)) {
      addError(
        'ROBOTS_NOINDEX_CONTRADICTION',
        'robots.txt',
        `robots.txt Disallow: ${noindexRoute} blocks crawlers from reading noindex/X-Robots-Tag`
      );
    }
  }

  const htaccessContent = fs.existsSync(path.join(distDir, '.htaccess'))
    ? fs.readFileSync(path.join(distDir, '.htaccess'), 'utf-8')
    : '';
  if (!htaccessContent.includes('ErrorDocument 404 /404.html')) {
    addError('HTACCESS_NO_404', '.htaccess', '.htaccess missing ErrorDocument 404 /404.html');
  }
  if (!htaccessContent.includes('www\\.emam\\.my')) {
    addError('HTACCESS_NO_WWW_301', '.htaccess', '.htaccess missing www -> non-www 301 rule');
  }
  if (!htaccessContent.includes('RewriteRule ^p/services/1\\.html$ /tools/iraqi-dinar-exchange/ [R=301,L,QSA]')) {
    addError('HTACCESS_NO_LEGACY_SERVICE_301', '.htaccess', '.htaccess missing auto-injected /p/services/*.html 301 rules');
  }
  if (!htaccessContent.includes('RewriteRule ^p/dossiers/01-01-phone-registry-1405\\.html$ /dossiers/01-01-phone-registry-1405/ [R=301,L,QSA]')) {
    addError('HTACCESS_NO_LEGACY_DOSSIER_301', '.htaccess', '.htaccess missing auto-injected exact /p/dossiers/*.html 301 rules');
  }

  // 5. Validate Modular Sitemap Index, Child Sitemaps & real content-based lastmod
  const sitemapIndexPath = path.join(distDir, 'sitemap.xml');
  const childNames = ['sitemap-core.xml', 'sitemap-tools.xml', 'sitemap-services.xml', 'sitemap-dossiers.xml'];
  const sitemapIndexXml = fs.existsSync(sitemapIndexPath) ? fs.readFileSync(sitemapIndexPath, 'utf-8') : '';
  if (!sitemapIndexXml.includes('<sitemapindex')) {
    addError('BAD_SITEMAP_INDEX', 'sitemap.xml', 'sitemap.xml is not a valid <sitemapindex>');
  }
  const allSitemapLocs: string[] = [];
  const allSitemapLastMods = new Set<string>();
  const sitemapCounts: Record<string, number> = {};

  for (const name of childNames) {
    if (!sitemapIndexXml.includes(`${SITE_ORIGIN}/${name}`)) {
      addError('SITEMAP_INDEX_MISSING_CHILD', name, `sitemap.xml does not reference ${name}`);
    }
    const p = path.join(distDir, name);
    if (!fs.existsSync(p)) {
      addError('MISSING_CHILD_SITEMAP', name, `dist/${name} missing`);
      continue;
    }
    const xml = fs.readFileSync(p, 'utf-8');
    const locs = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g)).map((m) => m[1]);
    const mods = Array.from(xml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)).map((m) => m[1]);
    sitemapCounts[name] = locs.length;
    allSitemapLocs.push(...locs);

    for (const lm of mods) {
      if (!/^20\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(lm)) {
        addError('SITEMAP_BAD_LASTMOD', name, `Invalid Gregorian ISO-8601 lastmod format: ${lm}`);
      } else {
        allSitemapLastMods.add(lm);
      }
    }

    const expectedChildMax = [...mods].sort().pop();
    const indexBlockRe = new RegExp(
      `<loc>${SITE_ORIGIN.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\/${name.replace('.', '\\.')}<\\/loc>\\s*<lastmod>([^<]+)<\\/lastmod>`
    );
    const indexChildLastMod = sitemapIndexXml.match(indexBlockRe)?.[1];
    if (expectedChildMax && indexChildLastMod !== expectedChildMax) {
      addError(
        'SITEMAP_INDEX_LASTMOD_MISMATCH',
        name,
        `sitemap.xml lastmod (${indexChildLastMod}) !== max child lastmod (${expectedChildMax})`
      );
    }
  }

  if (allSitemapLastMods.size < 2) {
    addError('SITEMAP_UNIFORM_LASTMOD', 'sitemap.xml', 'All sitemaps share one identical lastmod — expected real per-content dates');
  }

  const sitemapSet = new Set(allSitemapLocs);
  if (sitemapSet.size !== allSitemapLocs.length) {
    addError('SITEMAP_DUPLICATES', 'sitemap.xml', 'Duplicate URLs found across sitemaps');
  }
  if (sitemapSet.size !== indexableEntries.length) {
    addError(
      'SITEMAP_COUNT_MISMATCH',
      'sitemap.xml',
      `Sitemap has ${sitemapSet.size} URLs, expected ${indexableEntries.length} indexable pages`
    );
  }
  for (const loc of allSitemapLocs) {
    if (loc.includes('#') || loc.includes('/p/')) {
      addError('SITEMAP_BAD_URL', loc, `Forbidden hash or /p/ URL in sitemap: ${loc}`);
    }
  }
  for (const ni of noindexEntries) {
    const niUrl = getCanonicalUrl(ni.cleanPath);
    if (sitemapSet.has(niUrl)) {
      addError('NOINDEX_IN_SITEMAP', niUrl, `Private noindex route leaked into sitemap: ${niUrl}`);
    }
  }

  // 6. Service Worker Precache Parity Check (dist/ AND public_html.zip!) + ZIP integrity & secret scan
  const swPath = path.join(distDir, 'sw.js');
  const swContent = fs.existsSync(swPath) ? fs.readFileSync(swPath, 'utf-8') : '';
  const swPrecacheEntries: Array<{ url: string; revision: string | null }> = [];
  const swMatch = swContent.match(/precacheAndRoute\(\[([\s\S]*?)\]\s*,/);
  if (!swMatch) {
    addError('SW_NO_PRECACHE', 'sw.js', 'Could not parse precacheAndRoute array from dist/sw.js');
  } else {
    const itemRe = /\{url:"([^"]+)",revision:(null|"[^"]+")\}/g;
    const seenSwUrls = new Set<string>();
    let m: RegExpExecArray | null;
    while ((m = itemRe.exec(swMatch[1])) !== null) {
      const url = m[1];
      const revision = m[2] === 'null' ? null : m[2].slice(1, -1);
      if (seenSwUrls.has(url)) {
        addError('SW_DUP_PRECACHE', url, `Duplicate precache entry in sw.js: ${url}`);
      }
      seenSwUrls.add(url);
      swPrecacheEntries.push({ url, revision });

      if (url.startsWith('assets/aistudio/') || url.endsWith('.woff') || url === 'data/rates.json') {
        addError('SW_EXCLUDED_ASSET_PRECACHED', url, `Asset excluded from ZIP is still precached in sw.js: ${url}`);
      }
      if (!fs.existsSync(path.join(distDir, url))) {
        addError('SW_MISSING_DIST_FILE', url, `Precached asset missing in dist/: ${url}`);
      }
    }
    const indexEntry = swPrecacheEntries.find((e) => e.url === 'index.html');
    const actualIndexMd5 = crypto.createHash('md5').update(fs.readFileSync(path.join(distDir, 'index.html'))).digest('hex');
    if (!indexEntry || indexEntry.revision !== actualIndexMd5) {
      addError(
        'SW_INDEX_MD5_MISMATCH',
        'sw.js',
        `sw.js index.html revision (${indexEntry?.revision}) !== actual prerendered dist/index.html MD5 (${actualIndexMd5})`
      );
    }
  }

  const zipPath = path.resolve(rootDir, 'public_html.zip');
  let zipSha256 = '';
  let zipSizeBytes = 0;
  let zipFileCount = 0;

  if (!fs.existsSync(zipPath)) {
    addError('MISSING_ZIP', 'public_html.zip', 'public_html.zip not found');
  } else {
    const buf = fs.readFileSync(zipPath);
    zipSizeBytes = buf.length;
    zipSha256 = crypto.createHash('sha256').update(buf).digest('hex');

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'iraqyar-zip-audit-'));
    try {
      execFileSync('unzip', ['-qq', zipPath, '-d', tmpDir], { stdio: 'pipe' });
      const walk = (dir: string, rel = ''): string[] => {
        const res: string[] = [];
        for (const f of fs.readdirSync(dir)) {
          const full = path.join(dir, f);
          const r = rel ? `${rel}/${f}` : f;
          if (fs.statSync(full).isDirectory()) res.push(...walk(full, r));
          else res.push(r);
        }
        return res;
      };
      const zipEntries = walk(tmpDir);
      zipFileCount = zipEntries.length;
      const entrySet = new Set(zipEntries);

      // Assert EVERY SW precache entry exists inside public_html.zip!
      for (const swItem of swPrecacheEntries) {
        if (!entrySet.has(swItem.url)) {
          addError('SW_PRECACHE_MISSING_IN_ZIP', swItem.url, `SW precache entry missing from public_html.zip: ${swItem.url}`);
        }
      }

      const requiredZipFiles = [
        '.htaccess',
        'index.html',
        '404.html',
        'robots.txt',
        'llms.txt',
        'rss.xml',
        'sw.js',
        'manifest.webmanifest',
        'sitemap.xml',
        'sitemap-core.xml',
        'sitemap-tools.xml',
        'sitemap-services.xml',
        'sitemap-dossiers.xml',
        'og-iraqyar.jpg',
        'tools/iraqi-dinar-exchange/index.html',
        'community/free-carpool/index.html',
        'about/index.html',
        'dossiers/index.html',
        'data/rates.seed.json',
        'api/rates.php',
      ];
      for (const reqFile of requiredZipFiles) {
        if (!entrySet.has(reqFile)) {
          addError('ZIP_MISSING_FILE', reqFile, `Required file missing inside public_html.zip: ${reqFile}`);
        }
      }

      const forbiddenPatterns = [
        /^data\/rates\.json$/i,
        /(^|\/)\.env(\.|$)/i,
        /(^|\/)config\.php$/i,
        /\.sqlite3?$/i,
        /\.log$/i,
        /^api\/_private\//i,
      ];
      for (const zf of zipEntries) {
        for (const pat of forbiddenPatterns) {
          if (pat.test(zf)) {
            addError('ZIP_FORBIDDEN_FILE', zf, `Forbidden/secret/live file found inside public_html.zip: ${zf}`);
          }
        }
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }

  // 7. Real HTTP Audit against ephemeral server serving dist/ (Item #13)
  let httpPagesChecked = 0;
  let httpRedirectsPassed = 0;
  let http404Passed = 0;
  let httpPrivateHeadersPassed = 0;

  const { server, baseUrl } = await startEphemeralAuditServer(distDir);
  try {
    // 7a. Verify ALL 189 indexable pages return real HTTP 200 + canonical
    for (const entry of indexableEntries) {
      const res = await fetch(`${baseUrl}${entry.cleanPath}`, { redirect: 'manual' });
      httpPagesChecked += 1;
      if (res.status !== 200) {
        addError('HTTP_NOT_200', entry.cleanPath, `Expected HTTP 200, got ${res.status}`);
      } else {
        const body = await res.text();
        const expectedCanon = getCanonicalUrl(entry.cleanPath);
        if (!body.includes(`href="${expectedCanon}"`)) {
          addError('HTTP_CANONICAL_MISSING', entry.cleanPath, `HTTP 200 response missing canonical ${expectedCanon}`);
        }
      }
    }

    // 7b. Verify key assets return HTTP 200
    for (const assetPath of [
      '/og-iraqyar.jpg',
      '/sitemap.xml',
      '/sitemap-core.xml',
      '/sitemap-tools.xml',
      '/sitemap-services.xml',
      '/sitemap-dossiers.xml',
      '/robots.txt',
      '/llms.txt',
      '/rss.xml',
      '/sw.js',
      '/manifest.webmanifest',
    ]) {
      const res = await fetch(`${baseUrl}${assetPath}`, { redirect: 'manual' });
      if (res.status !== 200) {
        addError('HTTP_ASSET_FAIL', assetPath, `Asset expected HTTP 200, got ${res.status}`);
      }
    }

    // 7c. Verify 301 redirects (including query string preservation!)
    const redirectExpectations: Array<[string, string]> = [
      ['/p/services/1.html?amount=50000', '/tools/iraqi-dinar-exchange/?amount=50000'],
      ['/p/services/65.html', '/community/free-carpool/'],
      ['/p/dossiers/', '/dossiers/'],
      ['/p/dossiers/01-01-phone-registry-1405.html', '/dossiers/01-01-phone-registry-1405/'],
      ['/about', '/about/'],
    ];
    for (const [fromPath, expectedLoc] of redirectExpectations) {
      const res = await fetch(`${baseUrl}${fromPath}`, { redirect: 'manual' });
      const loc = res.headers.get('location') || '';
      if (res.status !== 301 || loc !== expectedLoc) {
        addError('HTTP_REDIRECT_FAIL', fromPath, `Expected 301 -> ${expectedLoc}, got ${res.status} -> ${loc}`);
      } else {
        httpRedirectsPassed += 1;
      }
    }

    // 7d. Verify true HTTP 404 (including invalid dossier & invalid legacy service IDs)
    for (const badPath of [
      '/non-existent-seo-check-404/',
      '/dossiers/invalid-dossier-404/',
      '/p/services/99999.html',
      '/p/dossiers/invalid-dossier-404.html',
    ]) {
      const res = await fetch(`${baseUrl}${badPath}`, { redirect: 'manual' });
      if (res.status !== 404) {
        addError('HTTP_SOFT_404', badPath, `Expected true HTTP 404, got ${res.status}`);
      } else {
        http404Passed += 1;
      }
    }

    // 7e. Verify private routes return X-Robots-Tag: noindex, nofollow
    for (const privPath of ['/admin/', '/vault/', '/bookmarks/', '/settings/']) {
      const res = await fetch(`${baseUrl}${privPath}`, { redirect: 'manual' });
      const xRobots = res.headers.get('x-robots-tag') || '';
      if (res.status !== 200 || !xRobots.includes('noindex') || !xRobots.includes('nofollow')) {
        addError('HTTP_PRIVATE_HEADER_FAIL', privPath, `Expected 200 + X-Robots-Tag noindex, nofollow; got ${res.status} / "${xRobots}"`);
      } else {
        httpPrivateHeadersPassed += 1;
      }
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  // 8. Verify CSV inventories exist in docs/seo/
  const docsSeoDir = path.resolve(rootDir, 'docs/seo');
  for (const csvName of ['04-URL-MAPPING.csv', '05-PAGE-SEO-INVENTORY.csv']) {
    if (!fs.existsSync(path.join(docsSeoDir, csvName))) {
      addError('MISSING_CSV', csvName, `docs/seo/${csvName} is missing`);
    }
  }

  const criticals = failures.filter((f) => f.level === 'critical');
  const warnings = failures.filter((f) => f.level === 'warning');

  const report = {
    generatedAt: new Date().toISOString(),
    status: criticals.length === 0 ? 'PASS' : 'FAIL',
    counts: {
      totalRegistryRoutes: allEntries.length,
      indexableRoutes: indexableEntries.length,
      noindexRoutes: noindexEntries.length,
      checkedHtmlFiles,
      jsonLdSemanticValidCount,
      brokenInternalLinks,
      sitemapTotalUrls: allSitemapLocs.length,
      sitemapDistinctLastMods: Array.from(allSitemapLastMods).sort(),
      sitemapCounts,
      swPrecacheEntriesChecked: swPrecacheEntries.length,
      httpAudit: {
        indexable200Checked: httpPagesChecked,
        redirects301Passed: httpRedirectsPassed,
        true404Passed: http404Passed,
        privateXRobotsPassed: httpPrivateHeadersPassed,
      },
      criticalFailures: criticals.length,
      warnings: warnings.length,
    },
    packageArtifact: {
      file: 'public_html.zip',
      sizeBytes: zipSizeBytes,
      sizeMB: Number((zipSizeBytes / 1024 / 1024).toFixed(2)),
      fileCount: zipFileCount,
      sha256: zipSha256,
    },
    criticals,
    warnings: warnings.slice(0, 50),
  };

  if (fs.existsSync(docsSeoDir)) {
    fs.writeFileSync(path.join(docsSeoDir, 'seo-check-report.json'), JSON.stringify(report, null, 2), 'utf-8');
  }

  console.log(
    `[seo:check] Status=${report.status} | HTML=${checkedHtmlFiles} | SchemaSemantic=${jsonLdSemanticValidCount}/${indexableEntries.length} | HTTP200=${httpPagesChecked} | 301=${httpRedirectsPassed} | 404=${http404Passed} | SWPrecache=${swPrecacheEntries.length} | Sitemap=${allSitemapLocs.length} (${allSitemapLastMods.size} real dates) | BrokenLinks=${brokenInternalLinks} | ZIP=${report.packageArtifact.sizeMB}MB (${zipFileCount} files, SHA256=${zipSha256.slice(0, 12)}…) | Critical=${criticals.length} | Warnings=${warnings.length}`
  );

  if (criticals.length > 0) {
    console.error('\nCRITICAL SEO FAILURES:');
    for (const c of criticals.slice(0, 25)) {
      console.error(`  - [${c.code}] ${c.target}: ${c.message}`);
    }
    process.exit(1);
  }
}

void runSeoCheck();
