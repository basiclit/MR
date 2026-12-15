import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFacultySearchTokens,
  buildFacultyUpdatePlan,
  createDemoTaxonomies,
  CURRENT_FACULTY_SCHEMA_VERSION,
  DEFAULT_FACULTY_FILTERS,
  detectPotentialDuplicates,
  EMPTY_FACULTY_FORM,
  FACULTY_SCHEMA_ALLOWLIST_KEYS,
  facultyRecordToFormInput,
  filterAndSortFaculty,
  generateFacultyReferenceCode,
  normalizeLinkedinUrl,
  normalizePhoneForComparison,
  resolveSalutationChoices,
  validateFacultyForm,
} from './facultyService';
import {
  canArchiveOrRestoreFaculty,
  canCreateFaculty,
  canEditFacultyProfile,
  canManageFacultyTaxonomies,
} from './rbacService';
import { FacultyRecord } from '../types/engageos';

function makeRecord(overrides: Partial<FacultyRecord> = {}): FacultyRecord {
  return {
    id: 'fac-test-1',
    organizationId: 'org-main',
    referenceCode: 'FAC-1234ABCD',
    fullName: 'Dr. Clara Henderson',
    currentDesignation: 'Professor of Finance',
    currentCompany: 'London Policy School',
    websiteDesignation: 'Visiting Professor',
    websiteCompany: 'London Policy School',
    linkedinUrl: 'https://www.linkedin.com/in/clara-henderson',
    email: 'c.henderson@example.org',
    phoneCountryCode: '+44',
    phoneNumber: '020 7946 0192',
    individualLocation: 'London',
    state: 'Greater London',
    country: 'United Kingdom',
    industryId: 'tax-ind-edu',
    tierId: 'tax-tier-1',
    facultyTypeId: 'tax-type-faculty',
    focusAreaIds: ['tax-focus-fin'],
    specialityIds: ['tax-spec-ma'],
    leadSourceId: 'tax-src-academic',
    status: 'Active',
    engagementCount: 0,
    normalizedFullName: 'clara henderson',
    normalizedEmail: 'c.henderson@example.org',
    normalizedLinkedinUrl: 'linkedin.com/in/clara-henderson',
    normalizedPhone: '442079460192',
    searchTokens: ['clara', 'henderson'],
    createdAt: '2026-10-01T09:00:00Z',
    updatedAt: '2026-12-01T09:00:00Z',
    createdBy: 'usr-1',
    updatedBy: 'usr-1',
    ...overrides,
  };
}

test('validateFacultyForm requires only fullName and validates optional contact formats', () => {
  const emptyRes = validateFacultyForm(EMPTY_FACULTY_FORM);
  assert.equal(emptyRes.valid, false);
  assert.ok(emptyRes.errors.fullName);

  const nameOnlyRes = validateFacultyForm({
    ...EMPTY_FACULTY_FORM,
    fullName: 'Aarav Mehta',
  });
  assert.equal(nameOnlyRes.valid, true);
  assert.deepEqual(nameOnlyRes.errors, {});

  const badContactsRes = validateFacultyForm({
    ...EMPTY_FACULTY_FORM,
    fullName: 'Aarav Mehta',
    email: 'not-an-email',
    linkedinUrl: 'https://twitter.com/aarav',
    photoUrl: 'ftp://invalid-scheme/img.png',
  });
  assert.equal(badContactsRes.valid, false);
  assert.ok(badContactsRes.errors.email);
  assert.ok(badContactsRes.errors.linkedinUrl);
  assert.ok(badContactsRes.errors.photoUrl);
});

test('phone and LinkedIn normalization preserve strings and match equivalent formats', () => {
  assert.equal(
    normalizeLinkedinUrl('https://www.linkedin.com/in/Clara-Henderson/?trk=nav'),
    'linkedin.com/in/clara-henderson'
  );
  assert.equal(normalizePhoneForComparison('+44', '020 7946 0192'), '442079460192');
  assert.equal(normalizePhoneForComparison('+971', '050-482-1190'), '971504821190');
});

