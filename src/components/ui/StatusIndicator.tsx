import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  MinusCircle,
  PauseCircle,
  PlayCircle,
  Send,
  XCircle,
} from 'lucide-react';

export type StatusTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

const STATUS_TONE_MAP: Record<string, StatusTone> = {
  // Engagement Status
  Open: 'info',
  'Work In Progress': 'warning',
  'Confirmed Upcoming': 'info',
  'In Execution': 'info',
  Completed: 'success',
  'On Hold': 'neutral',
  Cancelled: 'danger',
  // Contract Status
  'Not Started': 'neutral',
  Drafting: 'neutral',
  'Awaiting Signature': 'warning',
  Signed: 'success',
  'Not Required': 'neutral',
  // Finance Status
  'Not Applicable': 'neutral',
  'Pending Invoice': 'warning',
  'Invoice Submitted': 'info',
  'Payment Pending': 'warning',
  'Partially Paid': 'info',
  Cleared: 'success',
  // Feedback Status
  'Not Due': 'neutral',
  'Awaiting Dispatch': 'warning',
  Sent: 'info',
  Collected: 'success',
  Reviewed: 'success',
  // Session Status
  Scheduled: 'neutral',
  'Confirmation Pending': 'warning',
  Confirmed: 'info',
  // Import & Task Priority
  High: 'danger',
  Medium: 'warning',
  Low: 'neutral',
  'Completed with Warnings': 'warning',
  Failed: 'danger',
  Active: 'success',
};

const TONE_STYLES: Record<StatusTone, string> = {
  neutral: 'text-slate-600',
  info: 'text-blue-700',
  success: 'text-emerald-700',
  warning: 'text-amber-700',
  danger: 'text-red-700',
};

function renderToneIcon(status: string, tone: StatusTone) {
  const iconClass = 'h-3.5 w-3.5 shrink-0';
  if (tone === 'success') return <CheckCircle2 className={iconClass} aria-hidden="true" />;
  if (tone === 'danger') {
    return status === 'Cancelled' || status === 'Failed' ? (
      <XCircle className={iconClass} aria-hidden="true" />
    ) : (
      <AlertCircle className={iconClass} aria-hidden="true" />
    );
  }
  if (tone === 'warning') return <Clock className={iconClass} aria-hidden="true" />;
  if (tone === 'info') {
    if (status === 'Sent' || status === 'Invoice Submitted') {
      return <Send className={iconClass} aria-hidden="true" />;
    }
    return <PlayCircle className={iconClass} aria-hidden="true" />;
  }
  if (status === 'On Hold') return <PauseCircle className={iconClass} aria-hidden="true" />;
  if (status === 'Drafting') return <FileText className={iconClass} aria-hidden="true" />;
  return <MinusCircle className={iconClass} aria-hidden="true" />;
}

export interface StatusIndicatorProps {
  status: string;
  tone?: StatusTone;
  className?: string;
}

/**
 * Accessible status indicator pairing semantic text and icon without pill capsules.
 */
export const StatusIndicator: React.FC<StatusIndicatorProps> = ({ status, tone, className = '' }) => {
  const resolvedTone = tone ?? STATUS_TONE_MAP[status] ?? 'neutral';
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${TONE_STYLES[resolvedTone]} ${className}`}
    >
      {renderToneIcon(status, resolvedTone)}
      <span>{status}</span>
    </span>
  );
};
