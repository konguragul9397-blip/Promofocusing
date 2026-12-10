export type NavSection =
  | 'dashboard'
  | 'timer'
  | 'tasks'
  | 'analytics'
  | 'reports'
  | 'settings';

export type SettingsTab =
  | 'timer'
  | 'strict'
  | 'goal'
  | 'subjects'
  | 'themes'
  | 'templates'
  | 'backup'
  | 'feedback';

export type TaskPriority = 'low' | 'medium' | 'high';
export type TaskStatus = 'pending' | 'completed';

export interface StudySubject {
  id: string;
  name: string;
  color: string;
  createdAt: number;
}

export interface StudyTemplate {
  id: string;
  name: string;
  description: string;
  focusMinutes: number;
  breakMinutes: number;
  subjectId?: string;
  subjectName?: string;
  defaultTaskTitle?: string;
  createdAt: number;
}

export interface StudyTask {
  id: string;
  title: string;
  subject: string;
  subjectId?: string;
  estimatedMinutes: number;
  priority: TaskPriority;
  status: TaskStatus;
  createdAt: number;
  completedAt?: number;
}

export interface FocusSessionRecord {
  id: string;
  startTimeMs: number;
  endTimeMs: number;
  durationMinutes: number;
  dateKey: string; // YYYY-MM-DD in local time
  taskId?: string;
  taskTitle?: string;
  subjectId?: string;
  subjectName?: string;
  strictMode?: boolean;
  distractionCount?: number;
}

export interface ActiveTimerState {
  sessionId: string;
  mode?: 'focus' | 'break';
  breakKind?: 'short' | 'long';
  startTimeMs: number;
  endTimeMs: number;
  durationMinutes: number;
  taskId?: string;
  taskTitle?: string;
  subjectId?: string;
  subjectName?: string;
  strictMode?: boolean;
  distractionCount?: number;
  resumeAfterBreakContext?: {
    durationMinutes: number;
    taskId?: string;
    taskTitle?: string;
    subjectId?: string;
    subjectName?: string;
    strictMode: boolean;
  };
}

export type AmbientSoundId = 'rain' | 'library' | 'nature' | 'brown';

export type StudyThemeId =
  | 'anime-boy'
  | 'anime-girl'
  | 'anime-couple'
  | 'night-city'
  | 'rainy-study'
  | 'fantasy-library'
  | 'minimal-academic'
  | 'custom';

export type ThemeAtmosphereEffect = 'dust' | 'rain' | 'bokeh' | 'fireflies';

export interface ThemeCustomization {
  themeId: StudyThemeId;
  customImageDataUrl?: string | null;
  brightness: number;
  blurPx: number;
  darknessOverlay: number;
  animationIntensity: number;
  performanceMode: boolean;
}

export interface TimerPreferences {
  defaultFocusHours: number;
  defaultFocusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  sessionsBeforeLongBreak: number;
  autoStartBreak: boolean;
  completionChimeEnabled: boolean;
}

export interface StrictFocusPreferences {
  enabled: boolean;
  fullscreenLock: boolean;
  distractionGuard: boolean;
  wakeLockEnabled: boolean;
  backgroundNotifications: boolean;
  allowIncomingCalls: boolean;
  allowEmergencyAccess: boolean;
  androidScreenPinning: boolean;
  androidDndSuppression: boolean;
  autoResumeAfterBreak: boolean;
}

export interface UserPreferences {
  dailyGoalMinutes: number;
  lastDurationHours: number;
  lastDurationMinutes: number;
  soundVolume: number;
  quoteIndex: number;
  themeCustomization: ThemeCustomization;
  timerSettings: TimerPreferences;
  strictFocus: StrictFocusPreferences;
}

export interface StudySnapshot {
  tasks: StudyTask[];
  sessions: FocusSessionRecord[];
  subjects: StudySubject[];
  templates: StudyTemplate[];
  activeTimer: ActiveTimerState | null;
  preferences: UserPreferences;
}

export type FeedbackCategory = 'feedback' | 'suggestion' | 'bug';

export interface FeedbackEntry {
  id: string;
  category: FeedbackCategory;
  title: string;
  description: string;
  email?: string;
  includeDiagnostics: boolean;
  diagnosticsSummary?: string;
  status: 'saved' | 'sent';
  createdAt: number;
}

export type AnalyticsGranularity = 'daily' | 'weekly' | 'monthly';

export interface AnalyticsBarPoint {
  key: string;
  label: string;
  subLabel: string;
  minutes: number;
  sessions: number;
  isCurrent: boolean;
}

export interface SubjectBreakdownItem {
  subjectKey: string;
  subjectName: string;
  color: string;
  minutes: number;
  sessions: number;
  percentage: number;
}

export interface WeeklyReportSummary {
  weekStartKey: string;
  weekEndKey: string;
  weekLabel: string;
  isCurrentWeek: boolean;
  totalMinutes: number;
  totalSessions: number;
  avgDailyMinutes: number;
  activeDaysCount: number;
  goalMetDaysCount: number;
  weeklyGoalCompletionPct: number;
  mostStudiedSubject: SubjectBreakdownItem | null;
  subjectDistribution: SubjectBreakdownItem[];
  dailyBars: AnalyticsBarPoint[];
  completedTasksCount: number;
  completedTaskTitles: string[];
  prevWeekMinutes: number;
  prevWeekSessions: number;
  minutesDeltaPct: number | null;
  sessionsDelta: number;
  improvementSummary: string;
}

export interface MotivationalQuote {
  text: string;
  author: string;
  context: string;
}
