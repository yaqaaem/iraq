import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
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

function runSeoCheck(rootDir = process.cwd()) {
  const distDir = path.resolve(rootDir, 'dist');
  if (!fs.existsSync(distDir)) {
    throw new Error('dist/ not found. Run npm run build first.');
  }

  // 1. Load complete expected registry
  const dossiersIndexPath = path.resolve(rootDir, 'public/data/dossiers-index.json');
  const dossiersRaw = JSON.parse(fs.readFileSync(dossiersIndexPath, 'utf-8'));
  const dossiers = Array.isArray(dossiersRaw.units) ? dossiersRaw.units : [];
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
  let jsonLdValidCount = 0;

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

    // Critical anti-pattern checks (zero JS redirect shells, zero hash canonicals)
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

      // Semantic H1, meaningful body text & real internal links
      const h1Matches = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/gi) ?? [];
      if (h1Matches.length !== 1) {
        addError('H1_COUNT', entry.cleanPath, `Expected exactly 1 <h1>, found ${h1Matches.length}`);
      }
      const plainBody = stripHtmlText(html);
      if (plainBody.length < 220) {
        addError('THIN_PRERENDER', entry.cleanPath, `Prerendered text too thin (${plainBody.length} chars)`);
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

      // JSON-LD parse check
      const ldMatch = html.match(/<script\s+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i);
      if (!ldMatch) {
        addError('MISSING_JSONLD', entry.cleanPath, 'Missing application/ld+json');
      } else {
        try {
          const parsed = JSON.parse(ldMatch[1]);
          if (parsed['@context'] !== 'https://schema.org' || !Array.isArray(parsed['@graph'])) {
            addError('INVALID_JSONLD_SHAPE', entry.cleanPath, 'JSON-LD missing @context or @graph');
          } else {
            jsonLdValidCount += 1;
          }
        } catch (err) {
          addError('INVALID_JSONLD_SYNTAX', entry.cleanPath, `JSON-LD parse failed: ${String(err)}`);
        }
      }
    } else {
      // Private/utility routes MUST carry noindex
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

  // 4. Validate robots.txt, llms.txt, rss.xml, og-iraqyar.jpg
  for (const requiredFile of ['robots.txt', 'llms.txt', 'rss.xml', 'og-iraqyar.jpg', '.htaccess']) {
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
  for (const dis of ['/api/', '/admin/', '/vault/', '/bookmarks/', '/settings/']) {
    if (!robotsContent.includes(`Disallow: ${dis}`)) {
      addError('ROBOTS_MISSING_DISALLOW', 'robots.txt', `robots.txt missing Disallow: ${dis}`);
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
  if (!htaccessContent.includes('RewriteRule ^p/services/1\\.html$ /tools/iraqi-dinar-exchange/ [R=301,L]')) {
    addError('HTACCESS_NO_LEGACY_301', '.htaccess', '.htaccess missing auto-injected /p/services/*.html 301 rules');
  }

  // 5. Validate Modular Sitemap Index & 4 Child Sitemaps
  const sitemapIndexPath = path.join(distDir, 'sitemap.xml');
  const childNames = ['sitemap-core.xml', 'sitemap-tools.xml', 'sitemap-services.xml', 'sitemap-dossiers.xml'];
  const sitemapIndexXml = fs.existsSync(sitemapIndexPath) ? fs.readFileSync(sitemapIndexPath, 'utf-8') : '';
  if (!sitemapIndexXml.includes('<sitemapindex')) {
    addError('BAD_SITEMAP_INDEX', 'sitemap.xml', 'sitemap.xml is not a valid <sitemapindex>');
  }
  const allSitemapLocs: string[] = [];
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
    sitemapCounts[name] = locs.length;
    allSitemapLocs.push(...locs);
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

  // 6. Verify public_html.zip archive integrity, secret scan, and SHA-256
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

      const requiredZipFiles = [
        '.htaccess',
        'index.html',
        '404.html',
        'robots.txt',
        'llms.txt',
        'rss.xml',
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
      jsonLdValidCount,
      brokenInternalLinks,
      sitemapTotalUrls: allSitemapLocs.length,
      sitemapCounts,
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

  const docsSeoDir = path.resolve(rootDir, 'docs/seo');
  if (fs.existsSync(docsSeoDir)) {
    fs.writeFileSync(path.join(docsSeoDir, 'seo-check-report.json'), JSON.stringify(report, null, 2), 'utf-8');
  }

  console.log(
    `[seo:check] Status=${report.status} | Checked=${checkedHtmlFiles} HTML pages | Indexable=${indexableEntries.length} | Noindex=${noindexEntries.length} | Sitemap=${allSitemapLocs.length} | BrokenLinks=${brokenInternalLinks} | ZIP=${report.packageArtifact.sizeMB}MB (${zipFileCount} files, SHA256=${zipSha256.slice(0, 12)}…) | Critical=${criticals.length} | Warnings=${warnings.length}`
  );

  if (criticals.length > 0) {
    console.error('\nCRITICAL SEO FAILURES:');
    for (const c of criticals.slice(0, 25)) {
      console.error(`  - [${c.code}] ${c.target}: ${c.message}`);
    }
    process.exit(1);
  }
}

runSeoCheck();