test('generateFacultyReferenceCode produces non-sequential FAC- codes', () => {
  const a = generateFacultyReferenceCode();
  const b = generateFacultyReferenceCode();
  assert.match(a, /^FAC-[0-9A-F]{8}$/);
  assert.match(b, /^FAC-[0-9A-F]{8}$/);
  assert.notEqual(a, b);
});

test('detectPotentialDuplicates detects email, LinkedIn, phone, and name+company/location without matching on name alone', () => {
  const existing = [makeRecord()];

  // Name alone with completely different company/location must NOT flag a duplicate
  const nameOnlyMatches = detectPotentialDuplicates(
    {
      ...EMPTY_FACULTY_FORM,
      fullName: 'Clara Henderson',
      currentCompany: 'Acme Robotics',
      country: 'Canada',
    },
    existing
  );
  assert.equal(nameOnlyMatches.length, 0);

  // Email match
  const emailMatches = detectPotentialDuplicates(
    {
      ...EMPTY_FACULTY_FORM,
      fullName: 'C. Henderson',
      email: 'C.HENDERSON@EXAMPLE.ORG',
    },
    existing
  );
  assert.equal(emailMatches.length, 1);
  assert.equal(emailMatches[0].confidence, 'high');
  assert.ok(emailMatches[0].reasons.includes('Exact Email Match'));

  // LinkedIn match
  const liMatches = detectPotentialDuplicates(
    {
      ...EMPTY_FACULTY_FORM,
      fullName: 'Someone Else',
      linkedinUrl: 'http://linkedin.com/in/clara-henderson/',
    },
    existing
  );
  assert.equal(liMatches.length, 1);
  assert.ok(liMatches[0].reasons.includes('Exact LinkedIn URL Match'));

  // Phone match
  const phoneMatches = detectPotentialDuplicates(
    {
      ...EMPTY_FACULTY_FORM,
      fullName: 'Different Label',
      phoneCountryCode: '+44',
      phoneNumber: '2079460192',
    },
    existing
  );
  assert.equal(phoneMatches.length, 1);
  assert.ok(phoneMatches[0].reasons.includes('Exact Phone Number Match'));

  // Similar name + company match
  const nameCompanyMatches = detectPotentialDuplicates(
    {
      ...EMPTY_FACULTY_FORM,
      fullName: 'Clara Henderson',
      currentCompany: 'London Policy School Ltd.',
    },
    existing
  );
  assert.equal(nameCompanyMatches.length, 1);
  assert.equal(nameCompanyMatches[0].confidence, 'medium');
  assert.ok(nameCompanyMatches[0].reasons.includes('Similar Name & Company Match'));
});

test('filterAndSortFaculty filters across status, taxonomies, and search tokens', () => {
  const taxonomies = createDemoTaxonomies('org-main');
  const taxMap = new Map(taxonomies.map((t) => [t.id, t]));
  const records = [
    makeRecord({ id: 'f1', fullName: 'Clara Henderson', status: 'Active', updatedAt: '2026-12-01T00:00:00Z' }),
    makeRecord({
      id: 'f2',
      fullName: 'Tariq Al-Mansoor',
      country: 'United Arab Emirates',
      currentCompany: 'Crescent Logistics',
      websiteCompany: 'Crescent Logistics',
      facultyTypeId: 'tax-type-cxo',
      focusAreaIds: ['tax-focus-ops'],
      specialityIds: ['tax-spec-neg'],
      status: 'Archived',
      updatedAt: '2026-12-05T00:00:00Z',
    }),
  ];

  const activeOnly = filterAndSortFaculty(records, DEFAULT_FACULTY_FILTERS, taxMap);
  assert.equal(activeOnly.length, 1);
  assert.equal(activeOnly[0].id, 'f1');

  const archivedSearch = filterAndSortFaculty(
    records,
    { ...DEFAULT_FACULTY_FILTERS, status: 'Archived', search: 'Logistics' },
    taxMap
  );
  assert.equal(archivedSearch.length, 1);
  assert.equal(archivedSearch[0].id, 'f2');
});

