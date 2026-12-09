import { useMemo, useState } from 'react';
import { Bookmark, BookmarkPlus, SlidersHorizontal, X } from 'lucide-react';
import {
  BREAK_COUNT_PRESETS,
  BREAK_PRESETS,
  CATEGORY_ACTIVE_TAB_STYLES,
  CATEGORY_BRAINWAVE_CONTEXT,
  CATEGORY_TEXT_COLORS,
  CUSTOM_BREAK_COUNT_MAX,
  CUSTOM_BREAK_COUNT_MIN,
  CUSTOM_BREAK_MAX_MINUTES,
  CUSTOM_BREAK_MIN_MINUTES,
  CUSTOM_MAX_MINUTES,
  CUSTOM_MIN_MINUTES,
  FOCUS_CATEGORIES,
  formatDuration,
  formatSetupCompactSummary,
  sanitizeSetupName,
  SETUP_NAME_MAX_LENGTH,
  STARTER_FOCUS_SETUPS,
  TIMER_PRESETS,
  type BreakCountPresetId,
  type BreakPresetId,
  type FocusCategory,
  type FocusSetup,
  type TimerPresetId,
} from '../types/focus';
import type { SaveFocusSetupInput } from '../hooks/useFocusSetups';

interface SessionSetupPanelProps {
  selectedCategory: FocusCategory;
  onCategoryChange: (category: FocusCategory) => void;
  presetId: TimerPresetId;
  onPresetIdChange: (presetId: TimerPresetId) => void;
  customMinutes: string;
  onCustomMinutesChange: (val: string) => void;
  customError: string | null;
  breakPresetId: BreakPresetId;
  onBreakPresetIdChange: (presetId: BreakPresetId) => void;
  customBreakMinutes: string;
  onCustomBreakMinutesChange: (val: string) => void;
  customBreakError: string | null;
  breakCountPresetId: BreakCountPresetId;
  onBreakCountPresetIdChange: (presetId: BreakCountPresetId) => void;
  customBreakCount: string;
  onCustomBreakCountChange: (val: string) => void;
  customBreakCountError: string | null;
  isSessionActive: boolean;
  isBreakActive: boolean;
  displayedTargetSeconds: number | null;
  resolvedSelectedBreakSeconds: number | null;
  displayedPlannedBreakCount: number;
  previewIntervalSeconds: number | null;
  savedSetups: FocusSetup[];
  savingSetup: boolean;
  setupError: string | null;
  onDismissSetupError: () => void;
  onSaveSetup: (input: SaveFocusSetupInput) => Promise<FocusSetup>;
  onDeleteSetup: (setupId: string) => Promise<void>;
  onApplySetup: (setup: FocusSetup) => void;
}

/**
 * Configuration panel for selecting or saving reusable focus setups
 * (category, target duration, break length, and break count).
 */
