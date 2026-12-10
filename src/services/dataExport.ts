import { APP_NAME, APP_VERSION } from '../constants/appInfo';
import {
  AnalyticsBarPoint,
  FocusSessionRecord,
  StudySubject,
  StudyTask,
  StudyTemplate,
  SubjectBreakdownItem,
  TimerPreferences,
  WeeklyReportSummary,
} from '../types/study';
import {
  buildDailyBars,
  buildMonthlyBars,
  buildWeeklyBars,
  computeSubjectDistribution,
  computeSummaryStats,
  computeWeeklyReport,
  toLocalDateKey,
} from '../utils/analytics';

export interface StudyBackupInput {
  sessions: FocusSessionRecord[];
  tasks: StudyTask[];
  subjects: StudySubject[];
  templates: StudyTemplate[];
  dailyGoalMinutes: number;
  timerSettings: TimerPreferences;
}

export interface PromoFocusBackupPayload {
  schemaVersion: 'promofocus-backup-v3';
  appName: string;
  appVersion: string;
  exportedAt: string;
  exportedAtMs: number;
  analytics: {
    summary: ReturnType<typeof computeSummaryStats>;
    subjectBreakdown: SubjectBreakdownItem[];
    dailyLast30Days: AnalyticsBarPoint[];
    weeklyLast12Weeks: AnalyticsBarPoint[];
    monthlyLast6Months: AnalyticsBarPoint[];
    currentWeekReport: WeeklyReportSummary;
  };
  data: {
    sessions: FocusSessionRecord[];
    tasks: StudyTask[];
    subjects: StudySubject[];
    templates: StudyTemplate[];
    dailyGoalMinutes: number;
    timerSettings: TimerPreferences;
  };
}

export function buildStudyBackupPayload(
  input: StudyBackupInput,
  nowMs = Date.now()
): PromoFocusBackupPayload {
  const summary = computeSummaryStats(
    input.sessions,
    input.tasks,
    input.dailyGoalMinutes
  );
  const subjectBreakdown = computeSubjectDistribution(
    input.sessions,
    input.subjects
  );
  const dailyLast30Days = buildDailyBars(input.sessions, 30);
  const weeklyLast12Weeks = buildWeeklyBars(input.sessions, 12);
  const monthlyLast6Months = buildMonthlyBars(input.sessions, 6);
  const currentWeekReport = computeWeeklyReport(
    input.sessions,
    input.tasks,
    input.subjects,
    input.dailyGoalMinutes,
    0
  );

  return {
    schemaVersion: 'promofocus-backup-v3',
    appName: APP_NAME,
    appVersion: APP_VERSION,
    exportedAt: new Date(nowMs).toISOString(),
    exportedAtMs: nowMs,
    analytics: {
      summary,
      subjectBreakdown,
      dailyLast30Days,
      weeklyLast12Weeks,
      monthlyLast6Months,
      currentWeekReport,
    },
    data: {
      sessions: input.sessions,
      tasks: input.tasks,
      subjects: input.subjects,
      templates: input.templates,
      dailyGoalMinutes: input.dailyGoalMinutes,
      timerSettings: input.timerSettings,
    },
  };
}

export function formatStudyBackupFilename(nowMs = Date.now()): string {
  return `promofocus-backup-${toLocalDateKey(nowMs)}.json`;
}

export function downloadJsonBackupFile(
  payload: PromoFocusBackupPayload,
  filename = formatStudyBackupFilename(payload.exportedAtMs)
): { filename: string; bytes: number; jsonText: string } {
  const jsonText = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonText], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);

  return {
    filename,
    bytes: blob.size,
    jsonText,
  };
}
