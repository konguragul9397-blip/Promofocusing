import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APP_NAME } from '../constants/appInfo';
import { DEFAULT_SUBJECTS, DEFAULT_TEMPLATES } from '../data/defaults';
import { MOTIVATIONAL_QUOTES } from '../data/quotes';
import { DEFAULT_THEME_CUSTOMIZATION } from '../data/themes';
import { ambientAudio } from '../services/ambientAudio';
import {
  releaseNativeRestrictionsForBreak,
  startNativeFocusLock,
  stopNativeFocusLock,
} from '../services/androidBridge';
import { buildDiagnosticsSummary } from '../services/feedbackDiagnostics';
import { DEFAULT_PREFERENCES, studyRepository } from '../services/storage';
import {
  ActiveTimerState,
  AmbientSoundId,
  FeedbackCategory,
  FeedbackEntry,
  FocusSessionRecord,
  StrictFocusPreferences,
  StudySubject,
  StudyTask,
  StudyTemplate,
  TaskPriority,
  ThemeCustomization,
  TimerPreferences,
  UserPreferences,
} from '../types/study';
import { computeSummaryStats, toLocalDateKey } from '../utils/analytics';

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export interface PendingTimerDraft {
  hours: number;
  minutes: number;
  breakMinutes?: number;
  taskId?: string;
  taskTitle?: string;
  subjectId?: string;
  subjectName?: string;
  templateName?: string;
}

