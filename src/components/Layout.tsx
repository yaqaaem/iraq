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
  PanelRightClose,
  PanelRightOpen,
  PenSquare,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserCircle2,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { ACTIVE_ITEMS, CATEGORIES, CITIES } from '../data/catalog';
import buildMeta from '../build-meta.json';
import { getCategoryTheme, getItemIcon, resolveRouteMeta } from '../lib/catTheme';
import { resolveRouteDataInfo, type FeedbackContextTarget } from '../lib/feedback';
import { formatFaNumber } from '../lib/text';
import type { ColorMode, VisualThemeId } from '../lib/themeManager';
import { OfflineIndicator } from './OfflineIndicator';
import { PWAInstallButton } from './PWAInstallButton';
import { SectionDossierBanner } from './SectionDossierBanner';
import { SectionFeedbackBar } from './SectionFeedbackBar';
import { ThemeSwitcherMenu } from './ThemeSwitcherMenu';
import type { CityId } from '../types/data';

interface LayoutProps {
  currentRoute: string;
  activeCategory: string;
  onSelectCategory: (catId: string) => void;
  city: CityId;
  onCityChange: (city: CityId) => void;
  theme: ColorMode;
  visualTheme: VisualThemeId;
  onToggleTheme: () => void;
  onSelectColorMode: (mode: ColorMode) => void;
  onSelectVisualTheme: (visualTheme: VisualThemeId) => void;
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
  visualTheme,
  onSelectColorMode,
  onSelectVisualTheme,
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
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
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

