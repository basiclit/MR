import React, { useMemo, useState } from 'react';
import { Cohort, DeliveryMode, Engagement, Session, User } from '../types/engageos';
import { DataTable, DataTableColumn } from '../components/ui/DataTable';
import { StatusIndicator } from '../components/ui/StatusIndicator';
import { DemoDataNotice } from '../components/ui/States';

export interface CalendarPageProps {
  sessions: Session[];
  engagements: Engagement[];
  cohorts: Cohort[];
  users: User[];
  onSelectEngagement: (engagementId: string) => void;
}

interface CalendarRow {
  session: Session;
  engagement: Engagement;
  cohortName: string;
  ownerName: string;
}

export const CalendarPage: React.FC<CalendarPageProps> = ({
  sessions,
  engagements,
  cohorts,
  users,
  onSelectEngagement,
}) => {
  const [modeFilter, setModeFilter] = useState<DeliveryMode | 'All'>('All');

  const rows: CalendarRow[] = useMemo(() => {
    const engMap = new Map(engagements.map((e) => [e.id, e]));
    const cohortMap = new Map(cohorts.map((c) => [c.id, c.name]));
    const userMap = new Map(users.map((u) => [u.id, u.name]));

    return sessions
      .filter((s) => modeFilter === 'All' || s.deliveryMode === modeFilter)
      .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate))
      .map((session) => {
        const engagement = engMap.get(session.engagementId);
        if (!engagement) return null;
        return {
          session,
          engagement,
          cohortName: cohortMap.get(engagement.cohortId) ?? engagement.cohortId,
          ownerName: userMap.get(session.ownerUserId) ?? 'Unassigned',
        };
      })
      .filter((r): r is CalendarRow => r !== null);
  }, [sessions, engagements, cohorts, users, modeFilter]);

  const columns: DataTableColumn<CalendarRow>[] = [
    {
      key: 'date',
      header: 'Date & Time',
      sortable: true,
      sortValue: (r) => `${r.session.scheduledDate} ${r.session.startTime}`,
      render: (r) => (
        <div className="font-mono tabular-nums whitespace-nowrap">
          <div className="font-medium text-slate-900">{r.session.scheduledDate}</div>
          <div className="text-[11px] text-slate-500">
            {r.session.startTime} · {r.session.durationMinutes} min
          </div>
        </div>
      ),
    },
    {
      key: 'topic',
      header: 'Session Topic & Engagement',
      sortable: true,
      sortValue: (r) => r.session.topic,
      render: (r) => (
        <div>
          <div className="font-medium text-slate-900">{r.session.topic}</div>
          <div className="text-[11px] text-slate-500">
            {r.engagement.referenceCode} · {r.engagement.facultySnapshot.fullNameAtTime}
          </div>
        </div>
      ),
    },
    {
      key: 'cohort',
      header: 'Cohort',
      render: (r) => <span className="text-slate-700">{r.cohortName}</span>,
    },
    {
      key: 'location',
      header: 'Mode & Venue',
      render: (r) => (
        <div>
          <div className="text-slate-800">{r.session.deliveryMode}</div>
          <div className="text-[11px] text-slate-500">{r.session.locationOrLink}</div>
        </div>
      ),
    },
    {
      key: 'owner',
      header: 'Coordinator',
      render: (r) => <span className="text-slate-700 whitespace-nowrap">{r.ownerName}</span>,
    },
    {
      key: 'status',
      header: 'Session Status',
      sortable: true,
      sortValue: (r) => r.session.status,
      render: (r) => <StatusIndicator status={r.session.status} />,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Session Calendar
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Chronological schedule across all multi-session faculty and CXO engagements.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md self-start sm:self-auto">
          {(['All', 'In-Person', 'Live Virtual', 'Hybrid'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setModeFilter(mode)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                modeFilter === mode
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      <DemoDataNotice context="Phase 1 Demonstration Schedule — Interactive calendar sync and room booking workflows will be introduced in a subsequent phase." />

      <DataTable
        columns={columns}
        data={rows}
        rowKey={(r) => r.session.id}
        onRowClick={(r) => onSelectEngagement(r.engagement.id)}
      />
    </div>
  );
};