export function usePromoFocusStore() {
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [sessions, setSessions] = useState<FocusSessionRecord[]>([]);
  const [subjects, setSubjects] = useState<StudySubject[]>(DEFAULT_SUBJECTS);
  const [templates, setTemplates] = useState<StudyTemplate[]>(DEFAULT_TEMPLATES);
  const [activeTimer, setActiveTimer] = useState<ActiveTimerState | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [feedbackEntries, setFeedbackEntries] = useState<FeedbackEntry[]>([]);
  const [remainingMs, setRemainingMs] = useState<number>(0);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [recentlyCompleted, setRecentlyCompleted] =
    useState<FocusSessionRecord | null>(null);
  const [breakCompletedNotice, setBreakCompletedNotice] = useState<boolean>(false);
  const [strictDepartureAlert, setStrictDepartureAlert] = useState<boolean>(false);

  const [timerDraft, setTimerDraft] = useState<PendingTimerDraft | null>(null);
  const [activeSound, setActiveSound] = useState<AmbientSoundId | null>(null);

  const finalizingIdsRef = useRef<Set<string>>(new Set());
  const activeTimerRef = useRef<ActiveTimerState | null>(null);
  activeTimerRef.current = activeTimer;

  const sendBackgroundNotification = useCallback(
    (title: string, body: string, enabled: boolean) => {
      if (
        !enabled ||
        typeof window === 'undefined' ||
        typeof Notification === 'undefined' ||
        Notification.permission !== 'granted'
      ) {
        return;
      }
      try {
        new Notification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: 'promofocus-timer-complete',
        });
      } catch {
        // Ignore on platforms where Notification constructor requires SW registration
      }
    },
    []
  );

  const startBreakInternal = useCallback(
    async (
      minutes: number,
      kind: 'short' | 'long',
      resumeContext?: ActiveTimerState['resumeAfterBreakContext']
    ) => {
      const startTimeMs = Date.now();
      const safeMin = Math.max(1, Math.min(90, Math.round(minutes)));
      const endTimeMs = startTimeMs + safeMin * 60 * 1000;
      const breakLabel = kind === 'long' ? 'Long Rest Break' : 'Short Rest Break';
      const breakTimer: ActiveTimerState = {
        sessionId: generateId('break'),
        mode: 'break',
        breakKind: kind,
        startTimeMs,
        endTimeMs,
        durationMinutes: safeMin,
        taskTitle: breakLabel,
        resumeAfterBreakContext: resumeContext,
      };

      // Temporarily release focus restrictions (Lock Task, Back guard, DND, fullscreen) during break
      releaseNativeRestrictionsForBreak(endTimeMs, breakLabel);
      if (typeof document !== 'undefined' && document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {});
      }

      await studyRepository.saveActiveTimer(breakTimer);
      setActiveTimer(breakTimer);
      setRemainingMs(endTimeMs - startTimeMs);
      setStrictDepartureAlert(false);
    },
    []
  );

  const finalizeTimer = useCallback(
    async (
      timer: ActiveTimerState,
      playChime: boolean,
      currentPrefs: UserPreferences,
      todaySessionsCount: number
    ) => {
      if (finalizingIdsRef.current.has(timer.sessionId)) {
        return;
      }
      finalizingIdsRef.current.add(timer.sessionId);

      if (timer.mode === 'break') {
        const resumeCtx = timer.resumeAfterBreakContext;
        const now = Date.now();
        const shouldAutoResume =
          currentPrefs.strictFocus.autoResumeAfterBreak &&
          Boolean(resumeCtx) &&
          (playChime ||
            (resumeCtx &&
              now < timer.endTimeMs + resumeCtx.durationMinutes * 60 * 1000));

        if (shouldAutoResume && resumeCtx) {
          const resumedStart = playChime ? now : timer.endTimeMs;
          const resumedEnd = resumedStart + resumeCtx.durationMinutes * 60 * 1000;
          const resumedFocus: ActiveTimerState = {
            sessionId: generateId('session'),
            mode: 'focus',
            startTimeMs: resumedStart,
            endTimeMs: resumedEnd,
            durationMinutes: resumeCtx.durationMinutes,
            taskId: resumeCtx.taskId,
            taskTitle: resumeCtx.taskTitle,
            subjectId: resumeCtx.subjectId,
            subjectName: resumeCtx.subjectName,
            strictMode: true,
            distractionCount: 0,
          };

          try {
            await studyRepository.saveActiveTimer(resumedFocus);
            setActiveTimer(resumedFocus);
            setRemainingMs(Math.max(0, resumedEnd - now));
            setBreakCompletedNotice(true);
            setStrictDepartureAlert(false);

            startNativeFocusLock(
              resumedFocus.sessionId,
              resumedEnd,
              resumedFocus.subjectName || 'Focus Session',
              currentPrefs.strictFocus
            );

            if (
              currentPrefs.strictFocus.fullscreenLock &&
              typeof document !== 'undefined' &&
              document.documentElement.requestFullscreen &&
              !document.fullscreenElement
            ) {
              void document.documentElement.requestFullscreen().catch(() => {});
            }

            if (playChime && currentPrefs.timerSettings.completionChimeEnabled) {
              ambientAudio.playCompletionChime();
            }
            if (playChime) {
              sendBackgroundNotification(
                `${APP_NAME} — Break Complete`,
                'Strict Focus restrictions have automatically resumed.',
                currentPrefs.strictFocus.backgroundNotifications
              );
            }
          } catch {
            finalizingIdsRef.current.delete(timer.sessionId);
          }
          return;
        }

        stopNativeFocusLock();
        try {
          await studyRepository.saveActiveTimer(null);
          setActiveTimer(null);
          setRemainingMs(0);
          setBreakCompletedNotice(true);
          if (playChime && currentPrefs.timerSettings.completionChimeEnabled) {
            ambientAudio.playCompletionChime();
          }
          if (playChime) {
            sendBackgroundNotification(
              `${APP_NAME} — Break Complete`,
              'Your rest break has finished. Ready for your next focus session.',
              currentPrefs.strictFocus.backgroundNotifications
            );
          }
        } catch {
          finalizingIdsRef.current.delete(timer.sessionId);
        }
        return;
      }

      stopNativeFocusLock();

      const completedRecord: FocusSessionRecord = {
        id: timer.sessionId,
        startTimeMs: timer.startTimeMs,
        endTimeMs: timer.endTimeMs,
        durationMinutes: timer.durationMinutes,
        dateKey: toLocalDateKey(timer.endTimeMs),
        taskId: timer.taskId,
        taskTitle: timer.taskTitle,
        subjectId: timer.subjectId,
        subjectName: timer.subjectName,
        strictMode: timer.strictMode,
        distractionCount: timer.distractionCount,
      };

      try {
        await studyRepository.saveActiveTimer(null);
        const updatedSessions =
          await studyRepository.recordCompletedSession(completedRecord);
        setActiveTimer(null);
        setRemainingMs(0);
        setSessions(updatedSessions);
        setRecentlyCompleted(completedRecord);
        setBreakCompletedNotice(false);
        setStrictDepartureAlert(false);
        setStorageError(null);

        if (playChime && currentPrefs.timerSettings.completionChimeEnabled) {
          ambientAudio.playCompletionChime();
        }
        if (playChime) {
          const subj = completedRecord.subjectName || 'Focus session';
          sendBackgroundNotification(
            `${APP_NAME} — Focus Complete`,
            `${subj} (${completedRecord.durationMinutes} min) completed and logged.`,
            currentPrefs.strictFocus.backgroundNotifications
          );
        }

        if (playChime && currentPrefs.timerSettings.autoStartBreak) {
          const nextCompletedCount = todaySessionsCount + 1;
          const every = Math.max(
            2,
            currentPrefs.timerSettings.sessionsBeforeLongBreak
          );
          const isLong = nextCompletedCount % every === 0;
          const breakMins = isLong
            ? currentPrefs.timerSettings.longBreakMinutes
            : currentPrefs.timerSettings.shortBreakMinutes;
          await startBreakInternal(breakMins, isLong ? 'long' : 'short', {
            durationMinutes: timer.durationMinutes,
            taskId: timer.taskId,
            taskTitle: timer.taskTitle,
            subjectId: timer.subjectId,
            subjectName: timer.subjectName,
            strictMode: Boolean(timer.strictMode ?? currentPrefs.strictFocus.enabled),
          });
        }
      } catch (err) {
        finalizingIdsRef.current.delete(timer.sessionId);
        setStorageError(
          err instanceof Error
            ? err.message
            : 'Failed to save your completed focus session.'
        );
      }
    },
    [sendBackgroundNotification, startBreakInternal]
  );

  // Hydrate initial state while preserving all existing v2 data
  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      try {
        const [snapshot, savedFeedback] = await Promise.all([
          studyRepository.loadSnapshot(),
          studyRepository.loadFeedbackEntries(),
        ]);
        if (cancelled) return;

        setTasks(snapshot.tasks);
        setSessions(snapshot.sessions);
        setSubjects(snapshot.subjects);
        setTemplates(snapshot.templates);
        setPreferences(snapshot.preferences);
        setFeedbackEntries(savedFeedback);

        if (snapshot.activeTimer) {
          const now = Date.now();
          if (now >= snapshot.activeTimer.endTimeMs) {
            const todayKey = toLocalDateKey(now);
            const todayCount = snapshot.sessions.filter(
              (s) => s.dateKey === todayKey
            ).length;
            await finalizeTimer(
              snapshot.activeTimer,
              false,
              snapshot.preferences,
              todayCount
            );
          } else {
            setActiveTimer(snapshot.activeTimer);
            setRemainingMs(Math.max(0, snapshot.activeTimer.endTimeMs - now));
            if (snapshot.activeTimer.mode === 'break') {
              releaseNativeRestrictionsForBreak(
                snapshot.activeTimer.endTimeMs,
                snapshot.activeTimer.taskTitle || 'Rest Break'
              );
            } else if (snapshot.activeTimer.strictMode) {
              startNativeFocusLock(
                snapshot.activeTimer.sessionId,
                snapshot.activeTimer.endTimeMs,
                snapshot.activeTimer.subjectName || 'Focus Session',
                snapshot.preferences.strictFocus
              );
            }
          }
        }
        setStorageError(null);
      } catch (err) {
        if (!cancelled) {
          setStorageError(
            err instanceof Error
              ? err.message
              : 'Could not load saved study data.'
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [finalizeTimer]);

  const todaySessionCount = useMemo(() => {
    const todayKey = toLocalDateKey(Date.now());
    return sessions.filter((s) => s.dateKey === todayKey).length;
  }, [sessions]);

  // Timestamp-driven countdown loop + instant background/sleep/resume reconciliation
  useEffect(() => {
    if (!activeTimer) {
      setRemainingMs(0);
      return;
    }

    const syncClock = () => {
      const left = Math.max(0, activeTimer.endTimeMs - Date.now());
      setRemainingMs(left);
      if (left <= 0) {
        void finalizeTimer(activeTimer, true, preferences, todaySessionCount);
      }
    };

    syncClock();
    const intervalId = window.setInterval(syncClock, 250);
    const handleResume = () => {
      if (document.visibilityState === 'visible') {
        syncClock();
      }
    };

    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('focus', syncClock);
    window.addEventListener('pageshow', syncClock);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('focus', syncClock);
      window.removeEventListener('pageshow', syncClock);
    };
  }, [activeTimer, finalizeTimer, preferences, todaySessionCount]);

  // Strict Focus Mode: Screen Wake Lock + Tab/App departure monitor + reload protection
  useEffect(() => {
    if (
      !activeTimer ||
      activeTimer.mode === 'break' ||
      !activeTimer.strictMode
    ) {
      return;
    }

    let wakeLockSentinel: { release: () => Promise<void> } | null = null;
    const requestWakeLock = async () => {
      if (
        !preferences.strictFocus.wakeLockEnabled ||
        typeof navigator === 'undefined' ||
        !('wakeLock' in navigator)
      ) {
        return;
      }
      try {
        const navWithWakeLock = navigator as unknown as {
          wakeLock: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
        };
        wakeLockSentinel = await navWithWakeLock.wakeLock.request('screen');
      } catch {
        // Ignore when browser denies wake lock (e.g., low battery)
      }
    };

    void requestWakeLock();

    const handleVisibilityDeparture = () => {
      if (!preferences.strictFocus.distractionGuard) return;
      const current = activeTimerRef.current;
      if (!current || current.mode === 'break' || !current.strictMode) return;

      if (document.visibilityState === 'hidden') {
        const nextTimer: ActiveTimerState = {
          ...current,
          distractionCount: (current.distractionCount ?? 0) + 1,
        };
        setActiveTimer(nextTimer);
        void studyRepository.saveActiveTimer(nextTimer).catch(() => {});
        setStrictDepartureAlert(true);
      } else if (document.visibilityState === 'visible') {
        void requestWakeLock();
      }
    };

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };

    // Guard browser / Android PWA gesture Back button against accidental exit while focused
    let backGuardActive = false;
    try {
      window.history.pushState(
        { promofocusLockGuard: activeTimer.sessionId },
        '',
        window.location.href
      );
      backGuardActive = true;
    } catch {
      backGuardActive = false;
    }

    const handlePopState = () => {
      const current = activeTimerRef.current;
      if (!current || current.mode === 'break' || !current.strictMode) return;
      try {
        window.history.pushState(
          { promofocusLockGuard: current.sessionId },
          '',
          window.location.href
        );
      } catch {
        // Ignore
      }
      setStrictDepartureAlert(true);
    };

    document.addEventListener('visibilitychange', handleVisibilityDeparture);
    window.addEventListener('beforeunload', handleBeforeUnload);
    if (backGuardActive) {
      window.addEventListener('popstate', handlePopState);
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityDeparture);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      if (backGuardActive) {
        window.removeEventListener('popstate', handlePopState);
      }
      if (wakeLockSentinel) {
        void wakeLockSentinel.release().catch(() => {});
      }
    };
  }, [
    activeTimer?.sessionId,
    activeTimer?.mode,
    activeTimer?.strictMode,
    preferences.strictFocus.wakeLockEnabled,
    preferences.strictFocus.distractionGuard,
  ]);

  // Document title reflects locked focus or break countdown
  useEffect(() => {
    if (!activeTimer) {
      document.title = `${APP_NAME} — Deep Study & Focus Workspace`;
      return;
    }
    const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    const formatted =
      hrs > 0
        ? `${String(hrs).padStart(2, '0')}:${String(mins).padStart(
            2,
            '0'
          )}:${String(secs).padStart(2, '0')}`
        : `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    const label =
      activeTimer.mode === 'break'
        ? activeTimer.breakKind === 'long'
          ? 'Long Break'
          : 'Short Break'
        : activeTimer.strictMode
        ? 'Strict Focus'
        : 'Locked Focus';
    document.title = `${formatted} · ${label} — ${APP_NAME}`;
  }, [activeTimer, remainingMs]);

  const startFocusSession = useCallback(
    async (
      hours: number,
      minutes: number,
      options?: {
        taskId?: string;
        taskTitle?: string;
        subjectId?: string;
        subjectName?: string;
        strictMode?: boolean;
      }
    ): Promise<boolean> => {
      if (activeTimer) {
        return false;
      }

      const safeHours = Math.max(0, Math.min(12, Math.floor(hours)));
      const safeMinutes = Math.max(0, Math.min(59, Math.floor(minutes)));
      const totalMinutes = safeHours * 60 + safeMinutes;

      if (totalMinutes <= 0) {
        setStorageError('Please choose a study duration of at least 1 minute.');
        return false;
      }

      const useStrictMode =
        options?.strictMode ?? preferences.strictFocus.enabled;

      const startTimeMs = Date.now();
      const endTimeMs = startTimeMs + totalMinutes * 60 * 1000;
      const newTimer: ActiveTimerState = {
        sessionId: generateId('session'),
        mode: 'focus',
        startTimeMs,
        endTimeMs,
        durationMinutes: totalMinutes,
        taskId: options?.taskId,
        taskTitle: options?.taskTitle?.trim() || undefined,
        subjectId: options?.subjectId,
        subjectName: options?.subjectName?.trim() || undefined,
        strictMode: useStrictMode,
        distractionCount: 0,
      };

      const nextPrefs: UserPreferences = {
        ...preferences,
        lastDurationHours: safeHours,
        lastDurationMinutes: safeMinutes,
      };

      try {
        await studyRepository.saveActiveTimer(newTimer);
        await studyRepository.savePreferences(nextPrefs);
        setActiveTimer(newTimer);
        setRemainingMs(endTimeMs - startTimeMs);
        setPreferences(nextPrefs);
        setRecentlyCompleted(null);
        setBreakCompletedNotice(false);
        setStrictDepartureAlert(false);
        setTimerDraft(null);
        setStorageError(null);

        if (useStrictMode) {
          startNativeFocusLock(
            newTimer.sessionId,
            endTimeMs,
            newTimer.subjectName || 'Focus Session',
            preferences.strictFocus
          );
          if (
            preferences.strictFocus.fullscreenLock &&
            typeof document !== 'undefined' &&
            document.documentElement.requestFullscreen &&
            !document.fullscreenElement
          ) {
            void document.documentElement.requestFullscreen().catch(() => {
              // Ignore fullscreen permission rejections cleanly
            });
          }
        }
        return true;
      } catch (err) {
        setStorageError(
          err instanceof Error ? err.message : 'Unable to start focus session.'
        );
        return false;
      }
    },
    [activeTimer, preferences]
  );

  const startBreakSession = useCallback(
    async (kind: 'short' | 'long') => {
      if (activeTimer) return;
      const mins =
        kind === 'long'
          ? preferences.timerSettings.longBreakMinutes
          : preferences.timerSettings.shortBreakMinutes;

      const defaultFocusTotal = Math.max(
        1,
        preferences.timerSettings.defaultFocusHours * 60 +
          preferences.timerSettings.defaultFocusMinutes
      );

      const resumeContext: ActiveTimerState['resumeAfterBreakContext'] = recentlyCompleted
        ? {
            durationMinutes: recentlyCompleted.durationMinutes,
            taskId: recentlyCompleted.taskId,
            taskTitle: recentlyCompleted.taskTitle,
            subjectId: recentlyCompleted.subjectId,
            subjectName: recentlyCompleted.subjectName,
            strictMode: true,
          }
        : {
            durationMinutes: defaultFocusTotal,
            strictMode: true,
          };

      await startBreakInternal(mins, kind, resumeContext);
      setRecentlyCompleted(null);
      setBreakCompletedNotice(false);
    },
    [
      activeTimer,
      preferences.timerSettings,
      recentlyCompleted,
      startBreakInternal,
    ]
  );

  const skipBreakSession = useCallback(
    async (resumeFocus = true) => {
      if (!activeTimer || activeTimer.mode !== 'break') return;
      const resumeCtx = activeTimer.resumeAfterBreakContext;

      if (
        resumeFocus &&
        preferences.strictFocus.autoResumeAfterBreak &&
        resumeCtx
      ) {
        const now = Date.now();
        const endTimeMs = now + resumeCtx.durationMinutes * 60 * 1000;
        const resumedFocus: ActiveTimerState = {
          sessionId: generateId('session'),
          mode: 'focus',
          startTimeMs: now,
          endTimeMs,
          durationMinutes: resumeCtx.durationMinutes,
          taskId: resumeCtx.taskId,
          taskTitle: resumeCtx.taskTitle,
          subjectId: resumeCtx.subjectId,
          subjectName: resumeCtx.subjectName,
          strictMode: true,
          distractionCount: 0,
        };
        await studyRepository.saveActiveTimer(resumedFocus);
        setActiveTimer(resumedFocus);
        setRemainingMs(endTimeMs - now);
        setBreakCompletedNotice(false);
        setStrictDepartureAlert(false);

        startNativeFocusLock(
          resumedFocus.sessionId,
          endTimeMs,
          resumedFocus.subjectName || 'Focus Session',
          preferences.strictFocus
        );
        if (
          preferences.strictFocus.fullscreenLock &&
          typeof document !== 'undefined' &&
          document.documentElement.requestFullscreen &&
          !document.fullscreenElement
        ) {
          void document.documentElement.requestFullscreen().catch(() => {});
        }
        return;
      }

      stopNativeFocusLock();
      await studyRepository.saveActiveTimer(null);
      setActiveTimer(null);
      setRemainingMs(0);
    },
    [activeTimer, preferences.strictFocus]
  );

  const dismissCompletionBanner = useCallback(() => {
    setRecentlyCompleted(null);
    setBreakCompletedNotice(false);
  }, []);

  const dismissStrictDepartureAlert = useCallback(() => {
    setStrictDepartureAlert(false);
  }, []);

  // Task operations
  const createTask = useCallback(
    async (input: {
      title: string;
      subject: string;
      subjectId?: string;
      estimatedMinutes: number;
      priority: TaskPriority;
    }) => {
      const trimmed = input.title.trim();
      if (!trimmed) return;

      const newTask: StudyTask = {
        id: generateId('task'),
        title: trimmed,
        subject: input.subject.trim() || 'General Study',
        subjectId: input.subjectId,
        estimatedMinutes: Math.max(5, Math.min(480, input.estimatedMinutes || 25)),
        priority: input.priority,
        status: 'pending',
        createdAt: Date.now(),
      };

      const updated = [newTask, ...tasks];
      try {
        await studyRepository.saveTasks(updated);
        setTasks(updated);
        setStorageError(null);
      } catch (err) {
        setStorageError(
          err instanceof Error ? err.message : 'Failed to create task.'
        );
      }
    },
    [tasks]
  );

  const updateTask = useCallback(
    async (
      taskId: string,
      patch: Partial<
        Pick<
          StudyTask,
          'title' | 'subject' | 'subjectId' | 'estimatedMinutes' | 'priority'
        >
      >
    ) => {
      const updated = tasks.map((task) => {
        if (task.id !== taskId) return task;
        return {
          ...task,
          title:
            patch.title !== undefined
              ? patch.title.trim() || task.title
              : task.title,
          subject:
            patch.subject !== undefined
              ? patch.subject.trim() || 'General Study'
              : task.subject,
          subjectId:
            patch.subjectId !== undefined ? patch.subjectId : task.subjectId,
          estimatedMinutes:
            patch.estimatedMinutes !== undefined
              ? Math.max(5, Math.min(480, patch.estimatedMinutes))
              : task.estimatedMinutes,
          priority: patch.priority ?? task.priority,
        };
      });

      try {
        await studyRepository.saveTasks(updated);
        setTasks(updated);
        setStorageError(null);
      } catch (err) {
        setStorageError(
          err instanceof Error ? err.message : 'Failed to update task.'
        );
      }
    },
    [tasks]
  );

  const toggleTaskStatus = useCallback(
    async (taskId: string) => {
      const updated = tasks.map((task) => {
        if (task.id !== taskId) return task;
        const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
        return {
          ...task,
          status: nextStatus,
          completedAt: nextStatus === 'completed' ? Date.now() : undefined,
        } satisfies StudyTask;
      });

      try {
        await studyRepository.saveTasks(updated);
        setTasks(updated);
        setStorageError(null);
      } catch (err) {
        setStorageError(
          err instanceof Error ? err.message : 'Failed to update task status.'
        );
      }
    },
    [tasks]
  );

  const deleteTask = useCallback(
    async (taskId: string) => {
      const updated = tasks.filter((task) => task.id !== taskId);
      try {
        await studyRepository.saveTasks(updated);
        setTasks(updated);
        setStorageError(null);
      } catch (err) {
        setStorageError(
          err instanceof Error ? err.message : 'Failed to delete task.'
        );
      }
    },
    [tasks]
  );

  // Subject CRUD
  const createSubject = useCallback(
    async (name: string, color: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const newSubj: StudySubject = {
        id: generateId('subj'),
        name: trimmed,
        color,
        createdAt: Date.now(),
      };
      const updated = [...subjects, newSubj];
      try {
        await studyRepository.saveSubjects(updated);
        setSubjects(updated);
        setStorageError(null);
      } catch (err) {
        setStorageError(
          err instanceof Error ? err.message : 'Failed to add subject.'
        );
      }
    },
    [subjects]
  );

  const updateSubject = useCallback(
    async (subjectId: string, name: string, color: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const updated = subjects.map((s) =>
        s.id === subjectId ? { ...s, name: trimmed, color } : s
      );
      try {
        await studyRepository.saveSubjects(updated);
        setSubjects(updated);
        setStorageError(null);
      } catch (err) {
        setStorageError(
          err instanceof Error ? err.message : 'Failed to update subject.'
        );
      }
    },
    [subjects]
  );

  const deleteSubject = useCallback(
    async (subjectId: string) => {
      const updated = subjects.filter((s) => s.id !== subjectId);
      try {
        await studyRepository.saveSubjects(updated);
        setSubjects(updated);
        setStorageError(null);
      } catch (err) {
        setStorageError(
          err instanceof Error ? err.message : 'Failed to delete subject.'
        );
      }
    },
    [subjects]
  );

  // Study Template CRUD & Application
  const createTemplate = useCallback(
    async (input: {
      name: string;
      description: string;
      focusMinutes: number;
      breakMinutes: number;
      subjectId?: string;
      subjectName?: string;
      defaultTaskTitle?: string;
    }) => {
      const trimmed = input.name.trim();
      if (!trimmed) return;
      const newTpl: StudyTemplate = {
        id: generateId('tpl'),
        name: trimmed,
        description: input.description.trim() || 'Custom focus routine',
        focusMinutes: Math.max(1, Math.min(720, Math.round(input.focusMinutes))),
        breakMinutes: Math.max(1, Math.min(90, Math.round(input.breakMinutes))),
        subjectId: input.subjectId || undefined,
        subjectName: input.subjectName?.trim() || undefined,
        defaultTaskTitle: input.defaultTaskTitle?.trim() || undefined,
        createdAt: Date.now(),
      };
      const updated = [newTpl, ...templates];
      try {
        await studyRepository.saveTemplates(updated);
        setTemplates(updated);
        setStorageError(null);
      } catch (err) {
        setStorageError(
          err instanceof Error ? err.message : 'Failed to save study template.'
        );
      }
    },
    [templates]
  );

  const updateTemplate = useCallback(
    async (
      templateId: string,
      patch: Partial<Omit<StudyTemplate, 'id' | 'createdAt'>>
    ) => {
      const updated = templates.map((tpl) => {
        if (tpl.id !== templateId) return tpl;
        return {
          ...tpl,
          ...patch,
          name:
            patch.name !== undefined ? patch.name.trim() || tpl.name : tpl.name,
          focusMinutes:
            patch.focusMinutes !== undefined
              ? Math.max(1, Math.min(720, Math.round(patch.focusMinutes)))
              : tpl.focusMinutes,
          breakMinutes:
            patch.breakMinutes !== undefined
              ? Math.max(1, Math.min(90, Math.round(patch.breakMinutes)))
              : tpl.breakMinutes,
        };
      });
      try {
        await studyRepository.saveTemplates(updated);
        setTemplates(updated);
        setStorageError(null);
      } catch (err) {
        setStorageError(
          err instanceof Error ? err.message : 'Failed to update template.'
        );
      }
    },
    [templates]
  );

  const deleteTemplate = useCallback(
    async (templateId: string) => {
      const updated = templates.filter((tpl) => tpl.id !== templateId);
      try {
        await studyRepository.saveTemplates(updated);
        setTemplates(updated);
        setStorageError(null);
      } catch (err) {
        setStorageError(
          err instanceof Error ? err.message : 'Failed to delete template.'
        );
      }
    },
    [templates]
  );

  const applyTemplateToDraft = useCallback((template: StudyTemplate) => {
    const hours = Math.floor(template.focusMinutes / 60);
    const minutes = template.focusMinutes % 60;
    setTimerDraft({
      hours,
      minutes,
      breakMinutes: template.breakMinutes,
      subjectId: template.subjectId,
      subjectName: template.subjectName,
      taskTitle: template.defaultTaskTitle,
      templateName: template.name,
    });
  }, []);

  const applyTaskToDraft = useCallback(
    (task: StudyTask) => {
      const matchedSubject = subjects.find(
        (s) =>
          s.id === task.subjectId ||
          s.name.toLowerCase() === task.subject.toLowerCase()
      );
      setTimerDraft({
        hours: Math.floor(task.estimatedMinutes / 60),
        minutes: task.estimatedMinutes % 60,
        taskId: task.id,
        taskTitle: task.title,
        subjectId: matchedSubject?.id,
        subjectName: matchedSubject?.name || task.subject,
      });
    },
    [subjects]
  );

  // Preferences, Goal, Timer Settings, Strict Focus, Theme
  const updateDailyGoal = useCallback(
    async (minutes: number) => {
      const clamped = Math.max(15, Math.min(720, Math.round(minutes)));
      const next = { ...preferences, dailyGoalMinutes: clamped };
      try {
        await studyRepository.savePreferences(next);
        setPreferences(next);
        setStorageError(null);
      } catch (err) {
        setStorageError(
          err instanceof Error ? err.message : 'Unable to save daily goal.'
        );
      }
    },
    [preferences]
  );

  const updateTimerSettings = useCallback(
    async (patch: Partial<TimerPreferences>) => {
      const nextTimer: TimerPreferences = {
        ...preferences.timerSettings,
        ...patch,
      };
      const next: UserPreferences = {
        ...preferences,
        lastDurationHours: nextTimer.defaultFocusHours,
        lastDurationMinutes: nextTimer.defaultFocusMinutes,
        timerSettings: nextTimer,
      };
      setPreferences(next);
      try {
        await studyRepository.savePreferences(next);
        setStorageError(null);
      } catch (err) {
        setStorageError(
          err instanceof Error ? err.message : 'Unable to save timer settings.'
        );
      }
    },
    [preferences]
  );

  const updateStrictFocusSettings = useCallback(
    async (patch: Partial<StrictFocusPreferences>) => {
      const nextStrict: StrictFocusPreferences = {
        ...preferences.strictFocus,
        ...patch,
      };
      const next: UserPreferences = {
        ...preferences,
        strictFocus: nextStrict,
      };
      setPreferences(next);
      try {
        await studyRepository.savePreferences(next);
        setStorageError(null);
      } catch (err) {
        setStorageError(
          err instanceof Error
            ? err.message
            : 'Unable to save Strict Focus preferences.'
        );
      }
    },
    [preferences]
  );

  const cycleQuote = useCallback(async () => {
    const nextIdx = (preferences.quoteIndex + 1) % MOTIVATIONAL_QUOTES.length;
    const next = { ...preferences, quoteIndex: nextIdx };
    setPreferences(next);
    try {
      await studyRepository.savePreferences(next);
    } catch {
      // Non-fatal
    }
  }, [preferences]);

  const toggleAmbientSound = useCallback(
    (track: AmbientSoundId) => {
      if (activeSound === track) {
        ambientAudio.stop();
        setActiveSound(null);
      } else {
        ambientAudio.play(track, preferences.soundVolume);
        setActiveSound(track);
      }
    },
    [activeSound, preferences.soundVolume]
  );

  const stopAmbientSound = useCallback(() => {
    ambientAudio.stop();
    setActiveSound(null);
  }, []);

  const setAmbientVolume = useCallback(
    async (volume: number) => {
      const clamped = Math.max(0, Math.min(1, volume));
      ambientAudio.setVolume(clamped);
      const next = { ...preferences, soundVolume: clamped };
      setPreferences(next);
      try {
        await studyRepository.savePreferences(next);
      } catch {
        // Non-fatal
      }
    },
    [preferences]
  );

  const updateThemeCustomization = useCallback(
    async (patch: Partial<ThemeCustomization>) => {
      const merged: ThemeCustomization = {
        ...preferences.themeCustomization,
        ...patch,
      };
      const next: UserPreferences = {
        ...preferences,
        themeCustomization: merged,
      };
      setPreferences(next);
      try {
        await studyRepository.savePreferences(next);
        setStorageError(null);
      } catch (err) {
        setStorageError(
          err instanceof Error
            ? err.message
            : 'Unable to save theme customization settings.'
        );
      }
    },
    [preferences]
  );

  const resetThemeCustomization = useCallback(async () => {
    const next: UserPreferences = {
      ...preferences,
      themeCustomization: DEFAULT_THEME_CUSTOMIZATION,
    };
    setPreferences(next);
    try {
      await studyRepository.savePreferences(next);
      setStorageError(null);
    } catch {
      // Non-fatal
    }
  }, [preferences]);

  // Feedback, Suggestions & Bug Reports persistence
  const submitFeedbackEntry = useCallback(
    async (input: {
      category: FeedbackCategory;
      title: string;
      description: string;
      email?: string;
      includeDiagnostics: boolean;
      status?: 'saved' | 'sent';
    }): Promise<FeedbackEntry | null> => {
      const title = input.title.trim();
      const description = input.description.trim();
      if (!title || !description) return null;

      const entry: FeedbackEntry = {
        id: generateId('fb'),
        category: input.category,
        title,
        description,
        email: input.email?.trim() || undefined,
        includeDiagnostics: input.includeDiagnostics,
        diagnosticsSummary: input.includeDiagnostics
          ? buildDiagnosticsSummary()
          : undefined,
        status: input.status ?? 'saved',
        createdAt: Date.now(),
      };

      const updated = [entry, ...feedbackEntries];
      try {
        await studyRepository.saveFeedbackEntries(updated);
        setFeedbackEntries(updated);
        setStorageError(null);
        return entry;
      } catch (err) {
        setStorageError(
          err instanceof Error ? err.message : 'Unable to save feedback report.'
        );
        return null;
      }
    },
    [feedbackEntries]
  );

  const markFeedbackSent = useCallback(
    async (id: string) => {
      const updated = feedbackEntries.map((item) =>
        item.id === id ? { ...item, status: 'sent' as const } : item
      );
      setFeedbackEntries(updated);
      try {
        await studyRepository.saveFeedbackEntries(updated);
      } catch {
        // Non-fatal
      }
    },
    [feedbackEntries]
  );

  const deleteFeedbackEntry = useCallback(
    async (id: string) => {
      const updated = feedbackEntries.filter((item) => item.id !== id);
      setFeedbackEntries(updated);
      try {
        await studyRepository.saveFeedbackEntries(updated);
      } catch {
        // Non-fatal
      }
    },
    [feedbackEntries]
  );

  const summary = useMemo(
    () => computeSummaryStats(sessions, tasks, preferences.dailyGoalMinutes),
    [sessions, tasks, preferences.dailyGoalMinutes]
  );

  const currentQuote =
    MOTIVATIONAL_QUOTES[preferences.quoteIndex % MOTIVATIONAL_QUOTES.length];

  return {
    tasks,
    sessions,
    subjects,
    templates,
    activeTimer,
    remainingMs,
    preferences,
    feedbackEntries,
    todaySessionCount,
    timerDraft,
    clearTimerDraft: () => setTimerDraft(null),
    isLoading,
    storageError,
    clearStorageError: () => setStorageError(null),
    recentlyCompleted,
    breakCompletedNotice,
    strictDepartureAlert,
    dismissCompletionBanner,
    dismissStrictDepartureAlert,
    summary,
    currentQuote,
    activeSound,
    startFocusSession,
    startBreakSession,
    skipBreakSession,
    createTask,
    updateTask,
    toggleTaskStatus,
    deleteTask,
    createSubject,
    updateSubject,
    deleteSubject,
    createTemplate,
    updateTemplate,
    deleteTemplate,
    applyTemplateToDraft,
    applyTaskToDraft,
    updateDailyGoal,
    updateTimerSettings,
    updateStrictFocusSettings,
    submitFeedbackEntry,
    markFeedbackSent,
    deleteFeedbackEntry,
    cycleQuote,
    toggleAmbientSound,
    stopAmbientSound,
    setAmbientVolume,
    updateThemeCustomization,
    resetThemeCustomization,
  };
}
