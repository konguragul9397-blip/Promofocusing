import {
  DEFAULT_STRICT_FOCUS_SETTINGS,
  DEFAULT_SUBJECTS,
  DEFAULT_TEMPLATES,
  DEFAULT_TIMER_SETTINGS,
} from '../data/defaults';
import { DEFAULT_THEME_CUSTOMIZATION, STUDY_THEMES } from '../data/themes';
import {
  ActiveTimerState,
  FeedbackEntry,
  FocusSessionRecord,
  StrictFocusPreferences,
  StudySnapshot,
  StudySubject,
  StudyTask,
  StudyTemplate,
  StudyThemeId,
  ThemeCustomization,
  TimerPreferences,
  UserPreferences,
} from '../types/study';

const STORAGE_KEYS = {
  TASKS: 'promofocus_v2_tasks',
  SESSIONS: 'promofocus_v2_sessions',
  ACTIVE_TIMER: 'promofocus_v2_active_timer',
  PREFERENCES: 'promofocus_v2_preferences',
  SUBJECTS: 'promofocus_v2_subjects',
  TEMPLATES: 'promofocus_v2_templates',
  CUSTOM_BG: 'promofocus_v2_custom_bg',
  FEEDBACK: 'promofocus_v3_feedback_entries',
} as const;

export const DEFAULT_PREFERENCES: UserPreferences = {
  dailyGoalMinutes: 120,
  lastDurationHours: 0,
  lastDurationMinutes: 25,
  soundVolume: 0.45,
  quoteIndex: 0,
  themeCustomization: DEFAULT_THEME_CUSTOMIZATION,
  timerSettings: DEFAULT_TIMER_SETTINGS,
  strictFocus: DEFAULT_STRICT_FOCUS_SETTINGS,
};

export interface StudyRepository {
  loadSnapshot(): Promise<StudySnapshot>;
  saveTasks(tasks: StudyTask[]): Promise<void>;
  saveSubjects(subjects: StudySubject[]): Promise<void>;
  saveTemplates(templates: StudyTemplate[]): Promise<void>;
  saveActiveTimer(timer: ActiveTimerState | null): Promise<void>;
  recordCompletedSession(session: FocusSessionRecord): Promise<FocusSessionRecord[]>;
  savePreferences(preferences: UserPreferences): Promise<void>;
  loadFeedbackEntries(): Promise<FeedbackEntry[]>;
  saveFeedbackEntries(entries: FeedbackEntry[]): Promise<void>;
}

function safeParseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function isValidTask(item: unknown): item is StudyTask {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.title === 'string' &&
    typeof candidate.createdAt === 'number' &&
    (candidate.status === 'pending' || candidate.status === 'completed')
  );
}

function isValidSession(item: unknown): item is FocusSessionRecord {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.startTimeMs === 'number' &&
    typeof candidate.endTimeMs === 'number' &&
    typeof candidate.durationMinutes === 'number' &&
    typeof candidate.dateKey === 'string' &&
    candidate.durationMinutes > 0
  );
}

function isValidActiveTimer(item: unknown): item is ActiveTimerState {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Record<string, unknown>;
  return (
    typeof candidate.sessionId === 'string' &&
    typeof candidate.startTimeMs === 'number' &&
    typeof candidate.endTimeMs === 'number' &&
    typeof candidate.durationMinutes === 'number' &&
    candidate.durationMinutes > 0
  );
}

function isValidSubject(item: unknown): item is StudySubject {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.name === 'string' &&
    typeof candidate.color === 'string' &&
    typeof candidate.createdAt === 'number'
  );
}

function isValidTemplate(item: unknown): item is StudyTemplate {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.name === 'string' &&
    typeof candidate.focusMinutes === 'number' &&
    typeof candidate.breakMinutes === 'number' &&
    candidate.focusMinutes > 0
  );
}

const clamp = (val: unknown, min: number, max: number, fallback: number) =>
  typeof val === 'number' && Number.isFinite(val)
    ? Math.max(min, Math.min(max, val))
    : fallback;

