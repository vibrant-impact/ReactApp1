import { useMemo } from 'react';
import { Play } from 'lucide-react';
import {
  CATEGORY_BAR_COLORS,
  CATEGORY_BRAINWAVE_CONTEXT,
  CATEGORY_TEXT_COLORS,
  FOCUS_CATEGORIES,
  formatDuration,
  getLocalDayKey,
  type FocusCategory,
  type FocusSession,
} from '../types/focus';
import type { DateScope } from './SessionList';

interface CategoryBreakdownProps {
  sessions: FocusSession[];
  dateScope: DateScope;
  onDateScopeChange: (scope: DateScope) => void;
  onQuickStartCategory: (category: FocusCategory) => void;
}

/**
 * Displays total focus time, session counts, and percentage share
 * across each focus category (Work, Study, Meditation, Exercise).
 */
export function CategoryBreakdown({
  sessions,
  dateScope,
  onDateScopeChange,
  onQuickStartCategory,
}: CategoryBreakdownProps) {
  const todayKey = getLocalDayKey(new Date());

  const scopedSessions = useMemo(() => {
    if (dateScope === 'today') {
      return sessions.filter((s) => s.dayKey === todayKey);
    }
    return sessions;
  }, [sessions, dateScope, todayKey]);

  const totalSeconds = useMemo(
    () => scopedSessions.reduce((sum, s) => sum + s.durationSeconds, 0),
    [scopedSessions]
  );

  const rows = useMemo(() => {
    return FOCUS_CATEGORIES.map((category) => {
      const catSessions = scopedSessions.filter((s) => s.category === category);
      const seconds = catSessions.reduce((sum, s) => sum + s.durationSeconds, 0);
      const share = totalSeconds > 0 ? Math.round((seconds / totalSeconds) * 100) : 0;
      return {
        category,
        count: catSessions.length,
        seconds,
        share,
      };
    });
  }, [scopedSessions, totalSeconds]);

  return (
    <section
      aria-label="Category Breakdown"
      className="bg-white border border-[#D8E4E2] rounded-2xl overflow-hidden"
    >
      <div className="p-6 border-b border-[#E2ECEA] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Focus Time by Category
          </h2>
          <p className="text-sm text-slate-500">
            Total logged:{' '}
            <span className="font-mono tabular-nums font-medium text-slate-900">
              {formatDuration(totalSeconds)}
            </span>{' '}
            across{' '}
            <span className="font-mono tabular-nums font-medium text-slate-900">
              {scopedSessions.length}
            </span>{' '}
            {scopedSessions.length === 1 ? 'session' : 'sessions'}
          </p>
        </div>

        <div
          role="group"
          aria-label="Breakdown timeframe"
          className="flex items-center gap-1 p-1 bg-[#ECF2F1] rounded-lg self-start sm:self-auto"
        >
          <button
            type="button"
            onClick={() => onDateScopeChange('today')}
            className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
            className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              dateScope === 'all'
                ? 'bg-white text-teal-900 shadow-xs ring-1 ring-teal-200/80'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Days
          </button>
        </div>
      </div>

      <div className="divide-y divide-slate-100">
        {rows.map((row) => {
          const brainwave = CATEGORY_BRAINWAVE_CONTEXT[row.category];
          return (
          <div
            key={row.category}
            className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5"
          >
            <div className="flex-1 space-y-2.5">
              <div className="flex items-baseline justify-between gap-4">
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  <span className={`font-display text-base font-semibold ${CATEGORY_TEXT_COLORS[row.category]}`}>
                    {row.category}
                  </span>
                  <span className="text-slate-300 text-xs" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-xs font-medium text-slate-700">
                    {brainwave.stateLabel}
                  </span>
                  <span className="text-slate-300 text-xs" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-xs text-slate-500 font-mono tabular-nums">
                    {brainwave.frequencyRange}
                  </span>
                  <span className="text-slate-300 text-xs" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-xs text-slate-500 font-mono tabular-nums">
                    {row.count} {row.count === 1 ? 'session' : 'sessions'}
                  </span>
                </div>
                <div className="flex items-baseline gap-3 font-mono tabular-nums shrink-0">
                  <span className="text-sm font-semibold text-slate-900">
                    {formatDuration(row.seconds)}
                  </span>
                  <span className="text-xs text-slate-500 w-10 text-right">
                    {row.share}%
                  </span>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-slate-600 max-w-2xl">
                {brainwave.description}
              </p>

              <div
                role="progressbar"
                aria-valuenow={row.share}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${row.category} share of focus time`}
                className="h-2 w-full bg-slate-100 rounded-full overflow-hidden"
              >
                <svg
                  viewBox="0 0 100 8"
                  preserveAspectRatio="none"
                  className="w-full h-full block"
                  aria-hidden="true"
                >
                  <rect
                    x="0"
                    y="0"
                    width={row.share}
                    height="8"
                    rx="4"
                    className={`fill-current ${CATEGORY_BAR_COLORS[row.category]}`}
                  />
                </svg>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onQuickStartCategory(row.category)}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-medium text-teal-900 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100/80 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              Focus on {row.category}
            </button>
          </div>
          );
        })}
      </div>
    </section>
  );
}
