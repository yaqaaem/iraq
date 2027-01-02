import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, BookOpenText, FileCheck2, Languages, Search, ShieldCheck, X } from 'lucide-react';
import { runInstantSearch, type SearchResultKind } from '../lib/search';
import { loadDossiersIndex, type DossierUnit } from '../lib/dossiers';
import { ACTIVE_ITEMS } from '../data/catalog';
import { getCategoryTheme, getItemIcon } from '../lib/catTheme';
import { formatFaNumber } from '../lib/text';
import type { CityId, LoadedDataset } from '../types/data';

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
  onSelectRoute: (route: string) => void;
  dataset: LoadedDataset;
  city: CityId;
}

const SUGGESTED_QUERIES = [
  'بطاقة السكن',
  'فحص الوافدین',
  'رجیستری',
  'مولده',
  'گاوصندوق',
  'شهریه',
  'دینار',
  'تازه وارد',
];

type FilterTab = 'all' | 'tool' | 'dossier' | 'glossary';

export const SearchModal: React.FC<SearchModalProps> = ({
  open,
  onClose,
  onSelectRoute,
  dataset,
  city,
}) => {
  const [query, setQuery] = useState('');
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [dossiers, setDossiers] = useState<DossierUnit[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open || dossiers.length > 0) return;
    let active = true;
    void loadDossiersIndex().then((idx) => {
      if (active && idx?.units) {
        setDossiers(idx.units);
      }
    });
    return () => {
      active = false;
    };
  }, [open, dossiers.length]);

  const rawResults = useMemo(
    () => runInstantSearch(query, dataset, city, dossiers),
    [query, dataset, city, dossiers]
  );

  const results = useMemo(() => {
    if (filterTab === 'all') return rawResults;
    if (filterTab === 'tool') {
      return rawResults.filter((r) => !r.kind || r.kind === 'tool' || r.kind === 'guide' || r.kind === 'directory');
    }
    return rawResults.filter((r) => r.kind === filterTab);
  }, [rawResults, filterTab]);

  useEffect(() => {
    if (open) {
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      setQuery('');
      setFilterTab('all');
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, filterTab]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (results.length ? (prev + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (results.length ? (prev - 1 + results.length) % results.length : 0));
      } else if (e.key === 'Enter' && results[activeIndex]) {
        e.preventDefault();
        onSelectRoute(results[activeIndex].route);
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, results, activeIndex, onClose, onSelectRoute]);

  if (!open) return null;

  const kindIcon = (kind?: SearchResultKind, route?: string) => {
    if (route === '#/vault') return ShieldCheck;
    if (kind === 'dossier') return FileCheck2;
    if (kind === 'glossary') return Languages;
    if (kind === 'guide') return BookOpenText;
    return null;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="جست‌وجوی یکپارچه ابزارها، پرونده‌ها و واژه‌نامه"
      className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-6 pt-10 sm:pt-16 bg-black/50 backdrop-blur-[2px] anim-fade"
      onClick={onClose}
    >
      <div
        className="jk-card anim-pop w-full max-w-2xl overflow-hidden shadow-[var(--sh-xl)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-[var(--edge)] bg-[var(--surface)] px-4 py-3">
          <Search className="size-5 text-[var(--ink-2)] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جست‌وجوی یکپارچه در ۹۲ ابزار، ۷۳ پرونده، ۲۰۲ واژه و ۱۵۳ جمله عراقی..."
            className="jk-raw w-full min-h-[42px] bg-transparent text-[14.5px] font-semibold text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none"
          />
          <kbd className="jk-kbd hidden sm:inline-flex">ESC</kbd>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن جست‌وجو"
            className="flex size-9 shrink-0 items-center justify-center rounded-md border border-transparent text-[var(--ink-2)] hover:border-[var(--edge)] hover:bg-[var(--surface-2)] cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Category filter bar when user types */}
        {query.trim() ? (
          <div className="border-b border-[var(--line-soft)] bg-[var(--paper-2)] px-4 py-2 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              {(
                [
                  { id: 'all', label: 'همه نتایج' },
                  { id: 'tool', label: 'ابزارها و راهنماها' },
                  { id: 'dossier', label: 'پرونده‌های مستند' },
                  { id: 'glossary', label: 'واژه‌نامه و جملات' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterTab(tab.id)}
                  className={`rounded-md border px-2.5 py-1 text-[11.5px] font-bold cursor-pointer transition-colors ${
                    filterTab === tab.id
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'border-[var(--edge)] bg-[var(--surface)] text-[var(--ink-2)] hover:text-[var(--ink)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="text-[11px] font-semibold text-[var(--ink-3)] tabular-nums">
              {formatFaNumber(results.length)} نتیجه
            </span>
          </div>
        ) : (
          <div className="border-b border-[var(--line-soft)] bg-[var(--paper-2)] px-4 py-2.5 flex items-center gap-2 flex-wrap">
            <span className="jk-label">پیشنهاد سریع:</span>
            {SUGGESTED_QUERIES.map((sq) => (
              <button
                key={sq}
                type="button"
                onClick={() => setQuery(sq)}
                className="jk-chip !min-h-[30px] !px-2.5 !text-[12px]"
              >
                {sq}
              </button>
            ))}
          </div>
        )}

        {/* Results */}
        <div className="max-h-[58vh] overflow-y-auto divide-y divide-[var(--line-soft)] bg-[var(--surface)]">
          {results.length === 0 ? (
            <div className="px-5 py-10 text-center text-[14px] font-medium text-[var(--ink-2)]">
              موردی مطابق «{query}» در این دسته پیدا نشد. عبارت کوتاه‌تر، مترادف عربی یا تب «همه نتایج» را امتحان کنید.
            </div>
          ) : (
            results.map((item, idx) => {
              const matchedCatalog = ACTIVE_ITEMS.find((i) => i.route === item.route);
              const theme = getCategoryTheme(matchedCatalog?.categoryId);
              const SpecialIcon = kindIcon(item.kind, item.route);
              const Icon = SpecialIcon
                ? SpecialIcon
                : matchedCatalog
                ? getItemIcon(matchedCatalog.id, matchedCatalog.categoryId)
                : theme.icon;

              return (
                <button
                  key={`${item.id}-${idx}`}
                  type="button"
                  onClick={() => {
                    onSelectRoute(item.route);
                    onClose();
                  }}
                  onMouseEnter={() => setActiveIndex(idx)}
                  className={`group w-full text-right px-4 py-3 min-h-[56px] flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    idx === activeIndex ? 'bg-[var(--paper-2)]' : 'hover:bg-[var(--hover)]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      aria-hidden="true"
                      className={`iy-icon-badge size-8 shrink-0 ${idx === activeIndex ? 'iy-icon-badge-active' : ''}`}
                    >
                      <Icon className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-bold text-[var(--ink)] truncate">
                        {item.title}
                      </div>
                      <div className="mt-0.5 text-[12px] font-normal text-[var(--ink-3)] flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-[var(--accent)]">{item.categoryLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{item.subtitle}</span>
                        {item.arabicHint && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-[var(--ink-2)]" lang="ar">
                              {item.arabicHint}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <ArrowLeft className="size-4 text-[var(--ink-3)] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                </button>
              );
            })
          )}
        </div>

        {/* Footer Keyboard Legend */}
        <div className="hidden sm:flex items-center justify-between border-t border-[var(--edge)] bg-[var(--paper-2)] px-4 py-2 text-[11px] font-semibold text-[var(--ink-3)]">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="jk-kbd">↑</kbd>
              <kbd className="jk-kbd">↓</kbd>
              جابه‌جایی
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="jk-kbd">↵</kbd>
              باز کردن
            </span>
          </div>
          <span>جست‌وجوی هوشمند دوزبانه (فارسی/عربی) · آفلاین</span>
        </div>
      </div>
    </div>
  );
};
