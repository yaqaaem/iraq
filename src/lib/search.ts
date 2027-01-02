import { ACTIVE_ITEMS, CATEGORIES } from '../data/catalog';
import { normalizeSearchText } from './text';
import type { LoadedDataset } from '../types/data';
import type { DossierUnit } from './dossiers';

export type SearchResultKind = 'tool' | 'dossier' | 'glossary' | 'guide' | 'directory';

export interface SearchResultItem {
  id: string;
  title: string;
  subtitle: string;
  categoryLabel: string;
  kind?: SearchResultKind;
  route: string;
  city?: string;
  arabicHint?: string;
  score: number;
}

/**
 * Bidirectional Persian/Arabic Iraqi domain synonyms so searching either form
 * ("فحص", "اقامه", "مولده", "بطاقه سکن", "سیمکارت", "دینار") surfaces every relevant resource.
 */
const DOMAIN_SYNONYM_GROUPS: string[][] = [
  ['اقامت', 'اقامه', 'تجدید', 'فحص', 'فحص طبي', 'آزمایش خون', 'مقیم', 'إقامة'],
  ['سکن', 'بطاقه السکن', 'بطاقة السكن', 'تایید سکن', 'تأیید سکن', 'مختار', 'سکونت', 'کارت سکن'],
  ['مولده', 'مولد', 'برق', 'آمپر', 'امپر', 'الوطنیه', 'سحب', 'خاموشی'],
  ['دینار', 'ارز', 'صرافی', 'تومان', 'دلار', 'حواله', 'مبدل', 'نرخ', 'صیرفه'],
  ['رجیستری', 'گمرک', 'گوشی', 'موبایل', 'تلفن همراه', 'همتا', 'عوارض'],
  ['سیمکارت', 'سیم کارت', 'زین', 'آسیاسل', 'کورک', 'بسته اینترنت', 'کد دستوری', 'ussd'],
  ['مرز', 'مهران', 'شلمچه', 'چذابه', 'خسروی', 'خروج', 'عوارض خروج', 'سماح', 'ویزا', 'گذرنامه'],
  ['مدرسه', 'تحصیل', 'دانش آموز', 'ثبت نام', 'ایران', 'آموزش'],
  ['بیمارستان', 'پزشک', 'دکتر', 'درمان', 'داروخانه', 'اورژانس', 'بیمه'],
  ['حوزه', 'طلبه', 'شهریه', 'درس خارج', 'سطح', 'مراجع', 'نجف'],
  ['گاوصندوق', 'مدرک', 'مدارک', 'رمزنگاری', 'اسکن', 'vault'],
  ['زائر', 'زیارت', 'همسفر', 'کارپول', 'کربلا', 'شب جمعه', 'اربعین'],
  ['نامه', 'فرم', 'قرارداد', 'اجاره', 'عربی', 'مترجم'],
];

const NORMALIZED_SYNONYMS: string[][] = DOMAIN_SYNONYM_GROUPS.map((group) =>
  group.map((w) => normalizeSearchText(w)).filter(Boolean)
);

function expandTokenSynonyms(token: string): string[] {
  const expanded = new Set<string>([token]);
  if (token.length < 2) return [token];
  for (const group of NORMALIZED_SYNONYMS) {
    if (group.some((term) => term === token || (token.length >= 3 && term.includes(token)))) {
      for (const term of group) expanded.add(term);
    }
  }
  return Array.from(expanded);
}

/**
 * Lightweight 1-edit / ordered subsequence fuzzy matcher for short Persian/Arabic tokens
 * (handles common typos like "مولداه", "رجستری", "اقامت" vs "اقامه").
 */
function fuzzyTokenMatch(token: string, haystackWords: string[]): boolean {
  if (token.length < 3) return false;
  for (const word of haystackWords) {
    if (word.includes(token)) return true;
    if (Math.abs(word.length - token.length) > 1) continue;
    let diffs = 0;
    let i = 0;
    let j = 0;
    while (i < token.length && j < word.length) {
      if (token[i] === word[j]) {
        i++;
        j++;
      } else {
        diffs++;
        if (diffs > 1) break;
        if (token.length > word.length) i++;
        else if (word.length > token.length) j++;
        else {
          i++;
          j++;
        }
      }
    }
    diffs += token.length - i + (word.length - j);
    if (diffs <= 1) return true;
  }
  return false;
}

