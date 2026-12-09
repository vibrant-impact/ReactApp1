import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type RefObject } from 'react';
import { Award, CheckCircle2, Coffee, History, Pause, Play, RotateCcw, Square, X } from 'lucide-react';
import {
  BREAK_COUNT_PRESETS,
  BREAK_PRESETS,
  CATEGORY_TEXT_COLORS,
  CUSTOM_BREAK_COUNT_MAX,
  CUSTOM_BREAK_COUNT_MIN,
  CUSTOM_BREAK_MAX_MINUTES,
  CUSTOM_BREAK_MIN_MINUTES,
  CUSTOM_MAX_MINUTES,
  CUSTOM_MIN_MINUTES,
  formatClockParts,
  formatDuration,
  formatSetupCompactSummary,
  isFocusCategory,
  sanitizeTaskName,
  TASK_NAME_MAX_LENGTH,
  TIMER_PRESETS,
  type ActiveTimerSnapshot,
  type BreakCountPresetId,
  type BreakPresetId,
  type FocusCategory,
  type FocusSetup,
  type RecentTaskEntry,
  type SessionCompletionStatus,
  type SessionSetupConfig,
  type TimerPhase,
  type TimerPresetId,
} from '../types/focus';
import type { LogSessionInput } from '../hooks/useFocusSessions';
import type { SaveFocusSetupInput } from '../hooks/useFocusSetups';
import { SessionSetupPanel } from './SessionSetupPanel';

const ACTIVE_TIMER_STORAGE_KEY = 'syncstate_active_timer_v2';

export interface PendingTaskSelection {
  requestId: number;
  taskName: string;
  setup: SessionSetupConfig;
}

interface FocusTimerConsoleProps {
  selectedCategory: FocusCategory;
  onCategoryChange: (category: FocusCategory) => void;
  onCompleteSession: (payload: LogSessionInput) => Promise<void>;
  taskInputRef: RefObject<HTMLInputElement | null>;
  saving: boolean;
  savedSetups: FocusSetup[];
  savingSetup: boolean;
  setupError: string | null;
  onDismissSetupError: () => void;
  onSaveSetup: (input: SaveFocusSetupInput) => Promise<FocusSetup>;
  onDeleteSetup: (setupId: string) => Promise<void>;
  recentTasks: RecentTaskEntry[];
  onDeleteRecentTask: (entry: RecentTaskEntry) => void;
  pendingTaskSelection: PendingTaskSelection | null;
  onClearPendingTaskSelection: () => void;
}

interface CompletedCelebration {
  taskName: string;
  category: FocusCategory;
  durationSeconds: number;
  breakSeconds: number;
  breaksTaken: number;
  targetSeconds: number;
}

function isTimerPresetId(value: unknown): value is TimerPresetId {
  return typeof value === 'string' && TIMER_PRESETS.some((p) => p.id === value);
}

function isBreakPresetId(value: unknown): value is BreakPresetId {
  return typeof value === 'string' && BREAK_PRESETS.some((p) => p.id === value);
}

function isBreakCountPresetId(value: unknown): value is BreakCountPresetId {
  return typeof value === 'string' && BREAK_COUNT_PRESETS.some((p) => p.id === value);
}

function isTimerPhase(value: unknown): value is TimerPhase {
  return (
    value === 'idle' ||
    value === 'focus' ||
    value === 'paused' ||
    value === 'break' ||
    value === 'post_break'
  );
}

/** Evenly distributes scheduled break timestamps across a timed focus session. */
function computeBreakCheckpoints(targetSeconds: number | null, plannedBreaks: number): number[] {
  if (!targetSeconds || targetSeconds < 2 || plannedBreaks <= 0) return [];
  const points: number[] = [];
  for (let i = 1; i <= plannedBreaks; i += 1) {
    const point = Math.round((targetSeconds * i) / (plannedBreaks + 1));
    if (point > 0 && point < targetSeconds && (points.length === 0 || point > points[points.length - 1])) {
      points.push(point);
    }
  }
  return points;
}

/** Restores an in-progress timer snapshot from sessionStorage after a page refresh. */
function loadActiveTimer(): ActiveTimerSnapshot | null {
  try {
    const raw = window.sessionStorage.getItem(ACTIVE_TIMER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveTimerSnapshot>;
    if (
      isTimerPhase(parsed.phase) &&
      parsed.phase !== 'idle' &&
      typeof parsed.taskName === 'string' &&
      typeof parsed.category === 'string' &&
      isFocusCategory(parsed.category)
    ) {
      return {
        phase: parsed.phase,
        taskName: parsed.taskName,
        category: parsed.category,
        presetId: isTimerPresetId(parsed.presetId) ? parsed.presetId : 'open',
        targetSeconds:
          typeof parsed.targetSeconds === 'number' && parsed.targetSeconds > 0
            ? parsed.targetSeconds
            : null,
        breakPresetId: isBreakPresetId(parsed.breakPresetId) ? parsed.breakPresetId : '5m',
        customBreakMinutes:
          typeof parsed.customBreakMinutes === 'string' ? parsed.customBreakMinutes : '10',
        breakCountPresetId: isBreakCountPresetId(parsed.breakCountPresetId)
          ? parsed.breakCountPresetId
          : '1',
        customBreakCount:
          typeof parsed.customBreakCount === 'string' ? parsed.customBreakCount : '5',
        plannedBreakCount:
          typeof parsed.plannedBreakCount === 'number' && parsed.plannedBreakCount >= 0
            ? parsed.plannedBreakCount
            : 0,
        accumulatedFocusMs:
          typeof parsed.accumulatedFocusMs === 'number' && parsed.accumulatedFocusMs >= 0
            ? parsed.accumulatedFocusMs
            : 0,
        segmentStartedAtMs:
          typeof parsed.segmentStartedAtMs === 'number' ? parsed.segmentStartedAtMs : null,
        accumulatedBreakMs:
          typeof parsed.accumulatedBreakMs === 'number' && parsed.accumulatedBreakMs >= 0
            ? parsed.accumulatedBreakMs
            : 0,
        breaksTaken:
          typeof parsed.breaksTaken === 'number' && parsed.breaksTaken >= 0
            ? parsed.breaksTaken
            : 0,
        breakStartedAtMs:
          typeof parsed.breakStartedAtMs === 'number' ? parsed.breakStartedAtMs : null,
        activeBreakTargetSeconds:
          typeof parsed.activeBreakTargetSeconds === 'number' &&
          parsed.activeBreakTargetSeconds > 0
            ? parsed.activeBreakTargetSeconds
            : null,
      };
    }
    return null;
  } catch {
    return null;
  }
}

/** Persists or clears the active timer snapshot in sessionStorage. */
function saveActiveTimer(snapshot: ActiveTimerSnapshot | null) {
  try {
    if (!snapshot || snapshot.phase === 'idle') {
      window.sessionStorage.removeItem(ACTIVE_TIMER_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(ACTIVE_TIMER_STORAGE_KEY, JSON.stringify(snapshot));
    }
  } catch {
    // Ignore storage errors
  }
}

/** Plays a soft Web Audio API chime sequence for session or break transitions. */
function playToneSequence(frequencies: number[]) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    frequencies.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const startTime = ctx.currentTime + idx * 0.16;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);
      gain.gain.setValueAtTime(0.07, startTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.48);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + 0.5);
    });
  } catch {
    // Ignore audio context restrictions
  }
}

