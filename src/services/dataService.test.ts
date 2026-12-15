import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FILTERS,
  deriveActionCentreItems,
  deriveCohortFinancials,
  deriveDashboardMetrics,
  derivePipelineBreakdown,
  deriveSessionActivitySeries,
  deriveTeamWorkload,
  filterEngagements,
  filterSessions,
  validateNewEngagement,
} from './dataService';
import {
  DEMO_COHORTS,
  DEMO_ENGAGEMENTS,
  DEMO_FINANCE_RECORDS,
  DEMO_PROGRAMS,
  DEMO_SESSIONS,
  DEMO_TASKS,
  DEMO_TEAMS,
  DEMO_USERS,
} from '../data/mockDataset';

test('deriveDashboardMetrics derives consistent KPI counts and never combines currencies', () => {
  const filteredEng = filterEngagements(DEMO_ENGAGEMENTS, DEMO_SESSIONS, DEFAULT_FILTERS);
  const filteredSes = filterSessions(DEMO_SESSIONS, filteredEng, DEFAULT_FILTERS);
  const metrics = deriveDashboardMetrics(filteredEng, filteredSes, DEMO_FINANCE_RECORDS, '2026-12');

  // Completed sessions in Dec 2026: ses-203, ses-204, ses-205, ses-206
  assert.equal(metrics.sessionsCompletedThisMonth, 4);
  assert.equal(metrics.openEngagements, 2);
  assert.equal(metrics.workInProgressEngagements, 3);
  assert.equal(metrics.confirmedUpcomingEngagements, 2);
  assert.equal(metrics.commercialEngagementsCount, 8);
  assert.equal(metrics.proBonoEngagementsCount, 4);

  // Currencies must remain grouped by CurrencyCode
  const currencyMap = new Map(metrics.outstandingByCurrency.map((c) => [c.currency, c.amount]));
  assert.equal(currencyMap.get('SGD'), 13500);
  assert.equal(currencyMap.get('EUR'), 10400);
  assert.equal(currencyMap.get('USD'), 10420);
  assert.equal(currencyMap.get('GBP'), 6680);
  assert.equal(currencyMap.get('AED'), 1150);
});

test('filtering by engagementType Pro bono enforces zero honorarium across filtered records', () => {
  const filters = { ...DEFAULT_FILTERS, engagementType: 'Pro bono' as const };
  const filteredEng = filterEngagements(DEMO_ENGAGEMENTS, DEMO_SESSIONS, filters);
  const filteredSes = filterSessions(DEMO_SESSIONS, filteredEng, filters);
  const metrics = deriveDashboardMetrics(filteredEng, filteredSes, DEMO_FINANCE_RECORDS, '2026-12');

  assert.equal(filteredEng.length, 4);
  assert.equal(metrics.commercialEngagementsCount, 0);
  assert.equal(metrics.proBonoEngagementsCount, 4);
  assert.ok(filteredEng.every((e) => e.agreedHonorarium === 0));
});

test('deriveCohortFinancials keeps currencies separated per cohort', () => {
  const filteredEng = filterEngagements(DEMO_ENGAGEMENTS, DEMO_SESSIONS, DEFAULT_FILTERS);
  const rows = deriveCohortFinancials(filteredEng, DEMO_FINANCE_RECORDS, DEMO_COHORTS, DEMO_PROGRAMS);

  // Cohort 2026-A has both GBP and USD engagements, so it must produce separate currency rows
  const c26aRows = rows.filter((r) => r.cohortId === 'coh-2026-a');
  assert.equal(c26aRows.length, 2);
  const gbpRow = c26aRows.find((r) => r.currency === 'GBP');
  const usdRow = c26aRows.find((r) => r.currency === 'USD');
  assert.ok(gbpRow);
  assert.ok(usdRow);
  assert.equal(gbpRow.outstandingAmount, 6680);
  assert.equal(gbpRow.completedPaymentsAmount, 4350);
  assert.equal(usdRow.outstandingAmount, 6420);
});

