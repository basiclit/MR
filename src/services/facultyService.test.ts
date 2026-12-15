import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFacultySearchTokens,
  createDemoTaxonomies,
  DEFAULT_FACULTY_FILTERS,
  detectPotentialDuplicates,
  EMPTY_FACULTY_FORM,
  filterAndSortFaculty,
  generateFacultyReferenceCode,
  normalizeLinkedinUrl,
  normalizePhoneForComparison,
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