  useEffect(() => {
    setMobileMenuOpen(false);
    setCityMenuOpen(false);
    setThemeMenuOpen(false);
    setRelatedOpen(false);
    setAccountMenuOpen(false);
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTop = 0;
    }
  }, [currentRoute]);

  useEffect(() => {
    if (!cityMenuOpen && !relatedOpen && !accountMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCityMenuOpen(false);
        setRelatedOpen(false);
        setAccountMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cityMenuOpen, relatedOpen, accountMenuOpen]);

  const toggleCatExpand = (catId: string) => {
    setExpandedCats((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  const handleCategoryClick = (catId: string) => {
    onSelectCategory(catId);
    if (!isHome) onNavigate('#/');
    setMobileMenuOpen(false);
  };

  const closeAllMenus = () => {
    setCityMenuOpen(false);
    setThemeMenuOpen(false);
    setRelatedOpen(false);
    setAccountMenuOpen(false);
  };

  const renderSidebarContent = (isMobileDrawer = false) => {
    const compact = !isMobileDrawer && sidebarCollapsed;

    const navBtnClass = (active: boolean) =>
      `flex h-9 items-center gap-2.5 rounded-[var(--r-sm)] text-[13px] transition-colors cursor-pointer ${
        compact ? 'justify-center px-0' : 'px-2.5'
      } ${
        active
          ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-bold'
          : 'text-[var(--ink-2)] font-medium hover:bg-[var(--hover)] hover:text-[var(--ink)]'
      }`;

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
            className="flex min-w-0 items-center gap-2.5 rounded-[var(--r-sm)] py-1"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-[var(--r-sm)] bg-[var(--accent)] text-[15px] font-extrabold text-[var(--accent-fg)]">
              ع
            </span>
            {!compact && (
              <span className="flex flex-col min-w-0">
                <span className="text-[15.5px] leading-none font-extrabold tracking-tight text-[var(--ink)] truncate">
                  عراقیار
                </span>
                <span className="text-[10.5px] leading-tight font-medium text-[var(--ink-3)] truncate mt-1">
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
              className="ms-auto flex size-9 items-center justify-center rounded-[var(--r-sm)] text-[var(--ink-2)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
            >
              <X className="size-4" strokeWidth={1.75} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label={compact ? 'باز کردن منوی کناری' : 'جمع کردن منوی کناری'}
              title={compact ? 'باز کردن منوی کناری' : 'جمع کردن منوی کناری'}
              className="ms-auto flex size-8 shrink-0 items-center justify-center rounded-[var(--r-sm)] text-[var(--ink-3)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
            >
              {compact ? (
                <PanelRightOpen className="size-4" strokeWidth={1.75} />
              ) : (
                <PanelRightClose className="size-4" strokeWidth={1.75} />
              )}
            </button>
          )}
        </div>

        {/* Sidebar Quick Search Trigger */}
        <div className="w-full shrink-0 px-3 pt-3 pb-2">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenSearch();
            }}
            aria-label="جست‌وجو در همه ابزارها"
            className={`jk-field flex h-9 w-full items-center gap-2 text-[12.5px] font-medium cursor-pointer ${
              compact ? 'justify-center px-0' : 'px-2.5'
            }`}
          >
            <Search className="size-4 shrink-0 text-[var(--ink-3)]" strokeWidth={1.75} aria-hidden="true" />
            {!compact && (
              <>
                <span className="truncate text-[var(--ink-3)]">جست‌وجوی ابزارها...</span>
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
              className={navBtnClass(isHome && activeCategory === 'all')}
            >
              <Home className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              {!compact && <span className="min-w-0 flex-1 truncate text-right">داشبورد</span>}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('#/scenario/my-iraqyar')}
              title="عراقیار من — میز کار شخصی"
              className={navBtnClass(currentRoute === '#/scenario/my-iraqyar')}
            >
              <UserCheck className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              {!compact && <span className="min-w-0 flex-1 truncate text-right">عراقیار من</span>}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('#/scenario/assistant')}
              title="دستیار هوشمند مستند و پرسش‌های پرتکرار"
              className={navBtnClass(currentRoute === '#/scenario/assistant')}
            >
              <Sparkles className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              {!compact && <span className="min-w-0 flex-1 truncate text-right">دستیار مستند</span>}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('#/bookmarks')}
              title="نشان‌شده‌ها"
              className={navBtnClass(isBookmarks)}
            >
              <Bookmark className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              {!compact && (
                <>
                  <span className="min-w-0 flex-1 truncate text-right">نشان‌شده‌ها</span>
                  {bookmarks.length > 0 && (
                    <span className="text-[11px] font-semibold text-[var(--ink-3)] tabular-nums">
                      {formatFaNumber(bookmarks.length)}
                    </span>
                  )}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('#/guides')}
              title="راهنماها"
              className={navBtnClass(isGuides)}
            >
              <BookOpen className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              {!compact && <span className="min-w-0 flex-1 truncate text-right">راهنماها</span>}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('#/dossiers')}
              title="پرونده‌های پژوهشی مستند (۲۳ واحد)"
              className={navBtnClass(isDossiersPage)}
            >
              <FileCheck2 className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              {!compact && (
                <>
                  <span className="min-w-0 flex-1 truncate text-right">پرونده‌های مستند</span>
                  <span className="text-[11px] font-semibold text-[var(--ink-3)] tabular-nums">۲۳</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('#/popular')}
              title="بیشترین درخواست‌ها و آمار کلیک"
              className={navBtnClass(isPopularPage)}
            >
              <BarChart3 className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              {!compact && (
                <span className="min-w-0 flex-1 truncate text-right">بیشترین درخواست‌ها</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('#/feedback')}
              title="اصلاح محتوا و پیشنهاد بخش جدید"
              className={navBtnClass(isFeedbackPage)}
            >
              <MessageSquarePlus className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              {!compact && (
                <span className="min-w-0 flex-1 truncate text-right">اصلاح و پیشنهاد</span>
              )}
            </button>
          </div>

          <div className="my-3 h-px bg-[var(--edge)]" />

          {!compact && (
            <div className="mb-1.5 px-2.5 jk-label">دسته‌بندی خدمات</div>
          )}

          <ul className="flex flex-col gap-0.5">
            {sidebarCategories.map((cat) => {
              const Icon = cat.theme.icon;
              const isSelected = isHome && activeCategory === cat.id;
              const isExpanded = Boolean(expandedCats[cat.id]);

              return (
                <li key={cat.id}>
                  <div
                    className={`group flex h-9 items-center rounded-[var(--r-sm)] transition-colors ${
                      isSelected
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'text-[var(--ink-2)] hover:bg-[var(--hover)] hover:text-[var(--ink)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleCategoryClick(cat.id)}
                      title={cat.shortTitle}
                      className={`flex h-full min-w-0 flex-1 items-center gap-2.5 text-[12.5px] cursor-pointer ${
                        isSelected ? 'font-bold' : 'font-medium'
                      } ${compact ? 'justify-center px-0' : 'ps-2.5 pe-1'}`}
                    >
                      <Icon
                        className={`size-4 shrink-0 ${
                          isSelected ? 'text-[var(--accent)]' : 'text-[var(--ink-3)] group-hover:text-[var(--ink)]'
                        }`}
                        aria-hidden="true"
                      />
                      {!compact && (
                        <>
                          <span className="truncate text-right">{cat.shortTitle}</span>
                          <span className="ms-auto text-[11px] font-medium text-[var(--ink-3)] tabular-nums">
                            {formatFaNumber(cat.items.length)}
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
                        className="ms-0.5 me-0.5 flex size-7 shrink-0 items-center justify-center rounded-[4px] text-[var(--ink-3)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
                      >
                        <ChevronLeft
                          className={`size-3.5 transition-transform duration-[var(--dur-fast)] ${
                            isExpanded ? '-rotate-90' : ''
                          }`}
                          strokeWidth={1.75}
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
                              className={`w-full text-right rounded-[var(--r-sm)] px-2 py-1.5 text-[12px] transition-colors truncate cursor-pointer ${
                                activeItem
                                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-bold'
                                  : 'font-medium text-[var(--ink-2)] hover:bg-[var(--hover)] hover:text-[var(--ink)]'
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

        {/* Sidebar Footer */}
        <div className="flex w-full shrink-0 flex-col gap-2 border-t border-[var(--edge)] px-3 py-2.5">
          <button
            type="button"
            onClick={() => onNavigate('#/newcomer')}
            title="تازه وارد عراق شده‌ام"
            className={`jk-btn jk-btn-primary !min-h-[38px] text-[12.5px] ${
              compact ? '!px-0 w-full' : 'w-full justify-start !px-3'
            } ${isNewcomer ? 'ring-2 ring-[var(--focus)] ring-offset-1' : ''}`}
          >
            <Compass className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            {!compact && <span className="min-w-0 flex-1 truncate text-right">تازه وارد عراق شده‌ام</span>}
          </button>

          {!compact && (
            <div className="flex flex-wrap items-center gap-x-1 gap-y-0.5 text-[11px] font-medium text-[var(--ink-3)]">
              <button
                type="button"
                onClick={() => onNavigate('#/links/46')}
                className="rounded px-1.5 py-1 hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
              >
                پیوندهای رسمی
              </button>
              <button
                type="button"
                onClick={() => onNavigate('#/settings')}
                className="rounded px-1.5 py-1 hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
              >
                تنظیمات
              </button>
              <span className="ms-auto ltr-inline text-[10.5px] opacity-80 tabular-nums">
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
      <a href="#main-content" className="skip-to-main">
        پرش به محتوای اصلی
      </a>

      {/* Desktop Collapsible Sidebar */}
      <aside
        aria-label="ناوبری اصلی"
        className={`no-print relative z-20 hidden md:flex h-full shrink-0 flex-col border-e border-[var(--edge)] transition-[width] duration-[var(--dur)] ease-[var(--ease)] ${
          sidebarCollapsed ? 'w-[62px]' : 'w-[var(--sidebar-width)]'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Slide-Over Sidebar Drawer */}
      {mobileMenuOpen && (
        <div
          className="no-print md:hidden fixed inset-0 z-50 flex bg-black/40 backdrop-blur-[2px] anim-fade"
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

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col md:h-full md:overflow-hidden">
        {/* Clean 3-Zone Top Header (52px desktop / 48px mobile) */}
        <header className="no-print sticky top-0 z-30 flex h-[var(--header-height)] shrink-0 items-center gap-2.5 border-b border-[var(--edge)] bg-[var(--surface)]/95 backdrop-blur-sm px-3 md:px-6">
          {/* Mobile Drawer Trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="باز کردن منو"
            className="flex md:hidden size-9 shrink-0 items-center justify-center rounded-[var(--r-sm)] text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer"
          >
            <Menu className="size-4.5" strokeWidth={1.75} />
          </button>

          {/* Zone 1: Page Context / Active Breadcrumb */}
          {isHome ? (
            <div className="flex items-center gap-3 min-w-0">
              <span className="hidden sm:inline text-[13px] font-bold text-[var(--ink)] whitespace-nowrap">
                داشبورد عراقیار
              </span>
              <span className="hidden sm:inline-block h-4 w-px bg-[var(--edge)]" aria-hidden="true" />
              <button
                type="button"
                onClick={onOpenSearch}
                className="hidden sm:inline-flex items-center gap-2 text-[12px] font-medium text-[var(--ink-3)] hover:text-[var(--ink)] transition-colors cursor-pointer"
              >
                <Search className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>جست‌وجوی سریع</span>
                <span className="inline-flex items-center gap-0.5 ltr-inline" aria-hidden="true">
                  <kbd className="jk-kbd">Ctrl</kbd>
                  <kbd className="jk-kbd">K</kbd>
                </span>
              </button>
              <span className="sm:hidden text-[15px] font-extrabold tracking-tight text-[var(--ink)] whitespace-nowrap">
                عراقیار
              </span>
            </div>
          ) : (
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                aria-hidden="true"
                className="hidden sm:flex size-8 shrink-0 items-center justify-center rounded-[var(--r-sm)] border border-[var(--edge)] bg-[var(--paper-2)] text-[var(--accent)]"
              >
                <RouteIcon className="size-4" />
              </span>
              <div className="min-w-0">
                <nav aria-label="مسیر صفحه" className="hidden sm:block leading-none">
                  <button
                    type="button"
                    onClick={() => handleCategoryClick(routeMeta.categoryId)}
                    className="text-[11px] font-semibold text-[var(--ink-3)] hover:text-[var(--accent)] cursor-pointer"
                  >
                    {routeMeta.categoryTitle}
                  </button>
                </nav>
                <h1 className="truncate text-[14px] sm:text-[15px] leading-tight font-bold text-[var(--ink)]">
                  {routeMeta.title}
                </h1>
              </div>

              {routeMeta.itemId && (
                <button
                  type="button"
                  onClick={() => onToggleBookmark(routeMeta.itemId!)}
                  aria-label={isCurrentBookmarked ? 'حذف از نشان‌شده‌ها' : 'افزودن به نشان‌شده‌ها'}
                  aria-pressed={isCurrentBookmarked}
                  className={`inline-flex size-8 shrink-0 items-center justify-center rounded-[var(--r-sm)] transition-colors cursor-pointer ${
                    isCurrentBookmarked
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'text-[var(--ink-3)] hover:bg-[var(--hover)] hover:text-[var(--ink)]'
                  }`}
                >
                  <Bookmark
                    className="size-4"
                    strokeWidth={1.75}
                    fill={isCurrentBookmarked ? 'currentColor' : 'none'}
                  />
                </button>
              )}

              {relatedItems.length > 0 && (
                <div className="relative hidden md:block">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !relatedOpen;
                      closeAllMenus();
                      setRelatedOpen(next);
                    }}
                    aria-expanded={relatedOpen}
                    className="flex h-8 items-center gap-1.5 rounded-[var(--r-sm)] px-2 text-[11.5px] font-semibold text-[var(--ink-2)] hover:bg-[var(--hover)] hover:text-[var(--ink)] transition-colors cursor-pointer"
                  >
                    <Layers className="size-3.5" strokeWidth={1.75} />
                    <span>مرتبط ({formatFaNumber(relatedItems.length)})</span>
                  </button>

                  {relatedOpen && (
                    <div className="jk-card anim-pop absolute start-0 top-full mt-2 w-64 p-1.5 z-50 shadow-[var(--sh-xl)]">
                      <div className="px-2 py-1 jk-label">ابزارهای هم‌دسته</div>
                      {relatedItems.map((rel) => {
                        const RelIcon = getItemIcon(rel.id, rel.categoryId);
                        return (
                          <button
                            key={rel.id}
                            type="button"
                            onClick={() => onNavigate(rel.route)}
                            className="w-full flex items-center gap-2 rounded-[var(--r-sm)] px-2 py-2 text-right text-[12.5px] font-semibold text-[var(--ink)] hover:bg-[var(--paper-2)] cursor-pointer"
                          >
                            <RelIcon className="size-3.5 shrink-0 text-[var(--ink-3)]" />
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

          {/* Zone 3: Compact Action Cluster (Max 4 Quiet Controls) */}
          <div className="ms-auto flex items-center gap-1.5 shrink-0">
            {/* City Selector */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  const next = !cityMenuOpen;
                  closeAllMenus();
                  setCityMenuOpen(next);
                }}
                aria-expanded={cityMenuOpen}
                aria-label="انتخاب شهر فعال"
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[var(--r-sm)] border border-[var(--edge)] bg-[var(--surface)] px-2 text-[12px] font-semibold text-[var(--ink)] hover:border-[var(--edge-strong)] hover:bg-[var(--paper-2)] transition-colors whitespace-nowrap cursor-pointer"
              >
                <MapPin className="size-3.5 text-[var(--accent)]" strokeWidth={1.75} aria-hidden="true" />
                <span>{city}</span>
                <ChevronDown
                  className={`size-3 text-[var(--ink-3)] transition-transform ${cityMenuOpen ? 'rotate-180' : ''}`}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </button>

              {cityMenuOpen && (
                <div className="jk-card anim-pop absolute end-0 top-full mt-2 w-44 p-1.5 z-50 shadow-[var(--sh-xl)]">
                  <div className="px-2 py-1 jk-label">شهر پیش‌فرض</div>
                  {CITIES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        onCityChange(c);
                        setCityMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between rounded-[var(--r-sm)] px-2.5 py-1.5 text-[12.5px] cursor-pointer ${
                        city === c
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-bold'
                          : 'font-medium text-[var(--ink)] hover:bg-[var(--paper-2)]'
                      }`}
                    >
                      <span>{c}</span>
                      {city === c && <span className="text-[11px]">فعال</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Unified 3-Theme + Light/Dark Switcher */}
            <ThemeSwitcherMenu
              visualTheme={visualTheme}
              colorMode={theme}
              open={themeMenuOpen}
              onToggleOpen={() => {
                const next = !themeMenuOpen;
                closeAllMenus();
                setThemeMenuOpen(next);
              }}
              onClose={() => setThemeMenuOpen(false)}
              onSelectVisualTheme={onSelectVisualTheme}
              onSelectColorMode={onSelectColorMode}
            />

            {/* In-App PWA Install Prompt (only renders when installable) */}
            <PWAInstallButton />

            {/* Mobile Quick Search Trigger */}
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="جست‌وجوی سریع"
              className="flex sm:hidden size-8 items-center justify-center rounded-[var(--r-sm)] border border-[var(--edge)] bg-[var(--surface)] text-[var(--ink)] cursor-pointer"
            >
              <Search className="size-4" strokeWidth={1.75} />
            </button>

            {/* Account / Sign-In Button */}
            <div className="relative">
              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !accountMenuOpen;
                      closeAllMenus();
                      setAccountMenuOpen(next);
                    }}
                    aria-expanded={accountMenuOpen}
                    aria-label="حساب کاربری"
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[var(--r-sm)] border border-[var(--edge)] bg-[var(--surface)] px-2 text-[12px] font-semibold text-[var(--ink)] hover:border-[var(--edge-strong)] hover:bg-[var(--paper-2)] whitespace-nowrap cursor-pointer"
                  >
                    <UserCircle2 className="size-4 text-[var(--accent)]" strokeWidth={1.75} />
                    <span className="hidden sm:inline max-w-[96px] truncate">
                      {user.displayName || user.email?.split('@')[0] || 'حساب من'}
                    </span>
                  </button>
                  {accountMenuOpen && (
                    <div className="jk-card anim-pop absolute end-0 top-full mt-2 w-56 p-2 z-50 space-y-1.5 text-xs shadow-[var(--sh-xl)]">
                      <div className="px-2 py-1 border-b border-[var(--line-soft)]">
                        <div className="font-bold text-[var(--ink)] truncate">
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
                            className="mt-1 text-[11px] font-bold text-[var(--warning)] underline cursor-pointer"
                          >
                            ایمیل تأیید نشده — تأیید کنید
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onNavigate('#/settings');
                        }}
                        className="w-full flex items-center gap-2 rounded-[var(--r-sm)] px-2 py-1.5 text-right font-medium text-[var(--ink)] hover:bg-[var(--paper-2)] cursor-pointer"
                      >
                        <Settings className="size-3.5 text-[var(--ink-3)]" />
                        <span>تنظیمات و پشتیبان‌گیری</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          void signOut();
                        }}
                        className="w-full flex items-center gap-2 rounded-[var(--r-sm)] px-2 py-1.5 text-right font-semibold text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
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
                  aria-label="ورود یا ثبت‌نام"
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[var(--r-sm)] border border-[var(--edge)] bg-[var(--surface)] px-2.5 text-[12px] font-semibold text-[var(--ink)] hover:border-[var(--edge-strong)] hover:bg-[var(--paper-2)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <KeyRound className="size-3.5 text-[var(--ink-2)]" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden sm:inline">حساب کاربری</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Honest Offline Connectivity Banner */}
        <OfflineIndicator />

        {/* Fixture Mode Banner (only if explicitly enabled in Settings) */}
        {fixtureActive && (
          <div
            role="status"
            className="no-print border-b border-[var(--edge)] bg-[var(--warning-soft)] text-[var(--ink)] px-4 md:px-8 py-2 text-xs font-medium flex flex-wrap items-center justify-between gap-2"
          >
            <span>
              حالت «داده آزمایشی» روشن است — ارقام و اطلاعیه‌های آزمایشی صرفاً برای بررسی برنامه هستند.
            </span>
            <button
              type="button"
              onClick={() => onNavigate('#/settings')}
              className="underline underline-offset-4 font-bold text-[var(--warning)] cursor-pointer"
            >
              مدیریت در تنظیمات
            </button>
          </div>
        )}

        {/* Scrollable Workspace Content */}
        <div ref={mainScrollRef} className="flex-1 overflow-y-auto">
          <main
            id="main-content"
            key={currentRoute}
            className={`jk-workspace anim-workspace mx-auto w-full px-4 pt-5 pb-12 md:px-8 md:pt-8 ${
              isHome ? 'max-w-[1280px]' : 'max-w-[1120px]'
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

          {/* Global Footer */}
          <footer className="no-print border-t border-[var(--edge)] bg-[var(--paper-2)] py-7 pb-20 md:pb-8 text-xs text-[var(--ink-3)]">
            <div className="mx-auto max-w-[1280px] px-4 md:px-8 space-y-6">
              {/* Calm Participation Strip */}
              <div className="jk-card-flat p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-[14.5px] font-bold text-[var(--ink)]">
                    مشارکت در تکمیل و اصلاح محتوای عراقیار
                  </div>
                  <p className="text-xs text-[var(--ink-2)] leading-relaxed max-w-2xl">
                    محتوای عراقیار به‌صورت مستمر بازبینی می‌شود. اگر در بخش‌های فعلی خطا یا تغییری می‌بینید یا ایده بخش تازه‌ای دارید، ثبت کنید.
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
                    className="jk-btn jk-btn-primary !min-h-[38px] !px-3.5 !text-xs whitespace-nowrap"
                  >
                    <PenSquare className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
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
                    className="jk-btn !min-h-[38px] !px-3.5 !text-xs whitespace-nowrap"
                  >
                    <Lightbulb className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>پیشنهاد بخش جدید</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigate('#/feedback')}
                    className="jk-btn !min-h-[38px] !px-3.5 !text-xs whitespace-nowrap"
                  >
                    <MessageSquarePlus className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>مرکز پیشنهادات</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[var(--ink)]">
                    <span className="text-sm font-bold">عراقیار</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-xs font-medium text-[var(--ink-2)]">
                      همه چیز برای زندگی در عراق
                    </span>
                  </div>
                  <p className="leading-relaxed flex items-center gap-1.5">
                    <ShieldCheck className="size-3.5 text-[var(--accent)] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>ابزارهای محاسباتی و PDF کاملاً محلی در مرورگر شما پردازش می‌شوند.</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3.5 shrink-0 font-semibold text-[var(--ink-2)]">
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
                    اصلاح محتوا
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

              <div className="pt-3 border-t border-[var(--line-soft)] flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>
                    نسخه{' '}
                    <span className="ltr-inline font-semibold text-[var(--ink)]">
                      v{buildMeta.version}
                    </span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>تاریخ آخرین نسخه: {buildMeta.builtAtFa}</span>
                  <span aria-hidden="true">·</span>
                  <span className="ltr-inline">IraqYar · emam.my</span>
                  <span aria-hidden="true">·</span>
                  <span lang="ar">عراقيار</span>
                </div>
                <span>تابلوهای جامعه با حساب کاربری اختیاری</span>
              </div>
            </div>
          </footer>
        </div>
      </div>

      {/* Compact Mobile Bottom Navigation Bar (52px => 48px + 52px = 100px <= 15%) */}
      <nav
        aria-label="ناوبری پایین موبایل"
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 h-[52px] border-t border-[var(--edge)] bg-[var(--surface)]/95 backdrop-blur-md"
      >
        <div className="grid grid-cols-4 h-full">
          <button
            type="button"
            onClick={() => handleCategoryClick('all')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10.5px] cursor-pointer ${
              isHome ? 'text-[var(--accent)] font-bold' : 'text-[var(--ink-3)] font-medium'
            }`}
          >
            <Home className="size-4.5" strokeWidth={1.75} aria-hidden="true" />
            <span>داشبورد</span>
          </button>

          <button
            type="button"
            onClick={onOpenSearch}
            className="flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium text-[var(--ink-3)] cursor-pointer"
          >
            <Search className="size-4.5" strokeWidth={1.75} aria-hidden="true" />
            <span>جست‌وجو</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('#/bookmarks')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10.5px] cursor-pointer ${
              isBookmarks ? 'text-[var(--accent)] font-bold' : 'text-[var(--ink-3)] font-medium'
            }`}
          >
            <Bookmark className="size-4.5" strokeWidth={1.75} aria-hidden="true" />
            <span>نشان‌شده‌ها</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('#/guides')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10.5px] cursor-pointer ${
              isGuides ? 'text-[var(--accent)] font-bold' : 'text-[var(--ink-3)] font-medium'
            }`}
          >
            <BookOpen className="size-4.5" strokeWidth={1.75} aria-hidden="true" />
            <span>راهنماها</span>
          </button>
        </div>
      </nav>
    </div>
  );
};
