import { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  AccountStatus,
  AuditAction,
  AuditLogEntry,
  AuthorizedInviteRecord,
  LiveTeamRecord,
  MemberDirectoryEntry,
  OrganizationRecord,
  UserProfileRecord,
  UserRole,
} from '../types/engageos';
import {
  isBootstrappedAdminEmail,
  normalizeEmail,
  sanitizeText,
  SCHEMA_LIMITS,
  slugifyOrganizationName,
} from './rbacService';

export const DEFAULT_ORG_ID = 'org-main';
export const DEFAULT_ORG_NAME = 'Global Operations Institution';

function tsToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function generateDocId(prefix: string): string {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${raw}`;
}

export async function emailToInviteId(email: string): Promise<string> {
  const normalized = normalizeEmail(email);
  const data = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export type SessionResolution =
  | {
      status: 'active';
      profile: UserProfileRecord;
      organization: OrganizationRecord;
      justBootstrapped?: boolean;
      justClaimedInvite?: boolean;
    }
  | {
      status: 'disabled';
      profile: UserProfileRecord;
    }
  | {
      status: 'unauthorized';
      email: string;
      displayName: string;
      reason: string;
    };

function mapUserProfile(data: Record<string, unknown>, fallbackUid: string): UserProfileRecord {
  return {
    uid: String(data.uid ?? fallbackUid),
    fullName: String(data.fullName ?? 'EngageOS User'),
    email: String(data.email ?? ''),
    photoUrl: typeof data.photoUrl === 'string' ? data.photoUrl : undefined,
    organizationId: String(data.organizationId ?? DEFAULT_ORG_ID),
    teamIds: Array.isArray(data.teamIds) ? data.teamIds.map(String) : [],
    primaryTeamId: typeof data.primaryTeamId === 'string' ? data.primaryTeamId : undefined,
    role: (data.role as UserRole) ?? 'Team Member',
    accountStatus: (data.accountStatus as AccountStatus) ?? 'Active',
    inviteId: typeof data.inviteId === 'string' ? data.inviteId : undefined,
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
    lastLoginAt: tsToIso(data.lastLoginAt),
  };
}

function mapOrganization(data: Record<string, unknown>, fallbackId: string): OrganizationRecord {
  return {
    id: String(data.id ?? fallbackId),
    name: String(data.name ?? DEFAULT_ORG_NAME),
    slug: String(data.slug ?? 'global-operations-institution'),
    status: data.status === 'Suspended' ? 'Suspended' : 'Active',
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
    createdBy: String(data.createdBy ?? ''),
    updatedBy: String(data.updatedBy ?? ''),
  };
}

function mapMemberDirectory(data: Record<string, unknown>, fallbackUid: string): MemberDirectoryEntry {
  return {
    uid: String(data.uid ?? fallbackUid),
    fullName: String(data.fullName ?? 'Team Member'),
    organizationId: String(data.organizationId ?? DEFAULT_ORG_ID),
    teamIds: Array.isArray(data.teamIds) ? data.teamIds.map(String) : [],
    primaryTeamId: typeof data.primaryTeamId === 'string' ? data.primaryTeamId : undefined,
    role: (data.role as UserRole) ?? 'Team Member',
    accountStatus: (data.accountStatus as AccountStatus) ?? 'Active',
    updatedAt: tsToIso(data.updatedAt),
  };
}

function mapInvite(data: Record<string, unknown>, fallbackId: string): AuthorizedInviteRecord {
  return {
    id: String(data.id ?? fallbackId),
    email: String(data.email ?? ''),
    fullName: String(data.fullName ?? ''),
    organizationId: String(data.organizationId ?? DEFAULT_ORG_ID),
    teamIds: Array.isArray(data.teamIds) ? data.teamIds.map(String) : [],
    primaryTeamId: typeof data.primaryTeamId === 'string' ? data.primaryTeamId : undefined,
    role: (data.role as UserRole) ?? 'Team Member',
    status:
      data.status === 'Claimed' || data.status === 'Revoked'
        ? data.status
        : 'Pending',
    claimedByUid: typeof data.claimedByUid === 'string' ? data.claimedByUid : undefined,
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
    createdBy: String(data.createdBy ?? ''),
    updatedBy: String(data.updatedBy ?? ''),
  };
}

function mapTeam(data: Record<string, unknown>, fallbackId: string): LiveTeamRecord {
  return {
    id: String(data.id ?? fallbackId),
    name: String(data.name ?? 'Operations Team'),
    region: String(data.region ?? 'Global'),
    organizationId: String(data.organizationId ?? DEFAULT_ORG_ID),
    managerId: typeof data.managerId === 'string' && data.managerId ? data.managerId : undefined,
    memberIds: Array.isArray(data.memberIds) ? data.memberIds.map(String) : [],
    active: typeof data.active === 'boolean' ? data.active : true,
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
    createdBy: String(data.createdBy ?? ''),
    updatedBy: String(data.updatedBy ?? ''),
  };
}

function mapAuditLog(data: Record<string, unknown>, fallbackId: string): AuditLogEntry {
  return {
    id: String(data.id ?? fallbackId),
    organizationId: String(data.organizationId ?? DEFAULT_ORG_ID),
    entityType: String(data.entityType ?? 'System'),
    entityId: String(data.entityId ?? ''),
    action: (data.action as AuditAction) ?? 'UPDATE',
    actorUserId: String(data.actorUserId ?? ''),
    timestamp: tsToIso(data.timestamp),
    summary: String(data.summary ?? ''),
  };
}

/**
 * Resolves a Firebase-authenticated Google user into an authorized EngageOS workspace session.
 * Never permits arbitrary uninvited Google accounts.
 */
export async function resolveAuthenticatedSession(
  firebaseUser: FirebaseUser
): Promise<SessionResolution> {
  const email = normalizeEmail(firebaseUser.email ?? '');
  const displayName = sanitizeText(
    firebaseUser.displayName || email.split('@')[0] || 'EngageOS User',
    SCHEMA_LIMITS.MAX_FULL_NAME
  );
  const safePhoto =
    firebaseUser.photoURL && firebaseUser.photoURL.length <= 512
      ? firebaseUser.photoURL
      : undefined;

  if (!email || !firebaseUser.emailVerified) {
    return {
      status: 'unauthorized',
      email: firebaseUser.email ?? '',
      displayName,
      reason: 'A verified Google email address is required to access EngageOS.',
    };
  }

  const userPath = `users/${firebaseUser.uid}`;
  let existingUserSnap;
  try {
    existingUserSnap = await getDoc(doc(db, 'users', firebaseUser.uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (existingUserSnap.exists()) {
    const profile = mapUserProfile(
      existingUserSnap.data() as Record<string, unknown>,
      firebaseUser.uid
    );
    if (profile.accountStatus !== 'Active') {
      return { status: 'disabled', profile };
    }

    // Update lastLoginAt & safe profile metadata using Tier 2 self-update rule
    try {
      const batch = writeBatch(db);
      const updatePayload: Record<string, unknown> = {
        lastLoginAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (safePhoto && safePhoto !== profile.photoUrl) {
        updatePayload.photoUrl = safePhoto;
      }
      batch.update(doc(db, 'users', firebaseUser.uid), updatePayload);
      const loginLogId = generateDocId('log');
      batch.set(doc(db, 'auditLogs', loginLogId), {
        id: loginLogId,
        organizationId: profile.organizationId,
        entityType: 'AuthSession',
        entityId: firebaseUser.uid,
        action: 'AUTH_EVENT',
        actorUserId: firebaseUser.uid,
        timestamp: serverTimestamp(),
        summary: sanitizeText(`${profile.fullName} signed in via Google Auth.`, SCHEMA_LIMITS.MAX_AUDIT_SUMMARY),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }

    let orgSnap;
    const orgPath = `organizations/${profile.organizationId}`;
    try {
      orgSnap = await getDoc(doc(db, 'organizations', profile.organizationId));
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, orgPath);
    }

    const organization = orgSnap.exists()
      ? mapOrganization(orgSnap.data() as Record<string, unknown>, profile.organizationId)
      : {
          id: profile.organizationId,
          name: DEFAULT_ORG_NAME,
          slug: slugifyOrganizationName(DEFAULT_ORG_NAME),
          status: 'Active' as const,
          createdAt: profile.createdAt,
          updatedAt: profile.updatedAt,
          createdBy: profile.uid,
          updatedBy: profile.uid,
        };

    return {
      status: 'active',
      profile,
      organization,
    };
  }

  // First login: check if verified bootstrap administrator
  if (isBootstrappedAdminEmail(email)) {
    const orgRef = doc(db, 'organizations', DEFAULT_ORG_ID);
    let orgExists = false;
    try {
      const existingOrg = await getDoc(orgRef);
      orgExists = existingOrg.exists();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `organizations/${DEFAULT_ORG_ID}`);
    }

    const batch = writeBatch(db);
    if (!orgExists) {
      batch.set(orgRef, {
        id: DEFAULT_ORG_ID,
        name: DEFAULT_ORG_NAME,
        slug: slugifyOrganizationName(DEFAULT_ORG_NAME),
        status: 'Active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: firebaseUser.uid,
        updatedBy: firebaseUser.uid,
      });
    }

    batch.set(doc(db, 'admins', firebaseUser.uid), {
      uid: firebaseUser.uid,
      organizationId: DEFAULT_ORG_ID,
      grantedAt: serverTimestamp(),
      grantedBy: firebaseUser.uid,
    });

    const userPayload: Record<string, unknown> = {
      uid: firebaseUser.uid,
      fullName: displayName,
      email,
      organizationId: DEFAULT_ORG_ID,
      teamIds: [],
      role: 'Administrator',
      accountStatus: 'Active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
    };
    if (safePhoto) {
      userPayload.photoUrl = safePhoto;
    }
    batch.set(doc(db, 'users', firebaseUser.uid), userPayload);

    batch.set(doc(db, 'memberDirectory', firebaseUser.uid), {
      uid: firebaseUser.uid,
      fullName: displayName,
      organizationId: DEFAULT_ORG_ID,
      teamIds: [],
      role: 'Administrator',
      accountStatus: 'Active',
      updatedAt: serverTimestamp(),
    });

    const logId = generateDocId('log');
    batch.set(doc(db, 'auditLogs', logId), {
      id: logId,
      organizationId: DEFAULT_ORG_ID,
      entityType: 'Organization',
      entityId: DEFAULT_ORG_ID,
      action: 'AUTH_EVENT',
      actorUserId: firebaseUser.uid,
      timestamp: serverTimestamp(),
      summary: sanitizeText(
        `Initial organization and administrator profile bootstrapped by ${displayName}.`,
        SCHEMA_LIMITS.MAX_AUDIT_SUMMARY
      ),
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'bootstrap');
    }

    const [freshUser, freshOrg] = await Promise.all([
      getDoc(doc(db, 'users', firebaseUser.uid)),
      getDoc(orgRef),
    ]);

    return {
      status: 'active',
      profile: mapUserProfile(
        (freshUser.data() ?? userPayload) as Record<string, unknown>,
        firebaseUser.uid
      ),
      organization: mapOrganization(
        (freshOrg.data() ?? { id: DEFAULT_ORG_ID, name: DEFAULT_ORG_NAME }) as Record<string, unknown>,
        DEFAULT_ORG_ID
      ),
      justBootstrapped: true,
    };
  }

  // Not bootstrap admin and no user doc yet -> check explicit invitation allowlist
  const inviteId = await emailToInviteId(email);
  const inviteRef = doc(db, 'authorizedEmails', inviteId);
  let inviteSnap;
  try {
    inviteSnap = await getDoc(inviteRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `authorizedEmails/${inviteId}`);
  }

  if (!inviteSnap.exists()) {
    return {
      status: 'unauthorized',
      email,
      displayName,
      reason:
        'Your Google account has not been authorized for an EngageOS organization. Ask an Administrator to invite your email address.',
    };
  }

  const invite = mapInvite(inviteSnap.data() as Record<string, unknown>, inviteId);
  if (invite.status !== 'Pending') {
    return {
      status: 'unauthorized',
      email,
      displayName,
      reason:
        invite.status === 'Revoked'
          ? 'Your invitation was revoked by an Administrator.'
          : 'This invitation has already been claimed by another session.',
    };
  }

  // Atomic invite claim: create user + memberDirectory + update invite + auditLog
  const claimedName = sanitizeText(invite.fullName || displayName, SCHEMA_LIMITS.MAX_FULL_NAME);
  const batch = writeBatch(db);

  const userPayload: Record<string, unknown> = {
    uid: firebaseUser.uid,
    fullName: claimedName,
    email,
    organizationId: invite.organizationId,
    teamIds: invite.teamIds,
    role: invite.role,
    accountStatus: 'Active',
    inviteId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    lastLoginAt: serverTimestamp(),
  };
  if (safePhoto) userPayload.photoUrl = safePhoto;
  if (invite.primaryTeamId) userPayload.primaryTeamId = invite.primaryTeamId;

  batch.set(doc(db, 'users', firebaseUser.uid), userPayload);

  const dirPayload: Record<string, unknown> = {
    uid: firebaseUser.uid,
    fullName: claimedName,
    organizationId: invite.organizationId,
    teamIds: invite.teamIds,
    role: invite.role,
    accountStatus: 'Active',
    updatedAt: serverTimestamp(),
  };
  if (invite.primaryTeamId) dirPayload.primaryTeamId = invite.primaryTeamId;
  batch.set(doc(db, 'memberDirectory', firebaseUser.uid), dirPayload);

  batch.update(inviteRef, {
    status: 'Claimed',
    claimedByUid: firebaseUser.uid,
    updatedAt: serverTimestamp(),
    updatedBy: firebaseUser.uid,
  });

  const claimLogId = generateDocId('log');
  batch.set(doc(db, 'auditLogs', claimLogId), {
    id: claimLogId,
    organizationId: invite.organizationId,
    entityType: 'UserProfile',
    entityId: firebaseUser.uid,
    action: 'AUTH_EVENT',
    actorUserId: firebaseUser.uid,
    timestamp: serverTimestamp(),
    summary: sanitizeText(
      `${claimedName} accepted authorized invitation with role ${invite.role}.`,
      SCHEMA_LIMITS.MAX_AUDIT_SUMMARY
    ),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `authorizedEmails/${inviteId}`);
  }

  const [freshUser, freshOrg] = await Promise.all([
    getDoc(doc(db, 'users', firebaseUser.uid)),
    getDoc(doc(db, 'organizations', invite.organizationId)),
  ]);

  return {
    status: 'active',
    profile: mapUserProfile(
      (freshUser.data() ?? userPayload) as Record<string, unknown>,
      firebaseUser.uid
    ),
    organization: mapOrganization(
      (freshOrg.data() ?? { id: invite.organizationId, name: DEFAULT_ORG_NAME }) as Record<string, unknown>,
      invite.organizationId
    ),
    justClaimedInvite: true,
  };
}

export async function fetchOrganizationWorkspaceData(profile: UserProfileRecord): Promise<{
  teams: LiveTeamRecord[];
  members: MemberDirectoryEntry[];
  users: UserProfileRecord[];
  invites: AuthorizedInviteRecord[];
  auditLogs: AuditLogEntry[];
}> {
  const isAdmin = profile.role === 'Administrator';
  const orgId = profile.organizationId;

  // 1. Member directory (all active org members can read non-PII colleague directory)
  let members: MemberDirectoryEntry[] = [];
  try {
    const dirSnap = await getDocs(
      query(collection(db, 'memberDirectory'), where('organizationId', '==', orgId), limit(100))
    );
    members = dirSnap.docs.map((d) =>
      mapMemberDirectory(d.data() as Record<string, unknown>, d.id)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'memberDirectory');
  }

  // 2. Teams (Admin lists all org teams; Managers/Members fetch assigned teams by ID to avoid composite indexes)
  let teams: LiveTeamRecord[] = [];
  if (isAdmin) {
    try {
      const teamSnap = await getDocs(
        query(collection(db, 'teams'), where('organizationId', '==', orgId), limit(50))
      );
      teams = teamSnap.docs.map((d) => mapTeam(d.data() as Record<string, unknown>, d.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'teams');
    }
  } else if (profile.teamIds.length > 0) {
    try {
      const snaps = await Promise.all(
        profile.teamIds.slice(0, 20).map((teamId) => getDoc(doc(db, 'teams', teamId)))
      );
      teams = snaps
        .filter((s) => s.exists())
        .map((s) => mapTeam(s.data() as Record<string, unknown>, s.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'teams');
    }
  }

  // 3. Full User Profiles & Invitations (Administrator only)
  let users: UserProfileRecord[] = [];
  let invites: AuthorizedInviteRecord[] = [];
  if (isAdmin) {
    try {
      const [usersSnap, invitesSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), where('organizationId', '==', orgId), limit(100))),
        getDocs(
          query(collection(db, 'authorizedEmails'), where('organizationId', '==', orgId), limit(100))
        ),
      ]);
      users = usersSnap.docs.map((d) => mapUserProfile(d.data() as Record<string, unknown>, d.id));
      invites = invitesSnap.docs.map((d) => mapInvite(d.data() as Record<string, unknown>, d.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'users');
    }
  } else {
    users = [profile];
  }

  // 4. Audit Logs (Admin sees org logs; Managers & Members see own actor logs)
  let auditLogs: AuditLogEntry[] = [];
  try {
    const auditQuery = isAdmin
      ? query(collection(db, 'auditLogs'), where('organizationId', '==', orgId), limit(100))
      : query(
          collection(db, 'auditLogs'),
          where('organizationId', '==', orgId),
          where('actorUserId', '==', profile.uid),
          limit(50)
        );
    const auditSnap = await getDocs(auditQuery);
    auditLogs = auditSnap.docs
      .map((d) => mapAuditLog(d.data() as Record<string, unknown>, d.id))
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'auditLogs');
  }

  return {
    teams: teams.sort((a, b) => a.name.localeCompare(b.name)),
    members: members.sort((a, b) => a.fullName.localeCompare(b.fullName)),
    users: users.sort((a, b) => a.fullName.localeCompare(b.fullName)),
    invites: invites.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    auditLogs,
  };
}

export async function updateOrganizationSettings(params: {
  actor: UserProfileRecord;
  organizationId: string;
  name: string;
}): Promise<void> {
  const cleanName = sanitizeText(params.name, SCHEMA_LIMITS.MAX_ORG_NAME);
  const slug = slugifyOrganizationName(cleanName);
  const batch = writeBatch(db);
  const orgRef = doc(db, 'organizations', params.organizationId);
  batch.update(orgRef, {
    name: cleanName,
    slug,
    status: 'Active',
    updatedAt: serverTimestamp(),
    updatedBy: params.actor.uid,
  });

  const logId = generateDocId('log');
  batch.set(doc(db, 'auditLogs', logId), {
    id: logId,
    organizationId: params.organizationId,
    entityType: 'Organization',
    entityId: params.organizationId,
    action: 'UPDATE',
    actorUserId: params.actor.uid,
    timestamp: serverTimestamp(),
    summary: sanitizeText(
      `Updated organization name to "${cleanName}" (${slug}).`,
      SCHEMA_LIMITS.MAX_AUDIT_SUMMARY
    ),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `organizations/${params.organizationId}`);
  }
}

export async function createOrUpdateInvite(params: {
  actor: UserProfileRecord;
  email: string;
  fullName: string;
  role: UserRole;
  teamIds: string[];
}): Promise<string> {
  const normalizedEmail = normalizeEmail(params.email);
  const cleanName = sanitizeText(params.fullName, SCHEMA_LIMITS.MAX_FULL_NAME);
  const teamIds = params.teamIds.slice(0, SCHEMA_LIMITS.MAX_USER_TEAMS);
  const inviteId = await emailToInviteId(normalizedEmail);
  const inviteRef = doc(db, 'authorizedEmails', inviteId);

  let existingSnap;
  try {
    existingSnap = await getDoc(inviteRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `authorizedEmails/${inviteId}`);
  }

  const batch = writeBatch(db);
  const primaryTeamId = teamIds[0];

  if (existingSnap.exists()) {
    const existing = mapInvite(existingSnap.data() as Record<string, unknown>, inviteId);
    if (existing.status === 'Claimed') {
      throw new Error('This email address has already joined the organization. Manage their role directly in the Users table.');
    }
    const updatePayload: Record<string, unknown> = {
      fullName: cleanName,
      role: params.role,
      teamIds,
      status: 'Pending',
      updatedAt: serverTimestamp(),
      updatedBy: params.actor.uid,
    };
    if (primaryTeamId) {
      updatePayload.primaryTeamId = primaryTeamId;
    } else if (existing.primaryTeamId) {
      updatePayload.primaryTeamId = deleteField();
    }
    batch.update(inviteRef, updatePayload);
  } else {
    const createPayload: Record<string, unknown> = {
      id: inviteId,
      email: normalizedEmail,
      fullName: cleanName,
      organizationId: params.actor.organizationId,
      teamIds,
      role: params.role,
      status: 'Pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: params.actor.uid,
      updatedBy: params.actor.uid,
    };
    if (primaryTeamId) {
      createPayload.primaryTeamId = primaryTeamId;
    }
    batch.set(inviteRef, createPayload);
  }

  const logId = generateDocId('log');
  batch.set(doc(db, 'auditLogs', logId), {
    id: logId,
    organizationId: params.actor.organizationId,
    entityType: 'AuthorizedInvite',
    entityId: inviteId,
    action: 'CREATE',
    actorUserId: params.actor.uid,
    timestamp: serverTimestamp(),
    summary: sanitizeText(
      `Authorized invitation for ${cleanName} (${params.role}).`,
      SCHEMA_LIMITS.MAX_AUDIT_SUMMARY
    ),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `authorizedEmails/${inviteId}`);
  }

  return inviteId;
}

export async function revokePendingInvite(params: {
  actor: UserProfileRecord;
  inviteId: string;
  inviteName: string;
}): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'authorizedEmails', params.inviteId), {
    status: 'Revoked',
    updatedAt: serverTimestamp(),
    updatedBy: params.actor.uid,
  });
  const logId = generateDocId('log');
  batch.set(doc(db, 'auditLogs', logId), {
    id: logId,
    organizationId: params.actor.organizationId,
    entityType: 'AuthorizedInvite',
    entityId: params.inviteId,
    action: 'STATUS_CHANGE',
    actorUserId: params.actor.uid,
    timestamp: serverTimestamp(),
    summary: sanitizeText(
      `Revoked pending invitation for ${params.inviteName}.`,
      SCHEMA_LIMITS.MAX_AUDIT_SUMMARY
    ),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `authorizedEmails/${params.inviteId}`);
  }
}

export async function updateUserAccess(params: {
  actor: UserProfileRecord;
  target: UserProfileRecord;
  fullName: string;
  role: UserRole;
  teamIds: string[];
  accountStatus: AccountStatus;
}): Promise<void> {
  if (params.target.uid === params.actor.uid && params.role !== params.target.role) {
    throw new Error('Administrators cannot demote their own role.');
  }
  if (
    params.target.uid === params.actor.uid &&
    params.accountStatus !== params.target.accountStatus
  ) {
    throw new Error('Administrators cannot disable their own account.');
  }

  const cleanName = sanitizeText(params.fullName, SCHEMA_LIMITS.MAX_FULL_NAME);
  const teamIds = params.teamIds.slice(0, SCHEMA_LIMITS.MAX_USER_TEAMS);
  const primaryTeamId = teamIds[0];

  const batch = writeBatch(db);

  const userUpdate: Record<string, unknown> = {
    fullName: cleanName,
    role: params.role,
    teamIds,
    accountStatus: params.accountStatus,
    updatedAt: serverTimestamp(),
  };
  if (primaryTeamId) {
    userUpdate.primaryTeamId = primaryTeamId;
  } else if (params.target.primaryTeamId) {
    userUpdate.primaryTeamId = deleteField();
  }
  batch.update(doc(db, 'users', params.target.uid), userUpdate);

  const dirUpdate: Record<string, unknown> = {
    fullName: cleanName,
    role: params.role,
    teamIds,
    accountStatus: params.accountStatus,
    updatedAt: serverTimestamp(),
  };
  if (primaryTeamId) {
    dirUpdate.primaryTeamId = primaryTeamId;
  } else if (params.target.primaryTeamId) {
    dirUpdate.primaryTeamId = deleteField();
  }
  batch.update(doc(db, 'memberDirectory', params.target.uid), dirUpdate);

  // Maintain trusted /admins/{uid} marker in sync with Administrator role
  const adminMarkerRef = doc(db, 'admins', params.target.uid);
  if (params.role === 'Administrator' && params.target.role !== 'Administrator') {
    batch.set(adminMarkerRef, {
      uid: params.target.uid,
      organizationId: params.actor.organizationId,
      grantedAt: serverTimestamp(),
      grantedBy: params.actor.uid,
    });
  } else if (params.role !== 'Administrator' && params.target.role === 'Administrator') {
    batch.delete(adminMarkerRef);
  }

  const action: AuditAction =
    params.role !== params.target.role
      ? 'ROLE_CHANGE'
      : params.accountStatus !== params.target.accountStatus
      ? 'STATUS_CHANGE'
      : 'ASSIGNMENT_CHANGE';

  const logId = generateDocId('log');
  batch.set(doc(db, 'auditLogs', logId), {
    id: logId,
    organizationId: params.actor.organizationId,
    entityType: 'UserProfile',
    entityId: params.target.uid,
    action,
    actorUserId: params.actor.uid,
    timestamp: serverTimestamp(),
    summary: sanitizeText(
      `Updated ${cleanName}: role=${params.role}, status=${params.accountStatus}, teams=${teamIds.length}.`,
      SCHEMA_LIMITS.MAX_AUDIT_SUMMARY
    ),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${params.target.uid}`);
  }
}

