import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Clock,
  Flame,
  History,
  Search,
  Target,
  Trophy,
} from 'lucide-react';
import {
  AnalyticsGranularity,
  FocusSessionRecord,
  StudySubject,
} from '../types/study';
import {
  buildDailyBars,
  buildMonthlyBars,
  buildWeeklyBars,
  computeSubjectDistribution,
  formatClockTime,
  formatMinutesReadable,
} from '../utils/analytics';
import { FocusBarChart } from './FocusBarChart';

interface AnalyticsViewProps {
  sessions: FocusSessionRecord[];
  subjects: StudySubject[];
  summary: {
    todayMinutes: number;
    todaySessions: number;
    weekMinutes: number;
    weekSessions: number;
    monthMinutes: number;
    monthSessions: number;
    totalMinutes: number;
    totalSessions: number;
    currentStreak: number;
    longestStreak: number;
    activeDaysCount: number;
    goalProgressPct: number;
  };
  dailyGoalMinutes: number;
  onNavigateToTimer: () => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  sessions,
  subjects,
  summary,
  dailyGoalMinutes,
  onNavigateToTimer,
}) => {
  const [granularity, setGranularity] = useState<AnalyticsGranularity>('daily');
  const [historySearch, setHistorySearch] = useState('');

  const chartData = useMemo(() => {
    if (granularity === 'daily') return buildDailyBars(sessions, 7);
    if (granularity === 'weekly') return buildWeeklyBars(sessions, 8);
    return buildMonthlyBars(sessions, 6);
  }, [granularity, sessions]);

  const subjectBreakdown = useMemo(
    () => computeSubjectDistribution(sessions, subjects),
    [sessions, subjects]
  );

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter(
      (s) =>
        (s.taskTitle || 'General Deep Study').toLowerCase().includes(q) ||
        (s.subjectName || 'General Study').toLowerCase().includes(q) ||
        s.dateKey.includes(q)
    );
  }, [sessions, historySearch]);

  const avgSessionMinutes =
    summary.totalSessions > 0
      ? Math.round(summary.totalMinutes / summary.totalSessions)
      : 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-cursive text-4xl md:text-5xl font-bold text-slate-50">
            Study Analytics
          </h1>
          <p className="mt-1.5 text-sm text-slate-300 max-w-2xl">
            Real-time metrics across days, weeks, months, and subjects based
            strictly on your completed focus sessions.
          </p>
        </div>
        <div className="text-xs text-slate-400 tabular-nums">
          All-time total · {formatMinutesReadable(summary.totalMinutes)} across{' '}
          {summary.totalSessions}{' '}
          {summary.totalSessions === 1 ? 'session' : 'sessions'}
        </div>
      </div>

      {/* Period & Session Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Today&apos;s Focus</span>
            <Clock className="w-4 h-4 text-indigo-400" aria-hidden="true" />
          </div>
          <div className="mt-3 text-3xl font-semibold text-white tabular-nums">
            {formatMinutesReadable(summary.todayMinutes)}
          </div>
          <div className="mt-3 w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-indigo-500 rounded-full transition-all duration-300"
              style={{ width: `${summary.goalProgressPct}%` }}
            />
          </div>
          <div className="mt-2 text-xs text-slate-400 tabular-nums">
            {summary.todaySessions}{' '}
            {summary.todaySessions === 1 ? 'session' : 'sessions'} ·{' '}
            {summary.goalProgressPct}% of {formatMinutesReadable(dailyGoalMinutes)} goal
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Weekly &amp; Monthly</span>
            <Calendar className="w-4 h-4 text-sky-400" aria-hidden="true" />
          </div>
          <div className="mt-3 text-3xl font-semibold text-white tabular-nums">
            {formatMinutesReadable(summary.weekMinutes)}
          </div>
          <div className="mt-3 text-xs text-slate-400 tabular-nums space-y-1">
            <div>
              This week · {summary.weekSessions}{' '}
              {summary.weekSessions === 1 ? 'session' : 'sessions'}
            </div>
            <div>
              This month · {formatMinutesReadable(summary.monthMinutes)} (
              {summary.monthSessions}{' '}
              {summary.monthSessions === 1 ? 'session' : 'sessions'})
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Completed Sessions</span>
            <Trophy className="w-4 h-4 text-emerald-400" aria-hidden="true" />
          </div>
          <div className="mt-3 text-3xl font-semibold text-white tabular-nums">
            {summary.totalSessions}
          </div>
          <div className="mt-3 flex items-center gap-2 text-xs text-slate-400 tabular-nums">
            <span>Avg block · {formatMinutesReadable(avgSessionMinutes)}</span>
            <span aria-hidden="true">·</span>
            <span>{summary.activeDaysCount} active days</span>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Study Streak</span>
            <Flame className="w-4 h-4 text-amber-400" aria-hidden="true" />
          </div>
          <div className="mt-3 text-3xl font-semibold text-white tabular-nums">
            {summary.currentStreak}{' '}
            <span className="text-base font-normal text-slate-400">
              {summary.currentStreak === 1 ? 'day' : 'days'}
            </span>
          </div>
          <div className="mt-3 flex items-center gap-2 text-xs text-slate-400 tabular-nums">
            <Target className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            <span>Longest streak · {summary.longestStreak} days</span>
          </div>
        </div>
      </div>

      {/* Main Bar Chart + Subject Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-8 rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-white">
                Focus Minutes Distribution
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {granularity === 'daily'
                  ? 'Last 7 days of recorded study minutes'
                  : granularity === 'weekly'
                  ? 'Last 8 weeks of recorded study minutes'
                  : 'Last 6 months of recorded study minutes'}
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Analytics timeframe"
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#06080f] border border-white/10 self-start"
            >
              {(
                [
                  { id: 'daily', label: 'Daily' },
                  { id: 'weekly', label: 'Weekly' },
                  { id: 'monthly', label: 'Monthly' },
                ] as { id: AnalyticsGranularity; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={granularity === tab.id}
                  onClick={() => setGranularity(tab.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    granularity === tab.id
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <FocusBarChart
            data={chartData}
            heightClass="h-72"
            emptyActionLabel="Start a Focus Session"
            onEmptyAction={onNavigateToTimer}
          />
        </div>

        {/* All-Time Subject Breakdown */}
        <div className="lg:col-span-4 rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-6 flex flex-col">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-indigo-400" aria-hidden="true" />
            <h2 className="text-base font-semibold text-white">
              Focus by Subject
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Cumulative time per study subject
          </p>

          {subjectBreakdown.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-10">
              <p className="text-xs font-medium text-slate-300">
                No subject logs yet
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                Complete a session with a subject selected to see time allocation.
              </p>
            </div>
          ) : (
            <ul className="mt-5 space-y-4">
              {subjectBreakdown.map((item) => (
                <li key={item.subjectKey} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-slate-200 font-medium truncate">
                        {item.subjectName}
                      </span>
                    </div>
                    <span className="text-slate-400 tabular-nums shrink-0">
                      {formatMinutesReadable(item.minutes)} · {item.sessions}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${item.percentage}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Study History Table */}
      <div className="rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl overflow-hidden">
        <div className="p-5 md:p-6 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <History className="w-4 h-4 text-indigo-400" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-white">
                Completed Session History
              </h2>
              <p className="text-xs text-slate-400">
                Chronological ledger of all finished focus blocks
              </p>
            </div>
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="Filter by subject, topic, or date"
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              aria-label="Filter study history"
              className="w-full rounded-lg border border-white/10 bg-[#06080f] pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        {filteredHistory.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-200">
              {sessions.length === 0
                ? 'No completed sessions recorded yet.'
                : 'No sessions match your filter.'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {sessions.length === 0
                ? 'Start a locked focus session to begin building your study log.'
                : 'Try a different date, subject, or topic search.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-[11px] font-medium text-slate-400">
                  <th className="py-3 px-5">Date</th>
                  <th className="py-3 px-5">Subject</th>
                  <th className="py-3 px-5">Study Topic / Linked Task</th>
                  <th className="py-3 px-5">Time Window</th>
                  <th className="py-3 px-5 text-right">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.07] text-sm">
                {filteredHistory.map((session) => (
                  <tr
                    key={session.id}
                    className="hover:bg-white/[0.025] transition-colors"
                  >
                    <td className="py-3 px-5 text-xs text-slate-300 tabular-nums whitespace-nowrap">
                      {new Date(session.endTimeMs).toLocaleDateString([], {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="py-3 px-5 text-xs text-slate-300 whitespace-nowrap">
                      {session.subjectName || 'General Study'}
                    </td>
                    <td className="py-3 px-5 text-slate-100 font-medium max-w-xs truncate">
                      {session.taskTitle || 'Deep Study Block'}
                    </td>
                    <td className="py-3 px-5 text-xs text-slate-400 tabular-nums whitespace-nowrap">
                      {formatClockTime(session.startTimeMs)} –{' '}
                      {formatClockTime(session.endTimeMs)}
                    </td>
                    <td className="py-3 px-5 text-right font-semibold text-indigo-300 tabular-nums whitespace-nowrap">
                      {formatMinutesReadable(session.durationMinutes)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
