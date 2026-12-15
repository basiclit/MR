import {
  collection,
  deleteField,
  doc,
  DocumentData,
  getDoc,
  getDocs,
  limit,
  query,
  QueryDocumentSnapshot,
  runTransaction,
  serverTimestamp,
  startAfter,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  buildMasterLockId,
  formatAuditSummaryDiff,
  normalizeAliasList,
  normalizeMasterKey,
} from './masterDataService';
import {
  AuditAction,
  AuditLogEntry,
  FacultyDuplicateMatch,
  FacultyFormInput,
  FacultyRecord,
  FacultyTaxonomyCategory,
  FacultyTaxonomyOption,
  UserProfileRecord,
} from '../types/engageos';
import { STARTER_TAXONOMY_SUGGESTIONS } from '../data/countryPhoneCatalog';
import { normalizeEmail, sanitizeText, SCHEMA_LIMITS } from './rbacService';
import {
  buildFacultyNormalizedMeta,
  buildFacultyUpdatePlan,
  CURRENT_FACULTY_SCHEMA_VERSION,
  detectPotentialDuplicates,
  FACULTY_OPTIONAL_STRING_FIELDS,
  generateFacultyId,
  generateFacultyReferenceCode,
  normalizeFacultyName,
  normalizeLinkedinUrl,
  normalizePhoneForComparison,
  sanitizeFacultyFormInput,
} from './facultyService';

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

function mapFacultyRecord(data: Record<string, unknown>, fallbackId: string): FacultyRecord {
  const optStr = (key: string): string | undefined => {
    const val = data[key];
    return typeof val === 'string' && val.length > 0 ? val : undefined;
  };
  return {
    id: String(data.id ?? fallbackId),
    organizationId: String(data.organizationId ?? ''),
    referenceCode: String(data.referenceCode ?? fallbackId),
    salutation: optStr('salutation') ?? optStr('title'),
    fullName: String(data.fullName ?? 'Unnamed Faculty'),
    photoUrl: optStr('photoUrl'),
    biography: optStr('biography'),
    currentDesignation: optStr('currentDesignation') ?? optStr('designation'),
    currentCompany: optStr('currentCompany') ?? optStr('company'),
    websiteDesignation: optStr('websiteDesignation'),
    websiteCompany: optStr('websiteCompany'),
    linkedinUrl: optStr('linkedinUrl'),
    industryId: optStr('industryId'),
    email: optStr('email'),
    secondaryEmail: optStr('secondaryEmail'),
    phoneCountryCode: optStr('phoneCountryCode'),
    phoneNumber: optStr('phoneNumber') ?? optStr('phone'),
    alternatePhoneCountryCode: optStr('alternatePhoneCountryCode'),
    alternatePhoneNumber: optStr('alternatePhoneNumber'),
    individualLocation: optStr('individualLocation'),
    city: optStr('city'),
    state: optStr('state'),
    country: optStr('country'),
    tierId: optStr('tierId'),
    facultyTypeId: optStr('facultyTypeId') ?? optStr('masterTypeId'),
    focusAreaIds: Array.isArray(data.focusAreaIds) ? data.focusAreaIds.map(String) : [],
    specialityIds: Array.isArray(data.specialityIds) ? data.specialityIds.map(String) : [],
    leadSourceId: optStr('leadSourceId'),
    notes: optStr('notes'),
    status: data.status === 'Archived' ? 'Archived' : 'Active',
    engagementCount: typeof data.engagementCount === 'number' ? data.engagementCount : 0,
    archivedAt: data.archivedAt ? tsToIso(data.archivedAt) : undefined,
    archivedBy: optStr('archivedBy'),
    duplicateOverrideReason: optStr('duplicateOverrideReason'),
    importBatchId: optStr('importBatchId'),
    sourceRecordRef: optStr('sourceRecordRef'),
    sourceWorksheet: optStr('sourceWorksheet'),
    normalizedFullName: optStr('normalizedFullName'),
    normalizedEmail: optStr('normalizedEmail'),
    normalizedSecondaryEmail: optStr('normalizedSecondaryEmail'),
    normalizedLinkedinUrl: optStr('normalizedLinkedinUrl'),
    normalizedPhone: optStr('normalizedPhone'),
    normalizedAlternatePhone: optStr('normalizedAlternatePhone'),
    searchTokens: Array.isArray(data.searchTokens) ? data.searchTokens.map(String) : [],
    schemaVersion: typeof data.schemaVersion === 'number' ? data.schemaVersion : undefined,
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
    createdBy: String(data.createdBy ?? ''),
    updatedBy: String(data.updatedBy ?? ''),
  };
}

