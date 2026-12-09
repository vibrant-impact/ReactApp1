import { useCallback, useState } from 'react';
import {
  BREAK_COUNT_PRESETS,
  BREAK_PRESETS,
  CUSTOM_BREAK_COUNT_MAX,
  CUSTOM_BREAK_COUNT_MIN,
  CUSTOM_BREAK_MAX_MINUTES,
  CUSTOM_BREAK_MIN_MINUTES,
  CUSTOM_MAX_MINUTES,
  CUSTOM_MIN_MINUTES,
  generateSetupDocId,
  isFocusCategory,
  sanitizeSetupName,
  TIMER_PRESETS,
  type BreakCountPresetId,
  type BreakPresetId,
  type FocusCategory,
  type FocusSetup,
  type TimerPresetId,
} from '../types/focus';

const LOCAL_SETUPS_KEY = 'syncstate_focus_setups_v1';

function isTimerPresetId(value: unknown): value is TimerPresetId {
  return typeof value === 'string' && TIMER_PRESETS.some((preset) => preset.id === value);
}

function isBreakPresetId(value: unknown): value is BreakPresetId {
  return typeof value === 'string' && BREAK_PRESETS.some((preset) => preset.id === value);
}

function isBreakCountPresetId(value: unknown): value is BreakCountPresetId {
  return typeof value === 'string' && BREAK_COUNT_PRESETS.some((preset) => preset.id === value);
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  const rounded = Math.round(value);
  if (rounded < min) return min;
  if (rounded > max) return max;
  return rounded;
}

/**
 * Reads and validates user-saved focus setups from browser localStorage.
 */
function readLocalSetups(): FocusSetup[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_SETUPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter((item): item is Partial<FocusSetup> => {
        return (
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.name === 'string' &&
          typeof item.category === 'string' &&
          isFocusCategory(item.category)
        );
      })
      .map((item) => ({
        id: item.id!,
        name: sanitizeSetupName(item.name!) || 'Saved Setup',
        category: item.category as FocusCategory,
        presetId: isTimerPresetId(item.presetId) ? item.presetId : 'open',
        customMinutes: clampInt(item.customMinutes, CUSTOM_MIN_MINUTES, CUSTOM_MAX_MINUTES, 25),
        breakPresetId: isBreakPresetId(item.breakPresetId) ? item.breakPresetId : '5m',
        customBreakMinutes: clampInt(
          item.customBreakMinutes,
          CUSTOM_BREAK_MIN_MINUTES,
          CUSTOM_BREAK_MAX_MINUTES,
          10
        ),
        breakCountPresetId: isBreakCountPresetId(item.breakCountPresetId)
          ? item.breakCountPresetId
          : '1',
        customBreakCount: clampInt(
          item.customBreakCount,
          CUSTOM_BREAK_COUNT_MIN,
          CUSTOM_BREAK_COUNT_MAX,
          5
        ),
        isBuiltIn: false,
        createdAtMs: typeof item.createdAtMs === 'number' ? item.createdAtMs : Date.now(),
      }))
      .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  } catch {
    return [];
  }
}

/**
 * Persists user-saved focus setups to browser localStorage.
 */
function writeLocalSetups(setups: FocusSetup[]) {
  try {
    window.localStorage.setItem(LOCAL_SETUPS_KEY, JSON.stringify(setups));
  } catch {
    // Ignore storage quota issues
  }
}

export interface SaveFocusSetupInput {
  name: string;
  category: FocusCategory;
  presetId: TimerPresetId;
  customMinutes: number;
  breakPresetId: BreakPresetId;
  customBreakMinutes: number;
  breakCountPresetId: BreakCountPresetId;
  customBreakCount: number;
}

/**
 * Custom hook managing reusable focus setups stored in localStorage.
 */
export function useFocusSetups() {
  const [savedSetups, setSavedSetups] = useState<FocusSetup[]>(() => readLocalSetups());
  const [savingSetup, setSavingSetup] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);

  /**
   * Saves a new reusable focus setup to state and localStorage.
   */
  const saveFocusSetup = useCallback(async (input: SaveFocusSetupInput): Promise<FocusSetup> => {
    const cleanName = sanitizeSetupName(input.name);
    if (!cleanName) {
      const message = 'Setup name is required.';
      setSetupError(message);
      throw new Error(message);
    }

    setSavingSetup(true);
    setSetupError(null);

    try {
      const newSetup: FocusSetup = {
        id: generateSetupDocId(),
        name: cleanName,
        category: input.category,
        presetId: input.presetId,
        customMinutes: clampInt(input.customMinutes, CUSTOM_MIN_MINUTES, CUSTOM_MAX_MINUTES, 25),
        breakPresetId: input.breakPresetId,
        customBreakMinutes: clampInt(
          input.customBreakMinutes,
          CUSTOM_BREAK_MIN_MINUTES,
          CUSTOM_BREAK_MAX_MINUTES,
          10
        ),
        breakCountPresetId: input.breakCountPresetId,
        customBreakCount: clampInt(
          input.customBreakCount,
          CUSTOM_BREAK_COUNT_MIN,
          CUSTOM_BREAK_COUNT_MAX,
          5
        ),
        isBuiltIn: false,
        createdAtMs: Date.now(),
      };

      setSavedSetups((previousSetups) => {
        const updatedSetups = [newSetup, ...previousSetups];
        writeLocalSetups(updatedSetups);
        return updatedSetups;
      });

      return newSetup;
    } finally {
      setSavingSetup(false);
    }
  }, []);

  /**
   * Deletes a saved focus setup by ID.
   */
  const deleteFocusSetup = useCallback(async (setupId: string) => {
    setSavedSetups((previousSetups) => {
      const updatedSetups = previousSetups.filter((item) => item.id !== setupId);
      writeLocalSetups(updatedSetups);
      return updatedSetups;
    });
  }, []);

  /**
   * Clears any active setup error banner.
   */
  const dismissSetupError = useCallback(() => {
    setSetupError(null);
  }, []);

  return {
    savedSetups,
    savingSetup,
    setupError,
    dismissSetupError,
    saveFocusSetup,
    deleteFocusSetup,
  };
}