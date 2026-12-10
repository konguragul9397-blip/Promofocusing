import { APP_NAME, APP_VERSION, SUPPORT_EMAIL } from '../constants/appInfo';
import { FeedbackCategory, FeedbackEntry } from '../types/study';
import { getAndroidCapabilities } from './androidBridge';

export function buildDiagnosticsSummary(): string {
  const caps = getAndroidCapabilities();
  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean } | undefined)?.standalone === true);

  const lines = [
    `App: ${APP_NAME} (v${APP_VERSION})`,
    `Runtime: ${caps.isNativeAndroidApk ? 'Native Android APK' : isStandalone ? 'Installed Standalone PWA' : 'Web Browser'}`,
    `Online: ${typeof navigator !== 'undefined' ? (navigator.onLine ? 'Yes' : 'No') : 'Unknown'}`,
    `Platform: ${typeof navigator !== 'undefined' ? navigator.platform : 'Unknown'}`,
    `User Agent: ${typeof navigator !== 'undefined' ? navigator.userAgent : 'Unknown'}`,
  ];

  if (caps.isNativeAndroidApk) {
    lines.push(
      `Android API: ${caps.sdkInt ?? 'Unknown'} (${caps.androidRelease ?? 'Android'})`,
      `Privilege Tier: ${caps.privilegeTier} (Device Owner: ${caps.isDeviceOwner ? 'Yes' : 'No'})`,
      `DND Access: ${caps.hasDndPolicyAccess ? 'Granted' : 'Not granted'}`
    );
  }

  return lines.join('\n');
}

const CATEGORY_LABELS: Record<FeedbackCategory, string> = {
  feedback: 'General Feedback',
  suggestion: 'Feature Suggestion',
  bug: 'Bug Report',
};

export function formatFeedbackReportText(entry: FeedbackEntry): string {
  const parts = [
    `${APP_NAME} — ${CATEGORY_LABELS[entry.category]}`,
    `Title: ${entry.title}`,
    `Submitted: ${new Date(entry.createdAt).toLocaleString()}`,
    entry.email ? `Reply Email: ${entry.email}` : null,
    '',
    'Details:',
    entry.description,
  ].filter((line): line is string => line !== null);

  if (entry.includeDiagnostics && entry.diagnosticsSummary) {
    parts.push('', '--- Device & Runtime Info ---', entry.diagnosticsSummary);
  }

  return parts.join('\n');
}

export function buildFeedbackMailtoUrl(entry: FeedbackEntry): string {
  const subject = `[${APP_NAME} ${CATEGORY_LABELS[entry.category]}] ${entry.title}`;
  const body = formatFeedbackReportText(entry);
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