test('buildFacultySearchTokens caps token count within Firestore limit', () => {
  const tokens = buildFacultySearchTokens({
    referenceCode: 'FAC-1234ABCD',
    fullName: 'Dr. Clara Henderson',
    currentCompany: 'Global Policy Institute London UK Europe',
    focusAreaIds: ['Strategy', 'Entrepreneurship', 'Finance'],
  });
  assert.ok(tokens.length > 0 && tokens.length <= 40);
  assert.ok(tokens.includes('clara'));
});

test('Faculty RBAC permissions enforce Admin archival and Member own-edit restrictions', () => {
  assert.equal(canCreateFaculty('Team Member', 'Active'), true);
  assert.equal(canCreateFaculty('Team Member', 'Disabled'), false);

  assert.equal(canArchiveOrRestoreFaculty('Administrator', 'Active'), true);
  assert.equal(canArchiveOrRestoreFaculty('Team Manager', 'Active'), false);
  assert.equal(canArchiveOrRestoreFaculty('Team Member', 'Active'), false);

  assert.equal(canManageFacultyTaxonomies('Administrator', 'Active'), true);
  assert.equal(canManageFacultyTaxonomies('Team Manager', 'Active'), false);

  const sampleFaculty = { organizationId: 'org-main', createdBy: 'usr-mem-1', status: 'Active' as const };
  assert.equal(
    canEditFacultyProfile(
      { uid: 'usr-mem-1', organizationId: 'org-main', role: 'Team Member', accountStatus: 'Active' },
      sampleFaculty
    ),
    true
  );
  assert.equal(
    canEditFacultyProfile(
      { uid: 'usr-mem-2', organizationId: 'org-main', role: 'Team Member', accountStatus: 'Active' },
      sampleFaculty
    ),
    false
  );
  assert.equal(
    canEditFacultyProfile(
      { uid: 'usr-mgr-1', organizationId: 'org-main', role: 'Team Manager', accountStatus: 'Active' },
      sampleFaculty
    ),
    true
  );
  assert.equal(
    canEditFacultyProfile(
      { uid: 'usr-mgr-1', organizationId: 'org-main', role: 'Team Manager', accountStatus: 'Active' },
      { ...sampleFaculty, status: 'Archived' }
    ),
    false
  );
});

test('detectPotentialDuplicates excludes edited profile itself and catches secondary contact collisions', () => {
  const existing = [
    makeRecord({
      id: 'fac-a',
      fullName: 'Dr. Clara Henderson',
      email: 'c.henderson@example.org',
      secondaryEmail: 'clara.alt@university.edu',
      alternatePhoneCountryCode: '+44',
      alternatePhoneNumber: '7700 900111',
    }),
    makeRecord({
      id: 'fac-b',
      referenceCode: 'FAC-9988BBAA',
      fullName: 'Tariq Al-Mansoor',
      currentCompany: 'Crescent Logistics',
      websiteCompany: 'Crescent Logistics',
      country: 'United Arab Emirates',
      state: 'Dubai',
      individualLocation: 'Dubai',
      email: 'tariq@crescent.ae',
      secondaryEmail: 't.almansoor@exec.ae',
      linkedinUrl: 'https://linkedin.com/in/tariq-almansoor',
      phoneCountryCode: '+971',
      phoneNumber: '050 482 1190',
      alternatePhoneCountryCode: '+971',
      alternatePhoneNumber: '050 111 2233',
      normalizedFullName: 'tariq al mansoor',
      normalizedEmail: 'tariq@crescent.ae',
      normalizedSecondaryEmail: 't.almansoor@exec.ae',
      normalizedLinkedinUrl: 'linkedin.com/in/tariq-almansoor',
      normalizedPhone: '971504821190',
      normalizedAlternatePhone: '971501112233',
    }),
  ];

  // Editing fac-a without changing its own email/phone must NOT match fac-a itself
  const selfExcluded = detectPotentialDuplicates(
    {
      ...EMPTY_FACULTY_FORM,
      fullName: 'Clara Henderson',
      email: 'c.henderson@example.org',
      secondaryEmail: 'clara.alt@university.edu',
      phoneCountryCode: '+44',
      phoneNumber: '020 7946 0192',
      alternatePhoneCountryCode: '+44',
      alternatePhoneNumber: '7700 900111',
      currentCompany: 'London Policy School',
    },
    existing,
    'fac-a'
  );
  assert.equal(selfExcluded.length, 0);

  // Editing fac-a to use fac-b's secondary email or alternate phone MUST flag fac-b
  const crossCollision = detectPotentialDuplicates(
    {
      ...EMPTY_FACULTY_FORM,
      fullName: 'Clara Henderson',
      email: 't.almansoor@exec.ae',
      alternatePhoneCountryCode: '+971',
      alternatePhoneNumber: '501112233',
    },
    existing,
    'fac-a'
  );
  assert.equal(crossCollision.length, 1);
  assert.equal(crossCollision[0].faculty.id, 'fac-b');
  assert.ok(crossCollision[0].reasons.includes('Exact Email Match'));
  assert.ok(crossCollision[0].reasons.includes('Exact Phone Number Match'));
});