function mapFacultyTaxonomy(
  data: Record<string, unknown>,
  fallbackId: string
): FacultyTaxonomyOption {
  const optStr = (key: string): string | undefined => {
    const val = data[key];
    return typeof val === 'string' && val.length > 0 ? val : undefined;
  };
  return {
    id: String(data.id ?? fallbackId),
    organizationId: String(data.organizationId ?? ''),
    category: (data.category as FacultyTaxonomyCategory) ?? 'industry',
    label: String(data.label ?? ''),
    code: optStr('code'),
    description: optStr('description'),
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 10,
    aliases: Array.isArray(data.aliases) ? data.aliases.map(String) : undefined,
    parentOptionIds: Array.isArray(data.parentOptionIds) ? data.parentOptionIds.map(String) : undefined,
    normalizedLabel: optStr('normalizedLabel'),
    active: typeof data.active === 'boolean' ? data.active : true,
    archivedAt: data.archivedAt ? tsToIso(data.archivedAt) : undefined,
    archivedBy: optStr('archivedBy'),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
    createdBy: String(data.createdBy ?? ''),
    updatedBy: String(data.updatedBy ?? ''),
  };
}

export interface FacultyPageResult {
  records: FacultyRecord[];
  lastCursor: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export async function fetchFacultyDirectoryBatch(params: {
  organizationId: string;
  pageSize?: number;
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
}): Promise<FacultyPageResult> {
  const pageSize = params.pageSize ?? 100;
  try {
    const baseConstraints = [
      where('organizationId', '==', params.organizationId),
      ...(params.cursor ? [startAfter(params.cursor)] : []),
      limit(pageSize + 1),
    ];
    const snap = await getDocs(query(collection(db, 'faculty'), ...baseConstraints));
    const hasMore = snap.docs.length > pageSize;
    const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    return {
      records: pageDocs.map((d) => mapFacultyRecord(d.data() as Record<string, unknown>, d.id)),
      lastCursor: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'faculty');
  }
}

export async function fetchSingleFaculty(facultyId: string): Promise<FacultyRecord | null> {
  try {
    const snap = await getDoc(doc(db, 'faculty', facultyId));
    if (!snap.exists()) return null;
    return mapFacultyRecord(snap.data() as Record<string, unknown>, snap.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `faculty/${facultyId}`);
  }
}

export async function fetchFacultyTaxonomies(
  organizationId: string
): Promise<FacultyTaxonomyOption[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'facultyTaxonomies'),
        where('organizationId', '==', organizationId),
        limit(300)
      )
    );
    return snap.docs
      .map((d) => mapFacultyTaxonomy(d.data() as Record<string, unknown>, d.id))
      .sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'facultyTaxonomies');
  }
}

/**
 * Queries Firestore using pure equality filters (zero composite indexes required)
 * for potential duplicate faculty records before creating a new profile.
 */
export async function findPotentialDuplicatesInFirestore(params: {
  organizationId: string;
  input: FacultyFormInput;
  loadedRecords: FacultyRecord[];
  excludeFacultyId?: string;
}): Promise<FacultyDuplicateMatch[]> {
  const clean = sanitizeFacultyFormInput(params.input);
  const candidateMap = new Map<string, FacultyRecord>();
  for (const r of params.loadedRecords) {
    candidateMap.set(r.id, r);
  }

  const queriesToRun: Array<Promise<void>> = [];
  const seenLookups = new Set<string>();
  const normEmail = clean.email ? normalizeEmail(clean.email) : '';
  const normSecondary = clean.secondaryEmail ? normalizeEmail(clean.secondaryEmail) : '';
  const normLinkedin = clean.linkedinUrl ? normalizeLinkedinUrl(clean.linkedinUrl) : '';
  const normPhone = normalizePhoneForComparison(clean.phoneCountryCode, clean.phoneNumber);
  const normAltPhone = normalizePhoneForComparison(
    clean.alternatePhoneCountryCode,
    clean.alternatePhoneNumber
  );
  const normName = normalizeFacultyName(clean.fullName);

  const runLookup = async (field: string, value: string, maxRows: number) => {
    if (!value) return;
    const dedupeKey = `${field}::${value}`;
    if (seenLookups.has(dedupeKey)) return;
    seenLookups.add(dedupeKey);
    try {
      const snap = await getDocs(
        query(
          collection(db, 'faculty'),
          where('organizationId', '==', params.organizationId),
          where(field, '==', value),
          limit(maxRows)
        )
      );
      for (const d of snap.docs) {
        candidateMap.set(d.id, mapFacultyRecord(d.data() as Record<string, unknown>, d.id));
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'faculty');
    }
  };

  if (normEmail) {
    queriesToRun.push(runLookup('normalizedEmail', normEmail, 5));
    queriesToRun.push(runLookup('normalizedSecondaryEmail', normEmail, 5));
  }
  if (normSecondary) {
    queriesToRun.push(runLookup('normalizedEmail', normSecondary, 5));
    queriesToRun.push(runLookup('normalizedSecondaryEmail', normSecondary, 5));
  }
  if (normLinkedin) queriesToRun.push(runLookup('normalizedLinkedinUrl', normLinkedin, 5));
  if (normPhone) {
    queriesToRun.push(runLookup('normalizedPhone', normPhone, 5));
    queriesToRun.push(runLookup('normalizedAlternatePhone', normPhone, 5));
  }
  if (normAltPhone) {
    queriesToRun.push(runLookup('normalizedPhone', normAltPhone, 5));
    queriesToRun.push(runLookup('normalizedAlternatePhone', normAltPhone, 5));
  }
  if (normName) queriesToRun.push(runLookup('normalizedFullName', normName, 10));

  await Promise.all(queriesToRun);

  return detectPotentialDuplicates(
    clean,
    Array.from(candidateMap.values()),
    params.excludeFacultyId
  );
}

