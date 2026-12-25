import React from 'react';
import {
  Bookmark,
  BookOpen,
  Home,
  MapPin,
  Search,
  Settings,
} from 'lucide-react';
import { CITIES } from '../data/catalog';
import type { CityId } from '../types/data';

interface LayoutProps {
  currentRoute: string;
  city: CityId;
  onCityChange: (city: CityId) => void;
  onNavigate: (route: string) => void;
  onOpenSearch: () => void;
  fixtureActive: boolean;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({
  currentRoute,
  city,
  onCityChange,
  onNavigate,
  onOpenSearch,
  fixtureActive,
  children,
}) => {
  const isHome = currentRoute === '#/' || currentRoute === '' || currentRoute === '#';
  const isGuides =
    currentRoute.startsWith('#/newcomer') ||
    currentRoute.startsWith('#/guide/') ||
    currentRoute.startsWith('#/directory/') ||
    currentRoute.startsWith('#/guides');
  const isBookmarks = currentRoute === '#/bookmarks';

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#1C1917] dark:bg-[#111312] dark:text-[#F5F3EE]">
      {/* Top Bar */}
      <header className="no-print sticky top-0 z-30 h-14 border-b border-[#E7E2D8] dark:border-[#262B29] bg-[#FAF8F4]/95 dark:bg-[#111312]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          {/* Brand */}
          <a
            href="#/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/');
            }}
            className="ltr-inline text-lg font-bold tracking-tight text-[#0F5C5C] dark:text-[#2DD4BF] whitespace-nowrap shrink-0 min-h-[44px] flex items-center"
            aria-label="emam.my صفحه اصلی"
          >
            emam.my
          </a>

          {/* Center Controls: City + Search */}
          <div className="flex items-center gap-2 sm:gap-3 flex-1 justify-end sm:justify-center max-w-xl">
            <label className="relative flex items-center shrink-0">
              <span className="sr-only">انتخاب شهر</span>
              <MapPin
                className="w-4 h-4 text-[#0F5C5C] dark:text-[#2DD4BF] absolute right-2.5 pointer-events-none"
                aria-hidden="true"
              />
              <select
                value={city}
                onChange={(e) => onCityChange(e.target.value as CityId)}
                aria-label="انتخاب شهر پیش‌فرض"
                className="min-h-[44px] pr-8 pl-3 py-1.5 text-sm font-medium rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-white dark:bg-[#191D1B] text-[#1C1917] dark:text-[#F5F3EE] cursor-pointer"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={onOpenSearch}
              className="min-h-[44px] flex-1 sm:flex-initial sm:min-w-[230px] max-w-xs px-3 py-1.5 rounded-xl border border-[#DDD6C8] dark:border-[#2C3330] bg-white dark:bg-[#191D1B] text-[#57534E] dark:text-[#A8A29E] hover:border-[#0F5C5C] dark:hover:border-[#2DD4BF] transition-colors flex items-center justify-between gap-2 text-sm cursor-pointer"
              aria-label="جست‌وجوی سریع ابزارها و راهنماها"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">جست‌وجو (رجیستری، بطاقة السكن...)</span>
              </span>
              <kbd className="hidden md:inline-block ltr-inline text-[11px] font-mono text-[#78716C] dark:text-[#8E9692] px-1.5 py-0.5 rounded border border-[#E7E2D8] dark:border-[#2E3532]">
                Ctrl+K
              </kbd>
            </button>
          </div>

          {/* Right Action: Settings */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('#/settings')}
              className={`min-h-[44px] min-w-[44px] px-3 rounded-xl flex items-center justify-center gap-1.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                currentRoute === '#/settings'
                  ? 'bg-[#0F5C5C] text-white dark:bg-[#2DD4BF] dark:text-[#0B1716]'
                  : 'text-[#44403C] dark:text-[#D6D3D1] hover:bg-[#EFECE5] dark:hover:bg-[#1F2422]'
              }`}
              aria-label="تنظیمات و پشتیبان‌گیری"
            >
              <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">تنظیمات</span>
            </button>
          </div>
        </div>
      </header>

      {/* Fixture Mode Notice (only shown when explicitly toggled on) */}
      {fixtureActive && (
        <div
          role="status"
          className="no-print border-b border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 text-amber-950 dark:text-amber-100"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <span>
              حالت «داده آزمایشی» روشن است — ارقام و اطلاعیه‌های دارای نشان آزمایشی برای بررسی عملکرد برنامه هستند و داده رسمی محسوب نمی‌شوند.
            </span>
            <button
              type="button"
              onClick={() => onNavigate('#/settings')}
              className="underline font-medium hover:text-amber-800 dark:hover:text-amber-200 cursor-pointer"
            >
              مدیریت در تنظیمات
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-7 pb-24 md:pb-10">
        {children}
      </main>

      {/* Quiet Desktop Footer */}
      <footer className="no-print hidden md:block border-t border-[#E7E2D8] dark:border-[#262B29] py-5 text-xs text-[#57534E] dark:text-[#9CA3AF]">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between gap-4">
          <p>
            <span className="ltr-inline font-semibold text-[#0F5C5C] dark:text-[#2DD4BF]">emam.my</span> — ابزار و راهنمای روزانه ایرانیان مقیم عراق و طلاب نجف. بدون نیاز به حساب کاربری و با ذخیره‌سازی کاملاً محلی.
          </p>
          <div className="flex items-center gap-4 shrink-0">
            <a
              href="#/newcomer"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('#/newcomer');
              }}
              className="hover:text-[#0F5C5C] dark:hover:text-[#2DD4BF]"
            >
              مسیر تازه‌وارد
            </a>
            <a
              href="#/links/46"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('#/links/46');
              }}
              className="hover:text-[#0F5C5C] dark:hover:text-[#2DD4BF]"
            >
              پیوندهای رسمی
            </a>
            <a
              href="#/settings"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('#/settings');
              }}
              className="hover:text-[#0F5C5C] dark:hover:text-[#2DD4BF]"
            >
              پشتیبان و بازیابی
            </a>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="ناوبری پایین موبایل"
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 border-t border-[#E7E2D8] dark:border-[#262B29] bg-[#FAF8F4]/95 dark:bg-[#111312]/95 backdrop-blur-md"
      >
        <div className="grid grid-cols-4 h-full">
          <button
            type="button"
            onClick={() => onNavigate('#/')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
              isHome
                ? 'text-[#0F5C5C] dark:text-[#2DD4BF]'
                : 'text-[#57534E] dark:text-[#A8A29E]'
            }`}
          >
            <Home className="w-5 h-5" aria-hidden="true" />
            <span>خانه</span>
          </button>

          <button
            type="button"
            onClick={onOpenSearch}
            className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[#57534E] dark:text-[#A8A29E] cursor-pointer"
          >
            <Search className="w-5 h-5" aria-hidden="true" />
            <span>جست‌وجو</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('#/bookmarks')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
              isBookmarks
                ? 'text-[#0F5C5C] dark:text-[#2DD4BF]'
                : 'text-[#57534E] dark:text-[#A8A29E]'
            }`}
          >
            <Bookmark className="w-5 h-5" aria-hidden="true" />
            <span>نشان‌شده‌ها</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('#/guides')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
              isGuides
                ? 'text-[#0F5C5C] dark:text-[#2DD4BF]'
                : 'text-[#57534E] dark:text-[#A8A29E]'
            }`}
          >
            <BookOpen className="w-5 h-5" aria-hidden="true" />
            <span>راهنماها</span>
          </button>
        </div>
      </nav>
    </div>
  );
};
