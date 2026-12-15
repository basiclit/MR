import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMasterLockId,
  checkAcademicArchivalDependencies,
  checkMasterDataDuplicate,
  filterAndSortMasterRecords,
  formatAuditSummaryDiff,
  getCohortsForProgram,
  getMasterDataUsageCounts,
  getProgramsForEntity,
  getTermsForCohort,
  isProtectedEngagementOption,
  isProtectedWorkflowStatus,
  isValidIanaTimeZone,
  isValidIsoCurrencyCode,
  normalizeAliasList,
  normalizeMasterKey,
  parseAliasesInput,
  validateCohortInput,
  validateEntityInput,
  validateFinanceConfigInput,
  validateLocationInput,
  validateProgramInput,
  validateTermInput,
  validateWorkflowStatusInput,
} from './masterDataService.ts';
import {
  canManageMasterData,
  canViewMasterData,
  SCHEMA_LIMITS,
} from './rbacService.ts';
import { createDemoTaxonomies, resolveSalutationChoices } from './facultyService.ts';
import {
  FacultyTaxonomyOption,
  MasterCohortRecord,
  MasterDataDataset,
  MasterEngagementOption,
  MasterEntityRecord,
  MasterProgramRecord,
  MasterTermRecord,
  MasterWorkflowStatusRecord,
} from '../types/engageos.ts';

const STAMP = '2026-10-01T09:00:00Z';

function makeDataset(): MasterDataDataset {
  const entities: MasterEntityRecord[] = [
    {
      id: 'ent-1',
      organizationId: 'org-1',
      name: 'Global Executive Institute',
      code: 'GEI',
      country: 'United Arab Emirates',
      defaultCurrency: 'USD',
      sortOrder: 10,
      active: true,
      createdAt: STAMP,
      updatedAt: STAMP,
      createdBy: 'u1',
      updatedBy: 'u1',
    },
    {
      id: 'ent-2',
      organizationId: 'org-1',
      name: 'Europe Campus Foundation',
      code: 'ECF',
      country: 'United Kingdom',
      defaultCurrency: 'GBP',
      sortOrder: 20,
      active: true,
      createdAt: STAMP,
      updatedAt: STAMP,
      createdBy: 'u1',
      updatedBy: 'u1',
    },
  ];

  const programs: MasterProgramRecord[] = [
    {
      id: 'prg-1',
      organizationId: 'org-1',
      name: 'Global MBA',
      code: 'GMBA',
      entityIds: ['ent-1', 'ent-2'],
      primaryEntityId: 'ent-1',
      sortOrder: 10,
      active: true,
      createdAt: STAMP,
      updatedAt: STAMP,
      createdBy: 'u1',
      updatedBy: 'u1',
    },
    {
      id: 'prg-2',
      organizationId: 'org-1',
      name: 'Executive Fellowship',
      code: 'EXF',
      entityIds: ['ent-2'],
      primaryEntityId: 'ent-2',
      sortOrder: 20,
      active: false,
      createdAt: STAMP,
      updatedAt: STAMP,
      createdBy: 'u1',
      updatedBy: 'u1',
    },
  ];

  const cohorts: MasterCohortRecord[] = [
    {
      id: 'coh-1',
      organizationId: 'org-1',
      name: 'Cohort 2027 — Dubai',
      code: 'C27-DXB',
      programId: 'prg-1',
      entityId: 'ent-1',
      sortOrder: 10,
      active: true,
      createdAt: STAMP,
      updatedAt: STAMP,
      createdBy: 'u1',
      updatedBy: 'u1',
    },
    {
      id: 'coh-2',
      organizationId: 'org-1',
      name: 'Cohort 2027 — London',
      code: 'C27-LDN',
      programId: 'prg-2',
      entityId: 'ent-2',
      sortOrder: 20,
      active: true,
      createdAt: STAMP,
      updatedAt: STAMP,
      createdBy: 'u1',
      updatedBy: 'u1',
    },
  ];

  const terms: MasterTermRecord[] = [
    {
      id: 'trm-1',
      organizationId: 'org-1',
      name: 'Term 1 — Foundations',
      code: 'T1',
      cohortIds: ['coh-1', 'coh-2'],
      primaryCohortId: 'coh-1',
      sortOrder: 10,
      active: true,
      createdAt: STAMP,
      updatedAt: STAMP,
      createdBy: 'u1',
      updatedBy: 'u1',
    },
  ];

  return {
    entities,
    programs,
    cohorts,
    terms,
    engagementOptions: [],
    locations: [],
    financeConfigs: [],
    workflowStatuses: [],
  };
}

