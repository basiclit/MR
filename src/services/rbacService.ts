import {
  AccountStatus,
  AppRouteId,
  DateRangePreset,
  Engagement,
  UserProfileRecord,
  UserRole,
  WorkspaceMode,
} from '../types/engageos';

export const BOOTSTRAP_ADMIN_EMAIL = 'kaif.manzoor@tetr.org';

/**
 * Schema bounds kept strictly synchronized with firebase-blueprint.json & firestore.rules.
 */
export const SCHEMA_LIMITS = {
  ID_REGEX: /^[a-zA-Z0-9_-]{1,128}$/,
  SLUG_REGEX: /^[a-z0-9-]{2,80}$/,
  EMAIL_REGEX: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  MAX_FULL_NAME: 120,
  MAX_EMAIL: 254,
  MAX_ORG_NAME: 160,
  MAX_ORG_SLUG: 80,
  MAX_TEAM_NAME: 120,
  MAX_REGION: 80,
  MAX_AUDIT_SUMMARY: 500,
  MAX_USER_TEAMS: 20,
  MAX_TEAM_MEMBERS: 50,
  MAX_FACULTY_SALUTATION: 32,
  MAX_FACULTY_NAME: 160,
  MAX_FACULTY_URL: 512,
  MAX_FACULTY_BIO: 4000,
  MAX_FACULTY_ROLE: 160,
  MAX_FACULTY_LOCATION: 120,
  MAX_FACULTY_PHONE_CODE: 16,
  MAX_FACULTY_PHONE: 32,
  MAX_FACULTY_TAXONOMY_LIST: 25,
  MAX_FACULTY_SEARCH_TOKENS: 40,
  MAX_FACULTY_TAXONOMY_LABEL: 120,
  MAX_FACULTY_TAXONOMY_DESC: 240,
  MAX_DUPLICATE_REASON: 500,
  MAX_MASTER_NAME: 200,
  MAX_MASTER_CODE: 64,
  MAX_MASTER_DESC: 400,
  MAX_MASTER_OPTION_LABEL: 140,
  MAX_MASTER_OPTION_DESC: 300,
  MAX_ALIASES: 15,
  MAX_ALIAS_LEN: 120,
  MAX_TIMEZONE_LEN: 80,
  MAX_CURRENCY_DECIMAL: 4,
  MAX_PAYMENT_DAYS: 365,
  MAX_WORKFLOW_LABEL: 120,
  MAX_AUDIT_DIFF: 300,
} as const;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isBootstrappedAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return normalizeEmail(email) === BOOTSTRAP_ADMIN_EMAIL;
}

export function isActiveAccount(status: AccountStatus | null | undefined): boolean {
  return status === 'Active';
}

export function canManageOrganization(role: UserRole, status: AccountStatus): boolean {
  return status === 'Active' && role === 'Administrator';
}

export function canInviteOrManageUsers(role: UserRole, status: AccountStatus): boolean {
  return status === 'Active' && role === 'Administrator';
}

export function canManageTeams(role: UserRole, status: AccountStatus): boolean {
  return status === 'Active' && role === 'Administrator';
}

export function canViewAllTeams(role: UserRole, status: AccountStatus): boolean {
  return status === 'Active' && role === 'Administrator';
}

export function canCreateFaculty(role: UserRole, status: AccountStatus): boolean {
  return status === 'Active' && (role === 'Administrator' || role === 'Team Manager' || role === 'Team Member');
}

export function canEditFacultyProfile(
  user: Pick<UserProfileRecord, 'uid' | 'organizationId' | 'role' | 'accountStatus'>,
  faculty: { organizationId: string; createdBy: string; status: 'Active' | 'Archived' }
): boolean {
  if (user.accountStatus !== 'Active') return false;
  if (faculty.organizationId !== user.organizationId) return false;
  if (user.role === 'Administrator') return true;
  if (faculty.status !== 'Active') return false;
  if (user.role === 'Team Manager') return true;
  return faculty.createdBy === user.uid;
}

export function canArchiveOrRestoreFaculty(role: UserRole, status: AccountStatus): boolean {
  return status === 'Active' && role === 'Administrator';
}

export function canManageFacultyTaxonomies(role: UserRole, status: AccountStatus): boolean {
  return status === 'Active' && role === 'Administrator';
}

export function canViewMasterData(_role: UserRole, status: AccountStatus): boolean {
  return status === 'Active';
}

export function canManageMasterData(role: UserRole, status: AccountStatus): boolean {
  return status === 'Active' && role === 'Administrator';
}

export function canViewAuditScope(
  role: UserRole,
  status: AccountStatus
): 'all' | 'own' | 'none' {
  if (status !== 'Active') return 'none';
  return role === 'Administrator' ? 'all' : 'own';
}

export function canAccessRoute(
  route: AppRouteId,
  role: UserRole,
  status: AccountStatus,
  mode: WorkspaceMode
): boolean {
  if (mode === 'demo') return true;
  if (status !== 'Active') return false;
  if (route === 'settings') return role === 'Administrator';
  return true;
}

