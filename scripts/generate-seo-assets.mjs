import fs from 'node:fs';
import path from 'node:path';

const SITE_ORIGIN = 'https://emam.my';

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function extractActiveItemsFromCatalog(catalogPath) {
  const src = fs.readFileSync(catalogPath, 'utf-8');
  const items = [];
  // Match each catalog object block containing id, route, outcomeTitle, description, active
  const blockRe = /\{[^{}]*?id:\s*(\d+)[^{}]*?route:\s*'([^']+)'[^{}]*?\}/gs;
  let m;
  while ((m = blockRe.exec(src)) !== null) {
    const block = m[0];
    if (/active:\s*false/.test(block)) continue;
    const id = Number(m[1]);
    const route = m[2];
    const titleMatch = block.match(/outcomeTitle:\s*'([^']+)'/);
    const descMatch = block.match(/description:\s*'([^']+)'/);
    if (!titleMatch) continue;
    items.push({
      id,
      route,
      title: titleMatch[1],
      description: descMatch ? descMatch[1] : `${titleMatch[1]} — سرویس کاربردی در عراقیار`,
    });
  }
  // Deduplicate by id
  const map = new Map();
  for (const item of items) {
    if (!map.has(item.id)) map.set(item.id, item);
  }
  return Array.from(map.values()).sort((a, b) => a.id - b.id);
}

function buildStaticEntryHtml({ title, description, canonicalUrl, hashRoute, schemaType, dateModified }) {
  const fullTitle = `${title} | عراقیار`;
  const targetUrl = `/${hashRoute.startsWith('#') ? hashRoute : `#${hashRoute}`}`;
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': schemaType,
    name: title,
    headline: title,
    description,
    url: canonicalUrl,
    inLanguage: 'fa-IR',
    dateModified,
    isPartOf: {
      '@type': 'WebSite',
      name: 'عراقیار',
      url: `${SITE_ORIGIN}/`,
    },
  });

  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(fullTitle)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <meta property="og:type" content="${schemaType === 'Article' ? 'article' : 'website'}" />
  <meta property="og:locale" content="fa_IR" />
  <meta property="og:site_name" content="عراقیار" />
  <meta property="og:title" content="${escapeHtml(fullTitle)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:image" content="${SITE_ORIGIN}/pwa-512x512.png" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(fullTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(description)}" />
  <script type="application/ld+json">${jsonLd.replace(/</g, '\\u003c')}</script>
  <script>window.location.replace(${JSON.stringify(targetUrl)});</script>
  <noscript><meta http-equiv="refresh" content="0;url=${escapeHtml(targetUrl)}" /></noscript>
</head>
<body style="font-family:system-ui,-apple-system,sans-serif;background:#f7f5f0;color:#1f2421;padding:2rem;line-height:1.8;max-width:720px;margin:auto;">
  <main>
    <h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(description)}</p>
    <p><a href="${escapeHtml(targetUrl)}">ورود مستقیم به صفحه در عراقیار</a></p>
  </main>