export async function createLiveTeam(params: {
  actor: UserProfileRecord;
  name: string;
  region: string;
  managerId?: string;
  memberIds: string[];
}): Promise<string> {
  const teamId = generateDocId('team');
  const cleanName = sanitizeText(params.name, SCHEMA_LIMITS.MAX_TEAM_NAME);
  const cleanRegion = sanitizeText(params.region, SCHEMA_LIMITS.MAX_REGION);
  const uniqueMembers = Array.from(
    new Set([...(params.managerId ? [params.managerId] : []), ...params.memberIds])
  ).slice(0, SCHEMA_LIMITS.MAX_TEAM_MEMBERS);

  const batch = writeBatch(db);
  const teamPayload: Record<string, unknown> = {
    id: teamId,
    name: cleanName,
    region: cleanRegion,
    organizationId: params.actor.organizationId,
    memberIds: uniqueMembers,
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: params.actor.uid,
    updatedBy: params.actor.uid,
  };
  if (params.managerId) {
    teamPayload.managerId = params.managerId;
  }

  batch.set(doc(db, 'teams', teamId), teamPayload);

  const logId = generateDocId('log');
  batch.set(doc(db, 'auditLogs', logId), {
    id: logId,
    organizationId: params.actor.organizationId,
    entityType: 'Team',
    entityId: teamId,
    action: 'CREATE',
    actorUserId: params.actor.uid,
    timestamp: serverTimestamp(),
    summary: sanitizeText(
      `Created team "${cleanName}" (${cleanRegion}) with ${uniqueMembers.length} member(s).`,
      SCHEMA_LIMITS.MAX_AUDIT_SUMMARY
    ),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `teams/${teamId}`);
  }

  return teamId;
}

