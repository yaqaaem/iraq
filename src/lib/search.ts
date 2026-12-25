import { ACTIVE_ITEMS, CATEGORIES } from '../data/catalog';
import { normalizeSearchText } from './text';
import type { LoadedDataset } from '../types/data';

export interface SearchResultItem {
  id: string;
  title: string;
  subtitle: string;
  categoryLabel: string;
  route: string;
  city?: string;
  arabicHint?: string;
  score: number;
}

export function runInstantSearch(
  rawQuery: string,
  dataset: LoadedDataset,
  activeCity?: string
): SearchResultItem[] {
  const q = normalizeSearchText(rawQuery);
  const categoryMap = new Map(CATEGORIES.map((c) => [c.id, c.shortTitle]));
  const results: SearchResultItem[] = [];

  // Special route: Newcomer journey
  const newcomerHaystack = normalizeSearchText(
    'عراقیار عراقيار عراق یار عراق يار iraqyar eraqyar همه چیز برای زندگی در عراق تازه وارد عراق شده ام مسیر خانواده تازه وارد اسکان نجف چک لیست ورود اقامت خانه مدرسه درمان قادم جديد إلى العراق'
  );
  if (!q || newcomerHaystack.includes(q)) {
    results.push({
      id: 'newcomer-journey',
      title: 'تازه وارد عراق شده‌ام — مسیر گام‌به‌گام خانواده و طلاب',
      subtitle: 'چک‌لیست چهارمرحله‌ای: پیش از حرکت، روزهای اول، خانه و اقامت، مدرسه و درمان',
      categoryLabel: 'مسیر شروع',
      route: '#/newcomer',
      score: q ? (newcomerHaystack.startsWith(q) ? 100 : 85) : 95,
    });
  }

  // Active catalog items (tools, guides, directories, links)
  for (const item of ACTIVE_ITEMS) {
    const fields = [
      item.title,
      item.outcomeTitle,
      item.summary,
      ...(item.arabicTerms ?? []),
      ...(item.synonyms ?? []),
      ...(item.cities ?? []),
      categoryMap.get(item.categoryId) ?? '',
    ];
    const normalizedJoined = normalizeSearchText(fields.join(' '));
    const normalizedTitle = normalizeSearchText(`${item.title} ${item.outcomeTitle}`);
    const normalizedArabic = normalizeSearchText((item.arabicTerms ?? []).join(' '));
    const normalizedSynonyms = normalizeSearchText((item.synonyms ?? []).join(' '));

    if (!q) {
      results.push({
        id: `item-${item.id}`,
        title: item.outcomeTitle,
        subtitle: item.title,
        categoryLabel: categoryMap.get(item.categoryId) ?? '',
        route: item.route,
        arabicHint: item.arabicTerms?.[0],
        score: item.quickAccess ? 70 : 40,
      });
      continue;
    }

    const tokens = q.split(' ').filter(Boolean);
    const allMatch = tokens.every((t) => normalizedJoined.includes(t));
    if (!allMatch) continue;

    let score = 50;
    if (normalizedTitle.includes(q)) score += 35;
    if (normalizedArabic.includes(q)) score += 45;
    if (normalizedSynonyms.includes(q)) score += 40;
    if (activeCity && item.cities?.includes(activeCity)) score += 5;

    results.push({
      id: `item-${item.id}`,
      title: item.outcomeTitle,
      subtitle: item.title,
      categoryLabel: categoryMap.get(item.categoryId) ?? '',
      route: item.route,
      arabicHint: item.arabicTerms?.[0],
      score,
    });
  }

  // Match guides directly (ensuring Arabic names like بطاقة السكن find guide 38 cleanly)
  if (q && dataset.guides?.guides) {
    for (const guide of dataset.guides.guides) {
      const hay = normalizeSearchText(
        `${guide.title} ${guide.arabicServiceName} ${guide.city} ${guide.scope} ${guide.authority}`
      );
      const tokens = q.split(' ').filter(Boolean);
      if (!tokens.every((t) => hay.includes(t))) continue;
      const existing = results.find((r) => r.route === `#/guide/${guide.itemNumber}`);
      if (existing) {
        existing.score += 20;
        if (!existing.arabicHint) existing.arabicHint = guide.arabicServiceName;
      } else {
        results.push({
          id: guide.id,
          title: guide.title,
          subtitle: guide.scope,
          categoryLabel: 'راهنما',
          route: `#/guide/${guide.itemNumber}`,
          city: guide.city,
          arabicHint: guide.arabicServiceName,
          score: 88,
        });
      }
    }
  }

  // Match directory items
  if (q && dataset.directory?.items) {
    for (const entry of dataset.directory.items) {
      const hay = normalizeSearchText(
        `${entry.title} ${entry.arabicName} ${entry.city} ${entry.scope} ${(entry.specialties ?? []).join(' ')}`
      );
      const tokens = q.split(' ').filter(Boolean);
      if (!tokens.every((t) => hay.includes(t))) continue;
      results.push({
        id: entry.id,
        title: entry.title,
        subtitle: `${entry.city} · ${entry.scope}`,
        categoryLabel: 'دایرکتوری',
        route: `#/directory/${entry.itemNumber}`,
        city: entry.city,
        arabicHint: entry.arabicName,
        score: 62,
      });
    }
  }

  return results
    .sort((a, b) => b.score - a.score)
    .slice(0, q ? 20 : 12);
}
