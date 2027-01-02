import {
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_HEIGHT,
  DEFAULT_OG_IMAGE_WIDTH,
  SITE_NAME_EN,
  SITE_NAME_FA,
  SITE_ORIGIN,
  getCanonicalUrl,
  type SeoRouteEntry,
} from './seoRegistry';

export interface DynamicHeadOverride {
  title?: string;
  description?: string;
  canonicalPath?: string;
  robots?: 'index, follow' | 'noindex, follow' | 'noindex, nofollow';
  dateModified?: string;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  let el = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function buildJsonLdGraph(entry: SeoRouteEntry, dateModified?: string): Record<string, unknown> {
  const canonicalUrl = getCanonicalUrl(entry.cleanPath);
  const orgId = `${SITE_ORIGIN}/#organization`;
  const websiteId = `${SITE_ORIGIN}/#website`;
  const pageId = `${canonicalUrl}#webpage`;

  const graph: Record<string, unknown>[] = [];

  if (entry.kind === 'home') {
    graph.push({
      '@type': 'Organization',
      '@id': orgId,
      name: SITE_NAME_FA,
      alternateName: [SITE_NAME_EN, 'عراق‌یار', 'عراقيار'],
      url: `${SITE_ORIGIN}/`,
      logo: {
        '@type': 'ImageObject',
        url: `${SITE_ORIGIN}/pwa-512x512.png`,
        width: 512,
        height: 512,
      },
    });
    graph.push({
      '@type': 'WebSite',
      '@id': websiteId,
      url: `${SITE_ORIGIN}/`,
      name: SITE_NAME_FA,
      alternateName: ['عراق‌یار', 'عراقيار', SITE_NAME_EN, 'همه چیز برای زندگی در عراق'],
      inLanguage: ['fa-IR', 'ar-IQ'],
      description: entry.metaDescription,
      publisher: { '@id': orgId },
    });
    graph.push({
      '@type': 'WebApplication',
      '@id': `${SITE_ORIGIN}/#webapp`,
      name: `${SITE_NAME_FA} — همه چیز برای زندگی در عراق`,
      url: `${SITE_ORIGIN}/`,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'All',
      inLanguage: 'fa-IR',
      description: entry.metaDescription,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'IRR',
      },
      publisher: { '@id': orgId },
    });
  } else {
    const ogImageNode = {
      '@type': 'ImageObject',
      url: DEFAULT_OG_IMAGE,
      width: DEFAULT_OG_IMAGE_WIDTH,
      height: DEFAULT_OG_IMAGE_HEIGHT,
    };

    const pageNode: Record<string, unknown> = {
      '@type': entry.schemaType === 'WebSite' ? 'WebPage' : entry.schemaType,
      '@id': pageId,
      url: canonicalUrl,
      name: entry.title,
      headline: entry.h1,
      description: entry.metaDescription,
      inLanguage: 'fa-IR',
      image: ogImageNode,
      isPartOf: {
        '@type': 'WebSite',
        '@id': websiteId,
        name: SITE_NAME_FA,
        url: `${SITE_ORIGIN}/`,
      },
    };

    if (entry.schemaType === 'WebApplication' || entry.schemaType === 'SoftwareApplication') {
      pageNode.applicationCategory = 'UtilitiesApplication';
      pageNode.operatingSystem = 'All';
      pageNode.offers = {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'IRR',
      };
    }

    if (entry.schemaType === 'Article') {
      pageNode.author = {
        '@type': 'Organization',
        '@id': orgId,
        name: SITE_NAME_FA,
        url: `${SITE_ORIGIN}/about/`,
      };
      pageNode.publisher = {
        '@type': 'Organization',
        '@id': orgId,
        name: SITE_NAME_FA,
        url: `${SITE_ORIGIN}/`,
        logo: {
          '@type': 'ImageObject',
          url: `${SITE_ORIGIN}/pwa-512x512.png`,
          width: 512,
          height: 512,
        },
      };
      pageNode.mainEntityOfPage = {
        '@type': 'WebPage',
        '@id': canonicalUrl,
      };
    }

    const effectiveDate =
      dateModified && /^\d{4}-\d{2}-\d{2}$/.test(dateModified)
        ? dateModified
        : entry.contentLastMod && /^\d{4}-\d{2}-\d{2}$/.test(entry.contentLastMod)
          ? entry.contentLastMod
          : undefined;
    if (effectiveDate) {
      pageNode.dateModified = effectiveDate;
    }

    graph.push(pageNode);
  }

  if (entry.breadcrumbs.length > 1) {
    graph.push({
      '@type': 'BreadcrumbList',
      '@id': `${canonicalUrl}#breadcrumb`,
      itemListElement: entry.breadcrumbs.map((b, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: b.name,
        item: getCanonicalUrl(b.path),
      })),
    });
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

export function applySeoHead(entry: SeoRouteEntry | null, override?: DynamicHeadOverride): void {
  if (typeof document === 'undefined') return;

  if (!entry) {
    const title = override?.title ?? `صفحه پیدا نشد (۴۰۴) | ${SITE_NAME_FA}`;
    const desc =
      override?.description ??
      'نشانی درخواستی در عراقیار پیدا نشد. از صفحه اصلی، فهرست ابزارها یا پرونده‌های مستند مسیر درست را انتخاب کنید.';
    document.title = title;
    upsertMeta('name', 'description', desc);
    upsertMeta('name', 'robots', 'noindex, follow');
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', desc);
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', desc);
    const existing = document.head.querySelector('script[data-seo-managed="true"]');
    if (existing) existing.remove();
    return;
  }

  const seoTitle = override?.title ?? entry.seoTitle;
  const description = override?.description ?? entry.metaDescription;
  const canonicalUrl = getCanonicalUrl(override?.canonicalPath ?? entry.cleanPath);
  const robots = override?.robots ?? entry.robots;

  document.documentElement.lang = 'fa';
  document.documentElement.dir = 'rtl';
  document.title = seoTitle;

  upsertCanonical(canonicalUrl);
  upsertMeta('name', 'description', description);
  upsertMeta('name', 'robots', robots);

  upsertMeta('property', 'og:type', entry.ogType);
  upsertMeta('property', 'og:locale', 'fa_IR');
  upsertMeta('property', 'og:site_name', SITE_NAME_FA);
  upsertMeta('property', 'og:url', canonicalUrl);
  upsertMeta('property', 'og:title', seoTitle);
  upsertMeta('property', 'og:description', description);
  upsertMeta('property', 'og:image', DEFAULT_OG_IMAGE);
  upsertMeta('property', 'og:image:width', String(DEFAULT_OG_IMAGE_WIDTH));
  upsertMeta('property', 'og:image:height', String(DEFAULT_OG_IMAGE_HEIGHT));
  upsertMeta('property', 'og:image:alt', `${entry.title} — ${SITE_NAME_FA}`);

  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', seoTitle);
  upsertMeta('name', 'twitter:description', description);
  upsertMeta('name', 'twitter:image', DEFAULT_OG_IMAGE);

  // Replace managed JSON-LD script cleanly (and remove any stale initial static script to prevent duplicates)
  const existingManaged = document.head.querySelectorAll('script[type="application/ld+json"]');
  existingManaged.forEach((node) => node.remove());

  if (entry.indexable) {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-seo-managed', 'true');
    script.textContent = JSON.stringify(buildJsonLdGraph(entry, override?.dateModified));
    document.head.appendChild(script);
  }
}