export async function updateLiveTeam(params: {
  actor: UserProfileRecord;
  existingTeam: LiveTeamRecord;
  name: string;
  region: string;
  managerId?: string;
  memberIds: string[];
  active: boolean;
}): Promise<void> {
  const cleanName = sanitizeText(params.name, SCHEMA_LIMITS.MAX_TEAM_NAME);
  const cleanRegion = sanitizeText(params.region, SCHEMA_LIMITS.MAX_REGION);
  const uniqueMembers = Array.from(
    new Set([...(params.managerId ? [params.managerId] : []), ...params.memberIds])
  ).slice(0, SCHEMA_LIMITS.MAX_TEAM_MEMBERS);

  const batch = writeBatch(db);
  const teamUpdate: Record<string, unknown> = {
    name: cleanName,
    region: cleanRegion,
    memberIds: uniqueMembers,
    active: params.active,
    updatedAt: serverTimestamp(),
    updatedBy: params.actor.uid,
  };
  if (params.managerId) {
    teamUpdate.managerId = params.managerId;
  } else if (params.existingTeam.managerId) {
    teamUpdate.managerId = deleteField();
  }

  batch.update(doc(db, 'teams', params.existingTeam.id), teamUpdate);

  const logId = generateDocId('log');
  batch.set(doc(db, 'auditLogs', logId), {
    id: logId,
    organizationId: params.actor.organizationId,
    entityType: 'Team',
    entityId: params.existingTeam.id,
    action: params.active !== params.existingTeam.active ? 'STATUS_CHANGE' : 'UPDATE',
    actorUserId: params.actor.uid,
    timestamp: serverTimestamp(),
    summary: sanitizeText(
      `Updated team "${cleanName}" (${params.active ? 'Active' : 'Inactive'}, ${uniqueMembers.length} member(s)).`,
      SCHEMA_LIMITS.MAX_AUDIT_SUMMARY
    ),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `teams/${params.existingTeam.id}`);
  }
}

