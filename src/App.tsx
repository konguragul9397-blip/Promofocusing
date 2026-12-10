import React, { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckSquare,
  FileBarChart2,
  Flame,
  LayoutDashboard,
  Lock,
  MessageSquare,
  Settings,
  Timer,
  X,
} from 'lucide-react';
import { AnalyticsView } from './components/AnalyticsView';
import { DashboardView } from './components/DashboardView';
import { FocusTimerView } from './components/FocusTimerView';
import { Immersive3DBackground } from './components/Immersive3DBackground';
import { OfflineBanner } from './components/OfflineBanner';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SettingsView } from './components/SettingsView';
import { TasksView } from './components/TasksView';
import { UpdateBanner } from './components/UpdateBanner';
import { WeeklyReportView } from './components/WeeklyReportView';
import { APP_VERSION } from './constants/appInfo';
import { useAppUpdate } from './hooks/useAppUpdate';
import { usePromoFocusStore } from './hooks/usePromoFocusStore';
import {
  NavSection,
  SettingsTab,
  StudyTask,
  StudyTemplate,
  ThemeCustomization,
} from './types/study';
import { formatCountdown } from './utils/analytics';

const PRIMARY_NAV_ITEMS: {
  id: Exclude<NavSection, 'settings'>;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    mobileLabel: 'Home',
    icon: LayoutDashboard,
  },
  { id: 'timer', label: 'Focus', mobileLabel: 'Focus', icon: Timer },
  { id: 'tasks', label: 'Tasks', mobileLabel: 'Tasks', icon: CheckSquare },
  {
    id: 'analytics',
    label: 'Analytics',
    mobileLabel: 'Analytics',
    icon: BarChart3,
  },
  {
    id: 'reports',
    label: 'Weekly Reports',
    mobileLabel: 'Reports',
    icon: FileBarChart2,
  },
];