test('normalizeMasterKey and alias parsing prevent whitespace/case duplicates', () => {
  assert.equal(normalizeMasterKey('  Technology   &   AI '), 'technology & ai');
  assert.deepEqual(parseAliasesInput('Tech, tech,  Software ; TECH \n EdTech'), [
    'Tech',
    'Software',
    'EdTech',
  ]);
  assert.equal(normalizeAliasList(Array.from({ length: 30 }, (_, i) => `A${i}`)).length, SCHEMA_LIMITS.MAX_ALIASES);
});

test('buildMasterLockId produces deterministic, rules-safe IDs within 128 chars', () => {
  const idA = buildMasterLockId('org-1', 'taxonomy', 'industry', normalizeMasterKey('Technology'));
  const idB = buildMasterLockId('org-1', 'taxonomy', 'industry', normalizeMasterKey('  technology '));
  const idC = buildMasterLockId('org-1', 'taxonomy', 'tier', normalizeMasterKey('Technology'));

  assert.equal(idA, idB);
  assert.notEqual(idA, idC);
  assert.match(idA, /^[a-zA-Z0-9_-]{1,128}$/);
});

test('checkMasterDataDuplicate catches case-insensitive active and archived collisions plus code collisions', () => {
  const dataset = makeDataset();
  const activeDup = checkMasterDataDuplicate(
    '  global mba ',
    dataset.programs,
    (p) => p.name
  );
  assert.equal(activeDup.isDuplicate, true);
  assert.equal(activeDup.conflictingArchived, false);

  const archivedDup = checkMasterDataDuplicate(
    'EXECUTIVE FELLOWSHIP',
    dataset.programs,
    (p) => p.name
  );
  assert.equal(archivedDup.isDuplicate, true);
  assert.equal(archivedDup.conflictingArchived, true);

  const codeDup = checkMasterDataDuplicate(
    'Brand New Name',
    dataset.programs,
    (p) => p.name,
    undefined,
    'gmba'
  );
  assert.equal(codeDup.isDuplicate, true);

  const editingSelf = checkMasterDataDuplicate(
    'Global MBA',
    dataset.programs,
    (p) => p.name,
    'prg-1',
    'GMBA'
  );
  assert.equal(editingSelf.isDuplicate, false);
});

test('Academic hierarchy dependent selector filters programs by entity, cohorts by program, and terms by cohort', () => {
  const dataset = makeDataset();

  const ent1Programs = getProgramsForEntity(dataset.programs, 'ent-1');
  assert.deepEqual(ent1Programs.map((p) => p.id), ['prg-1']);

  const ent2AllPrograms = getProgramsForEntity(dataset.programs, 'ent-2', true);
  assert.deepEqual(ent2AllPrograms.map((p) => p.id), ['prg-1', 'prg-2']);

  const prg1Cohorts = getCohortsForProgram(dataset.cohorts, 'prg-1');
  assert.deepEqual(prg1Cohorts.map((c) => c.id), ['coh-1']);

  const coh1Terms = getTermsForCohort(dataset.terms, 'coh-1');
  assert.deepEqual(coh1Terms.map((t) => t.id), ['trm-1']);

  const coh2Terms = getTermsForCohort(dataset.terms, 'coh-2');
  assert.deepEqual(coh2Terms.map((t) => t.id), ['trm-1']);
});