test('filterAndSortFaculty supports case-insensitive search, reference IDs, secondary email, combined filters, and allowEmailSearch flag', () => {
  const taxonomies = createDemoTaxonomies('org-main');
  const taxMap = new Map(taxonomies.map((t) => [t.id, t]));
  const records = [
    makeRecord({
      id: 'f1',
      referenceCode: 'FAC-10A4F821',
      fullName: 'Clara Henderson',
      currentCompany: 'London Policy School',
      email: 'clara@lps.ac.uk',
      secondaryEmail: 'clara.personal@exec.uk',
      country: 'United Kingdom',
      status: 'Active',
    }),
    makeRecord({
      id: 'f2',
      referenceCode: 'FAC-22B8C104',
      fullName: 'Tariq Al-Mansoor',
      currentCompany: 'Crescent Logistics Group',
      email: 'tariq@crescent.ae',
      country: 'United Arab Emirates',
      facultyTypeId: 'tax-type-cxo',
      status: 'Archived',
    }),
  ];

  // Case-insensitive reference code & company
  assert.equal(
    filterAndSortFaculty(records, { ...DEFAULT_FACULTY_FILTERS, search: 'fac-10a4f821' }, taxMap).length,
    1
  );
  assert.equal(
    filterAndSortFaculty(records, { ...DEFAULT_FACULTY_FILTERS, search: 'LONDON POLICY' }, taxMap).length,
    1
  );

  // Secondary email search respects allowEmailSearch permission flag
  assert.equal(
    filterAndSortFaculty(
      records,
      { ...DEFAULT_FACULTY_FILTERS, search: 'clara.personal@exec.uk' },
      taxMap,
      { allowEmailSearch: true }
    ).length,
    1
  );
  assert.equal(
    filterAndSortFaculty(
      records,
      { ...DEFAULT_FACULTY_FILTERS, search: 'clara.personal@exec.uk' },
      taxMap,
      { allowEmailSearch: false }
    ).length,
    0
  );

  // Archived excluded by default, found when status is Archived or All with combined filters
  assert.equal(
    filterAndSortFaculty(records, { ...DEFAULT_FACULTY_FILTERS, search: 'crescent' }, taxMap).length,
    0
  );
  assert.equal(
    filterAndSortFaculty(
      records,
      {
        ...DEFAULT_FACULTY_FILTERS,
        status: 'All',
        country: 'United Arab Emirates',
        facultyTypeId: 'tax-type-cxo',
        search: 'tariq',
      },
      taxMap
    ).length,
    1
  );
});

