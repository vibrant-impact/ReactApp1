import { useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Clock,
  ListChecks,
  Menu,
  Music2,
  Plus,
  X,
} from 'lucide-react';
import { CategoryBreakdown } from './components/CategoryBreakdown';
import { FocusAudioPanel } from './components/FocusAudioPanel';
import { FocusTimerConsole, type PendingTaskSelection } from './components/FocusTimerConsole';
import { SessionList, type CategoryFilter, type DateScope } from './components/SessionList';
import { WorkspaceHeaderBanner } from './components/WorkspaceHeaderBanner';
import { useFocusPlaylists } from './hooks/useFocusPlaylists';
import { useFocusSessions, type LogSessionInput } from './hooks/useFocusSessions';
import { useFocusSetups } from './hooks/useFocusSetups';
import syncStateIcon from './assets/syncstate_icon.png';
import {
  buildRecentTasks,
  CATEGORY_DARK_TEXT_COLORS,
  CATEGORY_TEXT_COLORS,
  extractSetupFromSession,
  FOCUS_CATEGORIES,
  formatDuration,
  getLocalDayKey,
  type FocusCategory,
  type FocusSession,
  type RecentTaskEntry,
  type WorkspaceView,
} from './types/focus';

const DISMISSED_RECENT_TASKS_KEY = 'syncstate_dismissed_recent_tasks_v1';

/**
 * Reads dismissed recent-task timestamps from localStorage so removed
 * quick-select tasks stay hidden unless run again later.
 */
function readDismissedRecentTasks(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(DISMISSED_RECENT_TASKS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const cleaned: Record<string, number> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof value === 'number' && Number.isFinite(value)) {
        cleaned[key] = value;
      }
    }
    return cleaned;
  } catch {
    return {};
  }
}

/**
 * Persists dismissed recent-task timestamps to localStorage.
 */
