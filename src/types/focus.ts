export const FOCUS_CATEGORIES = ['Work', 'Study', 'Meditation', 'Exercise'] as const;

export type FocusCategory = (typeof FOCUS_CATEGORIES)[number];

export type WorkspaceView = 'timer' | 'audio' | 'history' | 'breakdown';

// Validation bounds for task names, session durations, and break tracking
export const TASK_NAME_MAX_LENGTH = 140;
export const MAX_DURATION_SECONDS = 86400;
export const MAX_BREAK_SECONDS = 14400;
export const MAX_BREAKS_TAKEN = 50;

export type SessionCompletionStatus = 'completed' | 'ended_early';

export interface FocusSession {
  id: string;
  ownerId: string;
  taskName: string;
  category: FocusCategory;
  durationSeconds: number;
  dayKey: string;
  completionStatus: SessionCompletionStatus;
  targetSeconds: number;
  breakSeconds: number;
  breaksTaken: number;
  presetId?: TimerPresetId;
  customMinutes?: number;
  breakPresetId?: BreakPresetId;
  customBreakMinutes?: number;
  breakCountPresetId?: BreakCountPresetId;
  customBreakCount?: number;
  createdAtMs: number;
  updatedAtMs: number;
  source: 'cloud' | 'local';
}

export type TimerPresetId = 'open' | '10m' | '30m' | '1h' | '2h' | 'custom';

export interface TimerPreset {
  id: TimerPresetId;
  label: string;
  seconds: number | null;
}

export const TIMER_PRESETS: readonly TimerPreset[] = [
  { id: 'open', label: 'Open', seconds: null },
  { id: '10m', label: '10 min', seconds: 600 },
  { id: '30m', label: '30 min', seconds: 1800 },
  { id: '1h', label: '1 hr', seconds: 3600 },
  { id: '2h', label: '2 hr', seconds: 7200 },
  { id: 'custom', label: 'Custom', seconds: null },
] as const;

export const CUSTOM_MIN_MINUTES = 1;
export const CUSTOM_MAX_MINUTES = 720;

export type BreakPresetId = 'none' | '5m' | '15m' | '30m' | 'custom';

export interface BreakPreset {
  id: BreakPresetId;
  label: string;
  seconds: number | null;
}

export const BREAK_PRESETS: readonly BreakPreset[] = [
  { id: 'none', label: 'None', seconds: null },
  { id: '5m', label: '5 min', seconds: 300 },
  { id: '15m', label: '15 min', seconds: 900 },
  { id: '30m', label: '30 min', seconds: 1800 },
  { id: 'custom', label: 'Custom', seconds: null },
] as const;

export const CUSTOM_BREAK_MIN_MINUTES = 1;
export const CUSTOM_BREAK_MAX_MINUTES = 120;

export type BreakCountPresetId = '0' | '1' | '2' | '3' | '4' | 'custom';

export const BREAK_COUNT_PRESETS: readonly { id: BreakCountPresetId; label: string; count: number | null }[] = [
  { id: '0', label: '0', count: 0 },
  { id: '1', label: '1', count: 1 },
  { id: '2', label: '2', count: 2 },
  { id: '3', label: '3', count: 3 },
  { id: '4', label: '4', count: 4 },
  { id: 'custom', label: 'Custom', count: null },
] as const;

export const CUSTOM_BREAK_COUNT_MIN = 1;
export const CUSTOM_BREAK_COUNT_MAX = 12;
export const SETUP_NAME_MAX_LENGTH = 80;

export interface FocusSetup {
  id: string;
  name: string;
  category: FocusCategory;
  presetId: TimerPresetId;
  customMinutes: number;
  breakPresetId: BreakPresetId;
  customBreakMinutes: number;
  breakCountPresetId: BreakCountPresetId;
  customBreakCount: number;
  isBuiltIn?: boolean;
  createdAtMs?: number;
}

export const STARTER_FOCUS_SETUPS: readonly FocusSetup[] = [
  {
    id: 'starter_deep_work',
    name: 'Deep Work',
    category: 'Work',
    presetId: '1h',
    customMinutes: 60,
    breakPresetId: '5m',
    customBreakMinutes: 5,
    breakCountPresetId: '2',
    customBreakCount: 2,
    isBuiltIn: true,
  },
  {
    id: 'starter_study_sprint',
    name: 'Study Sprint',
    category: 'Study',
    presetId: '30m',
    customMinutes: 30,
    breakPresetId: '5m',
    customBreakMinutes: 5,
    breakCountPresetId: '1',
    customBreakCount: 1,
    isBuiltIn: true,
  },
  {
    id: 'starter_mindful_reset',
    name: 'Mindful Reset',
    category: 'Meditation',
    presetId: '10m',
    customMinutes: 10,
    breakPresetId: 'none',
    customBreakMinutes: 5,
    breakCountPresetId: '0',
    customBreakCount: 1,
    isBuiltIn: true,
  },
] as const;

