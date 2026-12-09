import { useState } from 'react';
import { Compass } from 'lucide-react';
import headerImage from '../assets/syncstate_focus_header.jpg';
import syncStateIcon from '../assets/syncstate_icon.png';
import {
  CATEGORY_BRAINWAVE_CONTEXT,
  formatDuration,
  type FocusCategory,
} from '../types/focus';

interface WorkspaceHeaderBannerProps {
  todayTotalSeconds: number;
  todaySessionCount: number;
  selectedCategory: FocusCategory;
  heading?: string;
  subtitle?: string;
}

/**
 * Formats the current local date (e.g., "Tuesday, December 8").
 */
function getFormattedTodayDate(): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(new Date());
}

/**
 * Panoramic workspace header displaying the current date, active view title,
 * today's logged focus totals, and the selected category's brainwave state.
 */
export function WorkspaceHeaderBanner({
  todayTotalSeconds,
  todaySessionCount,
  selectedCategory,
  heading = 'SyncState Focus Studio',
  subtitle = 'Set your intention, align with your target brainwave state, and stay anchored through every session.',
}: WorkspaceHeaderBannerProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const dateLabel = getFormattedTodayDate();
  const activeBrainwave = CATEGORY_BRAINWAVE_CONTEXT[selectedCategory];

  return (
    <header className="relative overflow-hidden rounded-2xl border border-[#CFE0DD] bg-[#0C2629] min-h-[188px] sm:min-h-[212px] flex items-end">
      {/* Background Photographic Asset with Fallback Gradient */}
      {!imageFailed ? (
        <img
          src={headerImage}
          alt="A girl working at a desk with a laptop, timer, plants. She wears headphones and soundwaves are visualized in the air around her."
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-[#0B2A2E] via-[#124B4F] to-[#1D6B68] flex items-center justify-end pr-12 opacity-90"
        >
          <Compass className="w-28 h-28 text-teal-200/20" />
        </div>
      )}

      {/* Contrast Scrim for Text Legibility */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#071C1F]/92 via-[#0A262A]/72 to-[#0A262A]/25"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#071C1F]/80 via-transparent to-transparent"
      />

      {/* Foreground Typographic Content */}
      <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="max-w-xl space-y-2">
          <p className="text-xs font-medium tracking-wide text-teal-200/95">
            {dateLabel}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white flex items-center gap-3">
            <img
              src={syncStateIcon}
              alt=""
              aria-hidden="true"
              className="w-8 h-8 sm:w-9 sm:h-9 object-contain shrink-0"
            />
            <span>{heading}</span>
          </h1>
          <p className="text-sm text-slate-100/90 leading-relaxed max-w-lg">
            {subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs text-teal-100/90 md:text-right shrink-0">
          <span className="font-mono tabular-nums text-sm font-semibold text-amber-200">
            {formatDuration(todayTotalSeconds)}
          </span>
          <span className="text-teal-200/75">logged today</span>
          <span aria-hidden="true" className="text-teal-200/40">
            ·
          </span>
          <span className="font-mono tabular-nums text-white/95">
            {todaySessionCount} {todaySessionCount === 1 ? 'session' : 'sessions'}
          </span>
          <span aria-hidden="true" className="text-teal-200/40 hidden sm:inline">
            ·
          </span>
          <span className="hidden sm:inline text-teal-100/90">
            {activeBrainwave.stateLabel}
          </span>
        </div>
      </div>
    </header>
  );
}