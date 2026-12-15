import React from 'react';
import { AlertTriangle, Inbox, Info, RefreshCw } from 'lucide-react';

export interface LoadingStateProps {
  rows?: number;
  label?: string;
}

export const LoadingState: React.FC<LoadingStateProps> = ({ rows = 4, label = 'Loading records...' }) => {
  return (
    <div className="w-full py-6" role="status" aria-label={label}>
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, idx) => (
          <div
            key={idx}
            className="h-10 w-full rounded bg-slate-100 animate-pulse"
            aria-hidden="true"
          />
        ))}
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
};

export interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  actionLabel,
  onAction,
}) => {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-6 text-center bg-white border border-slate-200 rounded-md">
      <div className="h-10 w-10 rounded-md bg-slate-100 text-slate-500 flex items-center justify-center mb-3">
        <Inbox className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 text-xs text-slate-500 max-w-md">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Unable to load section',
  message,
  onRetry,
}) => {
  return (
    <div
      className="flex flex-col items-center justify-center py-10 px-6 text-center bg-white border border-red-200 rounded-md"
      role="alert"
    >
      <div className="h-10 w-10 rounded-md bg-red-50 text-red-600 flex items-center justify-center mb-3">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 text-xs text-slate-600 max-w-md">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
};

export const DemoDataNotice: React.FC<{ context?: string }> = ({
  context = 'Phase 1 Demonstration Mode — Metrics, sessions, and balances reflect fictional sample data.',
}) => {
  return (
    <div className="flex items-center gap-2.5 px-3.5 py-2 bg-slate-100 border border-slate-200 rounded-md text-xs text-slate-700">
      <Info className="h-4 w-4 text-slate-500 shrink-0" aria-hidden="true" />
      <span>{context}</span>
    </div>
  );
};