export async function syncTeamMembershipsForUser(params: {
  actor: UserProfileRecord;
  targetUser: UserProfileRecord;
  nextTeamIds: string[];
  allTeams: LiveTeamRecord[];
}): Promise<void> {
  const prevSet = new Set(params.targetUser.teamIds);
  const nextSet = new Set(params.nextTeamIds);
  const batch = writeBatch(db);
  let touched = false;

  for (const team of params.allTeams) {
    const wasMember = prevSet.has(team.id) || team.memberIds.includes(params.targetUser.uid);
    const shouldBeMember = nextSet.has(team.id);
    if (shouldBeMember && !team.memberIds.includes(params.targetUser.uid)) {
      const nextMembers = [...team.memberIds, params.targetUser.uid].slice(
        0,
        SCHEMA_LIMITS.MAX_TEAM_MEMBERS
      );
      batch.update(doc(db, 'teams', team.id), {
        memberIds: nextMembers,
        updatedAt: serverTimestamp(),
        updatedBy: params.actor.uid,
      });
      touched = true;
    } else if (!shouldBeMember && wasMember && team.memberIds.includes(params.targetUser.uid)) {
      const nextMembers = team.memberIds.filter((id) => id !== params.targetUser.uid);
      const updateObj: Record<string, unknown> = {
        memberIds: nextMembers,
        updatedAt: serverTimestamp(),
        updatedBy: params.actor.uid,
      };
      if (team.managerId === params.targetUser.uid) {
        updateObj.managerId = deleteField();
      }
      batch.update(doc(db, 'teams', team.id), updateObj);
      touched = true;
    }
  }

  if (touched) {
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'teams');
    }
  }
}