test('deriveActionCentreItems puts overdue tasks first and respects engagement filters', () => {
  const filters = { ...DEFAULT_FILTERS, cohortId: 'coh-2026-b' };
  const filteredEng = filterEngagements(DEMO_ENGAGEMENTS, DEMO_SESSIONS, filters);
  const items = deriveActionCentreItems(DEMO_TASKS, filteredEng);

  assert.equal(items.length, 2);
  assert.equal(items[0].overdue, true);
  assert.equal(items[0].id, 'tsk-905');
});

test('deriveSessionActivitySeries and derivePipelineBreakdown compute non-empty consistent totals', () => {
  const filteredEng = filterEngagements(DEMO_ENGAGEMENTS, DEMO_SESSIONS, DEFAULT_FILTERS);
  const filteredSes = filterSessions(DEMO_SESSIONS, filteredEng, DEFAULT_FILTERS);

  const pipeline = derivePipelineBreakdown(filteredEng);
  const pipelineTotal = pipeline.reduce((sum, item) => sum + item.count, 0);
  assert.equal(pipelineTotal, filteredEng.length);

  const series = deriveSessionActivitySeries(filteredSes);
  assert.ok(series.length >= 3);
  const decBucket = series.find((s) => s.sortKey === '2026-12');
  assert.ok(decBucket);
  assert.equal(decBucket.completed, 4);
  assert.equal(decBucket.upcoming, 4);
});

test('deriveTeamWorkload calculates assignments per team member accurately', () => {
  const filteredEng = filterEngagements(DEMO_ENGAGEMENTS, DEMO_SESSIONS, DEFAULT_FILTERS);
  const filteredSes = filterSessions(DEMO_SESSIONS, filteredEng, DEFAULT_FILTERS);
  const workload = deriveTeamWorkload(DEMO_USERS, DEMO_TEAMS, filteredEng, filteredSes, DEMO_TASKS);

  const totalAssigned = workload.reduce((acc, w) => acc + w.assignedEngagements, 0);
  assert.equal(totalAssigned, filteredEng.length);
});

test('validateNewEngagement enforces required fields and Pro bono zero honorarium rule', () => {
  const invalidErrors = validateNewEngagement({
    title: 'AB',
    facultyId: '',
    entityName: 'Global Campus Network',
    programId: 'prog-gmba',
    cohortId: '',
    termId: 'term-w26-t2',
    country: 'United Kingdom',
    engagementType: 'Pro bono',
    ownerUserId: '',
    currency: 'USD',
    agreedHonorarium: 1500,
    reimbursableCap: -50,
    sessionTopic: '',
    sessionDate: '',
    deliveryMode: 'In-Person',
    notes: '',
  });

  assert.ok(invalidErrors.title);
  assert.ok(invalidErrors.facultyId);
  assert.ok(invalidErrors.cohortId);
  assert.ok(invalidErrors.ownerUserId);
  assert.ok(invalidErrors.agreedHonorarium);
  assert.ok(invalidErrors.reimbursableCap);
  assert.ok(invalidErrors.sessionTopic);
  assert.ok(invalidErrors.sessionDate);

  const validErrors = validateNewEngagement({
    title: 'Global Strategy Capstone',
    facultyId: 'fac-02',
    entityName: 'MENA Academic Hub',
    programId: 'prog-exec',
    cohortId: 'coh-exec-26',
    termId: 'term-mena-w1',
    country: 'United Arab Emirates',
    engagementType: 'Pro bono',
    ownerUserId: 'usr-mem-02',
    currency: 'AED',
    agreedHonorarium: 0,
    reimbursableCap: 500,
    sessionTopic: 'Executive Logistics Briefing',
    sessionDate: '2026-12-28',
    deliveryMode: 'In-Person',
    notes: '',
  });

  assert.equal(Object.keys(validErrors).length, 0);
});
