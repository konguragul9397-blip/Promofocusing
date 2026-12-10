import React, { useMemo, useState } from 'react';
import {
  Check,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { StudySubject, StudyTask, TaskPriority } from '../types/study';
import { formatMinutesReadable } from '../utils/analytics';

interface TasksViewProps {
  tasks: StudyTask[];
  subjects: StudySubject[];
  isTimerLocked: boolean;
  onCreateTask: (input: {
    title: string;
    subject: string;
    subjectId?: string;
    estimatedMinutes: number;
    priority: TaskPriority;
  }) => Promise<void>;
  onUpdateTask: (
    taskId: string,
    patch: Partial<
      Pick<
        StudyTask,
        'title' | 'subject' | 'subjectId' | 'estimatedMinutes' | 'priority'
      >
    >
  ) => Promise<void>;
  onToggleTask: (taskId: string) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onFocusOnTask: (task: StudyTask) => void;
}

type TaskFilter = 'all' | 'pending' | 'completed';

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: 'Low priority',
  medium: 'Medium priority',
  high: 'High priority',
};

const PRIORITY_TEXT_COLORS: Record<TaskPriority, string> = {
  low: 'text-slate-400',
  medium: 'text-amber-400',
  high: 'text-rose-400',
};

export const TasksView: React.FC<TasksViewProps> = ({
  tasks,
  subjects,
  isTimerLocked,
  onCreateTask,
  onUpdateTask,
  onToggleTask,
  onDeleteTask,
  onFocusOnTask,
}) => {
  const [title, setTitle] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState(
    subjects[0]?.id ?? ''
  );
  const [estimatedMinutes, setEstimatedMinutes] = useState(25);
  const [priority, setPriority] = useState<TaskPriority>('medium');

  const [filter, setFilter] = useState<TaskFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSubject, setEditSubject] = useState('');
  const [editMinutes, setEditMinutes] = useState(25);
  const [editPriority, setEditPriority] = useState<TaskPriority>('medium');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const subj = subjects.find((s) => s.id === selectedSubjectId);
    await onCreateTask({
      title,
      subject: subj?.name || 'General Study',
      subjectId: subj?.id,
      estimatedMinutes,
      priority,
    });
    setTitle('');
    setEstimatedMinutes(25);
    setPriority('medium');
  };

  const beginEdit = (task: StudyTask) => {
    setEditingId(task.id);
    setEditTitle(task.title);
    setEditSubject(task.subject);
    setEditMinutes(task.estimatedMinutes);
    setEditPriority(task.priority);
  };

  const saveEdit = async (taskId: string) => {
    if (!editTitle.trim()) return;
    const matched = subjects.find(
      (s) => s.name.toLowerCase() === editSubject.trim().toLowerCase()
    );
    await onUpdateTask(taskId, {
      title: editTitle,
      subject: editSubject,
      subjectId: matched?.id,
      estimatedMinutes: editMinutes,
      priority: editPriority,
    });
    setEditingId(null);
  };

  const filteredTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return tasks.filter((task) => {
      if (filter !== 'all' && task.status !== filter) return false;
      if (
        query &&
        !task.title.toLowerCase().includes(query) &&
        !task.subject.toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [tasks, filter, searchQuery]);

  const pendingCount = tasks.filter((t) => t.status === 'pending').length;
  const completedCount = tasks.filter((t) => t.status === 'completed').length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-cursive text-4xl md:text-5xl font-bold text-slate-50">
            Study Task Queue
          </h1>
          <p className="mt-1.5 text-sm text-slate-300 max-w-2xl">
            Organize readings, problem sets, and revision goals by subject.
            Launch any pending task directly into the Focus Chamber.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-400 tabular-nums">
          <span>{pendingCount} pending</span>
          <span aria-hidden="true">·</span>
          <span>{completedCount} completed</span>
        </div>
      </div>

      {/* Create Task Form */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-5 md:p-6"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-5">
            <label
              htmlFor="new-task-title"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Task Description
            </label>
            <input
              id="new-task-title"
              type="text"
              required
              maxLength={120}
              placeholder="e.g., Summarize Neuroscience Lecture 7 notes"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#06080f] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="new-task-subject"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Subject
            </label>
            <select
              id="new-task-subject"
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#06080f] px-3 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
            >
              <option value="">General Study</option>
              {subjects.map((subj) => (
                <option key={subj.id} value={subj.id}>
                  {subj.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="new-task-minutes"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Est. Minutes
            </label>
            <input
              id="new-task-minutes"
              type="number"
              min={5}
              max={480}
              value={estimatedMinutes}
              onChange={(e) =>
                setEstimatedMinutes(
                  Math.max(5, Math.min(480, parseInt(e.target.value || '25', 10) || 25))
                )
              }
              className="w-full rounded-lg border border-white/10 bg-[#06080f] px-3 py-2.5 text-sm text-white tabular-nums focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="new-task-priority"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Priority
            </label>
            <select
              id="new-task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="w-full rounded-lg border border-white/10 bg-[#06080f] px-3 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={!title.trim()}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-4 py-2.5 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add Study Task</span>
          </button>
        </div>
      </form>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0b0e17]/82 border border-white/10 self-start">
          {(['all', 'pending', 'completed'] as TaskFilter[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors capitalize whitespace-nowrap shrink-0 ${
                filter === tab
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            placeholder="Search tasks or subjects..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search tasks"
            className="w-full rounded-lg border border-white/10 bg-[#0b0e17]/82 pl-9 pr-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      {/* Task List */}
      <div className="rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl overflow-hidden">
        {filteredTasks.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-200">
              {tasks.length === 0
                ? 'Your study task queue is empty.'
                : 'No tasks match your current filter.'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {tasks.length === 0
                ? 'Add your first assignment or reading topic above to stay organized.'
                : 'Try clearing your search query or switching tabs.'}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-white/10">
            {filteredTasks.map((task) => {
              const isEditing = editingId === task.id;
              const isCompleted = task.status === 'completed';

              if (isEditing) {
                return (
                  <li key={task.id} className="p-4 md:p-5 bg-white/[0.02]">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        aria-label="Edit task title"
                        className="md:col-span-5 rounded-lg border border-white/15 bg-[#06080f] px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                      />
                      <input
                        type="text"
                        value={editSubject}
                        onChange={(e) => setEditSubject(e.target.value)}
                        aria-label="Edit task subject"
                        className="md:col-span-3 rounded-lg border border-white/15 bg-[#06080f] px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                      />
                      <input
                        type="number"
                        min={5}
                        max={480}
                        value={editMinutes}
                        onChange={(e) =>
                          setEditMinutes(
                            Math.max(
                              5,
                              Math.min(480, parseInt(e.target.value || '25', 10) || 25)
                            )
                          )
                        }
                        aria-label="Edit estimated minutes"
                        className="md:col-span-2 rounded-lg border border-white/15 bg-[#06080f] px-3 py-2 text-sm text-white tabular-nums focus:outline-none focus:border-indigo-500"
                      />
                      <select
                        value={editPriority}
                        onChange={(e) =>
                          setEditPriority(e.target.value as TaskPriority)
                        }
                        aria-label="Edit task priority"
                        className="md:col-span-2 rounded-lg border border-white/15 bg-[#06080f] px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                      >
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                      </select>
                    </div>
                    <div className="mt-3 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/10 text-xs text-slate-300 hover:text-white hover:bg-white/5"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Cancel</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void saveEdit(task.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white"
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Save Changes</span>
                      </button>
                    </div>
                  </li>
                );
              }

              return (
                <li
                  key={task.id}
                  className="px-4 py-3.5 md:px-6 md:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.025] transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => void onToggleTask(task.id)}
                      aria-label={
                        isCompleted
                          ? `Mark "${task.title}" as pending`
                          : `Mark "${task.title}" as completed`
                      }
                      className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                        isCompleted
                          ? 'bg-emerald-600 border-emerald-500 text-white'
                          : 'border-slate-500 hover:border-indigo-400 bg-transparent'
                      }`}
                    >
                      {isCompleted && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                    </button>

                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium truncate ${
                          isCompleted
                            ? 'line-through text-slate-500'
                            : 'text-slate-100'
                        }`}
                      >
                        {task.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        <span>{task.subject}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {formatMinutesReadable(task.estimatedMinutes)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={PRIORITY_TEXT_COLORS[task.priority]}>
                          {PRIORITY_LABELS[task.priority]}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                    {!isCompleted && !isTimerLocked && (
                      <button
                        type="button"
                        onClick={() => onFocusOnTask(task)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-400/30 bg-indigo-500/10 hover:bg-indigo-500/20 px-3 py-1.5 text-xs font-medium text-indigo-200 transition-colors whitespace-nowrap shrink-0"
                      >
                        <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                        <span>Focus</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => beginEdit(task)}
                      aria-label={`Edit "${task.title}"`}
                      className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => void onDeleteTask(task.id)}
                      aria-label={`Delete "${task.title}"`}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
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
  );
};
