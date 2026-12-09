import { useMemo, useState } from 'react';
import { Check, Pencil, RotateCcw, Search, Trash2, X } from 'lucide-react';
import {
  CATEGORY_ACTIVE_TAB_STYLES,
  CATEGORY_TEXT_COLORS,
  FOCUS_CATEGORIES,
  formatDayLabel,
  formatDuration,
  formatTimeOfDay,
  getLocalDayKey,
  sanitizeTaskName,
  TASK_NAME_MAX_LENGTH,
  type FocusCategory,
  type FocusSession,
} from '../types/focus';

export type CategoryFilter = 'All' | FocusCategory;
export type DateScope = 'today' | 'all';

interface SessionListProps {
  sessions: FocusSession[];
  loading: boolean;
  categoryFilter: CategoryFilter;
  onCategoryFilterChange: (category: CategoryFilter) => void;
  dateScope: DateScope;
  onDateScopeChange?: (scope: DateScope) => void;
  onStartFirstSession: () => void;
  onReuseSession?: (session: FocusSession) => void;
  onUpdateSession: (
    sessionId: string,
    updates: { taskName: string; category: FocusCategory }
  ) => Promise<void>;
  onDeleteSession: (sessionId: string) => Promise<void>;
  title?: string;
}

/**
 * Filterable, searchable table of completed focus sessions with
 * inline editing, deletion, and one-click task reuse.
 */