function scoreTextMatch(
  q: string,
  tokens: string[],
  haystack: string,
  titleText: string
): number {
  if (!q) return 0;
  if (titleText.includes(q)) return 95;
  if (haystack.includes(q)) return 75;

  const words = haystack.split(' ').filter(Boolean);
  let exactHits = 0;
  let synonymHits = 0;
  let fuzzyHits = 0;

  for (const token of tokens) {
    if (haystack.includes(token)) {
      exactHits++;
      continue;
    }
    const syns = expandTokenSynonyms(token);
    if (syns.some((s) => s !== token && haystack.includes(s))) {
      synonymHits++;
      continue;
    }
    if (fuzzyTokenMatch(token, words)) {
      fuzzyHits++;
      continue;
    }
    return 0;
  }

  return exactHits * 25 + synonymHits * 18 + fuzzyHits * 12;
}

export function runInstantSearch(
  rawQuery: string,
  dataset: LoadedDataset,
  activeCity?: string,
  dossiers?: DossierUnit[]
): SearchResultItem[] {
  const q = normalizeSearchText(rawQuery);
  const tokens = q.split(' ').filter(Boolean);
  const categoryMap = new Map(CATEGORIES.map((c) => [c.id, c.shortTitle]));
  const results: SearchResultItem[] = [];

  // Special route: Newcomer journey
  const newcomerHaystack = normalizeSearchText(
    'عراقیار عراقيار عراق یار عراق يار iraqyar eraqyar همه چیز برای زندگی در عراق تازه وارد عراق شده ام مسیر خانواده تازه وارد اسکان نجف چک لیست ورود اقامت خانه مدرسه درمان قادم جديد إلى العراق'
  );
  if (!q || scoreTextMatch(q, tokens, newcomerHaystack, newcomerHaystack) > 0) {
    results.push({
      id: 'newcomer-journey',
      title: 'تازه وارد عراق شده‌ام — مسیر گام‌به‌گام خانواده و طلاب',
      subtitle: 'چک‌لیست چهارمرحله‌ای + خروجی تقویم .ics برای زمان‌بندی اقامت و فحص',
      categoryLabel: 'مسیر شروع',
      kind: 'tool',
      route: '#/newcomer',
      score: q ? (newcomerHaystack.includes(q) ? 98 : 82) : 95,
    });
  }

  // Special route: Encrypted Personal Document Vault (v7.0)
  const vaultHaystack = normalizeSearchText(
    'گاوصندوق مدارک رمزنگاری شخصی گذرنامه اقامت ویزا بطاقه السکن آفلاین vault امن AES'
  );
  if (!q || scoreTextMatch(q, tokens, vaultHaystack, vaultHaystack) > 0) {
    results.push({
      id: 'vault-v7',
      title: 'گاوصندوق رمزنگاری‌شده مدارک (آفلاین و امن)',
      subtitle: 'نگهداری رمزنگاری‌شده تصویر گذرنامه، اقامت، اجاره‌نامه و یادداشت‌های شخصی روی دستگاه خودتان',
      categoryLabel: 'امنیت و مدارک',
      kind: 'tool',
      route: '#/vault',
      score: q ? (vaultHaystack.includes(q) ? 96 : 78) : 88,
    });
  }

  // Active catalog items (92 tools, guides, directories, community boards, links)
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
        kind: 'tool',
        route: item.route,
        arabicHint: item.arabicTerms?.[0],
        score: item.quickAccess ? 72 : 40,
      });
      continue;
    }

    const matchScore = scoreTextMatch(q, tokens, normalizedJoined, normalizedTitle);
    if (matchScore <= 0) continue;

    let score = matchScore + 15;
    if (normalizedArabic.includes(q)) score += 35;
    if (normalizedSynonyms.includes(q)) score += 28;
    if (activeCity && item.cities?.includes(activeCity)) score += 6;

    results.push({
      id: `item-${item.id}`,
      title: item.outcomeTitle,
      subtitle: item.title,
      categoryLabel: categoryMap.get(item.categoryId) ?? '',
      kind: 'tool',
      route: item.route,
      arabicHint: item.arabicTerms?.[0],
      score,
    });
  }

  // 73 Verified Research Dossiers
  if (q && dossiers && dossiers.length > 0) {
    for (const unit of dossiers) {
      const titleNorm = normalizeSearchText(unit.title);
      const hay = normalizeSearchText(`${unit.title} ${unit.summary} ${unit.category} ${unit.id}`);
      const m = scoreTextMatch(q, tokens, hay, titleNorm);
      if (m <= 0) continue;
      results.push({
        id: `dossier-${unit.id}`,
        title: unit.title,
        subtitle: unit.summary.slice(0, 120) || `پرونده مستند · ${unit.category}`,
        categoryLabel: 'پرونده مستند',
        kind: 'dossier',
        route: `#/dossier/${unit.id}`,
        score: m + 22,
      });
    }
  }

  // Match guides directly (ensuring Arabic names like بطاقة السكن find guide 38 cleanly)
  if (q && dataset.guides?.guides) {
    for (const guide of dataset.guides.guides) {
      const titleNorm = normalizeSearchText(`${guide.title} ${guide.arabicServiceName}`);
      const hay = normalizeSearchText(
        `${guide.title} ${guide.arabicServiceName} ${guide.city} ${guide.scope} ${guide.authority}`
      );
      const m = scoreTextMatch(q, tokens, hay, titleNorm);
      if (m <= 0) continue;
      const existing = results.find((r) => r.route === `#/guide/${guide.itemNumber}`);
      if (existing) {
        existing.score += 18;
        if (!existing.arabicHint) existing.arabicHint = guide.arabicServiceName;
      } else {
        results.push({
          id: guide.id,
          title: guide.title,
          subtitle: guide.scope,
          categoryLabel: 'راهنما',
          kind: 'guide',
          route: `#/guide/${guide.itemNumber}`,
          city: guide.city,
          arabicHint: guide.arabicServiceName,
          score: m + 18,
        });
      }
    }
  }

  // Match directory items
  if (q && dataset.directory?.items) {
    for (const entry of dataset.directory.items) {
      const titleNorm = normalizeSearchText(`${entry.title} ${entry.arabicName}`);
      const hay = normalizeSearchText(
        `${entry.title} ${entry.arabicName} ${entry.city} ${entry.scope} ${(entry.specialties ?? []).join(' ')}`
      );
      const m = scoreTextMatch(q, tokens, hay, titleNorm);
      if (m <= 0) continue;
      results.push({
        id: entry.id,
        title: entry.title,
        subtitle: `${entry.city} · ${entry.scope}`,
        categoryLabel: 'دایرکتوری',
        kind: 'directory',
        route: `#/directory/${entry.itemNumber}`,
        city: entry.city,
        arabicHint: entry.arabicName,
        score: m + 10,
      });
    }
  }

  // 202 Iraqi/Administrative Glossary Terms
  if (q && dataset.glossaryPhrases?.terms) {
    let glossaryCount = 0;
    for (const term of dataset.glossaryPhrases.terms) {
      if (glossaryCount >= 8) break;
      const titleNorm = normalizeSearchText(`${term.fa} ${term.ar}`);
      const hay = normalizeSearchText(`${term.fa} ${term.ar} ${term.category}`);
      const m = scoreTextMatch(q, tokens, hay, titleNorm);
      if (m <= 0) continue;
      glossaryCount++;
      results.push({
        id: `term-${term.ar}-${glossaryCount}`,
        title: term.fa,
        subtitle: `اصطلاح عراقی (${term.category})`,
        categoryLabel: 'واژه‌نامه عراقی',
        kind: 'glossary',
        route: '#/tool/52',
        arabicHint: term.ar,
        score: m + 8,
      });
    }
  }

  // 153 Iraqi Quick Phrases (show-to-driver / clinic / market)
  if (q && dataset.glossaryPhrases?.quickPhrases) {
    let phraseCount = 0;
    for (const phrase of dataset.glossaryPhrases.quickPhrases) {
      if (phraseCount >= 6) break;
      const titleNorm = normalizeSearchText(`${phrase.fa} ${phrase.ar}`);
      const hay = normalizeSearchText(`${phrase.fa} ${phrase.ar} ${phrase.situation}`);
      const m = scoreTextMatch(q, tokens, hay, titleNorm);
      if (m <= 0) continue;
      phraseCount++;
      results.push({
        id: `phrase-${phraseCount}-${phrase.situation}`,
        title: phrase.fa,
        subtitle: `جمله کاربردی (${phrase.situation})`,
        categoryLabel: 'جمله عراقی',
        kind: 'glossary',
        route: '#/tool/52',
        arabicHint: phrase.ar,
        score: m + 6,
      });
    }
  }

  // 15 Ready-to-use Persian/Arabic Letter Templates
  if (q && dataset.templates?.templates) {
    for (const tpl of dataset.templates.templates) {
      const titleNorm = normalizeSearchText(tpl.title);
      const hay = normalizeSearchText(`${tpl.title} ${tpl.body.slice(0, 180)}`);
      const m = scoreTextMatch(q, tokens, hay, titleNorm);
      if (m <= 0) continue;
      results.push({
        id: `tpl-${tpl.id}`,
        title: `قالب آماده: ${tpl.title}`,
        subtitle: 'متن قابل ویرایش و کپی فوری برای امور اداری و ملکی',
        categoryLabel: 'قالب نامه',
        kind: 'tool',
        route: '#/tool/56',
        score: m + 12,
      });
    }
  }

  return results
    .sort((a, b) => b.score - a.score)
    .slice(0, q ? 30 : 12);
}