export class LocalStorageStudyRepository implements StudyRepository {
  async loadSnapshot(): Promise<StudySnapshot> {
    if (typeof window === 'undefined' || !window.localStorage) {
      return {
        tasks: [],
        sessions: [],
        subjects: DEFAULT_SUBJECTS,
        templates: DEFAULT_TEMPLATES,
        activeTimer: null,
        preferences: DEFAULT_PREFERENCES,
      };
    }

    const rawTasks = safeParseJson<unknown[]>(
      window.localStorage.getItem(STORAGE_KEYS.TASKS),
      []
    );
    const tasks = Array.isArray(rawTasks) ? rawTasks.filter(isValidTask) : [];

    const rawSessions = safeParseJson<unknown[]>(
      window.localStorage.getItem(STORAGE_KEYS.SESSIONS),
      []
    );
    const seenIds = new Set<string>();
    const sessions: FocusSessionRecord[] = [];
    if (Array.isArray(rawSessions)) {
      for (const item of rawSessions) {
        if (isValidSession(item) && !seenIds.has(item.id)) {
          seenIds.add(item.id);
          sessions.push(item);
        }
      }
    }

    // Subjects (seed defaults only if key has never been created)
    const rawSubjectsStr = window.localStorage.getItem(STORAGE_KEYS.SUBJECTS);
    let subjects: StudySubject[];
    if (rawSubjectsStr === null) {
      subjects = DEFAULT_SUBJECTS;
      try {
        window.localStorage.setItem(
          STORAGE_KEYS.SUBJECTS,
          JSON.stringify(DEFAULT_SUBJECTS)
        );
      } catch {
        // Non-fatal
      }
    } else {
      const parsed = safeParseJson<unknown[]>(rawSubjectsStr, []);
      subjects = Array.isArray(parsed) ? parsed.filter(isValidSubject) : [];
    }

    // Templates (seed defaults only if key has never been created)
    const rawTemplatesStr = window.localStorage.getItem(STORAGE_KEYS.TEMPLATES);
    let templates: StudyTemplate[];
    if (rawTemplatesStr === null) {
      templates = DEFAULT_TEMPLATES;
      try {
        window.localStorage.setItem(
          STORAGE_KEYS.TEMPLATES,
          JSON.stringify(DEFAULT_TEMPLATES)
        );
      } catch {
        // Non-fatal
      }
    } else {
      const parsed = safeParseJson<unknown[]>(rawTemplatesStr, []);
      templates = Array.isArray(parsed) ? parsed.filter(isValidTemplate) : [];
    }

    const rawTimer = safeParseJson<unknown>(
      window.localStorage.getItem(STORAGE_KEYS.ACTIVE_TIMER),
      null
    );
    const activeTimer = isValidActiveTimer(rawTimer) ? rawTimer : null;

    const rawPrefs = safeParseJson<Partial<UserPreferences>>(
      window.localStorage.getItem(STORAGE_KEYS.PREFERENCES),
      {}
    );

    const rawTheme = rawPrefs.themeCustomization as Partial<ThemeCustomization> | undefined;
    const validThemeIds = new Set<string>([
      ...STUDY_THEMES.map((t) => t.id),
      'custom',
    ]);
    const savedCustomBg = window.localStorage.getItem(STORAGE_KEYS.CUSTOM_BG);

    const themeCustomization: ThemeCustomization = {
      themeId:
        rawTheme &&
        typeof rawTheme.themeId === 'string' &&
        validThemeIds.has(rawTheme.themeId)
          ? (rawTheme.themeId as StudyThemeId)
          : DEFAULT_THEME_CUSTOMIZATION.themeId,
      customImageDataUrl:
        savedCustomBg || rawTheme?.customImageDataUrl || null,
      brightness: clamp(
        rawTheme?.brightness,
        0.45,
        1.35,
        DEFAULT_THEME_CUSTOMIZATION.brightness
      ),
      blurPx: clamp(rawTheme?.blurPx, 0, 12, DEFAULT_THEME_CUSTOMIZATION.blurPx),
      darknessOverlay: clamp(
        rawTheme?.darknessOverlay,
        0.25,
        0.9,
        DEFAULT_THEME_CUSTOMIZATION.darknessOverlay
      ),
      animationIntensity: clamp(
        rawTheme?.animationIntensity,
        0,
        1,
        DEFAULT_THEME_CUSTOMIZATION.animationIntensity
      ),
      performanceMode:
        typeof rawTheme?.performanceMode === 'boolean'
          ? rawTheme.performanceMode
          : DEFAULT_THEME_CUSTOMIZATION.performanceMode,
    };

    const rawTimerSettings = rawPrefs.timerSettings as Partial<TimerPreferences> | undefined;
    const lastHours = clamp(
      rawPrefs.lastDurationHours,
      0,
      12,
      DEFAULT_PREFERENCES.lastDurationHours
    );
    const lastMinutes = clamp(
      rawPrefs.lastDurationMinutes,
      0,
      59,
      DEFAULT_PREFERENCES.lastDurationMinutes
    );

    const timerSettings: TimerPreferences = {
      defaultFocusHours: clamp(
        rawTimerSettings?.defaultFocusHours,
        0,
        12,
        lastHours
      ),
      defaultFocusMinutes: clamp(
        rawTimerSettings?.defaultFocusMinutes,
        0,
        59,
        lastMinutes
      ),
      shortBreakMinutes: clamp(
        rawTimerSettings?.shortBreakMinutes,
        1,
        60,
        DEFAULT_TIMER_SETTINGS.shortBreakMinutes
      ),
      longBreakMinutes: clamp(
        rawTimerSettings?.longBreakMinutes,
        5,
        90,
        DEFAULT_TIMER_SETTINGS.longBreakMinutes
      ),
      sessionsBeforeLongBreak: clamp(
        rawTimerSettings?.sessionsBeforeLongBreak,
        2,
        8,
        DEFAULT_TIMER_SETTINGS.sessionsBeforeLongBreak
      ),
      autoStartBreak:
        typeof rawTimerSettings?.autoStartBreak === 'boolean'
          ? rawTimerSettings.autoStartBreak
          : DEFAULT_TIMER_SETTINGS.autoStartBreak,
      completionChimeEnabled:
        typeof rawTimerSettings?.completionChimeEnabled === 'boolean'
          ? rawTimerSettings.completionChimeEnabled
          : DEFAULT_TIMER_SETTINGS.completionChimeEnabled,
    };

    const rawStrict = rawPrefs.strictFocus as Partial<StrictFocusPreferences> | undefined;
    const strictFocus: StrictFocusPreferences = {
      enabled:
        typeof rawStrict?.enabled === 'boolean'
          ? rawStrict.enabled
          : DEFAULT_STRICT_FOCUS_SETTINGS.enabled,
      fullscreenLock:
        typeof rawStrict?.fullscreenLock === 'boolean'
          ? rawStrict.fullscreenLock
          : DEFAULT_STRICT_FOCUS_SETTINGS.fullscreenLock,
      distractionGuard:
        typeof rawStrict?.distractionGuard === 'boolean'
          ? rawStrict.distractionGuard
          : DEFAULT_STRICT_FOCUS_SETTINGS.distractionGuard,
      wakeLockEnabled:
        typeof rawStrict?.wakeLockEnabled === 'boolean'
          ? rawStrict.wakeLockEnabled
          : DEFAULT_STRICT_FOCUS_SETTINGS.wakeLockEnabled,
      backgroundNotifications:
        typeof rawStrict?.backgroundNotifications === 'boolean'
          ? rawStrict.backgroundNotifications
          : DEFAULT_STRICT_FOCUS_SETTINGS.backgroundNotifications,
      allowIncomingCalls:
        typeof rawStrict?.allowIncomingCalls === 'boolean'
          ? rawStrict.allowIncomingCalls
          : DEFAULT_STRICT_FOCUS_SETTINGS.allowIncomingCalls,
      allowEmergencyAccess:
        typeof rawStrict?.allowEmergencyAccess === 'boolean'
          ? rawStrict.allowEmergencyAccess
          : DEFAULT_STRICT_FOCUS_SETTINGS.allowEmergencyAccess,
      androidScreenPinning:
        typeof rawStrict?.androidScreenPinning === 'boolean'
          ? rawStrict.androidScreenPinning
          : DEFAULT_STRICT_FOCUS_SETTINGS.androidScreenPinning,
      androidDndSuppression:
        typeof rawStrict?.androidDndSuppression === 'boolean'
          ? rawStrict.androidDndSuppression
          : DEFAULT_STRICT_FOCUS_SETTINGS.androidDndSuppression,
      autoResumeAfterBreak:
        typeof rawStrict?.autoResumeAfterBreak === 'boolean'
          ? rawStrict.autoResumeAfterBreak
          : DEFAULT_STRICT_FOCUS_SETTINGS.autoResumeAfterBreak,
    };

    const preferences: UserPreferences = {
      dailyGoalMinutes: clamp(
        rawPrefs.dailyGoalMinutes,
        15,
        720,
        DEFAULT_PREFERENCES.dailyGoalMinutes
      ),
      lastDurationHours: lastHours,
      lastDurationMinutes: lastMinutes,
      soundVolume: clamp(
        rawPrefs.soundVolume,
        0,
        1,
        DEFAULT_PREFERENCES.soundVolume
      ),
      quoteIndex:
        typeof rawPrefs.quoteIndex === 'number' && rawPrefs.quoteIndex >= 0
          ? rawPrefs.quoteIndex
          : DEFAULT_PREFERENCES.quoteIndex,
      themeCustomization,
      timerSettings,
      strictFocus,
    };

    return {
      tasks,
      sessions,
      subjects,
      templates,
      activeTimer,
      preferences,
    };
  }

