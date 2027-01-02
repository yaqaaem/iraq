import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FeedbackModal } from './components/FeedbackModal';
import { Layout } from './components/Layout';
import { SearchModal } from './components/SearchModal';
import { ServiceSeoContextPanel } from './components/ServiceSeoContextPanel';
import { ToastProvider, useToast } from './components/Toast';
import { AuthProvider } from './contexts/AuthContext';
import { ACTIVE_ITEMS } from './data/catalog';
import { isValidDossierId } from './data/validDossiers';
import { fetchPopularToolStats, recordSessionAcquisition, recordToolClick } from './lib/analytics';
import { loadAllData, normalizeRawRatesToRatesFile } from './lib/dataLoader';
import { loadDossiersIndex, type DossierIndexFile } from './lib/dossiers';
import type { FeedbackContextTarget } from './lib/feedback';
import { NOT_FOUND_ROUTE, resolveLocationToInternalRoute, toCleanPath } from './lib/router';
import { applySeoHead } from './lib/seoHead';
import { buildDossierSeoEntry, findSeoEntryByInternalRoute } from './lib/seoRegistry';
import { clearUserState, loadUserState, saveUserState } from './lib/storage';
import {
  applyThemeToDocument,
  normalizeColorPalette,
  normalizeFontFamily,
  normalizeVisualTheme,
  persistVisualThemeCache,
} from './lib/themeManager';
import { HomePage } from './pages/HomePage';
import type { ScenarioSlug } from './pages/scenarios/StrategicScenariosPage';
import type { AppUserState, CityId, DocumentReminder, LoadedDataset, TaskStatus } from './types/data';

