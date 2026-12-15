import {
  Cohort,
  CohortFinancialRow,
  Contract,
  CurrencyAmount,
  CurrencyCode,
  DashboardFilters,
  DashboardMetrics,
  Engagement,
  EngagementStatus,
  EngagementType,
  FacultyProfile,
  FinanceRecord,
  PipelineBreakdownItem,
  Program,
  Session,
  SessionActivityPoint,
  Task,
  Team,
  TeamWorkloadRow,
  User,
} from '../types/engageos';

export const DEFAULT_FILTERS: DashboardFilters = {
  dateFrom: '2026-11-01',
  dateTo: '2027-02-28',
  datePreset: 'custom',
  entityName: 'All',
  programId: 'All',
  cohortId: 'All',
  termId: 'All',
  country: 'All',
  teamMemberId: 'All',
  engagementType: 'All',
  searchQuery: '',
};

export interface EngageDataset {
  users: User[];
  teams: Team[];
  programs: Program[];
  cohorts: Cohort[];
  faculty: FacultyProfile[];
  engagements: Engagement[];
  sessions: Session[];
  financeRecords: FinanceRecord[];
  contracts: Contract[];
  tasks: Task[];
}

export interface CreateEngagementInput {
  title: string;
  facultyId: string;
  entityName: string;
  programId: string;
  cohortId: string;
  termId: string;
  country: string;
  engagementType: EngagementType;
  ownerUserId: string;
  currency: CurrencyCode;
  agreedHonorarium: number;
  reimbursableCap: number;
  sessionTopic: string;
  sessionDate: string;
  deliveryMode: 'In-Person' | 'Live Virtual' | 'Hybrid';
  notes: string;
}

export interface ValidationErrors {
  [field: string]: string;
}

export function validateNewEngagement(input: CreateEngagementInput): ValidationErrors {
  const errors: ValidationErrors = {};
  if (!input.title.trim() || input.title.trim().length < 4) {
    errors.title = 'Engagement title must be at least 4 characters.';
  }
  if (!input.facultyId) {
    errors.facultyId = 'Please select a faculty member or CXO.';
  }
  if (!input.cohortId) {
    errors.cohortId = 'Please select an academic cohort.';
  }
  if (!input.ownerUserId) {
    errors.ownerUserId = 'Please assign a team owner.';
  }
  if (input.engagementType === 'Pro bono' && input.agreedHonorarium > 0) {
    errors.agreedHonorarium = 'Pro bono engagements must have 0 honorarium.';
  }
  if (input.engagementType === 'Commercial' && (Number.isNaN(input.agreedHonorarium) || input.agreedHonorarium <= 0)) {
    errors.agreedHonorarium = 'Commercial engagements require a positive honorarium amount.';
  }
  if (Number.isNaN(input.reimbursableCap) || input.reimbursableCap < 0) {
    errors.reimbursableCap = 'Reimbursable cap cannot be negative.';
  }
  if (!input.sessionTopic.trim()) {
    errors.sessionTopic = 'Initial session topic is required.';
  }
  if (!input.sessionDate) {
    errors.sessionDate = 'Target session date is required.';
  }
  return errors;
}

export function formatCurrencyAmount(currency: CurrencyCode, amount: number): string {
  const formattedNumber = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(amount);
  return `${currency} ${formattedNumber}`;
}

export function filterEngagements(
  engagements: Engagement[],
  sessions: Session[],
  filters: DashboardFilters
): Engagement[] {
  const query = filters.searchQuery.trim().toLowerCase();

  return engagements.filter((eng) => {
    if (filters.entityName !== 'All' && eng.entityName !== filters.entityName) return false;
    if (filters.programId !== 'All' && eng.programId !== filters.programId) return false;
    if (filters.cohortId !== 'All' && eng.cohortId !== filters.cohortId) return false;
    if (filters.termId !== 'All' && eng.termId !== filters.termId) return false;
    if (filters.country !== 'All' && eng.country !== filters.country) return false;
    if (filters.teamMemberId !== 'All' && eng.ownerUserId !== filters.teamMemberId) return false;
    if (filters.engagementType !== 'All' && eng.engagementType !== filters.engagementType) return false;

    if (query) {
      const hay = [
        eng.referenceCode,
        eng.title,
        eng.facultySnapshot.fullNameAtTime,
        eng.facultySnapshot.organizationAtTime,
        eng.country,
        eng.entityName,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(query)) return false;
    }

    // Date range filters engagements that either have a session in range or were updated/created in range when no sessions exist yet.
    const engSessions = sessions.filter((s) => s.engagementId === eng.id);
    if (engSessions.length > 0 && (filters.dateFrom || filters.dateTo)) {
      const hasSessionInRange = engSessions.some((s) => {
        if (filters.dateFrom && s.scheduledDate < filters.dateFrom) return false;
        if (filters.dateTo && s.scheduledDate > filters.dateTo) return false;
        return true;
      });
      if (!hasSessionInRange) return false;
    }

    return true;
  });
}