export function SessionSetupPanel({
  selectedCategory,
  onCategoryChange,
  presetId,
  onPresetIdChange,
  customMinutes,
  onCustomMinutesChange,
  customError,
  breakPresetId,
  onBreakPresetIdChange,
  customBreakMinutes,
  onCustomBreakMinutesChange,
  customBreakError,
  breakCountPresetId,
  onBreakCountPresetIdChange,
  customBreakCount,
  onCustomBreakCountChange,
  customBreakCountError,
  isSessionActive,
  isBreakActive,
  displayedTargetSeconds,
  resolvedSelectedBreakSeconds,
  displayedPlannedBreakCount,
  previewIntervalSeconds,
  savedSetups,
  savingSetup,
  setupError,
  onDismissSetupError,
  onSaveSetup,
  onDeleteSetup,
  onApplySetup,
}: SessionSetupPanelProps) {
  const [showSaveBar, setShowSaveBar] = useState(false);
  const [setupNameInput, setSetupNameInput] = useState('');
  const [saveValidationError, setSaveValidationError] = useState<string | null>(null);
  const [deletingSetupId, setDeletingSetupId] = useState<string | null>(null);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);

  const allSetups = useMemo(
    () => [...savedSetups, ...STARTER_FOCUS_SETUPS],
    [savedSetups]
  );

  const parsedCustomMinutes = Number.parseInt(customMinutes, 10) || 25;
  const parsedCustomBreakMinutes = Number.parseInt(customBreakMinutes, 10) || 10;
  const parsedCustomBreakCount = Number.parseInt(customBreakCount, 10) || 5;

  const liveSummary = formatSetupCompactSummary({
    presetId,
    customMinutes: parsedCustomMinutes,
    breakPresetId,
    customBreakMinutes: parsedCustomBreakMinutes,
    breakCountPresetId,
    customBreakCount: parsedCustomBreakCount,
  });

  const isSetupActiveMatch = (setup: FocusSetup): boolean => {
    if (setup.category !== selectedCategory) return false;
    if (setup.presetId !== presetId) return false;
    if (presetId === 'custom' && setup.customMinutes !== parsedCustomMinutes) return false;
    if (setup.breakPresetId !== breakPresetId) return false;
    if (breakPresetId === 'custom' && setup.customBreakMinutes !== parsedCustomBreakMinutes) {
      return false;
    }
    if (setup.breakCountPresetId !== breakCountPresetId) return false;
    if (
      breakCountPresetId === 'custom' &&
      setup.customBreakCount !== parsedCustomBreakCount
    ) {
      return false;
    }
    return true;
  };

  const handleConfirmSaveSetup = async () => {
    const cleanName = sanitizeSetupName(setupNameInput);
    if (!cleanName) {
      setSaveValidationError('Give this setup a short name (e.g., Morning Deep Work).');
      return;
    }

    setSaveValidationError(null);
    try {
      await onSaveSetup({
        name: cleanName,
        category: selectedCategory,
        presetId,
        customMinutes: parsedCustomMinutes,
        breakPresetId,
        customBreakMinutes: parsedCustomBreakMinutes,
        breakCountPresetId,
        customBreakCount: parsedCustomBreakCount,
      });
      setSetupNameInput('');
      setShowSaveBar(false);
      setSavedFeedback(`Saved "${cleanName}"`);
      window.setTimeout(() => setSavedFeedback(null), 3500);
    } catch {
      // Handled by setupError banner
    }
  };

  const handleDeleteSetup = async (setupId: string) => {
    setDeletingSetupId(setupId);
    try {
      await onDeleteSetup(setupId);
    } finally {
      setDeletingSetupId(null);
    }
  };

  const brainwave = CATEGORY_BRAINWAVE_CONTEXT[selectedCategory];

  return (
    <div className="rounded-xl bg-[#F4F8F7] p-4 sm:p-5 space-y-4">
      {/* Unified Panel Header + Save Setup Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <SlidersHorizontal className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
            Session Setup
          </span>
          <span className="text-slate-300 text-xs" aria-hidden="true">
            ·
          </span>
          <span className={`text-xs font-medium ${CATEGORY_TEXT_COLORS[selectedCategory]}`}>
            {selectedCategory}
          </span>
          <span className="text-slate-300 text-xs" aria-hidden="true">
            ·
          </span>
          <span className="text-xs font-mono tabular-nums text-slate-500">{liveSummary}</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {savedFeedback && (
            <span className="text-xs font-medium text-emerald-700">{savedFeedback}</span>
          )}
          <button
            type="button"
            disabled={isSessionActive}
            onClick={() => {
              setShowSaveBar((prev) => !prev);
              setSaveValidationError(null);
            }}
            className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 text-xs font-medium text-teal-900 bg-white border border-[#CFE0DD] rounded-lg hover:bg-teal-50/70 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {showSaveBar ? (
              <>
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                Cancel
              </>
            ) : (
              <>
                <BookmarkPlus className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                Save Setup
              </>
            )}
          </button>
        </div>
      </div>

      {/* Inline Save Current Setup Form */}
      {showSaveBar && (
        <div className="pt-3 border-t border-[#E0EBE9] space-y-2">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="text"
              value={setupNameInput}
              maxLength={SETUP_NAME_MAX_LENGTH}
              onChange={(e) => {
                setSetupNameInput(e.target.value);
                if (saveValidationError) setSaveValidationError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleConfirmSaveSetup();
                }
              }}
              placeholder="Name this setup (e.g., Morning Deep Work)"
              aria-label="New focus setup name"
              className="flex-1 min-h-[38px] px-3 py-1.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:border-teal-700 transition-colors"
            />
            <button
              type="button"
              disabled={savingSetup}
              onClick={() => void handleConfirmSaveSetup()}
              className="inline-flex items-center justify-center min-h-[38px] px-4 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {savingSetup ? 'Saving...' : 'Save Setup'}
            </button>
          </div>
          {saveValidationError && (
            <p role="alert" className="text-xs font-medium text-rose-600">
              {saveValidationError}
            </p>
          )}
        </div>
      )}

      {setupError && (
        <div
          role="alert"
          className="bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 flex items-center justify-between gap-2 text-xs text-rose-800"
        >
          <span>{setupError}</span>
          <button
            type="button"
            onClick={onDismissSetupError}
            aria-label="Dismiss setup error"
            className="p-0.5 text-rose-600 hover:text-rose-900 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Quick & Saved Setups Row */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-500">Saved & quick setups</span>
          <span className="text-[11px] font-mono tabular-nums text-slate-400">
            {savedSetups.length} saved
          </span>
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {allSetups.map((setup) => {
            const matched = isSetupActiveMatch(setup);
            const isDeleting = deletingSetupId === setup.id;
            return (
              <div
                key={setup.id}
                className={`inline-flex items-center rounded-lg border transition-colors shrink-0 ${
                  matched
                    ? 'bg-white border-teal-300 shadow-xs'
                    : 'bg-white/70 border-[#DAE6E4] hover:bg-white'
                }`}
              >
                <button
                  type="button"
                  disabled={isSessionActive}
                  onClick={() => onApplySetup(setup)}
                  className={`inline-flex items-center gap-2 min-h-[36px] px-3 py-1.5 text-left whitespace-nowrap ${
                    isSessionActive ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                  }`}
                >
                  {!setup.isBuiltIn && (
                    <Bookmark
                      className="w-3 h-3 text-teal-700 fill-teal-700/15 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span className="text-xs font-medium text-slate-900">{setup.name}</span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-500">
                    {formatSetupCompactSummary(setup)}
                  </span>
                </button>
                {!setup.isBuiltIn && (
                  <button
                    type="button"
                    disabled={isDeleting || isSessionActive}
                    onClick={() => void handleDeleteSetup(setup.id)}
                    aria-label={`Remove saved setup ${setup.name}`}
                    className="inline-flex items-center justify-center w-7 h-7 mr-1 text-slate-400 hover:text-rose-600 rounded-md transition-colors cursor-pointer disabled:opacity-40"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Section 1: Category & Brainwave State */}
      <div className="pt-4 border-t border-[#E0EBE9] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600">Category</span>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {brainwave.frequencyRange}
          </span>
        </div>

        <div
          role="group"
          aria-label="Session category"
          className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 bg-[#E6EFED] rounded-lg"
        >
          {FOCUS_CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                aria-pressed={active}
                onClick={() => onCategoryChange(category)}
                className={`min-h-[38px] px-2.5 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? CATEGORY_ACTIVE_TAB_STYLES[category]
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        <p className="text-xs leading-relaxed text-slate-600">
          <span className={`font-semibold ${CATEGORY_TEXT_COLORS[selectedCategory]}`}>
            {brainwave.stateLabel}:
          </span>{' '}
          {brainwave.description}
        </p>
      </div>

      {/* Section 2: Compact 2-Column Timing (Duration + Breaks) */}
      <div className="pt-4 border-t border-[#E0EBE9] grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Left: Focus Duration Presets */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600">Duration</span>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {displayedTargetSeconds ? formatDuration(displayedTargetSeconds) : 'Open stopwatch'}
            </span>
          </div>

          <div
            role="group"
            aria-label="Timer duration preset"
            className="grid grid-cols-3 gap-1 p-1 bg-[#E6EFED] rounded-lg"
          >
            {TIMER_PRESETS.map((preset) => {
              const active = presetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={isSessionActive}
                  aria-pressed={active}
                  onClick={() => onPresetIdChange(preset.id)}
                  className={`min-h-[36px] px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    isSessionActive ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                  } ${
                    active
                      ? 'bg-white text-teal-900 shadow-xs ring-1 ring-teal-200/80'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {presetId === 'custom' && (
            <div className="pt-1 space-y-1">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="custom-minutes-input"
                  className="text-xs text-slate-600 whitespace-nowrap"
                >
                  Minutes
                </label>
                <input
                  id="custom-minutes-input"
                  type="number"
                  inputMode="numeric"
                  min={CUSTOM_MIN_MINUTES}
                  max={CUSTOM_MAX_MINUTES}
                  step={1}
                  disabled={isSessionActive}
                  value={customMinutes}
                  onChange={(e) => onCustomMinutesChange(e.target.value)}
                  aria-invalid={customError ? 'true' : 'false'}
                  className={`w-24 min-h-[36px] px-2.5 py-1 text-xs font-mono tabular-nums text-slate-900 bg-white border rounded-md disabled:bg-slate-50 disabled:text-slate-500 ${
                    customError ? 'border-rose-500' : 'border-slate-300 focus:border-teal-700'
                  }`}
                />
                <span className="text-[11px] text-slate-500">
                  ({CUSTOM_MIN_MINUTES}–{CUSTOM_MAX_MINUTES})
                </span>
              </div>
              {customError && (
                <p role="alert" className="text-xs font-medium text-rose-600">
                  {customError}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Right: Break Length & Count */}
        <div className="space-y-3 md:border-l md:border-[#E0EBE9] md:pl-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600">Breaks</span>
            <span className="text-xs font-mono tabular-nums text-slate-500 truncate">
              {displayedPlannedBreakCount > 0 && resolvedSelectedBreakSeconds
                ? previewIntervalSeconds && !isSessionActive
                  ? `${displayedPlannedBreakCount}×${formatDuration(
                      resolvedSelectedBreakSeconds
                    )} · every ${formatDuration(previewIntervalSeconds)}`
                  : `${displayedPlannedBreakCount} × ${formatDuration(
                      resolvedSelectedBreakSeconds
                    )}`
                : 'No breaks'}
            </span>
          </div>

          {/* Break Length */}
          <div className="space-y-1.5">
            <span className="block text-[11px] font-medium text-slate-500">Length</span>
            <div
              role="group"
              aria-label="Break length preset"
              className="grid grid-cols-5 gap-1 p-1 bg-[#E6EFED] rounded-lg"
            >
              {BREAK_PRESETS.map((preset) => {
                const active = breakPresetId === preset.id;
                const shortLabel = preset.label.replace(' min', 'm');
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={isBreakActive}
                    aria-pressed={active}
                    onClick={() => onBreakPresetIdChange(preset.id)}
                    className={`min-h-[34px] px-1.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      isBreakActive ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                    } ${
                      active
                        ? 'bg-white text-amber-800 shadow-xs ring-1 ring-amber-200/80'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {shortLabel}
                  </button>
                );
              })}
            </div>

            {breakPresetId === 'custom' && (
              <div className="pt-0.5 space-y-1">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="custom-break-minutes-input"
                    className="text-xs text-slate-600 whitespace-nowrap"
                  >
                    Minutes
                  </label>
                  <input
                    id="custom-break-minutes-input"
                    type="number"
                    inputMode="numeric"
                    min={CUSTOM_BREAK_MIN_MINUTES}
                    max={CUSTOM_BREAK_MAX_MINUTES}
                    step={1}
                    disabled={isBreakActive}
                    value={customBreakMinutes}
                    onChange={(e) => onCustomBreakMinutesChange(e.target.value)}
                    aria-invalid={customBreakError ? 'true' : 'false'}
                    className={`w-20 min-h-[34px] px-2 py-1 text-xs font-mono tabular-nums text-slate-900 bg-white border rounded-md disabled:bg-slate-50 ${
                      customBreakError ? 'border-rose-500' : 'border-slate-300 focus:border-amber-700'
                    }`}
                  />
                  <span className="text-[11px] text-slate-500">
                    ({CUSTOM_BREAK_MIN_MINUTES}–{CUSTOM_BREAK_MAX_MINUTES})
                  </span>
                </div>
                {customBreakError && (
                  <p role="alert" className="text-xs font-medium text-rose-600">
                    {customBreakError}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Number of Breaks */}
          <div className="space-y-1.5">
            <span className="block text-[11px] font-medium text-slate-500">Breaks in session</span>
            <div
              role="group"
              aria-label="Number of breaks in session"
              className="grid grid-cols-6 gap-1 p-1 bg-[#E6EFED] rounded-lg"
            >
              {BREAK_COUNT_PRESETS.map((option) => {
                const active = breakCountPresetId === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    disabled={isSessionActive}
                    aria-pressed={active}
                    onClick={() => onBreakCountPresetIdChange(option.id)}
                    className={`min-h-[34px] px-1 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      isSessionActive ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                    } ${
                      active
                        ? 'bg-white text-amber-800 shadow-xs ring-1 ring-amber-200/80'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {option.id === 'custom' ? 'More' : option.label}
                  </button>
                );
              })}
            </div>

            {breakCountPresetId === 'custom' && (
              <div className="pt-0.5 space-y-1">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="custom-break-count-input"
                    className="text-xs text-slate-600 whitespace-nowrap"
                  >
                    Breaks
                  </label>
                  <input
                    id="custom-break-count-input"
                    type="number"
                    inputMode="numeric"
                    min={CUSTOM_BREAK_COUNT_MIN}
                    max={CUSTOM_BREAK_COUNT_MAX}
                    step={1}
                    disabled={isSessionActive}
                    value={customBreakCount}
                    onChange={(e) => onCustomBreakCountChange(e.target.value)}
                    aria-invalid={customBreakCountError ? 'true' : 'false'}
                    className={`w-20 min-h-[34px] px-2 py-1 text-xs font-mono tabular-nums text-slate-900 bg-white border rounded-md disabled:bg-slate-50 ${
                      customBreakCountError
                        ? 'border-rose-500'
                        : 'border-slate-300 focus:border-amber-700'
                    }`}
                  />
                  <span className="text-[11px] text-slate-500">
                    ({CUSTOM_BREAK_COUNT_MIN}–{CUSTOM_BREAK_COUNT_MAX})
                  </span>
                </div>
                {customBreakCountError && (
                  <p role="alert" className="text-xs font-medium text-rose-600">
                    {customBreakCountError}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
