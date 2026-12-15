import React, { useMemo } from 'react';
import { ArrowDownRight } from 'lucide-react';
import {
  Cohort,
  DashboardFilters,
  Engagement,
  EngagementStatus,
  FinanceRecord,
  Program,
  Session,
  Task,
  Team,
  Term,
  User,
  WorkspaceMode,
} from '../types/engageos';
import {
  deriveActionCentreItems,
  deriveCohortFinancials,
  deriveDashboardMetrics,
  derivePipelineBreakdown,
  deriveSessionActivitySeries,
  deriveTeamWorkload,
  filterEngagements,
  filterSessions,
  formatCurrencyAmount,
} from '../services/dataService';
import { KpiCard } from '../components/ui/KpiCard';
import { FilterBar } from '../components/ui/FilterBar';
import { DataTable, DataTableColumn } from '../components/ui/DataTable';
import { StatusIndicator } from '../components/ui/StatusIndicator';
import { EngagementPipelineChart, SessionActivityChart } from '../components/ui/Charts';
import { DemoDataNotice, EmptyState } from '../components/ui/States';

export interface OverviewPageProps {
  mode: WorkspaceMode;
  organizationName?: string;
  filters: DashboardFilters;
  onFiltersChange: (next: DashboardFilters) => void;
  onResetFilters: () => void;
  engagements: Engagement[];
  sessions: Session[];
  financeRecords: FinanceRecord[];
  programs: Program[];
  cohorts: Cohort[];
  terms: Term[];
  users: User[];
  teams: Team[];
  tasks: Task[];
  onSelectEngagement: (engagementId: string) => void;
  onNavigateToEngagements: (statusFilter?: EngagementStatus) => void;
}

