import React, { useState } from 'react';
import { Database, RefreshCw, ShieldCheck } from 'lucide-react';
import {
  ConnectionCheckResult,
  FIREBASE_PROJECT_ID,
  FIRESTORE_DATABASE_ID,
  formatUserFriendlyError,
} from '../lib/firebase';
import {
  AuditLogEntry,
  OrganizationRecord,
  UserProfileRecord,
} from '../types/engageos';
import { canManageOrganization } from '../services/rbacService';
import { updateOrganizationSettings } from '../services/firebaseOrgService';
import { FormField, inputControlClass } from '../components/ui/FormField';
import { DataTable, DataTableColumn } from '../components/ui/DataTable';
import { StatusIndicator } from '../components/ui/StatusIndicator';
import { useToast } from '../components/ui/ToastProvider';

export interface SettingsPageProps {
  currentUserProfile: UserProfileRecord;
  organization: OrganizationRecord;
  connectionStatus: ConnectionCheckResult | null;
  auditLogs: AuditLogEntry[];
  onRecheckConnection: () => Promise<void>;
  onRefreshWorkspace: () => Promise<void>;
  onNavigateToTeamManagement: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  currentUserProfile,
  organization,
  connectionStatus,
  auditLogs,
  onRecheckConnection,
  onRefreshWorkspace,
  onNavigateToTeamManagement,
}) => {
  const { pushToast } = useToast();
  const isAdmin = canManageOrganization(
    currentUserProfile.role,
    currentUserProfile.accountStatus
  );

  const [orgName, setOrgName] = useState(organization.name);
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  if (!isAdmin) {
    return (
      <div className="max-w-3xl space-y-4">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Organization Settings
        </h1>
        <div className="bg-white border border-slate-200 rounded-md p-6 flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1 text-xs">
            <div className="font-semibold text-slate-900">Administrator Access Required</div>
            <p className="text-slate-600">
              Organization settings, database diagnostics, and user provisioning are restricted to users with the Administrator role.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (orgName.trim().length < 2) {
      setFormError('Organization name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await updateOrganizationSettings({
        actor: currentUserProfile,
        organizationId: organization.id,
        name: orgName,
      });
      pushToast('Organization updated', 'Changes persisted to Cloud Firestore and recorded in the audit log.', 'success');
      await onRefreshWorkspace();
    } catch (error) {
      setFormError(formatUserFriendlyError(error));
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    setChecking(true);
    try {
      await onRecheckConnection();
    } finally {
      setChecking(false);
    }
  };

  const recentColumns: DataTableColumn<AuditLogEntry>[] = [
    {
      key: 'timestamp',
      header: 'Timestamp (UTC)',
      render: (a) => (
        <span className="font-mono text-[11px] text-slate-600 whitespace-nowrap">
          {a.timestamp.slice(0, 19).replace('T', ' ')}
        </span>
      ),
    },
    {
      key: 'action',
      header: 'Event',
      render: (a) => <span className="font-mono text-[11px] font-semibold text-slate-800">{a.action}</span>,
    },
    {
      key: 'summary',
      header: 'Summary',
      render: (a) => <span className="text-slate-700">{a.summary}</span>,
    },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Organization &amp; Security Settings
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Manage institutional tenant profile, Cloud Firestore connectivity, and security governance.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form
          onSubmit={(e) => void handleSaveOrg(e)}
          className="bg-white border border-slate-200 rounded-md p-5 space-y-4"
        >
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Organization Profile</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tenant configuration stored in Cloud Firestore.
            </p>
          </div>

          {formError && (
            <div className="p-2.5 bg-red-50 border border-red-200 rounded text-xs text-red-700" role="alert">
              {formError}
            </div>
          )}

          <FormField id="org-name" label="Organization Name" required>
            <input
              id="org-name"
              type="text"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              className={inputControlClass}
            />
          </FormField>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="bg-slate-50 border border-slate-200 rounded p-2.5">
              <div className="text-[11px] text-slate-500">Organization ID</div>
              <div className="font-mono font-medium text-slate-800 mt-0.5">{organization.id}</div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded p-2.5">
              <div className="text-[11px] text-slate-500">URL Slug</div>
              <div className="font-mono font-medium text-slate-800 mt-0.5 truncate">{organization.slug}</div>
            </div>
          </div>

          <div className="pt-1">
            <button
              type="submit"
              disabled={saving}
              className="h-9 px-4 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-md"
            >
              {saving ? 'Saving...' : 'Save Organization Settings'}
            </button>
          </div>
        </form>

        <div className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                <Database className="h-4 w-4 text-slate-700" aria-hidden="true" />
                <span>Database &amp; Security Status</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Live Firestore connectivity and active enforcement rules.
              </p>
            </div>
            <StatusIndicator
              status={connectionStatus?.connected ? 'Connected' : 'Check Required'}
              tone={connectionStatus?.connected ? 'success' : 'warning'}
            />
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-500">Firebase Project</span>
              <span className="font-mono text-slate-800">{FIREBASE_PROJECT_ID}</span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-500">Firestore Database ID</span>
              <span className="font-mono text-slate-800 truncate max-w-[210px]" title={FIRESTORE_DATABASE_ID}>
                {FIRESTORE_DATABASE_ID}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-500">Authentication</span>
              <span className="text-slate-800 font-medium">Google Sign-In (Invite-Gated)</span>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span className="text-slate-500">Authorization</span>
              <span className="text-slate-800 font-medium">Database-Level Firestore RBAC</span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-slate-500 truncate">
              {connectionStatus?.message ?? 'Ready'}
            </span>
            <button
              type="button"
              onClick={() => void handleTestConnection()}
              disabled={checking}
              className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Test Connection</span>
            </button>
          </div>
        </div>
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Recent Audit Activity</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Latest 5 security and organizational events.
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateToTeamManagement}
            className="text-xs font-medium text-blue-700 hover:underline"
          >
            View Full Audit History
          </button>
        </div>
        <DataTable
          columns={recentColumns}
          data={auditLogs.slice(0, 5)}
          rowKey={(a) => a.id}
          emptyTitle="No recent audit events"
          emptyDescription="Governance and authentication events will appear here."
        />
      </section>
    </div>
  );
};
