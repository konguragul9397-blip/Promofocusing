import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  Coffee,
  Lock,
  PhoneCall,
  Play,
  Shield,
  ShieldCheck,
  Smartphone,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { PendingTimerDraft } from '../hooks/usePromoFocusStore';
import { AMBIENT_TRACKS } from '../services/ambientAudio';
import {
  AndroidCapabilities,
  describeHonestLockStatus,
  getAndroidCapabilities,
  openNativeEmergencyDialer,
  openNativePermissionSettings,
  requestNativeScreenPinning,
} from '../services/androidBridge';
import {
  ActiveTimerState,
  AmbientSoundId,
  FocusSessionRecord,
  StrictFocusPreferences,
  StudySubject,
  StudyTask,
  StudyTemplate,
  TimerPreferences,
} from '../types/study';
import {
  formatClockTime,
  formatCountdown,
  formatMinutesReadable,
} from '../utils/analytics';

interface FocusTimerViewProps {
  activeTimer: ActiveTimerState | null;
  remainingMs: number;
  timerSettings: TimerPreferences;
  strictFocus: StrictFocusPreferences;
  todaySessionCount: number;
  subjects: StudySubject[];
  templates: StudyTemplate[];
  pendingTasks: StudyTask[];
  timerDraft: PendingTimerDraft | null;
  activeSound: AmbientSoundId | null;
  soundVolume: number;
  recentlyCompleted: FocusSessionRecord | null;
  breakCompletedNotice: boolean;
  strictDepartureAlert: boolean;
  onDismissCompletion: () => void;
  onDismissDepartureAlert: () => void;
  onClearDraft: () => void;
  onApplyTemplate: (template: StudyTemplate) => void;
  onOpenStrictSettings: () => void;
  onStartSession: (
    hours: number,
    minutes: number,
    options?: {
      taskId?: string;
      taskTitle?: string;
      subjectId?: string;
      subjectName?: string;
      strictMode?: boolean;
    }
  ) => Promise<boolean>;
  onStartBreak: (kind: 'short' | 'long') => Promise<void>;
  onSkipBreak: (resumeFocus?: boolean) => Promise<void>;
  onToggleSound: (id: AmbientSoundId) => void;
  onVolumeChange: (val: number) => void;
}

const DURATION_PRESETS = [
  { label: '25m', hours: 0, minutes: 25 },
  { label: '45m', hours: 0, minutes: 45 },
  { label: '60m', hours: 1, minutes: 0 },
  { label: '90m', hours: 1, minutes: 30 },
  { label: '2h', hours: 2, minutes: 0 },
];