export async function createLiveFacultyProfile(params: {
  actor: UserProfileRecord;
  input: FacultyFormInput;
  taxonomies: FacultyTaxonomyOption[];
  duplicateOverrideReason?: string;
}): Promise<FacultyRecord> {
  const clean = sanitizeFacultyFormInput(params.input);
  const facultyId = generateFacultyId();
  const referenceCode = generateFacultyReferenceCode();
  const taxonomyMap = new Map(params.taxonomies.map((t) => [t.id, t.label]));
  const norm = buildFacultyNormalizedMeta(clean, referenceCode, taxonomyMap);

  const payload: Record<string, unknown> = {
    id: facultyId,
    organizationId: params.actor.organizationId,
    referenceCode,
    fullName: clean.fullName,
    focusAreaIds: clean.focusAreaIds,
    specialityIds: clean.specialityIds,
    status: 'Active',
    engagementCount: 0,
    searchTokens: norm.searchTokens,
    schemaVersion: CURRENT_FACULTY_SCHEMA_VERSION,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: params.actor.uid,
    updatedBy: params.actor.uid,
  };

  for (const key of FACULTY_OPTIONAL_STRING_FIELDS) {
    const val = clean[key];
    if (typeof val === 'string' && val.length > 0) {
      payload[key] = val;
    }
  }

  if (norm.normalizedFullName) payload.normalizedFullName = norm.normalizedFullName;
  if (norm.normalizedEmail) payload.normalizedEmail = norm.normalizedEmail;
  if (norm.normalizedSecondaryEmail) payload.normalizedSecondaryEmail = norm.normalizedSecondaryEmail;
  if (norm.normalizedLinkedinUrl) payload.normalizedLinkedinUrl = norm.normalizedLinkedinUrl;
  if (norm.normalizedPhone) payload.normalizedPhone = norm.normalizedPhone;
  if (norm.normalizedAlternatePhone) payload.normalizedAlternatePhone = norm.normalizedAlternatePhone;

  const overrideReason = params.duplicateOverrideReason
    ? sanitizeText(params.duplicateOverrideReason, SCHEMA_LIMITS.MAX_DUPLICATE_REASON)
    : '';
  if (overrideReason) {
    payload.duplicateOverrideReason = overrideReason;
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'faculty', facultyId), payload);

  const createLogId = generateDocId('log');
  batch.set(doc(db, 'auditLogs', createLogId), {
    id: createLogId,
    organizationId: params.actor.organizationId,
    entityType: 'Faculty',
    entityId: facultyId,
    action: 'CREATE' satisfies AuditAction,
    actorUserId: params.actor.uid,
    timestamp: serverTimestamp(),
    summary: sanitizeText(
      `Created faculty profile ${referenceCode} (${clean.fullName}).`,
      SCHEMA_LIMITS.MAX_AUDIT_SUMMARY
    ),
  });

  if (overrideReason) {
    const overrideLogId = generateDocId('log');
    batch.set(doc(db, 'auditLogs', overrideLogId), {
      id: overrideLogId,
      organizationId: params.actor.organizationId,
      entityType: 'Faculty',
      entityId: facultyId,
      action: 'DUPLICATE_OVERRIDE' satisfies AuditAction,
      actorUserId: params.actor.uid,
      timestamp: serverTimestamp(),
      summary: sanitizeText(
        `Confirmed new profile ${referenceCode} despite duplicate match: ${overrideReason}`,
        SCHEMA_LIMITS.MAX_AUDIT_SUMMARY
      ),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `faculty/${facultyId}`);
  }

  const created = await fetchSingleFaculty(facultyId);
  if (created) return created;

  const nowIso = new Date().toISOString();
  return mapFacultyRecord({ ...payload, createdAt: nowIso, updatedAt: nowIso }, facultyId);
}

