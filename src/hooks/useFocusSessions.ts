import { useCallback, useState } from 'react';
import {
  BREAK_COUNT_PRESETS,
  BREAK_PRESETS,
  clampDurationSeconds,
  CUSTOM_BREAK_COUNT_MAX,
  CUSTOM_BREAK_COUNT_MIN,
  CUSTOM_BREAK_MAX_MINUTES,
  CUSTOM_BREAK_MIN_MINUTES,
  CUSTOM_MAX_MINUTES,
  CUSTOM_MIN_MINUTES,
  generateSessionId,
  getLocalDayKey,
  isFocusCategory,
  MAX_BREAK_SECONDS,
  MAX_BREAKS_TAKEN,
  MAX_DURATION_SECONDS,
  sanitizeTaskName,
  TIMER_PRESETS,
  type BreakCountPresetId,
  type BreakPresetId,
  type FocusCategory,
  type FocusSession,
  type SessionCompletionStatus,
  type TimerPresetId,
} from '../types/focus';

const LOCAL_STORAGE_KEY = 'syncstate_focus_sessions_v1';

/**
 * Normalizes a raw completion status value to a valid SessionCompletionStatus.
 */
function normalizeCompletionStatus(raw: unknown): SessionCompletionStatus {
  return raw === 'ended_early' ? 'ended_early' : 'completed';
}

/**
 * Validates a raw timer preset ID against the allowed TIMER_PRESETS list.
 */
function normalizeTimerPresetId(raw: unknown): TimerPresetId | undefined {
  return typeof raw === 'string' && TIMER_PRESETS.some((preset) => preset.id === raw)
    ? (raw as TimerPresetId)
    : undefined;
}

/**
 * Validates a raw break length preset ID against BREAK_PRESETS.
 */
function normalizeBreakPresetId(raw: unknown): BreakPresetId | undefined {
  return typeof raw === 'string' && BREAK_PRESETS.some((preset) => preset.id === raw)
    ? (raw as BreakPresetId)
    : undefined;
}

/**
 * Validates a raw break count preset ID against BREAK_COUNT_PRESETS.
 */
function normalizeBreakCountPresetId(raw: unknown): BreakCountPresetId | undefined {
  return typeof raw === 'string' && BREAK_COUNT_PRESETS.some((preset) => preset.id === raw)
    ? (raw as BreakCountPresetId)
    : undefined;
}

/**
 * Clamps a numeric value to an integer within [min, max], falling back to min.
 */
function clampBoundedInt(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return min;
  const rounded = Math.round(value);
  if (rounded < min) return min;
  if (rounded > max) return max;
  return rounded;
}

/**
 * Clamps an optional numeric value to an integer within [min, max].
 */
function clampOptionalInt(value: unknown, min: number, max: number): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  return clampBoundedInt(value, min, max);
}

/**
 * Reads and validates persisted focus sessions from browser localStorage,
 * sorted newest-first.
 */
function readLocalSessions(): FocusSession[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter((item): item is Partial<FocusSession> => {
        return (
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.taskName === 'string' &&
          typeof item.category === 'string' &&
          isFocusCategory(item.category) &&
          typeof item.durationSeconds === 'number' &&
          typeof item.dayKey === 'string' &&
          typeof item.createdAtMs === 'number'
        );
      })
      .map((item) => ({
        id: item.id!,
        ownerId: 'local',
        taskName: item.taskName!,
        category: item.category as FocusCategory,
        durationSeconds: clampDurationSeconds(item.durationSeconds!),
        dayKey: item.dayKey!,
        completionStatus: normalizeCompletionStatus(item.completionStatus),
        targetSeconds: clampBoundedInt(item.targetSeconds, 0, MAX_DURATION_SECONDS),
        breakSeconds: clampBoundedInt(item.breakSeconds, 0, MAX_BREAK_SECONDS),
        breaksTaken: clampBoundedInt(item.breaksTaken, 0, MAX_BREAKS_TAKEN),
        presetId: normalizeTimerPresetId(item.presetId),
        customMinutes: clampOptionalInt(item.customMinutes, CUSTOM_MIN_MINUTES, CUSTOM_MAX_MINUTES),
        breakPresetId: normalizeBreakPresetId(item.breakPresetId),
        customBreakMinutes: clampOptionalInt(
          item.customBreakMinutes,
          CUSTOM_BREAK_MIN_MINUTES,
          CUSTOM_BREAK_MAX_MINUTES
        ),
        breakCountPresetId: normalizeBreakCountPresetId(item.breakCountPresetId),
        customBreakCount: clampOptionalInt(
          item.customBreakCount,
          CUSTOM_BREAK_COUNT_MIN,
          CUSTOM_BREAK_COUNT_MAX
        ),
        createdAtMs: item.createdAtMs!,
        updatedAtMs: typeof item.updatedAtMs === 'number' ? item.updatedAtMs : item.createdAtMs!,
        source: 'local' as const,
      }))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch {
    return [];
  }
}

