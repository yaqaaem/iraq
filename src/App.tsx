import React, { useCallback, useEffect, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FeedbackModal } from './components/FeedbackModal';
import { Layout } from './components/Layout';
import { SearchModal } from './components/SearchModal';
import { ToastProvider, useToast } from './components/Toast';
import { AuthProvider } from './contexts/AuthContext';
import { ACTIVE_ITEMS } from './data/catalog';
import { fetchPopularToolStats, recordToolClick } from './lib/analytics';
import { loadAllData, normalizeRawRatesToRatesFile } from './lib/dataLoader';
import type { FeedbackContextTarget } from './lib/feedback';
import { clearUserState, loadUserState, saveUserState } from './lib/storage';
import {
  applyThemeToDocument,
  normalizeVisualTheme,
  persistVisualThemeCache,
} from './lib/themeManager';
import { AdminReviewPage } from './pages/AdminReviewPage';
import { BookmarksPage } from './pages/BookmarksPage';
import { ClassifiedsPage } from './pages/community/ClassifiedsPage';
import { KindnessWallPage } from './pages/community/KindnessWallPage';
import { TalabehBoardPage } from './pages/community/TalabehBoardPage';
import { TranslatorsPage } from './pages/community/TranslatorsPage';
import { ZiyaratCarpoolPage } from './pages/community/ZiyaratCarpoolPage';
import { DirectoryPage } from './pages/DirectoryPage';
import { DossiersPage } from './pages/DossiersPage';
import { FeedbackPage } from './pages/FeedbackPage';
import { GuidePage } from './pages/GuidePage';
import { HomePage } from './pages/HomePage';
import { LinksPage } from './pages/LinksPage';
import { NewcomerPage } from './pages/NewcomerPage';
import { PopularToolsPage } from './pages/PopularToolsPage';
import {
  StrategicScenariosPage,
  type ScenarioSlug,
} from './pages/scenarios/StrategicScenariosPage';
import { SettingsPage } from './pages/SettingsPage';
import { BudgetPage } from './pages/tools/BudgetPage';
import { CabotagePage } from './pages/tools/CabotagePage';
import { CalendarToolsPage } from './pages/tools/CalendarToolsPage';
import { CurrencyToolsPage } from './pages/tools/CurrencyToolsPage';
import { DailyIraqToolsPage } from './pages/tools/DailyIraqToolsPage';
import { DateDeadlinePage } from './pages/tools/DateDeadlinePage';
import { DocWatermarkPage } from './pages/tools/DocWatermarkPage';
import { DocumentReminderPage } from './pages/tools/DocumentReminderPage';
import { EconomyAndUtilitySuitePage } from './pages/tools/EconomyAndUtilitySuitePage';
import { FinanceExtrasPage } from './pages/tools/FinanceExtrasPage';
import { FlightDealsPage } from './pages/tools/FlightDealsPage';
import { GoldComparePage } from './pages/tools/GoldComparePage';
import { HawzaAndCultureSuitePage } from './pages/tools/HawzaAndCultureSuitePage';
import { HawzaNoticesPage } from './pages/tools/HawzaNoticesPage';
import { HousingAndFamilySuitePage } from './pages/tools/HousingAndFamilySuitePage';
import { HousingChecklistsPage } from './pages/tools/HousingChecklistsPage';
import { IranIpGuidePage } from './pages/tools/IranIpGuidePage';
import { LanguageAndDocsSuitePage } from './pages/tools/LanguageAndDocsSuitePage';
import { PdfToolsPage } from './pages/tools/PdfToolsPage';
import { ShariaFinancePage } from './pages/tools/ShariaFinancePage';
import { ShariaToolsPage } from './pages/tools/ShariaToolsPage';
import { TravelAndAdminSuitePage } from './pages/tools/TravelAndAdminSuitePage';
import { TravelCostComparePage } from './pages/tools/TravelCostComparePage';
import { UnitPriceComparePage } from './pages/tools/UnitPriceComparePage';
import type { AppUserState, CityId, DocumentReminder, LoadedDataset, TaskStatus } from './types/data';

function getHashRoute(): string {
  const raw = window.location.hash;
  if (!raw || raw === '#' || raw === '#/') return '#/';
  return raw;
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
  const [route, setRoute] = useState<string>(() => getHashRoute());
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

  // Sync 3-theme data-theme and light/dark mode class on <html>
  useEffect(() => {
    applyThemeToDocument(activeVisualTheme, userState.theme);
    persistVisualThemeCache(activeVisualTheme, userState.theme);
  }, [activeVisualTheme, userState.theme]);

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

  // Hash navigation listener + real-time tool click tracking
  useEffect(() => {
    const trackRouteVisit = (targetRoute: string) => {
      const id = extractItemIdFromRoute(targetRoute);
      if (id) {
        setUserState((prev) => ({
          ...prev,
          recentIds: [id, ...prev.recentIds.filter((x) => x !== id)].slice(0, 8),
        }));
        setClickStats((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
        void recordToolClick(id);
      }
    };

    // Track initial direct link if landing on a tool route
    trackRouteVisit(getHashRoute());

    const onHashChange = () => {
      const next = getHashRoute();
      setRoute(next);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      trackRouteVisit(next);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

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

  const navigate = useCallback((nextRoute: string) => {
    if (window.location.hash !== nextRoute) {
      window.location.hash = nextRoute;
    } else {
      setRoute(nextRoute);
    }
  }, []);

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
          bookmarks={userState.bookmarks}
          recentIds={userState.recentIds}
          clickStats={clickStats}
          onToggleBookmark={toggleBookmark}
          onNavigate={navigate}
        />
      );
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
      return (
        <DossiersPage
          dossierId={dossierMatch[1]}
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

    // Fallback to Home
    return (
      <HomePage
        city={userState.city}
        onSelectCity={handleCityChange}
        activeCategory={activeCategory}
        onSelectCategory={setActiveCategory}
        dataset={dataset}
        manualRates={userState.manualRates}
        bookmarks={userState.bookmarks}
        recentIds={userState.recentIds}
        clickStats={clickStats}
        onToggleBookmark={toggleBookmark}
        onNavigate={navigate}
      />
    );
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
      {renderPage()}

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
