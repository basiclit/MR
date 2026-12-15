import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  canAccessRoute,
  canInviteOrManageUsers,
  canManageMasterData,
  canManageOrganization,
  canManageTeams,
  canViewAuditScope,
  canViewEngagementRecord,
  canViewMasterData,
  computeDateRangeFromPreset,
  isBootstrappedAdminEmail,
  normalizeEmail,
  slugifyOrganizationName,
  validateInviteInput,
  validateTeamInput,
} from './rbacService';

test('bootstrap admin check normalizes case and whitespace', () => {
  assert.equal(isBootstrappedAdminEmail('kaif.manzoor@tetr.org'), true);
  assert.equal(isBootstrappedAdminEmail('  KAIF.MANZOOR@TETR.ORG '), true);
  assert.equal(isBootstrappedAdminEmail('someone@gmail.com'), false);
  assert.equal(normalizeEmail(' Test@Example.COM '), 'test@example.com');
  assert.equal(BOOTSTRAP_ADMIN_EMAIL, 'kaif.manzoor@tetr.org');
});

test('RBAC role & account status capability checks enforce least privilege', () => {
  assert.equal(canManageOrganization('Administrator', 'Active'), true);
  assert.equal(canManageOrganization('Administrator', 'Disabled'), false);
  assert.equal(canManageOrganization('Team Manager', 'Active'), false);
  assert.equal(canManageOrganization('Team Member', 'Active'), false);

  assert.equal(canInviteOrManageUsers('Administrator', 'Active'), true);
  assert.equal(canInviteOrManageUsers('Team Manager', 'Active'), false);

  assert.equal(canManageTeams('Administrator', 'Active'), true);
  assert.equal(canManageTeams('Team Member', 'Active'), false);

  assert.equal(canViewAuditScope('Administrator', 'Active'), 'all');
  assert.equal(canViewAuditScope('Team Manager', 'Active'), 'own');
  assert.equal(canViewAuditScope('Team Member', 'Active'), 'own');
  assert.equal(canViewAuditScope('Administrator', 'Disabled'), 'none');

  assert.equal(canAccessRoute('settings', 'Administrator', 'Active', 'live'), true);
  assert.equal(canAccessRoute('settings', 'Team Manager', 'Active', 'live'), false);
  assert.equal(canAccessRoute('overview', 'Team Member', 'Disabled', 'live'), false);
  assert.equal(canAccessRoute('settings', 'Team Member', 'Disabled', 'demo'), true);
});

test('canViewEngagementRecord isolates orgs, teams, and individual ownership', () => {
  const admin = {
    uid: 'u-admin',
    organizationId: 'org-1',
    teamIds: ['team-a'],
    role: 'Administrator' as const,
    accountStatus: 'Active' as const,
  };
  const manager = {
    uid: 'u-mgr',
    organizationId: 'org-1',
    teamIds: ['team-a'],
    role: 'Team Manager' as const,
    accountStatus: 'Active' as const,
  };
  const member = {
    uid: 'u-mem',
    organizationId: 'org-1',
    teamIds: ['team-a'],
    role: 'Team Member' as const,
    accountStatus: 'Active' as const,
  };

  const engTeamB = {
    organizationId: 'org-1',
    teamId: 'team-b',
    ownerUserId: 'u-other',
    originalCreatorId: 'u-other',
  };
  const engOtherOrg = {
    organizationId: 'org-2',
    teamId: 'team-a',
    ownerUserId: 'u-admin',
  };

  assert.equal(canViewEngagementRecord(admin, engTeamB), true);
  assert.equal(canViewEngagementRecord(admin, engOtherOrg), false);
  assert.equal(canViewEngagementRecord(manager, engTeamB), false);
  assert.equal(
    canViewEngagementRecord(manager, { organizationId: 'org-1', teamId: 'team-a', ownerUserId: 'u-other' }),
    true
  );
  assert.equal(
    canViewEngagementRecord(member, { organizationId: 'org-1', teamId: 'team-a', ownerUserId: 'u-other' }),
    false
  );
  assert.equal(
    canViewEngagementRecord(member, { organizationId: 'org-1', teamId: 'team-b', ownerUserId: 'u-mem' }),
    true
  );
});

test('computeDateRangeFromPreset computes exact month, quarter, year, and all-time bounds', () => {
  assert.deepEqual(computeDateRangeFromPreset('this_month', '2026-12-14'), {
    dateFrom: '2026-12-01',
    dateTo: '2026-12-31',
  });
  assert.deepEqual(computeDateRangeFromPreset('last_month', '2026-12-14'), {
    dateFrom: '2026-11-01',
    dateTo: '2026-11-30',
  });
  assert.deepEqual(computeDateRangeFromPreset('this_quarter', '2026-12-14'), {
    dateFrom: '2026-10-01',
    dateTo: '2026-12-31',
  });
  assert.deepEqual(computeDateRangeFromPreset('this_year', '2026-12-14'), {
    dateFrom: '2026-01-01',
    dateTo: '2026-12-31',
  });
  assert.deepEqual(computeDateRangeFromPreset('all_time', '2026-12-14'), {
    dateFrom: '',
    dateTo: '',
  });
});

test('validation helpers enforce firebase-blueprint schema limits', () => {
  assert.equal(slugifyOrganizationName('Tetr College of Business!'), 'tetr-college-of-business');

  const badInvite = validateInviteInput({ email: 'not-an-email', fullName: '', teamIds: [] });
  assert.equal(badInvite.valid, false);
  assert.ok(badInvite.errors.email);
  assert.ok(badInvite.errors.fullName);

  const okInvite = validateInviteInput({
    email: 'faculty.ops@tetr.org',
    fullName: 'Amina Rahman',
    teamIds: ['team-global'],
  });
  assert.equal(okInvite.valid, true);

  const badTeam = validateTeamInput({ name: 'A', region: '' });
  assert.equal(badTeam.valid, false);
  assert.ok(badTeam.errors.name);
  assert.ok(badTeam.errors.region);
});

test('Master Data governance restricts writes to active Administrators while allowing active member reads', () => {
  assert.equal(canViewMasterData('Team Member', 'Active'), true);
  assert.equal(canViewMasterData('Team Member', 'Disabled'), false);

  assert.equal(canManageMasterData('Administrator', 'Active'), true);
  assert.equal(canManageMasterData('Administrator', 'Disabled'), false);
  assert.equal(canManageMasterData('Team Manager', 'Active'), false);
  assert.equal(canManageMasterData('Team Member', 'Active'), false);
});