export function SessionList({
  sessions,
  loading,
  categoryFilter,
  onCategoryFilterChange,
  dateScope,
  onDateScopeChange,
  onStartFirstSession,
  onReuseSession,
  onUpdateSession,
  onDeleteSession,
  title = 'Completed Focus Sessions',
}: SessionListProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTaskName, setEditTaskName] = useState('');
  const [editCategory, setEditCategory] = useState<FocusCategory>('Work');
  const [busyId, setBusyId] = useState<string | null>(null);

  const todayKey = getLocalDayKey(new Date());

  const scopedSessions = useMemo(() => {
    if (dateScope === 'today') {
      return sessions.filter((s) => s.dayKey === todayKey);
    }
    return sessions;
  }, [sessions, dateScope, todayKey]);

  const filteredSessions = useMemo(() => {
    const queryLower = searchQuery.trim().toLowerCase();
    return scopedSessions.filter((session) => {
      if (categoryFilter !== 'All' && session.category !== categoryFilter) {
        return false;
      }
      if (
        queryLower &&
        !session.taskName.toLowerCase().includes(queryLower) &&
        !session.category.toLowerCase().includes(queryLower)
      ) {
        return false;
      }
      return true;
    });
  }, [scopedSessions, categoryFilter, searchQuery]);

  const hasActiveFilters = categoryFilter !== 'All' || searchQuery.trim().length > 0;

  const beginEdit = (session: FocusSession) => {
    setEditingId(session.id);
    setEditTaskName(session.taskName);
    setEditCategory(session.category);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditTaskName('');
  };

  const commitEdit = async (sessionId: string) => {
    const clean = sanitizeTaskName(editTaskName);
    if (!clean) return;
    setBusyId(sessionId);
    try {
      await onUpdateSession(sessionId, { taskName: clean, category: editCategory });
      setEditingId(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (sessionId: string) => {
    setBusyId(sessionId);
    try {
      await onDeleteSession(sessionId);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section
      aria-label={title}
      className="bg-white border border-[#D8E4E2] rounded-2xl overflow-hidden"
    >
      {/* Header & Controls */}
      <div className="p-6 border-b border-[#E2ECEA] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-baseline gap-3">
            <h2 className="font-display text-lg font-semibold text-slate-900">{title}</h2>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {filteredSessions.length}{' '}
              {filteredSessions.length === 1 ? 'session' : 'sessions'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {onDateScopeChange && (
              <div
                role="group"
                aria-label="Date range"
                className="flex items-center gap-1 p-1 bg-[#ECF2F1] rounded-lg"
              >
                <button
                  type="button"
                  onClick={() => onDateScopeChange('today')}
                  className={`min-h-[34px] px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    dateScope === 'today'
                      ? 'bg-white text-teal-900 shadow-xs ring-1 ring-teal-200/80'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => onDateScopeChange('all')}
                  className={`min-h-[34px] px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    dateScope === 'all'
                      ? 'bg-white text-teal-900 shadow-xs ring-1 ring-teal-200/80'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All Days
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Filter by category"
            className="flex items-center gap-1 p-1 bg-[#ECF2F1] rounded-lg overflow-x-auto"
          >
            {(['All', ...FOCUS_CATEGORIES] as const).map((cat) => {
              const active = categoryFilter === cat;
              const activeStyle =
                cat === 'All'
                  ? 'bg-white text-teal-900 shadow-xs ring-1 ring-teal-200/80'
                  : CATEGORY_ACTIVE_TAB_STYLES[cat];
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onCategoryFilterChange(cat)}
                  className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? activeStyle : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-64 shrink-0">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks..."
              aria-label="Search completed tasks"
              className="w-full min-h-[40px] pl-9 pr-8 py-1.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-700 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Loading State */}
      {loading ? (
        <div className="divide-y divide-slate-100" aria-label="Loading sessions">
          {[1, 2, 3].map((row) => (
            <div key={row} className="px-6 py-4 flex items-center justify-between gap-4">
              <div className="h-4 w-48 bg-slate-100 rounded animate-pulse" />
              <div className="h-4 w-20 bg-slate-100 rounded animate-pulse" />
              <div className="h-4 w-16 bg-slate-100 rounded animate-pulse" />
            </div>
          ))}
        </div>
      ) : filteredSessions.length === 0 ? (
        /* Empty State */
        <div className="px-6 py-14 text-center space-y-3">
          <p className="font-display text-base font-semibold text-slate-900">
            {hasActiveFilters
              ? 'No matching focus sessions'
              : dateScope === 'today'
              ? 'No focus sessions logged today'
              : 'No completed focus sessions yet'}
          </p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {hasActiveFilters
              ? 'Try clearing your category filter or search query to view all logged sessions.'
              : 'Enter a task name in the timer console above and click Start. When you click Stop, your completed session will appear here.'}
          </p>
          <div className="pt-2">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={() => {
                  onCategoryFilterChange('All');
                  setSearchQuery('');
                }}
                className="inline-flex items-center justify-center min-h-[40px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Clear Filters
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartFirstSession}
                className="inline-flex items-center justify-center min-h-[40px] px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors cursor-pointer"
              >
                Start First Session
              </button>
            )}
          </div>
        </div>
      ) : (
        /* Populated High-Density Data Table */
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2ECEA] bg-[#F6FAF9] text-xs font-medium text-slate-500">
                <th scope="col" className="py-3 pl-6 pr-4 font-medium">
                  Task
                </th>
                <th scope="col" className="py-3 px-4 font-medium hidden sm:table-cell">
                  Category
                </th>
                <th scope="col" className="py-3 px-4 font-medium hidden sm:table-cell">
                  Status
                </th>
                <th scope="col" className="py-3 px-4 font-medium text-right hidden md:table-cell">
                  Logged
                </th>
                <th scope="col" className="py-3 px-4 font-medium text-right">
                  Duration
                </th>
                <th scope="col" className="py-3 pl-2 pr-6 font-medium text-right w-32">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredSessions.map((session) => {
                const isEditing = editingId === session.id;
                const isBusy = busyId === session.id;

                if (isEditing) {
                  return (
                    <tr key={session.id} className="bg-slate-50/90">
                      <td className="py-3 pl-6 pr-4" colSpan={3}>
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                          <input
                            type="text"
                            value={editTaskName}
                            maxLength={TASK_NAME_MAX_LENGTH}
                            onChange={(e) => setEditTaskName(e.target.value)}
                            aria-label="Edit task name"
                            className="flex-1 min-h-[38px] px-3 py-1.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-md"
                          />
                          <select
                            value={editCategory}
                            onChange={(e) => setEditCategory(e.target.value as FocusCategory)}
                            aria-label="Edit category"
                            className="min-h-[38px] px-2.5 py-1.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-md"
                          >
                            {FOCUS_CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-500 hidden md:table-cell">
                        {formatTimeOfDay(session.createdAtMs)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                        {formatDuration(session.durationSeconds)}
                      </td>
                      <td className="py-3 pl-2 pr-6 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            disabled={isBusy || !editTaskName.trim()}
                            onClick={() => void commitEdit(session.id)}
                            aria-label="Save changes"
                            className="inline-flex items-center justify-center w-9 h-9 text-blue-700 hover:bg-blue-50 rounded-md disabled:opacity-50 cursor-pointer"
                          >
                            <Check className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={cancelEdit}
                            aria-label="Cancel editing"
                            className="inline-flex items-center justify-center w-9 h-9 text-slate-500 hover:bg-slate-200/70 rounded-md cursor-pointer"
                          >
                            <X className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                }

                const isEndedEarly = session.completionStatus === 'ended_early';

                return (
                  <tr
                    key={session.id}
                    className="group hover:bg-teal-50/35 transition-colors"
                  >
                    <td className="py-3.5 pl-6 pr-4 max-w-xs sm:max-w-md">
                      <div className="font-medium text-slate-900 truncate">
                        {session.taskName}
                      </div>
                      {session.breaksTaken > 0 && (
                        <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5 hidden sm:block">
                          {session.breaksTaken} {session.breaksTaken === 1 ? 'break' : 'breaks'} ·{' '}
                          {formatDuration(session.breakSeconds)}
                        </div>
                      )}
                      {/* Clean unboxed inline metadata on small screens */}
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 mt-0.5 sm:hidden">
                        <span className={`font-medium ${CATEGORY_TEXT_COLORS[session.category]}`}>
                          {session.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-medium ${
                            isEndedEarly ? 'text-amber-700' : 'text-emerald-700'
                          }`}
                        >
                          {isEndedEarly ? 'Ended early' : 'Completed'}
                        </span>
                        {session.breaksTaken > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {session.breaksTaken}b ({formatDuration(session.breakSeconds)})
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatTimeOfDay(session.createdAtMs)}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap hidden sm:table-cell">
                      <span className={`text-sm font-medium ${CATEGORY_TEXT_COLORS[session.category]}`}>
                        {session.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap hidden sm:table-cell">
                      <span
                        className={`text-xs font-medium ${
                          isEndedEarly ? 'text-amber-700' : 'text-emerald-700'
                        }`}
                      >
                        {isEndedEarly ? 'Ended early' : 'Completed'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap font-mono tabular-nums text-xs text-slate-500 hidden md:table-cell">
                      {dateScope === 'all' && session.dayKey !== todayKey
                        ? `${formatDayLabel(session.dayKey)} · ${formatTimeOfDay(session.createdAtMs)}`
                        : formatTimeOfDay(session.createdAtMs)}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap font-mono tabular-nums">
                      <div className="font-medium text-slate-900">
                        {formatDuration(session.durationSeconds)}
                      </div>
                      {isEndedEarly && session.targetSeconds > 0 && (
                        <div className="text-[11px] text-slate-400">
                          of {formatDuration(session.targetSeconds)}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 pl-2 pr-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-0.5">
                        {onReuseSession && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onReuseSession(session)}
                            title="Load task & setup into timer"
                            aria-label={`Select ${session.taskName} with its previous setup`}
                            className="inline-flex items-center justify-center w-9 h-9 text-teal-700 hover:text-teal-900 hover:bg-teal-50 rounded-md transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => beginEdit(session)}
                          aria-label={`Edit ${session.taskName}`}
                          className="inline-flex items-center justify-center w-9 h-9 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDelete(session.id)}
                          aria-label={`Delete ${session.taskName}`}
                          className="inline-flex items-center justify-center w-9 h-9 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