export function filterSessions(
  sessions: Session[],
  filteredEngagements: Engagement[],
  filters: DashboardFilters
): Session[] {
  const engIds = new Set(filteredEngagements.map((e) => e.id));
  return sessions.filter((s) => {
    if (!engIds.has(s.engagementId)) return false;
    if (filters.dateFrom && s.scheduledDate < filters.dateFrom) return false;
    if (filters.dateTo && s.scheduledDate > filters.dateTo) return false;
    return true;
  });
}

export function deriveDashboardMetrics(
  filteredEngagements: Engagement[],
  filteredSessions: Session[],
  financeRecords: FinanceRecord[],
  referenceMonthPrefix = '2026-12'
): DashboardMetrics {
  const engIds = new Set(filteredEngagements.map((e) => e.id));
  const relevantFinance = financeRecords.filter((f) => engIds.has(f.engagementId));

  const sessionsCompletedThisMonth = filteredSessions.filter(
    (s) => s.status === 'Completed' && s.scheduledDate.startsWith(referenceMonthPrefix)
  ).length;

  const openEngagements = filteredEngagements.filter((e) => e.engagementStatus === 'Open').length;
  const workInProgressEngagements = filteredEngagements.filter(
    (e) => e.engagementStatus === 'Work In Progress'
  ).length;
  const confirmedUpcomingEngagements = filteredEngagements.filter(
    (e) => e.engagementStatus === 'Confirmed Upcoming'
  ).length;

  const pendingPaymentStatuses = new Set(['Pending Invoice', 'Invoice Submitted', 'Payment Pending', 'Partially Paid']);
  const pendingFinance = relevantFinance.filter(
    (f) => f.outstandingAmount > 0 && pendingPaymentStatuses.has(f.status)
  );

  // Group outstanding balances strictly by currency — never combine currencies into one number.
  const currencyTotals = new Map<CurrencyCode, number>();
  for (const record of pendingFinance) {
    const prev = currencyTotals.get(record.currency) ?? 0;
    currencyTotals.set(record.currency, prev + record.outstandingAmount);
  }

  const outstandingByCurrency: CurrencyAmount[] = Array.from(currencyTotals.entries())
    .map(([currency, amount]) => ({ currency, amount }))
    .sort((a, b) => b.amount - a.amount);

  return {
    sessionsCompletedThisMonth,
    openEngagements,
    workInProgressEngagements,
    confirmedUpcomingEngagements,
    pendingPaymentsCount: pendingFinance.length,
    outstandingByCurrency,
    commercialEngagementsCount: filteredEngagements.filter((e) => e.engagementType === 'Commercial').length,
    proBonoEngagementsCount: filteredEngagements.filter((e) => e.engagementType === 'Pro bono').length,
  };
}

export function derivePipelineBreakdown(filteredEngagements: Engagement[]): PipelineBreakdownItem[] {
  const order: EngagementStatus[] = [
    'Open',
    'Work In Progress',
    'Confirmed Upcoming',
    'In Execution',
    'Completed',
    'On Hold',
    'Cancelled',
  ];
  const total = filteredEngagements.length;

  return order
    .map((status) => {
      const count = filteredEngagements.filter((e) => e.engagementStatus === status).length;
      return {
        status,
        count,
        percentage: total > 0 ? Math.round((count / total) * 100) : 0,
      };
    })
    .filter((item) => item.count > 0 || ['Open', 'Work In Progress', 'Confirmed Upcoming', 'In Execution', 'Completed'].includes(item.status));
}

export function deriveSessionActivitySeries(filteredSessions: Session[]): SessionActivityPoint[] {
  const buckets = new Map<string, { periodLabel: string; sortKey: string; completed: number; upcoming: number }>();

  for (const session of filteredSessions) {
    if (session.status === 'Cancelled') continue;
    const monthKey = session.scheduledDate.slice(0, 7); // YYYY-MM
    const [year, month] = monthKey.split('-').map(Number);
    const dateObj = new Date(Date.UTC(year, (month || 1) - 1, 1));
    const label = dateObj.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });

    const existing = buckets.get(monthKey) ?? {
      periodLabel: label,
      sortKey: monthKey,
      completed: 0,
      upcoming: 0,
    };

    if (session.status === 'Completed') {
      existing.completed += 1;
    } else {
      existing.upcoming += 1;
    }

    buckets.set(monthKey, existing);
  }

  return Array.from(buckets.values()).sort((a, b) => a.sortKey.localeCompare(b.sortKey));
}

