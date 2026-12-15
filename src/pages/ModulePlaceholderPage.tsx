import React from 'react';
import { Layers } from 'lucide-react';
import { AppRouteId } from '../types/engageos';
import { DemoDataNotice } from '../components/ui/States';

interface ModuleRoadmapSpec {
  title: string;
  subtitle: string;
  phaseTarget: string;
  plannedCapabilities: string[];
  dataDependencies: string[];
}

const MODULE_SPECS: Partial<Record<AppRouteId, ModuleRoadmapSpec>> = {
  finance: {
    title: 'Finance & Payment Operations',
    subtitle: 'Multi-currency honorarium tracking, invoice intake, reimbursable expenses, and payout runs.',
    phaseTarget: 'Scheduled for Finance & Payouts Phase',
    plannedCapabilities: [
      'Engagement-level honorarium & reimbursable expense ledger separated strictly by ISO currency',
      'Support for executing engagements while payments remain in Pending Invoice or Payment Pending state',
      'Pro bono expense reimbursement approvals without honorarium',
      'Invoice attachment tracking, batch payment scheduling, and treasury reconciliation',
    ],
    dataDependencies: ['FinanceRecord', 'Payment', 'Reimbursement', 'Engagement'],
  },
  'contracts-documents': {
    title: 'Contracts & Letters of Engagement (LOE)',
    subtitle: 'Document generation, version history, and signature lifecycle tracking.',
    phaseTarget: 'Scheduled for Contracts & Documents Phase',
    plannedCapabilities: [
      'Automated LOE and Pro Bono Confirmation generation from engagement terms',
      'Independent Contract Status tracking (Drafting, Awaiting Signature, Signed)',
      'Document versioning, addendum management, and signature reminders',
    ],
    dataDependencies: ['Contract', 'Engagement', 'FacultyProfile'],
  },
  communications: {
    title: 'Email & Calendar Communications',
    subtitle: 'Centralized faculty outreach, LOE dispatch, and session briefing logs.',
    phaseTarget: 'Scheduled for Communications Phase',
    plannedCapabilities: [
      'Template-driven outreach and confirmation emails linked directly to Engagement records',
      'Calendar invite coordination and session reminder workflows',
      'Chronological communication thread history per faculty member and engagement',
    ],
    dataDependencies: ['Communication', 'Engagement', 'FacultyProfile'],
  },
  feedback: {
    title: 'Feedback Collection & Review',
    subtitle: 'Post-session student and program evaluation dispatch and response tracking.',
    phaseTarget: 'Scheduled for Feedback & Quality Phase',
    plannedCapabilities: [
      'Automated dispatch queues triggered when sessions transition to Completed',
      'Cohort-level response tracking and independent Feedback Status progression',
      'Qualitative and quantitative faculty performance summaries',
    ],
    dataDependencies: ['Feedback', 'Session', 'Cohort'],
  },
  'reports-analytics': {
    title: 'Reports & Executive Analytics',
    subtitle: 'Cross-entity utilization, multi-currency spend analysis, and manager performance reports.',
    phaseTarget: 'Scheduled for Analytics & Reporting Phase',
    plannedCapabilities: [
      'Role-scoped individual, team, and institutional performance reports',
      'Multi-currency financial forecasting without unsafe currency mixing',
      'Scheduled report exports to XLSX and CSV',
    ],
    dataDependencies: ['Engagement', 'FinanceRecord', 'Session', 'User'],
  },
  settings: {
    title: 'Workspace & System Settings',
    subtitle: 'Authentication, server-side authorization rules, workflow automation triggers, and audit trails.',
    phaseTarget: 'Scheduled for Security & Automation Phase',
    plannedCapabilities: [
      'Production database connection and server-side RBAC enforcement',
      'Notification rules for overdue tasks, pending LOEs, and upcoming sessions',
      'Comprehensive audit log viewer across all record mutations',
    ],
    dataDependencies: ['User', 'Team', 'AuditLog'],
  },
};

export interface ModulePlaceholderPageProps {
  routeId: AppRouteId;
  onReturnToOverview: () => void;
}

export const ModulePlaceholderPage: React.FC<ModulePlaceholderPageProps> = ({
  routeId,
  onReturnToOverview,
}) => {
  const spec = MODULE_SPECS[routeId] ?? {
    title: 'Module Roadmap',
    subtitle: 'Planned EngageOS operational module.',
    phaseTarget: 'Scheduled for a subsequent development phase',
    plannedCapabilities: ['Full module implementation planned for upcoming phase.'],
    dataDependencies: [],
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">{spec.title}</h1>
          <p className="text-xs text-slate-500 mt-0.5">{spec.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onReturnToOverview}
          className="h-9 px-4 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md whitespace-nowrap self-start sm:self-auto"
        >
          Back to Overview
        </button>
      </div>

      <DemoDataNotice context={`Phase 1 Architecture Placeholder — ${spec.phaseTarget}. No simulated write actions are active on this screen yet.`} />

      <div className="bg-white border border-slate-200 rounded-md p-6 space-y-5">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-md bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <Layers className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Planned Module Scope</h2>
            <p className="text-xs text-slate-500 mt-0.5">{spec.phaseTarget}</p>
          </div>
        </div>

        <ul className="space-y-2 text-xs text-slate-700 list-disc list-inside">
          {spec.plannedCapabilities.map((item) => (
            <li key={item} className="leading-relaxed">
              {item}
            </li>
          ))}
        </ul>

        {spec.dataDependencies.length > 0 && (
          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-medium text-slate-700">Prepared Data Entities:</span>
            <span className="font-mono text-slate-600">
              {spec.dataDependencies.join(' · ')}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