function writeDismissedRecentTasks(map: Record<string, number>) {
  try {
    window.localStorage.setItem(DISMISSED_RECENT_TASKS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

const VIEW_LABELS: Record<WorkspaceView, string> = {
  timer: 'Focus Timer',
  audio: 'Focus Soundscapes',
  history: 'All Sessions',
  breakdown: 'Daily Breakdown',
};

/**
 * Root application component for SyncState.
 * Coordinates workspace navigation, daily focus metrics, timer sessions,
 * Spotify soundscapes, and localStorage persistence.
 */
export default function App() {
  const {
    sessions,
    loadingSessions,
    saving,
    errorMessage,
    dismissError,
    logCompletedSession,
    updateSession,
    deleteSession,
  } = useFocusSessions();

  const {
    customPlaylists,
    savingPlaylist,
    playlistError,
    dismissPlaylistError,
    addCustomPlaylist,
    deleteCustomPlaylist,
  } = useFocusPlaylists();

  const {
    savedSetups,
    savingSetup,
    setupError,
    dismissSetupError,
    saveFocusSetup,
    deleteFocusSetup,
  } = useFocusSetups();

  const [activeView, setActiveView] = useState<WorkspaceView>('timer');
  const [selectedCategory, setSelectedCategory] = useState<FocusCategory>('Work');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('All');
  const [dateScope, setDateScope] = useState<DateScope>('today');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [pendingTaskSelection, setPendingTaskSelection] =
    useState<PendingTaskSelection | null>(null);
  const [dismissedRecentTasks, setDismissedRecentTasks] = useState<Record<string, number>>(() =>
    readDismissedRecentTasks()
  );

  const taskInputRef = useRef<HTMLInputElement | null>(null);
  const todayKey = getLocalDayKey(new Date());

  // Build deduplicated list of recently run tasks for quick reselection
  const recentTasks = useMemo(
    () => buildRecentTasks(sessions, dismissedRecentTasks),
    [sessions, dismissedRecentTasks]
  );

  // Filter sessions logged on the current local calendar day
  const todaySessions = useMemo(
    () => sessions.filter((session) => session.dayKey === todayKey),
    [sessions, todayKey]
  );

  // Compute daily summary metrics (total time, count, average, top category)
  const todayMetrics = useMemo(() => {
    const totalSeconds = todaySessions.reduce((sum, session) => sum + session.durationSeconds, 0);
    const count = todaySessions.length;
    const avgSeconds = count > 0 ? Math.round(totalSeconds / count) : 0;

    const totalsByCategory = new Map<FocusCategory, number>();
    for (const session of todaySessions) {
      totalsByCategory.set(
        session.category,
        (totalsByCategory.get(session.category) ?? 0) + session.durationSeconds
      );
    }

    let topCategory: FocusCategory | null = null;
    let topSeconds = 0;
    for (const [category, seconds] of totalsByCategory.entries()) {
      if (seconds > topSeconds) {
        topSeconds = seconds;
        topCategory = category;
      }
    }

    return {
      totalSeconds,
      count,
      avgSeconds,
      topCategory,
      topSeconds,
    };
  }, [todaySessions]);

  // Count total logged sessions per category for sidebar badges
  const categoryCounts = useMemo(() => {
    const counts: Record<CategoryFilter, number> = {
      All: sessions.length,
      Work: 0,
      Study: 0,
      Meditation: 0,
      Exercise: 0,
    };
    for (const session of sessions) {
      counts[session.category] += 1;
    }
    return counts;
  }, [sessions]);

  /**
   * Switches to the timer view and focuses the task name input.
   */
  const focusTaskInput = () => {
    setActiveView('timer');
    window.setTimeout(() => {
      taskInputRef.current?.focus();
    }, 30);
  };

  /**
   * Pre-selects a category from the breakdown view and jumps to the timer.
   */
  const handleQuickStartCategory = (category: FocusCategory) => {
    setSelectedCategory(category);
    setActiveView('timer');
    setMobileNavOpen(false);
    window.setTimeout(() => {
      taskInputRef.current?.focus();
    }, 30);
  };

  /**
   * Applies a category filter from the sidebar navigation.
   */
  const handleSidebarCategoryFilter = (category: CategoryFilter) => {
    setCategoryFilter(category);
    if (activeView === 'breakdown') {
      setActiveView('history');
    }
    setMobileNavOpen(false);
  };

  /**
   * Loads a previous session's task name and setup back into the timer console.
   */
  const handleReuseSession = (session: FocusSession) => {
    setPendingTaskSelection({
      requestId: Date.now(),
      taskName: session.taskName,
      setup: extractSetupFromSession(session),
    });
    setActiveView('timer');
    setMobileNavOpen(false);
    window.setTimeout(() => {
      taskInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      taskInputRef.current?.focus();
    }, 40);
  };

  /**
   * Hides a task from the recent tasks quick-select list.
   */
  const handleDeleteRecentTask = (entry: RecentTaskEntry) => {
    setDismissedRecentTasks((previousMap) => {
      const updatedMap = {
        ...previousMap,
        [entry.key]: Math.max(Date.now(), entry.lastRunAtMs + 1000),
      };
      writeDismissedRecentTasks(updatedMap);
      return updatedMap;
    });
  };

  /**
   * Logs a completed session and resets the category filter if it would hide the new entry.
   */
  const handleCompleteSession = async (payload: LogSessionInput) => {
    await logCompletedSession(payload);
    if (categoryFilter !== 'All' && categoryFilter !== payload.category) {
      setCategoryFilter('All');
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0C2629] text-slate-100">
      <div className="h-16 px-6 flex items-center justify-between border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2.5 shrink-0">
          <img
            src={syncStateIcon}
            alt=""
            aria-hidden="true"
            className="w-7 h-7 object-contain shrink-0"
          />
          <span className="font-display text-lg font-bold tracking-wide text-white whitespace-nowrap">
            SyncState
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden inline-flex items-center justify-center w-9 h-9 text-teal-200 hover:text-white rounded-md cursor-pointer"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto px-3 py-5 space-y-7">
        <div className="space-y-1">
          <p className="px-3 text-xs font-medium tracking-wide text-teal-300/65">Workspace</p>
          <button
            type="button"
            onClick={() => {
              setActiveView('timer');
              setDateScope('today');
              setMobileNavOpen(false);
            }}
            className={`w-full flex items-center gap-2.5 min-h-[40px] px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeView === 'timer'
                ? 'bg-teal-400/15 text-teal-200'
                : 'text-slate-300 hover:bg-white/5 hover:text-white'
            }`}
          >
            <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
            Focus Timer
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveView('audio');
              setMobileNavOpen(false);
            }}
            className={`w-full flex items-center gap-2.5 min-h-[40px] px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeView === 'audio'
                ? 'bg-teal-400/15 text-teal-200'
                : 'text-slate-300 hover:bg-white/5 hover:text-white'
            }`}
          >
            <Music2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            Soundscapes
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveView('history');
              setDateScope('all');
              setMobileNavOpen(false);
            }}
            className={`w-full flex items-center justify-between gap-2.5 min-h-[40px] px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeView === 'history'
                ? 'bg-teal-400/15 text-teal-200'
                : 'text-slate-300 hover:bg-white/5 hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <ListChecks className="w-4 h-4 shrink-0" aria-hidden="true" />
              All Sessions
            </span>
            <span className="text-xs font-mono tabular-nums text-teal-200/60">
              {sessions.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveView('breakdown');
              setMobileNavOpen(false);
            }}
            className={`w-full flex items-center gap-2.5 min-h-[40px] px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeView === 'breakdown'
                ? 'bg-teal-400/15 text-teal-200'
                : 'text-slate-300 hover:bg-white/5 hover:text-white'
            }`}
          >
            <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
            Daily Breakdown
          </button>
        </div>

        <div className="space-y-1">
          <p className="px-3 text-xs font-medium tracking-wide text-teal-300/65">Categories</p>
          {(['All', ...FOCUS_CATEGORIES] as const).map((category) => {
            const active = categoryFilter === category && activeView !== 'breakdown';
            return (
              <button
                key={category}
                type="button"
                onClick={() => handleSidebarCategoryFilter(category)}
                className={`w-full flex items-center justify-between min-h-[38px] px-3 py-1.5 text-sm rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white/10 font-medium text-white'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className={category === 'All' ? '' : CATEGORY_DARK_TEXT_COLORS[category]}>
                  {category === 'All' ? 'All Categories' : category}
                </span>
                <span className="text-xs font-mono tabular-nums text-teal-200/60">
                  {categoryCounts[category]}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Sidebar Footer Summary */}
      <div className="p-5 border-t border-white/10 bg-[#081C1F] space-y-1">
        <p className="text-xs text-teal-200/75">Logged today</p>
        <p className="font-mono tabular-nums text-xl font-semibold text-amber-200">
          {formatDuration(todayMetrics.totalSeconds)}
        </p>
        <p className="text-xs text-teal-200/65 font-mono tabular-nums">
          {todayMetrics.count} completed {todayMetrics.count === 1 ? 'session' : 'sessions'}
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F3F7F6] text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-60 shrink-0 border-r border-[#081C1F]">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/45"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[80vw] h-full">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar: Contextual Breadcrumb */}
        <header className="h-16 bg-white/90 backdrop-blur-xs border-b border-[#DCE6E4] px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-6 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 -ml-2 text-slate-600 hover:text-teal-900 rounded-lg cursor-pointer"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="font-display font-bold text-teal-950 lg:hidden">
                SyncState
              </span>
              <span className="text-slate-300 lg:hidden" aria-hidden="true">
                /
              </span>
              <span className="text-slate-500 hidden lg:inline">Workspace</span>
              <span className="text-slate-300 hidden lg:inline" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-teal-950 truncate">
                {VIEW_LABELS[activeView]}
              </span>
            </div>
          </div>

          <span className="text-xs font-mono text-slate-500 hidden sm:inline">
            Saved locally in browser
          </span>
        </header>

        {/* Primary Workspace Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-10 py-8">
          <div className="max-w-5xl mx-auto space-y-8">
            {errorMessage && (
              <div
                role="alert"
                className="bg-rose-50 border border-rose-200 rounded-lg px-4 py-3 flex items-center justify-between gap-4 text-sm text-rose-800"
              >
                <span>{errorMessage}</span>
                <button
                  type="button"
                  onClick={dismissError}
                  aria-label="Dismiss error"
                  className="p-1 text-rose-600 hover:text-rose-900 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Panoramic Visual Header Banner */}
            <WorkspaceHeaderBanner
              todayTotalSeconds={todayMetrics.totalSeconds}
              todaySessionCount={todayMetrics.count}
              selectedCategory={selectedCategory}
              heading={
                activeView === 'audio'
                  ? 'Focus Soundscapes'
                  : activeView === 'history'
                  ? 'Session History'
                  : activeView === 'breakdown'
                  ? 'Daily Breakdown'
                  : 'SyncState Focus Studio'
              }
              subtitle={
                activeView === 'audio'
                  ? 'Play curated Spotify playlists matched to each brainwave state or save your own favorites.'
                  : activeView === 'history'
                  ? 'Review, edit, or filter every completed focus session across your log.'
                  : activeView === 'breakdown'
                  ? 'See how your focus time balances across Work, Study, Meditation, and Exercise.'
                  : 'Set your intention, align with your target brainwave state, and stay anchored through every session.'
              }
            />

            {activeView === 'timer' && (
              <>
                <FocusTimerConsole
                  selectedCategory={selectedCategory}
                  onCategoryChange={setSelectedCategory}
                  onCompleteSession={handleCompleteSession}
                  taskInputRef={taskInputRef}
                  saving={saving}
                  savedSetups={savedSetups}
                  savingSetup={savingSetup}
                  setupError={setupError}
                  onDismissSetupError={dismissSetupError}
                  onSaveSetup={saveFocusSetup}
                  onDeleteSetup={deleteFocusSetup}
                  recentTasks={recentTasks}
                  onDeleteRecentTask={handleDeleteRecentTask}
                  pendingTaskSelection={pendingTaskSelection}
                  onClearPendingTaskSelection={() => setPendingTaskSelection(null)}
                />

                {/* Full-Width 4-Column Daily Summary Strip */}
                <section
                  aria-label="Today's Focus Summary"
                  className="bg-white border border-[#D8E4E2] rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E2ECEA]"
                >
                  <div className="p-5 sm:p-6 space-y-1">
                    <p className="text-xs font-medium text-slate-500">Total Focus Today</p>
                    <p className="font-mono tabular-nums text-2xl font-semibold text-teal-800">
                      {formatDuration(todayMetrics.totalSeconds)}
                    </p>
                  </div>
                  <div className="p-5 sm:p-6 space-y-1 border-l border-[#E2ECEA] lg:border-l-0">
                    <p className="text-xs font-medium text-slate-500">Completed Today</p>
                    <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
                      {todayMetrics.count}
                    </p>
                  </div>
                  <div className="p-5 sm:p-6 space-y-1">
                    <p className="text-xs font-medium text-slate-500">Average Duration</p>
                    <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
                      {todayMetrics.count > 0 ? formatDuration(todayMetrics.avgSeconds) : '—'}
                    </p>
                  </div>
                  <div className="p-5 sm:p-6 space-y-1 border-l border-[#E2ECEA] lg:border-l-0">
                    <p className="text-xs font-medium text-slate-500">Top Category</p>
                    <p
                      className={`font-display text-2xl font-semibold truncate ${
                        todayMetrics.topCategory
                          ? CATEGORY_TEXT_COLORS[todayMetrics.topCategory]
                          : 'text-slate-400'
                      }`}
                    >
                      {todayMetrics.topCategory ?? '—'}
                    </p>
                  </div>
                </section>
              </>
            )}

            {activeView === 'audio' && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={focusTaskInput}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Clock className="w-4 h-4" aria-hidden="true" />
                  Back to Timer
                </button>
              </div>
            )}

            {/* Kept persistently mounted across views so Spotify playback never drops */}
            <div className={activeView === 'timer' || activeView === 'audio' ? 'block' : 'hidden'}>
              <FocusAudioPanel
                selectedCategory={selectedCategory}
                customPlaylists={customPlaylists}
                savingPlaylist={savingPlaylist}
                playlistError={playlistError}
                onDismissPlaylistError={dismissPlaylistError}
                onAddCustomPlaylist={addCustomPlaylist}
                onDeleteCustomPlaylist={deleteCustomPlaylist}
              />
            </div>

            {activeView === 'timer' && (
              <SessionList
                sessions={sessions}
                loading={loadingSessions}
                categoryFilter={categoryFilter}
                onCategoryFilterChange={setCategoryFilter}
                dateScope={dateScope}
                onDateScopeChange={setDateScope}
                onStartFirstSession={focusTaskInput}
                onReuseSession={handleReuseSession}
                onUpdateSession={updateSession}
                onDeleteSession={deleteSession}
                title="Completed Focus Sessions"
              />
            )}

            {activeView === 'history' && (
              <div className="space-y-6">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={focusTaskInput}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    New Focus Session
                  </button>
                </div>

                <SessionList
                  sessions={sessions}
                  loading={loadingSessions}
                  categoryFilter={categoryFilter}
                  onCategoryFilterChange={setCategoryFilter}
                  dateScope={dateScope}
                  onDateScopeChange={setDateScope}
                  onStartFirstSession={focusTaskInput}
                  onReuseSession={handleReuseSession}
                  onUpdateSession={updateSession}
                  onDeleteSession={deleteSession}
                  title="All Logged Sessions"
                />
              </div>
            )}

            {activeView === 'breakdown' && (
              <div className="space-y-6">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={focusTaskInput}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    New Focus Session
                  </button>
                </div>

                <CategoryBreakdown
                  sessions={sessions}
                  dateScope={dateScope}
                  onDateScopeChange={setDateScope}
                  onQuickStartCategory={handleQuickStartCategory}
                />
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}