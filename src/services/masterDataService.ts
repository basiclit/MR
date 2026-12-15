import {
  EngagementMasterCategory,
  FacultyRecord,
  FacultyTaxonomyCategory,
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
  WorkflowColorToken,
  WorkflowStatusGroup,
} from '../types/engageos';
import { SCHEMA_LIMITS, sanitizeText } from './rbacService';

export function createEmptyMasterDataDataset(): MasterDataDataset {
  return {
    entities: [],
    programs: [],
    cohorts: [],
    terms: [],
    engagementOptions: [],
    locations: [],
    financeConfigs: [],
    workflowStatuses: [],
  };
}

export function normalizeMasterKey(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function normalizeAliasList(aliases: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of aliases) {
    const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, SCHEMA_LIMITS.MAX_ALIAS_LEN);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= SCHEMA_LIMITS.MAX_ALIASES) break;
  }
  return out;
}

export function parseAliasesInput(raw: string): string[] {
  if (!raw.trim()) return [];
  return normalizeAliasList(raw.split(/[,\n;]+/));
}

function fnv1aHash(str: string, seed: number): string {
  let hash = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

/**
 * Deterministic uniqueness lock ID for /masterDataLocks/{lockId} that satisfies
 * isValidId (<= 128 chars, ^[a-zA-Z0-9_-]+$) without async WebCrypto dependencies.
 */
export function buildMasterLockId(
  organizationId: string,
  domain: string,
  scopeKey: string,
  normalizedKey: string
): string {
  const material = `${organizationId}|${domain}|${scopeKey}|${normalizedKey}`;
  const h1 = fnv1aHash(material, 0x811c9dc5);
  const h2 = fnv1aHash(material.split('').reverse().join(''), 0x9e3779b9);
  const h3 = fnv1aHash(`${domain}:${material}`, 0x85ebca6b);
  const safeDomain = domain.replace(/[^a-zA-Z0-9]/g, '').slice(0, 14) || 'item';
  return `mdl_${safeDomain}_${h1}${h2}${h3}`;
}

export function generateMasterDocId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'md';
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${cleanPrefix}-${raw}`;
}

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  conflictingId?: string;
  conflictingLabel?: string;
  conflictingArchived?: boolean;
  reason?: string;
}

export function checkMasterDataDuplicate<
  T extends { id: string; active: boolean; code?: string }
>(
  candidateLabel: string,
  existingItems: T[],
  getLabel: (item: T) => string,
  excludeId?: string,
  candidateCode?: string
): DuplicateCheckResult {
  const normCandidate = normalizeMasterKey(candidateLabel);
  if (!normCandidate) return { isDuplicate: false };

  for (const item of existingItems) {
    if (excludeId && item.id === excludeId) continue;
    const itemLabel = getLabel(item);
    if (normalizeMasterKey(itemLabel) === normCandidate) {
      return {
        isDuplicate: true,
        conflictingId: item.id,
        conflictingLabel: itemLabel,
        conflictingArchived: !item.active,
        reason: item.active
          ? `"${itemLabel}" already exists in this category.`
          : `"${itemLabel}" already exists as an archived option. Restore it instead of creating a duplicate.`,
      };
    }
  }

  const cleanCandidateCode = candidateCode ? candidateCode.trim() : '';
  const normCode = cleanCandidateCode ? normalizeMasterKey(cleanCandidateCode) : '';
  if (normCode) {
    for (const item of existingItems) {
      if (excludeId && item.id === excludeId) continue;
      if (item.code && normalizeMasterKey(item.code) === normCode) {
        return {
          isDuplicate: true,
          conflictingId: item.id,
          conflictingLabel: getLabel(item),
          conflictingArchived: !item.active,
          reason: `Code "${cleanCandidateCode}" is already assigned to "${getLabel(item)}"${item.active ? '.' : ' (Archived).'}`,
        };
      }
    }
  }

  return { isDuplicate: false };
}

export function isProtectedEngagementOption(
  option: Pick<MasterEngagementOption, 'category' | 'isSystem' | 'systemCode'>
): boolean {
  if (option.category === 'engagementType' && option.isSystem) return true;
  return option.systemCode === 'COMMERCIAL' || option.systemCode === 'PRO_BONO';
}

export function isProtectedWorkflowStatus(
  status: Pick<MasterWorkflowStatusRecord, 'isSystem'>
): boolean {
  return status.isSystem === true;
}

export function getProgramsForEntity(
  programs: MasterProgramRecord[],
  entityId: string,
  includeInactive = false
): MasterProgramRecord[] {
  return programs
    .filter((p) => {
      if (!includeInactive && !p.active) return false;
      if (!entityId) return true;
      return (
        p.primaryEntityId === entityId ||
        (Array.isArray(p.entityIds) && p.entityIds.includes(entityId))
      );
    })
    .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999) || a.name.localeCompare(b.name));
}

export function getCohortsForProgram(
  cohorts: MasterCohortRecord[],
  programId: string,
  entityId?: string,
  includeInactive = false
): MasterCohortRecord[] {
  return cohorts
    .filter((c) => {
      if (!includeInactive && !c.active) return false;
      if (programId && c.programId !== programId) return false;
      if (entityId && c.entityId && c.entityId !== entityId) return false;
      return true;
    })
    .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999) || a.name.localeCompare(b.name));
}

export function getTermsForCohort(
  terms: MasterTermRecord[],
  cohortId: string,
  includeInactive = false
): MasterTermRecord[] {
  return terms
    .filter((t) => {
      if (!includeInactive && !t.active) return false;
      if (!cohortId) return true;
      return (
        t.primaryCohortId === cohortId ||
        (Array.isArray(t.cohortIds) && t.cohortIds.includes(cohortId))
      );
    })
    .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999) || a.name.localeCompare(b.name));
}

export interface AcademicArchivalCheckResult {
  hasActiveDependents: boolean;
  blockingItems: Array<{ kind: string; id: string; label: string }>;
  summaryMessage: string;
}

/**
 * Checks whether archiving an Entity, Program, or Cohort would leave active dependent child
 * records pointing to an inactive parent.
 */
export function checkAcademicArchivalDependencies(
  kind: 'entity' | 'program' | 'cohort',
  recordId: string,
  dataset: MasterDataDataset
): AcademicArchivalCheckResult {
  const blockingItems: Array<{ kind: string; id: string; label: string }> = [];

  if (kind === 'entity') {
    for (const p of dataset.programs) {
      if (!p.active) continue;
      if (p.primaryEntityId === recordId || p.entityIds.includes(recordId)) {
        blockingItems.push({ kind: 'Program', id: p.id, label: p.name });
      }
    }
    for (const c of dataset.cohorts) {
      if (c.active && c.entityId === recordId) {
        blockingItems.push({ kind: 'Cohort', id: c.id, label: c.name });
      }
    }
    for (const f of dataset.financeConfigs) {
      if (f.active && f.category === 'entityFinanceDefault' && f.entityId === recordId) {
        blockingItems.push({ kind: 'Entity Finance Default', id: f.id, label: f.label });
      }
    }
  } else if (kind === 'program') {
    for (const c of dataset.cohorts) {
      if (c.active && c.programId === recordId) {
        blockingItems.push({ kind: 'Cohort', id: c.id, label: c.name });
      }
    }
  } else if (kind === 'cohort') {
    for (const t of dataset.terms) {
      if (!t.active) continue;
      if (t.primaryCohortId === recordId || t.cohortIds.includes(recordId)) {
        blockingItems.push({ kind: 'Term', id: t.id, label: t.name });
      }
    }
  }

  if (blockingItems.length === 0) {
    return {
      hasActiveDependents: false,
      blockingItems: [],
      summaryMessage: '',
    };
  }

  const preview = blockingItems
    .slice(0, 3)
    .map((b) => `${b.kind}: ${b.label}`)
    .join(', ');
  const extra = blockingItems.length > 3 ? ` (+${blockingItems.length - 3} more)` : '';

  return {
    hasActiveDependents: true,
    blockingItems,
    summaryMessage: `Cannot archive while ${blockingItems.length} active dependent record${blockingItems.length === 1 ? '' : 's'} reference this item (${preview}${extra}). Archive or reassign the dependent records first.`,
  };
}

export function getMasterDataUsageCounts(
  dataset: MasterDataDataset,
  facultyRecords: FacultyRecord[]
): Map<string, number> {
  const counts = new Map<string, number>();
  const bump = (id?: string) => {
    if (!id) return;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  };

  for (const p of dataset.programs) {
    const linked = new Set([...(p.entityIds ?? []), ...(p.primaryEntityId ? [p.primaryEntityId] : [])]);
    linked.forEach((eid) => bump(eid));
  }
  for (const c of dataset.cohorts) {
    bump(c.programId);
    bump(c.entityId);
    bump(c.locationId);
  }
  for (const t of dataset.terms) {
    const linked = new Set([...(t.cohortIds ?? []), ...(t.primaryCohortId ? [t.primaryCohortId] : [])]);
    linked.forEach((cid) => bump(cid));
    bump(t.locationId);
  }
  for (const fc of dataset.financeConfigs) {
    if (fc.category === 'entityFinanceDefault') {
      bump(fc.entityId);
      bump(fc.defaultPaymentTermId);
    }
  }

  for (const fac of facultyRecords) {
    bump(fac.industryId);
    bump(fac.tierId);
    bump(fac.facultyTypeId);
    bump(fac.leadSourceId);
    for (const id of fac.focusAreaIds) bump(id);
    for (const id of fac.specialityIds) bump(id);
  }

  return counts;
}

export function isValidIsoCurrencyCode(code: string): boolean {
  return /^[A-Z]{3}$/.test(code.trim().toUpperCase());
}

export function isValidIanaTimeZone(zone: string): boolean {
  const trimmed = zone.trim();
  if (!trimmed || trimmed.length < 2 || trimmed.length > SCHEMA_LIMITS.MAX_TIMEZONE_LEN) {
    return false;
  }
  if (trimmed === 'UTC') return true;
  if (!trimmed.includes('/')) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: trimmed });
    return true;
  } catch {
    return false;
  }
}

export interface ValidationResult<T = Record<string, string>> {
  valid: boolean;
  errors: Partial<T>;
}

export function validateAcademicDateRange(startDate?: string, endDate?: string): string | undefined {
  if (!startDate || !endDate) return undefined;
  if (endDate < startDate) {
    return 'End date cannot be earlier than start date.';
  }
  return undefined;
}

export function validateEntityInput(input: {
  name: string;
  code?: string;
  defaultCurrency?: string;
  description?: string;
}): ValidationResult<{ name: string; code: string; defaultCurrency: string; description: string }> {
  const errors: Partial<{ name: string; code: string; defaultCurrency: string; description: string }> = {};
  const name = input.name.trim();
  if (!name) errors.name = 'Entity name is required.';
  else if (name.length > SCHEMA_LIMITS.MAX_MASTER_NAME) {
    errors.name = `Entity name cannot exceed ${SCHEMA_LIMITS.MAX_MASTER_NAME} characters.`;
  }
  if (input.code && input.code.trim().length > SCHEMA_LIMITS.MAX_MASTER_CODE) {
    errors.code = `Code cannot exceed ${SCHEMA_LIMITS.MAX_MASTER_CODE} characters.`;
  }
  if (input.defaultCurrency && input.defaultCurrency.trim() && !isValidIsoCurrencyCode(input.defaultCurrency)) {
    errors.defaultCurrency = 'Default currency must be a 3-letter ISO 4217 code (e.g., USD, AED).';
  }
  if (input.description && input.description.trim().length > SCHEMA_LIMITS.MAX_MASTER_DESC) {
    errors.description = `Description cannot exceed ${SCHEMA_LIMITS.MAX_MASTER_DESC} characters.`;
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateProgramInput(input: {
  name: string;
  code?: string;
  entityIds: string[];
  startDate?: string;
  endDate?: string;
  description?: string;
}): ValidationResult<{ name: string; code: string; entityIds: string; endDate: string; description: string }> {
  const errors: Partial<{ name: string; code: string; entityIds: string; endDate: string; description: string }> = {};
  const name = input.name.trim();
  if (!name) errors.name = 'Program name is required.';
  else if (name.length > SCHEMA_LIMITS.MAX_MASTER_NAME) {
    errors.name = `Program name cannot exceed ${SCHEMA_LIMITS.MAX_MASTER_NAME} characters.`;
  }
  if (input.code && input.code.trim().length > SCHEMA_LIMITS.MAX_MASTER_CODE) {
    errors.code = `Code cannot exceed ${SCHEMA_LIMITS.MAX_MASTER_CODE} characters.`;
  }
  if (input.entityIds.length === 0) {
    errors.entityIds = 'Link the program to at least one Entity.';
  }
  const dateErr = validateAcademicDateRange(input.startDate, input.endDate);
  if (dateErr) errors.endDate = dateErr;
  if (input.description && input.description.trim().length > SCHEMA_LIMITS.MAX_MASTER_DESC) {
    errors.description = `Description cannot exceed ${SCHEMA_LIMITS.MAX_MASTER_DESC} characters.`;
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateCohortInput(input: {
  name: string;
  code?: string;
  programId?: string;
  startDate?: string;
  endDate?: string;
  description?: string;
}): ValidationResult<{ name: string; code: string; programId: string; endDate: string; description: string }> {
  const errors: Partial<{ name: string; code: string; programId: string; endDate: string; description: string }> = {};
  const name = input.name.trim();
  if (!name) errors.name = 'Cohort name is required.';
  else if (name.length > SCHEMA_LIMITS.MAX_MASTER_NAME) {
    errors.name = `Cohort name cannot exceed ${SCHEMA_LIMITS.MAX_MASTER_NAME} characters.`;
  }
  if (input.code && input.code.trim().length > SCHEMA_LIMITS.MAX_MASTER_CODE) {
    errors.code = `Code cannot exceed ${SCHEMA_LIMITS.MAX_MASTER_CODE} characters.`;
  }
  if (!input.programId?.trim()) {
    errors.programId = 'Select the parent Program for this cohort.';
  }
  const dateErr = validateAcademicDateRange(input.startDate, input.endDate);
  if (dateErr) errors.endDate = dateErr;
  if (input.description && input.description.trim().length > SCHEMA_LIMITS.MAX_MASTER_DESC) {
    errors.description = `Description cannot exceed ${SCHEMA_LIMITS.MAX_MASTER_DESC} characters.`;
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateTermInput(input: {
  name: string;
  code?: string;
  cohortIds: string[];
  startDate?: string;
  endDate?: string;
  description?: string;
}): ValidationResult<{ name: string; code: string; cohortIds: string; endDate: string; description: string }> {
  const errors: Partial<{ name: string; code: string; cohortIds: string; endDate: string; description: string }> = {};
  const name = input.name.trim();
  if (!name) errors.name = 'Term name is required.';
  else if (name.length > SCHEMA_LIMITS.MAX_MASTER_NAME) {
    errors.name = `Term name cannot exceed ${SCHEMA_LIMITS.MAX_MASTER_NAME} characters.`;
  }
  if (input.code && input.code.trim().length > SCHEMA_LIMITS.MAX_MASTER_CODE) {
    errors.code = `Code cannot exceed ${SCHEMA_LIMITS.MAX_MASTER_CODE} characters.`;
  }
  if (input.cohortIds.length === 0) {
    errors.cohortIds = 'Select at least one parent Cohort for this term.';
  }
  const dateErr = validateAcademicDateRange(input.startDate, input.endDate);
  if (dateErr) errors.endDate = dateErr;
  if (input.description && input.description.trim().length > SCHEMA_LIMITS.MAX_MASTER_DESC) {
    errors.description = `Description cannot exceed ${SCHEMA_LIMITS.MAX_MASTER_DESC} characters.`;
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateLocationInput(input: {
  name: string;
  country: string;
  countryCode: string;
  timeZone: string;
  locationType?: MasterLocationType;
}): ValidationResult<{ name: string; country: string; timeZone: string }> {
  const errors: Partial<{ name: string; country: string; timeZone: string }> = {};
  if (!input.name.trim()) errors.name = 'Location name is required.';
  else if (input.name.trim().length > 160) errors.name = 'Location name cannot exceed 160 characters.';
  if (!input.country.trim() || !input.countryCode.trim()) {
    errors.country = 'Select a country.';
  }
  if (!isValidIanaTimeZone(input.timeZone)) {
    errors.timeZone = 'Select or enter a valid IANA time zone (e.g., Asia/Dubai, America/New_York).';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateFinanceConfigInput(input: {
  category: FinanceConfigCategory;
  label: string;
  code?: string;
  decimalPlaces?: number;
  daysOffset?: number;
  entityId?: string;
  defaultCurrencyCode?: string;
}): ValidationResult<{
  label: string;
  code: string;
  decimalPlaces: string;
  daysOffset: string;
  entityId: string;
  defaultCurrencyCode: string;
}> {
  const errors: Partial<{
    label: string;
    code: string;
    decimalPlaces: string;
    daysOffset: string;
    entityId: string;
    defaultCurrencyCode: string;
  }> = {};

  if (!input.label.trim()) {
    errors.label = 'Label is required.';
  } else if (input.label.trim().length > SCHEMA_LIMITS.MAX_MASTER_OPTION_LABEL) {
    errors.label = `Label cannot exceed ${SCHEMA_LIMITS.MAX_MASTER_OPTION_LABEL} characters.`;
  }

  if (input.category === 'currency') {
    if (!input.code?.trim() || !isValidIsoCurrencyCode(input.code)) {
      errors.code = 'Currency code must be a 3-letter ISO 4217 code (e.g., USD, EUR).';
    }
    const dec = input.decimalPlaces ?? 2;
    if (!Number.isInteger(dec) || dec < 0 || dec > SCHEMA_LIMITS.MAX_CURRENCY_DECIMAL) {
      errors.decimalPlaces = `Decimal places must be an integer between 0 and ${SCHEMA_LIMITS.MAX_CURRENCY_DECIMAL}.`;
    }
  }

  if (input.category === 'paymentTerm' && input.daysOffset !== undefined) {
    if (
      !Number.isFinite(input.daysOffset) ||
      input.daysOffset < 0 ||
      input.daysOffset > SCHEMA_LIMITS.MAX_PAYMENT_DAYS
    ) {
      errors.daysOffset = `Days offset must be between 0 and ${SCHEMA_LIMITS.MAX_PAYMENT_DAYS}.`;
    }
  }

  if (input.category === 'entityFinanceDefault') {
    if (!input.entityId?.trim()) {
      errors.entityId = 'Select an institutional Entity.';
    }
    if (!input.defaultCurrencyCode?.trim() || !isValidIsoCurrencyCode(input.defaultCurrencyCode)) {
      errors.defaultCurrencyCode = 'Select a valid default currency.';
    }
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateWorkflowStatusInput(input: {
  group: WorkflowStatusGroup;
  systemCode: string;
  label: string;
  colorToken: WorkflowColorToken;
}): ValidationResult<{ systemCode: string; label: string }> {
  const errors: Partial<{ systemCode: string; label: string }> = {};
  const code = input.systemCode.trim();
  const label = input.label.trim();
  if (!code || !/^[A-Z0-9_]{2,64}$/.test(code)) {
    errors.systemCode = 'System code must be 2–64 uppercase letters, numbers, or underscores (e.g., REVIEW_PENDING).';
  }
  if (!label) {
    errors.label = 'Display label is required.';
  } else if (label.length > SCHEMA_LIMITS.MAX_WORKFLOW_LABEL) {
    errors.label = `Display label cannot exceed ${SCHEMA_LIMITS.MAX_WORKFLOW_LABEL} characters.`;
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function formatAuditSummaryDiff(
  previousFields: Record<string, string | number | boolean | undefined>,
  nextFields: Record<string, string | number | boolean | undefined>
): { previousSummary: string; updatedSummary: string } {
  const prevParts: string[] = [];
  const nextParts: string[] = [];

  const keys = Array.from(new Set([...Object.keys(previousFields), ...Object.keys(nextFields)]));
  for (const key of keys) {
    const pVal = previousFields[key];
    const nVal = nextFields[key];
    if (pVal === nVal) continue;
    if (pVal !== undefined && pVal !== '') prevParts.push(`${key}: ${String(pVal)}`);
    if (nVal !== undefined && nVal !== '') nextParts.push(`${key}: ${String(nVal)}`);
  }

  return {
    previousSummary: sanitizeText(prevParts.join(' · ') || '—', SCHEMA_LIMITS.MAX_AUDIT_DIFF),
    updatedSummary: sanitizeText(nextParts.join(' · ') || '—', SCHEMA_LIMITS.MAX_AUDIT_DIFF),
  };
}

export type MasterStatusFilter = 'Active' | 'Archived' | 'All';
export type MasterSortOption = 'sortOrder' | 'name_asc' | 'updated_desc';

export function filterAndSortMasterRecords<
  T extends { active: boolean; sortOrder?: number; updatedAt: string }
>(
  items: T[],
  options: {
    search?: string;
    statusFilter?: MasterStatusFilter;
    sortBy?: MasterSortOption;
    getLabel: (item: T) => string;
    getSearchText?: (item: T) => string;
  }
): T[] {
  const q = (options.search ?? '').trim().toLowerCase();
  const statusFilter = options.statusFilter ?? 'Active';
  const sortBy = options.sortBy ?? 'sortOrder';

  const filtered = items.filter((item) => {
    if (statusFilter === 'Active' && !item.active) return false;
    if (statusFilter === 'Archived' && item.active) return false;
    if (!q) return true;
    const hay = options.getSearchText
      ? options.getSearchText(item).toLowerCase()
      : options.getLabel(item).toLowerCase();
    return hay.includes(q);
  });

  return [...filtered].sort((a, b) => {
    if (sortBy === 'name_asc') {
      return options.getLabel(a).localeCompare(options.getLabel(b));
    }
    if (sortBy === 'updated_desc') {
      return b.updatedAt.localeCompare(a.updatedAt);
    }
    const orderDiff = (a.sortOrder ?? 999) - (b.sortOrder ?? 999);
    if (orderDiff !== 0) return orderDiff;
    return options.getLabel(a).localeCompare(options.getLabel(b));
  });
}

export function formatMasterEngagementSummary(
  opt: Pick<MasterEngagementOption, 'label' | 'code' | 'active' | 'sortOrder'>
): string {
  return `${opt.label}${opt.code ? ` (${opt.code})` : ''} · ${opt.active ? 'Active' : 'Archived'}`;
}

export function formatFinanceConfigSummary(
  cfg: Pick<MasterFinanceConfigRecord, 'label' | 'code' | 'decimalPlaces' | 'daysOffset' | 'active'>
): string {
  return `${cfg.label}${cfg.code ? ` [${cfg.code}]` : ''} · ${cfg.active ? 'Active' : 'Archived'}`;
}

export function buildDemoMasterDataDataset(organizationId = 'demo-org'): {
  entities: MasterEntityRecord[];
  programs: MasterProgramRecord[];
  cohorts: MasterCohortRecord[];
  terms: MasterTermRecord[];
  locations: MasterLocationRecord[];
  engagementOptions: MasterEngagementOption[];
  financeConfigs: MasterFinanceConfigRecord[];
  workflowStatuses: MasterWorkflowStatusRecord[];
} {
  // Placeholder helper for type reference in downstream modules; actual demo dataset lives in mockDataset.ts.
  void organizationId;
  return {
    entities: [],
    programs: [],
    cohorts: [],
    terms: [],
    locations: [],
    engagementOptions: [],
    financeConfigs: [],
    workflowStatuses: [],
  };
}
