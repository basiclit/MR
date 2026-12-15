import React from 'react';
import {
  Cohort,
  Engagement,
  FinanceRecord,
  Program,
  Session,
  User,
  WORKFLOW_STAGES,
} from '../../types/engageos';
import { formatCurrencyAmount } from '../../services/dataService';
import { SidePanel } from '../ui/Dialog';
import { StatusIndicator } from '../ui/StatusIndicator';

export interface EngagementDetailPanelProps {
  engagement: Engagement | null;
  onClose: () => void;
  sessions: Session[];
  financeRecords: FinanceRecord[];
  programs: Program[];
  cohorts: Cohort[];
  users: User[];
}

export const EngagementDetailPanel: React.FC<EngagementDetailPanelProps> = ({
  engagement,
  onClose,
  sessions,
  financeRecords,
  programs,
  cohorts,
  users,
}) => {
  if (!engagement) return null;

  const program = programs.find((p) => p.id === engagement.programId);
  const cohort = cohorts.find((c) => c.id === engagement.cohortId);
  const owner = users.find((u) => u.id === engagement.ownerUserId);
  const engSessions = sessions.filter((s) => s.engagementId === engagement.id);
  const engFinance = financeRecords.filter((f) => f.engagementId === engagement.id);
  const currentStageIdx = WORKFLOW_STAGES.indexOf(engagement.workflowStage);

  return (
    <SidePanel
      open={Boolean(engagement)}
      onClose={onClose}
      title={engagement.title}
      subtitle={`${engagement.referenceCode} · ${engagement.facultySnapshot.fullNameAtTime}`}
      widthClass="max-w-2xl"
    >
      <div className="space-y-6">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pb-5 border-b border-slate-200">
          <div>
            <div className="text-[11px] text-slate-500">Faculty Snapshot</div>
            <div className="mt-1 text-xs font-medium text-slate-900">
              {engagement.facultySnapshot.fullNameAtTime}
            </div>
            <div className="text-[11px] text-slate-500">
              {engagement.facultySnapshot.titleAtTime} · {engagement.facultySnapshot.organizationAtTime}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Program & Cohort</div>
            <div className="mt-1 text-xs font-medium text-slate-900">
              {program?.name ?? engagement.programId}
            </div>
            <div className="text-[11px] text-slate-500">{cohort?.name ?? engagement.cohortId}</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Owner & Entity</div>
            <div className="mt-1 text-xs font-medium text-slate-900">{owner?.name ?? 'Unassigned'}</div>
            <div className="text-[11px] text-slate-500">
              {engagement.entityName} · {engagement.country}
            </div>
          </div>
        </div>

        <div>
          <h3 className="text-xs font-semibold text-slate-900 mb-3">
            Independent Lifecycle Statuses
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 border border-slate-200 rounded-md p-3.5 bg-slate-50/50">
            <div>
              <div className="text-[11px] text-slate-500 mb-1">Lead Stage</div>
              <div className="text-xs font-medium text-slate-800">{engagement.leadStage}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 mb-1">Engagement Status</div>
              <StatusIndicator status={engagement.engagementStatus} />
            </div>
            <div>
              <div className="text-[11px] text-slate-500 mb-1">Contract / LOE</div>
              <StatusIndicator status={engagement.contractStatus} />
            </div>
            <div>
              <div className="text-[11px] text-slate-500 mb-1">Finance Status</div>
              <StatusIndicator status={engagement.financeStatus} />
            </div>
            <div>
              <div className="text-[11px] text-slate-500 mb-1">Feedback Status</div>
              <StatusIndicator status={engagement.feedbackStatus} />
            </div>
            <div>
              <div className="text-[11px] text-slate-500 mb-1">Commercial Model</div>
              <div className="text-xs font-medium text-slate-800">{engagement.engagementType}</div>
            </div>
          </div>
        </div>

        <div>
          <h3 className="text-xs font-semibold text-slate-900 mb-2.5">
            12-Stage End-to-End Workflow
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {WORKFLOW_STAGES.map((stage, idx) => {
              const isPast = idx < currentStageIdx;
              const isCurrent = idx === currentStageIdx;
              return (
                <div
                  key={stage}
                  className={`px-2.5 py-1.5 rounded border text-[11px] ${
                    isCurrent
                      ? 'border-blue-600 bg-blue-50 text-blue-900 font-semibold'
                      : isPast
                      ? 'border-slate-200 bg-slate-100 text-slate-700'
                      : 'border-slate-200 bg-white text-slate-400'
                  }`}
                >
                  <span className="font-mono mr-1">{String(idx + 1).padStart(2, '0')}.</span>
                  <span>{stage}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <h3 className="text-xs font-semibold text-slate-900 mb-2.5">
            Scheduled Sessions ({engSessions.length})
          </h3>
          {engSessions.length === 0 ? (
            <p className="text-xs text-slate-500">No sessions scheduled yet.</p>
          ) : (
            <div className="border border-slate-200 rounded-md divide-y divide-slate-100">
              {engSessions.map((ses) => (
                <div key={ses.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-900 truncate">
                      Session {ses.sessionNumber}: {ses.topic}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                      {ses.scheduledDate} · {ses.startTime} ({ses.durationMinutes}m) · {ses.deliveryMode}
                    </div>
                  </div>
                  <StatusIndicator status={ses.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <h3 className="text-xs font-semibold text-slate-900 mb-2.5">
            Financial Summary ({engagement.currency})
          </h3>
          <div className="border border-slate-200 rounded-md p-3.5 grid grid-cols-3 gap-4">
            <div>
              <div className="text-[11px] text-slate-500">Agreed Honorarium</div>
              <div className="mt-1 text-sm font-semibold text-slate-900 font-mono tabular-nums">
                {formatCurrencyAmount(engagement.currency, engagement.agreedHonorarium)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Reimbursable Cap</div>
              <div className="mt-1 text-sm font-semibold text-slate-900 font-mono tabular-nums">
                {formatCurrencyAmount(engagement.currency, engagement.reimbursableCap)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Outstanding Balance</div>
              <div className="mt-1 text-sm font-semibold text-slate-900 font-mono tabular-nums">
                {formatCurrencyAmount(
                  engagement.currency,
                  engFinance.reduce((acc, f) => acc + f.outstandingAmount, 0)
                )}
              </div>
            </div>
          </div>
        </div>

        {engagement.notes && (
          <div>
            <h3 className="text-xs font-semibold text-slate-900 mb-1.5">Operational Notes</h3>
            <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-200 rounded-md p-3">
              {engagement.notes}
            </p>
          </div>
        )}
      </div>
    </SidePanel>
  );
};