/** Primary focus timer console supporting open stopwatch, timed presets, scheduled breaks, and session logging. */
export function FocusTimerConsole({
  selectedCategory,
  onCategoryChange,
  onCompleteSession,
  taskInputRef,
  saving,
  savedSetups,
  savingSetup,
  setupError,
  onDismissSetupError,
  onSaveSetup,
  onDeleteSetup,
  recentTasks,
  onDeleteRecentTask,
  pendingTaskSelection,
  onClearPendingTaskSelection,
}: FocusTimerConsoleProps) {
  const [initialTimer] = useState<ActiveTimerSnapshot | null>(() => loadActiveTimer());

  const [phase, setPhase] = useState<TimerPhase>(() => initialTimer?.phase ?? 'idle');
  const [taskName, setTaskName] = useState<string>(() => initialTimer?.taskName ?? '');
  const [presetId, setPresetId] = useState<TimerPresetId>(
    () => initialTimer?.presetId ?? 'open'
  );
  const [customMinutes, setCustomMinutes] = useState<string>(() => {
    if (initialTimer?.presetId === 'custom' && initialTimer.targetSeconds) {
      return String(Math.max(1, Math.round(initialTimer.targetSeconds / 60)));
    }
    return '25';
  });
  const [activeTargetSeconds, setActiveTargetSeconds] = useState<number | null>(
    () => initialTimer?.targetSeconds ?? null
  );

  // Break length & count configuration
  const [breakPresetId, setBreakPresetId] = useState<BreakPresetId>(
    () => initialTimer?.breakPresetId ?? '5m'
  );
  const [customBreakMinutes, setCustomBreakMinutes] = useState<string>(
    () => initialTimer?.customBreakMinutes ?? '10'
  );
  const [breakCountPresetId, setBreakCountPresetId] = useState<BreakCountPresetId>(
    () => initialTimer?.breakCountPresetId ?? '1'
  );
  const [customBreakCount, setCustomBreakCount] = useState<string>(
    () => initialTimer?.customBreakCount ?? '5'
  );
  const [activePlannedBreakCount, setActivePlannedBreakCount] = useState<number>(
    () => initialTimer?.plannedBreakCount ?? 0
  );

  // Drift-free focus & break accumulators
  const [accumulatedFocusMs, setAccumulatedFocusMs] = useState<number>(
    () => initialTimer?.accumulatedFocusMs ?? 0
  );
  const [segmentStartedAtMs, setSegmentStartedAtMs] = useState<number | null>(
    () => initialTimer?.segmentStartedAtMs ?? null
  );
  const [accumulatedBreakMs, setAccumulatedBreakMs] = useState<number>(
    () => initialTimer?.accumulatedBreakMs ?? 0
  );
  const [breaksTaken, setBreaksTaken] = useState<number>(() => initialTimer?.breaksTaken ?? 0);
  const [breakStartedAtMs, setBreakStartedAtMs] = useState<number | null>(
    () => initialTimer?.breakStartedAtMs ?? null
  );
  const [activeBreakTargetSeconds, setActiveBreakTargetSeconds] = useState<number | null>(
    () => initialTimer?.activeBreakTargetSeconds ?? null
  );

  // Ticking display counters
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(() => {
    if (!initialTimer) return 0;
    const runningDelta =
      initialTimer.phase === 'focus' && initialTimer.segmentStartedAtMs
        ? Math.max(0, Date.now() - initialTimer.segmentStartedAtMs)
        : 0;
    return Math.floor((initialTimer.accumulatedFocusMs + runningDelta) / 1000);
  });
  const [breakElapsedSeconds, setBreakElapsedSeconds] = useState<number>(() => {
    if (
      initialTimer &&
      (initialTimer.phase === 'break' || initialTimer.phase === 'post_break') &&
      initialTimer.breakStartedAtMs
    ) {
      return Math.max(0, Math.floor((Date.now() - initialTimer.breakStartedAtMs) / 1000));
    }
    return 0;
  });

  // Feedback & recent-task selection states
  const [validationError, setValidationError] = useState<string | null>(null);
  const [customError, setCustomError] = useState<string | null>(null);
  const [customBreakError, setCustomBreakError] = useState<string | null>(null);
  const [customBreakCountError, setCustomBreakCountError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [celebration, setCelebration] = useState<CompletedCelebration | null>(null);
  const [loadedTaskPreset, setLoadedTaskPreset] = useState<{
    taskName: string;
    setup: SessionSetupConfig;
  } | null>(null);
  const [showAllRecentTasks, setShowAllRecentTasks] = useState(false);

  const finalizingRef = useRef(false);
  const endingBreakRef = useRef(false);
  const triggeringAutoBreakRef = useRef(false);

  const isSessionActive = phase === 'focus' || phase === 'paused' || phase === 'break';
  const isPostBreak = phase === 'post_break';

  // Resolve currently configured focus target
  const resolvedSelectedTargetSeconds = (() => {
    if (presetId === 'open') return null;
    if (presetId === 'custom') {
      const parsed = Number.parseInt(customMinutes, 10);
      if (
        !Number.isFinite(parsed) ||
        parsed < CUSTOM_MIN_MINUTES ||
        parsed > CUSTOM_MAX_MINUTES
      ) {
        return null;
      }
      return parsed * 60;
    }
    const found = TIMER_PRESETS.find((p) => p.id === presetId);
    return found?.seconds ?? null;
  })();

  // Resolve currently configured break length
  const resolvedSelectedBreakSeconds = (() => {
    if (breakPresetId === 'none') return null;
    if (breakPresetId === 'custom') {
      const parsed = Number.parseInt(customBreakMinutes, 10);
      if (
        !Number.isFinite(parsed) ||
        parsed < CUSTOM_BREAK_MIN_MINUTES ||
        parsed > CUSTOM_BREAK_MAX_MINUTES
      ) {
        return null;
      }
      return parsed * 60;
    }
    const found = BREAK_PRESETS.find((p) => p.id === breakPresetId);
    return found?.seconds ?? null;
  })();

  // Resolve currently configured number of breaks
  const resolvedSelectedBreakCount = (() => {
    if (breakPresetId === 'none' || breakCountPresetId === '0') return 0;
    if (breakCountPresetId === 'custom') {
      const parsed = Number.parseInt(customBreakCount, 10);
      if (
        !Number.isFinite(parsed) ||
        parsed < CUSTOM_BREAK_COUNT_MIN ||
        parsed > CUSTOM_BREAK_COUNT_MAX
      ) {
        return null;
      }
      return parsed;
    }
    const found = BREAK_COUNT_PRESETS.find((b) => b.id === breakCountPresetId);
    return found?.count ?? 0;
  })();

  const displayedTargetSeconds = isSessionActive
    ? activeTargetSeconds
    : resolvedSelectedTargetSeconds;

  const displayedPlannedBreakCount = isSessionActive
    ? activePlannedBreakCount
    : resolvedSelectedBreakCount ?? 0;

  const scheduledBreakCheckpoints = useMemo(
    () => computeBreakCheckpoints(activeTargetSeconds, activePlannedBreakCount),
    [activeTargetSeconds, activePlannedBreakCount]
  );

  const nextScheduledBreakAtSeconds =
    isSessionActive && breaksTaken < scheduledBreakCheckpoints.length
      ? scheduledBreakCheckpoints[breaksTaken]
      : null;

  const secondsUntilNextBreak =
    nextScheduledBreakAtSeconds !== null
      ? Math.max(0, nextScheduledBreakAtSeconds - elapsedSeconds)
      : null;

  const previewIntervalSeconds =
    resolvedSelectedTargetSeconds &&
    resolvedSelectedBreakCount &&
    resolvedSelectedBreakCount > 0
      ? Math.round(resolvedSelectedTargetSeconds / (resolvedSelectedBreakCount + 1))
      : null;

  const remainingSeconds =
    displayedTargetSeconds !== null
      ? Math.max(0, displayedTargetSeconds - elapsedSeconds)
      : null;

  const focusProgressPercent =
    isSessionActive && activeTargetSeconds && activeTargetSeconds > 0
      ? Math.min(100, Math.round((elapsedSeconds / activeTargetSeconds) * 100))
      : 0;

  const breakRemainingSeconds =
    activeBreakTargetSeconds !== null
      ? Math.max(0, activeBreakTargetSeconds - breakElapsedSeconds)
      : 0;

  const breakProgressPercent =
    activeBreakTargetSeconds && activeBreakTargetSeconds > 0
      ? Math.min(100, Math.round((breakElapsedSeconds / activeBreakTargetSeconds) * 100))
      : 0;

  // Sync restored category on mount if an active timer was resumed
  useEffect(() => {
    if (initialTimer && initialTimer.category !== selectedCategory) {
      onCategoryChange(initialTimer.category);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetToIdle = useCallback(() => {
    setPhase('idle');
    setActiveTargetSeconds(null);
    setActivePlannedBreakCount(0);
    setAccumulatedFocusMs(0);
    setSegmentStartedAtMs(null);
    setAccumulatedBreakMs(0);
    setBreaksTaken(0);
    setBreakStartedAtMs(null);
    setActiveBreakTargetSeconds(null);
    setElapsedSeconds(0);
    setBreakElapsedSeconds(0);
    saveActiveTimer(null);
  }, []);

  const finalizeSession = useCallback(
    async (
      loggedFocusSeconds: number,
      completionStatus: SessionCompletionStatus,
      loggedBreakSeconds: number,
      loggedBreaksTaken: number,
      targetAtLog: number | null
    ) => {
      const cleanName = sanitizeTaskName(taskName) || 'Focus session';
      const loggedCategory = selectedCategory;
      const safeDuration = Math.max(1, loggedFocusSeconds);

      const parsedCustomMin = Number.parseInt(customMinutes, 10);
      const snapshotCustomMinutes =
        Number.isFinite(parsedCustomMin) &&
        parsedCustomMin >= CUSTOM_MIN_MINUTES &&
        parsedCustomMin <= CUSTOM_MAX_MINUTES
          ? parsedCustomMin
          : targetAtLog && targetAtLog > 0
          ? Math.min(CUSTOM_MAX_MINUTES, Math.max(CUSTOM_MIN_MINUTES, Math.round(targetAtLog / 60)))
          : 25;

      const parsedCustomBreakMin = Number.parseInt(customBreakMinutes, 10);
      const snapshotCustomBreakMinutes =
        Number.isFinite(parsedCustomBreakMin) &&
        parsedCustomBreakMin >= CUSTOM_BREAK_MIN_MINUTES &&
        parsedCustomBreakMin <= CUSTOM_BREAK_MAX_MINUTES
          ? parsedCustomBreakMin
          : 10;

      const parsedCustomBreakCnt = Number.parseInt(customBreakCount, 10);
      const snapshotCustomBreakCount =
        Number.isFinite(parsedCustomBreakCnt) &&
        parsedCustomBreakCnt >= CUSTOM_BREAK_COUNT_MIN &&
        parsedCustomBreakCnt <= CUSTOM_BREAK_COUNT_MAX
          ? parsedCustomBreakCnt
          : 5;

      const snapshotPresetId = presetId;
      const snapshotBreakPresetId = breakPresetId;
      const snapshotBreakCountPresetId = breakCountPresetId;

      resetToIdle();
      setTaskName('');
      setLoadedTaskPreset(null);
      setValidationError(null);
      setCustomError(null);
      setCustomBreakError(null);
      setCustomBreakCountError(null);

      if (completionStatus === 'completed') {
        playToneSequence([523.25, 659.25, 783.99]);
      }

      try {
        await onCompleteSession({
          taskName: cleanName,
          category: loggedCategory,
          durationSeconds: safeDuration,
          completionStatus,
          targetSeconds: targetAtLog ?? 0,
          breakSeconds: loggedBreakSeconds,
          breaksTaken: loggedBreaksTaken,
          presetId: snapshotPresetId,
          customMinutes: snapshotCustomMinutes,
          breakPresetId: snapshotBreakPresetId,
          customBreakMinutes: snapshotCustomBreakMinutes,
          breakCountPresetId: snapshotBreakCountPresetId,
          customBreakCount: snapshotCustomBreakCount,
        });

        if (completionStatus === 'completed') {
          setStatusNotice(null);
          setCelebration({
            taskName: cleanName,
            category: loggedCategory,
            durationSeconds: safeDuration,
            breakSeconds: loggedBreakSeconds,
            breaksTaken: loggedBreaksTaken,
            targetSeconds: targetAtLog ?? 0,
          });
        } else {
          setCelebration(null);
          setStatusNotice(
            `Ended early · Logged "${cleanName}" (${formatDuration(safeDuration)}) as Ended early`
          );
        }
      } catch {
        // Error surfaced cleanly via useFocusSessions banner
      } finally {
        finalizingRef.current = false;
      }
    },
    [
      breakCountPresetId,
      breakPresetId,
      customBreakCount,
      customBreakMinutes,
      customMinutes,
      onCompleteSession,
      presetId,
      resetToIdle,
      selectedCategory,
      taskName,
    ]
  );

  const finishBreakAndResume = useCallback(
    (autoCompleted: boolean) => {
      const now = Date.now();
      const addedBreakMs = breakStartedAtMs ? Math.max(1000, now - breakStartedAtMs) : 0;

      if (phase === 'post_break') {
        resetToIdle();
        if (autoCompleted) {
          playToneSequence([440, 587.33]);
          setStatusNotice('Break complete. Ready whenever you want to start your next session.');
        } else {
          setStatusNotice('Break ended. Ready for your next focus session.');
        }
        endingBreakRef.current = false;
        return;
      }

      // Returning from a mid-session break back into active focus
      setAccumulatedBreakMs((prev) => prev + addedBreakMs);
      setBreakStartedAtMs(null);
      setActiveBreakTargetSeconds(null);
      setBreakElapsedSeconds(0);
      setSegmentStartedAtMs(now);
      setPhase('focus');

      if (autoCompleted) {
        playToneSequence([440, 587.33]);
        setStatusNotice('Break finished · Focus timer resumed.');
      } else {
        setStatusNotice('Resumed focus session.');
      }
      endingBreakRef.current = false;
      triggeringAutoBreakRef.current = false;
    },
    [breakStartedAtMs, phase, resetToIdle]
  );

  // Trigger an automatic scheduled break when a focus checkpoint is reached
  const triggerScheduledBreak = useCallback(
    (checkpointSeconds: number) => {
      const now = Date.now();
      const breakSecondsTarget = resolvedSelectedBreakSeconds ?? 300;
      const nextBreakIndex = breaksTaken + 1;

      setAccumulatedFocusMs(checkpointSeconds * 1000);
      setElapsedSeconds(checkpointSeconds);
      setSegmentStartedAtMs(null);
      setBreakStartedAtMs(now);
      setActiveBreakTargetSeconds(breakSecondsTarget);
      setBreakElapsedSeconds(0);
      setBreaksTaken(nextBreakIndex);
      endingBreakRef.current = false;
      setPhase('break');

      playToneSequence([440, 554.37]);
      setStatusNotice(
        `Scheduled break ${nextBreakIndex}${
          activePlannedBreakCount > 0 ? ` of ${activePlannedBreakCount}` : ''
        } started (${formatDuration(breakSecondsTarget)}).`
      );
    },
    [activePlannedBreakCount, breaksTaken, resolvedSelectedBreakSeconds]
  );

  // Drift-free live ticker for Focus, Break, and Post-Session Break
  useEffect(() => {
    if (phase === 'idle') {
      finalizingRef.current = false;
      endingBreakRef.current = false;
      triggeringAutoBreakRef.current = false;
      return;
    }

    if (phase === 'paused') {
      return;
    }

    const tick = () => {
      const now = Date.now();

      if (phase === 'focus' && segmentStartedAtMs !== null) {
        const totalFocusSec = Math.max(
          0,
          Math.floor((accumulatedFocusMs + (now - segmentStartedAtMs)) / 1000)
        );

        // 1. Check full session target completion first
        if (
          activeTargetSeconds !== null &&
          totalFocusSec >= activeTargetSeconds &&
          !finalizingRef.current
        ) {
          finalizingRef.current = true;
          setElapsedSeconds(activeTargetSeconds);
          void finalizeSession(
            activeTargetSeconds,
            'completed',
            Math.floor(accumulatedBreakMs / 1000),
            breaksTaken,
            activeTargetSeconds
          );
          return;
        }

        // 2. Check automatic scheduled break checkpoint
        if (
          nextScheduledBreakAtSeconds !== null &&
          totalFocusSec >= nextScheduledBreakAtSeconds &&
          !triggeringAutoBreakRef.current
        ) {
          triggeringAutoBreakRef.current = true;
          triggerScheduledBreak(nextScheduledBreakAtSeconds);
          return;
        }

        setElapsedSeconds(totalFocusSec);
      } else if ((phase === 'break' || phase === 'post_break') && breakStartedAtMs !== null) {
        const nextBreakSec = Math.max(0, Math.floor((now - breakStartedAtMs) / 1000));
        if (
          activeBreakTargetSeconds !== null &&
          nextBreakSec >= activeBreakTargetSeconds &&
          !endingBreakRef.current
        ) {
          endingBreakRef.current = true;
          setBreakElapsedSeconds(activeBreakTargetSeconds);
          finishBreakAndResume(true);
          return;
        }
        setBreakElapsedSeconds(nextBreakSec);
      }
    };

    tick();
    const timerId = window.setInterval(tick, 250);
    return () => window.clearInterval(timerId);
  }, [
    phase,
    accumulatedFocusMs,
    segmentStartedAtMs,
    accumulatedBreakMs,
    breaksTaken,
    activeTargetSeconds,
    nextScheduledBreakAtSeconds,
    breakStartedAtMs,
    activeBreakTargetSeconds,
    finalizeSession,
    finishBreakAndResume,
    triggerScheduledBreak,
  ]);

  // Persist active state to sessionStorage across page reloads
  useEffect(() => {
    if (phase === 'idle') {
      saveActiveTimer(null);
      return;
    }
    saveActiveTimer({
      phase,
      taskName,
      category: selectedCategory,
      presetId,
      targetSeconds: activeTargetSeconds,
      breakPresetId,
      customBreakMinutes,
      breakCountPresetId,
      customBreakCount,
      plannedBreakCount: activePlannedBreakCount,
      accumulatedFocusMs,
      segmentStartedAtMs,
      accumulatedBreakMs,
      breaksTaken,
      breakStartedAtMs,
      activeBreakTargetSeconds,
    });
  }, [
    phase,
    taskName,
    selectedCategory,
    presetId,
    activeTargetSeconds,
    breakPresetId,
    customBreakMinutes,
    breakCountPresetId,
    customBreakCount,
    activePlannedBreakCount,
    accumulatedFocusMs,
    segmentStartedAtMs,
    accumulatedBreakMs,
    breaksTaken,
    breakStartedAtMs,
    activeBreakTargetSeconds,
  ]);

  // Auto-clear brief status notices after 5 seconds
  useEffect(() => {
    if (!statusNotice) return;
    const timeoutId = window.setTimeout(() => setStatusNotice(null), 5000);
    return () => window.clearTimeout(timeoutId);
  }, [statusNotice]);

  const validateBreakLength = (): number | null | 'invalid' => {
    if (breakPresetId === 'none') return null;
    if (breakPresetId === 'custom') {
      const parsed = Number.parseInt(customBreakMinutes, 10);
      if (
        !Number.isFinite(parsed) ||
        parsed < CUSTOM_BREAK_MIN_MINUTES ||
        parsed > CUSTOM_BREAK_MAX_MINUTES
      ) {
        setCustomBreakError(
          `Enter a break between ${CUSTOM_BREAK_MIN_MINUTES} and ${CUSTOM_BREAK_MAX_MINUTES} minutes.`
        );
        return 'invalid';
      }
      return parsed * 60;
    }
    const found = BREAK_PRESETS.find((b) => b.id === breakPresetId);
    return found?.seconds ?? 300;
  };

  const validateBreakCount = (): number | 'invalid' => {
    if (breakPresetId === 'none' || breakCountPresetId === '0') return 0;
    if (breakCountPresetId === 'custom') {
      const parsed = Number.parseInt(customBreakCount, 10);
      if (
        !Number.isFinite(parsed) ||
        parsed < CUSTOM_BREAK_COUNT_MIN ||
        parsed > CUSTOM_BREAK_COUNT_MAX
      ) {
        setCustomBreakCountError(
          `Enter between ${CUSTOM_BREAK_COUNT_MIN} and ${CUSTOM_BREAK_COUNT_MAX} breaks.`
        );
        return 'invalid';
      }
      return parsed;
    }
    const found = BREAK_COUNT_PRESETS.find((b) => b.id === breakCountPresetId);
    return found?.count ?? 0;
  };

  const handleSelectBreakLengthPreset = (nextPreset: BreakPresetId) => {
    setBreakPresetId(nextPreset);
    setCustomBreakError(null);
    if (nextPreset === 'none') {
      setBreakCountPresetId('0');
      setCustomBreakCountError(null);
    } else if (breakCountPresetId === '0') {
      setBreakCountPresetId('1');
    }
  };

  const handleSelectBreakCountPreset = (nextCountPreset: BreakCountPresetId) => {
    setBreakCountPresetId(nextCountPreset);
    setCustomBreakCountError(null);
    if (nextCountPreset === '0') {
      setBreakPresetId('none');
      setCustomBreakError(null);
    } else if (breakPresetId === 'none') {
      setBreakPresetId('5m');
    }
  };

  const applyTaskWithSetup = useCallback(
    (nextTaskName: string, setup: SessionSetupConfig, noticeText?: string) => {
      if (isSessionActive) {
        setStatusNotice('Stop or finish your active session before loading another task.');
        return;
      }
      setTaskName(nextTaskName);
      onCategoryChange(setup.category);
      setPresetId(setup.presetId);
      setCustomMinutes(String(setup.customMinutes));
      setBreakPresetId(setup.breakPresetId);
      setCustomBreakMinutes(String(setup.customBreakMinutes));
      setBreakCountPresetId(setup.breakCountPresetId);
      setCustomBreakCount(String(setup.customBreakCount));
      setLoadedTaskPreset({ taskName: nextTaskName, setup });
      setValidationError(null);
      setCustomError(null);
      setCustomBreakError(null);
      setCustomBreakCountError(null);
      setCelebration(null);
      setStatusNotice(
        noticeText ??
          `Loaded "${nextTaskName}" with its previous setup — tweak any settings below or click Start.`
      );
    },
    [isSessionActive, onCategoryChange]
  );

  // Handle external task reselect requests (e.g., clicking "Run again" in Session History)
    useEffect(() => {
      if (!pendingTaskSelection) return;
      const timeoutId = window.setTimeout(() => {
        applyTaskWithSetup(pendingTaskSelection.taskName, pendingTaskSelection.setup);
        onClearPendingTaskSelection();
      }, 0);
      return () => window.clearTimeout(timeoutId);
    }, [applyTaskWithSetup, onClearPendingTaskSelection, pendingTaskSelection]);

  const handleApplySetup = (setup: FocusSetup) => {
    if (isSessionActive) return;
    onCategoryChange(setup.category);
    setPresetId(setup.presetId);
    setCustomMinutes(String(setup.customMinutes));
    setBreakPresetId(setup.breakPresetId);
    setCustomBreakMinutes(String(setup.customBreakMinutes));
    setBreakCountPresetId(setup.breakCountPresetId);
    setCustomBreakCount(String(setup.customBreakCount));
    setCustomError(null);
    setCustomBreakError(null);
    setCustomBreakCountError(null);
    setStatusNotice(`Applied "${setup.name}" setup.`);
  };

  const activeLoadedTaskMatchesName =
    loadedTaskPreset !== null &&
    taskName.trim().toLowerCase() === loadedTaskPreset.taskName.trim().toLowerCase();

  const isSetupModifiedFromLoadedTask = useMemo(() => {
    if (!loadedTaskPreset || !activeLoadedTaskMatchesName) return false;
    const prev = loadedTaskPreset.setup;
    if (prev.category !== selectedCategory) return true;
    if (prev.presetId !== presetId) return true;
    if (presetId === 'custom' && Number.parseInt(customMinutes, 10) !== prev.customMinutes) {
      return true;
    }
    if (prev.breakPresetId !== breakPresetId) return true;
    if (
      breakPresetId === 'custom' &&
      Number.parseInt(customBreakMinutes, 10) !== prev.customBreakMinutes
    ) {
      return true;
    }
    if (prev.breakCountPresetId !== breakCountPresetId) return true;
    if (
      breakCountPresetId === 'custom' &&
      Number.parseInt(customBreakCount, 10) !== prev.customBreakCount
    ) {
      return true;
    }
    return false;
  }, [
    activeLoadedTaskMatchesName,
    breakCountPresetId,
    breakPresetId,
    customBreakCount,
    customBreakMinutes,
    customMinutes,
    loadedTaskPreset,
    presetId,
    selectedCategory,
  ]);

  const filteredRecentTasks = useMemo(() => {
    const trimmed = taskName.trim().toLowerCase();
    if (!trimmed) return recentTasks;
    // If the user has exact-selected a recent task, keep all recent tasks visible so they can switch easily
    if (recentTasks.some((entry) => entry.key === trimmed)) {
      return recentTasks;
    }
    const matching = recentTasks.filter(
      (entry) =>
        entry.key.includes(trimmed) || entry.category.toLowerCase().includes(trimmed)
    );
    return matching;
  }, [recentTasks, taskName]);

  const visibleRecentTasks = showAllRecentTasks
    ? filteredRecentTasks
    : filteredRecentTasks.slice(0, 6);

  const handleStart = () => {
    const cleanName = sanitizeTaskName(taskName);
    if (!cleanName) {
      setValidationError('Enter a task name before starting your focus session.');
      taskInputRef.current?.focus();
      return;
    }

    let nextTargetSeconds: number | null;
    if (presetId === 'custom') {
      const parsed = Number.parseInt(customMinutes, 10);
      if (
        !Number.isFinite(parsed) ||
        parsed < CUSTOM_MIN_MINUTES ||
        parsed > CUSTOM_MAX_MINUTES
      ) {
        setCustomError(
          `Enter a duration between ${CUSTOM_MIN_MINUTES} and ${CUSTOM_MAX_MINUTES} minutes.`
        );
        return;
      }
      nextTargetSeconds = parsed * 60;
    } else {
      const found = TIMER_PRESETS.find((p) => p.id === presetId);
      nextTargetSeconds = found?.seconds ?? null;
    }

    const validatedBreakLen = validateBreakLength();
    if (validatedBreakLen === 'invalid') return;

    const validatedBreakCnt = validateBreakCount();
    if (validatedBreakCnt === 'invalid') return;

    setValidationError(null);
    setCustomError(null);
    setCustomBreakError(null);
    setCustomBreakCountError(null);
    setStatusNotice(null);
    setCelebration(null);
    finalizingRef.current = false;
    endingBreakRef.current = false;
    triggeringAutoBreakRef.current = false;

    const now = Date.now();
    setTaskName(cleanName);
    setActiveTargetSeconds(nextTargetSeconds);
    setActivePlannedBreakCount(validatedBreakLen !== null ? validatedBreakCnt : 0);
    setAccumulatedFocusMs(0);
    setSegmentStartedAtMs(now);
    setAccumulatedBreakMs(0);
    setBreaksTaken(0);
    setBreakStartedAtMs(null);
    setActiveBreakTargetSeconds(null);
    setElapsedSeconds(0);
    setBreakElapsedSeconds(0);
    setPhase('focus');
  };

  const handlePause = () => {
    if (phase !== 'focus' || segmentStartedAtMs === null) return;
    const now = Date.now();
    const nextAccumulated = accumulatedFocusMs + Math.max(0, now - segmentStartedAtMs);
    setAccumulatedFocusMs(nextAccumulated);
    setSegmentStartedAtMs(null);
    setElapsedSeconds(Math.floor(nextAccumulated / 1000));
    setPhase('paused');
    setStatusNotice('Session paused. Resume whenever you are ready.');
  };

  const handleResume = () => {
    if (phase !== 'paused') return;
    setSegmentStartedAtMs(Date.now());
    setPhase('focus');
    setStatusNotice(null);
  };

  const handleStartMidSessionBreak = () => {
    if (phase !== 'focus' && phase !== 'paused') return;
    const validatedBreak = validateBreakLength();
    if (validatedBreak === 'invalid') return;

    const breakSecondsTarget = validatedBreak ?? 300;
    const now = Date.now();

    if (phase === 'focus' && segmentStartedAtMs !== null) {
      const nextAccumulated = accumulatedFocusMs + Math.max(0, now - segmentStartedAtMs);
      setAccumulatedFocusMs(nextAccumulated);
      setElapsedSeconds(Math.floor(nextAccumulated / 1000));
    }

    const nextCount = breaksTaken + 1;
    setSegmentStartedAtMs(null);
    setBreakStartedAtMs(now);
    setActiveBreakTargetSeconds(breakSecondsTarget);
    setBreakElapsedSeconds(0);
    setBreaksTaken(nextCount);
    endingBreakRef.current = false;
    triggeringAutoBreakRef.current = false;
    setPhase('break');
    setStatusNotice(
      `Break ${nextCount}${
        activePlannedBreakCount > 0 ? ` of ${activePlannedBreakCount}` : ''
      } (${formatDuration(breakSecondsTarget)}) · Focus timer paused.`
    );
  };

  const handleStartPostSessionBreak = () => {
    const validatedBreak = validateBreakLength();
    if (validatedBreak === 'invalid') return;
    const breakSecondsTarget = validatedBreak ?? 300;

    setCelebration(null);
    setStatusNotice(null);
    const now = Date.now();
    setBreakStartedAtMs(now);
    setActiveBreakTargetSeconds(breakSecondsTarget);
    setBreakElapsedSeconds(0);
    endingBreakRef.current = false;
    setPhase('post_break');
  };

  const handleEndSession = async (status: SessionCompletionStatus) => {
    if (!isSessionActive || finalizingRef.current) return;
    finalizingRef.current = true;

    const now = Date.now();
    const liveFocusDelta =
      phase === 'focus' && segmentStartedAtMs !== null ? Math.max(0, now - segmentStartedAtMs) : 0;
    const totalFocusSeconds = Math.max(1, Math.floor((accumulatedFocusMs + liveFocusDelta) / 1000));

    const liveBreakDelta =
      phase === 'break' && breakStartedAtMs !== null ? Math.max(0, now - breakStartedAtMs) : 0;
    const totalBreakSeconds = Math.floor((accumulatedBreakMs + liveBreakDelta) / 1000);

    await finalizeSession(
      totalFocusSeconds,
      status,
      totalBreakSeconds,
      breaksTaken,
      activeTargetSeconds
    );
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (phase === 'idle') {
      handleStart();
    } else if (phase === 'paused') {
      handleResume();
    } else if (phase === 'break' || phase === 'post_break') {
      finishBreakAndResume(false);
    } else if (phase === 'focus') {
      if (activeTargetSeconds === null) {
        void handleEndSession('completed');
      } else {
        handlePause();
      }
    }
  };

  const breakButtonDurationLabel = resolvedSelectedBreakSeconds
    ? formatDuration(resolvedSelectedBreakSeconds)
    : '5m';

  return (
    <section
      aria-label="Focus Session Timer"
      className="bg-white border border-[#D8E4E2] rounded-2xl overflow-hidden"
    >
      {/* Congratulations Banner for Fully Completed Sessions */}
      {celebration && (
        <div
          role="status"
          aria-live="polite"
          className="bg-gradient-to-r from-[#0C2E31] via-[#104649] to-[#0F6460] text-white px-6 sm:px-8 py-5 border-b border-teal-900/30"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <span className="mt-0.5 inline-flex items-center justify-center w-10 h-10 rounded-xl bg-amber-300/20 text-amber-200 shrink-0">
                <Award className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="space-y-1 min-w-0">
                <p className="font-display text-base sm:text-lg font-semibold text-white">
                  Congratulations — Session Fully Completed!
                </p>
                <p className="text-sm text-teal-100/95 leading-relaxed">
                  You finished{' '}
                  <span className="font-semibold text-white">"{celebration.taskName}"</span>{' '}
                  ({celebration.category}) for{' '}
                  <span className="font-mono tabular-nums font-semibold text-amber-200">
                    {formatDuration(celebration.durationSeconds)}
                  </span>
                  {celebration.breaksTaken > 0
                    ? ` · ${celebration.breaksTaken} ${
                        celebration.breaksTaken === 1 ? 'break' : 'breaks'
                      } (${formatDuration(celebration.breakSeconds)})`
                    : ''}
                  .
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleStartPostSessionBreak}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-medium text-[#082427] bg-amber-200 hover:bg-amber-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Coffee className="w-3.5 h-3.5" aria-hidden="true" />
                Start {breakButtonDurationLabel} Break
              </button>
              <button
                type="button"
                onClick={() => {
                  setCelebration(null);
                  taskInputRef.current?.focus();
                }}
                className="inline-flex items-center justify-center min-h-[40px] px-3.5 py-2 text-xs font-medium text-white bg-white/15 hover:bg-white/25 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                New Session
              </button>
              <button
                type="button"
                onClick={() => setCelebration(null)}
                aria-label="Dismiss congratulations"
                className="inline-flex items-center justify-center w-9 h-9 text-teal-100 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      <form
        onSubmit={handleFormSubmit}
        className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch"
      >
        {/* Left Zone: Task Input, Category, Duration, Break Length & Break Count */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-6">
          <div className="space-y-1">
            <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
              Current Focus Session
            </h2>
            <p className="text-sm text-slate-500">
              Name your task, choose a duration and break plan, and pause or take breaks whenever needed.
            </p>
          </div>

          <div className="space-y-5">
            {/* Task Name + Previous Tasks Quick Reselect */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-4">
                <label
                  htmlFor="focus-task-input"
                  className="block text-sm font-medium text-slate-700"
                >
                  Task name
                </label>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {taskName.length}/{TASK_NAME_MAX_LENGTH}
                </span>
              </div>
              <input
                ref={taskInputRef}
                id="focus-task-input"
                type="text"
                value={taskName}
                maxLength={TASK_NAME_MAX_LENGTH}
                onChange={(e) => {
                  setTaskName(e.target.value);
                  if (validationError && e.target.value.trim()) {
                    setValidationError(null);
                  }
                }}
                placeholder="e.g., Draft Q4 product brief, Review biology notes"
                autoComplete="off"
                aria-invalid={validationError ? 'true' : 'false'}
                aria-describedby={validationError ? 'task-validation-error' : undefined}
                className={`w-full min-h-[44px] px-3.5 py-2.5 text-sm text-slate-900 bg-white border rounded-lg placeholder:text-slate-400 transition-colors ${
                  validationError
                    ? 'border-rose-500 focus:border-rose-600'
                    : 'border-slate-300 hover:border-teal-600/50 focus:border-teal-700'
                }`}
              />
              {validationError && (
                <p
                  id="task-validation-error"
                  role="alert"
                  className="text-xs font-medium text-rose-600"
                >
                  {validationError}
                </p>
              )}

              {/* Active Loaded Previous Task Feedback & Reset */}
              {!isSessionActive && activeLoadedTaskMatchesName && loadedTaskPreset && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <span className="min-w-0">
                    {isSetupModifiedFromLoadedTask ? (
                      <>
                        <span className="font-medium text-teal-800">Settings customized</span>
                        <span className="text-slate-400 mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        <span>Will remember your updated setup after this run</span>
                      </>
                    ) : (
                      <>
                        <span className="font-medium text-teal-800">Previous setup loaded</span>
                        <span className="text-slate-400 mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        <span>Modify any settings below or click Start</span>
                      </>
                    )}
                  </span>
                  {isSetupModifiedFromLoadedTask && (
                    <button
                      type="button"
                      onClick={() =>
                        applyTaskWithSetup(
                          loadedTaskPreset.taskName,
                          loadedTaskPreset.setup,
                          `Restored previous setup for "${loadedTaskPreset.taskName}".`
                        )
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      Reset to previous
                    </button>
                  )}
                </div>
              )}

              {/* Previously Named & Run Tasks Quick Selector */}
              {!isSessionActive && recentTasks.length > 0 && (
                <div className="pt-1 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                      <History className="w-3.5 h-3.5 text-teal-700/80" aria-hidden="true" />
                      Previous tasks
                    </span>
                    <div className="flex items-center gap-2.5">
                      <span className="text-[11px] font-mono tabular-nums text-slate-400">
                        {filteredRecentTasks.length}{' '}
                        {filteredRecentTasks.length === 1 ? 'task' : 'tasks'}
                      </span>
                      {filteredRecentTasks.length > 6 && (
                        <button
                          type="button"
                          onClick={() => setShowAllRecentTasks((prev) => !prev)}
                          className="text-xs font-medium text-teal-700 hover:text-teal-900 cursor-pointer whitespace-nowrap"
                        >
                          {showAllRecentTasks
                            ? 'Show less'
                            : `Show all (${filteredRecentTasks.length})`}
                        </button>
                      )}
                    </div>
                  </div>

                  {visibleRecentTasks.length > 0 ? (
                    <div
                      role="list"
                      aria-label="Previously run tasks"
                      className="grid grid-cols-1 sm:grid-cols-2 gap-1.5"
                    >
                      {visibleRecentTasks.map((entry) => {
                        const isSelected = taskName.trim().toLowerCase() === entry.key;
                        return (
                          <div
                            key={entry.key}
                            role="listitem"
                            className={`group flex items-center rounded-lg border transition-colors min-w-0 ${
                              isSelected
                                ? 'bg-teal-50/75 border-teal-400 ring-1 ring-teal-200/70'
                                : 'bg-[#F8FBFA] border-[#DCE7E5] hover:bg-white hover:border-teal-300'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                applyTaskWithSetup(entry.taskName, {
                                  category: entry.category,
                                  presetId: entry.presetId,
                                  customMinutes: entry.customMinutes,
                                  breakPresetId: entry.breakPresetId,
                                  customBreakMinutes: entry.customBreakMinutes,
                                  breakCountPresetId: entry.breakCountPresetId,
                                  customBreakCount: entry.customBreakCount,
                                })
                              }
                              className="flex-1 flex flex-col items-start justify-center gap-0.5 min-h-[48px] pl-3 pr-1.5 py-2 text-left cursor-pointer min-w-0"
                            >
                              <div className="w-full flex items-center justify-between gap-2 min-w-0">
                                <span className="text-xs font-medium text-slate-900 truncate">
                                  {entry.taskName}
                                </span>
                                {entry.runCount > 1 && (
                                  <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                                    ×{entry.runCount}
                                  </span>
                                )}
                              </div>
                              <div className="w-full flex items-center gap-1.5 text-[11px] text-slate-500 min-w-0 truncate">
                                <span
                                  className={`font-medium shrink-0 ${CATEGORY_TEXT_COLORS[entry.category]}`}
                                >
                                  {entry.category}
                                </span>
                                <span className="text-slate-300" aria-hidden="true">
                                  ·
                                </span>
                                <span className="font-mono tabular-nums truncate">
                                  {formatSetupCompactSummary(entry)}
                                </span>
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteRecentTask(entry);
                                if (
                                  loadedTaskPreset &&
                                  loadedTaskPreset.taskName.trim().toLowerCase() === entry.key
                                ) {
                                  setLoadedTaskPreset(null);
                                }
                                setStatusNotice(`Removed "${entry.taskName}" from previous tasks.`);
                              }}
                              title="Delete from previous tasks"
                              aria-label={`Delete ${entry.taskName} from previous tasks`}
                              className="inline-flex items-center justify-center w-8 h-8 mr-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors shrink-0 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">
                      New task name — it will be saved here with your setup after you run it.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Unified Session Setup Panel (Saved Setups + Category + Duration + Breaks) */}
            <SessionSetupPanel
              selectedCategory={selectedCategory}
              onCategoryChange={onCategoryChange}
              presetId={presetId}
              onPresetIdChange={(nextId) => {
                setPresetId(nextId);
                setCustomError(null);
              }}
              customMinutes={customMinutes}
              onCustomMinutesChange={(val) => {
                setCustomMinutes(val);
                if (customError) setCustomError(null);
              }}
              customError={customError}
              breakPresetId={breakPresetId}
              onBreakPresetIdChange={handleSelectBreakLengthPreset}
              customBreakMinutes={customBreakMinutes}
              onCustomBreakMinutesChange={(val) => {
                setCustomBreakMinutes(val);
                if (customBreakError) setCustomBreakError(null);
              }}
              customBreakError={customBreakError}
              breakCountPresetId={breakCountPresetId}
              onBreakCountPresetIdChange={handleSelectBreakCountPreset}
              customBreakCount={customBreakCount}
              onCustomBreakCountChange={(val) => {
                setCustomBreakCount(val);
                if (customBreakCountError) setCustomBreakCountError(null);
              }}
              customBreakCountError={customBreakCountError}
              isSessionActive={isSessionActive}
              isBreakActive={phase === 'break' || phase === 'post_break'}
              displayedTargetSeconds={displayedTargetSeconds}
              resolvedSelectedBreakSeconds={resolvedSelectedBreakSeconds}
              displayedPlannedBreakCount={displayedPlannedBreakCount}
              previewIntervalSeconds={previewIntervalSeconds}
              savedSetups={savedSetups}
              savingSetup={savingSetup}
              setupError={setupError}
              onDismissSetupError={onDismissSetupError}
              onSaveSetup={onSaveSetup}
              onDeleteSetup={onDeleteSetup}
              onApplySetup={handleApplySetup}
            />
          </div>
        </div>

        {/* Right Zone: Sculpted Studio Timer Dial, Break Schedule & Action Controls */}
        <div className="lg:col-span-5 flex flex-col justify-start gap-5 border-t lg:border-t-0 lg:border-l border-[#E2ECEA] pt-6 lg:pt-0 lg:pl-8">
          {(() => {
            const isBreakPhase = phase === 'break' || phase === 'post_break';
            const isRunning = phase === 'focus' || isBreakPhase;
            const activeClock = isBreakPhase
              ? formatClockParts(breakRemainingSeconds)
              : formatClockParts(elapsedSeconds);
            const focusClockFormatted = formatClockParts(elapsedSeconds).formatted;
            const remainingClockFormatted =
              remainingSeconds !== null ? formatClockParts(remainingSeconds).formatted : null;
            const targetClockFormatted =
              displayedTargetSeconds !== null
                ? formatClockParts(displayedTargetSeconds).formatted
                : null;

            const ringRadius = 92;
            const ringCircumference = 2 * Math.PI * ringRadius;
            const dialProgressFraction = isBreakPhase
              ? breakProgressPercent / 100
              : isSessionActive && activeTargetSeconds && activeTargetSeconds > 0
              ? Math.min(1, elapsedSeconds / activeTargetSeconds)
              : isSessionActive
              ? (elapsedSeconds % 60) / 60
              : 0;
            const ringDashOffset = ringCircumference * (1 - dialProgressFraction);

            const tickAngles = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];

            const chamberThemeClass = isBreakPhase
              ? 'bg-gradient-to-br from-[#2B1D0B] via-[#3A270F] to-[#231708] border-amber-500/40 text-amber-50 animate-timer-pulse-break'
              : phase === 'focus'
              ? 'bg-gradient-to-br from-[#0B2528] via-[#10393D] to-[#0B282C] border-teal-400/45 text-white animate-timer-pulse-focus'
              : phase === 'paused'
              ? 'bg-gradient-to-br from-[#1C262B] via-[#273136] to-[#1A2327] border-amber-400/40 text-slate-100'
              : 'bg-gradient-to-br from-[#0C2629] via-[#113337] to-[#0C2427] border-[#1D484D] text-white';

            return (
              <div
                className={`relative overflow-hidden rounded-2xl border p-5 sm:p-6 flex flex-col justify-between gap-5 transition-all duration-500 ${chamberThemeClass}`}
              >
                {/* Ambient Breathing Halo Glow while Running */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute -top-12 -right-12 w-56 h-56 rounded-full blur-3xl transition-opacity duration-500 ${
                    phase === 'focus'
                      ? 'bg-teal-400/25 animate-timer-halo'
                      : isBreakPhase
                      ? 'bg-amber-400/25 animate-timer-halo'
                      : 'bg-teal-400/10 opacity-40'
                  }`}
                />
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute -bottom-16 -left-12 w-52 h-52 rounded-full blur-3xl transition-opacity duration-500 ${
                    phase === 'focus'
                      ? 'bg-emerald-400/20 animate-timer-halo'
                      : isBreakPhase
                      ? 'bg-orange-400/20 animate-timer-halo'
                      : 'bg-sky-400/10 opacity-30'
                  }`}
                />

                {/* Top Status Bar inside Timer Chamber */}
                <div className="relative z-10 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium tracking-wide uppercase text-teal-200/75">
                    {isBreakPhase ? 'Break timer' : 'Live timer'}
                  </span>
                  <span
                    className={`inline-flex items-center gap-2 text-xs font-medium ${
                      phase === 'focus'
                        ? 'text-teal-200'
                        : phase === 'paused'
                        ? 'text-amber-200'
                        : isBreakPhase
                        ? 'text-amber-200'
                        : 'text-teal-200/70'
                    }`}
                  >
                    {isRunning && (
                      <span className="relative flex h-2 w-2" aria-hidden="true">
                        <span
                          className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                            isBreakPhase ? 'bg-amber-300' : 'bg-teal-300'
                          }`}
                        />
                        <span
                          className={`relative inline-flex rounded-full h-2 w-2 ${
                            isBreakPhase ? 'bg-amber-300' : 'bg-teal-300'
                          }`}
                        />
                      </span>
                    )}
                    {phase === 'focus'
                      ? 'Focusing'
                      : phase === 'paused'
                      ? 'Paused'
                      : phase === 'break'
                      ? activePlannedBreakCount > 0
                        ? `Break ${breaksTaken} of ${activePlannedBreakCount}`
                        : 'On break'
                      : phase === 'post_break'
                      ? 'Post-session break'
                      : 'Ready'}
                  </span>
                </div>

                {/* Centered Chronometer Dial with MM:SS / H:MM:SS Readout */}
                <div className="relative z-10 flex flex-col items-center justify-center py-2">
                  <div className="relative w-56 h-56 sm:w-60 sm:h-60 flex items-center justify-center">
                    {/* Subtle Pulsing Outer Halo Ring when Actively Running */}
                    {isRunning && (
                      <div
                        aria-hidden="true"
                        className={`pointer-events-none absolute inset-1 rounded-full border animate-timer-halo ${
                          isBreakPhase ? 'border-amber-300/35' : 'border-teal-300/35'
                        }`}
                      />
                    )}

                    {/* Circular Chronometer SVG */}
                    <svg
                      viewBox="0 0 220 220"
                      className="w-full h-full -rotate-90 block"
                      aria-hidden="true"
                    >
                      {/* Subtle 12-hour precision tick marks */}
                      {tickAngles.map((deg) => (
                        <line
                          key={deg}
                          x1="110"
                          y1="8"
                          x2="110"
                          y2="14"
                          transform={`rotate(${deg} 110 110)`}
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          className={
                            isBreakPhase ? 'stroke-amber-200/20' : 'stroke-teal-200/20'
                          }
                        />
                      ))}

                      {/* Track ring */}
                      <circle
                        cx="110"
                        cy="110"
                        r={ringRadius}
                        fill="none"
                        strokeWidth="6"
                        className={isBreakPhase ? 'stroke-amber-100/12' : 'stroke-teal-100/12'}
                      />

                      {/* Active progress arc */}
                      <circle
                        cx="110"
                        cy="110"
                        r={ringRadius}
                        fill="none"
                        strokeWidth="6"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringDashOffset}
                        className={`transition-all duration-300 ${
                          isBreakPhase
                            ? 'stroke-amber-300'
                            : phase === 'paused'
                            ? 'stroke-amber-300/80'
                            : 'stroke-teal-300'
                        }`}
                      />
                    </svg>

                    {/* Centered Digital Readout */}
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                      <span
                        className={`text-[11px] font-medium tracking-[0.16em] uppercase mb-1.5 ${
                          isBreakPhase
                            ? 'text-amber-200/80'
                            : phase === 'paused'
                            ? 'text-amber-200/80'
                            : 'text-teal-200/75'
                        }`}
                      >
                        {isBreakPhase ? 'Rest' : selectedCategory}
                      </span>

                      <div
                        data-testid="live-timer-seconds"
                        aria-live="off"
                        className={`font-mono tabular-nums font-semibold tracking-tight leading-none flex items-baseline justify-center ${
                          activeClock.hours ? 'text-3xl sm:text-4xl' : 'text-4xl sm:text-5xl'
                        } ${
                          isBreakPhase
                            ? 'text-amber-100'
                            : phase === 'paused'
                            ? 'text-amber-100'
                            : 'text-white'
                        }`}
                      >
                        {activeClock.hours && (
                          <>
                            <span>{activeClock.hours}</span>
                            <span
                              className={`mx-0.5 ${
                                isRunning ? 'animate-colon-pulse' : 'opacity-65'
                              } ${isBreakPhase ? 'text-amber-300' : 'text-teal-300'}`}
                            >
                              :
                            </span>
                          </>
                        )}
                        <span>{activeClock.minutes}</span>
                        <span
                          className={`mx-0.5 ${
                            isRunning ? 'animate-colon-pulse' : 'opacity-65'
                          } ${isBreakPhase ? 'text-amber-300' : 'text-teal-300'}`}
                        >
                          :
                        </span>
                        <span>{activeClock.seconds}</span>
                      </div>

                      <span className="mt-2 text-[11px] font-mono tabular-nums text-teal-100/65">
                        {isBreakPhase
                          ? `${breakProgressPercent}% of break`
                          : isSessionActive && remainingClockFormatted
                          ? `${remainingClockFormatted} left`
                          : targetClockFormatted
                          ? `Target ${targetClockFormatted}`
                          : 'MM:SS · Open'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Bottom Contextual Footer inside Timer Chamber */}
                <div className="relative z-10 space-y-2.5 pt-3 border-t border-white/10">
                  <p className="text-xs font-mono tabular-nums text-center text-teal-100/80 min-h-[18px]">
                    {phase === 'break'
                      ? `Focus paused at ${focusClockFormatted} · Auto-resumes when break ends`
                      : phase === 'post_break'
                      ? 'Take a breather before your next focus block'
                      : isSessionActive
                      ? remainingClockFormatted && targetClockFormatted
                        ? `${remainingClockFormatted} remaining of ${targetClockFormatted}`
                        : `Tracking ${selectedCategory} · ${focusClockFormatted} elapsed`
                      : statusNotice ??
                        (targetClockFormatted
                          ? `Auto-completes at ${targetClockFormatted}`
                          : 'Press Start to begin counting up')}
                  </p>

                  {/* Live Break Schedule Progress */}
                  {isSessionActive && !isBreakPhase && (activePlannedBreakCount > 0 || breaksTaken > 0) && (
                    <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-xs font-mono tabular-nums text-teal-100/75">
                      <span className="text-amber-200 font-medium">
                        {activePlannedBreakCount > 0
                          ? `Breaks: ${breaksTaken}/${activePlannedBreakCount}`
                          : `Breaks taken: ${breaksTaken}`}
                      </span>
                      {secondsUntilNextBreak !== null && (
                        <>
                          <span className="text-white/25" aria-hidden="true">
                            ·
                          </span>
                          <span>
                            Next break in {formatClockParts(secondsUntilNextBreak).formatted}
                          </span>
                        </>
                      )}
                    </div>
                  )}

                  {/* Accessible Linear Progress Bar for Timed Focus / Break */}
                  {(isBreakPhase || displayedTargetSeconds !== null) && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-teal-100/65">
                        <span>{isBreakPhase ? 'Break progress' : 'Session progress'}</span>
                        <span>{isBreakPhase ? breakProgressPercent : focusProgressPercent}%</span>
                      </div>
                      <div
                        role="progressbar"
                        aria-valuenow={isBreakPhase ? breakProgressPercent : focusProgressPercent}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={isBreakPhase ? 'Break countdown progress' : 'Focus preset progress'}
                        className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden"
                      >
                        <svg
                          viewBox="0 0 100 6"
                          preserveAspectRatio="none"
                          className="w-full h-full block"
                          aria-hidden="true"
                        >
                          <rect
                            x="0"
                            y="0"
                            width={isBreakPhase ? breakProgressPercent : focusProgressPercent}
                            height="6"
                            rx="3"
                            className={`fill-current ${
                              isBreakPhase ? 'text-amber-300' : 'text-teal-300'
                            }`}
                          />
                        </svg>
                      </div>
                    </div>
                  )}

                  {isSessionActive && statusNotice && (
                    <p className="text-xs text-center text-teal-200">{statusNotice}</p>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Action Controls */}
          <div className="space-y-2.5">
            {phase === 'idle' && (
              <button
                type="submit"
                disabled={saving}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                Start
              </button>
            )}

            {(phase === 'focus' || phase === 'paused') && (
              <>
                <div className="grid grid-cols-2 gap-2.5">
                  {phase === 'focus' ? (
                    <button
                      type="button"
                      onClick={handlePause}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-medium text-slate-800 bg-[#ECF2F1] hover:bg-[#DFEAE8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Pause className="w-4 h-4" aria-hidden="true" />
                      Pause
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleResume}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                      Resume
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleStartMidSessionBreak}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-medium text-amber-900 bg-amber-50 border border-amber-200 hover:bg-amber-100/80 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Coffee className="w-4 h-4" aria-hidden="true" />
                    Take {breakButtonDurationLabel} Break
                  </button>
                </div>

                {activeTargetSeconds === null ? (
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleEndSession('completed')}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      Complete
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleEndSession('ended_early')}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-medium text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100/80 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      End Early
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleEndSession('ended_early')}
                    className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 text-sm font-medium text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                    End Session Early
                  </button>
                )}
              </>
            )}

            {phase === 'break' && (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => finishBreakAndResume(false)}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  Resume Focus Early
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleEndSession('ended_early')}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100/80 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  End Session Early
                </button>
              </div>
            )}

            {isPostBreak && (
              <button
                type="button"
                onClick={() => finishBreakAndResume(false)}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                End Break & Return to Timer
              </button>
            )}
          </div>
        </div>
      </form>
    </section>
  );
}
