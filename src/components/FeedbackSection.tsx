import React, { useState } from 'react';
import {
  Bug,
  Check,
  Copy,
  Lightbulb,
  Mail,
  MessageSquare,
  Send,
  Trash2,
} from 'lucide-react';
import { APP_VERSION, SUPPORT_EMAIL } from '../constants/appInfo';
import {
  buildDiagnosticsSummary,
  buildFeedbackMailtoUrl,
  formatFeedbackReportText,
} from '../services/feedbackDiagnostics';
import { FeedbackCategory, FeedbackEntry } from '../types/study';

interface FeedbackSectionProps {
  entries: FeedbackEntry[];
  onSubmitFeedback: (input: {
    category: FeedbackCategory;
    title: string;
    description: string;
    email?: string;
    includeDiagnostics: boolean;
    status?: 'saved' | 'sent';
  }) => Promise<FeedbackEntry | null>;
  onMarkSent: (id: string) => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
}

const CATEGORIES: {
  id: FeedbackCategory;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  placeholder: string;
}[] = [
  {
    id: 'feedback',
    label: 'Feedback',
    icon: MessageSquare,
    placeholder: 'What is working well or could feel smoother in PromoFocus?',
  },
  {
    id: 'suggestion',
    label: 'Suggestion',
    icon: Lightbulb,
    placeholder: 'Describe a feature, study workflow, or theme idea you want...',
  },
  {
    id: 'bug',
    label: 'Bug Report',
    icon: Bug,
    placeholder:
      'Describe what happened, what you expected, and steps to reproduce...',
  },
];

export const FeedbackSection: React.FC<FeedbackSectionProps> = ({
  entries,
  onSubmitFeedback,
  onMarkSent,
  onDeleteEntry,
}) => {
  const [category, setCategory] = useState<FeedbackCategory>('feedback');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [email, setEmail] = useState('');
  const [includeDiagnostics, setIncludeDiagnostics] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const selectedMeta =
    CATEGORIES.find((c) => c.id === category) ?? CATEGORIES[0];

  const handleSave = async (sendEmailAfter: boolean) => {
    if (!title.trim() || !description.trim()) {
      setNotice('Please provide both a short summary and details.');
      return;
    }

    const created = await onSubmitFeedback({
      category,
      title,
      description,
      email,
      includeDiagnostics,
      status: sendEmailAfter ? 'sent' : 'saved',
    });

    if (!created) return;

    setTitle('');
    setDescription('');

    if (sendEmailAfter) {
      const mailto = buildFeedbackMailtoUrl(created);
      window.location.href = mailto;
      setNotice(
        `Report saved locally and opened in your email client (${SUPPORT_EMAIL}).`
      );
    } else {
      setNotice('Saved to local feedback log (works offline too).');
    }

    window.setTimeout(() => setNotice(null), 4000);
  };

  const handleCopy = async (entry: FeedbackEntry) => {
    const text = formatFeedbackReportText(entry);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(entry.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setNotice('Clipboard unavailable on this browser.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSave(false);
        }}
        className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-6 space-y-5"
      >
        <div>
          <h2 className="text-base font-semibold text-white">
            Feedback, Suggestions &amp; Bug Reports
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Share product feedback, suggest improvements, or report an issue on
            PromoFocus v{APP_VERSION}. Works offline and never sends private
            study tasks or notes.
          </p>
        </div>

        {/* Category Selector */}
        <div className="grid grid-cols-3 gap-2">
          {CATEGORIES.map((item) => {
            const Icon = item.icon;
            const active = category === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setCategory(item.id)}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-indigo-400/50 bg-indigo-600/20 text-white'
                    : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div>
          <label
            htmlFor="feedback-title"
            className="block text-xs font-medium text-slate-300 mb-1.5"
          >
            Summary
          </label>
          <input
            id="feedback-title"
            type="text"
            maxLength={100}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              category === 'bug'
                ? 'e.g., Screen pinning prompt behavior on Android 15'
                : category === 'suggestion'
                ? 'e.g., Custom break reminder chime options'
                : 'e.g., Experience with 3D Night Study room'
            }
            className="w-full rounded-lg border border-white/10 bg-[#06080f] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div>
          <label
            htmlFor="feedback-description"
            className="block text-xs font-medium text-slate-300 mb-1.5"
          >
            Details
          </label>
          <textarea
            id="feedback-description"
            rows={4}
            maxLength={1500}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={selectedMeta.placeholder}
            className="w-full rounded-lg border border-white/10 bg-[#06080f] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div>
          <label
            htmlFor="feedback-email"
            className="block text-xs font-medium text-slate-300 mb-1.5"
          >
            Reply Email (Optional)
          </label>
          <input
            id="feedback-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-lg border border-white/10 bg-[#06080f] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={includeDiagnostics}
            onChange={(e) => setIncludeDiagnostics(e.target.checked)}
            className="mt-0.5 w-4 h-4 rounded border-white/20 bg-[#06080f] accent-indigo-500"
          />
          <div>
            <span className="block text-xs font-medium text-slate-200">
              Attach privacy-safe device diagnostics
            </span>
            <span className="block text-[11px] text-slate-400">
              Includes app version, browser/Android API level, and PWA mode—no
              study sessions, tasks, or personal files.
            </span>
          </div>
        </label>

        {includeDiagnostics && (
          <pre className="rounded-xl border border-white/10 bg-[#06080f]/80 p-3 text-[11px] text-slate-400 font-mono whitespace-pre-wrap break-words">
            {buildDiagnosticsSummary()}
          </pre>
        )}

        {notice && (
          <p className="text-xs text-emerald-300 font-medium" role="status">
            {notice}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Save Locally</span>
          </button>

          <button
            type="button"
            onClick={() => void handleSave(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-5 py-2.5 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Save &amp; Send via Email</span>
          </button>
        </div>
      </form>

      {/* Right 5 columns: Saved History */}
      <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">
            Saved Reports ({entries.length})
          </h3>
          <span className="text-[11px] text-slate-400">Stored locally</span>
        </div>

        {entries.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            No feedback or bug reports saved yet. Saved items work offline and
            can be emailed or copied anytime.
          </div>
        ) : (
          <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
            {entries.map((entry) => (
              <div
                key={entry.id}
                className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                      <span className="capitalize text-indigo-300 font-medium">
                        {entry.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {new Date(entry.createdAt).toLocaleDateString()}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {entry.status === 'sent' ? 'Emailed' : 'Saved'}
                      </span>
                    </div>
                    <h4 className="text-xs font-semibold text-white truncate mt-0.5">
                      {entry.title}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onDeleteEntry(entry.id)}
                    aria-label="Delete report"
                    className="p-1 rounded text-slate-400 hover:text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <p className="text-[11px] text-slate-300 line-clamp-3 leading-relaxed">
                  {entry.description}
                </p>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleCopy(entry)}
                    className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] hover:bg-white/10 px-2.5 py-1 text-[11px] text-slate-200 transition-colors"
                  >
                    {copiedId === entry.id ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>

                  <a
                    href={buildFeedbackMailtoUrl(entry)}
                    onClick={() => void onMarkSent(entry.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-indigo-400/30 bg-indigo-500/15 hover:bg-indigo-500/25 px-2.5 py-1 text-[11px] text-indigo-200 transition-colors"
                  >
                    <Mail className="w-3 h-3" aria-hidden="true" />
                    <span>Email</span>
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
