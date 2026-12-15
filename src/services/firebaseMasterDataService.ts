import {
  collection,
  deleteField,
  doc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  AuditAction,
  AuditLogEntry,
  EngagementMasterCategory,
  FacultyTaxonomyOption,
  FinanceConfigCategory,
  MasterCohortRecord,
  MasterDataDataset,
  MasterEngagementOption,
  MasterEntityRecord,
  MasterFinanceConfigRecord,
  MasterLocationRecord,
  MasterLocationType,
  MasterProgramRecord,
  MasterTermRecord,
  MasterWorkflowStatusRecord,
  PaymentRuleType,
  PaymentTriggerEvent,
  UserProfileRecord,
  WorkflowColorToken,
  WorkflowStatusGroup,
} from '../types/engageos';
import {
  STARTER_ENGAGEMENT_OPTIONS,
  STARTER_FINANCE_CONFIGS,
  STARTER_WORKFLOW_STATUSES,
} from '../data/masterDataCatalog';
import { SCHEMA_LIMITS, sanitizeText } from './rbacService';
import {
  buildMasterLockId,
  formatAuditSummaryDiff,
  generateMasterDocId,
  normalizeAliasList,
  normalizeMasterKey,
} from './masterDataService';
import { seedStarterFacultyTaxonomies } from './firebaseFacultyService';

function tsToIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function optStr(data: Record<string, unknown>, key: string): string | undefined {
  const val = data[key];
  return typeof val === 'string' && val.length > 0 ? val : undefined;
}

function mapEntity(data: Record<string, unknown>, fallbackId: string): MasterEntityRecord {
  return {
    id: String(data.id ?? fallbackId),
    organizationId: String(data.organizationId ?? ''),
    name: String(data.name ?? ''),
    code: optStr(data, 'code'),
    description: optStr(data, 'description'),
    country: optStr(data, 'country'),
    defaultCurrency: optStr(data, 'defaultCurrency'),
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 100,
    aliases: Array.isArray(data.aliases) ? data.aliases.map(String) : undefined,
    normalizedName: optStr(data, 'normalizedName'),
    active: typeof data.active === 'boolean' ? data.active : true,
    archivedAt: data.archivedAt ? tsToIso(data.archivedAt) : undefined,
    archivedBy: optStr(data, 'archivedBy'),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
    createdBy: String(data.createdBy ?? ''),
    updatedBy: String(data.updatedBy ?? ''),
  };
}

function mapProgram(data: Record<string, unknown>, fallbackId: string): MasterProgramRecord {
  return {
    id: String(data.id ?? fallbackId),
    organizationId: String(data.organizationId ?? ''),
    name: String(data.name ?? ''),
    code: optStr(data, 'code'),
    entityIds: Array.isArray(data.entityIds) ? data.entityIds.map(String) : [],
    primaryEntityId: optStr(data, 'primaryEntityId'),
    description: optStr(data, 'description'),
    startDate: optStr(data, 'startDate'),
    endDate: optStr(data, 'endDate'),
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 100,
    aliases: Array.isArray(data.aliases) ? data.aliases.map(String) : undefined,
    normalizedName: optStr(data, 'normalizedName'),
    active: typeof data.active === 'boolean' ? data.active : true,
    archivedAt: data.archivedAt ? tsToIso(data.archivedAt) : undefined,
    archivedBy: optStr(data, 'archivedBy'),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
    createdBy: String(data.createdBy ?? ''),
    updatedBy: String(data.updatedBy ?? ''),
  };
}

function mapCohort(data: Record<string, unknown>, fallbackId: string): MasterCohortRecord {
  return {
    id: String(data.id ?? fallbackId),
    organizationId: String(data.organizationId ?? ''),
    name: String(data.name ?? ''),
    code: optStr(data, 'code'),
    programId: optStr(data, 'programId'),
    entityId: optStr(data, 'entityId'),
    locationId: optStr(data, 'locationId'),
    locationLabel: optStr(data, 'locationLabel'),
    startDate: optStr(data, 'startDate'),
    endDate: optStr(data, 'endDate'),
    description: optStr(data, 'description'),
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 100,
    aliases: Array.isArray(data.aliases) ? data.aliases.map(String) : undefined,
    normalizedName: optStr(data, 'normalizedName'),
    active: typeof data.active === 'boolean' ? data.active : true,
    archivedAt: data.archivedAt ? tsToIso(data.archivedAt) : undefined,
    archivedBy: optStr(data, 'archivedBy'),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
    createdBy: String(data.createdBy ?? ''),
    updatedBy: String(data.updatedBy ?? ''),
  };
}

function mapTerm(data: Record<string, unknown>, fallbackId: string): MasterTermRecord {
  return {
    id: String(data.id ?? fallbackId),
    organizationId: String(data.organizationId ?? ''),
    name: String(data.name ?? ''),
    code: optStr(data, 'code'),
    cohortIds: Array.isArray(data.cohortIds) ? data.cohortIds.map(String) : [],
    primaryCohortId: optStr(data, 'primaryCohortId'),
    locationId: optStr(data, 'locationId'),
    locationLabel: optStr(data, 'locationLabel'),
    startDate: optStr(data, 'startDate'),
    endDate: optStr(data, 'endDate'),
    description: optStr(data, 'description'),
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 100,
    aliases: Array.isArray(data.aliases) ? data.aliases.map(String) : undefined,
    normalizedName: optStr(data, 'normalizedName'),
    active: typeof data.active === 'boolean' ? data.active : true,
    archivedAt: data.archivedAt ? tsToIso(data.archivedAt) : undefined,
    archivedBy: optStr(data, 'archivedBy'),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
    createdBy: String(data.createdBy ?? ''),
    updatedBy: String(data.updatedBy ?? ''),
  };
}

function mapEngagementOption(
  data: Record<string, unknown>,
  fallbackId: string
): MasterEngagementOption {
  return {
    id: String(data.id ?? fallbackId),
    organizationId: String(data.organizationId ?? ''),
    category: (data.category as EngagementMasterCategory) ?? 'engagementCategory',
    label: String(data.label ?? ''),
    code: optStr(data, 'code'),
    description: optStr(data, 'description'),
    country: optStr(data, 'country'),
    systemCode: optStr(data, 'systemCode'),
    isSystem: data.isSystem === true,
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 100,
    aliases: Array.isArray(data.aliases) ? data.aliases.map(String) : undefined,
    normalizedLabel: optStr(data, 'normalizedLabel'),
    active: typeof data.active === 'boolean' ? data.active : true,
    archivedAt: data.archivedAt ? tsToIso(data.archivedAt) : undefined,
    archivedBy: optStr(data, 'archivedBy'),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
    createdBy: String(data.createdBy ?? ''),
    updatedBy: String(data.updatedBy ?? ''),
  };
}

function mapLocation(data: Record<string, unknown>, fallbackId: string): MasterLocationRecord {
  return {
    id: String(data.id ?? fallbackId),
    organizationId: String(data.organizationId ?? ''),
    name: String(data.name ?? ''),
    code: optStr(data, 'code'),
    country: String(data.country ?? ''),
    countryCode: String(data.countryCode ?? ''),
    state: optStr(data, 'state'),
    city: optStr(data, 'city'),
    address: optStr(data, 'address'),
    timeZone: String(data.timeZone ?? 'UTC'),
    locationType: (data.locationType as MasterLocationType) || undefined,
    description: optStr(data, 'description'),
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 100,
    aliases: Array.isArray(data.aliases) ? data.aliases.map(String) : undefined,
    normalizedName: optStr(data, 'normalizedName'),
    active: typeof data.active === 'boolean' ? data.active : true,
    archivedAt: data.archivedAt ? tsToIso(data.archivedAt) : undefined,
    archivedBy: optStr(data, 'archivedBy'),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
    createdBy: String(data.createdBy ?? ''),
    updatedBy: String(data.updatedBy ?? ''),
  };
}

function mapFinanceConfig(
  data: Record<string, unknown>,
  fallbackId: string
): MasterFinanceConfigRecord {
  return {
    id: String(data.id ?? fallbackId),
    organizationId: String(data.organizationId ?? ''),
    category: (data.category as FinanceConfigCategory) ?? 'currency',
    label: String(data.label ?? ''),
    code: optStr(data, 'code'),
    description: optStr(data, 'description'),
    symbol: optStr(data, 'symbol'),
    decimalPlaces: typeof data.decimalPlaces === 'number' ? data.decimalPlaces : undefined,
    operatingRegion: optStr(data, 'operatingRegion'),
    isDefault: typeof data.isDefault === 'boolean' ? data.isDefault : undefined,
    systemRuleType: (data.systemRuleType as PaymentRuleType) || undefined,
    daysOffset: typeof data.daysOffset === 'number' ? data.daysOffset : undefined,
    triggerEvent: (data.triggerEvent as PaymentTriggerEvent) || undefined,
    entityId: optStr(data, 'entityId'),
    defaultCurrencyCode: optStr(data, 'defaultCurrencyCode'),
    defaultPaymentTermId: optStr(data, 'defaultPaymentTermId'),
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 100,
    aliases: Array.isArray(data.aliases) ? data.aliases.map(String) : undefined,
    normalizedKey: optStr(data, 'normalizedKey'),
    active: typeof data.active === 'boolean' ? data.active : true,
    archivedAt: data.archivedAt ? tsToIso(data.archivedAt) : undefined,
    archivedBy: optStr(data, 'archivedBy'),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
    createdBy: String(data.createdBy ?? ''),
    updatedBy: String(data.updatedBy ?? ''),
  };
}

