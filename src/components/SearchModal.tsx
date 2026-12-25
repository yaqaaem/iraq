import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Search, X } from 'lucide-react';
import { runInstantSearch } from '../lib/search';
import type { CityId, LoadedDataset } from '../types/data';

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
  onSelectRoute: (route: string) => void;
  dataset: LoadedDataset;
  city: CityId;
}

const SUGGESTED_QUERIES = ['بطاقة السكن', 'رجیستری', 'کارت سکن', 'مولده', 'شهریه', 'ارز', 'تازه وارد'];

export const SearchModal: React.FC<SearchModalProps> = ({
  open,
  onClose,
  onSelectRoute,
  dataset,
  city,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(
    () => runInstantSearch(query, dataset, city),
    [query, dataset, city]
  );

  useEffect(() => {
    if (open) {
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      setQuery('');
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="جست‌وجوی فوری ابزارها و راهنماها"
      className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-6 pt-8 sm:pt-16 bg-black/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-[#DDD6C8] dark:border-[#2C3330] bg-white dark:bg-[#171B19] shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-4 py-3 border-b border-[#E7E2D8] dark:border-[#262B29]">
          <Search className="w-5 h-5 text-[#0F5C5C] dark:text-[#2DD4BF] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جست‌وجو به فارسی یا عربی: رجیستری، گمرک گوشی، بطاقة السكن، کارت سکن..."
            className="w-full min-h-[44px] bg-transparent text-sm sm:text-base text-[#1C1917] dark:text-[#F5F3EE] placeholder:text-[#78716C] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن جست‌وجو"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#57534E] dark:text-[#A8A29E] hover:bg-[#F3EFE8] dark:hover:bg-[#232927] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick suggestions */}
        {!query.trim() && (
          <div className="px-4 py-2.5 border-b border-[#EFECE5] dark:border-[#232927] flex items-center gap-2 flex-wrap text-xs">
            <span className="text-[#78716C] dark:text-[#9CA3AF]">پیشنهاد:</span>
            {SUGGESTED_QUERIES.map((sq) => (
              <button
                key={sq}
                type="button"
                onClick={() => setQuery(sq)}
                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#F5F2EB] dark:bg-[#212725] text-[#1C1917] dark:text-[#E7E5E4] hover:text-[#0F5C5C] dark:hover:text-[#2DD4BF] cursor-pointer"
              >
                {sq}
              </button>
            ))}
          </div>
        )}

        {/* Results */}
        <div className="max-h-[60vh] overflow-y-auto divide-y divide-[#F0ECE4] dark:divide-[#232927]">
          {results.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-[#57534E] dark:text-[#A8A29E]">
              موردی مطابق «{query}» پیدا نشد. عبارت کوتاه‌تر، نام عربی یا عنوان دسته را امتحان کنید.
            </div>
          ) : (
            results.map((item, idx) => (
              <button
                key={`${item.id}-${idx}`}
                type="button"
                onClick={() => {
                  onSelectRoute(item.route);
                  onClose();
                }}
                onMouseEnter={() => setActiveIndex(idx)}
                className={`w-full text-right px-4 py-3.5 min-h-[56px] flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                  idx === activeIndex
                    ? 'bg-[#F0F7F6] dark:bg-[#172826]'
                    : 'hover:bg-[#FAF8F4] dark:hover:bg-[#1D2220]'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F3EE] truncate">
                    {item.title}
                  </div>
                  <div className="mt-0.5 text-xs text-[#57534E] dark:text-[#A8A29E] flex flex-wrap items-center gap-1.5">
                    <span>{item.categoryLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{item.subtitle}</span>
                    {item.arabicHint && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#0F5C5C] dark:text-[#2DD4BF]">{item.arabicHint}</span>
                      </>
                    )}
                  </div>
                </div>
                <ArrowLeft className="w-4 h-4 text-[#78716C] shrink-0" aria-hidden="true" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