/**
 * Cohort-wise financial overview grouped by (cohortId, currency) so different currencies
 * are never summed into an invalid combined number.
 */
export function deriveCohortFinancials(
  filteredEngagements: Engagement[],
  financeRecords: FinanceRecord[],
  cohorts: Cohort[],
  programs: Program[]
): CohortFinancialRow[] {
  const engMap = new Map(filteredEngagements.map((e) => [e.id, e]));
  const cohortMap = new Map(cohorts.map((c) => [c.id, c]));
  const programMap = new Map(programs.map((p) => [p.id, p]));

  const rows = new Map<string, CohortFinancialRow>();

  for (const eng of filteredEngagements) {
    const cohort = cohortMap.get(eng.cohortId);
    const program = programMap.get(eng.programId);
    if (!cohort) continue;

    const engFinance = financeRecords.filter((f) => f.engagementId === eng.id);
    const currency: CurrencyCode = engFinance[0]?.currency ?? eng.currency;
    const key = `${eng.cohortId}::${currency}`;

    const existing = rows.get(key) ?? {
      cohortId: cohort.id,
      cohortName: cohort.name,
      programName: program?.name ?? 'Unassigned Program',
      currency,
      outstandingAmount: 0,
      completedPaymentsAmount: 0,
      pendingInvoicesCount: 0,
      pendingLoesCount: 0,
      engagementCount: 0,
    };

    existing.engagementCount += 1;
    if (eng.contractStatus === 'Drafting' || eng.contractStatus === 'Awaiting Signature') {
      existing.pendingLoesCount += 1;
    }

    for (const fin of engFinance) {
      if (fin.currency === currency) {
        existing.outstandingAmount += fin.outstandingAmount;
        existing.completedPaymentsAmount += fin.paidAmount;
        if (fin.status === 'Pending Invoice') {
          existing.pendingInvoicesCount += 1;
        }
      }
    }

    rows.set(key, existing);
  }

  // Also ensure any matching finance record with a distinct currency gets captured
  for (const fin of financeRecords) {
    const eng = engMap.get(fin.engagementId);
    if (!eng) continue;
    const key = `${fin.cohortId}::${fin.currency}`;
    if (!rows.has(key)) {
      const cohort = cohortMap.get(fin.cohortId);
      const program = programMap.get(eng.programId);
      rows.set(key, {
        cohortId: fin.cohortId,
        cohortName: cohort?.name ?? fin.cohortId,
        programName: program?.name ?? 'Program',
        currency: fin.currency,
        outstandingAmount: fin.outstandingAmount,
        completedPaymentsAmount: fin.paidAmount,
        pendingInvoicesCount: fin.status === 'Pending Invoice' ? 1 : 0,
        pendingLoesCount: 0,
        engagementCount: 1,
      });
    }
  }

  return Array.from(rows.values()).sort((a, b) => a.cohortName.localeCompare(b.cohortName));
}

export function deriveTeamWorkload(
  users: User[],
  teams: Team[],
  filteredEngagements: Engagement[],
  filteredSessions: Session[],
  tasks: Task[]
): TeamWorkloadRow[] {
  const teamMap = new Map(teams.map((t) => [t.id, t.name]));
  const engIds = new Set(filteredEngagements.map((e) => e.id));

  return users
    .filter((u) => u.active)
    .map((user) => {
      const assignedEngagements = filteredEngagements.filter((e) => e.ownerUserId === user.id).length;
      const completedSessions = filteredSessions.filter(
        (s) => s.ownerUserId === user.id && s.status === 'Completed'
      ).length;
      const userTasks = tasks.filter(
        (t) => t.assignedUserId === user.id && !t.completed && engIds.has(t.engagementId)
      );
      const overdueTasks = userTasks.filter((t) => t.overdue).length;

      return {
        userId: user.id,
        name: user.name,
        role: user.role,
        teamName: teamMap.get(user.teamId) ?? 'Operations',
        assignedEngagements,
        completedSessions,
        openTasks: userTasks.length,
        overdueTasks,
      };
    })
    .sort((a, b) => b.assignedEngagements - a.assignedEngagements);
}

export function deriveActionCentreItems(
  tasks: Task[],
  filteredEngagements: Engagement[]
): Task[] {
  const engIds = new Set(filteredEngagements.map((e) => e.id));
  const priorityWeight: Record<Task['priority'], number> = {
    High: 0,
    Medium: 1,
    Low: 2,
  };

  return tasks
    .filter((t) => !t.completed && engIds.has(t.engagementId))
    .sort((a, b) => {
      if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
      if (priorityWeight[a.priority] !== priorityWeight[b.priority]) {
        return priorityWeight[a.priority] - priorityWeight[b.priority];
      }
      return a.dueDate.localeCompare(b.dueDate);
    });
}