</body>
</html>
`;
}

export function generateSeoAssets(rootDir = process.cwd()) {
  const distDir = path.resolve(rootDir, 'dist');
  if (!fs.existsSync(distDir)) {
    throw new Error('[generate-seo-assets] dist/ directory not found. Run vite build first.');
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const nowRfc2822 = new Date().toUTCString();

  // 1. Load dossiers index
  const dossiersIndexPath = path.resolve(rootDir, 'public/data/dossiers-index.json');
  let dossiers = [];
  if (fs.existsSync(dossiersIndexPath)) {
    const raw = JSON.parse(fs.readFileSync(dossiersIndexPath, 'utf-8'));
    if (Array.isArray(raw.units)) {
      dossiers = raw.units;
    } else if (Array.isArray(raw.dossiers)) {
      dossiers = raw.dossiers;
    }
  }

  // 2. Load active catalog items
  const catalogPath = path.resolve(rootDir, 'src/data/catalog.ts');
  const services = fs.existsSync(catalogPath) ? extractActiveItemsFromCatalog(catalogPath) : [];

  // 3. Emit static SEO entry pages under dist/p/
  const dossierPagesDir = path.join(distDir, 'p', 'dossiers');
  const servicePagesDir = path.join(distDir, 'p', 'services');
  fs.mkdirSync(dossierPagesDir, { recursive: true });
  fs.mkdirSync(servicePagesDir, { recursive: true });

  const sitemapUrls = [
    { loc: `${SITE_ORIGIN}/`, lastmod: todayIso, changefreq: 'daily', priority: '1.0' },
    { loc: `${SITE_ORIGIN}/p/dossiers/`, lastmod: todayIso, changefreq: 'weekly', priority: '0.9' },
  ];

  for (const d of dossiers) {
    const safeId = String(d.id ?? '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (!safeId) continue;
    const canonicalUrl = `${SITE_ORIGIN}/p/dossiers/${safeId}.html`;
    const checkedIso = typeof d.checkedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.checkedAt) ? d.checkedAt : todayIso;
    const html = buildStaticEntryHtml({
      title: String(d.title ?? safeId),
      description: String(d.summary ?? d.title ?? ''),
      canonicalUrl,
      hashRoute: `#/dossier/${safeId}`,
      schemaType: 'Article',
      dateModified: checkedIso,
    });
    fs.writeFileSync(path.join(dossierPagesDir, `${safeId}.html`), html, 'utf-8');
    sitemapUrls.push({
      loc: canonicalUrl,
      lastmod: checkedIso,
      changefreq: 'monthly',
      priority: '0.8',
    });
  }

  // Write dossier index landing page
  const dossierIndexHtml = buildStaticEntryHtml({
    title: 'آرشیو ۷۳ پرونده مستند و راهنمای جامع زندگی در عراق',
    description:
      'مرجع مستند و به‌روزرسانی‌شده قوانین اقامت، مرزها، حوزه نجف، ارز، درمان، آموزش و زندگی روزمره ایرانیان در عراق.',
    canonicalUrl: `${SITE_ORIGIN}/p/dossiers/`,
    hashRoute: '#/dossiers',
    schemaType: 'CollectionPage',
    dateModified: todayIso,
  });
  fs.writeFileSync(path.join(dossierPagesDir, 'index.html'), dossierIndexHtml, 'utf-8');

  for (const s of services) {
    const canonicalUrl = `${SITE_ORIGIN}/p/services/${s.id}.html`;
    const html = buildStaticEntryHtml({
      title: s.title,
      description: s.description,
      canonicalUrl,
      hashRoute: s.route,
      schemaType: 'WebPage',
      dateModified: todayIso,
    });
    fs.writeFileSync(path.join(servicePagesDir, `${s.id}.html`), html, 'utf-8');
    sitemapUrls.push({
      loc: canonicalUrl,
      lastmod: todayIso,
      changefreq: 'weekly',
      priority: '0.7',
    });
  }

  // 4. Write dist/sitemap.xml
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls
  .map(
    (u) => `  <url>
    <loc>${escapeXml(u.loc)}</loc>
    <lastmod>${escapeXml(u.lastmod)}</lastmod>
    <changefreq>${escapeXml(u.changefreq)}</changefreq>
    <priority>${escapeXml(u.priority)}</priority>
  </url>`
  )
  .join('\n')}
</urlset>
`;
  fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemapXml, 'utf-8');

  // 5. Write dist/robots.txt
  const robotsTxt = `User-agent: *
Allow: /
Disallow: /api/
Disallow: /data/rates.json

Sitemap: ${SITE_ORIGIN}/sitemap.xml
`;
  fs.writeFileSync(path.join(distDir, 'robots.txt'), robotsTxt, 'utf-8');

  // 6. Write dist/rss.xml (latest 30 dossiers)
  const rssItems = dossiers.slice(0, 30).map((d) => {
    const safeId = String(d.id ?? '').replace(/[^a-zA-Z0-9_-]/g, '');
    const link = `${SITE_ORIGIN}/p/dossiers/${safeId}.html`;
    return `    <item>
      <title>${escapeXml(d.title ?? safeId)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <description>${escapeXml(d.summary ?? d.title ?? '')}</description>
      <category>${escapeXml(d.category ?? d.categoryTitle ?? 'عراقیار')}</category>
      <pubDate>${escapeXml(nowRfc2822)}</pubDate>
    </item>`;
  });

  const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>عراقیار — آخرین پرونده‌ها و راهنماهای زندگی در عراق</title>
    <link>${SITE_ORIGIN}/</link>
    <atom:link href="${SITE_ORIGIN}/rss.xml" rel="self" type="application/rss+xml" />
    <description>مرجع جامع ابزارها، نرخ ارز و طلا، و ۷۳ پرونده مستند ایرانیان مقیم عراق و طلاب نجف.</description>
    <language>fa-IR</language>
    <lastBuildDate>${escapeXml(nowRfc2822)}</lastBuildDate>
${rssItems.join('\n')}
  </channel>
</rss>
`;
  fs.writeFileSync(path.join(distDir, 'rss.xml'), rssXml, 'utf-8');

  console.log(
    `[generate-seo-assets] Generated sitemap.xml (${sitemapUrls.length} URLs), robots.txt, rss.xml (${rssItems.length} items), ${dossiers.length} dossier pages, and ${services.length} service pages.`
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  generateSeoAssets();
}