function mapWorkflowStatus(
  data: Record<string, unknown>,
  fallbackId: string
): MasterWorkflowStatusRecord {
  return {
    id: String(data.id ?? fallbackId),
    organizationId: String(data.organizationId ?? ''),
    group: (data.group as WorkflowStatusGroup) ?? 'engagementStatus',
    systemCode: String(data.systemCode ?? ''),
    label: String(data.label ?? ''),
    description: optStr(data, 'description'),
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 100,
    colorToken: (data.colorToken as WorkflowColorToken) ?? 'neutral',
    isSystem: data.isSystem === true,
    isTerminal: data.isTerminal === true,
    aliases: Array.isArray(data.aliases) ? data.aliases.map(String) : undefined,
    normalizedLabel: optStr(data, 'normalizedLabel'),
    active: typeof data.active === 'boolean' ? data.active : true,
    archivedAt: data.archivedAt ? tsToIso(data.archivedAt) : undefined,
    archivedBy: optStr(data, 'archivedBy'),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
    createdBy: String(data.createdBy ?? ''),
    updatedBy: String(data.updatedBy ?? ''),
  };
}

async function fetchCollectionByOrg<T>(
  collectionName: string,
  organizationId: string,
  mapper: (data: Record<string, unknown>, id: string) => T
): Promise<T[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, collectionName),
        where('organizationId', '==', organizationId),
        limit(500)
      )
    );
    return snap.docs.map((d) => mapper(d.data() as Record<string, unknown>, d.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

export async function fetchLiveMasterDataDataset(
  organizationId: string
): Promise<MasterDataDataset> {
  const [
    entities,
    programs,
    cohorts,
    terms,
    engagementOptions,
    locations,
    financeConfigs,
    workflowStatuses,
  ] = await Promise.all([
    fetchCollectionByOrg('entities', organizationId, mapEntity),
    fetchCollectionByOrg('programs', organizationId, mapProgram),
    fetchCollectionByOrg('cohorts', organizationId, mapCohort),
    fetchCollectionByOrg('terms', organizationId, mapTerm),
    fetchCollectionByOrg('masterEngagementOptions', organizationId, mapEngagementOption),
    fetchCollectionByOrg('masterLocations', organizationId, mapLocation),
    fetchCollectionByOrg('masterFinanceConfigs', organizationId, mapFinanceConfig),
    fetchCollectionByOrg('masterWorkflowStatuses', organizationId, mapWorkflowStatus),
  ]);

  return {
    entities,
    programs,
    cohorts,
    terms,
    engagementOptions,
    locations,
    financeConfigs,
    workflowStatuses,
  };
}

const MASTER_AUDIT_ENTITY_TYPES = new Set([
  'MasterEntity',
  'MasterProgram',
  'MasterCohort',
  'MasterTerm',
  'FacultyTaxonomy',
  'MasterEngagementOption',
  'MasterLocation',
  'MasterFinanceConfig',
  'MasterWorkflowStatus',
  'MasterDataStarter',
]);

export async function fetchMasterDataAuditLogs(
  organizationId: string
): Promise<AuditLogEntry[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'auditLogs'),
        where('organizationId', '==', organizationId),
        limit(150)
      )
    );
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: String(data.id ?? d.id),
          organizationId: String(data.organizationId ?? organizationId),
          entityType: String(data.entityType ?? ''),
          entityId: String(data.entityId ?? ''),
          action: (data.action as AuditAction) ?? 'UPDATE',
          actorUserId: String(data.actorUserId ?? ''),
          timestamp: tsToIso(data.timestamp),
          summary: String(data.summary ?? ''),
          previousSummary: optStr(data, 'previousSummary'),
          updatedSummary: optStr(data, 'updatedSummary'),
        };
      })
      .filter((entry) => MASTER_AUDIT_ENTITY_TYPES.has(entry.entityType))
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'auditLogs');
  }
}

async function runLockedMasterWrite<T>(params: {
  actor: UserProfileRecord;
  collectionName: string;
  docId: string;
  isCreate: boolean;
  domain: string;
  scopeKey: string;
  normalizedKey: string;
  prevNormalizedKey?: string;
  conflictLabel: string;
  payload: Record<string, unknown>;
  auditEntityType: string;
  auditAction: AuditAction;
  auditSummary: string;
  previousSummary?: string;
  updatedSummary?: string;
  buildReturn: () => T;
}): Promise<T> {
  const nextLockId = buildMasterLockId(
    params.actor.organizationId,
    params.domain,
    params.scopeKey,
    params.normalizedKey
  );
  const prevLockId = params.prevNormalizedKey
    ? buildMasterLockId(
        params.actor.organizationId,
        params.domain,
        params.scopeKey,
        params.prevNormalizedKey
      )
    : nextLockId;

  const nextLockRef = doc(db, 'masterDataLocks', nextLockId);
  const prevLockRef = doc(db, 'masterDataLocks', prevLockId);
  const docRef = doc(db, params.collectionName, params.docId);
  const logId = generateMasterDocId('log');
  const logRef = doc(db, 'auditLogs', logId);

  try {
    await runTransaction(db, async (tx) => {
      const nextLockSnap = await tx.get(nextLockRef);
      const prevLockSnap =
        !params.isCreate && prevLockId !== nextLockId ? await tx.get(prevLockRef) : null;

      if (nextLockSnap.exists()) {
        const lockData = nextLockSnap.data() as Record<string, unknown>;
        if (lockData.active === true && lockData.ownerDocId !== params.docId) {
          throw new Error(`"${params.conflictLabel}" already exists in this category.`);
        }
      }

      if (
        prevLockSnap &&
        prevLockSnap.exists() &&
        (prevLockSnap.data() as Record<string, unknown>).ownerDocId === params.docId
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
        domain: params.domain,
        scopeKey: params.scopeKey,
        normalizedKey: params.normalizedKey,
        ownerDocId: params.docId,
        active: true,
        updatedAt: serverTimestamp(),
        updatedBy: params.actor.uid,
      });

      if (params.isCreate) {
        tx.set(docRef, params.payload);
      } else {
        tx.update(docRef, params.payload);
      }

      const logPayload: Record<string, unknown> = {
        id: logId,
        organizationId: params.actor.organizationId,
        entityType: params.auditEntityType,
        entityId: params.docId,
        action: params.auditAction,
        actorUserId: params.actor.uid,
        timestamp: serverTimestamp(),
        summary: sanitizeText(params.auditSummary, SCHEMA_LIMITS.MAX_AUDIT_SUMMARY),
      };
      if (params.previousSummary) {
        logPayload.previousSummary = sanitizeText(params.previousSummary, SCHEMA_LIMITS.MAX_AUDIT_DIFF);
      }
      if (params.updatedSummary) {
        logPayload.updatedSummary = sanitizeText(params.updatedSummary, SCHEMA_LIMITS.MAX_AUDIT_DIFF);
      }
      tx.set(logRef, logPayload);
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('already exists')) {
      throw error;
    }
    handleFirestoreError(
      error,
      params.isCreate ? OperationType.CREATE : OperationType.UPDATE,
      `${params.collectionName}/${params.docId}`
    );
  }

  return params.buildReturn();
}

function setOrDeleteOpt(
  payload: Record<string, unknown>,
  key: string,
  nextVal: string | undefined,
  prevVal: string | undefined,
  maxLen: number
): string | undefined {
  const cleaned = nextVal ? sanitizeText(nextVal, maxLen) : '';
  if (cleaned) {
    payload[key] = cleaned;
    return cleaned;
  }
  if (prevVal) payload[key] = deleteField();
  return undefined;
}

