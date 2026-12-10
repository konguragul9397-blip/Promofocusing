import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Database,
  Download,
  FileJson,
} from 'lucide-react';
import {
  buildStudyBackupPayload,
  downloadJsonBackupFile,
  formatStudyBackupFilename,
} from '../services/dataExport';
import {
  FocusSessionRecord,
  StudySubject,
  StudyTask,
  StudyTemplate,
  TimerPreferences,
} from '../types/study';
import { computeSummaryStats, formatMinutesReadable } from '../utils/analytics';

interface DataBackupSectionProps {
  sessions: FocusSessionRecord[];
  tasks: StudyTask[];
  subjects: StudySubject[];
  templates: StudyTemplate[];
  dailyGoalMinutes: number;
  timerSettings: TimerPreferences;
}

export const DataBackupSection: React.FC<DataBackupSectionProps> = ({
  sessions,
  tasks,
  subjects,
  templates,
  dailyGoalMinutes,
  timerSettings,
}) => {
  const [exportStatus, setExportStatus] = useState<{
    filename: string;
    bytes: number;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const summary = useMemo(
    () => computeSummaryStats(sessions, tasks, dailyGoalMinutes),
    [sessions, tasks, dailyGoalMinutes]
  );

  const handleExportJson = () => {
    setErrorMsg(null);
    try {
      const payload = buildStudyBackupPayload({
        sessions,
        tasks,
        subjects,
        templates,
        dailyGoalMinutes,
        timerSettings,
      });
      const result = downloadJsonBackupFile(payload);
      setExportStatus({
        filename: result.filename,
        bytes: result.bytes,
      });
    } catch {
      setErrorMsg(
        'Could not start file download in this browser. Try Copy JSON below.'
      );
    }
  };

  const handleCopyJson = async () => {
    setErrorMsg(null);
    try {
      const payload = buildStudyBackupPayload({
        sessions,
        tasks,
        subjects,
        templates,
        dailyGoalMinutes,
        timerSettings,
      });
      const jsonText = JSON.stringify(payload, null, 2);
      await navigator.clipboard.writeText(jsonText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setErrorMsg('Clipboard access is unavailable. Use Export JSON Backup instead.');
    }
  };

  const formattedSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  };

  const previewFilename = formatStudyBackupFilename();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left 7 columns: Export Action & Backup Summary */}
      <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-6 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-white">
              Export Study Backup (JSON)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
              Download a complete portable backup of all your focus sessions,
              tasks, and study analytics directly from local device storage.
            </p>
          </div>
          <FileJson
            className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5"
            aria-hidden="true"
          />
        </div>

        {/* Counts Overview */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl border border-white/10 bg-[#06080f]/80 p-3.5">
            <div className="text-[11px] text-slate-400">Sessions</div>
            <div className="text-lg font-semibold text-white tabular-nums mt-0.5">
              {sessions.length}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#06080f]/80 p-3.5">
            <div className="text-[11px] text-slate-400">Tasks</div>
            <div className="text-lg font-semibold text-white tabular-nums mt-0.5">
              {tasks.length}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#06080f]/80 p-3.5">
            <div className="text-[11px] text-slate-400">Study Time</div>
            <div className="text-lg font-semibold text-white tabular-nums mt-0.5">
              {formatMinutesReadable(summary.totalMinutes)}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#06080f]/80 p-3.5">
            <div className="text-[11px] text-slate-400">Current Streak</div>
            <div className="text-lg font-semibold text-white tabular-nums mt-0.5">
              {summary.currentStreak}d
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-slate-400">Target Backup File</span>
          <span className="font-mono text-slate-200">{previewFilename}</span>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-5 py-2.5 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export JSON Backup</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopyJson()}
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 px-4 py-2.5 text-xs font-medium text-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                <span>Copied JSON</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Copy JSON</span>
              </>
            )}
          </button>
        </div>

        {exportStatus && (
          <div
            role="status"
            className="rounded-xl border border-emerald-500/30 bg-emerald-950/25 p-3.5 flex items-start gap-2.5 text-xs text-emerald-100"
          >
            <CheckCircle2
              className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div>
              <span className="font-semibold">Backup exported cleanly.</span>{' '}
              <span className="text-emerald-200/80 font-mono">
                {exportStatus.filename} ({formattedSize(exportStatus.bytes)})
              </span>
            </div>
          </div>
        )}

        {errorMsg && (
          <p className="text-xs text-amber-300" role="alert">
            {errorMsg}
          </p>
        )}
      </div>

      {/* Right 5 columns: Included Schema Breakdown */}
      <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Database className="w-4 h-4 text-sky-400" aria-hidden="true" />
          <span>What&apos;s Included in the Backup</span>
        </div>

        <ul className="space-y-3 text-xs text-slate-300 leading-relaxed">
          <li className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
            <span className="block font-semibold text-white">
              All Study Sessions
            </span>
            <span className="text-[11px] text-slate-400">
              Complete session timestamps, durations, subjects, linked tasks,
              and Strict Focus counts.
            </span>
          </li>
          <li className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
            <span className="block font-semibold text-white">
              Tasks, Subjects &amp; Templates
            </span>
            <span className="text-[11px] text-slate-400">
              Pending and completed tasks, subject colors, reusable focus
              routines, daily goal, and timer defaults.
            </span>
          </li>
          <li className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
            <span className="block font-semibold text-white">
              Computed Study Analytics
            </span>
            <span className="text-[11px] text-slate-400">
              Streaks, totals, subject distribution, 30-day daily trend, 12-week
              trend, 6-month trend, and weekly summary report.
            </span>
          </li>
        </ul>

        <p className="text-[11px] text-slate-400 leading-relaxed">
          Exports happen 100% locally on your device—works offline without
          modifying or clearing your existing PromoFocus data.
        </p>
      </div>
    </div>
  );
};