export async function syncUsersForTeamMembership(params: {
  actor: UserProfileRecord;
  teamId: string;
  nextMemberIds: string[];
  allUsers: UserProfileRecord[];
}): Promise<void> {
  const memberSet = new Set(params.nextMemberIds);
  const batch = writeBatch(db);
  let touched = false;

  for (const u of params.allUsers) {
    const currentlyHas = u.teamIds.includes(params.teamId);
    const shouldHave = memberSet.has(u.uid);

    if (shouldHave && !currentlyHas) {
      const nextTeamIds = [...u.teamIds, params.teamId].slice(0, SCHEMA_LIMITS.MAX_USER_TEAMS);
      const primary = u.primaryTeamId || nextTeamIds[0];
      batch.update(doc(db, 'users', u.uid), {
        teamIds: nextTeamIds,
        primaryTeamId: primary,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'memberDirectory', u.uid), {
        teamIds: nextTeamIds,
        primaryTeamId: primary,
        updatedAt: serverTimestamp(),
      });
      touched = true;
    } else if (!shouldHave && currentlyHas) {
      const nextTeamIds = u.teamIds.filter((id) => id !== params.teamId);
      const primary = nextTeamIds[0];
      const userPatch: Record<string, unknown> = {
        teamIds: nextTeamIds,
        updatedAt: serverTimestamp(),
      };
      const dirPatch: Record<string, unknown> = {
        teamIds: nextTeamIds,
        updatedAt: serverTimestamp(),
      };
      if (primary) {
        userPatch.primaryTeamId = primary;
        dirPatch.primaryTeamId = primary;
      } else if (u.primaryTeamId) {
        userPatch.primaryTeamId = deleteField();
        dirPatch.primaryTeamId = deleteField();
      }
      batch.update(doc(db, 'users', u.uid), userPatch);
      batch.update(doc(db, 'memberDirectory', u.uid), dirPatch);
      touched = true;
    }
  }

  if (touched) {
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'users');
    }
  }
}

export async function logWorkspaceAuditEvent(params: {
  actor: UserProfileRecord;
  entityType: string;
  entityId: string;
  action: AuditAction;
  summary: string;
}): Promise<void> {
  const logId = generateDocId('log');
  const batch = writeBatch(db);
  batch.set(doc(db, 'auditLogs', logId), {
    id: logId,
    organizationId: params.actor.organizationId,
    entityType: sanitizeText(params.entityType, 64),
    entityId: sanitizeText(params.entityId, 128),
    action: params.action,
    actorUserId: params.actor.uid,
    timestamp: serverTimestamp(),
    summary: sanitizeText(params.summary, SCHEMA_LIMITS.MAX_AUDIT_SUMMARY),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `auditLogs/${logId}`);
  }
}