export async function updateLiveFacultyProfile(params: {
  actor: UserProfileRecord;
  existing: FacultyRecord;
  input: FacultyFormInput;
  taxonomies: FacultyTaxonomyOption[];
  duplicateOverrideReason?: string;
}): Promise<FacultyRecord> {
  const facultyRef = doc(db, 'faculty', params.existing.id);
  let rawExisting: Record<string, unknown> | null = null;
  try {
    const rawSnap = await getDoc(facultyRef);
    if (!rawSnap.exists()) {
      throw new Error(`Faculty profile ${params.existing.referenceCode} could not be found.`);
    }
    rawExisting = rawSnap.data() as Record<string, unknown>;
  } catch (error) {
    if (error instanceof Error && error.message.includes('could not be found')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, `faculty/${params.existing.id}`);
  }

  const plan = buildFacultyUpdatePlan({
    actor: params.actor,
    existing: params.existing,
    rawExisting,
    input: params.input,
    taxonomies: params.taxonomies,
    duplicateOverrideReason: params.duplicateOverrideReason,
    timestampAdapter: {
      isTimestamp: (value: unknown) => value instanceof Timestamp,
      fromDate: (date: Date) => Timestamp.fromDate(date),
      serverNow: () => serverTimestamp(),
    },
  });

  if (plan.validationError) {
    throw new Error(plan.validationError);
  }

  const updatePayload: Record<string, unknown> = {
    ...plan.setFields,
    updatedAt: serverTimestamp(),
  };
  for (const key of plan.deleteKeys) {
    updatePayload[key] = deleteField();
  }

  const clean = sanitizeFacultyFormInput(params.input);
  const resolvedRef =
    typeof plan.setFields.referenceCode === 'string'
      ? plan.setFields.referenceCode
      : params.existing.referenceCode;
  const overrideReason =
    typeof plan.setFields.duplicateOverrideReason === 'string' && params.duplicateOverrideReason
      ? plan.setFields.duplicateOverrideReason
      : '';

  const batch = writeBatch(db);
  batch.update(facultyRef, updatePayload);

  const logId = generateDocId('log');
  batch.set(doc(db, 'auditLogs', logId), {
    id: logId,
    organizationId: params.actor.organizationId,
    entityType: 'Faculty',
    entityId: params.existing.id,
    action: 'UPDATE' satisfies AuditAction,
    actorUserId: params.actor.uid,
    timestamp: serverTimestamp(),
    summary: sanitizeText(
      `Updated faculty profile ${resolvedRef} (${clean.fullName}).`,
      SCHEMA_LIMITS.MAX_AUDIT_SUMMARY
    ),
  });

  if (overrideReason) {
    const overrideLogId = generateDocId('log');
    batch.set(doc(db, 'auditLogs', overrideLogId), {
      id: overrideLogId,
      organizationId: params.actor.organizationId,
      entityType: 'Faculty',
      entityId: params.existing.id,
      action: 'DUPLICATE_OVERRIDE' satisfies AuditAction,
      actorUserId: params.actor.uid,
      timestamp: serverTimestamp(),
      summary: sanitizeText(
        `Saved updates to ${resolvedRef} despite duplicate match: ${overrideReason}`,
        SCHEMA_LIMITS.MAX_AUDIT_SUMMARY
      ),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `faculty/${params.existing.id}`);
  }

  const refreshed = await fetchSingleFaculty(params.existing.id);
  if (refreshed) return refreshed;
  return {
    ...params.existing,
    ...clean,
    referenceCode: resolvedRef,
    normalizedFullName:
      typeof plan.setFields.normalizedFullName === 'string'
        ? plan.setFields.normalizedFullName
        : undefined,
    normalizedEmail:
      typeof plan.setFields.normalizedEmail === 'string'
        ? plan.setFields.normalizedEmail
        : undefined,
    normalizedSecondaryEmail:
      typeof plan.setFields.normalizedSecondaryEmail === 'string'
        ? plan.setFields.normalizedSecondaryEmail
        : undefined,
    normalizedLinkedinUrl:
      typeof plan.setFields.normalizedLinkedinUrl === 'string'
        ? plan.setFields.normalizedLinkedinUrl
        : undefined,
    normalizedPhone:
      typeof plan.setFields.normalizedPhone === 'string'
        ? plan.setFields.normalizedPhone
        : undefined,
    normalizedAlternatePhone:
      typeof plan.setFields.normalizedAlternatePhone === 'string'
        ? plan.setFields.normalizedAlternatePhone
        : undefined,
    searchTokens: Array.isArray(plan.setFields.searchTokens)
      ? (plan.setFields.searchTokens as string[])
      : params.existing.searchTokens,
    schemaVersion: CURRENT_FACULTY_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
    updatedBy: params.actor.uid,
  };
}

export async function archiveLiveFacultyProfile(params: {
  actor: UserProfileRecord;
  faculty: FacultyRecord;
}): Promise<FacultyRecord> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'faculty', params.faculty.id), {
    status: 'Archived',
    archivedAt: serverTimestamp(),
    archivedBy: params.actor.uid,
    updatedAt: serverTimestamp(),
    updatedBy: params.actor.uid,
  });

  const logId = generateDocId('log');
  batch.set(doc(db, 'auditLogs', logId), {
    id: logId,
    organizationId: params.actor.organizationId,
    entityType: 'Faculty',
    entityId: params.faculty.id,
    action: 'ARCHIVE' satisfies AuditAction,
    actorUserId: params.actor.uid,
    timestamp: serverTimestamp(),
    summary: sanitizeText(
      `Archived faculty profile ${params.faculty.referenceCode} (${params.faculty.fullName}).`,
      SCHEMA_LIMITS.MAX_AUDIT_SUMMARY
    ),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `faculty/${params.faculty.id}`);
  }

  const refreshed = await fetchSingleFaculty(params.faculty.id);
  if (refreshed) return refreshed;
  const nowIso = new Date().toISOString();
  return {
    ...params.faculty,
    status: 'Archived',
    archivedAt: nowIso,
    archivedBy: params.actor.uid,
    updatedAt: nowIso,
    updatedBy: params.actor.uid,
  };
}