const SECTION_TITLES: Record<NavSection, string> = {
  dashboard: 'Dashboard',
  timer: 'Focus Chamber',
  tasks: 'Tasks',
  analytics: 'Analytics',
  reports: 'Weekly Reports',
  settings: 'Settings',
};

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('timer');
  const [liveThemePreview, setLiveThemePreview] =
    useState<ThemeCustomization | null>(null);

  const store = usePromoFocusStore();
  const { updateAvailable, bannerDismissed, reopenUpdatePrompt } = useAppUpdate();

  const handleFocusOnTask = (task: StudyTask) => {
    store.applyTaskToDraft(task);
    setActiveSection('timer');
  };

  const handleApplyTemplate = (template: StudyTemplate) => {
    if (store.activeTimer) return;
    store.applyTemplateToDraft(template);
    setActiveSection('timer');
  };

  const handleOpenSettingsTab = (tab: SettingsTab) => {
    setSettingsTab(tab);
    setActiveSection('settings');
  };

  const pendingTasks = store.tasks.filter((t) => t.status === 'pending');
  const activeBackdropCustomization =
    liveThemePreview ?? store.preferences.themeCustomization;

  return (
    <div className="relative min-h-screen flex bg-[#06070b] text-slate-100">
      {/* Immersive 3D Animated Anime Study Environment Backdrop */}
      <Immersive3DBackground
        customization={activeBackdropCustomization}
        mode="fullscreen"
      />

      {/* Desktop SaaS Left Sidebar */}
      <aside
        aria-label="Workspace navigation"
        className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 lg:left-0 z-30 border-r border-white/10 bg-[#070911]/82 backdrop-blur-2xl"
      >
        <div className="h-16 px-6 flex items-center border-b border-white/10">
          <button
            type="button"
            onClick={() => setActiveSection('dashboard')}
            className="font-cursive text-3xl font-bold text-white tracking-normal whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded"
          >
            PromoFocus 3.0
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {PRIMARY_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-indigo-600/20 text-white border border-indigo-400/30'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-indigo-300' : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-2">
          <div className="px-3.5 py-1.5 flex items-center justify-between text-xs text-slate-400 tabular-nums">
            <span className="flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              <span>Streak</span>
            </span>
            <span className="text-slate-200 font-semibold">
              {store.summary.currentStreak}d
            </span>
          </div>

          <div className="px-3.5 py-1 flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
            <span>Version</span>
            {updateAvailable ? (
              <button
                type="button"
                onClick={() => {
                  if (bannerDismissed) {
                    reopenUpdatePrompt();
                  } else {
                    handleOpenSettingsTab('strict');
                  }
                }}
                className="font-mono text-indigo-300 hover:text-indigo-200 font-medium underline underline-offset-2"
              >
                v{APP_VERSION} · Update
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleOpenSettingsTab('strict')}
                className="font-mono text-slate-300 hover:text-white"
              >
                v{APP_VERSION}
              </button>
            )}
          </div>

          <PWAInstallButton variant="sidebar" />

          <button
            type="button"
            onClick={() => handleOpenSettingsTab('feedback')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeSection === 'settings' && settingsTab === 'feedback'
                ? 'bg-indigo-600/20 text-white border border-indigo-400/30'
                : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent'
            }`}
          >
            <MessageSquare
              className={`w-4 h-4 shrink-0 ${
                activeSection === 'settings' && settingsTab === 'feedback'
                  ? 'text-indigo-300'
                  : 'text-slate-400'
              }`}
              aria-hidden="true"
            />
            <span>Feedback &amp; Bugs</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenSettingsTab('timer')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeSection === 'settings' && settingsTab !== 'feedback'
                ? 'bg-indigo-600/20 text-white border border-indigo-400/30'
                : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent'
            }`}
          >
            <Settings
              className={`w-4 h-4 shrink-0 ${
                activeSection === 'settings' && settingsTab !== 'feedback'
                  ? 'text-indigo-300'
                  : 'text-slate-400'
              }`}
              aria-hidden="true"
            />
            <span>Settings</span>
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="relative z-10 flex-1 flex flex-col lg:pl-60 min-w-0">
        {/* Clean Top Header Bar */}
        <header className="sticky top-0 z-20 h-16 border-b border-white/10 bg-[#06070b]/75 backdrop-blur-xl px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-4">
          {/* Left: Brand on mobile/tablet OR Clean Breadcrumb on desktop */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setActiveSection('dashboard')}
              className="lg:hidden font-cursive text-2xl font-bold text-white whitespace-nowrap shrink-0"
            >
              PromoFocus 3.0
            </button>
            <div className="hidden lg:flex items-center gap-2 text-xs text-slate-400">
              <span>Workspace</span>
              <span aria-hidden="true">/</span>
              <span className="text-slate-100 font-medium">
                {SECTION_TITLES[activeSection]}
              </span>
            </div>
          </div>

          {/* Right: Install CTA (mobile/tablet) + Settings Gear Icon + Primary Focus Action */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="lg:hidden">
              <PWAInstallButton variant="header" />
            </div>

            <button
              type="button"
              onClick={() => handleOpenSettingsTab('timer')}
              aria-label="Open Settings"
              title="Settings"
              className={`p-2 rounded-lg border transition-colors ${
                activeSection === 'settings'
                  ? 'border-indigo-400/50 bg-indigo-600/20 text-white'
                  : 'border-white/10 bg-white/[0.03] text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <Settings className="w-4 h-4" aria-hidden="true" />
            </button>

            {store.activeTimer ? (
              <button
                type="button"
                onClick={() => setActiveSection('timer')}
                className="inline-flex items-center gap-2 rounded-lg border border-indigo-400/40 bg-indigo-600/25 hover:bg-indigo-600/35 px-3.5 py-2 text-xs font-semibold text-indigo-100 tabular-nums transition-colors whitespace-nowrap shrink-0"
              >
                <Lock className="w-3.5 h-3.5 text-indigo-300" aria-hidden="true" />
                <span>{formatCountdown(store.remainingMs)}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveSection('timer')}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
              >
                <span>Start Focus</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-10 py-8 pb-24 lg:pb-12">
          {store.storageError && (
            <div
              role="alert"
              className="mb-6 flex items-center justify-between gap-4 rounded-xl border border-rose-500/30 bg-rose-950/50 backdrop-blur-md px-4 py-3 text-xs text-rose-200"
            >
              <div className="flex items-center gap-2.5">
                <AlertTriangle
                  className="w-4 h-4 text-rose-400 shrink-0"
                  aria-hidden="true"
                />
                <span>{store.storageError}</span>
              </div>
              <button
                type="button"
                onClick={store.clearStorageError}
                aria-label="Dismiss error"
                className="p-1 text-rose-300 hover:text-white"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {store.isLoading ? (
            <div className="space-y-6 animate-pulse" aria-label="Loading workspace">
              <div className="h-44 rounded-2xl border border-white/10 bg-[#0b0e17]/70" />
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="h-64 rounded-2xl border border-white/10 bg-[#0b0e17]/70" />
                <div className="h-64 rounded-2xl border border-white/10 bg-[#0b0e17]/70" />
              </div>
            </div>
          ) : (
            <>
              {activeSection === 'dashboard' && (
                <DashboardView
                  activeTimer={store.activeTimer}
                  remainingMs={store.remainingMs}
                  timerSettings={store.preferences.timerSettings}
                  sessions={store.sessions}
                  tasks={store.tasks}
                  templates={store.templates}
                  summary={store.summary}
                  dailyGoalMinutes={store.preferences.dailyGoalMinutes}
                  currentQuote={store.currentQuote}
                  onNavigate={setActiveSection}
                  onOpenSettingsTab={handleOpenSettingsTab}
                  onApplyTemplate={handleApplyTemplate}
                  onFocusOnTask={handleFocusOnTask}
                  onToggleTask={store.toggleTaskStatus}
                  onCycleQuote={store.cycleQuote}
                />
              )}

              {activeSection === 'timer' && (
                <FocusTimerView
                  activeTimer={store.activeTimer}
                  remainingMs={store.remainingMs}
                  timerSettings={store.preferences.timerSettings}
                  strictFocus={store.preferences.strictFocus}
                  todaySessionCount={store.todaySessionCount}
                  subjects={store.subjects}
                  templates={store.templates}
                  pendingTasks={pendingTasks}
                  timerDraft={store.timerDraft}
                  activeSound={store.activeSound}
                  soundVolume={store.preferences.soundVolume}
                  recentlyCompleted={store.recentlyCompleted}
                  breakCompletedNotice={store.breakCompletedNotice}
                  strictDepartureAlert={store.strictDepartureAlert}
                  onDismissCompletion={store.dismissCompletionBanner}
                  onDismissDepartureAlert={store.dismissStrictDepartureAlert}
                  onClearDraft={store.clearTimerDraft}
                  onApplyTemplate={handleApplyTemplate}
                  onOpenStrictSettings={() => handleOpenSettingsTab('strict')}
                  onStartSession={store.startFocusSession}
                  onStartBreak={store.startBreakSession}
                  onSkipBreak={store.skipBreakSession}
                  onToggleSound={store.toggleAmbientSound}
                  onVolumeChange={store.setAmbientVolume}
                />
              )}

              {activeSection === 'tasks' && (
                <TasksView
                  tasks={store.tasks}
                  subjects={store.subjects}
                  isTimerLocked={store.activeTimer !== null}
                  onCreateTask={store.createTask}
                  onUpdateTask={store.updateTask}
                  onToggleTask={store.toggleTaskStatus}
                  onDeleteTask={store.deleteTask}
                  onFocusOnTask={handleFocusOnTask}
                />
              )}

              {activeSection === 'analytics' && (
                <AnalyticsView
                  sessions={store.sessions}
                  subjects={store.subjects}
                  summary={store.summary}
                  dailyGoalMinutes={store.preferences.dailyGoalMinutes}
                  onNavigateToTimer={() => setActiveSection('timer')}
                />
              )}

              {activeSection === 'reports' && (
                <WeeklyReportView
                  sessions={store.sessions}
                  tasks={store.tasks}
                  subjects={store.subjects}
                  dailyGoalMinutes={store.preferences.dailyGoalMinutes}
                  onNavigateToTimer={() => setActiveSection('timer')}
                />
              )}

              {activeSection === 'settings' && (
                <SettingsView
                  key={settingsTab}
                  initialTab={settingsTab}
                  timerSettings={store.preferences.timerSettings}
                  strictFocus={store.preferences.strictFocus}
                  dailyGoalMinutes={store.preferences.dailyGoalMinutes}
                  todayMinutes={store.summary.todayMinutes}
                  subjects={store.subjects}
                  sessions={store.sessions}
                  tasks={store.tasks}
                  templates={store.templates}
                  feedbackEntries={store.feedbackEntries}
                  appliedTheme={store.preferences.themeCustomization}
                  isTimerLocked={store.activeTimer !== null}
                  onUpdateTimerSettings={store.updateTimerSettings}
                  onUpdateStrictFocus={store.updateStrictFocusSettings}
                  onUpdateDailyGoal={store.updateDailyGoal}
                  onCreateSubject={store.createSubject}
                  onUpdateSubject={store.updateSubject}
                  onDeleteSubject={store.deleteSubject}
                  onLiveThemePreview={setLiveThemePreview}
                  onApplyTheme={store.updateThemeCustomization}
                  onResetTheme={store.resetThemeCustomization}
                  onCreateTemplate={store.createTemplate}
                  onUpdateTemplate={store.updateTemplate}
                  onDeleteTemplate={store.deleteTemplate}
                  onApplyTemplateToTimer={handleApplyTemplate}
                  onSubmitFeedback={store.submitFeedbackEntry}
                  onMarkFeedbackSent={store.markFeedbackSent}
                  onDeleteFeedback={store.deleteFeedbackEntry}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile Compact Bottom Navigation (<= 56px height) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 border-t border-white/10 bg-[#06070b]/95 backdrop-blur-xl grid grid-cols-5"
      >
        {PRIMARY_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                isActive ? 'text-indigo-300' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span className="truncate">{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>

      <OfflineBanner />
      <UpdateBanner hasActiveTimer={store.activeTimer !== null} />
    </div>
  );
}