test('checkAcademicArchivalDependencies blocks archiving parents with active children', () => {
  const dataset = makeDataset();

  const entityCheck = checkAcademicArchivalDependencies('entity', 'ent-1', dataset);
  assert.equal(entityCheck.hasActiveDependents, true);
  assert.ok(entityCheck.blockingItems.some((b) => b.id === 'prg-1'));

  const programCheck = checkAcademicArchivalDependencies('program', 'prg-1', dataset);
  assert.equal(programCheck.hasActiveDependents, true);
  assert.deepEqual(programCheck.blockingItems.map((b) => b.id), ['coh-1']);

  const cohortCheck = checkAcademicArchivalDependencies('cohort', 'coh-1', dataset);
  assert.equal(cohortCheck.hasActiveDependents, true);
  assert.deepEqual(cohortCheck.blockingItems.map((b) => b.id), ['trm-1']);

  // Once child term is archived, cohort can be archived cleanly
  dataset.terms[0].active = false;
  const cohortAfter = checkAcademicArchivalDependencies('cohort', 'coh-1', dataset);
  assert.equal(cohortAfter.hasActiveDependents, false);
});

test('System protected engagement types and workflow statuses cannot be deleted or archived', () => {
  const commercial: MasterEngagementOption = {
    id: 'engopt-type-commercial',
    organizationId: 'org-1',
    category: 'engagementType',
    label: 'Commercial',
    systemCode: 'COMMERCIAL',
    isSystem: true,
    sortOrder: 10,
    active: true,
    createdAt: STAMP,
    updatedAt: STAMP,
    createdBy: 'u1',
    updatedBy: 'u1',
  };
  const workshop: MasterEngagementOption = {
    ...commercial,
    id: 'engopt-cat-workshop',
    category: 'engagementCategory',
    label: 'Workshop',
    systemCode: undefined,
    isSystem: false,
  };
  assert.equal(isProtectedEngagementOption(commercial), true);
  assert.equal(isProtectedEngagementOption(workshop), false);

  const sysStatus: MasterWorkflowStatusRecord = {
    id: 'wf-1',
    organizationId: 'org-1',
    group: 'engagementStatus',
    systemCode: 'COMPLETED',
    label: 'Completed',
    sortOrder: 50,
    colorToken: 'success',
    isSystem: true,
    isTerminal: true,
    active: true,
    createdAt: STAMP,
    updatedAt: STAMP,
    createdBy: 'u1',
    updatedBy: 'u1',
  };
  assert.equal(isProtectedWorkflowStatus(sysStatus), true);
  assert.equal(isProtectedWorkflowStatus({ ...sysStatus, isSystem: false }), false);
});

test('Finance & Geography validators check ISO 4217 codes, decimal places, payment days, IANA timezones, and date ranges', () => {
  assert.equal(isValidIsoCurrencyCode('USD'), true);
  assert.equal(isValidIsoCurrencyCode('us'), false);
  assert.equal(isValidIsoCurrencyCode('USDD'), false);

  assert.equal(isValidIanaTimeZone('Asia/Dubai'), true);
  assert.equal(isValidIanaTimeZone('UTC'), true);
  assert.equal(isValidIanaTimeZone('Not/A_Real_Zone_123'), false);

  const badFinance = validateFinanceConfigInput({
    category: 'currency',
    label: 'Yen',
    code: 'JP',
    decimalPlaces: 7,
  });
  assert.equal(badFinance.valid, false);
  assert.ok(badFinance.errors.code);
  assert.ok(badFinance.errors.decimalPlaces);

  const okFinance = validateFinanceConfigInput({
    category: 'currency',
    label: 'Japanese Yen',
    code: 'JPY',
    decimalPlaces: 0,
  });
  assert.equal(okFinance.valid, true);

  const badTermDates = validateTermInput({
    name: 'Term 2',
    cohortIds: ['coh-1'],
    startDate: '2026-10-10',
    endDate: '2026-10-01',
  });
  assert.equal(badTermDates.valid, false);
  assert.ok(badTermDates.errors.endDate);

  assert.equal(
    validateEntityInput({ name: 'Entity A', defaultCurrency: 'BAD1' }).valid,
    false
  );
  assert.equal(
    validateProgramInput({ name: 'Program A', entityIds: [] }).valid,
    false
  );
  assert.equal(
    validateCohortInput({ name: 'Cohort A', programId: '' }).valid,
    false
  );
  assert.equal(
    validateLocationInput({ name: 'Dubai Hub', country: 'UAE', countryCode: 'AE', timeZone: 'Asia/Dubai' }).valid,
    true
  );
  assert.equal(
    validateWorkflowStatusInput({ group: 'leadStage', systemCode: 'bad code', label: 'Bad', colorToken: 'neutral' }).valid,
    false
  );
});