interface UpcomingSessionRow {
  session: Session;
  engagement: Engagement;
  cohortName: string;
  ownerName: string;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  mode,
  organizationName,
  filters,
  onFiltersChange,
  onResetFilters,
  engagements,
  sessions,
  financeRecords,
  programs,
  cohorts,
  terms,
  users,
  teams,
  tasks,
  onSelectEngagement,
  onNavigateToEngagements,
}) => {
  const referenceDate =
    mode === 'demo' ? '2026-12-14' : new Date().toISOString().slice(0, 10);
  const referenceMonthPrefix = referenceDate.slice(0, 7);

  const entityOptions = useMemo(
    () =>
      Array.from(new Set(engagements.map((e) => e.entityName)))
        .sort()
        .map((v) => ({ value: v, label: v })),
    [engagements]
  );

  const countryOptions = useMemo(
    () =>
      Array.from(new Set(engagements.map((e) => e.country)))
        .sort()
        .map((v) => ({ value: v, label: v })),
    [engagements]
  );

  const filteredEngagements = useMemo(
    () => filterEngagements(engagements, sessions, filters),
    [engagements, sessions, filters]
  );

  const filteredSessions = useMemo(
    () => filterSessions(sessions, filteredEngagements, filters),
    [sessions, filteredEngagements, filters]
  );

  const metrics = useMemo(
    () =>
      deriveDashboardMetrics(
        filteredEngagements,
        filteredSessions,
        financeRecords,
        referenceMonthPrefix
      ),
    [filteredEngagements, filteredSessions, financeRecords, referenceMonthPrefix]
  );

  const pipeline = useMemo(
    () => derivePipelineBreakdown(filteredEngagements),
    [filteredEngagements]
  );

  const activitySeries = useMemo(
    () => deriveSessionActivitySeries(filteredSessions),
    [filteredSessions]
  );

  const cohortFinancials = useMemo(
    () => deriveCohortFinancials(filteredEngagements, financeRecords, cohorts, programs),
    [filteredEngagements, financeRecords, cohorts, programs]
  );

  const actionItems = useMemo(
    () => deriveActionCentreItems(tasks, filteredEngagements),
    [tasks, filteredEngagements]
  );

  const teamWorkload = useMemo(
    () => deriveTeamWorkload(users, teams, filteredEngagements, filteredSessions, tasks),
    [users, teams, filteredEngagements, filteredSessions, tasks]
  );

  const upcomingRows: UpcomingSessionRow[] = useMemo(() => {
    const engMap = new Map(filteredEngagements.map((e) => [e.id, e]));
    const cohortMap = new Map(cohorts.map((c) => [c.id, c.name]));
    const userMap = new Map(users.map((u) => [u.id, u.name]));

    return filteredSessions
      .filter((s) => s.status !== 'Completed' && s.status !== 'Cancelled')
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
      .filter((r): r is UpcomingSessionRow => r !== null);
  }, [filteredSessions, filteredEngagements, cohorts, users]);

  const upcomingColumns: DataTableColumn<UpcomingSessionRow>[] = [
    {
      key: 'faculty',
      header: 'Faculty / CXO',
      sortable: true,
      sortValue: (r) => r.engagement.facultySnapshot.fullNameAtTime,
      render: (r) => (
        <div>
          <div className="font-medium text-slate-900">
            {r.engagement.facultySnapshot.fullNameAtTime}
          </div>
          <div className="text-[11px] text-slate-500">
            {r.engagement.facultySnapshot.organizationAtTime}
          </div>
        </div>
      ),
    },
    {
      key: 'topic',
      header: 'Topic',
      sortable: true,
      sortValue: (r) => r.session.topic,
      render: (r) => <span className="font-medium text-slate-800">{r.session.topic}</span>,
    },
    {
      key: 'cohort',
      header: 'Cohort',
      sortable: true,
      sortValue: (r) => r.cohortName,
      render: (r) => <span className="text-slate-600">{r.cohortName}</span>,
    },
    {
      key: 'date',
      header: 'Session Date',
      sortable: true,
      sortValue: (r) => r.session.scheduledDate,
      render: (r) => (
        <span className="font-mono tabular-nums text-slate-700 whitespace-nowrap">
          {r.session.scheduledDate} · {r.session.startTime}
        </span>
      ),
    },
    {
      key: 'mode',
      header: 'Delivery Mode',
      sortable: true,
      sortValue: (r) => r.session.deliveryMode,
      render: (r) => <span className="text-slate-700 whitespace-nowrap">{r.session.deliveryMode}</span>,
    },
    {
      key: 'owner',
      header: 'Assigned To',
      sortable: true,
      sortValue: (r) => r.ownerName,
      render: (r) => <span className="text-slate-700 whitespace-nowrap">{r.ownerName}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (r) => r.session.status,
      render: (r) => <StatusIndicator status={r.session.status} />,
    },
  ];

  const financeColumns: DataTableColumn<(typeof cohortFinancials)[number]>[] = [
    {
      key: 'cohort',
      header: 'Cohort',
      sortable: true,
      widthClass: 'min-w-[260px]',
      sortValue: (r) => r.cohortName,
      render: (r) => (
        <div className="min-w-[240px]">
          <div className="font-medium text-slate-900 leading-snug">{r.cohortName}</div>
          <div className="text-[11px] text-slate-500 leading-snug">{r.programName}</div>
        </div>
      ),
    },
    {
      key: 'currency',
      header: 'Currency',
      sortable: true,
      sortValue: (r) => r.currency,
      render: (r) => (
        <span className="font-mono font-medium text-slate-800 whitespace-nowrap">
          {r.currency}
        </span>
      ),
    },
    {
      key: 'outstanding',
      header: 'Outstanding',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.outstandingAmount,
      render: (r) => (
        <span className="font-mono font-medium text-slate-900 whitespace-nowrap">
          {formatCurrencyAmount(r.currency, r.outstandingAmount)}
        </span>
      ),
    },
    {
      key: 'completed',
      header: 'Completed Payments',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.completedPaymentsAmount,
      render: (r) => (
        <span className="font-mono text-emerald-700 whitespace-nowrap">
          {formatCurrencyAmount(r.currency, r.completedPaymentsAmount)}
        </span>
      ),
    },
    {
      key: 'invoices',
      header: 'Pending Invoices',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.pendingInvoicesCount,
      render: (r) => <span className="font-mono whitespace-nowrap">{r.pendingInvoicesCount}</span>,
    },
    {
      key: 'loes',
      header: 'Pending LOEs',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.pendingLoesCount,
      render: (r) => <span className="font-mono whitespace-nowrap">{r.pendingLoesCount}</span>,
    },
  ];

  const teamColumns: DataTableColumn<(typeof teamWorkload)[number]>[] = [
    {
      key: 'member',
      header: 'Team Member',
      sortable: true,
      sortValue: (r) => r.name,
      render: (r) => (
        <div>
          <div className="font-medium text-slate-900">{r.name}</div>
          <div className="text-[11px] text-slate-500">
            {r.role} · {r.teamName}
          </div>
        </div>
      ),
    },
    {
      key: 'assigned',
      header: 'Assigned Engagements',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.assignedEngagements,
      render: (r) => <span className="font-mono font-medium">{r.assignedEngagements}</span>,
    },
    {
      key: 'completed',
      header: 'Completed Sessions',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.completedSessions,
      render: (r) => <span className="font-mono">{r.completedSessions}</span>,
    },
    {
      key: 'tasks',
      header: 'Open Tasks',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.openTasks,
      render: (r) => (
        <span className="font-mono">
          {r.openTasks}
          {r.overdueTasks > 0 && (
            <span className="ml-1.5 text-[11px] text-red-700 font-medium">
              ({r.overdueTasks} overdue)
            </span>
          )}
        </span>
      ),
    },
  ];

  const engMap = useMemo(
    () => new Map(engagements.map((e) => [e.id, e])),
    [engagements]
  );

  const dateRangeLabel =
    filters.dateFrom || filters.dateTo
      ? `${filters.dateFrom || 'Start'} to ${filters.dateTo || 'Present'}`
      : 'All Time';

  const scrollToActionCentre = () => {
    document.getElementById('action-centre')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Operational Command Centre
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Daily overview across faculty engagements, upcoming sessions, contracts, and multi-currency payouts.
          </p>
        </div>

        <button
          type="button"
          onClick={scrollToActionCentre}
          className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <span>Action Centre</span>
          <span className="font-mono text-slate-500 tabular-nums">({actionItems.length})</span>
          <ArrowDownRight className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
        </button>
      </div>

      {mode === 'demo' ? (
        <DemoDataNotice />
      ) : (
        <div className="flex items-center justify-between gap-3 px-3.5 py-2 bg-white border border-slate-200 rounded-md text-xs text-slate-700">
          <span>
            Live Organization Database{organizationName ? ` — ${organizationName}` : ''}. Clean workspace ready for Phase 2B operational workflows.
          </span>
        </div>
      )}

      <FilterBar
        filters={filters}
        onChange={onFiltersChange}
        onReset={onResetFilters}
        referenceDate={referenceDate}
        entities={entityOptions}
        programs={programs.map((p) => ({ value: p.id, label: p.name }))}
        cohorts={cohorts.map((c) => ({ value: c.id, label: c.name }))}
        terms={terms.map((t) => ({ value: t.id, label: t.name }))}
        countries={countryOptions}
        teamMembers={users.map((u) => ({ value: u.id, label: u.name }))}
      />

      <section aria-label="Key operational metrics" className="space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-[11px] text-slate-500">
          <span>
            Selected range (<span className="font-mono text-slate-700">{dateRangeLabel}</span>) drives period activity; pipeline &amp; payout cards reflect current operational backlog.
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <KpiCard
            label="Sessions completed this month"
            value={metrics.sessionsCompletedThisMonth}
            subtext={`Selected period (${referenceMonthPrefix})`}
          />
          <KpiCard
            label="Open engagements"
            value={metrics.openEngagements}
            subtext="Current backlog · Requirement / outreach"
            onClick={() => onNavigateToEngagements('Open')}
          />
          <KpiCard
            label="Work-in-progress engagements"
            value={metrics.workInProgressEngagements}
            subtext="Current backlog · Approval & contracting"
            onClick={() => onNavigateToEngagements('Work In Progress')}
          />
          <KpiCard
            label="Confirmed upcoming engagements"
            value={metrics.confirmedUpcomingEngagements}
            subtext="Current schedule · Locked"
            onClick={() => onNavigateToEngagements('Confirmed Upcoming')}
          />
          <KpiCard
            label="Pending payments"
            value={metrics.pendingPaymentsCount}
            subtext="Current backlog · Invoices & settlement"
          />
          <div className="bg-white border border-slate-200 rounded-md p-4">
            <div className="text-xs font-medium text-slate-500 truncate">
              Total outstanding (by currency)
            </div>
            {metrics.outstandingByCurrency.length === 0 ? (
              <div className="mt-2 text-sm font-medium text-slate-500">No pending balances</div>
            ) : (
              <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
                {metrics.outstandingByCurrency.map((entry) => (
                  <div
                    key={entry.currency}
                    className="text-xs font-mono font-semibold text-slate-900 tabular-nums"
                  >
                    {formatCurrencyAmount(entry.currency, entry.amount)}
                  </div>
                ))}
              </div>
            )}
            <div className="mt-1.5 text-[11px] text-slate-500">
              Current backlog · Separated by ISO currency
            </div>
          </div>
          <KpiCard
            label="Commercial engagements"
            value={metrics.commercialEngagementsCount}
            subtext="Selected date range · Click to filter"
            active={filters.engagementType === 'Commercial'}
            onClick={() =>
              onFiltersChange({
                ...filters,
                engagementType: filters.engagementType === 'Commercial' ? 'All' : 'Commercial',
              })
            }
          />
          <KpiCard
            label="Pro bono engagements"
            value={metrics.proBonoEngagementsCount}
            subtext="Selected date range · Zero honorarium"
            active={filters.engagementType === 'Pro bono'}
            onClick={() =>
              onFiltersChange({
                ...filters,
                engagementType: filters.engagementType === 'Pro bono' ? 'All' : 'Pro bono',
              })
            }
          />
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7">
          <SessionActivityChart data={activitySeries} />
        </div>
        <div className="lg:col-span-5">
          <EngagementPipelineChart
            items={pipeline}
            onSelectStatus={(status) => onNavigateToEngagements(status)}
          />
        </div>
      </section>

      <section aria-label="Upcoming sessions" className="space-y-3">
        <div className="flex items-baseline justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Upcoming sessions</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Scheduled and pending confirmation sessions matching active filters
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {upcomingRows.length} sessions
          </span>
        </div>
        <DataTable
          columns={upcomingColumns}
          data={upcomingRows}
          rowKey={(r) => r.session.id}
          onRowClick={(r) => onSelectEngagement(r.engagement.id)}
          emptyTitle="No upcoming sessions"
          emptyDescription="No upcoming sessions match your current filter selection."
          emptyActionLabel="Reset filters"
          onEmptyAction={onResetFilters}
        />
      </section>

      <section aria-label="Financial overview" className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Financial overview (cohort &amp; currency breakdown)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Totals are grouped per cohort and ISO currency without cross-currency aggregation.
          </p>
        </div>
        <DataTable
          columns={financeColumns}
          data={cohortFinancials}
          rowKey={(r) => `${r.cohortId}-${r.currency}`}
          emptyTitle="No financial rows"
          emptyDescription="No cohort financial records match the active filters."
        />
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div aria-label="Team overview" className="xl:col-span-7 min-w-0 space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Team overview</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Individual workload, assigned engagements, completed sessions, and open tasks
            </p>
          </div>
          <DataTable
            columns={teamColumns}
            data={teamWorkload}
            rowKey={(r) => r.userId}
          />
        </div>

        <div id="action-centre" className="xl:col-span-5 min-w-0 space-y-3 scroll-mt-20">
          <div className="flex items-baseline justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Action centre</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Prioritized items requiring follow-up
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {actionItems.length} open
            </span>
          </div>

          {actionItems.length === 0 ? (
            <EmptyState
              title="No pending action items"
              description="All operational tasks for the filtered engagements are resolved."
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-md divide-y divide-slate-100">
              {actionItems.map((task) => {
                const eng = engMap.get(task.engagementId);
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => onSelectEngagement(task.engagementId)}
                    className="w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-900 leading-snug">
                        {task.title}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-500">
                        {task.category} · {eng?.referenceCode ?? task.engagementId} · Due{' '}
                        <span className="font-mono tabular-nums">{task.dueDate}</span>
                      </div>
                    </div>
                    <div className="shrink-0">
                      <StatusIndicator
                        status={task.overdue ? 'Overdue' : task.priority}
                        tone={task.overdue ? 'danger' : undefined}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
