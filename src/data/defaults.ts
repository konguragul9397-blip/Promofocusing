import {
  StrictFocusPreferences,
  StudySubject,
  StudyTemplate,
  TimerPreferences,
} from '../types/study';

export const SUBJECT_COLOR_PALETTE = [
  '#6366f1', // Indigo
  '#38bdf8', // Sky
  '#a855f7', // Violet
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#ec4899', // Rose
];

export const DEFAULT_TIMER_SETTINGS: TimerPreferences = {
  defaultFocusHours: 0,
  defaultFocusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  sessionsBeforeLongBreak: 4,
  autoStartBreak: false,
  completionChimeEnabled: true,
};

export const DEFAULT_STRICT_FOCUS_SETTINGS: StrictFocusPreferences = {
  enabled: true,
  fullscreenLock: false,
  distractionGuard: true,
  wakeLockEnabled: true,
  backgroundNotifications: true,
  allowIncomingCalls: true,
  allowEmergencyAccess: true,
  androidScreenPinning: true,
  androidDndSuppression: false,
  autoResumeAfterBreak: true,
};

export const DEFAULT_SUBJECTS: StudySubject[] = [
  {
    id: 'subj_math',
    name: 'Mathematics',
    color: '#6366f1',
    createdAt: 1700000000001,
  },
  {
    id: 'subj_programming',
    name: 'Programming',
    color: '#38bdf8',
    createdAt: 1700000000002,
  },
  {
    id: 'subj_physics',
    name: 'Physics',
    color: '#a855f7',
    createdAt: 1700000000003,
  },
  {
    id: 'subj_english',
    name: 'English',
    color: '#10b981',
    createdAt: 1700000000004,
  },
];

export const DEFAULT_TEMPLATES: StudyTemplate[] = [
  {
    id: 'tpl_deep_work',
    name: 'Deep Work',
    description: 'Extended uninterrupted focus block with a 10-minute reset.',
    focusMinutes: 50,
    breakMinutes: 10,
    subjectName: 'Programming',
    subjectId: 'subj_programming',
    defaultTaskTitle: 'Deep problem-solving session',
    createdAt: 1700000000001,
  },
  {
    id: 'tpl_quick_study',
    name: 'Quick Study',
    description: 'Classic 25-minute sprint paired with a crisp 5-minute break.',
    focusMinutes: 25,
    breakMinutes: 5,
    subjectName: 'English',
    subjectId: 'subj_english',
    defaultTaskTitle: 'Focused reading & summary notes',
    createdAt: 1700000000002,
  },
  {
    id: 'tpl_exam_prep',
    name: 'Exam Preparation',
    description: '90-minute full mock & review block for high-stakes mastery.',
    focusMinutes: 90,
    breakMinutes: 15,
    subjectName: 'Mathematics',
    subjectId: 'subj_math',
    defaultTaskTitle: 'Past paper & timed problem drill',
    createdAt: 1700000000003,
  },
  {
    id: 'tpl_programming',
    name: 'Programming Practice',
    description: 'Structured 60-minute coding & debugging session.',
    focusMinutes: 60,
    breakMinutes: 10,
    subjectName: 'Programming',
    subjectId: 'subj_programming',
    defaultTaskTitle: 'Algorithm & project implementation',
    createdAt: 1700000000004,
  },
  {
    id: 'tpl_revision',
    name: 'Revision Session',
    description: '40-minute active recall and spaced repetition block.',
    focusMinutes: 40,
    breakMinutes: 10,
    subjectName: 'Physics',
    subjectId: 'subj_physics',
    defaultTaskTitle: 'Flashcards & concept synthesis',
    createdAt: 1700000000005,
  },
];