export async function saveLiveEntity(params: {
  actor: UserProfileRecord;
  existing?: MasterEntityRecord;
  input: {
    name: string;
    code?: string;
    description?: string;
    country?: string;
    defaultCurrency?: string;
    sortOrder?: number;
    aliases?: string[];
    active: boolean;
  };
}): Promise<MasterEntityRecord> {
  const isCreate = !params.existing;
  const docId = params.existing?.id ?? generateMasterDocId('ent');
  const cleanName = sanitizeText(params.input.name, SCHEMA_LIMITS.MAX_MASTER_NAME);
  const normalizedName = normalizeMasterKey(cleanName);
  const cleanAliases = normalizeAliasList(params.input.aliases ?? []);
  const sortOrder = params.input.sortOrder ?? params.existing?.sortOrder ?? 100;
  const nowIso = new Date().toISOString();

  const payload: Record<string, unknown> = isCreate
    ? {
        id: docId,
        organizationId: params.actor.organizationId,
        name: cleanName,
        normalizedName,
        sortOrder,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: params.actor.uid,
        updatedBy: params.actor.uid,
      }
    : {
        name: cleanName,
        normalizedName,
        sortOrder,
        active: params.input.active,
        updatedAt: serverTimestamp(),
        updatedBy: params.actor.uid,
      };

  const cleanCode = setOrDeleteOpt(payload, 'code', params.input.code, params.existing?.code, SCHEMA_LIMITS.MAX_MASTER_CODE);
  const cleanDesc = setOrDeleteOpt(payload, 'description', params.input.description, params.existing?.description, SCHEMA_LIMITS.MAX_MASTER_DESC);
  const cleanCountry = setOrDeleteOpt(payload, 'country', params.input.country, params.existing?.country, 120);
  const cleanCurrency = setOrDeleteOpt(payload, 'defaultCurrency', params.input.defaultCurrency?.toUpperCase(), params.existing?.defaultCurrency, 12);

  if (cleanAliases.length > 0) payload.aliases = cleanAliases;
  else if (!isCreate && params.existing?.aliases?.length) payload.aliases = deleteField();

  if (!isCreate && params.existing) {
    if (!params.input.active && params.existing.active) {
      payload.archivedAt = serverTimestamp();
      payload.archivedBy = params.actor.uid;
    } else if (params.input.active && !params.existing.active) {
      payload.archivedAt = deleteField();
      payload.archivedBy = deleteField();
    }
  }

  const action: AuditAction = isCreate
    ? 'CREATE'
    : params.input.active !== params.existing?.active
      ? params.input.active
        ? 'RESTORE'
        : 'ARCHIVE'
      : 'UPDATE';

  const diff = params.existing
    ? formatAuditSummaryDiff(
        { name: params.existing.name, code: params.existing.code ?? '', active: params.existing.active },
        { name: cleanName, code: cleanCode ?? '', active: params.input.active }
      )
    : { previousSummary: undefined, updatedSummary: `name: ${cleanName}` };

  return runLockedMasterWrite({
    actor: params.actor,
    collectionName: 'entities',
    docId,
    isCreate,
    domain: 'entity',
    scopeKey: 'org',
    normalizedKey: normalizedName,
    prevNormalizedKey: params.existing?.normalizedName || (params.existing ? normalizeMasterKey(params.existing.name) : undefined),
    conflictLabel: cleanName,
    payload,
    auditEntityType: 'MasterEntity',
    auditAction: action,
    auditSummary: `${action === 'CREATE' ? 'Created' : action === 'ARCHIVE' ? 'Archived' : action === 'RESTORE' ? 'Restored' : 'Updated'} Entity "${cleanName}".`,
    previousSummary: diff.previousSummary,
    updatedSummary: diff.updatedSummary,
    buildReturn: () => ({
      id: docId,
      organizationId: params.actor.organizationId,
      name: cleanName,
      code: cleanCode,
      description: cleanDesc,
      country: cleanCountry,
      defaultCurrency: cleanCurrency,
      sortOrder,
      aliases: cleanAliases.length ? cleanAliases : undefined,
      normalizedName,
      active: isCreate ? true : params.input.active,
      archivedAt: !isCreate && !params.input.active ? (params.existing?.archivedAt ?? nowIso) : undefined,
      archivedBy: !isCreate && !params.input.active ? (params.existing?.archivedBy ?? params.actor.uid) : undefined,
      createdAt: params.existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      createdBy: params.existing?.createdBy ?? params.actor.uid,
      updatedBy: params.actor.uid,
    }),
  });
}

export async function saveLiveProgram(params: {
  actor: UserProfileRecord;
  existing?: MasterProgramRecord;
  input: {
    name: string;
    code?: string;
    entityIds: string[];
    primaryEntityId?: string;
    description?: string;
    startDate?: string;
    endDate?: string;
    sortOrder?: number;
    aliases?: string[];
    active: boolean;
  };
}): Promise<MasterProgramRecord> {
  const isCreate = !params.existing;
  const docId = params.existing?.id ?? generateMasterDocId('prg');
  const cleanName = sanitizeText(params.input.name, SCHEMA_LIMITS.MAX_MASTER_NAME);
  const normalizedName = normalizeMasterKey(cleanName);
  const cleanEntityIds = Array.from(new Set(params.input.entityIds.filter(Boolean))).slice(0, 20);
  const cleanPrimaryEntityId =
    params.input.primaryEntityId && cleanEntityIds.includes(params.input.primaryEntityId)
      ? params.input.primaryEntityId
      : cleanEntityIds[0];
  const cleanAliases = normalizeAliasList(params.input.aliases ?? []);
  const sortOrder = params.input.sortOrder ?? params.existing?.sortOrder ?? 100;
  const nowIso = new Date().toISOString();

  const payload: Record<string, unknown> = isCreate
    ? {
        id: docId,
        organizationId: params.actor.organizationId,
        name: cleanName,
        entityIds: cleanEntityIds,
        normalizedName,
        sortOrder,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: params.actor.uid,
        updatedBy: params.actor.uid,
      }
    : {
        name: cleanName,
        entityIds: cleanEntityIds,
        normalizedName,
        sortOrder,
        active: params.input.active,
        updatedAt: serverTimestamp(),
        updatedBy: params.actor.uid,
      };

  const cleanCode = setOrDeleteOpt(payload, 'code', params.input.code, params.existing?.code, SCHEMA_LIMITS.MAX_MASTER_CODE);
  const primaryId = setOrDeleteOpt(payload, 'primaryEntityId', cleanPrimaryEntityId, params.existing?.primaryEntityId, 128);
  const cleanDesc = setOrDeleteOpt(payload, 'description', params.input.description, params.existing?.description, SCHEMA_LIMITS.MAX_MASTER_DESC);
  const cleanStart = setOrDeleteOpt(payload, 'startDate', params.input.startDate, params.existing?.startDate, 32);
  const cleanEnd = setOrDeleteOpt(payload, 'endDate', params.input.endDate, params.existing?.endDate, 32);

  if (cleanAliases.length > 0) payload.aliases = cleanAliases;
  else if (!isCreate && params.existing?.aliases?.length) payload.aliases = deleteField();

  if (!isCreate && params.existing) {
    if (!params.input.active && params.existing.active) {
      payload.archivedAt = serverTimestamp();
      payload.archivedBy = params.actor.uid;
    } else if (params.input.active && !params.existing.active) {
      payload.archivedAt = deleteField();
      payload.archivedBy = deleteField();
    }
  }

  const relChanged =
    params.existing &&
    params.existing.entityIds.join(',') !== cleanEntityIds.join(',');
  const action: AuditAction = isCreate
    ? 'CREATE'
    : params.input.active !== params.existing?.active
      ? params.input.active
        ? 'RESTORE'
        : 'ARCHIVE'
      : relChanged
        ? 'RELATIONSHIP_CHANGE'
        : 'UPDATE';

  const diff = params.existing
    ? formatAuditSummaryDiff(
        { name: params.existing.name, entities: params.existing.entityIds.length, active: params.existing.active },
        { name: cleanName, entities: cleanEntityIds.length, active: params.input.active }
      )
    : { previousSummary: undefined, updatedSummary: `name: ${cleanName} · entities: ${cleanEntityIds.length}` };

  return runLockedMasterWrite({
    actor: params.actor,
    collectionName: 'programs',
    docId,
    isCreate,
    domain: 'program',
    scopeKey: 'org',
    normalizedKey: normalizedName,
    prevNormalizedKey: params.existing?.normalizedName || (params.existing ? normalizeMasterKey(params.existing.name) : undefined),
    conflictLabel: cleanName,
    payload,
    auditEntityType: 'MasterProgram',
    auditAction: action,
    auditSummary: `${action === 'CREATE' ? 'Created' : action === 'ARCHIVE' ? 'Archived' : action === 'RESTORE' ? 'Restored' : 'Updated'} Program "${cleanName}".`,
    previousSummary: diff.previousSummary,
    updatedSummary: diff.updatedSummary,
    buildReturn: () => ({
      id: docId,
      organizationId: params.actor.organizationId,
      name: cleanName,
      code: cleanCode,
      entityIds: cleanEntityIds,
      primaryEntityId: primaryId,
      description: cleanDesc,
      startDate: cleanStart,
      endDate: cleanEnd,
      sortOrder,
      aliases: cleanAliases.length ? cleanAliases : undefined,
      normalizedName,
      active: isCreate ? true : params.input.active,
      archivedAt: !isCreate && !params.input.active ? (params.existing?.archivedAt ?? nowIso) : undefined,
      archivedBy: !isCreate && !params.input.active ? (params.existing?.archivedBy ?? params.actor.uid) : undefined,
      createdAt: params.existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      createdBy: params.existing?.createdBy ?? params.actor.uid,
      updatedBy: params.actor.uid,
    }),
  });
}

