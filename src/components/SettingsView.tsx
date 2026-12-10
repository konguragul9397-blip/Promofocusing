import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Clock,
  Database,
  Eye,
  Gauge,
  ImagePlus,
  Layers,
  Lock,
  MessageSquare,
  Palette,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Smartphone,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { DataBackupSection } from './DataBackupSection';
import { FeedbackSection } from './FeedbackSection';
import { PWAInstallButton } from './PWAInstallButton';
import { StrictFocusSection } from './StrictFocusSection';
import { SUBJECT_COLOR_PALETTE } from '../data/defaults';
import {
  DEFAULT_THEME_CUSTOMIZATION,
  getThemeById,
  STUDY_THEMES,
} from '../data/themes';
import {
  FeedbackCategory,
  FeedbackEntry,
  FocusSessionRecord,
  SettingsTab,
  StrictFocusPreferences,
  StudySubject,
  StudyTask,
  StudyTemplate,
  ThemeCustomization,
  TimerPreferences,
} from '../types/study';
import {
  computeSubjectDistribution,
  formatMinutesReadable,
} from '../utils/analytics';
import { Immersive3DBackground } from './Immersive3DBackground';

interface SettingsViewProps {
  initialTab?: SettingsTab;
  timerSettings: TimerPreferences;
  strictFocus: StrictFocusPreferences;
  dailyGoalMinutes: number;
  todayMinutes: number;
  subjects: StudySubject[];
  sessions: FocusSessionRecord[];
  tasks: StudyTask[];
  templates: StudyTemplate[];
  feedbackEntries: FeedbackEntry[];
  appliedTheme: ThemeCustomization;
  isTimerLocked: boolean;
  onUpdateTimerSettings: (patch: Partial<TimerPreferences>) => Promise<void>;
  onUpdateStrictFocus: (patch: Partial<StrictFocusPreferences>) => Promise<void>;
  onUpdateDailyGoal: (minutes: number) => Promise<void>;
  onCreateSubject: (name: string, color: string) => Promise<void>;
  onUpdateSubject: (id: string, name: string, color: string) => Promise<void>;
  onDeleteSubject: (id: string) => Promise<void>;
  onLiveThemePreview: (draft: ThemeCustomization | null) => void;
  onApplyTheme: (customization: ThemeCustomization) => Promise<void>;
  onResetTheme: () => Promise<void>;
  onCreateTemplate: (input: {
    name: string;
    description: string;
    focusMinutes: number;
    breakMinutes: number;
    subjectId?: string;
    subjectName?: string;
    defaultTaskTitle?: string;
  }) => Promise<void>;
  onUpdateTemplate: (
    id: string,
    patch: Partial<Omit<StudyTemplate, 'id' | 'createdAt'>>
  ) => Promise<void>;
  onDeleteTemplate: (id: string) => Promise<void>;
  onApplyTemplateToTimer: (template: StudyTemplate) => void;
  onSubmitFeedback: (input: {
    category: FeedbackCategory;
    title: string;
    description: string;
    email?: string;
    includeDiagnostics: boolean;
    status?: 'saved' | 'sent';
  }) => Promise<FeedbackEntry | null>;
  onMarkFeedbackSent: (id: string) => Promise<void>;
  onDeleteFeedback: (id: string) => Promise<void>;
}

const SETTINGS_TABS: {
  id: SettingsTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'timer', label: 'Timer Settings', icon: Clock },
  { id: 'strict', label: 'Strict Focus', icon: Shield },
  { id: 'goal', label: 'Daily Study Goal', icon: Target },
  { id: 'subjects', label: 'Subjects', icon: BookOpen },
  { id: 'themes', label: '3D Themes', icon: Palette },
  { id: 'templates', label: 'Study Templates', icon: Layers },
  { id: 'backup', label: 'Data & Backup', icon: Database },
  { id: 'feedback', label: 'Feedback & Bugs', icon: MessageSquare },
];

