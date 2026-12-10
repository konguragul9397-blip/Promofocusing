import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  Minus,
  Target,
  TrendingUp,
} from 'lucide-react';
import { FocusSessionRecord, StudySubject, StudyTask } from '../types/study';
import {
  computeStreaks,
  computeWeeklyReport,
  formatMinutesReadable,
} from '../utils/analytics';
import { FocusBarChart } from './FocusBarChart';

interface WeeklyReportViewProps {
  sessions: FocusSessionRecord[];
  tasks: StudyTask[];
  subjects: StudySubject[];
  dailyGoalMinutes: number;
  onNavigateToTimer: () => void;
}

export const WeeklyReportView: React.FC<WeeklyReportViewProps> = ({
  sessions,
  tasks,
  subjects,
  dailyGoalMinutes,
  onNavigateToTimer,
}) => {
  const [weekOffset, setWeekOffset] = useState<number>(0);

  const report = useMemo(
    () =>
      computeWeeklyReport(
        sessions,
        tasks,
        subjects,
        dailyGoalMinutes,
        weekOffset
      ),
    [sessions, tasks, subjects, dailyGoalMinutes, weekOffset]
  );

  const streaks = useMemo(() => computeStreaks(sessions), [sessions]);

  const maxHistoryWeeks = 24;

  return (
    <div className="space-y-8">
      {/* Header + Week Selector */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-cursive text-4xl md:text-5xl font-bold text-slate-50">
            Weekly Study Report
          </h1>
          <p className="mt-1.5 text-sm text-slate-300 max-w-2xl">
            Verified weekly breakdown of study time, subject distribution, goal
            completion, and progress against the previous week.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#0b0e17]/85 backdrop-blur-xl p-1.5 self-start md:self-auto">
          <button
            type="button"
            onClick={() =>
              setWeekOffset((prev) => Math.min(maxHistoryWeeks, prev + 1))
            }
            disabled={weekOffset >= maxHistoryWeeks}
            aria-label="Previous week"
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 disabled:opacity-35 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <div className="px-2.5 text-center min-w-[175px]">
            <div className="text-xs font-semibold text-white tabular-nums">
              {report.weekLabel}
            </div>
            <div className="text-[11px] text-slate-400">
              {report.isCurrentWeek
                ? 'Current Week'
                : `${weekOffset} ${weekOffset === 1 ? 'week' : 'weeks'} ago`}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setWeekOffset((prev) => Math.max(0, prev - 1))}
            disabled={weekOffset === 0}
            aria-label="Next week"
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 disabled:opacity-35 transition-colors"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Productivity Improvement Banner */}
      <div className="rounded-2xl border border-indigo-400/20 bg-[#0b0e17]/82 backdrop-blur-xl p-5 md:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="p-2.5 rounded-xl bg-indigo-500/15 text-indigo-300 shrink-0">
            <TrendingUp className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">
              Week-over-Week Summary
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">
              {report.improvementSummary}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-6 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-white/10">
          <div>
            <div className="text-[11px] text-slate-400">Prior Week</div>
            <div className="text-base font-semibold text-slate-200 tabular-nums mt-0.5">
              {formatMinutesReadable(report.prevWeekMinutes)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Change</div>
            <div className="mt-0.5 flex items-center gap-1 text-base font-semibold tabular-nums">
              {report.minutesDeltaPct === null ? (
                <span className="text-slate-400 flex items-center gap-1">
                  <Minus className="w-4 h-4" aria-hidden="true" />
                  <span>—</span>
                </span>
              ) : report.minutesDeltaPct >= 0 ? (
                <span className="text-emerald-400 flex items-center gap-0.5">
                  <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  <span>+{report.minutesDeltaPct}%</span>
                </span>
              ) : (
                <span className="text-amber-400 flex items-center gap-0.5">
                  <ArrowDownRight className="w-4 h-4" aria-hidden="true" />
                  <span>{report.minutesDeltaPct}%</span>
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Primary Weekly KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Weekly Focus</span>
            <Calendar className="w-4 h-4 text-indigo-400" aria-hidden="true" />
          </div>
          <div className="mt-3 text-3xl font-semibold text-white tabular-nums">
            {formatMinutesReadable(report.totalMinutes)}
          </div>
          <div className="mt-2 text-xs text-slate-400 tabular-nums">
            {report.totalSessions}{' '}
            {report.totalSessions === 1 ? 'session' : 'sessions'} · Avg{' '}
            {formatMinutesReadable(report.avgDailyMinutes)} / day
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Weekly Goal Completion</span>
            <Target className="w-4 h-4 text-sky-400" aria-hidden="true" />
          </div>
          <div className="mt-3 text-3xl font-semibold text-white tabular-nums">
            {report.weeklyGoalCompletionPct}%
          </div>
          <div className="mt-3 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-sky-400 transition-all duration-300"
              style={{ width: `${report.weeklyGoalCompletionPct}%` }}
            />
          </div>
          <div className="mt-2 text-xs text-slate-400 tabular-nums">
            {report.goalMetDaysCount} of 7 days met{' '}
            {formatMinutesReadable(dailyGoalMinutes)} target
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Top Studied Subject</span>
            <BookOpen className="w-4 h-4 text-purple-400" aria-hidden="true" />
          </div>
          <div className="mt-3 text-2xl font-semibold text-white truncate">
            {report.mostStudiedSubject
              ? report.mostStudiedSubject.subjectName
              : 'No data yet'}
          </div>
          <div className="mt-2 text-xs text-slate-400 tabular-nums">
            {report.mostStudiedSubject
              ? `${formatMinutesReadable(
                  report.mostStudiedSubject.minutes
                )} · ${report.mostStudiedSubject.percentage}% of week`
              : 'Select a subject when starting a session'}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Tasks &amp; Streak</span>
            <Flame className="w-4 h-4 text-amber-400" aria-hidden="true" />
          </div>
          <div className="mt-3 text-3xl font-semibold text-white tabular-nums">
            {report.completedTasksCount}{' '}
            <span className="text-sm font-normal text-slate-400">
              {report.completedTasksCount === 1 ? 'task done' : 'tasks done'}
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-400 tabular-nums">
            {report.activeDaysCount} active days · {streaks.currentStreak}d
            current streak
          </div>
        </div>
      </div>

      {/* Daily Minutes Chart + Subject Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">
                Daily Focus Breakdown
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Monday through Sunday study minutes for {report.weekLabel}
              </p>
            </div>
            <span className="text-xs text-slate-400 tabular-nums">
              Target · {formatMinutesReadable(dailyGoalMinutes)}/day
            </span>
          </div>

          <FocusBarChart
            data={report.dailyBars}
            heightClass="h-64"
            emptyActionLabel="Start a Focus Session"
            onEmptyAction={onNavigateToTimer}
          />
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-white">
              Subject-Wise Study Distribution
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Time allocation across your study subjects this week
            </p>

            {report.subjectDistribution.length === 0 ? (
              <div className="py-12 text-center">
                <p className="text-sm font-medium text-slate-200">
                  No subject sessions recorded this week
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Pick a subject on the Focus Timer to track subject distribution.
                </p>
              </div>
            ) : (
              <ul className="mt-6 space-y-4">
                {report.subjectDistribution.map((item) => (
                  <li key={item.subjectKey} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="font-medium text-slate-100 truncate">
                          {item.subjectName}
                        </span>
                      </div>
                      <span className="text-slate-300 tabular-nums shrink-0">
                        {formatMinutesReadable(item.minutes)} · {item.sessions}{' '}
                        {item.sessions === 1 ? 'session' : 'sessions'} (
                        {item.percentage}%)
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

          {/* Completed Tasks Digest */}
          <div className="mt-6 pt-5 border-t border-white/10">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span className="font-medium text-slate-200">
                Completed Tasks This Week
              </span>
              <span className="tabular-nums">{report.completedTasksCount}</span>
            </div>
            {report.completedTaskTitles.length === 0 ? (
              <p className="text-xs text-slate-500">
                No tasks marked completed during this week.
              </p>
            ) : (
              <ul className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
                {report.completedTaskTitles.slice(0, 6).map((title, idx) => (
                  <li
                    key={`${title}-${idx}`}
                    className="flex items-center gap-2 text-xs text-slate-300 truncate"
                  >
                    <CheckCircle2
                      className="w-3.5 h-3.5 text-emerald-400 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate">{title}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
