import React, { useCallback, useEffect, useState } from 'react';
import { Layout } from './components/Layout';
import { SearchModal } from './components/SearchModal';
import { ToastProvider } from './components/Toast';
import { loadAllData } from './lib/dataLoader';
import { clearUserState, loadUserState, saveUserState } from './lib/storage';
import { BookmarksPage } from './pages/BookmarksPage';
import { DirectoryPage } from './pages/DirectoryPage';
import { GuidePage } from './pages/GuidePage';
import { HomePage } from './pages/HomePage';
import { LinksPage } from './pages/LinksPage';
import { NewcomerPage } from './pages/NewcomerPage';
import { SettingsPage } from './pages/SettingsPage';
import { BudgetPage } from './pages/tools/BudgetPage';
import { CalendarToolsPage } from './pages/tools/CalendarToolsPage';
import { CurrencyToolsPage } from './pages/tools/CurrencyToolsPage';
import { DailyIraqToolsPage } from './pages/tools/DailyIraqToolsPage';
import { DocumentReminderPage } from './pages/tools/DocumentReminderPage';
import { FinanceExtrasPage } from './pages/tools/FinanceExtrasPage';
import { HawzaNoticesPage } from './pages/tools/HawzaNoticesPage';
import { HousingChecklistsPage } from './pages/tools/HousingChecklistsPage';
import { PdfToolsPage } from './pages/tools/PdfToolsPage';
import { ShariaToolsPage } from './pages/tools/ShariaToolsPage';
import type { AppUserState, CityId, LoadedDataset, TaskStatus } from './types/data';

function getHashRoute(): string {
  const raw = window.location.hash;
  if (!raw || raw === '#' || raw === '#/') return '#/';
  return raw;
}

function extractItemIdFromRoute(route: string): string | null {
  const m = route.match(/^#\/(?:tool|guide|directory|links)\/(\d+)$/);
  return m ? m[1] : null;
}

export const App: React.FC = () => {
  const [userState, setUserState] = useState<AppUserState>(() => loadUserState());
  const [route, setRoute] = useState<string>(() => getHashRoute());
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [searchOpen, setSearchOpen] = useState(false);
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

  // Sync dark mode class and Jellykit data-theme attribute on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (userState.theme === 'dark') {
      root.classList.add('dark');
      root.setAttribute('data-theme', 'dark');
    } else {
      root.classList.remove('dark');
      root.removeAttribute('data-theme');
    }
  }, [userState.theme]);

  // Load editable public/data JSON files + optional external rates feed
  useEffect(() => {
    let active = true;
    loadAllData(userState.useFixtures, userState.ratesFeedUrl).then((loaded) => {
      if (active) setDataset(loaded);
    });
    return () => {
      active = false;
    };
  }, [userState.useFixtures, userState.ratesFeedUrl]);

  // Hash navigation listener (supports browser Back / Forward cleanly)
  useEffect(() => {
    const onHashChange = () => {
      const next = getHashRoute();
      setRoute(next);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });

      const id = extractItemIdFromRoute(next);
      if (id) {
        setUserState((prev) => ({
          ...prev,
          recentIds: [id, ...prev.recentIds.filter((x) => x !== id)].slice(0, 8),
        }));
      }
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
          onToggleBookmark={toggleBookmark}
          onNavigate={navigate}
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

    if (route === '#/settings') {
      return (
        <SettingsPage
          state={userState}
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

      if (id === 17 || id === 18 || id === 19) {
        return (
          <HawzaNoticesPage
            toolId={id}
            dataset={dataset}
            isBookmarked={isSaved}
            onToggleBookmark={onToggle}
            onNavigate={navigate}
            onBack={goBack}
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
        onToggleBookmark={toggleBookmark}
        onNavigate={navigate}
      />
    );
  };

  return (
    <ToastProvider>
      <Layout
        currentRoute={route}
        activeCategory={activeCategory}
        onSelectCategory={setActiveCategory}
        city={userState.city}
        onCityChange={handleCityChange}
        theme={userState.theme}
        onToggleTheme={() =>
          setUserState((prev) => ({
            ...prev,
            theme: prev.theme === 'dark' ? 'light' : 'dark',
          }))
        }
        bookmarks={userState.bookmarks}
        onToggleBookmark={toggleBookmark}
        onNavigate={navigate}
        onOpenSearch={() => setSearchOpen(true)}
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
      </Layout>
    </ToastProvider>
  );
};

export default App;