export async function saveLiveCohort(params: {
  actor: UserProfileRecord;
  existing?: MasterCohortRecord;
  input: {
    name: string;
    code?: string;
    programId?: string;
    entityId?: string;
    locationId?: string;
    locationLabel?: string;
    startDate?: string;
    endDate?: string;
    description?: string;
    sortOrder?: number;
    aliases?: string[];
    active: boolean;
  };
}): Promise<MasterCohortRecord> {
  const isCreate = !params.existing;
  const docId = params.existing?.id ?? generateMasterDocId('coh');
  const cleanName = sanitizeText(params.input.name, SCHEMA_LIMITS.MAX_MASTER_NAME);
  const normalizedName = normalizeMasterKey(cleanName);
  const cleanAliases = normalizeAliasList(params.input.aliases ?? []);
  const sortOrder = params.input.sortOrder ?? params.existing?.sortOrder ?? 100;
  const scopeKey = params.input.programId?.trim() || 'global';
  const prevScopeKey = params.existing?.programId?.trim() || 'global';
  const nowIso = new Date().toISOString();

  const payload: Record<string, unknown> = isCreate
    ? {
        id: docId,
        organizationId: params.actor.organizationId,
        name: cleanName,
        normalizedName,
        sortOrder,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: params.actor.uid,
        updatedBy: params.actor.uid,
      }
    : {
        name: cleanName,
        normalizedName,
        sortOrder,
        active: params.input.active,
        updatedAt: serverTimestamp(),
        updatedBy: params.actor.uid,
      };

  const cleanCode = setOrDeleteOpt(payload, 'code', params.input.code, params.existing?.code, SCHEMA_LIMITS.MAX_MASTER_CODE);
  const cleanProgramId = setOrDeleteOpt(payload, 'programId', params.input.programId, params.existing?.programId, 128);
  const cleanEntityId = setOrDeleteOpt(payload, 'entityId', params.input.entityId, params.existing?.entityId, 128);
  const cleanLocationId = setOrDeleteOpt(payload, 'locationId', params.input.locationId, params.existing?.locationId, 128);
  const cleanLocationLabel = setOrDeleteOpt(payload, 'locationLabel', params.input.locationLabel, params.existing?.locationLabel, 160);
  const cleanStart = setOrDeleteOpt(payload, 'startDate', params.input.startDate, params.existing?.startDate, 32);
  const cleanEnd = setOrDeleteOpt(payload, 'endDate', params.input.endDate, params.existing?.endDate, 32);
  const cleanDesc = setOrDeleteOpt(payload, 'description', params.input.description, params.existing?.description, SCHEMA_LIMITS.MAX_MASTER_DESC);

  if (cleanAliases.length > 0) payload.aliases = cleanAliases;
  else if (!isCreate && params.existing?.aliases?.length) payload.aliases = deleteField();

  if (!isCreate && params.existing) {
    if (!params.input.active && params.existing.active) {
      payload.archivedAt = serverTimestamp();
      payload.archivedBy = params.actor.uid;
    } else if (params.input.active && !params.existing.active) {
      payload.archivedAt = deleteField();
      payload.archivedBy = deleteField();
    }
  }

  const action: AuditAction = isCreate
    ? 'CREATE'
    : params.input.active !== params.existing?.active
      ? params.input.active
        ? 'RESTORE'
        : 'ARCHIVE'
      : params.existing?.programId !== cleanProgramId
        ? 'RELATIONSHIP_CHANGE'
        : 'UPDATE';

  const diff = params.existing
    ? formatAuditSummaryDiff(
        { name: params.existing.name, programId: params.existing.programId ?? '', active: params.existing.active },
        { name: cleanName, programId: cleanProgramId ?? '', active: params.input.active }
      )
    : { previousSummary: undefined, updatedSummary: `name: ${cleanName}` };

  // Note: If programId changed, lock scope stays consistent using 'org' or scopeKey; using 'org' prevents cross-scope orphans cleanly while allowing clear program matching in UI.
  void prevScopeKey;
  void scopeKey;

  return runLockedMasterWrite({
    actor: params.actor,
    collectionName: 'cohorts',
    docId,
    isCreate,
    domain: 'cohort',
    scopeKey: 'org',
    normalizedKey: normalizedName,
    prevNormalizedKey: params.existing?.normalizedName || (params.existing ? normalizeMasterKey(params.existing.name) : undefined),
    conflictLabel: cleanName,
    payload,
    auditEntityType: 'MasterCohort',
    auditAction: action,
    auditSummary: `${action === 'CREATE' ? 'Created' : action === 'ARCHIVE' ? 'Archived' : action === 'RESTORE' ? 'Restored' : 'Updated'} Cohort "${cleanName}".`,
    previousSummary: diff.previousSummary,
    updatedSummary: diff.updatedSummary,
    buildReturn: () => ({
      id: docId,
      organizationId: params.actor.organizationId,
      name: cleanName,
      code: cleanCode,
      programId: cleanProgramId,
      entityId: cleanEntityId,
      locationId: cleanLocationId,
      locationLabel: cleanLocationLabel,
      startDate: cleanStart,
      endDate: cleanEnd,
      description: cleanDesc,
      sortOrder,
      aliases: cleanAliases.length ? cleanAliases : undefined,
      normalizedName,
      active: isCreate ? true : params.input.active,
      archivedAt: !isCreate && !params.input.active ? (params.existing?.archivedAt ?? nowIso) : undefined,
      archivedBy: !isCreate && !params.input.active ? (params.existing?.archivedBy ?? params.actor.uid) : undefined,
      createdAt: params.existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      createdBy: params.existing?.createdBy ?? params.actor.uid,
      updatedBy: params.actor.uid,
    }),
  });
}