export function sanitizeSetupName(raw: string): string {
  return raw.trim().slice(0, SETUP_NAME_MAX_LENGTH);
}

export function generateSetupDocId(): string {
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `su_${Date.now()}_${randomPart}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
}

export function formatSetupCompactSummary(setup: {
  presetId: TimerPresetId;
  customMinutes: number;
  breakPresetId: BreakPresetId;
  customBreakMinutes: number;
  breakCountPresetId: BreakCountPresetId;
  customBreakCount: number;
}): string {
  const durLabel =
    setup.presetId === 'open'
      ? 'Open'
      : setup.presetId === 'custom'
      ? `${setup.customMinutes}m`
      : TIMER_PRESETS.find((p) => p.id === setup.presetId)?.label.replace(' min', 'm').replace(' hr', 'h') ??
        'Open';

  const breakCount =
    setup.breakPresetId === 'none' || setup.breakCountPresetId === '0'
      ? 0
      : setup.breakCountPresetId === 'custom'
      ? setup.customBreakCount
      : BREAK_COUNT_PRESETS.find((b) => b.id === setup.breakCountPresetId)?.count ?? 0;

  if (breakCount <= 0 || setup.breakPresetId === 'none') {
    return `${durLabel} · No breaks`;
  }

  const breakLenLabel =
    setup.breakPresetId === 'custom'
      ? `${setup.customBreakMinutes}m`
      : BREAK_PRESETS.find((b) => b.id === setup.breakPresetId)?.label.replace(' min', 'm') ?? '5m';

  return `${durLabel} · ${breakCount}×${breakLenLabel}`;
}

export interface SessionSetupConfig {
  category: FocusCategory;
  presetId: TimerPresetId;
  customMinutes: number;
  breakPresetId: BreakPresetId;
  customBreakMinutes: number;
  breakCountPresetId: BreakCountPresetId;
  customBreakCount: number;
}

export interface RecentTaskEntry extends SessionSetupConfig {
  key: string;
  taskName: string;
  lastRunAtMs: number;
  runCount: number;
  lastSessionId: string;
}

function clampIntRange(value: number, min: number, max: number): number {
  const rounded = Math.round(value);
  if (rounded < min) return min;
  if (rounded > max) return max;
  return rounded;
}

export function extractSetupFromSession(session: FocusSession): SessionSetupConfig {
  // Duration preset reconstruction
  let presetId: TimerPresetId;
  let customMinutes: number;

  if (session.presetId) {
    presetId = session.presetId;
    const fallbackMinutes =
      session.targetSeconds > 0
        ? clampIntRange(session.targetSeconds / 60, CUSTOM_MIN_MINUTES, CUSTOM_MAX_MINUTES)
        : 25;
    customMinutes =
      typeof session.customMinutes === 'number'
        ? clampIntRange(session.customMinutes, CUSTOM_MIN_MINUTES, CUSTOM_MAX_MINUTES)
        : fallbackMinutes;
  } else if (session.targetSeconds <= 0) {
    presetId = 'open';
    customMinutes = 25;
  } else if (session.targetSeconds === 600) {
    presetId = '10m';
    customMinutes = 10;
  } else if (session.targetSeconds === 1800) {
    presetId = '30m';
    customMinutes = 30;
  } else if (session.targetSeconds === 3600) {
    presetId = '1h';
    customMinutes = 60;
  } else if (session.targetSeconds === 7200) {
    presetId = '2h';
    customMinutes = 120;
  } else {
    presetId = 'custom';
    customMinutes = clampIntRange(
      session.targetSeconds / 60,
      CUSTOM_MIN_MINUTES,
      CUSTOM_MAX_MINUTES
    );
  }

  // Break length & count reconstruction
  let breakPresetId: BreakPresetId;
  let customBreakMinutes: number;
  let breakCountPresetId: BreakCountPresetId;
  let customBreakCount: number;

  if (session.breakPresetId && session.breakCountPresetId) {
    breakPresetId = session.breakPresetId;
    customBreakMinutes =
      typeof session.customBreakMinutes === 'number'
        ? clampIntRange(
            session.customBreakMinutes,
            CUSTOM_BREAK_MIN_MINUTES,
            CUSTOM_BREAK_MAX_MINUTES
          )
        : 10;
    breakCountPresetId = session.breakCountPresetId;
    customBreakCount =
      typeof session.customBreakCount === 'number'
        ? clampIntRange(
            session.customBreakCount,
            CUSTOM_BREAK_COUNT_MIN,
            CUSTOM_BREAK_COUNT_MAX
          )
        : 5;
  } else if (session.breaksTaken > 0) {
    const avgBreakMins = clampIntRange(
      session.breakSeconds > 0 ? session.breakSeconds / session.breaksTaken / 60 : 5,
      CUSTOM_BREAK_MIN_MINUTES,
      CUSTOM_BREAK_MAX_MINUTES
    );
    if (avgBreakMins === 5) {
      breakPresetId = '5m';
      customBreakMinutes = 5;
    } else if (avgBreakMins === 15) {
      breakPresetId = '15m';
      customBreakMinutes = 15;
    } else if (avgBreakMins === 30) {
      breakPresetId = '30m';
      customBreakMinutes = 30;
    } else {
      breakPresetId = 'custom';
      customBreakMinutes = avgBreakMins;
    }

    const clampedCount = clampIntRange(
      session.breaksTaken,
      CUSTOM_BREAK_COUNT_MIN,
      CUSTOM_BREAK_COUNT_MAX
    );
    if (clampedCount >= 1 && clampedCount <= 4) {
      breakCountPresetId = String(clampedCount) as BreakCountPresetId;
      customBreakCount = clampedCount;
    } else {
      breakCountPresetId = 'custom';
      customBreakCount = clampedCount;
    }
  } else {
    breakPresetId = 'none';
    customBreakMinutes = 5;
    breakCountPresetId = '0';
    customBreakCount = 1;
  }

  return {
    category: session.category,
    presetId,
    customMinutes,
    breakPresetId,
    customBreakMinutes,
    breakCountPresetId,
    customBreakCount,
  };
}

export function buildRecentTasks(
  sessions: FocusSession[],
  dismissedTaskTimestamps?: Record<string, number>
): RecentTaskEntry[] {
  const ordered = [...sessions].sort((a, b) => b.createdAtMs - a.createdAtMs);
  const byKey = new Map<string, RecentTaskEntry>();

  for (const session of ordered) {
    const cleanName = sanitizeTaskName(session.taskName);
    if (!cleanName) continue;
    const key = cleanName.toLowerCase();
    const existing = byKey.get(key);
    if (existing) {
      existing.runCount += 1;
    } else {
      const setup = extractSetupFromSession(session);
      byKey.set(key, {
        key,
        taskName: cleanName,
        lastRunAtMs: session.createdAtMs,
        runCount: 1,
        lastSessionId: session.id,
        ...setup,
      });
    }
  }

  const allEntries = Array.from(byKey.values());
  if (!dismissedTaskTimestamps) return allEntries;

  return allEntries.filter((entry) => {
    const dismissedAt = dismissedTaskTimestamps[entry.key];
    return typeof dismissedAt !== 'number' || entry.lastRunAtMs > dismissedAt;
  });
}

export type TimerPhase = 'idle' | 'focus' | 'paused' | 'break' | 'post_break';

export interface ActiveTimerSnapshot {
  phase: TimerPhase;
  taskName: string;
  category: FocusCategory;
  presetId: TimerPresetId;
  targetSeconds: number | null;
  breakPresetId: BreakPresetId;
  customBreakMinutes: string;
  breakCountPresetId?: BreakCountPresetId;
  customBreakCount?: string;
  plannedBreakCount?: number;
  accumulatedFocusMs: number;
  segmentStartedAtMs: number | null;
  accumulatedBreakMs: number;
  breaksTaken: number;
  breakStartedAtMs: number | null;
  activeBreakTargetSeconds: number | null;
}

export const CATEGORY_TEXT_COLORS: Record<FocusCategory, string> = {
  Work: 'text-blue-700',
  Study: 'text-emerald-700',
  Meditation: 'text-violet-700',
  Exercise: 'text-amber-700',
};

export const CATEGORY_DARK_TEXT_COLORS: Record<FocusCategory, string> = {
  Work: 'text-sky-300',
  Study: 'text-emerald-300',
  Meditation: 'text-violet-300',
  Exercise: 'text-amber-300',
};

export const CATEGORY_ACTIVE_TAB_STYLES: Record<FocusCategory, string> = {
  Work: 'bg-white text-blue-800 shadow-xs ring-1 ring-blue-200/80',
  Study: 'bg-white text-emerald-800 shadow-xs ring-1 ring-emerald-200/80',
  Meditation: 'bg-white text-violet-800 shadow-xs ring-1 ring-violet-200/80',
  Exercise: 'bg-white text-amber-800 shadow-xs ring-1 ring-amber-200/80',
};

export const CATEGORY_BAR_COLORS: Record<FocusCategory, string> = {
  Work: 'text-blue-600',
  Study: 'text-emerald-600',
  Meditation: 'text-violet-600',
  Exercise: 'text-amber-600',
};

export interface CategoryBrainwaveContext {
  stateLabel: string;
  frequencyRange: string;
  description: string;
}

export const CATEGORY_BRAINWAVE_CONTEXT: Record<FocusCategory, CategoryBrainwaveContext> = {
  Work: {
    stateLabel: 'Analytical push (Beta)',
    frequencyRange: '13–30 Hz',
    description:
      'Helps with active problem-solving and tasks needing quick engagement, though pushing too hard can tip into mental fatigue or anxiety.',
  },
  Study: {
    stateLabel: 'Steady focus (Alpha)',
    frequencyRange: '8–12 Hz',
    description:
      'Pairs well with reading, writing, or sustained work when you want to stay calm without zoning out.',
  },
  Meditation: {
    stateLabel: 'Idea generation (Theta & Gamma)',
    frequencyRange: '4–8 Hz & 30+ Hz',
    description:
      'Theta supports looser associations and daydreaming, while gamma is linked to moments of insight and tying information together.',
  },
  Exercise: {
    stateLabel: 'Active momentum (SMR & Alpha)',
    frequencyRange: '12–15 Hz & 8–12 Hz',
    description:
      'Rhythmic movement encourages sensorimotor rhythm and calmer post-activity alpha states, easing tension while restoring alertness.',
  },
};

/**
 * Type guard checking whether a string is a valid FocusCategory.
 */
export function isFocusCategory(value: string): value is FocusCategory {
  return (FOCUS_CATEGORIES as readonly string[]).includes(value);
}

/**
 * Trims and caps a task name to TASK_NAME_MAX_LENGTH characters.
 */
export function sanitizeTaskName(raw: string): string {
  return raw.trim().slice(0, TASK_NAME_MAX_LENGTH);
}

/**
 * Clamps a session duration to an integer between 1 second and 24 hours.
 */
export function clampDurationSeconds(seconds: number): number {
  const rounded = Math.round(seconds);
  if (rounded < 1) return 1;
  if (rounded > MAX_DURATION_SECONDS) return MAX_DURATION_SECONDS;
  return rounded;
}

/**
 * Returns the local calendar date key in YYYY-MM-DD format for daily grouping.
 */
export function getLocalDayKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Generates a unique local identifier for a logged focus session.
 */
export function generateSessionId(): string {
  const randomPart = Math.random().toString(36).slice(2, 10);
  const id = `fs_${Date.now()}_${randomPart}`;
  return id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
}

export interface ClockParts {
  hours: string | null;
  minutes: string;
  seconds: string;
  formatted: string;
}

/**
 * Splits a total second count into padded clock segments (MM:SS or H:MM:SS).
 */
export function formatClockParts(totalSeconds: number): ClockParts {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const hoursNum = Math.floor(safeSeconds / 3600);
  const minutesNum = Math.floor((safeSeconds % 3600) / 60);
  const secondsNum = safeSeconds % 60;

  const minutes = String(minutesNum).padStart(2, '0');
  const seconds = String(secondsNum).padStart(2, '0');

  if (hoursNum > 0) {
    const hours = String(hoursNum);
    return {
      hours,
      minutes,
      seconds,
      formatted: `${hours}:${minutes}:${seconds}`,
    };
  }

  return {
    hours: null,
    minutes,
    seconds,
    formatted: `${minutes}:${seconds}`,
  };
}

/**
 * Formats a duration in seconds into a compact human-readable label (e.g., "45s", "12m 05s", "1h 05m 00s").
 */
export function formatDuration(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  if (safeSeconds < 60) {
    return `${safeSeconds}s`;
  }
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;

  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`;
  }
  return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
}

/**
 * Formats a Unix millisecond timestamp as local time of day (e.g., "2:15 PM").
 */
export function formatTimeOfDay(ms: number): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(ms));
}

/**
 * Converts a YYYY-MM-DD day key into "Today", "Yesterday", or a formatted date.
 */
export function formatDayLabel(dayKey: string): string {
  const todayKey = getLocalDayKey(new Date());
  if (dayKey === todayKey) return 'Today';

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (dayKey === getLocalDayKey(yesterday)) return 'Yesterday';

  const [year, month, day] = dayKey.split('-').map(Number);
  if (!year || !month || !day) return dayKey;
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(year, month - 1, day));
}
