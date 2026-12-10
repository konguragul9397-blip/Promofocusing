import {
  AnalyticsBarPoint,
  FocusSessionRecord,
  StudySubject,
  StudyTask,
  SubjectBreakdownItem,
  WeeklyReportSummary,
} from '../types/study';

export function toLocalDateKey(timestampMs: number): string {
  const date = new Date(timestampMs);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatMinutesReadable(totalMinutes: number): string {
  const rounded = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(rounded / 60);
  const minutes = rounded % 60;
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

export function formatClockTime(timestampMs: number): string {
  return new Date(timestampMs).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(
      2,
      '0'
    )}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function getStartOfWeek(date: Date): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = copy.getDay(); // 0 = Sun, 1 = Mon
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
}

export function computeStreaks(sessions: FocusSessionRecord[]): {
  currentStreak: number;
  longestStreak: number;
  activeDaysCount: number;
} {
  if (sessions.length === 0) {
    return { currentStreak: 0, longestStreak: 0, activeDaysCount: 0 };
  }

  const uniqueKeys = Array.from(new Set(sessions.map((s) => s.dateKey))).sort();
  const keySet = new Set(uniqueKeys);

  const now = new Date();
  const todayKey = toLocalDateKey(now.getTime());
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterday.getTime());

  let currentStreak = 0;
  if (keySet.has(todayKey) || keySet.has(yesterdayKey)) {
    const anchor = keySet.has(todayKey)
      ? new Date(now.getFullYear(), now.getMonth(), now.getDate())
      : yesterday;

    const cursor = new Date(anchor);
    while (keySet.has(toLocalDateKey(cursor.getTime()))) {
      currentStreak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
  }

  let longestStreak = 0;
  let running = 0;
  let prevDate: Date | null = null;

  for (const key of uniqueKeys) {
    const [y, m, d] = key.split('-').map(Number);
    const currDate = new Date(y, m - 1, d);
    if (prevDate) {
      const diffDays = Math.round(
        (currDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24)
      );
      running = diffDays === 1 ? running + 1 : 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
    prevDate = currDate;
  }

  return {
    currentStreak,
    longestStreak,
    activeDaysCount: uniqueKeys.length,
  };
}

export function buildDailyBars(
  sessions: FocusSessionRecord[],
  days = 7
): AnalyticsBarPoint[] {
  const now = new Date();
  const todayKey = toLocalDateKey(now.getTime());
  const map = new Map<string, { minutes: number; sessions: number }>();

  for (const session of sessions) {
    const prev = map.get(session.dateKey) ?? { minutes: 0, sessions: 0 };
    map.set(session.dateKey, {
      minutes: prev.minutes + session.durationMinutes,
      sessions: prev.sessions + 1,
    });
  }

  const points: AnalyticsBarPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = toLocalDateKey(d.getTime());
    const stats = map.get(key) ?? { minutes: 0, sessions: 0 };
    points.push({
      key,
      label: d.toLocaleDateString([], { weekday: 'short' }),
      subLabel: d.toLocaleDateString([], { month: 'short', day: 'numeric' }),
      minutes: stats.minutes,
      sessions: stats.sessions,
      isCurrent: key === todayKey,
    });
  }
  return points;
}

export function buildWeeklyBars(
  sessions: FocusSessionRecord[],
  weeks = 8
): AnalyticsBarPoint[] {
  const now = new Date();
  const currentWeekStart = getStartOfWeek(now);
  const currentWeekKey = toLocalDateKey(currentWeekStart.getTime());

  const map = new Map<string, { minutes: number; sessions: number }>();
  for (const session of sessions) {
    const [y, m, d] = session.dateKey.split('-').map(Number);
    const weekStart = getStartOfWeek(new Date(y, m - 1, d));
    const weekKey = toLocalDateKey(weekStart.getTime());
    const prev = map.get(weekKey) ?? { minutes: 0, sessions: 0 };
    map.set(weekKey, {
      minutes: prev.minutes + session.durationMinutes,
      sessions: prev.sessions + 1,
    });
  }

  const points: AnalyticsBarPoint[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = new Date(
      currentWeekStart.getFullYear(),
      currentWeekStart.getMonth(),
      currentWeekStart.getDate() - i * 7
    );
    const key = toLocalDateKey(start.getTime());
    const stats = map.get(key) ?? { minutes: 0, sessions: 0 };
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    points.push({
      key,
      label: start.toLocaleDateString([], { month: 'short', day: 'numeric' }),
      subLabel: `${start.toLocaleDateString([], {
        month: 'short',
        day: 'numeric',
      })} – ${end.toLocaleDateString([], { month: 'short', day: 'numeric' })}`,
      minutes: stats.minutes,
      sessions: stats.sessions,
      isCurrent: key === currentWeekKey,
    });
  }

  return points;
}

export function buildMonthlyBars(
  sessions: FocusSessionRecord[],
  months = 6
): AnalyticsBarPoint[] {
  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}`;

  const map = new Map<string, { minutes: number; sessions: number }>();
  for (const session of sessions) {
    const monthKey = session.dateKey.slice(0, 7);
    const prev = map.get(monthKey) ?? { minutes: 0, sessions: 0 };
    map.set(monthKey, {
      minutes: prev.minutes + session.durationMinutes,
      sessions: prev.sessions + 1,
    });
  }

  const points: AnalyticsBarPoint[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const stats = map.get(key) ?? { minutes: 0, sessions: 0 };
    points.push({
      key,
      label: d.toLocaleDateString([], { month: 'short' }),
      subLabel: d.toLocaleDateString([], { month: 'long', year: 'numeric' }),
      minutes: stats.minutes,
      sessions: stats.sessions,
      isCurrent: key === currentMonthKey,
    });
  }

  return points;
}

export function computeSubjectDistribution(
  sessions: FocusSessionRecord[],
  subjects: StudySubject[]
): SubjectBreakdownItem[] {
  const subjectById = new Map(subjects.map((s) => [s.id, s]));
  const subjectByName = new Map(
    subjects.map((s) => [s.name.toLowerCase(), s])
  );

  const buckets = new Map<
    string,
    { subjectName: string; color: string; minutes: number; sessions: number }
  >();

  let grandTotalMinutes = 0;

  for (const session of sessions) {
    grandTotalMinutes += session.durationMinutes;
    const matched =
      (session.subjectId ? subjectById.get(session.subjectId) : undefined) ??
      (session.subjectName
        ? subjectByName.get(session.subjectName.toLowerCase())
        : undefined);

    const displayName =
      matched?.name || session.subjectName || 'General Study';
    const key = matched?.id || displayName.toLowerCase();
    const color = matched?.color || '#64748b';

    const prev = buckets.get(key) ?? {
      subjectName: displayName,
      color,
      minutes: 0,
      sessions: 0,
    };
    buckets.set(key, {
      subjectName: displayName,
      color,
      minutes: prev.minutes + session.durationMinutes,
      sessions: prev.sessions + 1,
    });
  }

  return Array.from(buckets.entries())
    .map(([subjectKey, item]) => ({
      subjectKey,
      subjectName: item.subjectName,
      color: item.color,
      minutes: item.minutes,
      sessions: item.sessions,
      percentage:
        grandTotalMinutes > 0
          ? Math.round((item.minutes / grandTotalMinutes) * 100)
          : 0,
    }))
    .sort((a, b) => b.minutes - a.minutes);
}

export function computeWeeklyReport(
  sessions: FocusSessionRecord[],
  tasks: StudyTask[],
  subjects: StudySubject[],
  dailyGoalMinutes: number,
  weekOffset = 0 // 0 = current week, 1 = last week, etc.
): WeeklyReportSummary {
  const now = new Date();
  const currentWeekStart = getStartOfWeek(now);
  const weekStart = new Date(
    currentWeekStart.getFullYear(),
    currentWeekStart.getMonth(),
    currentWeekStart.getDate() - weekOffset * 7
  );
  const weekEnd = new Date(
    weekStart.getFullYear(),
    weekStart.getMonth(),
    weekStart.getDate() + 6
  );

  const prevWeekStart = new Date(
    weekStart.getFullYear(),
    weekStart.getMonth(),
    weekStart.getDate() - 7
  );

  const weekStartKey = toLocalDateKey(weekStart.getTime());
  const weekEndKey = toLocalDateKey(weekEnd.getTime());
  const prevWeekStartKey = toLocalDateKey(prevWeekStart.getTime());

  const dayKeyToStats = new Map<string, { minutes: number; sessions: number }>();
  const weekSessions: FocusSessionRecord[] = [];
  let prevWeekMinutes = 0;
  let prevWeekSessions = 0;

  for (const session of sessions) {
    if (session.dateKey >= weekStartKey && session.dateKey <= weekEndKey) {
      weekSessions.push(session);
      const prev = dayKeyToStats.get(session.dateKey) ?? {
        minutes: 0,
        sessions: 0,
      };
      dayKeyToStats.set(session.dateKey, {
        minutes: prev.minutes + session.durationMinutes,
        sessions: prev.sessions + 1,
      });
    } else if (
      session.dateKey >= prevWeekStartKey &&
      session.dateKey < weekStartKey
    ) {
      prevWeekMinutes += session.durationMinutes;
      prevWeekSessions += 1;
    }
  }

  const todayKey = toLocalDateKey(now.getTime());
  const dailyBars: AnalyticsBarPoint[] = [];
  let totalMinutes = 0;
  let activeDaysCount = 0;
  let goalMetDaysCount = 0;

  for (let i = 0; i < 7; i++) {
    const d = new Date(
      weekStart.getFullYear(),
      weekStart.getMonth(),
      weekStart.getDate() + i
    );
    const key = toLocalDateKey(d.getTime());
    const stats = dayKeyToStats.get(key) ?? { minutes: 0, sessions: 0 };
    totalMinutes += stats.minutes;
    if (stats.minutes > 0) activeDaysCount += 1;
    if (stats.minutes >= dailyGoalMinutes) goalMetDaysCount += 1;

    dailyBars.push({
      key,
      label: d.toLocaleDateString([], { weekday: 'short' }),
      subLabel: d.toLocaleDateString([], { month: 'short', day: 'numeric' }),
      minutes: stats.minutes,
      sessions: stats.sessions,
      isCurrent: key === todayKey,
    });
  }

  const totalSessions = weekSessions.length;
  const avgDailyMinutes = Math.round(totalMinutes / 7);
  const weeklyGoalTarget = Math.max(1, dailyGoalMinutes * 7);
  const weeklyGoalCompletionPct = Math.min(
    100,
    Math.round((totalMinutes / weeklyGoalTarget) * 100)
  );

  const subjectDistribution = computeSubjectDistribution(weekSessions, subjects);
  const mostStudiedSubject =
    subjectDistribution.length > 0 ? subjectDistribution[0] : null;

  const weekStartMs = weekStart.getTime();
  const weekEndExclusiveMs = new Date(
    weekEnd.getFullYear(),
    weekEnd.getMonth(),
    weekEnd.getDate() + 1
  ).getTime();

  const completedInWeek = tasks.filter(
    (t) =>
      t.status === 'completed' &&
      typeof t.completedAt === 'number' &&
      t.completedAt >= weekStartMs &&
      t.completedAt < weekEndExclusiveMs
  );

  const minutesDeltaPct =
    prevWeekMinutes > 0
      ? Math.round(((totalMinutes - prevWeekMinutes) / prevWeekMinutes) * 100)
      : null;
  const sessionsDelta = totalSessions - prevWeekSessions;

  let improvementSummary = '';
  if (totalSessions === 0 && prevWeekSessions === 0) {
    improvementSummary =
      'No focus sessions recorded in this week or the previous week yet. Start a locked focus session to generate weekly insights.';
  } else if (prevWeekMinutes === 0 && totalMinutes > 0) {
    improvementSummary = `You logged ${formatMinutesReadable(
      totalMinutes
    )} across ${totalSessions} ${
      totalSessions === 1 ? 'session' : 'sessions'
    } this week, establishing momentum over an inactive prior week.`;
  } else if (minutesDeltaPct !== null && minutesDeltaPct > 0) {
    improvementSummary = `Focus time increased by ${minutesDeltaPct}% compared to the previous week (+${formatMinutesReadable(
      totalMinutes - prevWeekMinutes
    )}), with ${goalMetDaysCount} of 7 daily targets achieved.`;
  } else if (minutesDeltaPct !== null && minutesDeltaPct < 0) {
    improvementSummary = `Focus volume is ${Math.abs(
      minutesDeltaPct
    )}% below last week (${formatMinutesReadable(
      totalMinutes
    )} vs ${formatMinutesReadable(
      prevWeekMinutes
    )}). Adding one short session today will close the gap.`;
  } else {
    improvementSummary = `Steady consistency: your study volume matched the previous week at ${formatMinutesReadable(
      totalMinutes
    )}.`;
  }

  const weekLabel = `${weekStart.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  })} – ${weekEnd.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })}`;

  return {
    weekStartKey,
    weekEndKey,
    weekLabel,
    isCurrentWeek: weekOffset === 0,
    totalMinutes,
    totalSessions,
    avgDailyMinutes,
    activeDaysCount,
    goalMetDaysCount,
    weeklyGoalCompletionPct,
    mostStudiedSubject,
    subjectDistribution,
    dailyBars,
    completedTasksCount: completedInWeek.length,
    completedTaskTitles: completedInWeek.map((t) => t.title),
    prevWeekMinutes,
    prevWeekSessions,
    minutesDeltaPct,
    sessionsDelta,
    improvementSummary,
  };
}

export function computeSummaryStats(
  sessions: FocusSessionRecord[],
  tasks: StudyTask[],
  dailyGoalMinutes: number
) {
  const now = new Date();
  const todayKey = toLocalDateKey(now.getTime());
  const weekStartMs = getStartOfWeek(now).getTime();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}`;

  let todayMinutes = 0;
  let todaySessions = 0;
  let weekMinutes = 0;
  let weekSessions = 0;
  let monthMinutes = 0;
  let monthSessions = 0;
  let totalMinutes = 0;

  for (const session of sessions) {
    totalMinutes += session.durationMinutes;
    if (session.dateKey === todayKey) {
      todayMinutes += session.durationMinutes;
      todaySessions += 1;
    }

    const [y, m, d] = session.dateKey.split('-').map(Number);
    const sessionDayMs = new Date(y, m - 1, d).getTime();
    if (sessionDayMs >= weekStartMs) {
      weekMinutes += session.durationMinutes;
      weekSessions += 1;
    }

    if (session.dateKey.startsWith(currentMonthKey)) {
      monthMinutes += session.durationMinutes;
      monthSessions += 1;
    }
  }

  const tasksCompletedToday = tasks.filter(
    (t) =>
      t.status === 'completed' &&
      t.completedAt &&
      toLocalDateKey(t.completedAt) === todayKey
  ).length;

  const pendingTasksCount = tasks.filter((t) => t.status === 'pending').length;
  const completedTasksCount = tasks.filter((t) => t.status === 'completed').length;
  const streaks = computeStreaks(sessions);
  const goalProgressPct = Math.min(
    100,
    Math.round((todayMinutes / Math.max(1, dailyGoalMinutes)) * 100)
  );

  return {
    todayMinutes,
    todaySessions,
    weekMinutes,
    weekSessions,
    monthMinutes,
    monthSessions,
    totalMinutes,
    totalSessions: sessions.length,
    tasksCompletedToday,
    pendingTasksCount,
    completedTasksCount,
    goalProgressPct,
    ...streaks,
  };
}