export async function saveLiveTerm(params: {
  actor: UserProfileRecord;
  existing?: MasterTermRecord;
  input: {
    name: string;
    code?: string;
    cohortIds: string[];
    primaryCohortId?: string;
    locationId?: string;
    locationLabel?: string;
    startDate?: string;
    endDate?: string;
    description?: string;
    sortOrder?: number;
    aliases?: string[];
    active: boolean;
  };
}): Promise<MasterTermRecord> {
  const isCreate = !params.existing;
  const docId = params.existing?.id ?? generateMasterDocId('trm');
  const cleanName = sanitizeText(params.input.name, SCHEMA_LIMITS.MAX_MASTER_NAME);
  const normalizedName = normalizeMasterKey(cleanName);
  const cleanCohortIds = Array.from(new Set(params.input.cohortIds.filter(Boolean))).slice(0, 30);
  const cleanPrimaryCohortId =
    params.input.primaryCohortId && cleanCohortIds.includes(params.input.primaryCohortId)
      ? params.input.primaryCohortId
      : cleanCohortIds[0];
  const cleanAliases = normalizeAliasList(params.input.aliases ?? []);
  const sortOrder = params.input.sortOrder ?? params.existing?.sortOrder ?? 100;
  const nowIso = new Date().toISOString();

  const payload: Record<string, unknown> = isCreate
    ? {
        id: docId,
        organizationId: params.actor.organizationId,
        name: cleanName,
        cohortIds: cleanCohortIds,
        normalizedName,
        sortOrder,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: params.actor.uid,
        updatedBy: params.actor.uid,
      }
    : {
        name: cleanName,
        cohortIds: cleanCohortIds,
        normalizedName,
        sortOrder,
        active: params.input.active,
        updatedAt: serverTimestamp(),
        updatedBy: params.actor.uid,
      };

  const cleanCode = setOrDeleteOpt(payload, 'code', params.input.code, params.existing?.code, SCHEMA_LIMITS.MAX_MASTER_CODE);
  const primaryId = setOrDeleteOpt(payload, 'primaryCohortId', cleanPrimaryCohortId, params.existing?.primaryCohortId, 128);
  const cleanLocationId = setOrDeleteOpt(payload, 'locationId', params.input.locationId, params.existing?.locationId, 128);
  const cleanLocationLabel = setOrDeleteOpt(payload, 'locationLabel', params.input.locationLabel, params.existing?.locationLabel, 160);
  const cleanStart = setOrDeleteOpt(payload, 'startDate', params.input.startDate, params.existing?.startDate, 32);
  const cleanEnd = setOrDeleteOpt(payload, 'endDate', params.input.endDate, params.existing?.endDate, 32);
  const cleanDesc = setOrDeleteOpt(payload, 'description', params.input.description, params.existing?.description, SCHEMA_LIMITS.MAX_MASTER_DESC);

  if (cleanAliases.length > 0) payload.aliases = cleanAliases;
  else if (!isCreate && params.existing?.aliases?.length) payload.aliases = deleteField();

  if (!isCreate && params.existing) {
    if (!params.input.active && params.existing.active) {
      payload.archivedAt = serverTimestamp();
      payload.archivedBy = params.actor.uid;
    } else if (params.input.active && !params.existing.active) {
      payload.archivedAt = deleteField();
      payload.archivedBy = deleteField();
    }
  }

  const action: AuditAction = isCreate
    ? 'CREATE'
    : params.input.active !== params.existing?.active
      ? params.input.active
        ? 'RESTORE'
        : 'ARCHIVE'
      : 'UPDATE';

  const diff = params.existing
    ? formatAuditSummaryDiff(
        { name: params.existing.name, cohorts: params.existing.cohortIds.length, active: params.existing.active },
        { name: cleanName, cohorts: cleanCohortIds.length, active: params.input.active }
      )
    : { previousSummary: undefined, updatedSummary: `name: ${cleanName} · cohorts: ${cleanCohortIds.length}` };

  return runLockedMasterWrite({
    actor: params.actor,
    collectionName: 'terms',
    docId,
    isCreate,
    domain: 'term',
    scopeKey: 'org',
    normalizedKey: normalizedName,
    prevNormalizedKey: params.existing?.normalizedName || (params.existing ? normalizeMasterKey(params.existing.name) : undefined),
    conflictLabel: cleanName,
    payload,
    auditEntityType: 'MasterTerm',
    auditAction: action,
    auditSummary: `${action === 'CREATE' ? 'Created' : action === 'ARCHIVE' ? 'Archived' : action === 'RESTORE' ? 'Restored' : 'Updated'} Term "${cleanName}".`,
    previousSummary: diff.previousSummary,
    updatedSummary: diff.updatedSummary,
    buildReturn: () => ({
      id: docId,
      organizationId: params.actor.organizationId,
      name: cleanName,
      code: cleanCode,
      cohortIds: cleanCohortIds,
      primaryCohortId: primaryId,
      locationId: cleanLocationId,
      locationLabel: cleanLocationLabel,
      startDate: cleanStart,
      endDate: cleanEnd,
      description: cleanDesc,
      sortOrder,
      aliases: cleanAliases.length ? cleanAliases : undefined,
      normalizedName,
      active: isCreate ? true : params.input.active,
      archivedAt: !isCreate && !params.input.active ? (params.existing?.archivedAt ?? nowIso) : undefined,
      archivedBy: !isCreate && !params.input.active ? (params.existing?.archivedBy ?? params.actor.uid) : undefined,
      createdAt: params.existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      createdBy: params.existing?.createdBy ?? params.actor.uid,
      updatedBy: params.actor.uid,
    }),
  });
}

export async function saveLiveEngagementOption(params: {
  actor: UserProfileRecord;
  existing?: MasterEngagementOption;
  input: {
    category: EngagementMasterCategory;
    label: string;
    code?: string;
    description?: string;
    country?: string;
    systemCode?: string;
    isSystem?: boolean;
    sortOrder?: number;
    aliases?: string[];
    active: boolean;
  };
}): Promise<MasterEngagementOption> {
  const isCreate = !params.existing;
  const docId = params.existing?.id ?? generateMasterDocId('engopt');
  const cleanLabel = sanitizeText(params.input.label, SCHEMA_LIMITS.MAX_MASTER_OPTION_LABEL);
  const normalizedLabel = normalizeMasterKey(cleanLabel);
  const cleanAliases = normalizeAliasList(params.input.aliases ?? []);
  const sortOrder = params.input.sortOrder ?? params.existing?.sortOrder ?? 100;
  const isSystem = params.existing ? params.existing.isSystem : Boolean(params.input.isSystem);
  const systemCode = params.existing ? params.existing.systemCode : params.input.systemCode;
  const effectiveActive =
    isSystem && params.input.category === 'engagementType' ? true : params.input.active;
  const nowIso = new Date().toISOString();

  const payload: Record<string, unknown> = isCreate
    ? {
        id: docId,
        organizationId: params.actor.organizationId,
        category: params.input.category,
        label: cleanLabel,
        isSystem,
        sortOrder,
        normalizedLabel,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: params.actor.uid,
        updatedBy: params.actor.uid,
      }
    : {
        label: cleanLabel,
        sortOrder,
        normalizedLabel,
        active: effectiveActive,
        updatedAt: serverTimestamp(),
        updatedBy: params.actor.uid,
      };

  if (isCreate && systemCode) payload.systemCode = systemCode;
  const cleanCode = setOrDeleteOpt(payload, 'code', params.input.code, params.existing?.code, SCHEMA_LIMITS.MAX_MASTER_CODE);
  const cleanDesc = setOrDeleteOpt(payload, 'description', params.input.description, params.existing?.description, SCHEMA_LIMITS.MAX_MASTER_OPTION_DESC);
  const cleanCountry = setOrDeleteOpt(payload, 'country', params.input.country, params.existing?.country, 120);

  if (cleanAliases.length > 0) payload.aliases = cleanAliases;
  else if (!isCreate && params.existing?.aliases?.length) payload.aliases = deleteField();

  if (!isCreate && params.existing) {
    if (!effectiveActive && params.existing.active) {
      payload.archivedAt = serverTimestamp();
      payload.archivedBy = params.actor.uid;
    } else if (effectiveActive && !params.existing.active) {
      payload.archivedAt = deleteField();
      payload.archivedBy = deleteField();
    }
  }

  const action: AuditAction = isCreate
    ? 'CREATE'
    : effectiveActive !== params.existing?.active
      ? effectiveActive
        ? 'RESTORE'
        : 'ARCHIVE'
      : 'UPDATE';

  const diff = params.existing
    ? formatAuditSummaryDiff(
        { label: params.existing.label, active: params.existing.active },
        { label: cleanLabel, active: effectiveActive }
      )
    : { previousSummary: undefined, updatedSummary: `label: ${cleanLabel}` };

  return runLockedMasterWrite({
    actor: params.actor,
    collectionName: 'masterEngagementOptions',
    docId,
    isCreate,
    domain: 'engopt',
    scopeKey: params.input.category,
    normalizedKey: normalizedLabel,
    prevNormalizedKey: params.existing?.normalizedLabel || (params.existing ? normalizeMasterKey(params.existing.label) : undefined),
    conflictLabel: cleanLabel,
    payload,
    auditEntityType: 'MasterEngagementOption',
    auditAction: action,
    auditSummary: `${action === 'CREATE' ? 'Created' : action === 'ARCHIVE' ? 'Archived' : action === 'RESTORE' ? 'Restored' : 'Updated'} ${params.input.category} option "${cleanLabel}".`,
    previousSummary: diff.previousSummary,
    updatedSummary: diff.updatedSummary,
    buildReturn: () => ({
      id: docId,
      organizationId: params.actor.organizationId,
      category: params.existing?.category ?? params.input.category,
      label: cleanLabel,
      code: cleanCode,
      description: cleanDesc,
      country: cleanCountry,
      systemCode,
      isSystem,
      sortOrder,
      aliases: cleanAliases.length ? cleanAliases : undefined,
      normalizedLabel,
      active: isCreate ? true : effectiveActive,
      archivedAt: !isCreate && !effectiveActive ? (params.existing?.archivedAt ?? nowIso) : undefined,
      archivedBy: !isCreate && !effectiveActive ? (params.existing?.archivedBy ?? params.actor.uid) : undefined,
      createdAt: params.existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      createdBy: params.existing?.createdBy ?? params.actor.uid,
      updatedBy: params.actor.uid,
    }),
  });
}

