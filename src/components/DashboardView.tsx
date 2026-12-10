import React, { useMemo } from 'react';
import {
  ArrowRight,
  Check,
  Clock,
  Flame,
  History,
  Lock,
  Play,
  Quote,
  RefreshCw,
  Target,
} from 'lucide-react';
import {
  ActiveTimerState,
  FocusSessionRecord,
  MotivationalQuote,
  NavSection,
  SettingsTab,
  StudyTask,
  StudyTemplate,
  TimerPreferences,
} from '../types/study';
import {
  buildDailyBars,
  formatClockTime,
  formatCountdown,
  formatMinutesReadable,
} from '../utils/analytics';
import { FocusBarChart } from './FocusBarChart';

interface DashboardViewProps {
  activeTimer: ActiveTimerState | null;
  remainingMs: number;
  timerSettings: TimerPreferences;
  sessions: FocusSessionRecord[];
  tasks: StudyTask[];
  templates: StudyTemplate[];
  summary: {
    todayMinutes: number;
    todaySessions: number;
    weekMinutes: number;
    totalSessions: number;
    tasksCompletedToday: number;
    pendingTasksCount: number;
    currentStreak: number;
    goalProgressPct: number;
  };
  dailyGoalMinutes: number;
  currentQuote: MotivationalQuote;
  onNavigate: (section: NavSection) => void;
  onOpenSettingsTab: (tab: SettingsTab) => void;
  onApplyTemplate: (template: StudyTemplate) => void;
  onFocusOnTask: (task: StudyTask) => void;
  onToggleTask: (taskId: string) => Promise<void>;
  onCycleQuote: () => Promise<void>;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  activeTimer,
  remainingMs,
  timerSettings,
  sessions,
  tasks,
  templates,
  summary,
  dailyGoalMinutes,
  currentQuote,
  onNavigate,
  onOpenSettingsTab,
  onApplyTemplate,
  onFocusOnTask,
  onToggleTask,
  onCycleQuote,
}) => {
  const weeklyBars = useMemo(() => buildDailyBars(sessions, 7), [sessions]);
  const pendingTasks = useMemo(
    () => tasks.filter((t) => t.status === 'pending').slice(0, 5),
    [tasks]
  );
  const recentSessions = useMemo(() => sessions.slice(0, 4), [sessions]);

  const defaultMinutesTotal =
    timerSettings.defaultFocusHours * 60 + timerSettings.defaultFocusMinutes;

  return (
    <div className="space-y-7">
      {/* Header Row: Calm Greeting & Streak */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-indigo-300">
            {new Date().toLocaleDateString([], {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            })}
          </p>
          <h1 className="mt-1 font-cursive text-4xl sm:text-5xl font-bold text-white text-balance">
            Quiet the noise, stay in focus
          </h1>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-300 tabular-nums shrink-0">
          <Flame className="w-4 h-4 text-amber-400" aria-hidden="true" />
          <span>
            {summary.currentStreak}{' '}
            {summary.currentStreak === 1 ? 'day' : 'days'} study streak
          </span>
        </div>
      </div>

      {/* Row 1: Focus Timer Card + Today's Study Progress & Daily Goal */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Focus Timer Quick Card */}
        <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-6 flex flex-col justify-between gap-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-white">
                {activeTimer
                  ? activeTimer.mode === 'break'
                    ? 'Rest Break Active'
                    : 'Locked Focus Session'
                  : 'Focus Timer'}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {activeTimer
                  ? activeTimer.subjectName ||
                    activeTimer.taskTitle ||
                    'Session in progress'
                  : `Default block · ${formatMinutesReadable(
                      defaultMinutesTotal
                    )} · Locks on start`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('timer')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-300 hover:text-indigo-200 whitespace-nowrap shrink-0"
            >
              <span>Open Focus</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {activeTimer ? (
            <div className="flex flex-wrap items-center justify-between gap-4 py-2">
              <div className="flex items-center gap-3">
                {activeTimer.mode !== 'break' && (
                  <Lock className="w-5 h-5 text-indigo-400" aria-hidden="true" />
                )}
                <span className="text-4xl sm:text-5xl font-semibold text-white tabular-nums">
                  {formatCountdown(remainingMs)}
                </span>
              </div>
              <div className="text-xs text-slate-400 tabular-nums">
                Completes at {formatClockTime(activeTimer.endTimeMs)}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('timer')}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0"
                >
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>Start Focus Session</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenSettingsTab('templates')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/[0.08] px-4 py-2.5 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Manage Routines</span>
                </button>
              </div>

              {templates.length > 0 && (
                <div className="pt-3 border-t border-white/10">
                  <span className="block text-[11px] text-slate-400 mb-2">
                    Quick Apply Template
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {templates.slice(0, 3).map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => onApplyTemplate(tpl)}
                        className="px-3 py-1.5 rounded-lg border border-white/10 bg-white/[0.03] hover:bg-indigo-500/15 hover:border-indigo-400/40 text-xs text-slate-200 transition-colors whitespace-nowrap shrink-0"
                      >
                        {tpl.name} · {formatMinutesReadable(tpl.focusMinutes)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Today's Study Progress & Daily Goal */}
        <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-6 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-white">
                Today&apos;s Progress
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Daily goal · {formatMinutesReadable(dailyGoalMinutes)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenSettingsTab('goal')}
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-300 hover:text-indigo-200 whitespace-nowrap shrink-0"
            >
              <Target className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Adjust goal</span>
            </button>
          </div>

          <div>
            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-semibold text-white tabular-nums">
                {formatMinutesReadable(summary.todayMinutes)}
              </span>
              <span className="text-xs text-slate-400 tabular-nums">
                {summary.goalProgressPct}% of target
              </span>
            </div>
            <div className="mt-3 h-2 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-sky-400 transition-all duration-300"
                style={{ width: `${summary.goalProgressPct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-4 border-t border-white/10 text-center">
            <div>
              <div className="text-xl font-semibold text-white tabular-nums">
                {summary.todaySessions}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Sessions Today
              </div>
            </div>
            <div>
              <div className="text-xl font-semibold text-white tabular-nums">
                {summary.tasksCompletedToday}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Tasks Done
              </div>
            </div>
            <div>
              <div className="text-xl font-semibold text-white tabular-nums">
                {summary.totalSessions}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                All-Time Blocks
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Row 2: Pending Tasks + Recent Completed Sessions */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Pending Tasks */}
        <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-white">
                Pending Tasks
              </h2>
              <p className="text-xs text-slate-400">
                {summary.pendingTasksCount} remaining in queue
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-300 hover:text-indigo-200 whitespace-nowrap shrink-0"
            >
              <span>All Tasks</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {pendingTasks.length === 0 ? (
            <div className="p-8 flex-1 flex flex-col items-center justify-center text-center">
              <p className="text-sm text-slate-200 font-medium">
                No pending study tasks
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Add assignments in the Tasks tab to track and focus on them.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.07]">
              {pendingTasks.map((task) => (
                <li
                  key={task.id}
                  className="px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.025] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => void onToggleTask(task.id)}
                      aria-label={`Mark "${task.title}" completed`}
                      className="w-5 h-5 rounded-md border border-slate-500 hover:border-indigo-400 flex items-center justify-center shrink-0 transition-colors"
                    >
                      <Check className="w-3 h-3 opacity-0" aria-hidden="true" />
                    </button>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-100 truncate">
                        {task.title}
                      </div>
                      <div className="text-xs text-slate-400">
                        {task.subject} · {formatMinutesReadable(task.estimatedMinutes)}
                      </div>
                    </div>
                  </div>

                  {!activeTimer && (
                    <button
                      type="button"
                      onClick={() => onFocusOnTask(task)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-400/30 bg-indigo-500/10 hover:bg-indigo-500/20 px-2.5 py-1.5 text-xs font-medium text-indigo-200 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                      <span>Focus</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Recent Completed Sessions */}
        <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-indigo-400" aria-hidden="true" />
              <div>
                <h2 className="text-base font-semibold text-white">
                  Recent Sessions
                </h2>
                <p className="text-xs text-slate-400">
                  Latest completed focus blocks
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-300 hover:text-indigo-200 whitespace-nowrap shrink-0"
            >
              <span>Full History</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {recentSessions.length === 0 ? (
            <div className="p-8 flex-1 flex flex-col items-center justify-center text-center">
              <Clock className="w-6 h-6 text-slate-500 mb-2" aria-hidden="true" />
              <p className="text-sm text-slate-200 font-medium">
                No completed sessions yet
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Finished focus blocks will appear here automatically.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.07]">
              {recentSessions.map((session) => (
                <li
                  key={session.id}
                  className="px-6 py-3.5 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-100 truncate">
                      {session.taskTitle || 'Deep Study Block'}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5 tabular-nums">
                      {session.subjectName || 'General Study'} ·{' '}
                      {new Date(session.endTimeMs).toLocaleDateString([], {
                        month: 'short',
                        day: 'numeric',
                      })}{' '}
                      at {formatClockTime(session.endTimeMs)}
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-indigo-300 tabular-nums shrink-0">
                    {formatMinutesReadable(session.durationMinutes)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Row 3: Compact Weekly Progress Summary + Motivational Quote */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-white">
                Weekly Progress Summary
              </h2>
              <p className="text-xs text-slate-400">
                This week · {formatMinutesReadable(summary.weekMinutes)} total
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-300 hover:text-indigo-200 whitespace-nowrap shrink-0"
            >
              <span>Weekly Report</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <FocusBarChart
            data={weeklyBars}
            heightClass="h-48"
            emptyActionLabel="Start First Session"
            onEmptyAction={() => onNavigate('timer')}
          />
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Quote className="w-3.5 h-3.5 text-indigo-400" aria-hidden="true" />
              <span>{currentQuote.context}</span>
            </div>
            <button
              type="button"
              onClick={() => void onCycleQuote()}
              aria-label="Show next motivational quote"
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Next</span>
            </button>
          </div>

          <blockquote className="my-4">
            <p className="font-cursive text-2xl sm:text-3xl text-slate-100 leading-snug">
              &ldquo;{currentQuote.text}&rdquo;
            </p>
            <footer className="mt-3 text-xs font-medium text-slate-400">
              — {currentQuote.author}
            </footer>
          </blockquote>
        </div>
      </section>
    </div>
  );
};
