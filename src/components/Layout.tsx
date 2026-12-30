import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Bookmark,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  Compass,
  FileCheck2,
  Home,
  KeyRound,
  Layers,
  Lightbulb,
  LogOut,
  MapPin,
  Menu,
  MessageSquarePlus,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  PenSquare,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  UserCircle2,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { ACTIVE_ITEMS, CATEGORIES, CITIES } from '../data/catalog';
import buildMeta from '../build-meta.json';
import { getCategoryTheme, getItemIcon, resolveRouteMeta } from '../lib/catTheme';
import { resolveRouteDataInfo, type FeedbackContextTarget } from '../lib/feedback';
import { OfflineIndicator } from './OfflineIndicator';
import { PWAInstallButton } from './PWAInstallButton';
import { SectionDossierBanner } from './SectionDossierBanner';
import { SectionFeedbackBar } from './SectionFeedbackBar';
import type { CityId } from '../types/data';

interface LayoutProps {
  currentRoute: string;
  activeCategory: string;
  onSelectCategory: (catId: string) => void;
  city: CityId;
  onCityChange: (city: CityId) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  bookmarks: string[];
  onToggleBookmark: (itemId: string) => void;
  onNavigate: (route: string) => void;
  onOpenSearch: () => void;
  onOpenFeedback: (target: FeedbackContextTarget) => void;
  onReloadData?: () => void;
  reloadingData?: boolean;
  fixtureActive: boolean;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({
  currentRoute,
  activeCategory,
  onSelectCategory,
  city,
  onCityChange,
  theme,
  onToggleTheme,
  bookmarks,
  onToggleBookmark,
  onNavigate,
  onOpenSearch,
  onOpenFeedback,
  onReloadData,
  reloadingData,
  fixtureActive,
  children,
}) => {
  const { user, isVerified, openAuthModal, signOut } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [expandedCats, setExpandedCats] = useState<Record<string, boolean>>({});
  const [cityMenuOpen, setCityMenuOpen] = useState(false);
  const [localInfoOpen, setLocalInfoOpen] = useState(false);
  const [relatedOpen, setRelatedOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const mainScrollRef = useRef<HTMLDivElement>(null);

  const routeMeta = resolveRouteMeta(currentRoute);
  const isHome = routeMeta.isHome;
  const isBookmarks = currentRoute === '#/bookmarks';
  const isGuides = currentRoute === '#/guides' || currentRoute.startsWith('#/guide/');
  const isNewcomer = currentRoute === '#/newcomer';
  const isFeedbackPage = currentRoute === '#/feedback';
  const isPopularPage = currentRoute === '#/popular';
  const isDossiersPage = currentRoute === '#/dossiers' || currentRoute.startsWith('#/dossier/');
  const isAdminPage = currentRoute === '#/admin';
  const currentDataInfo = resolveRouteDataInfo(currentRoute, routeMeta.title);

  const sidebarCategories = CATEGORIES.map((c) => ({
    ...c,
    items: ACTIVE_ITEMS.filter((i) => i.categoryId === c.id),
    theme: getCategoryTheme(c.id),
  })).filter((c) => c.items.length > 0);

  const relatedItems =
    !isHome && routeMeta.categoryId !== 'all'
      ? ACTIVE_ITEMS.filter(
          (i) => i.categoryId === routeMeta.categoryId && String(i.id) !== routeMeta.itemId
        )
      : [];

  // Close popovers & scroll workspace top on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setCityMenuOpen(false);
    setLocalInfoOpen(false);
    setRelatedOpen(false);
    setAccountMenuOpen(false);
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTop = 0;
    }
  }, [currentRoute]);

  // Close header popovers on outside click / Escape
  useEffect(() => {
    if (!cityMenuOpen && !localInfoOpen && !relatedOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCityMenuOpen(false);
        setLocalInfoOpen(false);
        setRelatedOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cityMenuOpen, localInfoOpen, relatedOpen]);

  const toggleCatExpand = (catId: string) => {
    setExpandedCats((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  const handleCategoryClick = (catId: string) => {
    onSelectCategory(catId);
    if (!isHome) onNavigate('#/');
    setMobileMenuOpen(false);
  };

  const renderSidebarContent = (isMobileDrawer = false) => {
    const compact = !isMobileDrawer && sidebarCollapsed;

    return (
      <div className="flex h-full flex-col bg-[var(--paper-2)] text-[var(--ink)]">
        {/* Sidebar Top Brand Bar */}
        <div className="flex h-[var(--header-height)] w-full shrink-0 items-center border-b border-[var(--edge)] px-3">
          <a
            href="#/"
            onClick={(e) => {
              e.preventDefault();
              onSelectCategory('all');
              onNavigate('#/');
            }}
            aria-label="عراقیار — صفحه اصلی"
            className="flex min-w-0 items-center gap-2.5 rounded-md py-1"
          >
            <span
              data-cat="yellow"
              className="flex size-8 shrink-0 items-center justify-center rounded-[6px] border-2 border-[var(--edge-strong)] bg-[var(--cat)] text-[15px] font-black text-[#111] shadow-[var(--sh-sm)]"
            >
              ع
            </span>
            {!compact && (
              <span className="flex flex-col min-w-0">
                <span className="text-[16px] leading-none font-black tracking-tight text-[var(--ink)] truncate">
                  عراقیار
                </span>
                <span className="text-[10.5px] leading-tight font-semibold text-[var(--ink-3)] truncate mt-0.5">
                  همه چیز برای زندگی در عراق
                </span>
              </span>
            )}
          </a>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="بستن منو"
              className="ms-auto flex size-9 items-center justify-center rounded-md border-2 border-transparent hover:border-[var(--edge)] hover:bg-[var(--surface)] cursor-pointer"
            >
              <X className="size-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label={compact ? 'باز کردن منوی کناری' : 'جمع کردن منوی کناری'}
              title={compact ? 'باز کردن منوی کناری' : 'جمع کردن منوی کناری'}
              className="ms-auto flex size-8 shrink-0 items-center justify-center rounded-md border-2 border-transparent text-[var(--ink-2)] hover:border-[var(--edge)] hover:bg-[var(--surface)] cursor-pointer"
            >
              {compact ? (
                <PanelRightOpen className="size-4" />
              ) : (
                <PanelRightClose className="size-4" />
              )}
            </button>
          )}
        </div>

        {/* Sidebar Search Trigger */}
        <div className="w-full shrink-0 px-3 pt-3 pb-2">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenSearch();
            }}
            aria-label="جست‌وجو در همه ابزارها"
            className={`jk-field flex h-10 w-full items-center gap-2 rounded-md text-[13px] font-semibold shadow-[var(--sh-sm)] hover:shadow-[var(--sh)] cursor-pointer ${
              compact ? 'justify-center px-0' : 'px-2.5'
            }`}
          >
            <Search className="size-4 shrink-0 text-[var(--ink-2)]" aria-hidden="true" />
            {!compact && (
              <>
                <span className="truncate text-[var(--ink-2)]">جست‌وجوی ابزارها...</span>
                <span className="ms-auto inline-flex items-center gap-0.5 ltr-inline" aria-hidden="true">
                  <kbd className="jk-kbd">Ctrl</kbd>
                  <kbd className="jk-kbd">K</kbd>
                </span>
              </>
            )}
          </button>
        </div>

        {/* Scrollable Primary Nav + Expandable Category Tree */}
        <nav className="flex min-h-0 w-full flex-1 flex-col overflow-x-hidden overflow-y-auto px-3 pb-4">
          <div className="flex flex-col gap-0.5">
            <button
              type="button"
              onClick={() => handleCategoryClick('all')}
              title="خانه و داشبورد"
              className={`flex h-9 items-center gap-2.5 rounded-md border-2 text-[13.5px] font-bold transition-[background,border-color,transform] duration-[var(--dur-fast)] cursor-pointer ${
                compact ? 'justify-center px-0' : 'px-2'
              } ${
                isHome && activeCategory === 'all'
                  ? 'border-[var(--edge-strong)] bg-[var(--surface)] text-[var(--ink)] shadow-[var(--sh-sm)]'
                  : 'border-transparent text-[var(--ink-2)] hover:border-[var(--edge)] hover:bg-[var(--surface)] hover:text-[var(--ink)]'
              }`}
            >
              <Home className="size-4 shrink-0" aria-hidden="true" />
              {!compact && <span className="min-w-0 flex-1 truncate text-right">داشبورد</span>}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('#/bookmarks')}
              title="نشان‌شده‌ها"
              className={`flex h-9 items-center gap-2.5 rounded-md border-2 text-[13.5px] font-bold transition-[background,border-color,transform] duration-[var(--dur-fast)] cursor-pointer ${
                compact ? 'justify-center px-0' : 'px-2'
              } ${
                isBookmarks
                  ? 'border-[var(--edge-strong)] bg-[var(--surface)] text-[var(--ink)] shadow-[var(--sh-sm)]'
                  : 'border-transparent text-[var(--ink-2)] hover:border-[var(--edge)] hover:bg-[var(--surface)] hover:text-[var(--ink)]'
              }`}
            >
              <Bookmark className="size-4 shrink-0" aria-hidden="true" />
              {!compact && (
                <>
                  <span className="min-w-0 flex-1 truncate text-right">نشان‌شده‌ها</span>
                  {bookmarks.length > 0 && (
                    <span className="font-mono text-[11px] font-bold opacity-70 tabular-nums">
                      {bookmarks.length}
                    </span>
                  )}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('#/guides')}
              title="راهنماها"
              className={`flex h-9 items-center gap-2.5 rounded-md border-2 text-[13.5px] font-bold transition-[background,border-color,transform] duration-[var(--dur-fast)] cursor-pointer ${
                compact ? 'justify-center px-0' : 'px-2'
              } ${
                isGuides
                  ? 'border-[var(--edge-strong)] bg-[var(--surface)] text-[var(--ink)] shadow-[var(--sh-sm)]'
                  : 'border-transparent text-[var(--ink-2)] hover:border-[var(--edge)] hover:bg-[var(--surface)] hover:text-[var(--ink)]'
              }`}
            >
              <BookOpen className="size-4 shrink-0" aria-hidden="true" />
              {!compact && <span className="min-w-0 flex-1 truncate text-right">راهنماها</span>}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('#/dossiers')}
              title="پرونده‌های پژوهشی مستند (۲۳ واحد)"
              className={`flex h-9 items-center gap-2.5 rounded-md border-2 text-[13.5px] font-bold transition-[background,border-color,transform] duration-[var(--dur-fast)] cursor-pointer ${
                compact ? 'justify-center px-0' : 'px-2'
              } ${
                isDossiersPage
                  ? 'border-[var(--edge-strong)] bg-[var(--surface)] text-[var(--ink)] shadow-[var(--sh-sm)]'
                  : 'border-transparent text-[var(--ink-2)] hover:border-[var(--edge)] hover:bg-[var(--surface)] hover:text-[var(--ink)]'
              }`}
            >
              <FileCheck2 className="size-4 shrink-0" aria-hidden="true" />
              {!compact && (
                <>
                  <span className="min-w-0 flex-1 truncate text-right">پرونده‌های مستند</span>
                  <span className="font-mono text-[11px] font-bold opacity-70 tabular-nums">۲۳</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('#/popular')}
              title="بیشترین درخواست‌ها و آمار کلیک"
              className={`flex h-9 items-center gap-2.5 rounded-md border-2 text-[13.5px] font-bold transition-[background,border-color,transform] duration-[var(--dur-fast)] cursor-pointer ${
                compact ? 'justify-center px-0' : 'px-2'
              } ${
                isPopularPage
                  ? 'border-[var(--edge-strong)] bg-[var(--surface)] text-[var(--ink)] shadow-[var(--sh-sm)]'
                  : 'border-transparent text-[var(--ink-2)] hover:border-[var(--edge)] hover:bg-[var(--surface)] hover:text-[var(--ink)]'
              }`}
            >
              <BarChart3 className="size-4 shrink-0" aria-hidden="true" />
              {!compact && (
                <span className="min-w-0 flex-1 truncate text-right">بیشترین درخواست‌ها</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('#/feedback')}
              title="اصلاح محتوا و پیشنهاد بخش جدید"
              className={`flex h-9 items-center gap-2.5 rounded-md border-2 text-[13.5px] font-bold transition-[background,border-color,transform] duration-[var(--dur-fast)] cursor-pointer ${
                compact ? 'justify-center px-0' : 'px-2'
              } ${
                isFeedbackPage
                  ? 'border-[var(--edge-strong)] bg-[var(--surface)] text-[var(--ink)] shadow-[var(--sh-sm)]'
                  : 'border-transparent text-[var(--ink-2)] hover:border-[var(--edge)] hover:bg-[var(--surface)] hover:text-[var(--ink)]'
              }`}
            >
              <MessageSquarePlus className="size-4 shrink-0" aria-hidden="true" />
              {!compact && (
                <span className="min-w-0 flex-1 truncate text-right">اصلاح و پیشنهاد</span>
              )}
            </button>
          </div>

          <div className="my-2.5 h-px bg-[var(--edge)]" />

          {!compact && (
            <div className="mb-1.5 px-2 jk-label">دسته‌بندی ابزارها</div>
          )}

          <ul className="flex flex-col gap-0.5">
            {sidebarCategories.map((cat) => {
              const Icon = cat.theme.icon;
              const isSelected = isHome && activeCategory === cat.id;
              const isExpanded = Boolean(expandedCats[cat.id]);

              return (
                <li key={cat.id} data-cat={cat.theme.catKey}>
                  <div
                    className={`group flex h-9 items-center rounded-md border-2 transition-colors ${
                      isSelected
                        ? 'border-[var(--edge-strong)] bg-[var(--surface)] shadow-[var(--sh-sm)]'
                        : 'border-transparent hover:border-[var(--edge)] hover:bg-[var(--surface)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleCategoryClick(cat.id)}
                      title={cat.shortTitle}
                      className={`flex h-full min-w-0 flex-1 items-center gap-2.5 text-[13px] font-bold cursor-pointer ${
                        compact ? 'justify-center px-0' : 'ps-2 pe-1'
                      }`}
                    >
                      <span
                        className="flex size-5 shrink-0 items-center justify-center rounded-[4px] border-[1.5px] border-[var(--edge-strong)] bg-[var(--cat)] text-[#111]"
                        aria-hidden="true"
                      >
                        <Icon className="size-3" />
                      </span>
                      {!compact && (
                        <>
                          <span className="truncate text-right">{cat.shortTitle}</span>
                          <span className="ms-auto font-mono text-[11px] font-bold opacity-70 tabular-nums">
                            {cat.items.length}
                          </span>
                        </>
                      )}
                    </button>

                    {!compact && (
                      <button
                        type="button"
                        onClick={() => toggleCatExpand(cat.id)}
                        aria-label={`باز کردن زیرمجموعه ${cat.shortTitle}`}
                        aria-expanded={isExpanded}
                        className="ms-0.5 me-0.5 flex size-7 shrink-0 items-center justify-center rounded-[4px] hover:bg-[rgb(var(--ink-rgb)/0.09)] cursor-pointer"
                      >
                        <ChevronLeft
                          className={`size-3.5 transition-transform duration-[var(--dur-fast)] ${
                            isExpanded ? '-rotate-90' : ''
                          }`}
                        />
                      </button>
                    )}
                  </div>

                  {!compact && isExpanded && (
                    <ul className="mt-0.5 mb-1.5 me-1 ms-3.5 border-s border-[var(--edge)] ps-2 space-y-0.5 anim-fade">
                      {cat.items.map((item) => {
                        const activeItem = currentRoute === item.route;
                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              onClick={() => onNavigate(item.route)}
                              className={`w-full text-right rounded-md px-2 py-1.5 text-[12px] font-semibold transition-colors truncate cursor-pointer ${
                                activeItem
                                  ? 'bg-[var(--cat-soft)] text-[var(--ink)] font-bold'
                                  : 'text-[var(--ink-2)] hover:bg-[var(--surface)] hover:text-[var(--ink)]'
                              }`}
                            >
                              {item.outcomeTitle}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Sidebar Footer (Jellykit highlighted CTA + quiet links) */}
        <div className="flex w-full shrink-0 flex-col gap-1 border-t border-[var(--edge)] px-3 py-2.5">
          <button
            type="button"
            onClick={() => onNavigate('#/newcomer')}
            title="تازه وارد عراق شده‌ام"
            className={`flex h-9 items-center gap-2 rounded-md border border-[var(--edge-strong)] bg-[var(--yellow)] text-[13px] font-extrabold text-[#111] shadow-[var(--sh-sm)] transition-[transform,box-shadow] duration-[var(--dur-fast)] hover:-translate-x-px hover:-translate-y-px hover:shadow-[var(--sh)] active:translate-y-0 cursor-pointer ${
              compact ? 'justify-center px-0' : 'px-2.5'
            } ${isNewcomer ? 'ring-2 ring-[var(--ink)]' : ''}`}
          >
            <Compass className="size-4 shrink-0" aria-hidden="true" />
            {!compact && <span className="min-w-0 flex-1 truncate text-right">تازه وارد عراق شده‌ام</span>}
          </button>

          {!compact && (
            <div className="flex flex-wrap items-center gap-x-1 gap-y-0.5 pt-1 text-[11.5px] font-semibold text-[var(--ink-3)]">
              <button
                type="button"
                onClick={() => onNavigate('#/links/46')}
                className="rounded-md px-1.5 py-1 hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
              >
                پیوندهای رسمی
              </button>
              <button
                type="button"
                onClick={() => onNavigate('#/settings')}
                className="rounded-md px-1.5 py-1 hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
              >
                پشتیبان‌گیری
              </button>
              <span className="ms-auto ltr-inline font-mono text-[10.5px] opacity-80">
                v{buildMeta.version}
              </span>
            </div>
          )}
        </div>
      </div>
    );
  };

  const RouteIcon = routeMeta.icon;
  const isCurrentBookmarked = routeMeta.itemId ? bookmarks.includes(routeMeta.itemId) : false;

  return (
    <div className="min-h-screen md:h-screen md:overflow-hidden flex bg-[var(--paper)] text-[var(--ink)]">
      {/* Desktop Collapsible Sidebar (Jellykit Exact Architecture) */}
      <aside
        aria-label="ناوبری اصلی"
        className={`no-print relative z-20 hidden md:flex h-full shrink-0 flex-col border-e border-[var(--edge)] transition-[width] duration-[var(--dur)] ease-[var(--ease)] ${
          sidebarCollapsed ? 'w-[64px]' : 'w-[var(--sidebar-width)]'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Slide-Over Sidebar Drawer */}
      {mobileMenuOpen && (
        <div
          className="no-print md:hidden fixed inset-0 z-50 flex bg-black/45 backdrop-blur-[2px] anim-fade"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="h-full w-[280px] max-w-[85vw] border-e border-[var(--edge)] shadow-[var(--sh-xl)]"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarContent(true)}
          </div>
        </div>
      )}

      {/* Main Column: Sticky Workspace Header + Scrollable Content */}
      <div className="flex min-w-0 flex-1 flex-col md:h-full md:overflow-hidden">
        {/* Jellykit Workspace Top Header */}
        <header
          data-cat={routeMeta.catKey}
          className="no-print sticky top-0 z-30 flex h-[var(--header-height)] shrink-0 items-center gap-2.5 border-b border-[var(--edge)] bg-[var(--surface)] px-3 md:px-6"
        >
          {/* Mobile Drawer Trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="باز کردن منو"
            className="flex md:hidden size-9 shrink-0 items-center justify-center rounded-md border border-[var(--edge)] bg-[var(--surface)] shadow-[var(--sh-sm)] cursor-pointer"
          >
            <Menu className="size-4" />
          </button>

          {/* Left/Start Context: Dashboard Header OR Active Tool Breadcrumb */}
          {isHome ? (
            <div className="flex items-center gap-3 min-w-0">
              <span className="hidden sm:inline jk-label whitespace-nowrap">داشبورد</span>
              <span className="hidden sm:inline-block h-4 w-px bg-[var(--edge-strong)]" aria-hidden="true" />
              <button
                type="button"
                onClick={onOpenSearch}
                className="hidden sm:inline-flex items-center gap-2 text-[12px] font-semibold text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer"
              >
                <span className="inline-flex items-center gap-0.5 ltr-inline" aria-hidden="true">
                  <kbd className="jk-kbd">Ctrl</kbd>
                  <kbd className="jk-kbd">K</kbd>
                </span>
                <span>جست‌وجوی سریع</span>
              </button>
              <span className="sm:hidden text-[15px] font-black whitespace-nowrap">عراقیار</span>
            </div>
          ) : (
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                data-cat={routeMeta.catKey}
                aria-hidden="true"
                className="hidden sm:flex size-9 shrink-0 items-center justify-center rounded-[6px] border-2 border-[var(--edge-strong)] bg-[var(--cat)] text-[#111]"
              >
                <RouteIcon className="size-4" />
              </span>
              <div className="min-w-0">
                <nav aria-label="مسیر صفحه" className="hidden sm:block leading-none">
                  <button
                    type="button"
                    onClick={() => handleCategoryClick(routeMeta.categoryId)}
                    className="jk-label hover:underline hover:decoration-2 hover:underline-offset-2 cursor-pointer"
                  >
                    {routeMeta.categoryTitle}
                  </button>
                </nav>
                <h1 className="truncate text-[14.5px] sm:text-[16px] leading-tight font-extrabold tracking-tight">
                  {routeMeta.title}
                </h1>
              </div>

              {routeMeta.itemId && (
                <button
                  type="button"
                  onClick={() => onToggleBookmark(routeMeta.itemId!)}
                  aria-label={isCurrentBookmarked ? 'حذف از نشان‌شده‌ها' : 'افزودن به نشان‌شده‌ها'}
                  aria-pressed={isCurrentBookmarked}
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-[var(--ink-2)] hover:bg-[var(--hover)] hover:text-[var(--ink)] transition-colors [&>svg]:transition-transform active:[&>svg]:scale-75 cursor-pointer"
                >
                  <Bookmark
                    className="size-4"
                    fill={isCurrentBookmarked ? 'currentColor' : 'none'}
                  />
                </button>
              )}

              {relatedItems.length > 0 && (
                <div className="relative hidden md:block">
                  <button
                    type="button"
                    onClick={() => {
                      setRelatedOpen((v) => !v);
                      setCityMenuOpen(false);
                      setLocalInfoOpen(false);
                    }}
                    aria-expanded={relatedOpen}
                    className="flex h-8 items-center gap-1.5 rounded-md border-2 border-transparent px-2 text-[11.5px] font-bold text-[var(--ink-2)] hover:border-[var(--edge)] hover:text-[var(--ink)] transition-colors cursor-pointer"
                  >
                    <Layers className="size-3.5" />
                    <span>مرتبط ({relatedItems.length})</span>
                  </button>

                  {relatedOpen && (
                    <div className="jk-card anim-pop absolute start-0 top-full mt-2 w-64 p-1.5 z-50">
                      <div className="px-2 py-1 jk-label">ابزارهای هم‌دسته</div>
                      {relatedItems.map((rel) => {
                        const RelIcon = getItemIcon(rel.id, rel.categoryId);
                        return (
                          <button
                            key={rel.id}
                            type="button"
                            onClick={() => onNavigate(rel.route)}
                            className="w-full flex items-center gap-2 rounded-md px-2 py-2 text-right text-[12.5px] font-bold hover:bg-[var(--surface-2)] cursor-pointer"
                          >
                            <span
                              data-cat={routeMeta.catKey}
                              className="flex size-6 shrink-0 items-center justify-center rounded-[4px] border border-[var(--edge-strong)] bg-[var(--cat)] text-[#111]"
                            >
                              <RelIcon className="size-3.5" />
                            </span>
                            <span className="truncate">{rel.outcomeTitle}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Far End Action Cluster (Exact Jellykit Header Buttons) */}
          <div className="ms-auto flex items-center gap-2 shrink-0">
            {/* City Selector Button (Jellykit Language Switcher Style) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setCityMenuOpen((v) => !v);
                  setLocalInfoOpen(false);
                  setRelatedOpen(false);
                }}
                aria-expanded={cityMenuOpen}
                aria-label="انتخاب شهر فعال"
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border-2 border-[var(--edge)] bg-[var(--surface)] px-2 text-[12px] font-extrabold shadow-[var(--sh-sm)] hover:bg-[var(--hover)] whitespace-nowrap cursor-pointer"
              >
                <MapPin className="size-3.5 text-[var(--ink-2)]" aria-hidden="true" />
                <span>{city}</span>
                <ChevronDown
                  className={`size-3.5 transition-transform ${cityMenuOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {cityMenuOpen && (
                <div className="jk-card anim-pop absolute end-0 top-full mt-2 w-44 p-1.5 z-50">
                  <div className="px-2 py-1 jk-label">شهر پیش‌فرض</div>
                  {CITIES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        onCityChange(c);
                        setCityMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between rounded-md px-2.5 py-1.5 text-[13px] font-bold cursor-pointer ${
                        city === c
                          ? 'bg-[var(--ink)] text-[var(--paper)]'
                          : 'hover:bg-[var(--surface-2)] text-[var(--ink)]'
                      }`}
                    >
                      <span>{c}</span>
                      {city === c && <span className="text-[11px]">فعال</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Mint "Local" Indicator Button (Jellykit Signature Control) */}
            <div className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => {
                  setLocalInfoOpen((v) => !v);
                  setCityMenuOpen(false);
                  setRelatedOpen(false);
                }}
                aria-expanded={localInfoOpen}
                className="flex h-8 items-center gap-1.5 rounded-md border border-[var(--edge-strong)] bg-[var(--mint)] px-2.5 text-[12px] font-extrabold text-[#111] shadow-[var(--sh-sm)] transition-transform hover:-translate-x-px hover:-translate-y-px active:translate-y-0.5 active:shadow-none cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="size-3.5" aria-hidden="true" />
                <span>پردازش محلی</span>
              </button>

              {localInfoOpen && (
                <div className="jk-card anim-pop absolute end-0 top-full mt-2 w-72 p-4 z-50 space-y-2 text-[12.5px]">
                  <div className="flex items-center gap-2 font-extrabold text-[var(--ink)]">
                    <ShieldCheck className="size-4 text-[var(--success)]" />
                    <span>شفافیت حریم خصوصی</span>
                  </div>
                  <p className="text-[var(--ink-2)] leading-relaxed">
                    ابزارهای محاسباتی، فایل‌های PDF، واترمارک، چک‌لیست‌ها و بودجه به‌صورت کامل روی دستگاه شما پردازش می‌شوند و جایی ذخیره نمی‌شوند. تنها در تابلوهای جامعه (با ورود اختیاری) و استعلام نرخ پروازها و آمار محبوبیت از سرویس آنلاین استفاده می‌شود.
                  </p>
                </div>
              )}
            </div>

            {/* In-App PWA Install Prompt */}
            <PWAInstallButton />

            {/* Account / Sign-In Button */}
            <div className="relative">
              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen((v) => !v);
                      setCityMenuOpen(false);
                      setLocalInfoOpen(false);
                      setRelatedOpen(false);
                    }}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border-2 border-[var(--edge)] bg-[var(--surface)] px-2 text-[12px] font-extrabold shadow-[var(--sh-sm)] hover:bg-[var(--hover)] whitespace-nowrap cursor-pointer"
                  >
                    <UserCircle2 className="size-3.5 text-emerald-700 dark:text-emerald-400" />
                    <span className="hidden sm:inline max-w-[96px] truncate">
                      {user.displayName || user.email?.split('@')[0] || 'حساب من'}
                    </span>
                  </button>
                  {accountMenuOpen && (
                    <div className="jk-card anim-pop absolute end-0 top-full mt-2 w-56 p-2 z-50 space-y-1.5 text-xs">
                      <div className="px-2 py-1 border-b border-[var(--line-soft)]">
                        <div className="font-black text-[var(--ink)] truncate">
                          {user.displayName || 'کاربر عراقیار'}
                        </div>
                        <div className="text-[11px] text-[var(--ink-3)] truncate" dir="ltr">
                          {user.email}
                        </div>
                        {!isVerified && (
                          <button
                            type="button"
                            onClick={() => {
                              setAccountMenuOpen(false);
                              openAuthModal();
                            }}
                            className="mt-1 text-[11px] font-extrabold text-amber-700 dark:text-amber-400 underline cursor-pointer"
                          >
                            ایمیل تأیید نشده — تأیید کنید
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          void signOut();
                        }}
                        className="w-full flex items-center gap-2 rounded-md px-2 py-1.5 text-right font-bold text-rose-700 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <LogOut className="size-3.5" />
                        <span>خروج از حساب</span>
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={openAuthModal}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-[var(--edge-strong)] bg-[var(--yellow)] px-2.5 text-[12px] font-extrabold text-[#111] shadow-[var(--sh-sm)] hover:-translate-y-px cursor-pointer whitespace-nowrap"
                >
                  <KeyRound className="size-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">حساب کاربری</span>
                </button>
              )}
            </div>

            {/* Mobile Quick Search Button */}
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="جست‌وجوی سریع"
              className="flex sm:hidden size-8 items-center justify-center rounded-md border border-[var(--edge)] bg-[var(--surface)] shadow-[var(--sh-sm)] cursor-pointer"
            >
              <Search className="size-4" />
            </button>

            {/* Light / Dark Theme Toggle (Exact Jellykit Square Press Button) */}
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'تغییر به حالت روشن' : 'تغییر به حالت تاریک'}
              title={theme === 'dark' ? 'حالت روشن' : 'حالت تاریک'}
              className="flex size-8 items-center justify-center rounded-md border border-[var(--edge)] bg-[var(--surface)] shadow-[var(--sh-sm)] transition-transform hover:-translate-x-px hover:-translate-y-px active:translate-y-0.5 active:shadow-none cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>

            {/* Settings Button */}
            <button
              type="button"
              onClick={() => onNavigate('#/settings')}
              aria-label="تنظیمات و پشتیبان‌گیری"
              title="تنظیمات"
              className={`flex size-8 items-center justify-center rounded-md border shadow-[var(--sh-sm)] transition-transform hover:-translate-x-px hover:-translate-y-px active:translate-y-0.5 active:shadow-none cursor-pointer ${
                currentRoute === '#/settings'
                  ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]'
                  : 'border-[var(--edge)] bg-[var(--surface)] text-[var(--ink)]'
              }`}
            >
              <Settings className="size-4" />
            </button>
          </div>
        </header>

        {/* Honest Offline Connectivity Banner */}
        <OfflineIndicator />

        {/* Fixture Mode Banner (only if explicitly enabled in Settings) */}
        {fixtureActive && (
          <div
            role="status"
            className="no-print border-b border-[var(--edge)] bg-[var(--yellow)]/45 text-[var(--ink)] px-4 md:px-8 py-2 text-xs font-semibold flex flex-wrap items-center justify-between gap-2"
          >
            <span>
              حالت «داده آزمایشی» روشن است — ارقام و اطلاعیه‌های آزمایشی صرفاً برای بررسی برنامه هستند.
            </span>
            <button
              type="button"
              onClick={() => onNavigate('#/settings')}
              className="underline decoration-2 underline-offset-2 font-extrabold cursor-pointer"
            >
              مدیریت در تنظیمات
            </button>
          </div>
        )}

        {/* Scrollable Workspace Content */}
        <div ref={mainScrollRef} className="flex-1 overflow-y-auto">
          <main
            key={currentRoute}
            data-cat={routeMeta.catKey}
            className={`jk-workspace anim-workspace mx-auto w-full px-4 pt-5 pb-12 md:px-8 md:pt-8 ${
              isHome ? 'max-w-[1320px]' : 'max-w-[1160px]'
            }`}
          >
            {children}

            {!isHome && !isDossiersPage && !isAdminPage && (
              <SectionDossierBanner route={currentRoute} onNavigate={onNavigate} />
            )}

            {!isHome && !isFeedbackPage && !isAdminPage && (
              <SectionFeedbackBar
                route={currentRoute}
                sectionTitle={routeMeta.title}
                onOpenFeedback={onOpenFeedback}
                onReloadData={onReloadData}
                reloadingData={reloadingData}
              />
            )}
          </main>

          {/* Global Footer: Participation Hub + Site Links + Version */}
          <footer className="no-print border-t border-[var(--edge)] bg-[var(--paper-2)]/80 py-7 pb-24 md:pb-8 text-xs text-[var(--ink-3)]">
            <div className="mx-auto max-w-[1320px] px-4 md:px-8 space-y-5">
              {/* Global Suggestion & Content Correction Strip */}
              <div className="jk-card p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-sm sm:text-base font-black text-[var(--ink)]">
                    مشارکت در تکمیل و اصلاح محتوای عراقیار
                  </div>
                  <p className="text-xs text-[var(--ink-2)] leading-relaxed max-w-2xl">
                    محتوای عراقیار به‌صورت مستمر بازبینی و به‌روزرسانی می‌شود. اگر در بخش‌های فعلی خطا یا تغییری می‌بینید یا ایده بخش و ابزار تازه‌ای برای زندگی در عراق دارید، همین‌جا ثبت کنید.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenFeedback({
                        route: currentRoute,
                        sectionTitle: currentDataInfo.sectionTitle,
                        dataFile: currentDataInfo.dataFile,
                        defaultKind: 'content_correction',
                      })
                    }
                    className="jk-btn jk-btn-primary !min-h-[40px] !px-3.5 !text-xs whitespace-nowrap"
                  >
                    <PenSquare className="size-3.5" aria-hidden="true" />
                    <span>اصلاح محتوای بخش فعلی</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onOpenFeedback({
                        route: '#/',
                        sectionTitle: 'پیشنهاد بخش یا ابزار جدید',
                        dataFile: 'data/site.json',
                        defaultKind: 'new_section',
                      })
                    }
                    className="jk-btn jk-btn-gold !min-h-[40px] !px-3.5 !text-xs whitespace-nowrap"
                  >
                    <Lightbulb className="size-3.5" aria-hidden="true" />
                    <span>پیشنهاد بخش یا ابزار جدید</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigate('#/feedback')}
                    className="jk-btn !min-h-[40px] !px-3.5 !text-xs whitespace-nowrap"
                  >
                    <MessageSquarePlus className="size-3.5" aria-hidden="true" />
                    <span>مرکز اصلاحات و پیشنهادات</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[var(--ink)]">
                    <span className="text-sm font-black">عراقیار</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-xs font-semibold">همه چیز برای زندگی در عراق</span>
                  </div>
                  <p className="leading-relaxed">
                    این وب‌سایت در دست بهبود و تکمیل مداوم است و ابزارها و راهنماهای تازه‌ای به آن اضافه می‌شود؛ خوشحال می‌شویم مجدداً به ما سر بزنید.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0 font-bold text-[var(--ink-2)]">
                  <button
                    type="button"
                    onClick={() => onNavigate('#/newcomer')}
                    className="hover:text-[var(--ink)] underline-offset-4 hover:underline cursor-pointer"
                  >
                    مسیر تازه‌وارد
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('#/links/46')}
                    className="hover:text-[var(--ink)] underline-offset-4 hover:underline cursor-pointer"
                  >
                    پیوندهای رسمی
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('#/feedback')}
                    className="hover:text-[var(--ink)] underline-offset-4 hover:underline cursor-pointer"
                  >
                    اصلاح محتوا و پیشنهادات
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('#/settings')}
                    className="hover:text-[var(--ink)] underline-offset-4 hover:underline cursor-pointer"
                  >
                    پشتیبان و تنظیمات
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('#/admin')}
                    className="hover:text-[var(--ink)] underline-offset-4 hover:underline cursor-pointer opacity-75"
                  >
                    بازبینی محتوا
                  </button>
                </div>
              </div>

              <div className="pt-2.5 border-t border-[var(--line-soft)] flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>
                    نسخه{' '}
                    <span className="ltr-inline font-mono font-bold text-[var(--ink)]">
                      v{buildMeta.version}
                    </span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>تاریخ آخرین نسخه: {buildMeta.builtAtFa}</span>
                  <span aria-hidden="true">·</span>
                  <span className="ltr-inline font-mono">IraqYar · emam.my</span>
                  <span aria-hidden="true">·</span>
                  <span lang="ar">عراقيار</span>
                </div>
                <span>ابزارهای محاسباتی و PDF کاملاً محلی در مرورگر · تابلوهای جامعه با حساب کاربری اختیاری</span>
              </div>
            </div>
          </footer>
        </div>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="ناوبری پایین موبایل"
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 border-t border-[var(--edge)] bg-[var(--surface)]/95 backdrop-blur-md"
      >
        <div className="grid grid-cols-4 h-full">
          <button
            type="button"
            onClick={() => handleCategoryClick('all')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
              isHome ? 'text-[var(--ink)]' : 'text-[var(--ink-3)]'
            }`}
          >
            <Home className="w-5 h-5" aria-hidden="true" />
            <span>داشبورد</span>
          </button>

          <button
            type="button"
            onClick={onOpenSearch}
            className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold text-[var(--ink-3)] cursor-pointer"
          >
            <Search className="w-5 h-5" aria-hidden="true" />
            <span>جست‌وجو</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('#/bookmarks')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
              isBookmarks ? 'text-[var(--ink)]' : 'text-[var(--ink-3)]'
            }`}
          >
            <Bookmark className="w-5 h-5" aria-hidden="true" />
            <span>نشان‌شده‌ها</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('#/guides')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
              isGuides ? 'text-[var(--ink)]' : 'text-[var(--ink-3)]'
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