// Route-level React.lazy() code splitting (v7.0.0) — keeps initial bundle fast on slow mobile networks
const AdminReviewPage = lazy(() => import('./pages/AdminReviewPage').then((m) => ({ default: m.AdminReviewPage })));
const BookmarksPage = lazy(() => import('./pages/BookmarksPage').then((m) => ({ default: m.BookmarksPage })));
const CategoryHubPage = lazy(() => import('./pages/CategoryHubPage').then((m) => ({ default: m.CategoryHubPage })));
const ClassifiedsPage = lazy(() => import('./pages/community/ClassifiedsPage').then((m) => ({ default: m.ClassifiedsPage })));
const KindnessWallPage = lazy(() => import('./pages/community/KindnessWallPage').then((m) => ({ default: m.KindnessWallPage })));
const TalabehBoardPage = lazy(() => import('./pages/community/TalabehBoardPage').then((m) => ({ default: m.TalabehBoardPage })));
const TranslatorsPage = lazy(() => import('./pages/community/TranslatorsPage').then((m) => ({ default: m.TranslatorsPage })));
const ZiyaratCarpoolPage = lazy(() => import('./pages/community/ZiyaratCarpoolPage').then((m) => ({ default: m.ZiyaratCarpoolPage })));
const DirectoryPage = lazy(() => import('./pages/DirectoryPage').then((m) => ({ default: m.DirectoryPage })));
const DossiersPage = lazy(() => import('./pages/DossiersPage').then((m) => ({ default: m.DossiersPage })));
const FeedbackPage = lazy(() => import('./pages/FeedbackPage').then((m) => ({ default: m.FeedbackPage })));
const GuidePage = lazy(() => import('./pages/GuidePage').then((m) => ({ default: m.GuidePage })));
const LinksPage = lazy(() => import('./pages/LinksPage').then((m) => ({ default: m.LinksPage })));
const NewcomerPage = lazy(() => import('./pages/NewcomerPage').then((m) => ({ default: m.NewcomerPage })));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));
const PopularToolsPage = lazy(() => import('./pages/PopularToolsPage').then((m) => ({ default: m.PopularToolsPage })));
const StrategicScenariosPage = lazy(() => import('./pages/scenarios/StrategicScenariosPage').then((m) => ({ default: m.StrategicScenariosPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const TrustPages = lazy(() => import('./pages/TrustPages').then((m) => ({ default: m.TrustPages })));
const VaultPage = lazy(() => import('./pages/VaultPage').then((m) => ({ default: m.VaultPage })));
const BudgetPage = lazy(() => import('./pages/tools/BudgetPage').then((m) => ({ default: m.BudgetPage })));
const CabotagePage = lazy(() => import('./pages/tools/CabotagePage').then((m) => ({ default: m.CabotagePage })));
const CalendarToolsPage = lazy(() => import('./pages/tools/CalendarToolsPage').then((m) => ({ default: m.CalendarToolsPage })));
const CurrencyToolsPage = lazy(() => import('./pages/tools/CurrencyToolsPage').then((m) => ({ default: m.CurrencyToolsPage })));
const DailyIraqToolsPage = lazy(() => import('./pages/tools/DailyIraqToolsPage').then((m) => ({ default: m.DailyIraqToolsPage })));
const DateDeadlinePage = lazy(() => import('./pages/tools/DateDeadlinePage').then((m) => ({ default: m.DateDeadlinePage })));
const DocWatermarkPage = lazy(() => import('./pages/tools/DocWatermarkPage').then((m) => ({ default: m.DocWatermarkPage })));
const DocumentReminderPage = lazy(() => import('./pages/tools/DocumentReminderPage').then((m) => ({ default: m.DocumentReminderPage })));
const EconomyAndUtilitySuitePage = lazy(() => import('./pages/tools/EconomyAndUtilitySuitePage').then((m) => ({ default: m.EconomyAndUtilitySuitePage })));
const FinanceExtrasPage = lazy(() => import('./pages/tools/FinanceExtrasPage').then((m) => ({ default: m.FinanceExtrasPage })));
const FlightDealsPage = lazy(() => import('./pages/tools/FlightDealsPage').then((m) => ({ default: m.FlightDealsPage })));
const GoldComparePage = lazy(() => import('./pages/tools/GoldComparePage').then((m) => ({ default: m.GoldComparePage })));
const HawzaAndCultureSuitePage = lazy(() => import('./pages/tools/HawzaAndCultureSuitePage').then((m) => ({ default: m.HawzaAndCultureSuitePage })));
const HawzaNoticesPage = lazy(() => import('./pages/tools/HawzaNoticesPage').then((m) => ({ default: m.HawzaNoticesPage })));
const HousingAndFamilySuitePage = lazy(() => import('./pages/tools/HousingAndFamilySuitePage').then((m) => ({ default: m.HousingAndFamilySuitePage })));
const HousingChecklistsPage = lazy(() => import('./pages/tools/HousingChecklistsPage').then((m) => ({ default: m.HousingChecklistsPage })));
const IranIpGuidePage = lazy(() => import('./pages/tools/IranIpGuidePage').then((m) => ({ default: m.IranIpGuidePage })));
const LanguageAndDocsSuitePage = lazy(() => import('./pages/tools/LanguageAndDocsSuitePage').then((m) => ({ default: m.LanguageAndDocsSuitePage })));
const PdfToolsPage = lazy(() => import('./pages/tools/PdfToolsPage').then((m) => ({ default: m.PdfToolsPage })));
const ShariaFinancePage = lazy(() => import('./pages/tools/ShariaFinancePage').then((m) => ({ default: m.ShariaFinancePage })));
const ShariaToolsPage = lazy(() => import('./pages/tools/ShariaToolsPage').then((m) => ({ default: m.ShariaToolsPage })));
const TravelAndAdminSuitePage = lazy(() => import('./pages/tools/TravelAndAdminSuitePage').then((m) => ({ default: m.TravelAndAdminSuitePage })));
const TravelCostComparePage = lazy(() => import('./pages/tools/TravelCostComparePage').then((m) => ({ default: m.TravelCostComparePage })));
const UnitPriceComparePage = lazy(() => import('./pages/tools/UnitPriceComparePage').then((m) => ({ default: m.UnitPriceComparePage })));

const RouteLoadingFallback: React.FC = () => (
  <div className="jk-card p-8 flex flex-col items-center justify-center gap-3 text-center my-4">
    <div className="size-8 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" />
    <p className="text-sm font-bold text-[var(--ink-2)]">در حال بارگذاری ابزار...</p>
  </div>
);

function getInitialLocationResolution() {
  return resolveLocationToInternalRoute(
    window.location.pathname,
    window.location.hash,
    window.location.search
  );
}

function extractItemIdFromRoute(route: string): string | null {
  const matched = ACTIVE_ITEMS.find((item) => item.route === route);
  if (matched) return String(matched.id);
  const m = route.match(/^#\/(?:tool|guide|directory|links)\/(\d+)$/);
  return m ? m[1] : null;
}

const AppShell: React.FC = () => {
  const { showToast } = useToast();
  const [userState, setUserState] = useState<AppUserState>(() => loadUserState());
  const [route, setRoute] = useState<string>(() => getInitialLocationResolution().internalRoute);
  const [requestedPath, setRequestedPath] = useState<string>(() => window.location.pathname + window.location.hash);
  const [dossierIndex, setDossierIndex] = useState<DossierIndexFile | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [feedbackTarget, setFeedbackTarget] = useState<FeedbackContextTarget | null>(null);
  const [reloadingData, setReloadingData] = useState(false);
  const [clickStats, setClickStats] = useState<Record<string, number>>({});
  const [dataset, setDataset] = useState<LoadedDataset>({
    rates: null,
    customs: null,
    holidays: null,
    lunar: null,
    prayer: null,
    notices: null,
    directory: null,
    guides: null,
    links: null,
    fixtureActive: false,
    errors: {},
  });

  // Persist state locally
  useEffect(() => {
    saveUserState(userState);
  }, [userState]);

  const activeVisualTheme = normalizeVisualTheme(userState.visualTheme);
  const activeColorPalette = normalizeColorPalette(userState.colorPalette, activeVisualTheme);
  const activeFontFamily = normalizeFontFamily(userState.fontFamily, activeVisualTheme);

  // Sync decoupled layout, color palette, font family, and light/dark mode on <html>
  useEffect(() => {
    applyThemeToDocument(activeVisualTheme, userState.theme, activeColorPalette, activeFontFamily);
    persistVisualThemeCache(activeVisualTheme, userState.theme, activeColorPalette, activeFontFamily);
  }, [activeVisualTheme, activeColorPalette, activeFontFamily, userState.theme]);

  // Load editable public/data JSON files + optional external rates feed
  useEffect(() => {
    let active = true;
    loadAllData(userState.useFixtures, userState.ratesFeedUrl, false).then((loaded) => {
      if (active) setDataset(loaded);
    });
    return () => {
      active = false;
    };
  }, [userState.useFixtures, userState.ratesFeedUrl]);

  // Live cache-busting reload of all public/data/*.json files
  const handleReloadData = useCallback(async () => {
    if (reloadingData) return;
    setReloadingData(true);
    try {
      const fresh = await loadAllData(userState.useFixtures, userState.ratesFeedUrl, true);
      setDataset(fresh);
      const okCount = fresh.fileHealth?.filter((f) => f.ok).length ?? 0;
      const totalCount = fresh.fileHealth?.length ?? 0;
      showToast(
        totalCount > 0 && okCount === totalCount
          ? 'داده‌های سایت با موفقیت به‌روزرسانی شد'
          : 'بازخوانی داده‌ها انجام شد'
      );
    } catch {
      showToast('خطا در به‌روزرسانی داده‌ها');
    } finally {
      setReloadingData(false);
    }
  }, [reloadingData, userState.useFixtures, userState.ratesFeedUrl, showToast]);

  // Sync live /api/rates or /api/gold-live refresh payload into global dataset.rates
  const handleSyncRatesFromApi = useCallback((raw: Record<string, unknown>) => {
    const normalized = normalizeRawRatesToRatesFile(raw, '/api/rates');
    setDataset((prev) => ({
      ...prev,
      rates: normalized,
      loadedAt: new Date().toISOString(),
    }));
  }, []);

  // Load global click stats on mount
  const refreshClickStats = useCallback(() => {
    void fetchPopularToolStats().then((stats) => setClickStats(stats));
  }, []);

  useEffect(() => {
    refreshClickStats();
  }, [refreshClickStats]);

  // Load dossier index for accurate dynamic <title> / <meta> on dossier routes
  useEffect(() => {
    let active = true;
    void loadDossiersIndex(false).then((idx) => {
      if (active && idx) setDossierIndex(idx);
    });
    return () => {
      active = false;
    };
  }, []);

  // Privacy-safe organic acquisition tracking (once per session, zero PII)
  useEffect(() => {
    recordSessionAcquisition(window.location.pathname || '/');
  }, []);

  const trackRouteVisit = useCallback((targetRoute: string) => {
    const id = extractItemIdFromRoute(targetRoute);
    if (id) {
      setUserState((prev) => ({
        ...prev,
        recentIds: [id, ...prev.recentIds.filter((x) => x !== id)].slice(0, 8),
      }));
      setClickStats((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
      void recordToolClick(id);
    }
  }, []);

  // Clean URL + Legacy Hash Migration listener (popstate + hashchange)
  useEffect(() => {
    const syncFromWindowLocation = (scrollTop: boolean) => {
      const resolved = resolveLocationToInternalRoute(
        window.location.pathname,
        window.location.hash,
        window.location.search
      );
      setRequestedPath(window.location.pathname + window.location.search + window.location.hash);
      if (resolved.needsCanonicalReplace && resolved.canonicalPath) {
        const nextUrl = `${resolved.canonicalPath}${resolved.canonicalSearch}`;
        try {
          window.history.replaceState(null, '', nextUrl);
        } catch {
          // Non-fatal in sandboxed history contexts
        }
      }
      setRoute(resolved.internalRoute);
      if (scrollTop) {
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      }
      trackRouteVisit(resolved.internalRoute);
    };

    syncFromWindowLocation(false);

    const onPopState = () => syncFromWindowLocation(true);
    const onHashChange = () => syncFromWindowLocation(true);

    window.addEventListener('popstate', onPopState);
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('hashchange', onHashChange);
    };
  }, [trackRouteVisit]);

  // Unified dynamic <head> + Schema.org JSON-LD manager on every route change
  useEffect(() => {
    if (route === NOT_FOUND_ROUTE) {
      applySeoHead(null);
      return;
    }

    const dossierMatch = route.match(/^#\/dossier\/([a-zA-Z0-9_-]+)$/);
    if (dossierMatch) {
      const id = dossierMatch[1];
      if (!isValidDossierId(id)) {
        applySeoHead(null);
        return;
      }
      const found = dossierIndex?.units.find((u) => u.id.toLowerCase() === id.toLowerCase());
      if (found) {
        applySeoHead(
          buildDossierSeoEntry({
            id: found.id,
            title: found.title,
            summary: found.summary,
            category: found.category,
            checkedAt: found.checkedAt,
            file: found.file,
          }),
          { dateModified: found.checkedAt }
        );
        return;
      }
    }

    const entry = findSeoEntryByInternalRoute(route);
    applySeoHead(entry);
  }, [route, dossierIndex]);

  // Global Ctrl+K / Cmd+K instant search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navigate = useCallback(
    (nextRoute: string) => {
      const cleanPath = toCleanPath(nextRoute);
      const resolved = resolveLocationToInternalRoute(
        cleanPath,
        nextRoute.startsWith('#/') ? nextRoute : ''
      );
      const targetPath = resolved.canonicalPath
        ? `${resolved.canonicalPath}${resolved.canonicalSearch}`
        : cleanPath;
      const currentFull = window.location.pathname + window.location.search + window.location.hash;
      if (currentFull !== targetPath) {
        try {
          window.history.pushState(null, '', targetPath);
        } catch {
          window.location.hash = resolved.internalRoute;
        }
      }
      setRequestedPath(targetPath);
      setRoute(resolved.internalRoute);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      trackRouteVisit(resolved.internalRoute);
    },
    [trackRouteVisit]
  );

  const goBack = useCallback(() => {
    if (window.history.length > 1 && route !== '#/') {
      window.history.back();
    } else {
      navigate('#/');
    }
  }, [route, navigate]);

  const toggleBookmark = useCallback((itemId: string) => {
    setUserState((prev) => ({
      ...prev,
      bookmarks: prev.bookmarks.includes(itemId)
        ? prev.bookmarks.filter((b) => b !== itemId)
        : [itemId, ...prev.bookmarks],
    }));
  }, []);

  const handleCityChange = useCallback((city: CityId) => {
    setUserState((prev) => ({
      ...prev,
      city,
      newcomerProfile: { ...prev.newcomerProfile, city },
    }));
  }, []);

  const handleSetNewcomerTask = useCallback((taskId: string, status: TaskStatus) => {
    setUserState((prev) => ({
      ...prev,
      newcomerTasks: { ...prev.newcomerTasks, [taskId]: status },
      newcomerCityReviews:
        status === 'done'
          ? { ...prev.newcomerCityReviews, [taskId]: prev.newcomerProfile.city }
          : prev.newcomerCityReviews,
    }));
  }, []);

  const handleAddReminder = useCallback((reminder: Omit<DocumentReminder, 'id'>) => {
    setUserState((prev) => ({
      ...prev,
      documentReminders: [
        { ...reminder, id: `rem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` },
        ...prev.documentReminders,
      ],
    }));
  }, []);

  const openFeedback = useCallback((target: FeedbackContextTarget) => {
    setFeedbackTarget(target);
  }, []);

  const renderPage = () => {
    if (route === '#/' || route === '') {
      return (
        <HomePage
          city={userState.city}
          onSelectCity={handleCityChange}
          activeCategory={activeCategory}
          onSelectCategory={setActiveCategory}
          dataset={dataset}
          manualRates={userState.manualRates}
          persona={userState.persona}
          onSelectPersona={(persona) => setUserState((prev) => ({ ...prev, persona }))}
          visualTheme={activeVisualTheme}
          bookmarks={userState.bookmarks}
          recentIds={userState.recentIds}
          clickStats={clickStats}
          onToggleBookmark={toggleBookmark}
          onNavigate={navigate}
        />
      );
    }

    if (route === '#/about') {
      return <TrustPages kind="about" onNavigate={navigate} onBack={goBack} />;
    }
    if (route === '#/contact') {
      return <TrustPages kind="contact" onNavigate={navigate} onBack={goBack} />;
    }
    if (route === '#/privacy') {
      return <TrustPages kind="privacy" onNavigate={navigate} onBack={goBack} />;
    }
    if (route === '#/terms') {
      return <TrustPages kind="terms" onNavigate={navigate} onBack={goBack} />;
    }
    if (route === '#/editorial-policy') {
      return <TrustPages kind="editorial" onNavigate={navigate} onBack={goBack} />;
    }

    if (route === '#/tools') {
      return (
        <CategoryHubPage
          mode="tools-hub"
          bookmarks={userState.bookmarks}
          onToggleBookmark={toggleBookmark}
          onNavigate={navigate}
          onBack={goBack}
        />
      );
    }

    if (route === '#/community') {
      return (
        <CategoryHubPage
          mode="community-hub"
          bookmarks={userState.bookmarks}
          onToggleBookmark={toggleBookmark}
          onNavigate={navigate}
          onBack={goBack}
        />
      );
    }

    const catHubMatch = route.match(/^#\/category\/(cat-\d{2})$/);
    if (catHubMatch) {
      return (
        <CategoryHubPage
          mode="category"
          categoryId={catHubMatch[1]}
          bookmarks={userState.bookmarks}
          onToggleBookmark={toggleBookmark}
          onNavigate={navigate}
          onBack={goBack}
        />
      );
    }

    if (route === '#/vault') {
      return <VaultPage onBack={goBack} />;
    }

    if (route === '#/popular') {
      return (
        <PopularToolsPage
          clickStats={clickStats}
          onRefreshStats={refreshClickStats}
          onNavigate={navigate}
          onBack={goBack}
        />
      );
    }

    if (route === '#/community/ziyarat') {
      return (
        <ZiyaratCarpoolPage
          defaultCity={userState.city}
          isBookmarked={userState.bookmarks.includes('65')}
          onToggleBookmark={() => toggleBookmark('65')}
          onBack={goBack}
        />
      );
    }

    if (route === '#/community/translators') {
      return (
        <TranslatorsPage
          defaultCity={userState.city}
          isBookmarked={userState.bookmarks.includes('66')}
          onToggleBookmark={() => toggleBookmark('66')}
          onBack={goBack}
        />
      );
    }

    if (route === '#/community/needs') {
      return (
        <ClassifiedsPage
          defaultCity={userState.city}
          isBookmarked={userState.bookmarks.includes('67')}
          onToggleBookmark={() => toggleBookmark('67')}
          onBack={goBack}
        />
      );
    }

    if (route === '#/community/kindness') {
      return (
        <KindnessWallPage
          defaultCity={userState.city}
          isBookmarked={userState.bookmarks.includes('68')}
          onToggleBookmark={() => toggleBookmark('68')}
          onBack={goBack}
        />
      );
    }

    if (route === '#/community/talabeh') {
      return (
        <TalabehBoardPage
          defaultCity={userState.city}
          isBookmarked={userState.bookmarks.includes('69')}
          onToggleBookmark={() => toggleBookmark('69')}
          onBack={goBack}
        />
      );
    }

    if (route === '#/feedback') {
      return (
        <FeedbackPage
          defaultCity={userState.city}
          feedbackConfig={dataset.site?.feedback}
          onBack={goBack}
        />
      );
    }

    if (route === '#/newcomer') {
      return (
        <NewcomerPage
          profile={userState.newcomerProfile}
          tasksState={userState.newcomerTasks}
          cityReviews={userState.newcomerCityReviews}
          onUpdateProfile={(newcomerProfile) =>
            setUserState((prev) => ({
              ...prev,
              city: newcomerProfile.city,
              newcomerProfile,
            }))
          }
          onSetTaskStatus={handleSetNewcomerTask}
          onNavigate={navigate}
          onBack={goBack}
        />
      );
    }

    if (route === '#/bookmarks') {
      return (
        <BookmarksPage
          bookmarks={userState.bookmarks}
          onToggleBookmark={toggleBookmark}
          onNavigate={navigate}
          onBack={goBack}
        />
      );
    }

    if (route === '#/admin') {
      return (
        <AdminReviewPage
          dataset={dataset}
          reloadingData={reloadingData}
          onReloadData={handleReloadData}
          onNavigate={navigate}
          onBack={goBack}
        />
      );
    }

    if (route === '#/settings') {
      return (
        <SettingsPage
          state={userState}
          dataset={dataset}
          reloadingData={reloadingData}
          onReloadData={handleReloadData}
          onUpdateState={setUserState}
          onReplaceState={(next) => setUserState(next)}
          onClearAll={() => setUserState(clearUserState())}
          onBack={goBack}
        />
      );
    }

    if (route === '#/guides') {
      return (
        <GuidePage
          allGuides={dataset.guides?.guides ?? []}
          isBookmarked={false}
          onToggleBookmark={() => {}}
          onNavigate={navigate}
          onBack={goBack}
          onOpenFeedback={openFeedback}
        />
      );
    }

    if (route === '#/dossiers') {
      return <DossiersPage onNavigate={navigate} onBack={goBack} />;
    }

    const dossierMatch = route.match(/^#\/dossier\/([a-zA-Z0-9_-]+)$/);
    if (dossierMatch) {
      if (!isValidDossierId(dossierMatch[1])) {
        return <NotFoundPage requestedPath={requestedPath} onNavigate={navigate} />;
      }
      return (
        <DossiersPage
          dossierId={dossierMatch[1].toLowerCase()}
          onNavigate={navigate}
          onBack={goBack}
        />
      );
    }

    // 8 Strategic Scenarios (#/scenario/:slug)
    const scenarioMatch = route.match(
      /^#\/scenario\/(my-iraqyar|economy-hub|assistant|atlas|community-hub|hawza-hub|admin-desk|travel-hub)$/
    );
    if (scenarioMatch) {
      const slug = scenarioMatch[1] as ScenarioSlug;
      const scenarioItem = ACTIVE_ITEMS.find((i) => i.route === route);
      const idStr = scenarioItem ? String(scenarioItem.id) : slug;
      return (
        <StrategicScenariosPage
          slug={slug}
          userState={userState}
          dataset={dataset}
          isBookmarked={userState.bookmarks.includes(idStr)}
          onToggleBookmark={() => toggleBookmark(idStr)}
          onSelectCity={handleCityChange}
          onNavigate={navigate}
          onBack={goBack}
        />
      );
    }

    // Tool routes
    const toolMatch = route.match(/^#\/tool\/(\d+)$/);
    if (toolMatch) {
      const id = Number(toolMatch[1]);
      const idStr = String(id);
      const isSaved = userState.bookmarks.includes(idStr);
      const onToggle = () => toggleBookmark(idStr);

      if (id === 1 || id === 2 || id === 3 || id === 6) {
        return (
          <CurrencyToolsPage
            toolId={id}
            dataset={dataset}
            manualRates={userState.manualRates}
            rateAlerts={userState.rateAlerts}
            onUpdateRateAlerts={(rateAlerts) =>
              setUserState((prev) => ({ ...prev, rateAlerts }))
            }
            ratesFeedUrl={userState.ratesFeedUrl}
            onUpdateRatesFeedUrl={(ratesFeedUrl) =>
              setUserState((prev) => ({ ...prev, ratesFeedUrl }))
            }
            onUpdateManualRates={(manualRates) =>
              setUserState((prev) => ({ ...prev, manualRates }))
            }
            onRatesSynced={handleSyncRatesFromApi}
            isBookmarked={isSaved}
            onToggleBookmark={onToggle}
            onNavigate={navigate}
            onBack={goBack}
          />
        );
      }

      if (id === 5 || id === 7) {
        return (
          <FinanceExtrasPage
            toolId={id}
            dataset={dataset}
            manualRates={userState.manualRates}
            isBookmarked={isSaved}
            onToggleBookmark={onToggle}
            onNavigate={navigate}
            onBack={goBack}
          />
        );
      }

      if (id === 8) {
        return (
          <GoldComparePage
            dataset={dataset}
            manualRates={userState.manualRates}
            onRatesSynced={handleSyncRatesFromApi}
            isBookmarked={isSaved}
            onToggleBookmark={onToggle}
            onBack={goBack}
          />
        );
      }

      if (id === 9) {
        return (
          <UnitPriceComparePage
            dataset={dataset}
            manualRates={userState.manualRates}
            isBookmarked={isSaved}
            onToggleBookmark={onToggle}
            onBack={goBack}
          />
        );
      }

      if (id === 10 || id === 11 || id === 12 || id === 13 || id === 14) {
        return (
          <CalendarToolsPage
            toolId={id}
            dataset={dataset}
            isBookmarked={isSaved}
            onToggleBookmark={onToggle}
            onNavigate={navigate}
            onBack={goBack}
          />
        );
      }

      if (id === 15) {
        return (
          <DateDeadlinePage
            onAddReminder={handleAddReminder}
            onNavigate={navigate}
            isBookmarked={isSaved}
            onToggleBookmark={onToggle}
            onBack={goBack}
          />
        );
      }

      if (id === 17 || id === 18 || id === 19) {
        return (
          <HawzaNoticesPage
            toolId={id}
            dataset={dataset}
            isBookmarked={isSaved}
            onToggleBookmark={onToggle}
            onNavigate={navigate}
            onBack={goBack}
            onOpenFeedback={openFeedback}
          />
        );
      }

      if (id === 25) {
        const fetchedIqd = dataset.rates?.records.find((r) => r.currency === 'IQD')?.tomanPerUnit ?? null;
        const fetchedUsd = dataset.rates?.records.find((r) => r.currency === 'USD')?.tomanPerUnit ?? null;
        return (
          <BudgetPage
            currency={userState.budgetCurrency}
            members={userState.budgetMembers}
            rows={userState.budgetRows}
            houseA={userState.houseA}
            houseB={userState.houseB}
            iqdToman={userState.manualRates.iqdToman ?? fetchedIqd}
            usdToman={userState.manualRates.usdToman ?? fetchedUsd}
            onChangeCurrency={(budgetCurrency) =>
              setUserState((prev) => ({ ...prev, budgetCurrency }))
            }
            onChangeMembers={(budgetMembers) =>
              setUserState((prev) => ({ ...prev, budgetMembers }))
            }
            onChangeRows={(budgetRows) => setUserState((prev) => ({ ...prev, budgetRows }))}
            onChangeHouses={(houseA, houseB) =>
              setUserState((prev) => ({ ...prev, houseA, houseB }))
            }
            isBookmarked={isSaved}
            onToggleBookmark={onToggle}
            onBack={goBack}
          />
        );
      }

      if (id === 26 || id === 27) {
        const rentalGuide = dataset.guides?.guides.find((g) => g.itemNumber === 26);
        return (
          <HousingChecklistsPage
            toolId={id}
            rentalGuide={rentalGuide}
            handoverChecks={userState.handoverChecks}
            setupEssentials={userState.setupEssentials}
            onChangeHandover={(handoverChecks) =>
              setUserState((prev) => ({ ...prev, handoverChecks }))
            }
            onChangeSetup={(setupEssentials) =>
              setUserState((prev) => ({ ...prev, setupEssentials }))
            }
            isBookmarked={isSaved}
            onToggleBookmark={onToggle}
            onNavigate={navigate}
            onBack={goBack}
          />
        );
      }

      if (id === 39) {
        return (
          <DocumentReminderPage
            reminders={userState.documentReminders}
            onChange={(documentReminders) =>
              setUserState((prev) => ({ ...prev, documentReminders }))
            }
            isBookmarked={isSaved}
            onToggleBookmark={onToggle}
            onBack={goBack}
          />
        );
      }

      if (id === 49 || id === 52 || id === 56) {
        return (
          <DailyIraqToolsPage
            toolId={id}
            dataset={dataset}
            manualRates={userState.manualRates}
            isBookmarked={isSaved}
            onToggleBookmark={onToggle}
            onNavigate={navigate}
            onBack={goBack}
          />
        );
      }

      if (id === 54) {
        return (
          <PdfToolsPage
            isBookmarked={isSaved}
            onToggleBookmark={onToggle}
            onBack={goBack}
          />
        );
      }

      if (id === 55) {
        return (
          <DocWatermarkPage
            isBookmarked={isSaved}
            onToggleBookmark={onToggle}
            onBack={goBack}
          />
        );
      }

      if (id === 41) {
        return (
          <TravelCostComparePage
            dataset={dataset}
            manualRates={userState.manualRates}
            isBookmarked={isSaved}
            onToggleBookmark={onToggle}
            onBack={goBack}
          />
        );
      }

      if (id === 58) {
        return (
          <ShariaToolsPage
            dataset={dataset}
            isBookmarked={isSaved}
            onToggleBookmark={onToggle}
            onBack={goBack}
          />
        );
      }

      if (id === 59) {
        return (
          <ShariaFinancePage
            dataset={dataset}
            manualRates={userState.manualRates}
            isBookmarked={isSaved}
            onToggleBookmark={onToggle}
            onBack={goBack}
          />
        );
      }

      if (id === 62) {
        return (
          <FlightDealsPage
            dataset={dataset}
            manualRates={userState.manualRates}
            isBookmarked={isSaved}
            onToggleBookmark={onToggle}
            onBack={goBack}
          />
        );
      }

      if (id === 63) {
        return (
          <CabotagePage
            dataset={dataset}
            manualRates={userState.manualRates}
            isBookmarked={isSaved}
            onToggleBookmark={onToggle}
            onBack={goBack}
          />
        );
      }

      if (id === 64) {
        return (
          <IranIpGuidePage
            isBookmarked={isSaved}
            onToggleBookmark={onToggle}
            onBack={goBack}
          />
        );
      }

      if (id === 4 || id === 50 || id === 51 || id === 53 || id === 83 || id === 84 || id === 86) {
        return (
          <EconomyAndUtilitySuitePage
            toolId={id}
            city={userState.city}
            dataset={dataset}
            manualRates={userState.manualRates}
            isBookmarked={isSaved}
            onToggleBookmark={onToggle}
            onNavigate={navigate}
            onBack={goBack}
          />
        );
      }

      if (id === 81 || id === 82 || id === 87 || id === 88 || id === 89 || id === 90) {
        return (
          <HousingAndFamilySuitePage
            toolId={id}
            city={userState.city}
            dataset={dataset}
            manualRates={userState.manualRates}
            isBookmarked={isSaved}
            onToggleBookmark={onToggle}
            onNavigate={navigate}
            onBack={goBack}
          />
        );
      }

      if (id === 16 || id === 20 || id === 21 || id === 22 || id === 47 || id === 48) {
        return (
          <HawzaAndCultureSuitePage
            toolId={id}
            city={userState.city}
            dataset={dataset}
            isBookmarked={isSaved}
            onToggleBookmark={onToggle}
            onNavigate={navigate}
            onBack={goBack}
          />
        );
      }

      if (id === 57 || id === 78 || id === 79 || id === 80 || id === 91 || id === 93 || id === 94) {
        return (
          <LanguageAndDocsSuitePage
            toolId={id}
            city={userState.city}
            isBookmarked={isSaved}
            onToggleBookmark={onToggle}
            onNavigate={navigate}
            onBack={goBack}
          />
        );
      }

      if (id === 40 || id === 42 || id === 43 || id === 85 || id === 92) {
        return (
          <TravelAndAdminSuitePage
            toolId={id}
            city={userState.city}
            dataset={dataset}
            manualRates={userState.manualRates}
            isBookmarked={isSaved}
            onToggleBookmark={onToggle}
            onNavigate={navigate}
            onBack={goBack}
          />
        );
      }
    }

    // Guide routes
    const guideMatch = route.match(/^#\/guide\/(\d+)$/);
    if (guideMatch) {
      const id = Number(guideMatch[1]);
      if (id === 26) {
        const rentalGuide = dataset.guides?.guides.find((g) => g.itemNumber === 26);
        return (
          <HousingChecklistsPage
            toolId={26}
            rentalGuide={rentalGuide}
            handoverChecks={userState.handoverChecks}
            setupEssentials={userState.setupEssentials}
            onChangeHandover={(handoverChecks) =>
              setUserState((prev) => ({ ...prev, handoverChecks }))
            }
            onChangeSetup={(setupEssentials) =>
              setUserState((prev) => ({ ...prev, setupEssentials }))
            }
            isBookmarked={userState.bookmarks.includes('26')}
            onToggleBookmark={() => toggleBookmark('26')}
            onNavigate={navigate}
            onBack={goBack}
          />
        );
      }
      const guide = dataset.guides?.guides.find((g) => g.itemNumber === id);
      return (
        <GuidePage
          guide={guide}
          allGuides={dataset.guides?.guides ?? []}
          isBookmarked={userState.bookmarks.includes(String(id))}
          onToggleBookmark={() => toggleBookmark(String(id))}
          onNavigate={navigate}
          onBack={goBack}
          onOpenFeedback={openFeedback}
        />
      );
    }

    // Directory routes (29-35)
    const dirMatch = route.match(/^#\/directory\/(\d+)$/);
    if (dirMatch) {
      const id = Number(dirMatch[1]);
      return (
        <DirectoryPage
          itemNumber={id}
          items={dataset.directory?.items ?? []}
          defaultCity={userState.city}
          isBookmarked={userState.bookmarks.includes(String(id))}
          onToggleBookmark={() => toggleBookmark(String(id))}
          onNavigate={navigate}
          onBack={goBack}
          onOpenFeedback={openFeedback}
        />
      );
    }

    // Links routes (44-46)
    const linksMatch = route.match(/^#\/links\/(44|45|46)$/);
    if (linksMatch) {
      const id = Number(linksMatch[1]) as 44 | 45 | 46;
      return (
        <LinksPage
          itemNumber={id}
          linksData={dataset.links}
          isBookmarked={userState.bookmarks.includes(String(id))}
          onToggleBookmark={() => toggleBookmark(String(id))}
          onNavigate={navigate}
          onBack={goBack}
          onOpenFeedback={openFeedback}
        />
      );
    }

    // Explicit 404 page (eliminates Soft 404 fallback to Home)
    return <NotFoundPage requestedPath={requestedPath} onNavigate={navigate} />;
  };

  return (
    <Layout
      currentRoute={route}
      activeCategory={activeCategory}
      onSelectCategory={setActiveCategory}
      city={userState.city}
      onCityChange={handleCityChange}
      theme={userState.theme}
      visualTheme={activeVisualTheme}
      colorPalette={activeColorPalette}
      fontFamily={activeFontFamily}
      onToggleTheme={() =>
        setUserState((prev) => ({
          ...prev,
          theme: prev.theme === 'dark' ? 'light' : 'dark',
        }))
      }
      onSelectColorMode={(theme) =>
        setUserState((prev) => ({
          ...prev,
          theme,
        }))
      }
      onSelectVisualTheme={(visualTheme) =>
        setUserState((prev) => ({
          ...prev,
          visualTheme,
          colorPalette: normalizeColorPalette(prev.colorPalette, normalizeVisualTheme(prev.visualTheme)),
          fontFamily: normalizeFontFamily(prev.fontFamily, normalizeVisualTheme(prev.visualTheme)),
        }))
      }
      onSelectColorPalette={(colorPalette) =>
        setUserState((prev) => ({
          ...prev,
          colorPalette,
        }))
      }
      onSelectFontFamily={(fontFamily) =>
        setUserState((prev) => ({
          ...prev,
          fontFamily,
        }))
      }
      bookmarks={userState.bookmarks}
      onToggleBookmark={toggleBookmark}
      onNavigate={navigate}
      onOpenSearch={() => setSearchOpen(true)}
      onOpenFeedback={openFeedback}
      onReloadData={handleReloadData}
      reloadingData={reloadingData}
      fixtureActive={dataset.fixtureActive}
    >
      <Suspense fallback={<RouteLoadingFallback />}>{renderPage()}</Suspense>

      {(() => {
        if (route === NOT_FOUND_ROUTE || route === '#/' || route === '') return null;
        const activeEntry = findSeoEntryByInternalRoute(route);
        if (!activeEntry || !activeEntry.indexable || activeEntry.catalogId === undefined) return null;
        return <ServiceSeoContextPanel entry={activeEntry} onNavigate={navigate} />;
      })()}

      <SearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectRoute={navigate}
        dataset={dataset}
        city={userState.city}
      />

      <FeedbackModal
        open={feedbackTarget !== null}
        target={feedbackTarget}
        defaultCity={userState.city}
        feedbackConfig={dataset.site?.feedback}
        onClose={() => setFeedbackTarget(null)}
      />

      <AuthModal defaultCity={userState.city} />
    </Layout>
  );
};

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <ToastProvider>
          <AppShell />
        </ToastProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
};

export default App;