test('Master Data RBAC enforces read-for-active-members and write-for-administrators-only', () => {
  assert.equal(canViewMasterData('Team Member', 'Active'), true);
  assert.equal(canViewMasterData('Team Manager', 'Active'), true);
  assert.equal(canViewMasterData('Administrator', 'Active'), true);
  assert.equal(canViewMasterData('Administrator', 'Disabled'), false);

  assert.equal(canManageMasterData('Administrator', 'Active'), true);
  assert.equal(canManageMasterData('Team Manager', 'Active'), false);
  assert.equal(canManageMasterData('Team Member', 'Active'), false);
  assert.equal(canManageMasterData('Administrator', 'Disabled'), false);
});

test('Salutation resolution uses centralized taxonomies while preserving archived & legacy values', () => {
  const taxonomies: FacultyTaxonomyOption[] = createDemoTaxonomies('org-1');
  const choicesDefault = resolveSalutationChoices(taxonomies);
  assert.ok(choicesDefault.some((c) => c.value === 'Dr.'));
  assert.ok(choicesDefault.some((c) => c.value === 'Prof.'));

  // Archive "Dr." in centralized master data
  const updated = taxonomies.map((t) =>
    t.id === 'tax-sal-dr' ? { ...t, active: false } : t
  );
  const forNewForm = resolveSalutationChoices(updated);
  assert.equal(forNewForm.some((c) => c.value === 'Dr.'), false);

  // Editing existing faculty who had "Dr." must preserve it clearly as archived
  const forEditForm = resolveSalutationChoices(updated, 'Dr.');
  const preserved = forEditForm.find((c) => c.value === 'Dr.');
  assert.ok(preserved);
  assert.equal(preserved?.archived, true);

  // Legacy value not in taxonomy list still preserved
  const forLegacyForm = resolveSalutationChoices(updated, 'Hon.');
  assert.equal(forLegacyForm.some((c) => c.value === 'Hon.' && c.archived), true);
});

test('Usage counting & filtering/sorting & audit summary diff work deterministically', () => {
  const dataset = makeDataset();
  const counts = getMasterDataUsageCounts(dataset, []);
  assert.equal(counts.get('ent-1'), 2); // prg-1 + coh-1
  assert.equal(counts.get('prg-1'), 1); // coh-1
  assert.equal(counts.get('coh-1'), 1); // trm-1

  const activeOnly = filterAndSortMasterRecords(dataset.programs, {
    statusFilter: 'Active',
    getLabel: (p) => p.name,
  });
  assert.deepEqual(activeOnly.map((p) => p.id), ['prg-1']);

  const diff = formatAuditSummaryDiff(
    { label: 'Commercial', active: true },
    { label: 'Commercial Fee', active: true }
  );
  assert.equal(diff.previousSummary, 'label: Commercial');
  assert.equal(diff.updatedSummary, 'label: Commercial Fee');
});