test('resolveSalutationChoices preserves archived salutation value on existing faculty profiles', () => {
  const taxonomies = createDemoTaxonomies('org-main').map((t) =>
    t.category === 'salutation' && t.label === 'Prof.' ? { ...t, active: false } : t
  );
  const choices = resolveSalutationChoices(taxonomies, 'Prof.');
  const archivedChoice = choices.find((c) => c.value === 'Prof.');
  assert.ok(archivedChoice);
  assert.equal(archivedChoice.archived, true);
  assert.match(archivedChoice.label, /\(Archived\)/);
});

test('buildFacultySearchTokens never exceeds 40 tokens even with 40+ short and multi-word fields', () => {
  const manyIds = Array.from({ length: 45 }, (_, idx) => `T${idx} Alpha Beta`);
  const tokens = buildFacultySearchTokens({
    referenceCode: 'FAC-1234ABCD',
    fullName: 'Dr. Elena Rostova',
    currentCompany: 'Global Policy & Governance Institute',
    websiteCompany: 'Global Policy Institute',
    currentDesignation: 'Senior Managing Partner',
    email: 'elena@gpi.org',
    secondaryEmail: 'e.rostova@alumni.edu',
    country: 'United Kingdom',
    city: 'London',
    state: 'Greater London',
    focusAreaIds: manyIds.slice(0, 22),
    specialityIds: manyIds.slice(22),
  });
  assert.equal(tokens.length, 40);
  assert.ok(tokens.every((t) => t.length <= 64));
});

test('normalizePhoneForComparison caps output at 40 characters for Firestore schema rules', () => {
  const overlong = normalizePhoneForComparison('+44123456', '9'.repeat(60));
  assert.equal(overlong.length, 40);
});

test('buildFacultyUpdatePlan cleans Phase 2B null/empty/stray fields for Administrator edits', () => {
  const taxonomies = createDemoTaxonomies('org-main');
  const existing = makeRecord({
    id: 'fac-d7942cf0b6ad4e1b',
    organizationId: 'org-main',
    referenceCode: 'FAC-8821CCDD',
    status: 'Active',
    email: undefined,
    normalizedEmail: undefined,
    notes: 'Initial note',
  });
  const rawExisting: Record<string, unknown> = {
    ...existing,
    email: null,
    secondaryEmail: '',
    normalizedEmail: null,
    duplicateOverrideReason: 'X'.repeat(600),
    archivedAt: '2026-10-02T00:00:00Z',
    archivedBy: 'usr-old',
  };

  const plan = buildFacultyUpdatePlan({
    actor: {
      uid: 'j3YanHEfGRWGfKijNo7jwjqGVkN2',
      organizationId: 'org-main',
      role: 'Administrator',
      accountStatus: 'Active',
    },
    existing,
    rawExisting,
    input: {
      ...EMPTY_FACULTY_FORM,
      fullName: 'Dr. Clara Henderson',
      currentCompany: 'London Policy School',
      focusAreaIds: ['tax-focus-fin'],
      specialityIds: ['tax-spec-ma'],
      notes: '',
    },
    taxonomies,
  });

  assert.equal(plan.validationError, undefined);
  assert.equal(plan.setFields.fullName, 'Dr. Clara Henderson');
  assert.equal(plan.setFields.updatedBy, 'j3YanHEfGRWGfKijNo7jwjqGVkN2');
  assert.ok((plan.setFields.searchTokens as string[]).length <= 40);
  assert.ok(typeof plan.setFields.duplicateOverrideReason === 'string');
  assert.ok((plan.setFields.duplicateOverrideReason as string).length <= 500);
  assert.ok(plan.deleteKeys.includes('email'));
  assert.ok(plan.deleteKeys.includes('secondaryEmail'));
  assert.ok(plan.deleteKeys.includes('normalizedEmail'));
  assert.ok(plan.deleteKeys.includes('notes'));
  assert.ok(plan.deleteKeys.includes('archivedAt'));
  assert.ok(plan.deleteKeys.includes('archivedBy'));
});

