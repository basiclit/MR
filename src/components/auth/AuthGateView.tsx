import React from 'react';
import {
  AlertTriangle,
  Database,
  LogOut,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { ConnectionCheckResult } from '../../lib/firebase';

export interface AuthGateViewProps {
  variant: 'loading' | 'signed_out' | 'unauthorized' | 'disabled' | 'error';
  email?: string;
  reason?: string | null;
  authBusy?: boolean;
  connectionStatus: ConnectionCheckResult | null;
  onRetryConnection: () => void;
  onSignInWithGoogle: () => void;
  onSignOut: () => void;
  onEnterDemoMode: () => void;
}

export const AuthGateView: React.FC<AuthGateViewProps> = ({
  variant,
  email,
  reason,
  authBusy = false,
  connectionStatus,
  onRetryConnection,
  onSignInWithGoogle,
  onSignOut,
  onEnterDemoMode,
}) => {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-md p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5">
          <div className="text-lg font-bold tracking-tight text-slate-900">EngageOS</div>
          <p className="text-xs text-slate-500">
            Institutional Faculty, Mentor &amp; CXO Engagement Management
          </p>
        </div>

        {variant === 'loading' && (
          <div className="py-6 space-y-3" role="status" aria-label="Verifying session">
            <div className="h-2.5 w-2/3 bg-slate-200 rounded animate-pulse" />
            <div className="h-2.5 w-1/2 bg-slate-100 rounded animate-pulse" />
            <p className="text-xs text-slate-600 pt-2">
              Verifying Google authentication and organization permissions...
            </p>
          </div>
        )}

        {variant === 'signed_out' && (
          <div className="space-y-4">
            <div className="bg-slate-50 border border-slate-200 rounded-md p-3.5 text-xs text-slate-700 leading-relaxed space-y-1">
              <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-slate-700" aria-hidden="true" />
                <span>Authorized Access Required</span>
              </div>
              <p className="text-slate-600">
                Sign in with your authorized institutional Google account to access your live organization database.
              </p>
            </div>

            {reason && (
              <div
                className="flex items-start gap-2.5 p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800"
                role="alert"
              >
                <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{reason}</span>
              </div>
            )}

            <button
              type="button"
              disabled={authBusy}
              onClick={onSignInWithGoogle}
              className="w-full h-10 px-4 inline-flex items-center justify-center gap-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-md transition-colors"
            >
              <span>{authBusy ? 'Signing in...' : 'Sign in with Google'}</span>
            </button>

            <div className="pt-4 border-t border-slate-200 space-y-2.5">
              <div className="text-[11px] text-slate-500">
                Evaluating the interface with fictional records? Demonstration Mode is strictly isolated from your live database.
              </div>
              <button
                type="button"
                onClick={onEnterDemoMode}
                className="w-full h-9 px-3 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors"
              >
                Explore Demonstration Mode (Sample Data)
              </button>
            </div>
          </div>
        )}

        {(variant === 'unauthorized' || variant === 'disabled' || variant === 'error') && (
          <div className="space-y-4">
            <div
              className="flex items-start gap-3 p-3.5 bg-red-50 border border-red-200 rounded-md"
              role="alert"
            >
              <ShieldAlert className="h-4 w-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1 text-xs">
                <div className="font-semibold text-red-900">
                  {variant === 'disabled'
                    ? 'Account Disabled'
                    : variant === 'error'
                    ? 'Authentication or Database Error'
                    : 'Access Not Authorized'}
                </div>
                {email && (
                  <div className="font-mono text-[11px] text-red-700">{email}</div>
                )}
                <p className="text-red-800 leading-relaxed">
                  {reason ||
                    (variant === 'disabled'
                      ? 'Your EngageOS account has been disabled by an Administrator. You no longer have access to organization records.'
                      : 'Your Google account has not been invited to an EngageOS organization.')}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={onSignOut}
                className="flex-1 h-9 px-3 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign Out &amp; Switch Account</span>
              </button>
              <button
                type="button"
                onClick={onEnterDemoMode}
                className="h-9 px-3 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
              >
                Open Demo Mode
              </button>
            </div>
          </div>
        )}

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
            <Database className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <span className="truncate">
              {connectionStatus
                ? connectionStatus.message
                : 'Checking Cloud Firestore connectivity...'}
            </span>
          </span>
          {connectionStatus && !connectionStatus.connected && (
            <button
              type="button"
              onClick={onRetryConnection}
              className="inline-flex items-center gap-1 text-blue-700 hover:underline shrink-0"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              <span>Retry</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