export function canViewEngagementRecord(
  user: Pick<UserProfileRecord, 'uid' | 'organizationId' | 'teamIds' | 'role' | 'accountStatus'>,
  engagement: Pick<Engagement, 'teamId' | 'ownerUserId'> & {
    organizationId?: string;
    originalCreatorId?: string;
  }
): boolean {
  if (user.accountStatus !== 'Active') return false;
  if (engagement.organizationId && engagement.organizationId !== user.organizationId) {
    return false;
  }
  if (user.role === 'Administrator') return true;
  if (user.role === 'Team Manager') {
    return (
      user.teamIds.includes(engagement.teamId) ||
      engagement.ownerUserId === user.uid ||
      engagement.originalCreatorId === user.uid
    );
  }
  return (
    engagement.ownerUserId === user.uid ||
    engagement.originalCreatorId === user.uid
  );
}

export function slugifyOrganizationName(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SCHEMA_LIMITS.MAX_ORG_SLUG);
  return slug.length >= 2 ? slug : 'engageos-org';
}

export function sanitizeText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export interface InviteInputValidation {
  valid: boolean;
  errors: {
    email?: string;
    fullName?: string;
    teamIds?: string;
  };
}

export function validateInviteInput(input: {
  email: string;
  fullName: string;
  teamIds: string[];
}): InviteInputValidation {
  const errors: InviteInputValidation['errors'] = {};
  const email = normalizeEmail(input.email);
  const fullName = input.fullName.trim();

  if (!email || email.length > SCHEMA_LIMITS.MAX_EMAIL || !SCHEMA_LIMITS.EMAIL_REGEX.test(email)) {
    errors.email = 'Enter a valid Google Workspace or organizational email address.';
  }
  if (!fullName || fullName.length < 1 || fullName.length > SCHEMA_LIMITS.MAX_FULL_NAME) {
    errors.fullName = `Full name is required (1–${SCHEMA_LIMITS.MAX_FULL_NAME} characters).`;
  }
  if (input.teamIds.length > SCHEMA_LIMITS.MAX_USER_TEAMS) {
    errors.teamIds = `A user can belong to at most ${SCHEMA_LIMITS.MAX_USER_TEAMS} teams.`;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export interface TeamInputValidation {
  valid: boolean;
  errors: {
    name?: string;
    region?: string;
  };
}

export function validateTeamInput(input: {
  name: string;
  region: string;
}): TeamInputValidation {
  const errors: TeamInputValidation['errors'] = {};
  const name = input.name.trim();
  const region = input.region.trim();

  if (name.length < 2 || name.length > SCHEMA_LIMITS.MAX_TEAM_NAME) {
    errors.name = `Team name must be between 2 and ${SCHEMA_LIMITS.MAX_TEAM_NAME} characters.`;
  }
  if (region.length < 1 || region.length > SCHEMA_LIMITS.MAX_REGION) {
    errors.region = `Region must be between 1 and ${SCHEMA_LIMITS.MAX_REGION} characters.`;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export const DATE_PRESET_LABELS: Record<DateRangePreset, string> = {
  this_month: 'This Month',
  last_month: 'Last Month',
  this_quarter: 'This Quarter',
  this_year: 'This Year',
  all_time: 'All Time',
  custom: 'Custom Range',
};

function formatDateUtc(year: number, monthIndex0: number, day: number): string {
  const d = new Date(Date.UTC(year, monthIndex0, day));
  return d.toISOString().slice(0, 10);
}

/**
 * Computes deterministic YYYY-MM-DD bounds for standard dashboard presets.
 */
export function computeDateRangeFromPreset(
  preset: DateRangePreset,
  referenceDateStr: string,
  customFrom = '',
  customTo = ''
): { dateFrom: string; dateTo: string } {
  if (preset === 'all_time') {
    return { dateFrom: '', dateTo: '' };
  }
  if (preset === 'custom') {
    return { dateFrom: customFrom, dateTo: customTo };
  }

  const [yStr, mStr] = referenceDateStr.split('-');
  const year = Number(yStr) || new Date().getUTCFullYear();
  const month1 = Number(mStr) || new Date().getUTCMonth() + 1;
  const month0 = month1 - 1;

  if (preset === 'this_month') {
    const start = formatDateUtc(year, month0, 1);
    const end = formatDateUtc(year, month0 + 1, 0);
    return { dateFrom: start, dateTo: end };
  }

  if (preset === 'last_month') {
    const start = formatDateUtc(year, month0 - 1, 1);
    const end = formatDateUtc(year, month0, 0);
    return { dateFrom: start, dateTo: end };
  }

  if (preset === 'this_quarter') {
    const quarterStartMonth0 = Math.floor(month0 / 3) * 3;
    const start = formatDateUtc(year, quarterStartMonth0, 1);
    const end = formatDateUtc(year, quarterStartMonth0 + 3, 0);
    return { dateFrom: start, dateTo: end };
  }

  // this_year
  return {
    dateFrom: `${year}-01-01`,
    dateTo: `${year}-12-31`,
  };
}