export async function restoreLiveFacultyProfile(params: {
  actor: UserProfileRecord;
  faculty: FacultyRecord;
}): Promise<FacultyRecord> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'faculty', params.faculty.id), {
    status: 'Active',
    archivedAt: deleteField(),
    archivedBy: deleteField(),
    updatedAt: serverTimestamp(),
    updatedBy: params.actor.uid,
  });

  const logId = generateDocId('log');
  batch.set(doc(db, 'auditLogs', logId), {
    id: logId,
    organizationId: params.actor.organizationId,
    entityType: 'Faculty',
    entityId: params.faculty.id,
    action: 'RESTORE' satisfies AuditAction,
    actorUserId: params.actor.uid,
    timestamp: serverTimestamp(),
    summary: sanitizeText(
      `Restored faculty profile ${params.faculty.referenceCode} (${params.faculty.fullName}) to Active.`,
      SCHEMA_LIMITS.MAX_AUDIT_SUMMARY
    ),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `faculty/${params.faculty.id}`);
  }

  const refreshed = await fetchSingleFaculty(params.faculty.id);
  if (refreshed) return refreshed;
  const nowIso = new Date().toISOString();
  return {
    ...params.faculty,
    status: 'Active',
    archivedAt: undefined,
    archivedBy: undefined,
    updatedAt: nowIso,
    updatedBy: params.actor.uid,
  };
}

export async function fetchFacultyAuditLogs(
  organizationId: string,
  facultyId: string
): Promise<AuditLogEntry[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'auditLogs'),
        where('organizationId', '==', organizationId),
        where('entityType', '==', 'Faculty'),
        where('entityId', '==', facultyId),
        limit(50)
      )
    );
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: String(data.id ?? d.id),
          organizationId: String(data.organizationId ?? organizationId),
          entityType: String(data.entityType ?? 'Faculty'),
          entityId: String(data.entityId ?? facultyId),
          action: (data.action as AuditAction) ?? 'UPDATE',
          actorUserId: String(data.actorUserId ?? ''),
          timestamp: tsToIso(data.timestamp),
          summary: String(data.summary ?? ''),
        };
      })
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'auditLogs');
  }
}