test('buildFacultyUpdatePlan blocks disabled accounts, cross-org writes, and invalid reference codes pre-flight', () => {
  const taxonomies = createDemoTaxonomies('org-main');
  const existing = makeRecord();

  const disabledPlan = buildFacultyUpdatePlan({
    actor: { uid: 'u1', organizationId: 'org-main', role: 'Administrator', accountStatus: 'Disabled' },
    existing,
    input: { ...EMPTY_FACULTY_FORM, fullName: 'Valid Name' },
    taxonomies,
  });
  assert.ok(disabledPlan.validationError);

  const crossOrgPlan = buildFacultyUpdatePlan({
    actor: { uid: 'u1', organizationId: 'org-other', role: 'Administrator', accountStatus: 'Active' },
    existing,
    input: { ...EMPTY_FACULTY_FORM, fullName: 'Valid Name' },
    taxonomies,
  });
  assert.ok(crossOrgPlan.validationError);

  const badRefPlan = buildFacultyUpdatePlan({
    actor: { uid: 'u1', organizationId: 'org-main', role: 'Administrator', accountStatus: 'Active' },
    existing: makeRecord({ referenceCode: 'F1' }),
    input: { ...EMPTY_FACULTY_FORM, fullName: 'Valid Name' },
    taxonomies,
  });
  assert.ok(badRefPlan.validationError);
});

test('buildFacultyUpdatePlan normalizes legacy Phase 2B records with missing structural fields, ISO createdAt, deprecated keys, and single-field edits', () => {
  const taxonomies = createDemoTaxonomies('org-main');
  const existing = makeRecord({
    id: 'fac-d7942cf0b6ad4e1b',
    organizationId: 'org-main',
    referenceCode: 'fac-d7942cf0b6ad4e1b',
    salutation: 'Prof.',
    fullName: 'Dr. Vikram Sethi',
    currentCompany: 'Apex Ventures',
    industryId: 'tax-ind-archived-legacy',
    focusAreaIds: ['tax-focus-fin', 'Legacy Focus Label'],
    specialityIds: ['tax-spec-ma'],
    status: 'Active',
    engagementCount: 0,
    createdAt: '2026-09-14T11:30:00.000Z',
    createdBy: 'kaif.manzoor@tetr.org',
  });

  // Simulate an older Phase 2B raw Firestore doc missing id, referenceCode, status, engagementCount,
  // having ISO string createdAt, email createdBy, null import metadata, and deprecated keys.
  const rawLegacy: Record<string, unknown> = {
    organizationId: 'org-main',
    fullName: 'Dr. Vikram Sethi',
    salutation: 'Prof.',
    currentCompany: 'Apex Ventures',
    industryId: 'tax-ind-archived-legacy',
    focusAreaIds: ['tax-focus-fin', 'Legacy Focus Label'],
    specialityIds: ['tax-spec-ma'],
    importBatchId: null,
    sourceRecordRef: '',
    sourceWorksheet: 'Sheet1',
    createdAt: '2026-09-14T11:30:00.000Z',
    updatedAt: '2026-09-14T11:30:00.000Z',
    createdBy: 'kaif.manzoor@tetr.org',
    updatedBy: 'kaif.manzoor@tetr.org',
    // Deprecated Phase 2B/draft fields not in Firestore rules allowlist:
    legacyTag: 'phase2b',
    title: 'Prof.',
    active: true,
  };

  // User edits ONLY one field (notes) in the form while leaving everything else untouched
  const formInput = {
    ...facultyRecordToFormInput(existing),
    notes: 'Updated bio note after Phase 2C launch',
  };

  const plan = buildFacultyUpdatePlan({
    actor: {
      uid: 'j3YanHEfGRWGfKijNo7jwjqGVkN2',
      organizationId: 'org-main',
      role: 'Administrator',
      accountStatus: 'Active',
    },
    existing,
    rawExisting: rawLegacy,
    input: formInput,
    taxonomies,
  });

  assert.equal(plan.validationError, undefined);
  // Structural backfills
  assert.equal(plan.setFields.id, 'fac-d7942cf0b6ad4e1b');
  assert.equal(plan.setFields.referenceCode, 'fac-d7942cf0b6ad4e1b');
  assert.equal(plan.setFields.status, 'Active');
  assert.equal(plan.setFields.engagementCount, 0);
  assert.equal(plan.setFields.createdBy, 'j3YanHEfGRWGfKijNo7jwjqGVkN2');
  assert.equal(plan.setFields.schemaVersion, CURRENT_FACULTY_SCHEMA_VERSION);
  // Original creation timestamp preserved as Date/Timestamp
  assert.ok(plan.setFields.createdAt instanceof Date);
  assert.equal((plan.setFields.createdAt as Date).toISOString(), '2026-09-14T11:30:00.000Z');
  // Existing fields & archived/historical classifications preserved intact
  assert.equal(plan.setFields.salutation, 'Prof.');
  assert.equal(plan.setFields.currentCompany, 'Apex Ventures');
  assert.equal(plan.setFields.industryId, 'tax-ind-archived-legacy');
  assert.deepEqual(plan.setFields.focusAreaIds, ['tax-focus-fin', 'Legacy Focus Label']);
  assert.deepEqual(plan.setFields.specialityIds, ['tax-spec-ma']);
  assert.equal(plan.setFields.notes, 'Updated bio note after Phase 2C launch');
  // Null/empty import fields & deprecated unknown keys scheduled for deletion
  assert.ok(plan.deleteKeys.includes('importBatchId'));
  assert.ok(plan.deleteKeys.includes('sourceRecordRef'));
  assert.ok(!plan.deleteKeys.includes('sourceWorksheet'));
  assert.ok(plan.deleteKeys.includes('legacyTag'));
  assert.ok(plan.deleteKeys.includes('title'));
  assert.ok(plan.deleteKeys.includes('active'));
  // Resulting merged document keys must strictly stay inside Firestore rules allowlist
  const mergedKeys = new Set([
    ...Object.keys(rawLegacy).filter((k) => !plan.deleteKeys.includes(k)),
    ...Object.keys(plan.setFields),
    'updatedAt',
  ]);
  for (const key of mergedKeys) {
    assert.ok(FACULTY_SCHEMA_ALLOWLIST_KEYS.has(key), `Unexpected key in merged document: ${key}`);
  }
});