export async function saveLiveLocation(params: {
  actor: UserProfileRecord;
  existing?: MasterLocationRecord;
  input: {
    name: string;
    code?: string;
    country: string;
    countryCode: string;
    state?: string;
    city?: string;
    address?: string;
    timeZone: string;
    locationType?: MasterLocationType;
    description?: string;
    sortOrder?: number;
    aliases?: string[];
    active: boolean;
  };
}): Promise<MasterLocationRecord> {
  const isCreate = !params.existing;
  const docId = params.existing?.id ?? generateMasterDocId('loc');
  const cleanName = sanitizeText(params.input.name, 160);
  const normalizedName = normalizeMasterKey(cleanName);
  const cleanAliases = normalizeAliasList(params.input.aliases ?? []);
  const sortOrder = params.input.sortOrder ?? params.existing?.sortOrder ?? 100;
  const nowIso = new Date().toISOString();

  const payload: Record<string, unknown> = isCreate
    ? {
        id: docId,
        organizationId: params.actor.organizationId,
        name: cleanName,
        country: sanitizeText(params.input.country, 120),
        countryCode: sanitizeText(params.input.countryCode.toUpperCase(), 8),
        timeZone: sanitizeText(params.input.timeZone, SCHEMA_LIMITS.MAX_TIMEZONE_LEN),
        sortOrder,
        normalizedName,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: params.actor.uid,
        updatedBy: params.actor.uid,
      }
    : {
        name: cleanName,
        country: sanitizeText(params.input.country, 120),
        countryCode: sanitizeText(params.input.countryCode.toUpperCase(), 8),
        timeZone: sanitizeText(params.input.timeZone, SCHEMA_LIMITS.MAX_TIMEZONE_LEN),
        sortOrder,
        normalizedName,
        active: params.input.active,
        updatedAt: serverTimestamp(),
        updatedBy: params.actor.uid,
      };

  const cleanCode = setOrDeleteOpt(payload, 'code', params.input.code, params.existing?.code, SCHEMA_LIMITS.MAX_MASTER_CODE);
  const cleanState = setOrDeleteOpt(payload, 'state', params.input.state, params.existing?.state, 120);
  const cleanCity = setOrDeleteOpt(payload, 'city', params.input.city, params.existing?.city, 120);
  const cleanAddress = setOrDeleteOpt(payload, 'address', params.input.address, params.existing?.address, 300);
  const cleanDesc = setOrDeleteOpt(payload, 'description', params.input.description, params.existing?.description, 300);

  if (params.input.locationType) payload.locationType = params.input.locationType;
  else if (!isCreate && params.existing?.locationType) payload.locationType = deleteField();

  if (cleanAliases.length > 0) payload.aliases = cleanAliases;
  else if (!isCreate && params.existing?.aliases?.length) payload.aliases = deleteField();

  if (!isCreate && params.existing) {
    if (!params.input.active && params.existing.active) {
      payload.archivedAt = serverTimestamp();
      payload.archivedBy = params.actor.uid;
    } else if (params.input.active && !params.existing.active) {
      payload.archivedAt = deleteField();
      payload.archivedBy = deleteField();
    }
  }

  const action: AuditAction = isCreate
    ? 'CREATE'
    : params.input.active !== params.existing?.active
      ? params.input.active
        ? 'RESTORE'
        : 'ARCHIVE'
      : 'UPDATE';

  const diff = params.existing
    ? formatAuditSummaryDiff(
        { name: params.existing.name, timeZone: params.existing.timeZone, active: params.existing.active },
        { name: cleanName, timeZone: params.input.timeZone, active: params.input.active }
      )
    : { previousSummary: undefined, updatedSummary: `name: ${cleanName} · tz: ${params.input.timeZone}` };

  return runLockedMasterWrite({
    actor: params.actor,
    collectionName: 'masterLocations',
    docId,
    isCreate,
    domain: 'location',
    scopeKey: 'org',
    normalizedKey: normalizedName,
    prevNormalizedKey: params.existing?.normalizedName || (params.existing ? normalizeMasterKey(params.existing.name) : undefined),
    conflictLabel: cleanName,
    payload,
    auditEntityType: 'MasterLocation',
    auditAction: action,
    auditSummary: `${action === 'CREATE' ? 'Created' : action === 'ARCHIVE' ? 'Archived' : action === 'RESTORE' ? 'Restored' : 'Updated'} Location "${cleanName}".`,
    previousSummary: diff.previousSummary,
    updatedSummary: diff.updatedSummary,
    buildReturn: () => ({
      id: docId,
      organizationId: params.actor.organizationId,
      name: cleanName,
      code: cleanCode,
      country: sanitizeText(params.input.country, 120),
      countryCode: sanitizeText(params.input.countryCode.toUpperCase(), 8),
      state: cleanState,
      city: cleanCity,
      address: cleanAddress,
      timeZone: sanitizeText(params.input.timeZone, SCHEMA_LIMITS.MAX_TIMEZONE_LEN),
      locationType: params.input.locationType,
      description: cleanDesc,
      sortOrder,
      aliases: cleanAliases.length ? cleanAliases : undefined,
      normalizedName,
      active: isCreate ? true : params.input.active,
      archivedAt: !isCreate && !params.input.active ? (params.existing?.archivedAt ?? nowIso) : undefined,
      archivedBy: !isCreate && !params.input.active ? (params.existing?.archivedBy ?? params.actor.uid) : undefined,
      createdAt: params.existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      createdBy: params.existing?.createdBy ?? params.actor.uid,
      updatedBy: params.actor.uid,
    }),
  });
}

export async function saveLiveFinanceConfig(params: {
  actor: UserProfileRecord;
  existing?: MasterFinanceConfigRecord;
  input: {
    category: FinanceConfigCategory;
    label: string;
    code?: string;
    description?: string;
    symbol?: string;
    decimalPlaces?: number;
    operatingRegion?: string;
    isDefault?: boolean;
    systemRuleType?: PaymentRuleType;
    daysOffset?: number;
    triggerEvent?: PaymentTriggerEvent;
    entityId?: string;
    defaultCurrencyCode?: string;
    defaultPaymentTermId?: string;
    sortOrder?: number;
    aliases?: string[];
    active: boolean;
  };
}): Promise<MasterFinanceConfigRecord> {
  const isCreate = !params.existing;
  const docId = params.existing?.id ?? generateMasterDocId('fin');
  const cleanLabel = sanitizeText(params.input.label, SCHEMA_LIMITS.MAX_MASTER_OPTION_LABEL);
  const lockKeySource =
    params.input.category === 'currency' && params.input.code
      ? params.input.code
      : params.input.category === 'entityFinanceDefault' && params.input.entityId
        ? params.input.entityId
        : cleanLabel;
  const normalizedKey = normalizeMasterKey(lockKeySource);
  const cleanAliases = normalizeAliasList(params.input.aliases ?? []);
  const sortOrder = params.input.sortOrder ?? params.existing?.sortOrder ?? 100;
  const nowIso = new Date().toISOString();

  const payload: Record<string, unknown> = isCreate
    ? {
        id: docId,
        organizationId: params.actor.organizationId,
        category: params.input.category,
        label: cleanLabel,
        sortOrder,
        normalizedKey,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: params.actor.uid,
        updatedBy: params.actor.uid,
      }
    : {
        label: cleanLabel,
        sortOrder,
        normalizedKey,
        active: params.input.active,
        updatedAt: serverTimestamp(),
        updatedBy: params.actor.uid,
      };

  const cleanCode = setOrDeleteOpt(
    payload,
    'code',
    params.input.category === 'currency' ? params.input.code?.toUpperCase() : params.input.code,
    params.existing?.code,
    SCHEMA_LIMITS.MAX_MASTER_CODE
  );
  const cleanDesc = setOrDeleteOpt(payload, 'description', params.input.description, params.existing?.description, SCHEMA_LIMITS.MAX_MASTER_OPTION_DESC);
  const cleanSymbol = setOrDeleteOpt(payload, 'symbol', params.input.symbol, params.existing?.symbol, 12);
  const cleanRegion = setOrDeleteOpt(payload, 'operatingRegion', params.input.operatingRegion, params.existing?.operatingRegion, 120);
  const cleanEntityId = setOrDeleteOpt(payload, 'entityId', params.input.entityId, params.existing?.entityId, 128);
  const cleanDefCur = setOrDeleteOpt(payload, 'defaultCurrencyCode', params.input.defaultCurrencyCode?.toUpperCase(), params.existing?.defaultCurrencyCode, 12);
  const cleanDefTerm = setOrDeleteOpt(payload, 'defaultPaymentTermId', params.input.defaultPaymentTermId, params.existing?.defaultPaymentTermId, 128);

  if (typeof params.input.decimalPlaces === 'number') {
    payload.decimalPlaces = params.input.decimalPlaces;
  } else if (!isCreate && params.existing?.decimalPlaces !== undefined) {
    payload.decimalPlaces = deleteField();
  }

  if (typeof params.input.isDefault === 'boolean') {
    payload.isDefault = params.input.isDefault;
  } else if (!isCreate && params.existing?.isDefault !== undefined) {
    payload.isDefault = deleteField();
  }

  if (params.input.systemRuleType) payload.systemRuleType = params.input.systemRuleType;
  else if (!isCreate && params.existing?.systemRuleType) payload.systemRuleType = deleteField();

  if (typeof params.input.daysOffset === 'number') payload.daysOffset = params.input.daysOffset;
  else if (!isCreate && params.existing?.daysOffset !== undefined) payload.daysOffset = deleteField();

  if (params.input.triggerEvent) payload.triggerEvent = params.input.triggerEvent;
  else if (!isCreate && params.existing?.triggerEvent) payload.triggerEvent = deleteField();

  if (cleanAliases.length > 0) payload.aliases = cleanAliases;
  else if (!isCreate && params.existing?.aliases?.length) payload.aliases = deleteField();

  if (!isCreate && params.existing) {
    if (!params.input.active && params.existing.active) {
      payload.archivedAt = serverTimestamp();
      payload.archivedBy = params.actor.uid;
    } else if (params.input.active && !params.existing.active) {
      payload.archivedAt = deleteField();
      payload.archivedBy = deleteField();
    }
  }

  const action: AuditAction = isCreate
    ? 'CREATE'
    : params.input.active !== params.existing?.active
      ? params.input.active
        ? 'RESTORE'
        : 'ARCHIVE'
      : 'UPDATE';

  const diff = params.existing
    ? formatAuditSummaryDiff(
        { label: params.existing.label, code: params.existing.code ?? '', active: params.existing.active },
        { label: cleanLabel, code: cleanCode ?? '', active: params.input.active }
      )
    : { previousSummary: undefined, updatedSummary: `label: ${cleanLabel}` };

  return runLockedMasterWrite({
    actor: params.actor,
    collectionName: 'masterFinanceConfigs',
    docId,
    isCreate,
    domain: 'finconf',
    scopeKey: params.input.category,
    normalizedKey,
    prevNormalizedKey: params.existing?.normalizedKey,
    conflictLabel: cleanCode && params.input.category === 'currency' ? cleanCode : cleanLabel,
    payload,
    auditEntityType: 'MasterFinanceConfig',
    auditAction: action,
    auditSummary: `${action === 'CREATE' ? 'Created' : action === 'ARCHIVE' ? 'Archived' : action === 'RESTORE' ? 'Restored' : 'Updated'} Finance ${params.input.category} "${cleanLabel}".`,
    previousSummary: diff.previousSummary,
    updatedSummary: diff.updatedSummary,
    buildReturn: () => ({
      id: docId,
      organizationId: params.actor.organizationId,
      category: params.existing?.category ?? params.input.category,
      label: cleanLabel,
      code: cleanCode,
      description: cleanDesc,
      symbol: cleanSymbol,
      decimalPlaces: params.input.decimalPlaces,
      operatingRegion: cleanRegion,
      isDefault: params.input.isDefault,
      systemRuleType: params.input.systemRuleType,
      daysOffset: params.input.daysOffset,
      triggerEvent: params.input.triggerEvent,
      entityId: cleanEntityId,
      defaultCurrencyCode: cleanDefCur,
      defaultPaymentTermId: cleanDefTerm,
      sortOrder,
      aliases: cleanAliases.length ? cleanAliases : undefined,
      normalizedKey,
      active: isCreate ? true : params.input.active,
      archivedAt: !isCreate && !params.input.active ? (params.existing?.archivedAt ?? nowIso) : undefined,
      archivedBy: !isCreate && !params.input.active ? (params.existing?.archivedBy ?? params.actor.uid) : undefined,
      createdAt: params.existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      createdBy: params.existing?.createdBy ?? params.actor.uid,
      updatedBy: params.actor.uid,
    }),
  });
}

