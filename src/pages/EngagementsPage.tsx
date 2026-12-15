import React, { useMemo, useState } from 'react';
import {
  Cohort,
  Engagement,
  EngagementStatus,
  Program,
  User,
} from '../types/engageos';
import { formatCurrencyAmount } from '../services/dataService';
import { DataTable, DataTableColumn } from '../components/ui/DataTable';
import { StatusIndicator } from '../components/ui/StatusIndicator';
import { DemoDataNotice } from '../components/ui/States';

export interface EngagementsPageProps {
  engagements: Engagement[];
  programs: Program[];
  cohorts: Cohort[];
  users: User[];
  initialStatusFilter?: EngagementStatus | 'All';
  onSelectEngagement: (engagementId: string) => void;
  onOpenQuickCreate: () => void;
}

const STATUS_TABS: Array<EngagementStatus | 'All'> = [
  'All',
  'Open',
  'Work In Progress',
  'Confirmed Upcoming',
  'In Execution',
  'Completed',
];

export const EngagementsPage: React.FC<EngagementsPageProps> = ({
  engagements,
  programs,
  cohorts,
  users,
  initialStatusFilter = 'All',
  onSelectEngagement,
  onOpenQuickCreate,
}) => {
  const [statusFilter, setStatusFilter] = useState<EngagementStatus | 'All'>(initialStatusFilter);
  const [search, setSearch] = useState('');

  const programMap = useMemo(() => new Map(programs.map((p) => [p.id, p.code])), [programs]);
  const cohortMap = useMemo(() => new Map(cohorts.map((c) => [c.id, c.name])), [cohorts]);
  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u.name])), [users]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return engagements.filter((e) => {
      if (statusFilter !== 'All' && e.engagementStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        e.referenceCode.toLowerCase().includes(q) ||
        e.title.toLowerCase().includes(q) ||
        e.facultySnapshot.fullNameAtTime.toLowerCase().includes(q) ||
        e.entityName.toLowerCase().includes(q)
      );
    });
  }, [engagements, statusFilter, search]);

  const columns: DataTableColumn<Engagement>[] = [
    {
      key: 'ref',
      header: 'ID',
      sortable: true,
      sortValue: (e) => e.referenceCode,
      render: (e) => <span className="font-mono text-slate-600 whitespace-nowrap">{e.referenceCode}</span>,
    },
    {
      key: 'title',
      header: 'Engagement & Faculty',
      sortable: true,
      sortValue: (e) => e.title,
      render: (e) => (
        <div>
          <div className="font-medium text-slate-900">{e.title}</div>
          <div className="text-[11px] text-slate-500">
            {e.facultySnapshot.fullNameAtTime} · {e.facultySnapshot.organizationAtTime}
          </div>
        </div>
      ),
    },
    {
      key: 'program',
      header: 'Program / Cohort',
      render: (e) => (
        <div>
          <div className="text-slate-800">{programMap.get(e.programId) ?? e.programId}</div>
          <div className="text-[11px] text-slate-500 truncate max-w-[180px]">
            {cohortMap.get(e.cohortId) ?? e.cohortId}
          </div>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      sortable: true,
      sortValue: (e) => e.engagementType,
      render: (e) => (
        <div>
          <div className="text-slate-800">{e.engagementType}</div>
          <div className="text-[11px] font-mono text-slate-500 tabular-nums">
            {formatCurrencyAmount(e.currency, e.agreedHonorarium)}
          </div>
        </div>
      ),
    },
    {
      key: 'engStatus',
      header: 'Engagement',
      sortable: true,
      sortValue: (e) => e.engagementStatus,
      render: (e) => <StatusIndicator status={e.engagementStatus} />,
    },
    {
      key: 'contractStatus',
      header: 'Contract / LOE',
      sortable: true,
      sortValue: (e) => e.contractStatus,
      render: (e) => <StatusIndicator status={e.contractStatus} />,
    },
    {
      key: 'financeStatus',
      header: 'Finance',
      sortable: true,
      sortValue: (e) => e.financeStatus,
      render: (e) => <StatusIndicator status={e.financeStatus} />,
    },
    {
      key: 'owner',
      header: 'Owner',
      sortable: true,
      sortValue: (e) => userMap.get(e.ownerUserId) ?? '',
      render: (e) => <span className="text-slate-700 whitespace-nowrap">{userMap.get(e.ownerUserId)}</span>,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Engagements</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Track independent lead, engagement, contract, finance, and feedback lifecycles.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenQuickCreate}
          className="h-9 px-4 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md whitespace-nowrap self-start sm:self-auto"
        >
          New Engagement
        </button>
      </div>

      <DemoDataNotice />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        <input
          type="search"
          aria-label="Search engagements"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search ID, title, faculty..."
          className="h-9 px-3 text-xs bg-white border border-slate-200 rounded-md w-full md:w-64 focus:outline-none focus:ring-2 focus:ring-blue-600"
        />
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        rowKey={(e) => e.id}
        onRowClick={(e) => onSelectEngagement(e.id)}
        emptyTitle="No engagements match this view"
        emptyDescription="Clear the status tab or search term to inspect all demonstration engagements."
        emptyActionLabel="Show all engagements"
        onEmptyAction={() => {
          setStatusFilter('All');
          setSearch('');
        }}
      />
    </div>
  );
};