  async saveTasks(tasks: StudyTask[]): Promise<void> {
    try {
      window.localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(tasks));
    } catch (error) {
      throw new Error(
        error instanceof Error
          ? error.message
          : 'Unable to save tasks to browser storage.'
      );
    }
  }

  async saveSubjects(subjects: StudySubject[]): Promise<void> {
    try {
      window.localStorage.setItem(STORAGE_KEYS.SUBJECTS, JSON.stringify(subjects));
    } catch (error) {
      throw new Error(
        error instanceof Error
          ? error.message
          : 'Unable to save subjects to browser storage.'
      );
    }
  }

  async saveTemplates(templates: StudyTemplate[]): Promise<void> {
    try {
      window.localStorage.setItem(STORAGE_KEYS.TEMPLATES, JSON.stringify(templates));
    } catch (error) {
      throw new Error(
        error instanceof Error
          ? error.message
          : 'Unable to save study templates to browser storage.'
      );
    }
  }

  async saveActiveTimer(timer: ActiveTimerState | null): Promise<void> {
    try {
      if (timer === null) {
        window.localStorage.removeItem(STORAGE_KEYS.ACTIVE_TIMER);
      } else {
        window.localStorage.setItem(STORAGE_KEYS.ACTIVE_TIMER, JSON.stringify(timer));
      }
    } catch (error) {
      throw new Error(
        error instanceof Error
          ? error.message
          : 'Unable to persist active timer state.'
      );
    }
  }

  async recordCompletedSession(
    session: FocusSessionRecord
  ): Promise<FocusSessionRecord[]> {
    try {
      const rawSessions = safeParseJson<unknown[]>(
        window.localStorage.getItem(STORAGE_KEYS.SESSIONS),
        []
      );
      const current = Array.isArray(rawSessions)
        ? rawSessions.filter(isValidSession)
        : [];

      if (current.some((item) => item.id === session.id)) {
        return current;
      }

      const updated = [session, ...current].sort(
        (a, b) => b.endTimeMs - a.endTimeMs
      );
      window.localStorage.setItem(STORAGE_KEYS.SESSIONS, JSON.stringify(updated));
      return updated;
    } catch (error) {
      throw new Error(
        error instanceof Error
          ? error.message
          : 'Unable to record completed focus session.'
      );
    }
  }

  async savePreferences(preferences: UserPreferences): Promise<void> {
    try {
      const customBg = preferences.themeCustomization.customImageDataUrl;
      if (customBg) {
        window.localStorage.setItem(STORAGE_KEYS.CUSTOM_BG, customBg);
      } else {
        window.localStorage.removeItem(STORAGE_KEYS.CUSTOM_BG);
      }

      // Store lightweight preferences without duplicating large base64 strings
      const strippedPreferences: UserPreferences = {
        ...preferences,
        themeCustomization: {
          ...preferences.themeCustomization,
          customImageDataUrl: null,
        },
      };

      window.localStorage.setItem(
        STORAGE_KEYS.PREFERENCES,
        JSON.stringify(strippedPreferences)
      );
    } catch (error) {
      throw new Error(
        error instanceof Error
          ? error.message
          : 'Storage quota exceeded or unavailable when saving preferences.'
      );
    }
  }

  async loadFeedbackEntries(): Promise<FeedbackEntry[]> {
    if (typeof window === 'undefined' || !window.localStorage) {
      return [];
    }
    const raw = safeParseJson<unknown[]>(
      window.localStorage.getItem(STORAGE_KEYS.FEEDBACK),
      []
    );
    if (!Array.isArray(raw)) return [];
    return raw.filter((item): item is FeedbackEntry => {
      if (!item || typeof item !== 'object') return false;
      const c = item as Record<string, unknown>;
      return (
        typeof c.id === 'string' &&
        typeof c.title === 'string' &&
        typeof c.description === 'string' &&
        typeof c.createdAt === 'number'
      );
    });
  }

  async saveFeedbackEntries(entries: FeedbackEntry[]): Promise<void> {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.FEEDBACK,
        JSON.stringify(entries.slice(0, 50))
      );
    } catch (error) {
      throw new Error(
        error instanceof Error
          ? error.message
          : 'Unable to save feedback report locally.'
      );
    }
  }
}

export const studyRepository: StudyRepository = new LocalStorageStudyRepository();