export async function saveLiveWorkflowStatus(params: {
  actor: UserProfileRecord;
  existing?: MasterWorkflowStatusRecord;
  input: {
    group: WorkflowStatusGroup;
    systemCode: string;
    label: string;
    description?: string;
    sortOrder?: number;
    colorToken: WorkflowColorToken;
    isSystem?: boolean;
    isTerminal: boolean;
    aliases?: string[];
    active: boolean;
  };
}): Promise<MasterWorkflowStatusRecord> {
  const isCreate = !params.existing;
  const docId = params.existing?.id ?? generateMasterDocId('wf');
  const cleanLabel = sanitizeText(params.input.label, SCHEMA_LIMITS.MAX_WORKFLOW_LABEL);
  const normalizedLabel = normalizeMasterKey(cleanLabel);
  const systemCode = params.existing
    ? params.existing.systemCode
    : sanitizeText(params.input.systemCode.toUpperCase(), SCHEMA_LIMITS.MAX_MASTER_CODE);
  const isSystem = params.existing ? params.existing.isSystem : Boolean(params.input.isSystem);
  const effectiveActive = isSystem ? true : params.input.active;
  const cleanAliases = normalizeAliasList(params.input.aliases ?? []);
  const sortOrder = params.input.sortOrder ?? params.existing?.sortOrder ?? 100;
  const nowIso = new Date().toISOString();

  const payload: Record<string, unknown> = isCreate
    ? {
        id: docId,
        organizationId: params.actor.organizationId,
        group: params.input.group,
        systemCode,
        label: cleanLabel,
        sortOrder,
        colorToken: params.input.colorToken,
        isSystem,
        isTerminal: params.input.isTerminal,
        normalizedLabel,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: params.actor.uid,
        updatedBy: params.actor.uid,
      }
    : {
        label: cleanLabel,
        sortOrder,
        colorToken: params.input.colorToken,
        isTerminal: params.input.isTerminal,
        normalizedLabel,
        active: effectiveActive,
        updatedAt: serverTimestamp(),
        updatedBy: params.actor.uid,
      };

  const cleanDesc = setOrDeleteOpt(payload, 'description', params.input.description, params.existing?.description, SCHEMA_LIMITS.MAX_MASTER_OPTION_DESC);

  if (cleanAliases.length > 0) payload.aliases = cleanAliases;
  else if (!isCreate && params.existing?.aliases?.length) payload.aliases = deleteField();

  if (!isCreate && params.existing) {
    if (!effectiveActive && params.existing.active) {
      payload.archivedAt = serverTimestamp();
      payload.archivedBy = params.actor.uid;
    } else if (effectiveActive && !params.existing.active) {
      payload.archivedAt = deleteField();
      payload.archivedBy = deleteField();
    }
  }

  const action: AuditAction = isCreate
    ? 'CREATE'
    : effectiveActive !== params.existing?.active
      ? effectiveActive
        ? 'RESTORE'
        : 'ARCHIVE'
      : 'STATUS_CHANGE';

  const diff = params.existing
    ? formatAuditSummaryDiff(
        { label: params.existing.label, color: params.existing.colorToken, active: params.existing.active },
        { label: cleanLabel, color: params.input.colorToken, active: effectiveActive }
      )
    : { previousSummary: undefined, updatedSummary: `${systemCode}: ${cleanLabel}` };

  return runLockedMasterWrite({
    actor: params.actor,
    collectionName: 'masterWorkflowStatuses',
    docId,
    isCreate,
    domain: 'workflow',
    scopeKey: params.input.group,
    normalizedKey: normalizedLabel,
    prevNormalizedKey: params.existing?.normalizedLabel || (params.existing ? normalizeMasterKey(params.existing.label) : undefined),
    conflictLabel: cleanLabel,
    payload,
    auditEntityType: 'MasterWorkflowStatus',
    auditAction: action,
    auditSummary: `${action === 'CREATE' ? 'Created' : action === 'ARCHIVE' ? 'Archived' : action === 'RESTORE' ? 'Restored' : 'Updated'} ${params.input.group} status "${cleanLabel}".`,
    previousSummary: diff.previousSummary,
    updatedSummary: diff.updatedSummary,
    buildReturn: () => ({
      id: docId,
      organizationId: params.actor.organizationId,
      group: params.existing?.group ?? params.input.group,
      systemCode,
      label: cleanLabel,
      description: cleanDesc,
      sortOrder,
      colorToken: params.input.colorToken,
      isSystem,
      isTerminal: params.input.isTerminal,
      aliases: cleanAliases.length ? cleanAliases : undefined,
      normalizedLabel,
      active: isCreate ? true : effectiveActive,
      archivedAt: !isCreate && !effectiveActive ? (params.existing?.archivedAt ?? nowIso) : undefined,
      archivedBy: !isCreate && !effectiveActive ? (params.existing?.archivedBy ?? params.actor.uid) : undefined,
      createdAt: params.existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      createdBy: params.existing?.createdBy ?? params.actor.uid,
      updatedBy: params.actor.uid,
    }),
  });
}

export type StarterPackGroup = 'faculty' | 'engagement' | 'finance' | 'workflow';

/**
 * Explicit Administrator opt-in helper to add recommended institutional starter options
 * into Live Mode. Purely additive & idempotent — never modifies or deletes existing options.
 */