/**
 * Persists the current focus sessions array to browser localStorage.
 */
function writeLocalSessions(sessions: FocusSession[]) {
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(sessions));
  } catch {
    // Ignore storage quota errors in restricted browsing environments
  }
}

export interface LogSessionInput {
  taskName: string;
  category: FocusCategory;
  durationSeconds: number;
  completionStatus: SessionCompletionStatus;
  targetSeconds?: number;
  breakSeconds?: number;
  breaksTaken?: number;
  presetId?: TimerPresetId;
  customMinutes?: number;
  breakPresetId?: BreakPresetId;
  customBreakMinutes?: number;
  breakCountPresetId?: BreakCountPresetId;
  customBreakCount?: number;
}

/**
 * Custom hook managing CRUD operations for completed focus sessions
 * backed by browser localStorage.
 */
export function useFocusSessions() {
  const [sessions, setSessions] = useState<FocusSession[]>(() => readLocalSessions());
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  /**
   * Logs a newly completed or ended-early focus session and prepends it to history.
   */
  const logCompletedSession = useCallback(
    async ({
      taskName,
      category,
      durationSeconds,
      completionStatus,
      targetSeconds = 0,
      breakSeconds = 0,
      breaksTaken = 0,
      presetId,
      customMinutes,
      breakPresetId,
      customBreakMinutes,
      breakCountPresetId,
      customBreakCount,
    }: LogSessionInput): Promise<FocusSession> => {
      const cleanName = sanitizeTaskName(taskName);
      if (!cleanName) {
        const message = 'Task name is required.';
        setErrorMessage(message);
        throw new Error(message);
      }

      setSaving(true);
      setErrorMessage(null);

      try {
        const nowMs = Date.now();
        const newSession: FocusSession = {
          id: generateSessionId(),
          ownerId: 'local',
          taskName: cleanName,
          category,
          durationSeconds: clampDurationSeconds(durationSeconds),
          dayKey: getLocalDayKey(new Date()),
          completionStatus: normalizeCompletionStatus(completionStatus),
          targetSeconds: clampBoundedInt(targetSeconds, 0, MAX_DURATION_SECONDS),
          breakSeconds: clampBoundedInt(breakSeconds, 0, MAX_BREAK_SECONDS),
          breaksTaken: clampBoundedInt(breaksTaken, 0, MAX_BREAKS_TAKEN),
          presetId: normalizeTimerPresetId(presetId),
          customMinutes: clampOptionalInt(customMinutes, CUSTOM_MIN_MINUTES, CUSTOM_MAX_MINUTES),
          breakPresetId: normalizeBreakPresetId(breakPresetId),
          customBreakMinutes: clampOptionalInt(
            customBreakMinutes,
            CUSTOM_BREAK_MIN_MINUTES,
            CUSTOM_BREAK_MAX_MINUTES
          ),
          breakCountPresetId: normalizeBreakCountPresetId(breakCountPresetId),
          customBreakCount: clampOptionalInt(
            customBreakCount,
            CUSTOM_BREAK_COUNT_MIN,
            CUSTOM_BREAK_COUNT_MAX
          ),
          createdAtMs: nowMs,
          updatedAtMs: nowMs,
          source: 'local',
        };

        setSessions((previousSessions) => {
          const updatedSessions = [newSession, ...previousSessions];
          writeLocalSessions(updatedSessions);
          return updatedSessions;
        });

        return newSession;
      } finally {
        setSaving(false);
      }
    },
    []
  );

  /**
   * Updates the task name and category of an existing logged session.
   */
  const updateSession = useCallback(
    async (sessionId: string, updates: { taskName: string; category: FocusCategory }) => {
      const cleanName = sanitizeTaskName(updates.taskName);
      if (!cleanName) return;

      setSessions((previousSessions) => {
        const updatedSessions = previousSessions.map((item) =>
          item.id === sessionId
            ? {
                ...item,
                taskName: cleanName,
                category: updates.category,
                updatedAtMs: Date.now(),
              }
            : item
        );
        writeLocalSessions(updatedSessions);
        return updatedSessions;
      });
    },
    []
  );

  /**
   * Removes a logged session from state and localStorage by ID.
   */
  const deleteSession = useCallback(async (sessionId: string) => {
    setSessions((previousSessions) => {
      const updatedSessions = previousSessions.filter((item) => item.id !== sessionId);
      writeLocalSessions(updatedSessions);
      return updatedSessions;
    });
  }, []);

  /**
   * Clears any active error banner message.
   */
  const dismissError = useCallback(() => {
    setErrorMessage(null);
  }, []);

  return {
    sessions,
    loadingSessions: false,
    saving,
    errorMessage,
    dismissError,
    logCompletedSession,
    updateSession,
    deleteSession,
  };
}