test('buildFacultyUpdatePlan handles archived legacy records with string archivedAt and blocks non-admins from rewriting invalid createdBy', () => {
  const taxonomies = createDemoTaxonomies('org-main');
  const existing = makeRecord({
    id: 'fac-archived-legacy',
    status: 'Archived',
    archivedAt: '2026-10-10T08:00:00.000Z',
  });
  const rawLegacy: Record<string, unknown> = {
    ...existing,
    createdAt: new Date('2026-09-01T00:00:00Z'),
    archivedAt: '2026-10-10T08:00:00.000Z',
    archivedBy: '',
  };

  const adminPlan = buildFacultyUpdatePlan({
    actor: {
      uid: 'admin-uid',
      organizationId: 'org-main',
      role: 'Administrator',
      accountStatus: 'Active',
    },
    existing,
    rawExisting: rawLegacy,
    input: facultyRecordToFormInput(existing),
    taxonomies,
  });
  assert.equal(adminPlan.validationError, undefined);
  assert.ok(adminPlan.setFields.archivedAt instanceof Date);
  assert.equal((adminPlan.setFields.archivedAt as Date).toISOString(), '2026-10-10T08:00:00.000Z');
  assert.ok(adminPlan.deleteKeys.includes('archivedBy'));

  const managerInvalidCreatorPlan = buildFacultyUpdatePlan({
    actor: {
      uid: 'mgr-uid',
      organizationId: 'org-main',
      role: 'Team Manager',
      accountStatus: 'Active',
    },
    existing,
    rawExisting: { ...rawLegacy, createdBy: 'invalid.email@tetr.org' },
    input: facultyRecordToFormInput(existing),
    taxonomies,
  });
  assert.ok(managerInvalidCreatorPlan.validationError);
});