export const FocusTimerView: React.FC<FocusTimerViewProps> = ({
  activeTimer,
  remainingMs,
  timerSettings,
  strictFocus,
  todaySessionCount,
  subjects,
  templates,
  pendingTasks,
  timerDraft,
  activeSound,
  soundVolume,
  recentlyCompleted,
  breakCompletedNotice,
  strictDepartureAlert,
  onDismissCompletion,
  onDismissDepartureAlert,
  onClearDraft,
  onApplyTemplate,
  onOpenStrictSettings,
  onStartSession,
  onStartBreak,
  onSkipBreak,
  onToggleSound,
  onVolumeChange,
}) => {
  const [hours, setHours] = useState<number>(timerSettings.defaultFocusHours);
  const [minutes, setMinutes] = useState<number>(timerSettings.defaultFocusMinutes);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    subjects[0]?.id ?? ''
  );
  const [selectedTaskId, setSelectedTaskId] = useState<string>('');
  const [customTopic, setCustomTopic] = useState<string>('');
  const [appliedTemplateLabel, setAppliedTemplateLabel] = useState<string | null>(
    null
  );
  const [useStrictForSession, setUseStrictForSession] = useState<boolean>(
    strictFocus.enabled
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState<boolean>(false);
  const [showEmergencyModal, setShowEmergencyModal] = useState<boolean>(false);
  const [pinningFeedback, setPinningFeedback] = useState<string | null>(null);
  const [capabilities, setCapabilities] = useState<AndroidCapabilities>(() =>
    getAndroidCapabilities()
  );

  const isNativeAndroid = capabilities.isNativeAndroidApk;
  const lockStatus = describeHonestLockStatus(capabilities);

  useEffect(() => {
    const syncCaps = () => {
      setCapabilities(getAndroidCapabilities());
    };
    window.addEventListener('promofocus:native-capabilities-changed', syncCaps);
    window.addEventListener('focus', syncCaps);
    document.addEventListener('visibilitychange', syncCaps);
    return () => {
      window.removeEventListener(
        'promofocus:native-capabilities-changed',
        syncCaps
      );
      window.removeEventListener('focus', syncCaps);
      document.removeEventListener('visibilitychange', syncCaps);
    };
  }, []);

  useEffect(() => {
    setUseStrictForSession(strictFocus.enabled);
  }, [strictFocus.enabled]);

  useEffect(() => {
    if (!activeTimer && !timerDraft) {
      setHours(timerSettings.defaultFocusHours);
      setMinutes(timerSettings.defaultFocusMinutes);
    }
  }, [
    timerSettings.defaultFocusHours,
    timerSettings.defaultFocusMinutes,
    activeTimer,
    timerDraft,
  ]);

  useEffect(() => {
    if (
      selectedSubjectId &&
      !subjects.some((s) => s.id === selectedSubjectId)
    ) {
      setSelectedSubjectId(subjects[0]?.id ?? '');
    }
  }, [subjects, selectedSubjectId]);

  useEffect(() => {
    if (!activeTimer && timerDraft) {
      setHours(timerDraft.hours);
      setMinutes(timerDraft.minutes);
      if (timerDraft.taskId) {
        setSelectedTaskId(timerDraft.taskId);
        setCustomTopic('');
      } else {
        setSelectedTaskId('');
        setCustomTopic(timerDraft.taskTitle || '');
      }

      if (timerDraft.subjectId && subjects.some((s) => s.id === timerDraft.subjectId)) {
        setSelectedSubjectId(timerDraft.subjectId);
      } else if (timerDraft.subjectName) {
        const match = subjects.find(
          (s) => s.name.toLowerCase() === timerDraft.subjectName!.toLowerCase()
        );
        if (match) setSelectedSubjectId(match.id);
      }

      setAppliedTemplateLabel(timerDraft.templateName || null);
      onClearDraft();
    }
  }, [timerDraft, activeTimer, subjects, onClearDraft]);

  const totalConfiguredMinutes = hours * 60 + minutes;
  const isBreakActive = activeTimer?.mode === 'break';
  const isFocusLocked = activeTimer !== null && !isBreakActive;

  const cycleInterval = Math.max(2, timerSettings.sessionsBeforeLongBreak);
  const cycleProgress = (todaySessionCount % cycleInterval) + 1;

  const radius = 126;
  const circumference = 2 * Math.PI * radius;

  const totalDurationMs = activeTimer
    ? activeTimer.durationMinutes * 60 * 1000
    : Math.max(1, totalConfiguredMinutes) * 60 * 1000;

  const progressRatio = activeTimer
    ? Math.max(0, Math.min(1, 1 - remainingMs / totalDurationMs))
    : 0;

  const strokeDashoffset = circumference * (1 - progressRatio);
  const displayTime = activeTimer
    ? formatCountdown(remainingMs)
    : formatCountdown(totalConfiguredMinutes * 60 * 1000);

  const selectedTask = pendingTasks.find((t) => t.id === selectedTaskId);
  const selectedSubject = subjects.find((s) => s.id === selectedSubjectId);

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (activeTimer || isStarting) return;

    if (totalConfiguredMinutes <= 0) {
      setValidationError('Set a focus duration of at least 1 minute.');
      return;
    }

    setValidationError(null);
    setIsStarting(true);
    const taskTitle = selectedTask ? selectedTask.title : customTopic.trim();
    const ok = await onStartSession(hours, minutes, {
      taskId: selectedTask?.id,
      taskTitle: taskTitle || undefined,
      subjectId: selectedSubject?.id,
      subjectName: selectedSubject?.name,
      strictMode: useStrictForSession,
    });
    setIsStarting(false);
    setAppliedTemplateLabel(null);
    if (!ok) {
      setValidationError('Could not start session. Please verify duration.');
    }
  };

  const handleTriggerEmergency = () => {
    if (openNativeEmergencyDialer()) {
      return;
    }
    setShowEmergencyModal(true);
  };

  const handleRequestPinning = () => {
    requestNativeScreenPinning();
    window.setTimeout(() => {
      const updated = getAndroidCapabilities();
      setCapabilities(updated);
      setPinningFeedback(
        updated.isLockTaskActive
          ? 'Android Lock Task / Screen Pinning is now active.'
          : 'Screen pinning prompt requested. Confirm on screen, or enable App Pinning in Android Security settings.'
      );
    }, 350);
    window.setTimeout(() => setPinningFeedback(null), 4500);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-cursive text-4xl md:text-5xl font-bold text-slate-50">
            Focus Chamber
          </h1>
          <p className="mt-1.5 text-sm text-slate-300 max-w-2xl">
            Select your study subject, choose Strict Focus or standard lock, and
            track focus blocks alongside short and long breaks.
          </p>
        </div>
        {isFocusLocked && activeTimer && (
          <div className="inline-flex items-center gap-2 text-xs font-medium text-indigo-200 whitespace-nowrap shrink-0">
            <Lock className="w-4 h-4 text-indigo-400" aria-hidden="true" />
            <span>
              {activeTimer.strictMode ? 'Strict Focus' : 'Locked'} until{' '}
              {formatClockTime(activeTimer.endTimeMs)}
            </span>
          </div>
        )}
        {isBreakActive && activeTimer && (
          <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-300 whitespace-nowrap shrink-0">
            <Coffee className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            <span>
              {activeTimer.breakKind === 'long' ? 'Long' : 'Short'} Break ends
              at {formatClockTime(activeTimer.endTimeMs)}
            </span>
          </div>
        )}
      </div>

      {/* Strict Focus Return Alert */}
      {isFocusLocked && strictDepartureAlert && (
        <div
          role="status"
          className="flex items-center justify-between gap-4 rounded-xl border border-amber-500/35 bg-amber-950/35 backdrop-blur-md px-5 py-3.5"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="w-4 h-4 text-amber-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="text-xs text-amber-100 leading-relaxed">
              <span className="font-semibold">Focus departure noted:</span> You
              left the timer window during Strict Focus Mode (
              {activeTimer?.distractionCount ?? 1}{' '}
              {(activeTimer?.distractionCount ?? 1) === 1
                ? 'departure'
                : 'departures'}
              ). Your countdown kept running accurately in the background.
            </div>
          </div>
          <button
            type="button"
            onClick={onDismissDepartureAlert}
            aria-label="Dismiss focus departure notice"
            className="p-1 text-amber-200 hover:text-white"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Completion Confirmation Banner */}
      {recentlyCompleted && !activeTimer && (
        <div
          role="status"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-emerald-500/30 bg-emerald-950/40 backdrop-blur-md px-5 py-4"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2
              className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-semibold text-emerald-100">
                Focus session completed and logged
              </p>
              <p className="text-xs text-emerald-200/80 mt-0.5">
                {formatMinutesReadable(recentlyCompleted.durationMinutes)}
                {recentlyCompleted.subjectName
                  ? ` · ${recentlyCompleted.subjectName}`
                  : ''}
                {recentlyCompleted.taskTitle
                  ? ` · ${recentlyCompleted.taskTitle}`
                  : ''}
                {' · '}
                Finished at {formatClockTime(recentlyCompleted.endTimeMs)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void onStartBreak('short')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 px-3 py-1.5 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Coffee className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Short Break ({timerSettings.shortBreakMinutes}m)</span>
            </button>
            <button
              type="button"
              onClick={() => void onStartBreak('long')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/35 hover:bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-100 transition-colors whitespace-nowrap shrink-0"
            >
              <span>Long Break ({timerSettings.longBreakMinutes}m)</span>
            </button>
            <button
              type="button"
              onClick={onDismissCompletion}
              className="text-xs font-medium text-emerald-200 hover:text-white px-2.5 py-1.5 rounded-lg"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {breakCompletedNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-4 rounded-xl border border-indigo-400/30 bg-indigo-950/40 backdrop-blur-md px-5 py-3.5"
        >
          <p className="text-xs sm:text-sm text-indigo-100">
            {isFocusLocked
              ? 'Break finished — Strict Focus Lock automatically resumed.'
              : 'Rest break finished. Ready for your next locked focus block.'}
          </p>
          <button
            type="button"
            onClick={onDismissCompletion}
            className="text-xs font-medium text-indigo-200 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Primary Timer Dial */}
        <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-6 md:p-10 flex flex-col items-center justify-center">
          <div className="w-full flex items-center justify-between text-xs text-slate-400 mb-6">
            <span>
              {isBreakActive
                ? activeTimer?.breakKind === 'long'
                  ? 'Long Break in Progress'
                  : 'Short Break in Progress'
                : isFocusLocked
                ? activeTimer?.strictMode
                  ? 'Strict Focus Active'
                  : 'Active Locked Focus'
                : appliedTemplateLabel
                ? `Template Ready · ${appliedTemplateLabel}`
                : `Session ${cycleProgress} of ${cycleInterval} toward Long Break`}
            </span>
            <span className="tabular-nums">
              {activeTimer
                ? `${Math.round(progressRatio * 100)}% complete`
                : `Target · ${formatMinutesReadable(totalConfiguredMinutes)}`}
            </span>
          </div>

          <div className="relative flex items-center justify-center my-2">
            <svg
              className="w-72 h-72 sm:w-80 sm:h-80 -rotate-90"
              viewBox="0 0 296 296"
              role="img"
              aria-label={`Timer countdown ${displayTime}`}
            >
              <defs>
                <linearGradient id="focusRingGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={isBreakActive ? '#34d399' : '#818cf8'} />
                  <stop offset="55%" stopColor={isBreakActive ? '#10b981' : '#6366f1'} />
                  <stop offset="100%" stopColor="#38bdf8" />
                </linearGradient>
              </defs>

              <circle
                cx="148"
                cy="148"
                r={radius}
                fill="none"
                stroke="rgba(148, 163, 184, 0.12)"
                strokeWidth="10"
              />

              <circle
                cx="148"
                cy="148"
                r={radius}
                fill="none"
                stroke="url(#focusRingGradient)"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-[stroke-dashoffset] duration-300 ease-out"
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
              {isFocusLocked && (
                <div className="flex items-center gap-1.5 text-xs font-medium text-indigo-300 mb-2">
                  {activeTimer?.strictMode ? (
                    <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {activeTimer?.strictMode ? 'Strict Lock' : 'Locked'}
                  </span>
                </div>
              )}
              {isBreakActive && (
                <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-300 mb-2">
                  <Coffee className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {activeTimer?.breakKind === 'long'
                      ? 'Long Break'
                      : 'Short Break'}
                  </span>
                </div>
              )}

              <div className="text-5xl sm:text-6xl font-semibold tracking-tight text-white tabular-nums">
                {displayTime}
              </div>

              <div className="mt-3 text-xs text-slate-300 max-w-[210px] truncate">
                {activeTimer
                  ? activeTimer.subjectName
                    ? `${activeTimer.subjectName}${
                        activeTimer.taskTitle ? ` · ${activeTimer.taskTitle}` : ''
                      }`
                    : activeTimer.taskTitle || 'Uninterrupted Study Block'
                  : selectedSubject
                  ? `${selectedSubject.name}${
                      selectedTask?.title || customTopic.trim()
                        ? ` · ${selectedTask?.title || customTopic.trim()}`
                        : ''
                    }`
                  : selectedTask?.title || customTopic.trim() || 'Select duration & begin'}
              </div>
            </div>
          </div>

          <div className="w-full mt-6 pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
            {activeTimer ? (
              <>
                <div className="flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  <span>
                    Started {formatClockTime(activeTimer.startTimeMs)}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    Ends {formatClockTime(activeTimer.endTimeMs)}
                  </span>
                </div>
                {isBreakActive ? (
                  <button
                    type="button"
                    onClick={() => void onSkipBreak()}
                    className="text-xs font-medium text-slate-300 hover:text-white underline underline-offset-4"
                  >
                    End break early
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5 text-slate-300">
                    <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" aria-hidden="true" />
                    <span>Accurate background clock active</span>
                  </div>
                )}
              </>
            ) : (
              <>
                <span>Runs accurately in background &amp; across refreshes</span>
                <span className="tabular-nums">
                  {totalConfiguredMinutes > 0
                    ? `Estimated finish · ${formatClockTime(
                        Date.now() + totalConfiguredMinutes * 60 * 1000
                      )}`
                    : 'Set duration above 0m'}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Right Panel */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          {!activeTimer ? (
            <form
              onSubmit={handleStart}
              className="rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-6 flex flex-col gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    Configure Focus Session
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Start a locked focus block or take a quick rest break.
                  </p>
                </div>
              </div>

              {/* Direct Short / Long Break Quick Actions */}
              <div className="flex items-center gap-2 p-1 rounded-xl bg-white/[0.04] border border-white/10">
                <span className="flex-1 text-center py-1.5 px-2 rounded-lg bg-indigo-600/25 text-xs font-medium text-white border border-indigo-400/30 whitespace-nowrap">
                  Focus
                </span>
                <button
                  type="button"
                  onClick={() => void onStartBreak('short')}
                  className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-emerald-500/15 transition-colors whitespace-nowrap"
                >
                  <Coffee className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                  <span>Short ({timerSettings.shortBreakMinutes}m)</span>
                </button>
                <button
                  type="button"
                  onClick={() => void onStartBreak('long')}
                  className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-emerald-500/15 transition-colors whitespace-nowrap"
                >
                  <Coffee className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                  <span>Long ({timerSettings.longBreakMinutes}m)</span>
                </button>
              </div>

              {/* Study Templates Quick Strip */}
              {templates.length > 0 && (
                <div>
                  <span className="block text-xs font-medium text-slate-300 mb-1.5">
                    Study Templates
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {templates.slice(0, 5).map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          onApplyTemplate(tpl);
                          setValidationError(null);
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-indigo-500/15 hover:border-indigo-400/40 text-xs text-slate-200 transition-colors whitespace-nowrap shrink-0"
                      >
                        {tpl.name} · {formatMinutesReadable(tpl.focusMinutes)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Quick Duration Presets */}
              <div>
                <span className="block text-xs font-medium text-slate-300 mb-1.5">
                  Quick Presets
                </span>
                <div className="grid grid-cols-5 gap-2">
                  {DURATION_PRESETS.map((preset) => {
                    const isSelected =
                      hours === preset.hours && minutes === preset.minutes;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setHours(preset.hours);
                          setMinutes(preset.minutes);
                          setAppliedTemplateLabel(null);
                          setValidationError(null);
                        }}
                        className={`py-2 px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                          isSelected
                            ? 'bg-indigo-600 text-white border-indigo-400/60'
                            : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Hours & Minutes */}
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="timer-hours"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Hours (0–12)
                  </label>
                  <input
                    id="timer-hours"
                    type="number"
                    min={0}
                    max={12}
                    value={hours}
                    onChange={(e) => {
                      const val = Math.max(
                        0,
                        Math.min(12, parseInt(e.target.value || '0', 10) || 0)
                      );
                      setHours(val);
                      setAppliedTemplateLabel(null);
                      setValidationError(null);
                    }}
                    className="w-full rounded-lg border border-white/10 bg-[#06080f] px-3 py-2 text-sm font-medium text-white tabular-nums focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label
                    htmlFor="timer-minutes"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Minutes (0–59)
                  </label>
                  <input
                    id="timer-minutes"
                    type="number"
                    min={0}
                    max={59}
                    value={minutes}
                    onChange={(e) => {
                      const val = Math.max(
                        0,
                        Math.min(59, parseInt(e.target.value || '0', 10) || 0)
                      );
                      setMinutes(val);
                      setAppliedTemplateLabel(null);
                      setValidationError(null);
                    }}
                    className="w-full rounded-lg border border-white/10 bg-[#06080f] px-3 py-2 text-sm font-medium text-white tabular-nums focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Subject Selection */}
              <div>
                <label
                  htmlFor="timer-subject"
                  className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1.5"
                >
                  <BookOpen className="w-3.5 h-3.5 text-indigo-400" aria-hidden="true" />
                  <span>Subject</span>
                </label>
                <select
                  id="timer-subject"
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#06080f] px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                >
                  <option value="">General Study</option>
                  {subjects.map((subj) => (
                    <option key={subj.id} value={subj.id}>
                      {subj.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Linked Task / Topic */}
              <div className="space-y-2.5">
                <div>
                  <label
                    htmlFor="linked-task"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Linked Task (Optional)
                  </label>
                  <select
                    id="linked-task"
                    value={selectedTaskId}
                    onChange={(e) => setSelectedTaskId(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#06080f] px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">No specific task linked</option>
                    {pendingTasks.map((task) => (
                      <option key={task.id} value={task.id}>
                        {task.title} ({task.subject})
                      </option>
                    ))}
                  </select>
                </div>

                {!selectedTaskId && (
                  <div>
                    <label
                      htmlFor="custom-topic"
                      className="block text-xs font-medium text-slate-300 mb-1.5"
                    >
                      Or Study Topic Note
                    </label>
                    <input
                      id="custom-topic"
                      type="text"
                      maxLength={80}
                      placeholder="e.g., Chapter 4 problem set"
                      value={customTopic}
                      onChange={(e) => setCustomTopic(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-[#06080f] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                )}
              </div>

              {/* Strict Focus Mode Toggle */}
              <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 flex items-start justify-between gap-3">
                <label className="flex items-start gap-2.5 cursor-pointer flex-1">
                  <input
                    type="checkbox"
                    checked={useStrictForSession}
                    onChange={(e) => setUseStrictForSession(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-white/20 bg-[#06080f] accent-indigo-500"
                  />
                  <div>
                    <span className="block text-xs font-medium text-slate-100">
                      Strict Focus Mode
                    </span>
                    <span className="block text-[11px] text-slate-400">
                      Distraction guard &amp; supported Android protections (calls
                      &amp; emergency access allowed).
                    </span>
                  </div>
                </label>
                <button
                  type="button"
                  onClick={onOpenStrictSettings}
                  className="text-[11px] text-indigo-300 hover:text-indigo-200 whitespace-nowrap shrink-0 mt-0.5"
                >
                  Configure
                </button>
              </div>

              {validationError && (
                <p className="text-xs text-rose-400" role="alert">
                  {validationError}
                </p>
              )}

              <button
                type="submit"
                disabled={isStarting || totalConfiguredMinutes <= 0}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-5 py-3 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>
                  {isStarting
                    ? 'Locking Session...'
                    : `Start Locked Session (${formatMinutesReadable(
                        totalConfiguredMinutes
                      )})`}
                </span>
              </button>

              <p className="text-[11px] text-slate-400 leading-relaxed">
                Commitment lock: pause, stop, cancel, and reset controls are
                disabled during an active focus block until completion.
              </p>
            </form>
          ) : isBreakActive ? (
            <div className="rounded-2xl border border-emerald-500/25 bg-[#0b0e17]/82 backdrop-blur-xl p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <Coffee className="w-5 h-5 text-emerald-400 shrink-0" aria-hidden="true" />
                <h2 className="text-base font-semibold text-white">
                  {activeTimer.breakKind === 'long'
                    ? 'Long Rest Break Active'
                    : 'Short Rest Break Active'}
                </h2>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">
                Focus restrictions (Screen Pinning, Back button lock, and DND
                suppression) are temporarily released for your{' '}
                {formatMinutesReadable(activeTimer.durationMinutes)} break.
              </p>
              {strictFocus.autoResumeAfterBreak &&
                activeTimer.resumeAfterBreakContext && (
                  <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/20 p-3 text-xs text-emerald-100/90 leading-relaxed">
                    Strict Focus Lock will automatically resume for{' '}
                    <span className="font-semibold">
                      {formatMinutesReadable(
                        activeTimer.resumeAfterBreakContext.durationMinutes
                      )}
                    </span>{' '}
                    when this break ends.
                  </div>
                )}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void onSkipBreak(true)}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white transition-colors"
                >
                  {strictFocus.autoResumeAfterBreak &&
                  activeTimer.resumeAfterBreakContext
                    ? 'End Break & Resume Strict Focus'
                    : 'End Break Early'}
                </button>
                {strictFocus.autoResumeAfterBreak &&
                  activeTimer.resumeAfterBreakContext && (
                    <button
                      type="button"
                      onClick={() => void onSkipBreak(false)}
                      className="px-3.5 py-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-300 hover:text-white transition-colors"
                    >
                      Cancel Break
                    </button>
                  )}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-indigo-500/25 bg-[#0b0e17]/82 backdrop-blur-xl p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                {activeTimer.strictMode ? (
                  <Shield className="w-5 h-5 text-indigo-400 shrink-0" aria-hidden="true" />
                ) : (
                  <Lock className="w-5 h-5 text-indigo-400 shrink-0" aria-hidden="true" />
                )}
                <h2 className="text-base font-semibold text-white">
                  {activeTimer.strictMode
                    ? 'Strict Focus Mode Active'
                    : 'Focus Lock Active'}
                </h2>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">
                Your {formatMinutesReadable(activeTimer.durationMinutes)} study
                block is committed until completion. Back exits are guarded
                and background time tracks cleanly via system timestamps.
              </p>

              {/* Honest Device / OS Lock Status */}
              {activeTimer.strictMode && (
                <div
                  className={`rounded-xl border p-3.5 text-xs space-y-1.5 leading-relaxed ${
                    lockStatus.isOsNavigationLocked
                      ? 'border-emerald-500/30 bg-emerald-950/20 text-emerald-100'
                      : 'border-amber-500/30 bg-amber-950/20 text-amber-100'
                  }`}
                >
                  <div className="font-semibold flex items-center gap-2">
                    {lockStatus.isOsNavigationLocked ? (
                      <ShieldCheck
                        className="w-4 h-4 text-emerald-400 shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <AlertTriangle
                        className="w-4 h-4 text-amber-400 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span>{lockStatus.headline}</span>
                  </div>
                  <p className="text-[11px] opacity-90">
                    {lockStatus.explanation}
                  </p>
                </div>
              )}

              <div className="pt-3 border-t border-white/10 grid grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-slate-400 block">Subject</span>
                  <span className="text-slate-100 font-medium mt-0.5 block truncate">
                    {activeTimer.subjectName || 'General Study'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Completion Time</span>
                  <span className="text-slate-100 font-medium tabular-nums mt-0.5 block">
                    {formatClockTime(activeTimer.endTimeMs)}
                  </span>
                </div>
              </div>

              {activeTimer.strictMode && (
                <div className="pt-3 border-t border-white/10 space-y-2.5 text-xs">
                  <div className="text-slate-300 flex items-center justify-between">
                    <span>Incoming Calls &amp; Emergency</span>
                    <span className="text-emerald-300 font-medium">
                      {strictFocus.allowIncomingCalls
                        ? 'Always Allowed'
                        : 'Emergency Only'}
                    </span>
                  </div>

                  {isNativeAndroid && !capabilities.isLockTaskActive && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleRequestPinning}
                        className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg border border-sky-400/35 bg-sky-500/15 hover:bg-sky-500/25 px-3.5 py-2 text-xs font-medium text-sky-100 transition-colors"
                      >
                        <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Activate Lock Task / Pinning</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openNativePermissionSettings('app-pinning')}
                        className="px-3 py-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs text-slate-200 transition-colors"
                      >
                        Security Settings
                      </button>
                    </div>
                  )}

                  {pinningFeedback && (
                    <p className="text-[11px] text-sky-300">{pinningFeedback}</p>
                  )}

                  {strictFocus.allowEmergencyAccess && (
                    <button
                      type="button"
                      onClick={handleTriggerEmergency}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-400/30 bg-emerald-950/35 hover:bg-emerald-900/45 px-3.5 py-2 text-xs font-medium text-emerald-200 transition-colors"
                    >
                      <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Emergency Call / Dialer Access</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Ambient Soundscape Deck */}
          <div className="rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Ambient Study Soundscapes
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Synthesized locally in your browser
                </p>
              </div>
              {activeSound ? (
                <Volume2 className="w-4 h-4 text-indigo-400" aria-hidden="true" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-500" aria-hidden="true" />
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {AMBIENT_TRACKS.map((track) => {
                const isPlaying = activeSound === track.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => onToggleSound(track.id)}
                    aria-pressed={isPlaying}
                    className={`text-left rounded-xl border px-3 py-2.5 transition-colors ${
                      isPlaying
                        ? 'border-indigo-400/60 bg-indigo-500/15 text-white'
                        : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07] hover:text-white'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">
                      {track.label}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">
                      {isPlaying ? 'Playing · Mute' : track.description}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3 pt-1">
              <label
                htmlFor="timer-sound-volume"
                className="text-xs text-slate-400 whitespace-nowrap shrink-0"
              >
                Volume
              </label>
              <input
                id="timer-sound-volume"
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={soundVolume}
                onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
                className="w-full accent-indigo-500 h-1.5 bg-white/10 rounded-lg cursor-pointer"
              />
              <span className="text-xs text-slate-300 tabular-nums w-9 text-right">
                {Math.round(soundVolume * 100)}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Emergency Access Modal for Web/PWA browsers */}
      {showEmergencyModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="emergency-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-2xl border border-emerald-400/30 bg-[#0b0e17] p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-emerald-300 font-semibold text-sm">
                <PhoneCall className="w-4 h-4" aria-hidden="true" />
                <h2 id="emergency-modal-title">Emergency Access</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowEmergencyModal(false)}
                aria-label="Close emergency dialog"
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Your focus timer continues running safely in the background while
              you make an urgent or emergency phone call.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <a
                href="tel:112"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-2.5 text-xs font-semibold text-white transition-colors"
              >
                Call 112
              </a>
              <a
                href="tel:911"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-950/40 hover:bg-emerald-900/50 px-3 py-2.5 text-xs font-semibold text-emerald-100 transition-colors"
              >
                Call 911
              </a>
            </div>
            <a
              href="tel:"
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 px-4 py-2 text-xs font-medium text-slate-200 transition-colors"
            >
              Open Device Phone Dialer
            </a>
          </div>
        </div>
      )}
    </div>
  );
};