export async function applyMasterDataStarterPack(params: {
  actor: UserProfileRecord;
  groups: StarterPackGroup[];
  existingTaxonomies: FacultyTaxonomyOption[];
  existingDataset: MasterDataDataset;
}): Promise<{
  addedTaxonomies: FacultyTaxonomyOption[];
  addedEngagementOptions: MasterEngagementOption[];
  addedFinanceConfigs: MasterFinanceConfigRecord[];
  addedWorkflowStatuses: MasterWorkflowStatusRecord[];
}> {
  const addedTaxonomies = params.groups.includes('faculty')
    ? await seedStarterFacultyTaxonomies({
        actor: params.actor,
        existingTaxonomies: params.existingTaxonomies,
      })
    : [];

  const batch = writeBatch(db);
  const nowIso = new Date().toISOString();
  const addedEngagementOptions: MasterEngagementOption[] = [];
  const addedFinanceConfigs: MasterFinanceConfigRecord[] = [];
  const addedWorkflowStatuses: MasterWorkflowStatusRecord[] = [];
  let writeCount = 0;

  if (params.groups.includes('engagement')) {
    const existingKeys = new Set(
      params.existingDataset.engagementOptions.map(
        (o) => `${o.category}::${normalizeMasterKey(o.label)}`
      )
    );
    const existingSys = new Set(
      params.existingDataset.engagementOptions.map((o) => o.systemCode).filter(Boolean)
    );
    for (const item of STARTER_ENGAGEMENT_OPTIONS) {
      if (
        existingKeys.has(`${item.category}::${normalizeMasterKey(item.label)}`) ||
        (item.systemCode && existingSys.has(item.systemCode))
      ) {
        continue;
      }
      const docId = `${params.actor.organizationId}_${item.id}`.replace(/[^a-zA-Z0-9_-]/g, '_');
      const normalizedLabel = normalizeMasterKey(item.label);
      const payload: Record<string, unknown> = {
        id: docId,
        organizationId: params.actor.organizationId,
        category: item.category,
        label: item.label,
        isSystem: item.isSystem,
        sortOrder: item.sortOrder,
        normalizedLabel,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: params.actor.uid,
        updatedBy: params.actor.uid,
      };
      if (item.code) payload.code = item.code;
      if (item.description) payload.description = item.description;
      if (item.country) payload.country = item.country;
      if (item.systemCode) payload.systemCode = item.systemCode;
      if (item.aliases?.length) payload.aliases = item.aliases;

      batch.set(doc(db, 'masterEngagementOptions', docId), payload);
      const lockId = buildMasterLockId(params.actor.organizationId, 'engopt', item.category, normalizedLabel);
      batch.set(doc(db, 'masterDataLocks', lockId), {
        id: lockId,
        organizationId: params.actor.organizationId,
        domain: 'engopt',
        scopeKey: item.category,
        normalizedKey: normalizedLabel,
        ownerDocId: docId,
        active: true,
        updatedAt: serverTimestamp(),
        updatedBy: params.actor.uid,
      });
      writeCount += 2;
      addedEngagementOptions.push({
        id: docId,
        organizationId: params.actor.organizationId,
        category: item.category,
        label: item.label,
        code: item.code,
        description: item.description,
        country: item.country,
        systemCode: item.systemCode,
        isSystem: item.isSystem,
        sortOrder: item.sortOrder,
        aliases: item.aliases,
        normalizedLabel,
        active: true,
        createdAt: nowIso,
        updatedAt: nowIso,
        createdBy: params.actor.uid,
        updatedBy: params.actor.uid,
      });
    }
  }

  if (params.groups.includes('finance')) {
    const existingKeys = new Set(
      params.existingDataset.financeConfigs.map(
        (f) => `${f.category}::${normalizeMasterKey(f.category === 'currency' && f.code ? f.code : f.label)}`
      )
    );
    for (const item of STARTER_FINANCE_CONFIGS) {
      const keySrc = item.category === 'currency' && item.code ? item.code : item.label;
      const normKey = normalizeMasterKey(keySrc);
      if (existingKeys.has(`${item.category}::${normKey}`)) continue;
      const docId = `${params.actor.organizationId}_${item.id}`.replace(/[^a-zA-Z0-9_-]/g, '_');
      const payload: Record<string, unknown> = {
        id: docId,
        organizationId: params.actor.organizationId,
        category: item.category,
        label: item.label,
        sortOrder: item.sortOrder,
        normalizedKey: normKey,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: params.actor.uid,
        updatedBy: params.actor.uid,
      };
      if (item.code) payload.code = item.code;
      if (item.symbol) payload.symbol = item.symbol;
      if (item.decimalPlaces !== undefined) payload.decimalPlaces = item.decimalPlaces;
      if (item.operatingRegion) payload.operatingRegion = item.operatingRegion;
      if (item.isDefault !== undefined) payload.isDefault = item.isDefault;
      if (item.systemRuleType) payload.systemRuleType = item.systemRuleType;
      if (item.daysOffset !== undefined) payload.daysOffset = item.daysOffset;
      if (item.triggerEvent) payload.triggerEvent = item.triggerEvent;

      batch.set(doc(db, 'masterFinanceConfigs', docId), payload);
      const lockId = buildMasterLockId(params.actor.organizationId, 'finconf', item.category, normKey);
      batch.set(doc(db, 'masterDataLocks', lockId), {
        id: lockId,
        organizationId: params.actor.organizationId,
        domain: 'finconf',
        scopeKey: item.category,
        normalizedKey: normKey,
        ownerDocId: docId,
        active: true,
        updatedAt: serverTimestamp(),
        updatedBy: params.actor.uid,
      });
      writeCount += 2;
      addedFinanceConfigs.push({
        id: docId,
        organizationId: params.actor.organizationId,
        category: item.category,
        label: item.label,
        code: item.code,
        symbol: item.symbol,
        decimalPlaces: item.decimalPlaces,
        operatingRegion: item.operatingRegion,
        isDefault: item.isDefault,
        systemRuleType: item.systemRuleType,
        daysOffset: item.daysOffset,
        triggerEvent: item.triggerEvent,
        sortOrder: item.sortOrder,
        normalizedKey: normKey,
        active: true,
        createdAt: nowIso,
        updatedAt: nowIso,
        createdBy: params.actor.uid,
        updatedBy: params.actor.uid,
      });
    }
  }

  if (params.groups.includes('workflow')) {
    const existingKeys = new Set(
      params.existingDataset.workflowStatuses.map(
        (w) => `${w.group}::${normalizeMasterKey(w.label)}`
      )
    );
    const existingCodes = new Set(
      params.existingDataset.workflowStatuses.map((w) => `${w.group}::${w.systemCode}`)
    );
    for (const item of STARTER_WORKFLOW_STATUSES) {
      const normLabel = normalizeMasterKey(item.label);
      if (
        existingKeys.has(`${item.group}::${normLabel}`) ||
        existingCodes.has(`${item.group}::${item.systemCode}`)
      ) {
        continue;
      }
      const docId = `${params.actor.organizationId}_${item.id}`.replace(/[^a-zA-Z0-9_-]/g, '_');
      batch.set(doc(db, 'masterWorkflowStatuses', docId), {
        id: docId,
        organizationId: params.actor.organizationId,
        group: item.group,
        systemCode: item.systemCode,
        label: item.label,
        sortOrder: item.sortOrder,
        colorToken: item.colorToken,
        isSystem: item.isSystem,
        isTerminal: item.isTerminal,
        normalizedLabel: normLabel,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: params.actor.uid,
        updatedBy: params.actor.uid,
      });
      const lockId = buildMasterLockId(params.actor.organizationId, 'workflow', item.group, normLabel);
      batch.set(doc(db, 'masterDataLocks', lockId), {
        id: lockId,
        organizationId: params.actor.organizationId,
        domain: 'workflow',
        scopeKey: item.group,
        normalizedKey: normLabel,
        ownerDocId: docId,
        active: true,
        updatedAt: serverTimestamp(),
        updatedBy: params.actor.uid,
      });
      writeCount += 2;
      addedWorkflowStatuses.push({
        id: docId,
        organizationId: params.actor.organizationId,
        group: item.group,
        systemCode: item.systemCode,
        label: item.label,
        sortOrder: item.sortOrder,
        colorToken: item.colorToken,
        isSystem: item.isSystem,
        isTerminal: item.isTerminal,
        normalizedLabel: normLabel,
        active: true,
        createdAt: nowIso,
        updatedAt: nowIso,
        createdBy: params.actor.uid,
        updatedBy: params.actor.uid,
      });
    }
  }

  if (writeCount > 0) {
    const logId = generateMasterDocId('log');
    batch.set(doc(db, 'auditLogs', logId), {
      id: logId,
      organizationId: params.actor.organizationId,
      entityType: 'MasterDataStarter',
      entityId: params.actor.organizationId,
      action: 'STARTER_CONFIG' satisfies AuditAction,
      actorUserId: params.actor.uid,
      timestamp: serverTimestamp(),
      summary: sanitizeText(
        `Applied starter configuration: ${addedEngagementOptions.length} engagement options, ${addedFinanceConfigs.length} finance items, ${addedWorkflowStatuses.length} workflow statuses.`,
        SCHEMA_LIMITS.MAX_AUDIT_SUMMARY
      ),
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'masterDataStarter');
    }
  }

  return {
    addedTaxonomies,
    addedEngagementOptions,
    addedFinanceConfigs,
    addedWorkflowStatuses,
  };
}