export async function createFacultyTaxonomyOption(params: {
  actor: UserProfileRecord;
  category: FacultyTaxonomyCategory;
  label: string;
  code?: string;
  description?: string;
  aliases?: string[];
  parentOptionIds?: string[];
  sortOrder?: number;
}): Promise<FacultyTaxonomyOption> {
  const optionId = generateDocId('tax');
  const cleanLabel = sanitizeText(params.label, SCHEMA_LIMITS.MAX_FACULTY_TAXONOMY_LABEL);
  const cleanCode = params.code ? sanitizeText(params.code, SCHEMA_LIMITS.MAX_MASTER_CODE) : '';
  const cleanDesc = params.description
    ? sanitizeText(params.description, SCHEMA_LIMITS.MAX_FACULTY_TAXONOMY_DESC)
    : '';
  const cleanAliases = normalizeAliasList(params.aliases ?? []);
  const cleanParents = Array.from(new Set((params.parentOptionIds ?? []).filter(Boolean))).slice(0, 15);
  const normalizedLabel = normalizeMasterKey(cleanLabel);
  const sortOrder = params.sortOrder ?? 100;

  const lockId = buildMasterLockId(
    params.actor.organizationId,
    'taxonomy',
    params.category,
    normalizedLabel
  );
  const lockRef = doc(db, 'masterDataLocks', lockId);
  const optionRef = doc(db, 'facultyTaxonomies', optionId);
  const logId = generateDocId('log');
  const logRef = doc(db, 'auditLogs', logId);

  const payload: Record<string, unknown> = {
    id: optionId,
    organizationId: params.actor.organizationId,
    category: params.category,
    label: cleanLabel,
    normalizedLabel,
    sortOrder,
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: params.actor.uid,
    updatedBy: params.actor.uid,
  };
  if (cleanCode) payload.code = cleanCode;
  if (cleanDesc) payload.description = cleanDesc;
  if (cleanAliases.length > 0) payload.aliases = cleanAliases;
  if (cleanParents.length > 0) payload.parentOptionIds = cleanParents;

  try {
    await runTransaction(db, async (tx) => {
      const lockSnap = await tx.get(lockRef);
      if (lockSnap.exists()) {
        const lockData = lockSnap.data() as Record<string, unknown>;
        if (lockData.active === true) {
          throw new Error(`"${cleanLabel}" already exists in this category.`);
        }
      }

      tx.set(lockRef, {
        id: lockId,
        organizationId: params.actor.organizationId,
        domain: 'taxonomy',
        scopeKey: params.category,
        normalizedKey: normalizedLabel,
        ownerDocId: optionId,
        active: true,
        updatedAt: serverTimestamp(),
        updatedBy: params.actor.uid,
      });

      tx.set(optionRef, payload);

      tx.set(logRef, {
        id: logId,
        organizationId: params.actor.organizationId,
        entityType: 'FacultyTaxonomy',
        entityId: optionId,
        action: 'CREATE' satisfies AuditAction,
        actorUserId: params.actor.uid,
        timestamp: serverTimestamp(),
        summary: sanitizeText(
          `Created ${params.category} option "${cleanLabel}".`,
          SCHEMA_LIMITS.MAX_AUDIT_SUMMARY
        ),
        updatedSummary: sanitizeText(
          `label: ${cleanLabel}${cleanCode ? ` · code: ${cleanCode}` : ''}`,
          SCHEMA_LIMITS.MAX_AUDIT_DIFF
        ),
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('already exists')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `facultyTaxonomies/${optionId}`);
  }

  const nowIso = new Date().toISOString();
  return {
    id: optionId,
    organizationId: params.actor.organizationId,
    category: params.category,
    label: cleanLabel,
    code: cleanCode || undefined,
    description: cleanDesc || undefined,
    aliases: cleanAliases.length > 0 ? cleanAliases : undefined,
    parentOptionIds: cleanParents.length > 0 ? cleanParents : undefined,
    normalizedLabel,
    sortOrder,
    active: true,
    createdAt: nowIso,
    updatedAt: nowIso,
    createdBy: params.actor.uid,
    updatedBy: params.actor.uid,
  };
}

export async function updateFacultyTaxonomyOption(params: {
  actor: UserProfileRecord;
  existing: FacultyTaxonomyOption;
  label: string;
  code?: string;
  description?: string;
  aliases?: string[];
  parentOptionIds?: string[];
  active: boolean;
  sortOrder?: number;
}): Promise<FacultyTaxonomyOption> {
  const cleanLabel = sanitizeText(params.label, SCHEMA_LIMITS.MAX_FACULTY_TAXONOMY_LABEL);
  const cleanCode = params.code ? sanitizeText(params.code, SCHEMA_LIMITS.MAX_MASTER_CODE) : '';
  const cleanDesc = params.description
    ? sanitizeText(params.description, SCHEMA_LIMITS.MAX_FACULTY_TAXONOMY_DESC)
    : '';
  const cleanAliases = normalizeAliasList(params.aliases ?? params.existing.aliases ?? []);
  const cleanParents = Array.from(
    new Set((params.parentOptionIds ?? params.existing.parentOptionIds ?? []).filter(Boolean))
  ).slice(0, 15);
  const normalizedLabel = normalizeMasterKey(cleanLabel);
  const prevNormLabel = params.existing.normalizedLabel || normalizeMasterKey(params.existing.label);
  const sortOrder = params.sortOrder ?? params.existing.sortOrder;

  const updatePayload: Record<string, unknown> = {
    label: cleanLabel,
    normalizedLabel,
    sortOrder,
    active: params.active,
    updatedAt: serverTimestamp(),
    updatedBy: params.actor.uid,
  };
  if (cleanCode) updatePayload.code = cleanCode;
  else if (params.existing.code) updatePayload.code = deleteField();

  if (cleanDesc) updatePayload.description = cleanDesc;
  else if (params.existing.description) updatePayload.description = deleteField();

  if (cleanAliases.length > 0) updatePayload.aliases = cleanAliases;
  else if (params.existing.aliases && params.existing.aliases.length > 0) updatePayload.aliases = deleteField();

  if (cleanParents.length > 0) updatePayload.parentOptionIds = cleanParents;
  else if (params.existing.parentOptionIds && params.existing.parentOptionIds.length > 0) {
    updatePayload.parentOptionIds = deleteField();
  }

  if (!params.active && params.existing.active) {
    updatePayload.archivedAt = serverTimestamp();
    updatePayload.archivedBy = params.actor.uid;
  } else if (params.active && !params.existing.active) {
    updatePayload.archivedAt = deleteField();
    updatePayload.archivedBy = deleteField();
  }

  const prevLockId = buildMasterLockId(
    params.actor.organizationId,
    'taxonomy',
    params.existing.category,
    prevNormLabel
  );
  const nextLockId = buildMasterLockId(
    params.actor.organizationId,
    'taxonomy',
    params.existing.category,
    normalizedLabel
  );
  const prevLockRef = doc(db, 'masterDataLocks', prevLockId);
  const nextLockRef = doc(db, 'masterDataLocks', nextLockId);
  const optionRef = doc(db, 'facultyTaxonomies', params.existing.id);
  const logId = generateDocId('log');
  const logRef = doc(db, 'auditLogs', logId);

  const statusChanged = params.active !== params.existing.active;
  const action: AuditAction = statusChanged
    ? params.active
      ? 'RESTORE'
      : 'ARCHIVE'
    : 'UPDATE';

  const diff = formatAuditSummaryDiff(
    {
      label: params.existing.label,
      code: params.existing.code ?? '',
      active: params.existing.active,
    },
    {
      label: cleanLabel,
      code: cleanCode,
      active: params.active,
    }
  );

  try {
    await runTransaction(db, async (tx) => {
      const nextLockSnap = await tx.get(nextLockRef);
      const prevLockSnap = prevLockId !== nextLockId ? await tx.get(prevLockRef) : null;

      if (nextLockSnap.exists()) {
        const lockData = nextLockSnap.data() as Record<string, unknown>;
        if (lockData.active === true && lockData.ownerDocId !== params.existing.id) {
          throw new Error(`"${cleanLabel}" already exists in this category.`);
        }
      }

      if (
        prevLockSnap &&
        prevLockSnap.exists() &&
        (prevLockSnap.data() as Record<string, unknown>).ownerDocId === params.existing.id
      ) {
        tx.update(prevLockRef, {
          active: false,
          updatedAt: serverTimestamp(),
          updatedBy: params.actor.uid,
        });
      }

      tx.set(nextLockRef, {
        id: nextLockId,
        organizationId: params.actor.organizationId,
        domain: 'taxonomy',
        scopeKey: params.existing.category,
        normalizedKey: normalizedLabel,
        ownerDocId: params.existing.id,
        active: true,
        updatedAt: serverTimestamp(),
        updatedBy: params.actor.uid,
      });

      tx.update(optionRef, updatePayload);

      tx.set(logRef, {
        id: logId,
        organizationId: params.actor.organizationId,
        entityType: 'FacultyTaxonomy',
        entityId: params.existing.id,
        action,
        actorUserId: params.actor.uid,
        timestamp: serverTimestamp(),
        summary: sanitizeText(
          `${action === 'ARCHIVE' ? 'Archived' : action === 'RESTORE' ? 'Restored' : 'Updated'} ${params.existing.category} option "${cleanLabel}".`,
          SCHEMA_LIMITS.MAX_AUDIT_SUMMARY
        ),
        previousSummary: diff.previousSummary,
        updatedSummary: diff.updatedSummary,
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('already exists')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `facultyTaxonomies/${params.existing.id}`);
  }

  const nowIso = new Date().toISOString();
  return {
    ...params.existing,
    label: cleanLabel,
    code: cleanCode || undefined,
    description: cleanDesc || undefined,
    aliases: cleanAliases.length > 0 ? cleanAliases : undefined,
    parentOptionIds: cleanParents.length > 0 ? cleanParents : undefined,
    normalizedLabel,
    sortOrder,
    active: params.active,
    archivedAt: !params.active ? (params.existing.archivedAt ?? nowIso) : undefined,
    archivedBy: !params.active ? (params.existing.archivedBy ?? params.actor.uid) : undefined,
    updatedAt: nowIso,
    updatedBy: params.actor.uid,
  };
}

/**
 * Explicit Administrator opt-in helper to populate starter taxonomy suggestions
 * into an empty organization. Never invoked automatically.
 */
export async function seedStarterFacultyTaxonomies(params: {
  actor: UserProfileRecord;
  existingTaxonomies: FacultyTaxonomyOption[];
}): Promise<FacultyTaxonomyOption[]> {
  const existingKeys = new Set(
    params.existingTaxonomies.map((t) => `${t.category}::${normalizeMasterKey(t.label)}`)
  );

  const toCreate = STARTER_TAXONOMY_SUGGESTIONS.filter(
    (s) => !existingKeys.has(`${s.category}::${normalizeMasterKey(s.label)}`)
  );

  if (toCreate.length === 0) return [];

  const batch = writeBatch(db);
  const nowIso = new Date().toISOString();
  const created: FacultyTaxonomyOption[] = [];

  for (const item of toCreate) {
    const docId = `${params.actor.organizationId}_${item.id}`.replace(/[^a-zA-Z0-9_-]/g, '_');
    const normalizedLabel = normalizeMasterKey(item.label);
    const parentIds = item.parentOptionIds?.map((pid) =>
      `${params.actor.organizationId}_${pid}`.replace(/[^a-zA-Z0-9_-]/g, '_')
    );

    const payload: Record<string, unknown> = {
      id: docId,
      organizationId: params.actor.organizationId,
      category: item.category,
      label: item.label,
      normalizedLabel,
      sortOrder: item.sortOrder,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: params.actor.uid,
      updatedBy: params.actor.uid,
    };
    if (item.code) payload.code = item.code;
    if (item.aliases && item.aliases.length > 0) payload.aliases = item.aliases;
    if (parentIds && parentIds.length > 0) payload.parentOptionIds = parentIds;

    batch.set(doc(db, 'facultyTaxonomies', docId), payload);

    const lockId = buildMasterLockId(
      params.actor.organizationId,
      'taxonomy',
      item.category,
      normalizedLabel
    );
    batch.set(doc(db, 'masterDataLocks', lockId), {
      id: lockId,
      organizationId: params.actor.organizationId,
      domain: 'taxonomy',
      scopeKey: item.category,
      normalizedKey: normalizedLabel,
      ownerDocId: docId,
      active: true,
      updatedAt: serverTimestamp(),
      updatedBy: params.actor.uid,
    });

    created.push({
      id: docId,
      organizationId: params.actor.organizationId,
      category: item.category,
      label: item.label,
      code: item.code,
      aliases: item.aliases,
      parentOptionIds: parentIds,
      normalizedLabel,
      sortOrder: item.sortOrder,
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: params.actor.uid,
      updatedBy: params.actor.uid,
    });
  }

  const logId = generateDocId('log');
  batch.set(doc(db, 'auditLogs', logId), {
    id: logId,
    organizationId: params.actor.organizationId,
    entityType: 'FacultyTaxonomy',
    entityId: params.actor.organizationId,
    action: 'STARTER_CONFIG' satisfies AuditAction,
    actorUserId: params.actor.uid,
    timestamp: serverTimestamp(),
    summary: sanitizeText(
      `Loaded ${created.length} illustrative starter faculty classification options.`,
      SCHEMA_LIMITS.MAX_AUDIT_SUMMARY
    ),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'facultyTaxonomies');
  }

  return created;
}