async function compressImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
      img.onload = () => {
        const maxWidth = 1600;
        const maxHeight = 960;
        let { width, height } = img;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        if (height > maxHeight) {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Browser canvas unavailable for image optimization.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  initialTab = 'timer',
  timerSettings,
  strictFocus,
  dailyGoalMinutes,
  todayMinutes,
  subjects,
  sessions,
  tasks,
  templates,
  feedbackEntries,
  appliedTheme,
  isTimerLocked,
  onUpdateTimerSettings,
  onUpdateStrictFocus,
  onUpdateDailyGoal,
  onCreateSubject,
  onUpdateSubject,
  onDeleteSubject,
  onLiveThemePreview,
  onApplyTheme,
  onResetTheme,
  onCreateTemplate,
  onUpdateTemplate,
  onDeleteTemplate,
  onApplyTemplateToTimer,
  onSubmitFeedback,
  onMarkFeedbackSent,
  onDeleteFeedback,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);

  // 1. Timer Settings local form state
  const [timerDraft, setTimerDraft] = useState<TimerPreferences>(timerSettings);
  const [timerSavedMsg, setTimerSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setTimerDraft(timerSettings);
  }, [timerSettings]);

  // 2. Daily Study Goal local form state
  const [goalHours, setGoalHours] = useState<number>(
    Math.floor(dailyGoalMinutes / 60)
  );
  const [goalMins, setGoalMins] = useState<number>(dailyGoalMinutes % 60);
  const [goalSavedMsg, setGoalSavedMsg] = useState<string | null>(null);
  const [goalError, setGoalError] = useState<string | null>(null);

  useEffect(() => {
    setGoalHours(Math.floor(dailyGoalMinutes / 60));
    setGoalMins(dailyGoalMinutes % 60);
  }, [dailyGoalMinutes]);

  // 3. Subject Management state
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectColor, setNewSubjectColor] = useState(SUBJECT_COLOR_PALETTE[0]);
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [editSubjectName, setEditSubjectName] = useState('');
  const [editSubjectColor, setEditSubjectColor] = useState(
    SUBJECT_COLOR_PALETTE[0]
  );

  const subjectStats = useMemo(() => {
    const dist = computeSubjectDistribution(sessions, subjects);
    return new Map(dist.map((d) => [d.subjectKey, d]));
  }, [sessions, subjects]);

  // 4. Theme Studio state
  const [themeDraft, setThemeDraft] = useState<ThemeCustomization>(appliedTheme);
  const [previewWorkspaceBackdrop, setPreviewWorkspaceBackdrop] = useState(true);
  const [themeSavedMsg, setThemeSavedMsg] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [failedThumbIds, setFailedThumbIds] = useState<Record<string, boolean>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setThemeDraft(appliedTheme);
  }, [appliedTheme]);

  useEffect(() => {
    if (activeTab === 'themes' && previewWorkspaceBackdrop) {
      onLiveThemePreview(themeDraft);
    } else {
      onLiveThemePreview(null);
    }
    return () => {
      onLiveThemePreview(null);
    };
  }, [activeTab, previewWorkspaceBackdrop, themeDraft, onLiveThemePreview]);

  // 5. Study Templates state
  const [tplName, setTplName] = useState('');
  const [tplDesc, setTplDesc] = useState('');
  const [tplFocusMins, setTplFocusMins] = useState(50);
  const [tplBreakMins, setTplBreakMins] = useState(10);
  const [tplSubjectId, setTplSubjectId] = useState(subjects[0]?.id ?? '');
  const [tplTaskTitle, setTplTaskTitle] = useState('');
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [templateNotice, setTemplateNotice] = useState<string | null>(null);

  const systemPrefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  // Handlers
  const handleSaveTimerSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const totalDefault =
      timerDraft.defaultFocusHours * 60 + timerDraft.defaultFocusMinutes;
    if (totalDefault <= 0) {
      setTimerSavedMsg('Default focus duration must be at least 1 minute.');
      return;
    }
    await onUpdateTimerSettings(timerDraft);
    setTimerSavedMsg('Timer preferences saved.');
    window.setTimeout(() => setTimerSavedMsg(null), 2500);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const total = goalHours * 60 + goalMins;
    if (total < 15 || total > 720) {
      setGoalError('Daily target must be between 15 minutes and 12 hours.');
      return;
    }
    setGoalError(null);
    await onUpdateDailyGoal(total);
    setGoalSavedMsg('Daily study goal updated.');
    window.setTimeout(() => setGoalSavedMsg(null), 2500);
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjectName.trim()) return;
    await onCreateSubject(newSubjectName, newSubjectColor);
    setNewSubjectName('');
  };

  const handleCustomBgUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Please select a valid image file (PNG, JPG, or WebP).');
      return;
    }
    try {
      setUploadError(null);
      const dataUrl = await compressImageFileToDataUrl(file);
      setThemeDraft((prev) => ({
        ...prev,
        themeId: 'custom',
        customImageDataUrl: dataUrl,
      }));
      setThemeSavedMsg(null);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Unable to process image upload.'
      );
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleApplyTheme = async () => {
    await onApplyTheme(themeDraft);
    setThemeSavedMsg('Theme and atmosphere settings applied and saved.');
    window.setTimeout(() => setThemeSavedMsg(null), 2600);
  };

  const handleResetTheme = async () => {
    setThemeDraft(DEFAULT_THEME_CUSTOMIZATION);
    await onResetTheme();
    setThemeSavedMsg('Restored default 3D theme settings.');
    window.setTimeout(() => setThemeSavedMsg(null), 2600);
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplName.trim()) return;
    const subj = subjects.find((s) => s.id === tplSubjectId);
    if (editingTemplateId) {
      await onUpdateTemplate(editingTemplateId, {
        name: tplName,
        description: tplDesc,
        focusMinutes: tplFocusMins,
        breakMinutes: tplBreakMins,
        subjectId: subj?.id,
        subjectName: subj?.name || 'General Study',
        defaultTaskTitle: tplTaskTitle.trim() || undefined,
      });
      setEditingTemplateId(null);
      setTemplateNotice('Study template updated.');
    } else {
      await onCreateTemplate({
        name: tplName,
        description: tplDesc,
        focusMinutes: tplFocusMins,
        breakMinutes: tplBreakMins,
        subjectId: subj?.id,
        subjectName: subj?.name || 'General Study',
        defaultTaskTitle: tplTaskTitle,
      });
      setTemplateNotice('Study template created.');
    }
    setTplName('');
    setTplDesc('');
    setTplFocusMins(50);
    setTplBreakMins(10);
    setTplTaskTitle('');
    window.setTimeout(() => setTemplateNotice(null), 2500);
  };

  const startEditTemplate = (tpl: StudyTemplate) => {
    setEditingTemplateId(tpl.id);
    setTplName(tpl.name);
    setTplDesc(tpl.description);
    setTplFocusMins(tpl.focusMinutes);
    setTplBreakMins(tpl.breakMinutes);
    setTplSubjectId(tpl.subjectId || '');
    setTplTaskTitle(tpl.defaultTaskTitle || '');
  };

  const targetTotalMinutes = Math.max(15, goalHours * 60 + goalMins);
  const liveGoalPct = Math.min(
    100,
    Math.round((todayMinutes / targetTotalMinutes) * 100)
  );
  const ringRadius = 74;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - liveGoalPct / 100);

  const selectedThemeDef = getThemeById(themeDraft.themeId);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-cursive text-4xl md:text-5xl font-bold text-slate-50">
          Workspace Settings
        </h1>
        <p className="mt-1.5 text-sm text-slate-300 max-w-2xl">
          Customize focus timer defaults, daily goals, study subjects, reusable
          routines, and your 3D study atmosphere.
        </p>
      </div>

      {/* Settings Category Navigation */}
      <div
        role="tablist"
        aria-label="Settings sections"
        className="flex flex-wrap gap-2 border-b border-white/10 pb-4"
      >
        {SETTINGS_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                isActive
                  ? 'bg-indigo-600 text-white border-indigo-400/50'
                  : 'bg-[#0b0e17]/75 text-slate-300 border-white/10 hover:text-white hover:bg-white/10'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* SECTION 1: TIMER SETTINGS */}
      {activeTab === 'timer' && (
        <form
          onSubmit={handleSaveTimerSettings}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
        >
          <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-6 space-y-6">
            <div>
              <h2 className="text-base font-semibold text-white">
                Focus &amp; Break Defaults
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Configure your default session lengths and automatic break flow.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="set-def-hours"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Default Focus Hours
                </label>
                <input
                  id="set-def-hours"
                  type="number"
                  min={0}
                  max={12}
                  value={timerDraft.defaultFocusHours}
                  onChange={(e) =>
                    setTimerDraft((p) => ({
                      ...p,
                      defaultFocusHours: Math.max(
                        0,
                        Math.min(12, parseInt(e.target.value || '0', 10) || 0)
                      ),
                    }))
                  }
                  className="w-full rounded-lg border border-white/10 bg-[#06080f] px-3.5 py-2.5 text-sm text-white tabular-nums focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label
                  htmlFor="set-def-mins"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Default Focus Minutes
                </label>
                <input
                  id="set-def-mins"
                  type="number"
                  min={0}
                  max={59}
                  value={timerDraft.defaultFocusMinutes}
                  onChange={(e) =>
                    setTimerDraft((p) => ({
                      ...p,
                      defaultFocusMinutes: Math.max(
                        0,
                        Math.min(59, parseInt(e.target.value || '0', 10) || 0)
                      ),
                    }))
                  }
                  className="w-full rounded-lg border border-white/10 bg-[#06080f] px-3.5 py-2.5 text-sm text-white tabular-nums focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="set-short-break"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Short Break (Minutes)
                </label>
                <input
                  id="set-short-break"
                  type="number"
                  min={1}
                  max={60}
                  value={timerDraft.shortBreakMinutes}
                  onChange={(e) =>
                    setTimerDraft((p) => ({
                      ...p,
                      shortBreakMinutes: Math.max(
                        1,
                        Math.min(60, parseInt(e.target.value || '5', 10) || 5)
                      ),
                    }))
                  }
                  className="w-full rounded-lg border border-white/10 bg-[#06080f] px-3.5 py-2.5 text-sm text-white tabular-nums focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="set-long-break"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Long Break (Minutes)
                </label>
                <input
                  id="set-long-break"
                  type="number"
                  min={5}
                  max={90}
                  value={timerDraft.longBreakMinutes}
                  onChange={(e) =>
                    setTimerDraft((p) => ({
                      ...p,
                      longBreakMinutes: Math.max(
                        5,
                        Math.min(90, parseInt(e.target.value || '15', 10) || 15)
                      ),
                    }))
                  }
                  className="w-full rounded-lg border border-white/10 bg-[#06080f] px-3.5 py-2.5 text-sm text-white tabular-nums focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="set-long-interval"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Focus Sessions Before Long Break
              </label>
              <input
                id="set-long-interval"
                type="number"
                min={2}
                max={8}
                value={timerDraft.sessionsBeforeLongBreak}
                onChange={(e) =>
                  setTimerDraft((p) => ({
                    ...p,
                    sessionsBeforeLongBreak: Math.max(
                      2,
                      Math.min(8, parseInt(e.target.value || '4', 10) || 4)
                    ),
                  }))
                }
                className="w-full sm:w-44 rounded-lg border border-white/10 bg-[#06080f] px-3.5 py-2.5 text-sm text-white tabular-nums focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="space-y-3 pt-3 border-t border-white/10">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={timerDraft.autoStartBreak}
                  onChange={(e) =>
                    setTimerDraft((p) => ({
                      ...p,
                      autoStartBreak: e.target.checked,
                    }))
                  }
                  className="mt-0.5 w-4 h-4 rounded border-white/20 bg-[#06080f] accent-indigo-500"
                />
                <div>
                  <span className="block text-xs font-medium text-slate-200">
                    Automatically start rest break when focus finishes
                  </span>
                  <span className="block text-[11px] text-slate-400">
                    Transitions straight into a short or long break once a locked
                    study session reaches zero.
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={timerDraft.completionChimeEnabled}
                  onChange={(e) =>
                    setTimerDraft((p) => ({
                      ...p,
                      completionChimeEnabled: e.target.checked,
                    }))
                  }
                  className="mt-0.5 w-4 h-4 rounded border-white/20 bg-[#06080f] accent-indigo-500"
                />
                <div>
                  <span className="block text-xs font-medium text-slate-200">
                    Play harmonic completion chime
                  </span>
                  <span className="block text-[11px] text-slate-400">
                    Gentle acoustic chord played when a focus block or break ends.
                  </span>
                </div>
              </label>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-emerald-300 font-medium">
                {timerSavedMsg || ''}
              </span>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-5 py-2.5 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Save Timer Settings</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-2xl border border-indigo-400/20 bg-[#0b0e17]/82 backdrop-blur-xl p-6 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Lock className="w-4 h-4 text-indigo-400" aria-hidden="true" />
                <span>Locked Focus Guarantee</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                PromoFocus 3.0 enforces strict focus commitment. Whenever a
                focus session starts, pause, stop, cancel, and reset controls
                remain disabled until the timestamped countdown finishes
                naturally.
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                Completed sessions are logged automatically—even if you refresh
                the page or close your tab before completion.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-6 space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Smartphone
                  className="w-4 h-4 text-sky-400"
                  aria-hidden="true"
                />
                <span>Install &amp; Offline App</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Install PromoFocus 3.0 on Android, Windows, macOS, or iOS to
                launch in a dedicated standalone window with offline study timer,
                tasks, analytics, and local storage persistence.
              </p>
              <PWAInstallButton variant="settings" />
            </div>
          </div>
        </form>
      )}

      {/* SECTION 1B: STRICT FOCUS & ANDROID CAPABILITIES */}
      {activeTab === 'strict' && (
        <StrictFocusSection
          strictFocus={strictFocus}
          isTimerLocked={isTimerLocked}
          onUpdateStrictFocus={onUpdateStrictFocus}
        />
      )}

      {/* SECTION 2: DAILY STUDY GOAL */}
      {activeTab === 'goal' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <form
            onSubmit={handleSaveGoal}
            className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-6 space-y-6 flex flex-col justify-between"
          >
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Daily Study Target
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Set how many hours and minutes you aim to study every day.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="goal-hours"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Hours
                  </label>
                  <input
                    id="goal-hours"
                    type="number"
                    min={0}
                    max={12}
                    value={goalHours}
                    onChange={(e) => {
                      setGoalHours(
                        Math.max(
                          0,
                          Math.min(12, parseInt(e.target.value || '0', 10) || 0)
                        )
                      );
                      setGoalError(null);
                    }}
                    className="w-full rounded-lg border border-white/10 bg-[#06080f] px-3.5 py-2.5 text-sm text-white tabular-nums focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label
                    htmlFor="goal-mins"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Minutes
                  </label>
                  <input
                    id="goal-mins"
                    type="number"
                    min={0}
                    max={59}
                    value={goalMins}
                    onChange={(e) => {
                      setGoalMins(
                        Math.max(
                          0,
                          Math.min(59, parseInt(e.target.value || '0', 10) || 0)
                        )
                      );
                      setGoalError(null);
                    }}
                    className="w-full rounded-lg border border-white/10 bg-[#06080f] px-3.5 py-2.5 text-sm text-white tabular-nums focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs text-slate-400 mb-2">
                  Quick Target Presets
                </span>
                <div className="flex flex-wrap gap-2">
                  {[60, 120, 180, 240, 360].map((presetMins) => (
                    <button
                      key={presetMins}
                      type="button"
                      onClick={() => {
                        setGoalHours(Math.floor(presetMins / 60));
                        setGoalMins(presetMins % 60);
                        setGoalError(null);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-xs text-slate-200 tabular-nums transition-colors"
                    >
                      {formatMinutesReadable(presetMins)}
                    </button>
                  ))}
                </div>
              </div>

              {goalError && (
                <p className="text-xs text-rose-400" role="alert">
                  {goalError}
                </p>
              )}
            </div>

            <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-3">
              <span className="text-xs text-emerald-300 font-medium">
                {goalSavedMsg || ''}
              </span>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-5 py-2.5 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Save Daily Goal</span>
              </button>
            </div>
          </form>

          {/* Daily Goal Progress Ring */}
          <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-6 flex flex-col items-center justify-center text-center">
            <h3 className="text-sm font-semibold text-white">
              Today&apos;s Goal Progress
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Completed study time against your daily target
            </p>

            <div className="relative my-6 flex items-center justify-center">
              <svg className="w-48 h-48 -rotate-90" viewBox="0 0 176 176">
                <circle
                  cx="88"
                  cy="88"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(148,163,184,0.12)"
                  strokeWidth="12"
                />
                <circle
                  cx="88"
                  cy="88"
                  r={ringRadius}
                  fill="none"
                  stroke="#6366f1"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-[stroke-dashoffset] duration-300"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-semibold text-white tabular-nums">
                  {liveGoalPct}%
                </span>
                <span className="text-xs text-slate-400 mt-1 tabular-nums">
                  {formatMinutesReadable(todayMinutes)} /{' '}
                  {formatMinutesReadable(targetTotalMinutes)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: SUBJECT MANAGEMENT */}
      {activeTab === 'subjects' && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddSubject}
            className="rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-5 md:p-6 flex flex-col md:flex-row md:items-end gap-4"
          >
            <div className="flex-1">
              <label
                htmlFor="new-subject-name"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                New Subject Name
              </label>
              <input
                id="new-subject-name"
                type="text"
                maxLength={48}
                required
                placeholder="e.g., Organic Chemistry, World History, Economics"
                value={newSubjectName}
                onChange={(e) => setNewSubjectName(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#06080f] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-300 mb-2">
                Accent Color
              </span>
              <div className="flex items-center gap-2">
                {SUBJECT_COLOR_PALETTE.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setNewSubjectColor(color)}
                    aria-label={`Select color ${color}`}
                    className={`w-7 h-7 rounded-lg border transition-transform ${
                      newSubjectColor === color
                        ? 'border-white scale-110'
                        : 'border-white/15 opacity-75 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={!newSubjectName.trim()}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-4 py-2.5 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Subject</span>
            </button>
          </form>

          <div className="rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl overflow-hidden">
            {subjects.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm font-medium text-slate-200">
                  No subjects configured yet
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Add your courses above to track study time separately per
                  subject.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-white/10">
                {subjects.map((subj) => {
                  const stats = subjectStats.get(subj.id);
                  const isEditing = editingSubjectId === subj.id;

                  if (isEditing) {
                    return (
                      <li
                        key={subj.id}
                        className="p-4 md:p-5 flex flex-wrap items-center justify-between gap-4 bg-white/[0.02]"
                      >
                        <div className="flex flex-wrap items-center gap-3 flex-1">
                          <input
                            type="text"
                            value={editSubjectName}
                            onChange={(e) => setEditSubjectName(e.target.value)}
                            aria-label="Edit subject name"
                            className="rounded-lg border border-white/15 bg-[#06080f] px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                          />
                          <div className="flex items-center gap-1.5">
                            {SUBJECT_COLOR_PALETTE.map((color) => (
                              <button
                                key={color}
                                type="button"
                                onClick={() => setEditSubjectColor(color)}
                                className={`w-6 h-6 rounded-md border ${
                                  editSubjectColor === color
                                    ? 'border-white scale-110'
                                    : 'border-white/15 opacity-70'
                                }`}
                                style={{ backgroundColor: color }}
                              />
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingSubjectId(null)}
                            className="px-3 py-1.5 rounded-lg border border-white/10 text-xs text-slate-300 hover:text-white"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await onUpdateSubject(
                                subj.id,
                                editSubjectName,
                                editSubjectColor
                              );
                              setEditingSubjectId(null);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-indigo-600 text-xs font-medium text-white"
                          >
                            Save
                          </button>
                        </div>
                      </li>
                    );
                  }

                  return (
                    <li
                      key={subj.id}
                      className="px-5 py-4 flex items-center justify-between gap-4 hover:bg-white/[0.025] transition-colors"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span
                          className="w-3.5 h-3.5 rounded shrink-0"
                          style={{ backgroundColor: subj.color }}
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-white truncate">
                            {subj.name}
                          </div>
                          <div className="text-xs text-slate-400 tabular-nums mt-0.5">
                            {stats
                              ? `${formatMinutesReadable(stats.minutes)} · ${
                                  stats.sessions
                                } ${
                                  stats.sessions === 1 ? 'session' : 'sessions'
                                }`
                              : '0m · 0 sessions logged'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSubjectId(subj.id);
                            setEditSubjectName(subj.name);
                            setEditSubjectColor(subj.color);
                          }}
                          aria-label={`Edit ${subj.name}`}
                          className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteSubject(subj.id)}
                          aria-label={`Delete ${subj.name}`}
                          className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* SECTION 4: THEME SETTINGS (COMPLETE 3D GALLERY + CUSTOM UPLOAD) */}
      {activeTab === 'themes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: 7 3D Anime Environments + Custom Upload Card */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>7 Interactive 3D Anime Environments + Custom Backdrop</span>
              <span>Active · {getThemeById(appliedTheme.themeId).name}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {STUDY_THEMES.map((theme) => {
                const isSelected = themeDraft.themeId === theme.id;
                const isCurrentlyApplied = appliedTheme.themeId === theme.id;
                const thumbFailed = failedThumbIds[theme.id];

                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => {
                      setThemeDraft((prev) => ({ ...prev, themeId: theme.id }));
                      setThemeSavedMsg(null);
                    }}
                    className={`group text-left rounded-xl border overflow-hidden transition-all duration-200 ${
                      isSelected
                        ? 'border-indigo-400 bg-indigo-950/35 ring-1 ring-indigo-400/50'
                        : 'border-white/10 bg-[#0b0e17]/82 hover:border-white/25'
                    }`}
                  >
                    <div className="relative aspect-video w-full overflow-hidden bg-[#06070b]">
                      {!thumbFailed ? (
                        <img
                          src={theme.imagePath}
                          alt={theme.name}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedThumbIds((prev) => ({
                              ...prev,
                              [theme.id]: true,
                            }))
                          }
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-indigo-950 via-slate-900 to-black" />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#090c15]/90 via-transparent to-transparent" />
                      <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-slate-200 font-medium truncate">
                          {theme.atmosphereLabel}
                        </span>
                        {isCurrentlyApplied && (
                          <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold shrink-0">
                            <Check className="w-3 h-3" aria-hidden="true" />
                            <span>Applied</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-3.5">
                      <div className="text-sm font-semibold text-white truncate">
                        {theme.name}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5 truncate">
                        {theme.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}

              {/* Custom Background Upload Card */}
              <div
                className={`rounded-xl border overflow-hidden flex flex-col justify-between transition-all ${
                  themeDraft.themeId === 'custom'
                    ? 'border-indigo-400 bg-indigo-950/35 ring-1 ring-indigo-400/50'
                    : 'border-white/10 bg-[#0b0e17]/82'
                }`}
              >
                <div className="relative aspect-video w-full bg-[#06070b] flex items-center justify-center overflow-hidden">
                  {themeDraft.customImageDataUrl ? (
                    <img
                      src={themeDraft.customImageDataUrl}
                      alt="Custom uploaded study background"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="text-center px-4">
                      <ImagePlus
                        className="w-7 h-7 text-slate-500 mx-auto mb-2"
                        aria-hidden="true"
                      />
                      <span className="text-xs text-slate-400">
                        Upload your own background image
                      </span>
                    </div>
                  )}
                </div>

                <div className="p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white truncate">
                      Custom Background
                    </span>
                    {appliedTheme.themeId === 'custom' && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300 font-semibold">
                        <Check className="w-3 h-3" aria-hidden="true" />
                        <span>Applied</span>
                      </span>
                    )}
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleCustomBgUpload}
                    className="hidden"
                    id="custom-bg-upload"
                  />

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex-1 px-3 py-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-white transition-colors"
                    >
                      {themeDraft.customImageDataUrl
                        ? 'Replace Image'
                        : 'Upload Image'}
                    </button>
                    {themeDraft.customImageDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setThemeDraft((p) => ({
                            ...p,
                            themeId: 'anime-girl',
                            customImageDataUrl: null,
                          }))
                        }
                        aria-label="Remove custom background"
                        className="p-1.5 rounded-lg border border-white/10 text-slate-400 hover:text-rose-400"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  {uploadError && (
                    <p className="text-[11px] text-rose-400">{uploadError}</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Live 3D Preview + Atmosphere Controls + Apply Theme */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-2xl border border-white/15 bg-[#0b0e17]/85 overflow-hidden">
              <div className="relative aspect-video w-full">
                <Immersive3DBackground customization={themeDraft} mode="preview" />
                <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-4">
                  <div className="flex items-center justify-between text-[11px] text-slate-200">
                    <span>Live 3D Preview · Move pointer to tilt</span>
                    <span className="text-indigo-200">
                      {selectedThemeDef.subtitle}
                    </span>
                  </div>
                  <div>
                    <div className="font-cursive text-2xl font-bold text-white">
                      {selectedThemeDef.name}
                    </div>
                    <div className="text-[11px] text-slate-200/90 mt-0.5 line-clamp-2">
                      {selectedThemeDef.description}
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-4 py-3 border-t border-white/10 flex items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={previewWorkspaceBackdrop}
                    onChange={(e) => setPreviewWorkspaceBackdrop(e.target.checked)}
                    className="rounded border-white/20 bg-[#06080f] accent-indigo-500"
                  />
                  <Eye className="w-3.5 h-3.5 text-indigo-400" aria-hidden="true" />
                  <span>Preview live behind workspace</span>
                </label>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <SlidersHorizontal
                    className="w-4 h-4 text-indigo-400"
                    aria-hidden="true"
                  />
                  <span>Environment Controls</span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleResetTheme()}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor="s-bright" className="text-slate-300">
                    Background Brightness
                  </label>
                  <span className="text-slate-200 tabular-nums">
                    {Math.round(themeDraft.brightness * 100)}%
                  </span>
                </div>
                <input
                  id="s-bright"
                  type="range"
                  min={0.45}
                  max={1.35}
                  step={0.05}
                  value={themeDraft.brightness}
                  onChange={(e) =>
                    setThemeDraft((p) => ({
                      ...p,
                      brightness: parseFloat(e.target.value),
                    }))
                  }
                  className="w-full accent-indigo-500 h-1.5 bg-white/10 rounded-lg"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor="s-blur" className="text-slate-300">
                    Background Blur
                  </label>
                  <span className="text-slate-200 tabular-nums">
                    {themeDraft.blurPx}px
                  </span>
                </div>
                <input
                  id="s-blur"
                  type="range"
                  min={0}
                  max={12}
                  step={1}
                  value={themeDraft.blurPx}
                  onChange={(e) =>
                    setThemeDraft((p) => ({
                      ...p,
                      blurPx: parseInt(e.target.value, 10),
                    }))
                  }
                  className="w-full accent-indigo-500 h-1.5 bg-white/10 rounded-lg"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor="s-dark" className="text-slate-300">
                    Darkness Overlay
                  </label>
                  <span className="text-slate-200 tabular-nums">
                    {Math.round(themeDraft.darknessOverlay * 100)}%
                  </span>
                </div>
                <input
                  id="s-dark"
                  type="range"
                  min={0.25}
                  max={0.9}
                  step={0.05}
                  value={themeDraft.darknessOverlay}
                  onChange={(e) =>
                    setThemeDraft((p) => ({
                      ...p,
                      darknessOverlay: parseFloat(e.target.value),
                    }))
                  }
                  className="w-full accent-indigo-500 h-1.5 bg-white/10 rounded-lg"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor="s-anim" className="text-slate-300">
                    Animation &amp; Parallax Intensity
                  </label>
                  <span className="text-slate-200 tabular-nums">
                    {Math.round(themeDraft.animationIntensity * 100)}%
                  </span>
                </div>
                <input
                  id="s-anim"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={themeDraft.animationIntensity}
                  onChange={(e) =>
                    setThemeDraft((p) => ({
                      ...p,
                      animationIntensity: parseFloat(e.target.value),
                    }))
                  }
                  className="w-full accent-indigo-500 h-1.5 bg-white/10 rounded-lg"
                />
              </div>

              <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-3">
                <div className="flex items-start gap-2">
                  <Gauge
                    className="w-4 h-4 text-slate-400 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <label
                      htmlFor="s-perf"
                      className="text-xs font-medium text-slate-200 cursor-pointer"
                    >
                      Low-End Performance Mode
                    </label>
                    <p className="text-[11px] text-slate-400">
                      {systemPrefersReducedMotion
                        ? 'System reduced-motion preference is active'
                        : 'Reduces particles & pauses 3D tilt'}
                    </p>
                  </div>
                </div>
                <input
                  id="s-perf"
                  type="checkbox"
                  checked={themeDraft.performanceMode}
                  onChange={(e) =>
                    setThemeDraft((p) => ({
                      ...p,
                      performanceMode: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 rounded border-white/20 bg-[#06080f] accent-indigo-500 cursor-pointer"
                />
              </div>

              <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
                <span className="text-xs text-emerald-300 font-medium">
                  {themeSavedMsg || ''}
                </span>
                <button
                  type="button"
                  onClick={() => void handleApplyTheme()}
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-5 py-2.5 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Apply Theme</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 5: STUDY TEMPLATES */}
      {activeTab === 'templates' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Create / Edit Template Form */}
          <form
            onSubmit={handleSaveTemplate}
            className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">
                {editingTemplateId ? 'Edit Study Template' : 'Create Study Template'}
              </h2>
              {editingTemplateId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingTemplateId(null);
                    setTplName('');
                    setTplDesc('');
                    setTplFocusMins(50);
                    setTplBreakMins(10);
                    setTplTaskTitle('');
                  }}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Cancel edit
                </button>
              )}
            </div>

            <div>
              <label
                htmlFor="tpl-name"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Template Name
              </label>
              <input
                id="tpl-name"
                type="text"
                required
                maxLength={50}
                placeholder="e.g., Morning Calculus Sprint"
                value={tplName}
                onChange={(e) => setTplName(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#06080f] px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label
                htmlFor="tpl-desc"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Description
              </label>
              <input
                id="tpl-desc"
                type="text"
                maxLength={100}
                placeholder="Brief purpose of this study routine"
                value={tplDesc}
                onChange={(e) => setTplDesc(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#06080f] px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="tpl-focus"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Focus (Minutes)
                </label>
                <input
                  id="tpl-focus"
                  type="number"
                  min={1}
                  max={720}
                  value={tplFocusMins}
                  onChange={(e) =>
                    setTplFocusMins(
                      Math.max(
                        1,
                        Math.min(720, parseInt(e.target.value || '25', 10) || 25)
                      )
                    )
                  }
                  className="w-full rounded-lg border border-white/10 bg-[#06080f] px-3 py-2 text-sm text-white tabular-nums focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label
                  htmlFor="tpl-break"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Break (Minutes)
                </label>
                <input
                  id="tpl-break"
                  type="number"
                  min={1}
                  max={90}
                  value={tplBreakMins}
                  onChange={(e) =>
                    setTplBreakMins(
                      Math.max(
                        1,
                        Math.min(90, parseInt(e.target.value || '5', 10) || 5)
                      )
                    )
                  }
                  className="w-full rounded-lg border border-white/10 bg-[#06080f] px-3 py-2 text-sm text-white tabular-nums focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="tpl-subj"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Default Subject
              </label>
              <select
                id="tpl-subj"
                value={tplSubjectId}
                onChange={(e) => setTplSubjectId(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#06080f] px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="">General Study</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="tpl-task"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Default Task / Topic (Optional)
              </label>
              <input
                id="tpl-task"
                type="text"
                maxLength={80}
                placeholder="e.g., Practice problems"
                value={tplTaskTitle}
                onChange={(e) => setTplTaskTitle(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#06080f] px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="pt-2 flex items-center justify-between gap-3">
              <span className="text-xs text-emerald-300 font-medium">
                {templateNotice || ''}
              </span>
              <button
                type="submit"
                disabled={!tplName.trim()}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-4 py-2.5 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>
                  {editingTemplateId ? 'Save Template' : 'Create Template'}
                </span>
              </button>
            </div>
          </form>

          {/* Saved Templates Grid */}
          <div className="lg:col-span-7 space-y-4">
            {templates.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-[#0b0e17]/82 p-10 text-center">
                <p className="text-sm font-medium text-slate-200">
                  No study templates saved
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Create a reusable focus routine on the left to apply it in one
                  click.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {templates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-white">
                          {tpl.name}
                        </h3>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditTemplate(tpl)}
                            aria-label={`Edit ${tpl.name}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeleteTemplate(tpl.id)}
                            aria-label={`Delete ${tpl.name}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                        {tpl.description}
                      </p>

                      <div className="mt-3 text-xs text-slate-300 tabular-nums space-y-0.5">
                        <div>
                          {formatMinutesReadable(tpl.focusMinutes)} focus ·{' '}
                          {formatMinutesReadable(tpl.breakMinutes)} break
                        </div>
                        <div className="text-slate-400 truncate">
                          {tpl.subjectName || 'General Study'}
                          {tpl.defaultTaskTitle
                            ? ` · ${tpl.defaultTaskTitle}`
                            : ''}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isTimerLocked}
                      onClick={() => onApplyTemplateToTimer(tpl)}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-indigo-400/35 bg-indigo-500/15 hover:bg-indigo-500/25 disabled:opacity-45 px-3.5 py-2 text-xs font-medium text-indigo-100 transition-colors"
                    >
                      <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                      <span>
                        {isTimerLocked
                          ? 'Timer Locked in Progress'
                          : 'Apply to Focus Timer'}
                      </span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 6: DATA & JSON BACKUP */}
      {activeTab === 'backup' && (
        <DataBackupSection
          sessions={sessions}
          tasks={tasks}
          subjects={subjects}
          templates={templates}
          dailyGoalMinutes={dailyGoalMinutes}
          timerSettings={timerSettings}
        />
      )}

      {/* SECTION 7: FEEDBACK, SUGGESTIONS & BUG REPORTS */}
      {activeTab === 'feedback' && (
        <FeedbackSection
          entries={feedbackEntries}
          onSubmitFeedback={onSubmitFeedback}
          onMarkSent={onMarkFeedbackSent}
          onDeleteEntry={onDeleteFeedback}
        />
      )}
    </div>
  );
};
