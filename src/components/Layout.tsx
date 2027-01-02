import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Bookmark,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  Coins,
  Compass,
  Download,
  FileCheck2,
  HeartHandshake,
  Home,
  KeyRound,
  Layers,
  LayoutGrid,
  Lightbulb,
  Lock,
  LogOut,
  MapPin,
  Menu,
  MessageSquarePlus,
  PanelRightClose,
  PanelRightOpen,
  PenSquare,
  Plane,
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
import { fetchDevExportStatus, type DevExportStatus } from '../lib/devExport';
import { resolveRouteDataInfo, type FeedbackContextTarget } from '../lib/feedback';
import { formatFaNumber } from '../lib/text';
import type { ColorMode, ColorPaletteId, FontFamilyId, VisualThemeId } from '../lib/themeManager';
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
  colorPalette: ColorPaletteId;
  fontFamily: FontFamilyId;
  onToggleTheme: () => void;
  onSelectColorMode: (mode: ColorMode) => void;
  onSelectVisualTheme: (visualTheme: VisualThemeId) => void;
  onSelectColorPalette: (colorPalette: ColorPaletteId) => void;
  onSelectFontFamily: (fontFamily: FontFamilyId) => void;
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
  colorPalette,
  fontFamily,
  onSelectColorMode,
  onSelectVisualTheme,
  onSelectColorPalette,
  onSelectFontFamily,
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
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [expandedCats, setExpandedCats] = useState<Record<string, boolean>>({});
  const [cityMenuOpen, setCityMenuOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [relatedOpen, setRelatedOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [megaMenuOpen, setMegaMenuOpen] = useState(false);
  const [devBannerDismissed, setDevBannerDismissed] = useState(false);
  const [devExportPreview, setDevExportPreview] = useState<DevExportStatus | null>(null);
  const mainScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    void fetchDevExportStatus().then((status) => {
      if (active && status) {
        setDevExportPreview(status);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const isNajaf = visualTheme === 'najaf';
  const isFintech = visualTheme === 'fintech';
  const isMesopotamia = visualTheme === 'mesopotamia';

  const routeMeta = resolveRouteMeta(currentRoute);
  const isHome = routeMeta.isHome;
  const isBookmarks = currentRoute === '#/bookmarks';
  const isGuides = currentRoute === '#/guides' || currentRoute.startsWith('#/guide/');
  const isNewcomer = currentRoute === '#/newcomer';
  const isFeedbackPage = currentRoute === '#/feedback';
  const isPopularPage = currentRoute === '#/popular';
  const isDossiersPage = currentRoute === '#/dossiers' || currentRoute.startsWith('#/dossier/');
  const isVaultPage = currentRoute === '#/vault';
  const isCurrencyPage = currentRoute === '#/tool/1';
  const isFlightsPage = currentRoute === '#/tool/62';
  const isAdminPage = currentRoute === '#/admin';
  const isNotFoundPage = currentRoute === '#/404';
  const isTrustPage =
    currentRoute === '#/about' ||
    currentRoute === '#/contact' ||
    currentRoute === '#/privacy' ||
    currentRoute === '#/terms' ||
    currentRoute === '#/editorial-policy';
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
    setDrawerOpen(false);
    setCityMenuOpen(false);
    setThemeMenuOpen(false);
    setRelatedOpen(false);
    setAccountMenuOpen(false);
    setMegaMenuOpen(false);
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTop = 0;
    }
  }, [currentRoute]);

  useEffect(() => {
    setDrawerOpen(false);
    setMegaMenuOpen(false);
  }, [visualTheme]);

  useEffect(() => {
    if (!cityMenuOpen && !relatedOpen && !accountMenuOpen && !megaMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCityMenuOpen(false);
        setRelatedOpen(false);
        setAccountMenuOpen(false);
        setMegaMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cityMenuOpen, relatedOpen, accountMenuOpen, megaMenuOpen]);

  const toggleCatExpand = (catId: string) => {
    setExpandedCats((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  const handleCategoryClick = (catId: string) => {
    onSelectCategory(catId);
    if (!isHome) onNavigate('#/');
    setDrawerOpen(false);
    setMegaMenuOpen(false);
  };

  const closeAllMenus = () => {
    setCityMenuOpen(false);
    setThemeMenuOpen(false);
    setRelatedOpen(false);
    setAccountMenuOpen(false);
    setMegaMenuOpen(false);
  };

  const renderSidebarContent = (isOverlayDrawer = false) => {
    const compact = !isOverlayDrawer && sidebarCollapsed;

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
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onSelectCategory('all');
              onNavigate('#/');
              setDrawerOpen(false);
            }}
            aria-label="عراقیار — صفحه اصلی"
            className="flex min-w-0 items-center gap-2.5 rounded-[var(--r-sm)] py-1"
          >
            <span
              className={`flex size-8 shrink-0 items-center justify-center bg-[var(--accent)] text-[15px] font-extrabold text-[var(--accent-fg)] ${
                isMesopotamia ? 'rounded-full' : 'rounded-[var(--r-sm)]'
              }`}
            >
              ع
            </span>
            {!compact && (
              <span className="flex flex-col min-w-0">
                <span className="flex items-center gap-1.5 min-w-0">
                  <span className="jk-brand-wordmark text-[15.5px] leading-none font-extrabold tracking-tight text-[var(--ink)] truncate">
                    عراقیار
                  </span>
                  <span
                    className={`shrink-0 border border-[var(--accent)]/25 bg-[var(--accent-soft)] px-1.5 py-0.5 text-[9.5px] leading-none font-bold text-[var(--accent)] whitespace-nowrap ${
                      isMesopotamia ? 'rounded-full' : 'rounded-[var(--r-sm)]'
                    }`}
                  >
                    در حال توسعه
                  </span>
                </span>
                <span className="text-[10.5px] leading-tight font-medium text-[var(--ink-3)] truncate mt-1">
                  همه چیز برای زندگی در عراق
                </span>
              </span>
            )}
          </a>

          {isOverlayDrawer ? (
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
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
              setDrawerOpen(false);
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
              onClick={() => onNavigate('#/community/ziyarat')}
              title="هم‌سفری رایگان عتبات و مرزهای ایران و عراق"
              className={navBtnClass(currentRoute === '#/community/ziyarat')}
            >
              <HeartHandshake className="size-4 shrink-0 text-[var(--accent)]" strokeWidth={1.85} aria-hidden="true" />
              {!compact && (
                <>
                  <span className="min-w-0 flex-1 truncate text-right font-bold">هم‌سفری رایگان</span>
                  <span className="text-[10px] font-bold text-[var(--accent)]">ویژه</span>
                </>
              )}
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
              title="پرونده‌های پژوهشی مستند (۷۳ واحد)"
              className={navBtnClass(isDossiersPage)}
            >
              <FileCheck2 className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              {!compact && (
                <>
                  <span className="min-w-0 flex-1 truncate text-right">پرونده‌های مستند</span>
                  <span className="text-[11px] font-semibold text-[var(--ink-3)] tabular-nums">۷۳</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('#/vault')}
              title="گاوصندوق رمزنگاری‌شده مدارک (آفلاین)"
              className={navBtnClass(isVaultPage)}
            >
              <Lock className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              {!compact && (
                <span className="min-w-0 flex-1 truncate text-right">گاوصندوق مدارک</span>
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

          {!compact && devExportPreview && (
            <button
              type="button"
              onClick={() => onNavigate('#/settings')}
              title="دانلود مستقیم بسته‌های انتشار روی هاست (فقط پیش‌نمایش)"
              className="flex w-full items-center justify-between gap-2 rounded-[var(--r-sm)] border border-[var(--accent)]/35 bg-[var(--accent-soft)]/70 px-2.5 py-1.5 text-[11.5px] font-bold text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-fg)] transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                <Download className="size-3.5 shrink-0" strokeWidth={1.9} aria-hidden="true" />
                <span className="truncate">دانلود بیلد هاست</span>
              </span>
              <span className="ltr-inline text-[10.5px] tabular-nums opacity-90">
                v{devExportPreview.version}
              </span>
            </button>
          )}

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

  const headerControlRadius = isMesopotamia ? 'rounded-full' : 'rounded-[var(--r-sm)]';

  const renderActionCluster = () => (
    <div className="ms-auto flex items-center gap-1 sm:gap-1.5 shrink-0">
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
          className={`inline-flex h-8 shrink-0 items-center gap-1 sm:gap-1.5 ${headerControlRadius} border border-[var(--edge)] bg-[var(--surface)] px-2 sm:px-2.5 text-[11.5px] sm:text-[12px] font-semibold text-[var(--ink)] hover:border-[var(--edge-strong)] hover:bg-[var(--paper-2)] transition-colors whitespace-nowrap cursor-pointer`}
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

      {/* Unified 2-Section Layout + Colors & Fonts Switcher */}
      <ThemeSwitcherMenu
        visualTheme={visualTheme}
        colorPalette={colorPalette}
        fontFamily={fontFamily}
        colorMode={theme}
        open={themeMenuOpen}
        onToggleOpen={() => {
          const next = !themeMenuOpen;
          closeAllMenus();
          setThemeMenuOpen(next);
        }}
        onClose={() => setThemeMenuOpen(false)}
        onSelectVisualTheme={onSelectVisualTheme}
        onSelectColorPalette={onSelectColorPalette}
        onSelectFontFamily={onSelectFontFamily}
        onSelectColorMode={onSelectColorMode}
      />

      {/* In-App PWA Install Prompt (only renders when installable) */}
      <PWAInstallButton />

      {/* Mobile Quick Search Trigger */}
      <button
        type="button"
        onClick={onOpenSearch}
        aria-label="جست‌وجوی سریع"
        className={`flex sm:hidden size-8 items-center justify-center ${headerControlRadius} border border-[var(--edge)] bg-[var(--surface)] text-[var(--ink)] cursor-pointer`}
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
              className={`inline-flex h-8 shrink-0 items-center gap-1.5 ${headerControlRadius} border border-[var(--edge)] bg-[var(--surface)] px-2.5 text-[12px] font-semibold text-[var(--ink)] hover:border-[var(--edge-strong)] hover:bg-[var(--paper-2)] whitespace-nowrap cursor-pointer`}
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
            className={`inline-flex size-8 sm:w-auto sm:h-8 shrink-0 items-center justify-center sm:gap-1.5 ${headerControlRadius} border border-[var(--edge)] bg-[var(--surface)] sm:px-2.5 text-[12px] font-semibold text-[var(--ink)] hover:border-[var(--edge-strong)] hover:bg-[var(--paper-2)] transition-colors cursor-pointer whitespace-nowrap`}
          >
            <KeyRound className="size-3.5 text-[var(--ink-2)]" strokeWidth={1.75} aria-hidden="true" />
            <span className="hidden sm:inline">حساب کاربری</span>
          </button>
        )}
      </div>
    </div>
  );

  const renderPageContextControls = () => (
    <div className="flex min-w-0 items-center gap-2.5">
      <span
        aria-hidden="true"
        className={`hidden sm:flex size-8 shrink-0 items-center justify-center border border-[var(--edge)] bg-[var(--paper-2)] text-[var(--accent)] ${
          isMesopotamia ? 'rounded-full' : 'rounded-[var(--r-sm)]'
        }`}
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
          className={`inline-flex size-8 shrink-0 items-center justify-center ${headerControlRadius} transition-colors cursor-pointer ${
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
            className={`flex h-8 items-center gap-1.5 ${headerControlRadius} px-2.5 text-[11.5px] font-semibold text-[var(--ink-2)] hover:bg-[var(--hover)] hover:text-[var(--ink)] transition-colors cursor-pointer`}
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
  );

  return (
    <div
      className={`min-h-screen flex bg-[var(--paper)] text-[var(--ink)] ${
        isNajaf ? 'md:h-screen md:overflow-hidden' : 'flex-col'
      }`}
    >
      <a href="#main-content" className="skip-to-main">
        پرش به محتوای اصلی
      </a>

      {/* ===================================================================
          THEME A (`najaf`): Desktop Collapsible Right Sidebar (PRESERVED)
         =================================================================== */}
      {isNajaf && (
        <aside
          aria-label="ناوبری اصلی"
          className={`no-print relative z-20 hidden md:flex h-full shrink-0 flex-col border-e border-[var(--edge)] transition-[width] duration-[var(--dur)] ease-[var(--ease)] ${
            sidebarCollapsed ? 'w-[62px]' : 'w-[var(--sidebar-width)]'
          }`}
        >
          {renderSidebarContent(false)}
        </aside>
      )}

      {/* Universal Slide-Over Drawer (Mobile for all themes + Desktop for Theme C `mesopotamia`) */}
      {drawerOpen && (
        <div
          className={`no-print fixed inset-0 z-50 flex bg-black/40 backdrop-blur-[2px] anim-fade ${
            isMesopotamia ? '' : 'md:hidden'
          }`}
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="h-full w-[296px] max-w-[86vw] border-e border-[var(--edge)] shadow-[var(--sh-xl)]"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarContent(true)}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div
        className={`flex min-w-0 flex-1 flex-col ${
          isNajaf ? 'md:h-full md:overflow-hidden' : ''
        }`}
      >
        {/* ===================================================================
            HEADER ARCHITECTURE 1: Theme A (`najaf`) — Calm 3-Zone Editorial Bar
           =================================================================== */}
        {isNajaf && (
          <header className="no-print sticky top-0 z-30 flex h-[var(--header-height)] shrink-0 items-center gap-2.5 border-b border-[var(--edge)] bg-[var(--surface)]/95 backdrop-blur-sm px-3 md:px-6">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="باز کردن منو"
              className="flex md:hidden size-9 shrink-0 items-center justify-center rounded-[var(--r-sm)] text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer"
            >
              <Menu className="size-4.5" strokeWidth={1.75} />
            </button>

            {isHome ? (
              <div className="flex items-center gap-2.5 min-w-0">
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
                <span className="sm:hidden inline-flex items-center gap-1.5 min-w-0">
                  <span className="text-[15px] font-extrabold tracking-tight text-[var(--ink)] whitespace-nowrap">
                    عراقیار
                  </span>
                  <span className="shrink-0 rounded-[var(--r-sm)] border border-[var(--accent)]/25 bg-[var(--accent-soft)] px-1.5 py-0.5 text-[9.5px] leading-none font-bold text-[var(--accent)] whitespace-nowrap">
                    در حال توسعه
                  </span>
                </span>
              </div>
            ) : (
              renderPageContextControls()
            )}

            {renderActionCluster()}
          </header>
        )}

        {/* ===================================================================
            HEADER ARCHITECTURE 2: Theme B (`fintech`) — Full-Width Command Header
            + 12-Category Horizontal Command Ribbon (ZERO Sidebar!)
           =================================================================== */}
        {isFintech && (
          <div className="no-print sticky top-0 z-30 bg-[var(--surface)] border-b border-[var(--edge)]">
            {/* Row 1: Top Command Bar */}
            <header className="mx-auto max-w-[1400px] flex h-[52px] items-center gap-2 px-3 md:px-6">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="باز کردن منو"
                className="flex md:hidden size-8 shrink-0 items-center justify-center rounded-[var(--r-sm)] border border-[var(--edge)] text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer"
              >
                <Menu className="size-4" strokeWidth={1.75} />
              </button>

              {/* Brand Mark */}
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  onSelectCategory('all');
                  onNavigate('#/');
                }}
                aria-label="عراقیار — صفحه اصلی"
                className="flex items-center gap-2 shrink-0 pe-2 border-e border-[var(--edge)]"
              >
                <span className="flex size-7 items-center justify-center rounded-[var(--r-sm)] bg-[var(--accent)] text-[14px] font-extrabold text-[var(--accent-fg)]">
                  ع
                </span>
                <span className="text-[14.5px] font-extrabold tracking-tight text-[var(--ink)] whitespace-nowrap">
                  عراقیار
                </span>
                <span className="rounded-[var(--r-sm)] border border-[var(--accent)]/25 bg-[var(--accent-soft)] px-1.5 py-0.5 text-[9.5px] leading-none font-bold text-[var(--accent)] whitespace-nowrap">
                  در حال توسعه
                </span>
              </a>

              {/* Primary Horizontal Top Nav Links (Desktop) */}
              <nav aria-label="ناوبری اصلی بالا" className="hidden lg:flex items-center gap-0.5">
                {[
                  { label: 'داشبورد', active: isHome && activeCategory === 'all', onClick: () => handleCategoryClick('all') },
                  { label: 'عراقیار من', active: currentRoute === '#/scenario/my-iraqyar', onClick: () => onNavigate('#/scenario/my-iraqyar') },
                  { label: 'دستیار مستند', active: currentRoute === '#/scenario/assistant', onClick: () => onNavigate('#/scenario/assistant') },
                  { label: 'پرونده‌ها', active: isDossiersPage, onClick: () => onNavigate('#/dossiers') },
                  { label: 'گاوصندوق', active: isVaultPage, onClick: () => onNavigate('#/vault') },
                ].map((nav) => (
                  <button
                    key={nav.label}
                    type="button"
                    onClick={nav.onClick}
                    className={`h-8 px-2.5 rounded-[var(--r-sm)] text-[12px] whitespace-nowrap transition-colors cursor-pointer ${
                      nav.active
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-bold'
                        : 'text-[var(--ink-2)] font-medium hover:bg-[var(--hover)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {nav.label}
                  </button>
                ))}

                {/* Mega-Grid Categories Popover */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !megaMenuOpen;
                      closeAllMenus();
                      setMegaMenuOpen(next);
                    }}
                    aria-expanded={megaMenuOpen}
                    className={`inline-flex h-8 items-center gap-1 px-2.5 rounded-[var(--r-sm)] text-[12px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      megaMenuOpen
                        ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                        : 'text-[var(--ink-2)] hover:bg-[var(--hover)] hover:text-[var(--ink)]'
                    }`}
                  >
                    <LayoutGrid className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>همه بخش‌ها</span>
                    <ChevronDown
                      className={`size-3 transition-transform ${megaMenuOpen ? 'rotate-180' : ''}`}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </button>

                  {megaMenuOpen && (
                    <div className="jk-card anim-pop absolute start-0 top-full mt-2 w-[540px] max-w-[90vw] p-3 z-50 shadow-[var(--sh-xl)]">
                      <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--edge)]">
                        <span className="text-[12px] font-bold text-[var(--ink)]">
                          فهرست ۱۲ دسته خدمات عراقیار ({formatFaNumber(ACTIVE_ITEMS.length)} ابزار)
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setMegaMenuOpen(false);
                            onNavigate('#/newcomer');
                          }}
                          className="text-[11.5px] font-bold text-[var(--accent)] hover:underline cursor-pointer"
                        >
                          مسیر تازه‌وارد ←
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {sidebarCategories.map((cat) => {
                          const Icon = cat.theme.icon;
                          const isSelected = isHome && activeCategory === cat.id;
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => handleCategoryClick(cat.id)}
                              className={`flex items-center gap-2 rounded-[var(--r-sm)] px-2 py-2 text-right text-[12px] transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-bold'
                                  : 'text-[var(--ink-2)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)] font-medium'
                              }`}
                            >
                              <Icon className="size-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                              <span className="truncate flex-1">{cat.shortTitle}</span>
                              <span className="text-[10.5px] text-[var(--ink-3)] tabular-nums">
                                {formatFaNumber(cat.items.length)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </nav>

              {/* Command Search Trigger */}
              <button
                type="button"
                onClick={onOpenSearch}
                className="hidden sm:inline-flex h-8 flex-1 max-w-[240px] items-center gap-2 rounded-[var(--r-sm)] border border-[var(--edge)] bg-[var(--paper-2)] px-2.5 text-[12px] text-[var(--ink-3)] hover:border-[var(--edge-strong)] hover:text-[var(--ink)] transition-colors cursor-pointer"
              >
                <Search className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="truncate">فرمان یا جست‌وجو...</span>
                <span className="ms-auto inline-flex items-center gap-0.5 ltr-inline" aria-hidden="true">
                  <kbd className="jk-kbd">Ctrl</kbd>
                  <kbd className="jk-kbd">K</kbd>
                </span>
              </button>

              {renderActionCluster()}
            </header>

            {/* Row 2: Slim 12-Category Command Ribbon (Desktop) */}
            <nav
              aria-label="نوار دسته‌بندی سریع"
              className="hidden md:block border-t border-[var(--line-soft)] bg-[var(--paper-2)]"
            >
              <div className="mx-auto max-w-[1400px] flex items-center gap-0.5 overflow-x-auto px-6">
                <button
                  type="button"
                  onClick={() => handleCategoryClick('all')}
                  className={`shrink-0 flex items-center gap-1.5 h-9 px-2.5 text-[12px] border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                    isHome && activeCategory === 'all'
                      ? 'border-[var(--accent)] text-[var(--accent)] font-bold bg-[var(--surface)]'
                      : 'border-transparent text-[var(--ink-2)] font-medium hover:text-[var(--ink)]'
                  }`}
                >
                  <span>همه خدمات</span>
                </button>
                {sidebarCategories.map((cat) => {
                  const isSelected = isHome && activeCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleCategoryClick(cat.id)}
                      className={`shrink-0 flex items-center gap-1.5 h-9 px-2.5 text-[12px] border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                        isSelected
                          ? 'border-[var(--accent)] text-[var(--accent)] font-bold bg-[var(--surface)]'
                          : 'border-transparent text-[var(--ink-2)] font-medium hover:text-[var(--ink)]'
                      }`}
                    >
                      <span>{cat.shortTitle}</span>
                      <span className="text-[10.5px] text-[var(--ink-3)] tabular-nums">
                        {formatFaNumber(cat.items.length)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </nav>
          </div>
        )}

        {/* ===================================================================
            HEADER ARCHITECTURE 3: Theme C (`mesopotamia`) — Floating Translucent
            Glass Capsule Header (NO Fixed Sidebar!)
           =================================================================== */}
        {isMesopotamia && (
          <div className="no-print sticky top-2 z-30 px-2.5 md:px-6 pt-2 pointer-events-none">
            <header className="pointer-events-auto mx-auto max-w-[1260px] flex h-[50px] sm:h-[54px] items-center gap-1.5 sm:gap-2.5 rounded-full border border-[var(--edge)] bg-[var(--surface)]/92 backdrop-blur-md shadow-[var(--sh)] px-2 sm:px-4">
              {/* Slide-Over Gallery Drawer Trigger (Desktop + Mobile) */}
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="باز کردن فهرست بخش‌ها"
                className="inline-flex size-8 sm:w-auto sm:h-8 shrink-0 items-center justify-center sm:gap-1.5 rounded-full border border-[var(--edge)] bg-[var(--paper-2)] sm:px-3 text-[12px] font-bold text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Menu className="size-3.5" strokeWidth={1.85} aria-hidden="true" />
                <span className="hidden sm:inline">فهرست بخش‌ها</span>
              </button>

              {/* Calligraphic Brand Medallion */}
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  onSelectCategory('all');
                  onNavigate('#/');
                }}
                aria-label="عراقیار — صفحه اصلی"
                className="flex items-center gap-1.5 sm:gap-2 shrink-0 min-w-0"
              >
                <span className="flex size-7 sm:size-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[14px] sm:text-[15px] font-bold text-[var(--accent-fg)] shadow-[var(--sh-sm)]">
                  ع
                </span>
                <span className="jk-brand-wordmark text-[16px] sm:text-[18px] leading-none font-bold text-[var(--ink)] whitespace-nowrap">
                  عراقیار
                </span>
                <span className="rounded-full border border-[var(--accent)]/25 bg-[var(--accent-soft)] px-2 py-0.5 text-[9.5px] leading-none font-bold text-[var(--accent)] whitespace-nowrap">
                  در حال توسعه
                </span>
              </a>

              {/* Centered Floating Search Capsule (Desktop) */}
              <button
                type="button"
                onClick={onOpenSearch}
                className="hidden md:flex h-9 flex-1 max-w-[360px] mx-auto items-center gap-2 rounded-full border border-[var(--edge)] bg-[var(--paper-2)]/75 px-4 text-[12.5px] text-[var(--ink-3)] hover:border-[var(--accent)]/50 hover:bg-[var(--surface)] hover:text-[var(--ink)] transition-colors cursor-pointer"
              >
                <Search className="size-3.5 text-[var(--accent)] shrink-0" strokeWidth={1.85} aria-hidden="true" />
                <span className="truncate">جست‌وجو در ۹۲ خدمت، راهنما و پرونده...</span>
                <span className="ms-auto text-[10.5px] font-semibold text-[var(--ink-3)] ltr-inline">Ctrl+K</span>
              </button>

              {renderActionCluster()}
            </header>
          </div>
        )}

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
        <div ref={mainScrollRef} className={`flex-1 ${isNajaf ? 'overflow-y-auto' : ''}`}>
          {/* Active Development & Revisit/Suggestion Invitation Strip */}
          {!devBannerDismissed && (
            <div
              role="region"
              aria-label="وضعیت توسعه عراقیار و ثبت پیشنهاد"
              className={`no-print ${
                isMesopotamia
                  ? 'mx-auto max-w-[1260px] px-2.5 md:px-6 pt-3'
                  : 'border-b border-[var(--edge)] bg-[var(--paper-2)]/85'
              }`}
            >
              <div
                className={`mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11.5px] leading-relaxed text-[var(--ink-2)] ${
                  isMesopotamia
                    ? 'rounded-[18px] border border-[var(--edge)] bg-[var(--surface)]/90 px-3.5 py-2 shadow-[var(--sh-sm)]'
                    : isFintech
                    ? 'max-w-[1400px] px-3 md:px-6 py-2'
                    : 'max-w-[1280px] px-4 md:px-8 py-2'
                }`}
              >
                <div className="flex items-start sm:items-center gap-2 min-w-0 w-full sm:w-auto sm:flex-1">
                  <Sparkles
                    className="size-3.5 shrink-0 text-[var(--accent)] mt-0.5 sm:mt-0"
                    strokeWidth={1.85}
                    aria-hidden="true"
                  />
                  <p className="min-w-0">
                    <strong className="font-bold text-[var(--ink)]">
                      عراقیار در حال توسعه است (نسخه <span className="ltr-inline tabular-nums">{buildMeta.version}</span>)
                    </strong>
                    {' — '}
                    <span>
                      امکانات و ابزارهای تازه پیوسته اضافه می‌شوند؛ هر از گاهی دوباره سر بزنید و با پیشنهادهای تکمیلی خود ما را در بهتر شدن آن یاری کنید.
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0 w-full sm:w-auto justify-end">
                  {devExportPreview && (
                    <button
                      type="button"
                      onClick={() => onNavigate('#/settings')}
                      className={`inline-flex items-center gap-1 border border-[var(--edge-strong)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-bold text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors cursor-pointer whitespace-nowrap ${
                        isMesopotamia ? 'rounded-full' : 'rounded-[var(--r-sm)]'
                      }`}
                    >
                      <Download className="size-3" strokeWidth={1.9} aria-hidden="true" />
                      <span>دانلود بیلد v{devExportPreview.version}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onOpenFeedback({
                        route: currentRoute,
                        sectionTitle: currentDataInfo.sectionTitle,
                        dataFile: currentDataInfo.dataFile,
                        defaultKind: 'new_section',
                      })
                    }
                    className={`inline-flex items-center gap-1 border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-fg)] transition-colors cursor-pointer whitespace-nowrap ${
                      isMesopotamia ? 'rounded-full' : 'rounded-[var(--r-sm)]'
                    }`}
                  >
                    <Lightbulb className="size-3" strokeWidth={1.9} aria-hidden="true" />
                    <span>ثبت پیشنهاد تکمیلی</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDevBannerDismissed(true)}
                    aria-label="بستن اعلان در حال توسعه"
                    title="بستن موقت"
                    className="flex size-6 items-center justify-center rounded-[var(--r-sm)] text-[var(--ink-3)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    <X className="size-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            </div>
          )}

          <main
            id="main-content"
            key={currentRoute}
            className={`jk-workspace anim-workspace mx-auto w-full px-4 pb-12 md:px-8 ${
              isFintech
                ? isHome
                  ? 'max-w-[1400px] pt-4 md:pt-5'
                  : 'max-w-[1220px] pt-4 md:pt-5'
                : isMesopotamia
                ? isHome
                  ? 'max-w-[1260px] pt-6 md:pt-9'
                  : 'max-w-[1140px] pt-6 md:pt-8'
                : isHome
                ? 'max-w-[1280px] pt-5 md:pt-8'
                : 'max-w-[1120px] pt-5 md:pt-8'
            }`}
          >
            {/* Sub-page Context Bar for Non-Sidebar Themes (`fintech` & `mesopotamia`) */}
            {!isHome && !isNajaf && (
              <div
                className={`no-print mb-5 flex flex-wrap items-center justify-between gap-3 border border-[var(--edge)] bg-[var(--surface)] px-4 py-2.5 ${
                  isMesopotamia ? 'rounded-[20px] shadow-[var(--sh-sm)]' : 'rounded-[var(--r)]'
                }`}
              >
                {renderPageContextControls()}
                <button
                  type="button"
                  onClick={() => {
                    onSelectCategory('all');
                    onNavigate('#/');
                  }}
                  className="text-[12px] font-semibold text-[var(--ink-2)] hover:text-[var(--accent)] cursor-pointer"
                >
                  بازگشت به داشبورد ←
                </button>
              </div>
            )}

            {children}

            {!isHome && !isDossiersPage && !isAdminPage && !isNotFoundPage && !isTrustPage && (
              <SectionDossierBanner route={currentRoute} onNavigate={onNavigate} />
            )}

            {!isHome && !isFeedbackPage && !isAdminPage && !isNotFoundPage && (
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
          <footer
            className={`no-print border-t border-[var(--edge)] bg-[var(--paper-2)] py-7 pb-20 text-xs text-[var(--ink-3)] ${
              isMesopotamia ? 'md:pb-24' : 'md:pb-8'
            }`}
          >
            <div
              className={`mx-auto px-4 md:px-8 space-y-6 ${
                isFintech ? 'max-w-[1400px]' : 'max-w-[1280px]'
              }`}
            >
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
                    <span className="jk-brand-wordmark text-sm font-bold">عراقیار</span>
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

                <nav aria-label="پیوندهای اصلی و شفافیت" className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 font-semibold text-[var(--ink-2)]">
                  {[
                    { label: 'هم‌سفری رایگان', href: '/community/free-carpool/', route: '#/community/ziyarat' },
                    { label: 'ابزارها', href: '/tools/', route: '#/tools' },
                    { label: 'پرونده‌ها', href: '/dossiers/', route: '#/dossiers' },
                    { label: 'جامعه', href: '/community/', route: '#/community' },
                    { label: 'مسیر تازه‌وارد', href: '/newcomer/', route: '#/newcomer' },
                    { label: 'درباره عراقیار', href: '/about/', route: '#/about' },
                    { label: 'سیاست ویراستاری', href: '/editorial-policy/', route: '#/editorial-policy' },
                    { label: 'حریم خصوصی', href: '/privacy/', route: '#/privacy' },
                    { label: 'شرایط استفاده', href: '/terms/', route: '#/terms' },
                    { label: 'تماس با ما', href: '/contact/', route: '#/contact' },
                  ].map((link) => (
                    <a
                      key={link.href}
                      href={link.href}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(link.route);
                      }}
                      className="hover:text-[var(--ink)] underline-offset-4 hover:underline"
                    >
                      {link.label}
                    </a>
                  ))}
                  <button
                    type="button"
                    onClick={() => onNavigate('#/settings')}
                    className="hover:text-[var(--ink)] underline-offset-4 hover:underline cursor-pointer"
                  >
                    تنظیمات
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('#/admin')}
                    className="hover:text-[var(--ink)] underline-offset-4 hover:underline cursor-pointer opacity-75"
                  >
                    بازبینی محتوا
                  </button>
                </nav>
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

      {/* ===================================================================
          THEME C (`mesopotamia`): Floating Centered Desktop Quick-Dock
         =================================================================== */}
      {isMesopotamia && (
        <nav
          aria-label="داک دسترسی سریع نگارخانه"
          className="no-print hidden md:flex fixed bottom-4 left-1/2 -translate-x-1/2 z-40 items-center gap-1 rounded-full border border-[var(--edge-strong)] bg-[var(--surface)]/92 backdrop-blur-md px-2 py-1.5 shadow-[var(--sh-xl)]"
        >
          {[
            { label: 'داشبورد', icon: Home, active: isHome && activeCategory === 'all', onClick: () => handleCategoryClick('all') },
            { label: 'مبدل ارز', icon: Coins, active: isCurrencyPage, onClick: () => onNavigate('#/tool/1') },
            { label: 'پرواز نجف', icon: Plane, active: isFlightsPage, onClick: () => onNavigate('#/tool/62') },
            { label: 'پرونده‌ها', icon: FileCheck2, active: isDossiersPage, onClick: () => onNavigate('#/dossiers') },
            { label: 'گاوصندوق', icon: Lock, active: isVaultPage, onClick: () => onNavigate('#/vault') },
            { label: 'جست‌وجو', icon: Search, active: false, onClick: onOpenSearch },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12px] transition-all cursor-pointer whitespace-nowrap ${
                  item.active
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-bold shadow-[var(--sh-sm)]'
                    : 'text-[var(--ink-2)] font-semibold hover:bg-[var(--paper-2)] hover:text-[var(--ink)]'
                }`}
              >
                <Icon className="size-3.5 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Compact Mobile Bottom Navigation Bar (5 core actions, safe-area aware) */}
      <nav
        aria-label="ناوبری پایین موبایل"
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 min-h-[56px] pb-[env(safe-area-inset-bottom)] border-t border-[var(--edge)] bg-[var(--surface)]/95 backdrop-blur-md"
      >
        <div className="grid grid-cols-5 h-[56px]">
          <button
            type="button"
            onClick={() => handleCategoryClick('all')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] cursor-pointer ${
              isHome ? 'text-[var(--accent)] font-bold' : 'text-[var(--ink-3)] font-medium'
            }`}
          >
            <Home className="size-4" strokeWidth={1.85} aria-hidden="true" />
            <span>داشبورد</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('#/tool/1')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] cursor-pointer ${
              isCurrencyPage ? 'text-[var(--accent)] font-bold' : 'text-[var(--ink-3)] font-medium'
            }`}
          >
            <Coins className="size-4" strokeWidth={1.85} aria-hidden="true" />
            <span>مبدل ارز</span>
          </button>

          <button
            type="button"
            onClick={onOpenSearch}
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[var(--ink-3)] cursor-pointer"
          >
            <Search className="size-4" strokeWidth={1.85} aria-hidden="true" />
            <span>جست‌وجو</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('#/dossiers')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] cursor-pointer ${
              isDossiersPage ? 'text-[var(--accent)] font-bold' : 'text-[var(--ink-3)] font-medium'
            }`}
          >
            <FileCheck2 className="size-4" strokeWidth={1.85} aria-hidden="true" />
            <span>پرونده‌ها</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('#/vault')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] cursor-pointer ${
              isVaultPage ? 'text-[var(--accent)] font-bold' : 'text-[var(--ink-3)] font-medium'
            }`}
          >
            <Lock className="size-4" strokeWidth={1.85} aria-hidden="true" />
            <span>گاوصندوق</span>
          </button>
        </div>
      </nav>
    </div>
  );
};
