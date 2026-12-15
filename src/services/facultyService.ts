import {
  Engagement,
  FacultyDuplicateMatch,
  FacultyFilterState,
  FacultyFormInput,
  FacultyProfile,
  FacultyRecord,
  FacultyTaxonomyCategory,
  FacultyTaxonomyOption,
  DuplicateMatchReason,
} from '../types/engageos';
import { SALUTATION_OPTIONS, STARTER_TAXONOMY_SUGGESTIONS } from '../data/countryPhoneCatalog';
import { normalizeEmail, sanitizeText, SCHEMA_LIMITS } from './rbacService';

export const EMPTY_FACULTY_FORM: FacultyFormInput = {
  salutation: '',
  fullName: '',
  photoUrl: '',
  biography: '',
  currentDesignation: '',
  currentCompany: '',
  websiteDesignation: '',
  websiteCompany: '',
  linkedinUrl: '',
  industryId: '',
  email: '',
  secondaryEmail: '',
  phoneCountryCode: '',
  phoneNumber: '',
  alternatePhoneCountryCode: '',
  alternatePhoneNumber: '',
  individualLocation: '',
  city: '',
  state: '',
  country: '',
  tierId: '',
  facultyTypeId: '',
  focusAreaIds: [],
  specialityIds: [],
  leadSourceId: '',
  notes: '',
  status: 'Active',
};

export const DEFAULT_FACULTY_FILTERS: FacultyFilterState = {
  search: '',
  country: '',
  industryId: '',
  tierId: '',
  facultyTypeId: '',
  focusAreaId: '',
  specialityId: '',
  leadSourceId: '',
  status: 'Active',
  sortBy: 'recently_updated',
};

export function generateFacultyId(): string {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `fac-${raw}`;
}

/**
 * Generates a unique non-sequential human-readable Faculty Reference ID (FAC-XXXXXXXX)
 * derived from cryptographic randomness rather than collection counts.
 */
export function generateFacultyReferenceCode(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(4);
    crypto.getRandomValues(bytes);
    const hex = Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
      .join('');
    return `FAC-${hex}`;
  }
  const fallback = Math.floor(0x10000000 + Math.random() * 0xefffffff)
    .toString(16)
    .toUpperCase();
  return `FAC-${fallback}`;
}

export function normalizeFacultyName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/^(dr|prof|professor|mr|mrs|ms|mx|sir|dame)\.?\s+/i, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeLinkedinUrl(url: string): string {
  const raw = url.trim().toLowerCase();
  if (!raw) return '';
  let cleaned = raw
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('#')[0]
    .split('?')[0]
    .replace(/\/+$/, '');
  if (cleaned.startsWith('linkedin.com/')) {
    return cleaned;
  }
  const idx = cleaned.indexOf('linkedin.com/');
  if (idx >= 0) {
    cleaned = cleaned.slice(idx);
  }
  return cleaned;
}

export function normalizePhoneForComparison(
  countryCode?: string,
  phoneNumber?: string
): string {
  const localDigits = (phoneNumber ?? '').replace(/\D/g, '');
  if (localDigits.length < 6) return '';
  const ccDigits = (countryCode ?? '').replace(/\D/g, '');
  if (!ccDigits) return localDigits;
  const trimmedLocal = localDigits.replace(/^0+/, '');
  return `${ccDigits}${trimmedLocal || localDigits}`;
}

export function formatPhoneDisplay(countryCode?: string, phoneNumber?: string): string {
  const code = (countryCode ?? '').trim();
  const num = (phoneNumber ?? '').trim();
  if (!code && !num) return '';
  if (code && num) return `${code} ${num}`;
  return num || code;
}

export function formatLocationDisplay(record: {
  city?: string;
  state?: string;
  individualLocation?: string;
  country?: string;
}): string {
  const parts = [
    record.city?.trim(),
    (record.state || record.individualLocation)?.trim(),
    record.country?.trim(),
  ].filter((v): v is string => Boolean(v));
  const unique: string[] = [];
  for (const part of parts) {
    if (!unique.some((u) => u.toLowerCase() === part.toLowerCase())) {
      unique.push(part);
    }
  }
  return unique.join(', ');
}

export function buildFacultySearchTokens(
  input: {
    referenceCode?: string;
    fullName: string;
    currentCompany?: string;
    websiteCompany?: string;
    currentDesignation?: string;
    email?: string;
    country?: string;
    city?: string;
    state?: string;
    focusAreaIds?: string[];
    specialityIds?: string[];
  },
  taxonomyLabelMap?: Map<string, string>
): string[] {
  const rawValues: string[] = [
    input.referenceCode ?? '',
    input.fullName,
    input.currentCompany ?? '',
    input.websiteCompany ?? '',
    input.currentDesignation ?? '',
    input.email ?? '',
    input.country ?? '',
    input.city ?? '',
    input.state ?? '',
  ];

  for (const id of [...(input.focusAreaIds ?? []), ...(input.specialityIds ?? [])]) {
    rawValues.push(taxonomyLabelMap?.get(id) ?? id);
  }

  const tokens = new Set<string>();
  for (const val of rawValues) {
    const cleaned = val.trim().toLowerCase();
    if (!cleaned) continue;
    if (cleaned.length <= 64) {
      tokens.add(cleaned);
    }
    const words = cleaned.split(/[\s,;|/]+/).filter((w) => w.length >= 2);
    for (const w of words) {
      tokens.add(w.slice(0, 64));
      if (tokens.size >= SCHEMA_LIMITS.MAX_FACULTY_SEARCH_TOKENS) {
        return Array.from(tokens);
      }
    }
  }
  return Array.from(tokens).slice(0, SCHEMA_LIMITS.MAX_FACULTY_SEARCH_TOKENS);
}

export type FacultyFormErrors = Partial<Record<keyof FacultyFormInput, string>>;

function isValidEmailFormat(email: string): boolean {
  return SCHEMA_LIMITS.EMAIL_REGEX.test(email.trim());
}

function isValidLinkedinFormat(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.toLowerCase();
    return host === 'linkedin.com' || host.endsWith('.linkedin.com');
  } catch {
    return false;
  }
}

function isValidHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function validateFacultyForm(input: FacultyFormInput): {
  valid: boolean;
  errors: FacultyFormErrors;
} {
  const errors: FacultyFormErrors = {};
  const fullName = input.fullName.trim();

  if (!fullName) {
    errors.fullName = 'Faculty Name is required.';
  } else if (fullName.length > SCHEMA_LIMITS.MAX_FACULTY_NAME) {
    errors.fullName = `Faculty Name must be at most ${SCHEMA_LIMITS.MAX_FACULTY_NAME} characters.`;
  }

  if (input.salutation.trim().length > SCHEMA_LIMITS.MAX_FACULTY_SALUTATION) {
    errors.salutation = `Title must be at most ${SCHEMA_LIMITS.MAX_FACULTY_SALUTATION} characters.`;
  }

  if (input.email.trim()) {
    if (
      input.email.trim().length > SCHEMA_LIMITS.MAX_EMAIL ||
      !isValidEmailFormat(input.email)
    ) {
      errors.email = 'Enter a valid email address or leave this field blank.';
    }
  }

  if (input.secondaryEmail.trim()) {
    if (
      input.secondaryEmail.trim().length > SCHEMA_LIMITS.MAX_EMAIL ||
      !isValidEmailFormat(input.secondaryEmail)
    ) {
      errors.secondaryEmail = 'Enter a valid secondary email address or leave this field blank.';
    }
  }

  if (input.linkedinUrl.trim()) {
    if (
      input.linkedinUrl.trim().length > SCHEMA_LIMITS.MAX_FACULTY_URL ||
      !isValidLinkedinFormat(input.linkedinUrl)
    ) {
      errors.linkedinUrl = 'Enter a valid LinkedIn profile URL (e.g., https://linkedin.com/in/name).';
    }
  }

  if (input.photoUrl.trim()) {
    if (
      input.photoUrl.trim().length > SCHEMA_LIMITS.MAX_FACULTY_URL ||
      !isValidHttpUrl(input.photoUrl)
    ) {
      errors.photoUrl = 'Enter a valid http(s) image URL or leave blank.';
    }
  }

  if (input.phoneCountryCode.trim().length > SCHEMA_LIMITS.MAX_FACULTY_PHONE_CODE) {
    errors.phoneCountryCode = 'Country code is too long.';
  }
  if (input.phoneNumber.trim().length > SCHEMA_LIMITS.MAX_FACULTY_PHONE) {
    errors.phoneNumber = 'Contact number is too long.';
  }
  if (input.alternatePhoneCountryCode.trim().length > SCHEMA_LIMITS.MAX_FACULTY_PHONE_CODE) {
    errors.alternatePhoneCountryCode = 'Alternate country code is too long.';
  }
  if (input.alternatePhoneNumber.trim().length > SCHEMA_LIMITS.MAX_FACULTY_PHONE) {
    errors.alternatePhoneNumber = 'Alternate contact number is too long.';
  }

  if (input.biography.trim().length > SCHEMA_LIMITS.MAX_FACULTY_BIO) {
    errors.biography = `Biography cannot exceed ${SCHEMA_LIMITS.MAX_FACULTY_BIO} characters.`;
  }
  if (input.notes.trim().length > SCHEMA_LIMITS.MAX_FACULTY_BIO) {
    errors.notes = `Notes cannot exceed ${SCHEMA_LIMITS.MAX_FACULTY_BIO} characters.`;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

function areNamesSimilar(normA: string, normB: string): boolean {
  if (!normA || !normB) return false;
  if (normA === normB) return true;
  const partsA = normA.split(' ').filter((p) => p.length >= 2);
  const partsB = normB.split(' ').filter((p) => p.length >= 2);
  if (partsA.length < 2 || partsB.length < 2) return false;
  const setB = new Set(partsB);
  const shared = partsA.filter((p) => setB.has(p));
  return shared.length >= 2 && shared.length >= Math.min(partsA.length, partsB.length);
}

function normalizeCompany(company?: string): string {
  return (company ?? '')
    .trim()
    .toLowerCase()
    .replace(/\b(ltd|llc|inc|corp|plc|pte|gmbh|group|limited)\b\.?/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeLocation(val?: string): string {
  return (val ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Checks potential duplicates against candidate records.
 * Name similarity alone NEVER triggers a duplicate match without matching company or location.
 */
export function detectPotentialDuplicates(
  candidate: Pick<
    FacultyFormInput,
    | 'fullName'
    | 'email'
    | 'secondaryEmail'
    | 'linkedinUrl'
    | 'phoneCountryCode'
    | 'phoneNumber'
    | 'alternatePhoneCountryCode'
    | 'alternatePhoneNumber'
    | 'currentCompany'
    | 'websiteCompany'
    | 'country'
    | 'state'
    | 'individualLocation'
  >,
  existingRecords: FacultyRecord[],
  excludeFacultyId?: string
): FacultyDuplicateMatch[] {
  const candEmails = new Set(
    [candidate.email, candidate.secondaryEmail]
      .map((e) => normalizeEmail(e))
      .filter(Boolean)
  );
  const candLinkedin = normalizeLinkedinUrl(candidate.linkedinUrl);
  const candPhones = new Set(
    [
      normalizePhoneForComparison(candidate.phoneCountryCode, candidate.phoneNumber),
      normalizePhoneForComparison(
        candidate.alternatePhoneCountryCode,
        candidate.alternatePhoneNumber
      ),
      normalizePhoneForComparison('', candidate.phoneNumber),
      normalizePhoneForComparison('', candidate.alternatePhoneNumber),
    ].filter(Boolean)
  );
  const candName = normalizeFacultyName(candidate.fullName);
  const candCompanies = new Set(
    [candidate.currentCompany, candidate.websiteCompany]
      .map((c) => normalizeCompany(c))
      .filter((c) => c.length >= 2)
  );
  const candLocations = new Set(
    [candidate.country, candidate.state, candidate.individualLocation]
      .map((l) => normalizeLocation(l))
      .filter((l) => l.length >= 2)
  );

  const matches: FacultyDuplicateMatch[] = [];

  for (const record of existingRecords) {
    if (excludeFacultyId && record.id === excludeFacultyId) continue;

    const reasons: DuplicateMatchReason[] = [];

    const recEmails = [record.email, record.secondaryEmail, record.normalizedEmail]
      .filter((e): e is string => Boolean(e))
      .map((e) => normalizeEmail(e));
    if (recEmails.some((e) => candEmails.has(e))) {
      reasons.push('Exact Email Match');
    }

    const recLinkedin =
      record.normalizedLinkedinUrl || normalizeLinkedinUrl(record.linkedinUrl ?? '');
    if (candLinkedin && recLinkedin && candLinkedin === recLinkedin) {
      reasons.push('Exact LinkedIn URL Match');
    }

    const recPhones = [
      record.normalizedPhone ?? '',
      normalizePhoneForComparison(record.phoneCountryCode, record.phoneNumber),
      normalizePhoneForComparison(
        record.alternatePhoneCountryCode,
        record.alternatePhoneNumber
      ),
      normalizePhoneForComparison('', record.phoneNumber),
      normalizePhoneForComparison('', record.alternatePhoneNumber),
    ].filter(Boolean);
    if (recPhones.some((p) => candPhones.has(p))) {
      reasons.push('Exact Phone Number Match');
    }

    const recName = record.normalizedFullName || normalizeFacultyName(record.fullName);
    if (areNamesSimilar(candName, recName)) {
      const recCompanies = [record.currentCompany, record.websiteCompany]
        .map((c) => normalizeCompany(c))
        .filter((c) => c.length >= 2);
      if (recCompanies.some((c) => candCompanies.has(c))) {
        reasons.push('Similar Name & Company Match');
      }

      const recLocations = [record.country, record.state, record.individualLocation]
        .map((l) => normalizeLocation(l))
        .filter((l) => l.length >= 2);
      if (recLocations.some((l) => candLocations.has(l))) {
        reasons.push('Similar Name & Location Match');
      }
    }

    if (reasons.length > 0) {
      const hasHigh = reasons.some(
        (r) =>
          r === 'Exact Email Match' ||
          r === 'Exact LinkedIn URL Match' ||
          r === 'Exact Phone Number Match'
      );
      matches.push({
        faculty: record,
        confidence: hasHigh ? 'high' : 'medium',
        reasons,
      });
    }
  }

  return matches.sort((a, b) => {
    if (a.confidence !== b.confidence) return a.confidence === 'high' ? -1 : 1;
    return b.reasons.length - a.reasons.length;
  });
}

export function resolveTaxonomyLabel(
  idOrRawValue: string | undefined,
  taxonomyMap: Map<string, FacultyTaxonomyOption>
): string {
  if (!idOrRawValue) return '';
  return taxonomyMap.get(idOrRawValue)?.label ?? idOrRawValue;
}

export function filterAndSortFaculty(
  records: FacultyRecord[],
  filters: FacultyFilterState,
  taxonomyMap: Map<string, FacultyTaxonomyOption>,
  options: { allowEmailSearch?: boolean } = { allowEmailSearch: true }
): FacultyRecord[] {
  const q = filters.search.trim().toLowerCase();

  const filtered = records.filter((rec) => {
    if (filters.status !== 'All' && rec.status !== filters.status) return false;
    if (filters.country && (rec.country ?? '').toLowerCase() !== filters.country.toLowerCase()) {
      return false;
    }
    if (filters.industryId && rec.industryId !== filters.industryId) return false;
    if (filters.tierId && rec.tierId !== filters.tierId) return false;
    if (filters.facultyTypeId && rec.facultyTypeId !== filters.facultyTypeId) return false;
    if (filters.focusAreaId && !rec.focusAreaIds.includes(filters.focusAreaId)) return false;
    if (filters.specialityId && !rec.specialityIds.includes(filters.specialityId)) return false;
    if (filters.leadSourceId && rec.leadSourceId !== filters.leadSourceId) return false;

    if (!q) return true;

    const focusLabels = rec.focusAreaIds
      .map((id) => resolveTaxonomyLabel(id, taxonomyMap))
      .join(' ');
    const specLabels = rec.specialityIds
      .map((id) => resolveTaxonomyLabel(id, taxonomyMap))
      .join(' ');

    const haystacks = [
      rec.fullName,
      rec.salutation ?? '',
      rec.referenceCode,
      rec.currentCompany ?? '',
      rec.websiteCompany ?? '',
      rec.currentDesignation ?? '',
      rec.websiteDesignation ?? '',
      rec.country ?? '',
      rec.city ?? '',
      rec.state ?? '',
      focusLabels,
      specLabels,
      options.allowEmailSearch ? rec.email ?? '' : '',
    ];

    return haystacks.some((h) => h.toLowerCase().includes(q));
  });

  return [...filtered].sort((a, b) => {
    if (filters.sortBy === 'name_asc') {
      return a.fullName.localeCompare(b.fullName);
    }
    if (filters.sortBy === 'recently_added') {
      return b.createdAt.localeCompare(a.createdAt);
    }
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export function facultyRecordToFormInput(record: FacultyRecord): FacultyFormInput {
  return {
    salutation: record.salutation ?? '',
    fullName: record.fullName,
    photoUrl: record.photoUrl ?? '',
    biography: record.biography ?? '',
    currentDesignation: record.currentDesignation ?? '',
    currentCompany: record.currentCompany ?? '',
    websiteDesignation: record.websiteDesignation ?? '',
    websiteCompany: record.websiteCompany ?? '',
    linkedinUrl: record.linkedinUrl ?? '',
    industryId: record.industryId ?? '',
    email: record.email ?? '',
    secondaryEmail: record.secondaryEmail ?? '',
    phoneCountryCode: record.phoneCountryCode ?? '',
    phoneNumber: record.phoneNumber ?? '',
    alternatePhoneCountryCode: record.alternatePhoneCountryCode ?? '',
    alternatePhoneNumber: record.alternatePhoneNumber ?? '',
    individualLocation: record.individualLocation ?? '',
    city: record.city ?? '',
    state: record.state ?? '',
    country: record.country ?? '',
    tierId: record.tierId ?? '',
    facultyTypeId: record.facultyTypeId ?? '',
    focusAreaIds: [...record.focusAreaIds],
    specialityIds: [...record.specialityIds],
    leadSourceId: record.leadSourceId ?? '',
    notes: record.notes ?? '',
    status: record.status,
  };
}

export function sanitizeFacultyFormInput(input: FacultyFormInput): FacultyFormInput {
  return {
    salutation: sanitizeText(input.salutation, SCHEMA_LIMITS.MAX_FACULTY_SALUTATION),
    fullName: sanitizeText(input.fullName, SCHEMA_LIMITS.MAX_FACULTY_NAME),
    photoUrl: sanitizeText(input.photoUrl, SCHEMA_LIMITS.MAX_FACULTY_URL),
    biography: sanitizeText(input.biography, SCHEMA_LIMITS.MAX_FACULTY_BIO),
    currentDesignation: sanitizeText(input.currentDesignation, SCHEMA_LIMITS.MAX_FACULTY_ROLE),
    currentCompany: sanitizeText(input.currentCompany, SCHEMA_LIMITS.MAX_FACULTY_ROLE),
    websiteDesignation: sanitizeText(input.websiteDesignation, SCHEMA_LIMITS.MAX_FACULTY_ROLE),
    websiteCompany: sanitizeText(input.websiteCompany, SCHEMA_LIMITS.MAX_FACULTY_ROLE),
    linkedinUrl: sanitizeText(input.linkedinUrl, SCHEMA_LIMITS.MAX_FACULTY_URL),
    industryId: sanitizeText(input.industryId, 128),
    email: sanitizeText(input.email, SCHEMA_LIMITS.MAX_EMAIL),
    secondaryEmail: sanitizeText(input.secondaryEmail, SCHEMA_LIMITS.MAX_EMAIL),
    phoneCountryCode: sanitizeText(input.phoneCountryCode, SCHEMA_LIMITS.MAX_FACULTY_PHONE_CODE),
    phoneNumber: sanitizeText(input.phoneNumber, SCHEMA_LIMITS.MAX_FACULTY_PHONE),
    alternatePhoneCountryCode: sanitizeText(
      input.alternatePhoneCountryCode,
      SCHEMA_LIMITS.MAX_FACULTY_PHONE_CODE
    ),
    alternatePhoneNumber: sanitizeText(input.alternatePhoneNumber, SCHEMA_LIMITS.MAX_FACULTY_PHONE),
    individualLocation: sanitizeText(input.individualLocation, SCHEMA_LIMITS.MAX_FACULTY_LOCATION),
    city: sanitizeText(input.city, SCHEMA_LIMITS.MAX_FACULTY_LOCATION),
    state: sanitizeText(input.state, SCHEMA_LIMITS.MAX_FACULTY_LOCATION),
    country: sanitizeText(input.country, SCHEMA_LIMITS.MAX_FACULTY_LOCATION),
    tierId: sanitizeText(input.tierId, 128),
    facultyTypeId: sanitizeText(input.facultyTypeId, 128),
    focusAreaIds: Array.from(new Set(input.focusAreaIds.filter(Boolean))).slice(
      0,
      SCHEMA_LIMITS.MAX_FACULTY_TAXONOMY_LIST
    ),
    specialityIds: Array.from(new Set(input.specialityIds.filter(Boolean))).slice(
      0,
      SCHEMA_LIMITS.MAX_FACULTY_TAXONOMY_LIST
    ),
    leadSourceId: sanitizeText(input.leadSourceId, 128),
    notes: sanitizeText(input.notes, SCHEMA_LIMITS.MAX_FACULTY_BIO),
    status: input.status === 'Archived' ? 'Archived' : 'Active',
  };
}

export function createDemoTaxonomies(organizationId = 'demo-org'): FacultyTaxonomyOption[] {
  const stamp = '2026-10-01T09:00:00Z';
  return STARTER_TAXONOMY_SUGGESTIONS.map((item) => ({
    id: item.id,
    organizationId,
    category: item.category,
    label: item.label,
    code: item.code,
    aliases: item.aliases,
    parentOptionIds: item.parentOptionIds,
    normalizedLabel: item.label.trim().toLowerCase(),
    sortOrder: item.sortOrder,
    active: true,
    createdAt: stamp,
    updatedAt: stamp,
    createdBy: 'usr-admin-01',
    updatedBy: 'usr-admin-01',
  }));
}

const DEMO_FACULTY_METADATA: Record<
  string,
  {
    referenceCode: string;
    salutation?: string;
    cleanName: string;
    websiteDesignation?: string;
    websiteCompany?: string;
    linkedinUrl?: string;
    phoneCountryCode: string;
    phoneNumber: string;
    state: string;
    individualLocation: string;
    industryId: string;
    tierId: string;
    facultyTypeId: string;
    focusAreaIds: string[];
    specialityIds: string[];
    leadSourceId: string;
  }
> = {
  'fac-01': {
    referenceCode: 'FAC-10A4F821',
    salutation: 'Dr.',
    cleanName: 'Clara Henderson',
    websiteDesignation: 'Visiting Professor of International Finance',
    websiteCompany: 'London Policy School',
    linkedinUrl: 'https://www.linkedin.com/in/clara-henderson-finance',
    phoneCountryCode: '+44',
    phoneNumber: '020 7946 0192',
    state: 'Greater London',
    individualLocation: 'London, UK',
    industryId: 'tax-ind-edu',
    tierId: 'tax-tier-1',
    facultyTypeId: 'tax-type-faculty',
    focusAreaIds: ['tax-focus-fin', 'tax-focus-strategy'],
    specialityIds: ['tax-spec-ma', 'tax-spec-val'],
    leadSourceId: 'tax-src-academic',
  },
  'fac-02': {
    referenceCode: 'FAC-22B8C104',
    salutation: 'Mr.',
    cleanName: 'Tariq Al-Mansoor',
    websiteDesignation: 'Chief Executive Officer',
    websiteCompany: 'Crescent Logistics Group',
    linkedinUrl: 'https://www.linkedin.com/in/tariq-almansoor',
    phoneCountryCode: '+971',
    phoneNumber: '050 482 1190',
    state: 'Dubai',
    individualLocation: 'Dubai, UAE',
    industryId: 'tax-ind-log',
    tierId: 'tax-tier-1',
    facultyTypeId: 'tax-type-cxo',
    focusAreaIds: ['tax-focus-ops', 'tax-focus-strategy'],
    specialityIds: ['tax-spec-neg'],
    leadSourceId: 'tax-src-referral',
  },
  'fac-03': {
    referenceCode: 'FAC-39D7E512',
    salutation: 'Dr.',
    cleanName: 'Kenji Takahashi',
    websiteDesignation: 'Chair of Applied AI Systems',
    websiteCompany: 'Pacific Tech Institute',
    linkedinUrl: 'https://www.linkedin.com/in/kenji-takahashi-ai',
    phoneCountryCode: '+65',
    phoneNumber: '6123 4890',
    state: 'Central Region',
    individualLocation: 'Singapore',
    industryId: 'tax-ind-tech',
    tierId: 'tax-tier-1',
    facultyTypeId: 'tax-type-faculty',
    focusAreaIds: ['tax-focus-tech', 'tax-focus-strategy'],
    specialityIds: ['tax-spec-aigov', 'tax-spec-pay'],
    leadSourceId: 'tax-src-academic',
  },
  'fac-04': {
    referenceCode: 'FAC-48F1A903',
    salutation: 'Ms.',
    cleanName: 'Hannah Weber',
    websiteDesignation: 'Chief Product Officer',
    websiteCompany: 'NordBahn Mobility',
    linkedinUrl: 'https://www.linkedin.com/in/hannah-weber-cpo',
    phoneCountryCode: '+49',
    phoneNumber: '030 9018 4421',
    state: 'Berlin',
    individualLocation: 'Berlin, Germany',
    industryId: 'tax-ind-tech',
    tierId: 'tax-tier-1',
    facultyTypeId: 'tax-type-cxo',
    focusAreaIds: ['tax-focus-tech', 'tax-focus-ent'],
    specialityIds: ['tax-spec-saas'],
    leadSourceId: 'tax-src-outbound',
  },
  'fac-05': {
    referenceCode: 'FAC-54C9B338',
    salutation: 'Ms.',
    cleanName: 'Rajeshwari Subramanian',
    websiteDesignation: 'Managing Partner',
    websiteCompany: 'Indus Peak Ventures',
    linkedinUrl: 'https://www.linkedin.com/in/rajeshwari-subramanian',
    phoneCountryCode: '+91',
    phoneNumber: '080 4129 8810',
    state: 'Karnataka',
    individualLocation: 'Bengaluru, Karnataka',
    industryId: 'tax-ind-vc',
    tierId: 'tax-tier-2',
    facultyTypeId: 'tax-type-mentor',
    focusAreaIds: ['tax-focus-ent', 'tax-focus-fin'],
    specialityIds: ['tax-spec-fund'],
    leadSourceId: 'tax-src-referral',
  },
  'fac-06': {
    referenceCode: 'FAC-67E2D449',
    salutation: 'Prof.',
    cleanName: 'Jonathan Mercer',
    websiteDesignation: 'Senior Lecturer in Strategic Negotiation',
    websiteCompany: 'Hudson Executive Education',
    linkedinUrl: 'https://www.linkedin.com/in/jonathan-mercer-neg',
    phoneCountryCode: '+1',
    phoneNumber: '212 555 0148',
    state: 'New York',
    individualLocation: 'New York, NY',
    industryId: 'tax-ind-cons',
    tierId: 'tax-tier-1',
    facultyTypeId: 'tax-type-faculty',
    focusAreaIds: ['tax-focus-comms', 'tax-focus-strategy'],
    specialityIds: ['tax-spec-neg'],
    leadSourceId: 'tax-src-inbound',
  },
  'fac-07': {
    referenceCode: 'FAC-73A0F662',
    salutation: 'Ms.',
    cleanName: 'Amelie Laurent',
    websiteDesignation: 'Chief Sustainability Officer',
    websiteCompany: 'Helios Materials Europe',
    linkedinUrl: 'https://www.linkedin.com/in/amelie-laurent-esg',
    phoneCountryCode: '+33',
    phoneNumber: '01 42 68 55 10',
    state: 'Ile-de-France',
    individualLocation: 'Paris, France',
    industryId: 'tax-ind-ind',
    tierId: 'tax-tier-2',
    facultyTypeId: 'tax-type-cxo',
    focusAreaIds: ['tax-focus-esg', 'tax-focus-ops'],
    specialityIds: ['tax-spec-esg'],
    leadSourceId: 'tax-src-outbound',
  },
  'fac-08': {
    referenceCode: 'FAC-89B4E115',
    salutation: 'Mr.',
    cleanName: 'David Mensah',
    websiteDesignation: 'VP of Engineering',
    websiteCompany: 'PayBridge Africa & UK',
    linkedinUrl: 'https://www.linkedin.com/in/david-mensah-eng',
    phoneCountryCode: '+44',
    phoneNumber: '0161 496 0821',
    state: 'Greater Manchester',
    individualLocation: 'Manchester, UK',
    industryId: 'tax-ind-fin',
    tierId: 'tax-tier-2',
    facultyTypeId: 'tax-type-expert',
    focusAreaIds: ['tax-focus-tech', 'tax-focus-fin'],
    specialityIds: ['tax-spec-pay'],
    leadSourceId: 'tax-src-inbound',
  },
};

export function demoFacultyToRecords(
  profiles: FacultyProfile[],
  engagements: Engagement[],
  taxonomies: FacultyTaxonomyOption[]
): FacultyRecord[] {
  const taxMap = new Map(taxonomies.map((t) => [t.id, t.label]));
  const countMap = new Map<string, number>();
  for (const e of engagements) {
    countMap.set(e.facultyId, (countMap.get(e.facultyId) ?? 0) + 1);
  }

  return profiles.map((p) => {
    const meta = DEMO_FACULTY_METADATA[p.id];
    const fullName = meta?.cleanName ?? p.fullName;
    const focusAreaIds = meta?.focusAreaIds ?? [];
    const specialityIds = meta?.specialityIds ?? [];
    const phoneCountryCode = meta?.phoneCountryCode ?? '';
    const phoneNumber = meta?.phoneNumber ?? '';

    return {
      id: p.id,
      organizationId: 'demo-org',
      referenceCode: meta?.referenceCode ?? `FAC-${p.id.toUpperCase()}`,
      salutation: meta?.salutation,
      fullName,
      biography: p.bioSummary,
      currentDesignation: p.title,
      currentCompany: p.organization,
      websiteDesignation: meta?.websiteDesignation ?? p.title,
      websiteCompany: meta?.websiteCompany ?? p.organization,
      linkedinUrl: meta?.linkedinUrl,
      industryId: meta?.industryId,
      email: p.email,
      phoneCountryCode,
      phoneNumber,
      individualLocation: meta?.individualLocation ?? `${p.city}, ${p.country}`,
      city: p.city,
      state: meta?.state,
      country: p.country,
      tierId: meta?.tierId,
      facultyTypeId: meta?.facultyTypeId,
      focusAreaIds,
      specialityIds,
      leadSourceId: meta?.leadSourceId,
      status: p.active ? 'Active' : 'Archived',
      engagementCount: countMap.get(p.id) ?? 0,
      normalizedFullName: normalizeFacultyName(fullName),
      normalizedEmail: normalizeEmail(p.email),
      normalizedLinkedinUrl: meta?.linkedinUrl
        ? normalizeLinkedinUrl(meta.linkedinUrl)
        : undefined,
      normalizedPhone: normalizePhoneForComparison(phoneCountryCode, phoneNumber) || undefined,
      searchTokens: buildFacultySearchTokens(
        {
          referenceCode: meta?.referenceCode ?? p.id,
          fullName,
          currentCompany: p.organization,
          websiteCompany: meta?.websiteCompany,
          currentDesignation: p.title,
          email: p.email,
          country: p.country,
          city: p.city,
          state: meta?.state,
          focusAreaIds,
          specialityIds,
        },
        taxMap
      ),
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
      createdBy: p.createdBy,
      updatedBy: p.updatedBy,
    };
  });
}

export function getTaxonomyOptionsByCategory(
  options: FacultyTaxonomyOption[],
  category: FacultyTaxonomyCategory,
  includeInactive = false
): FacultyTaxonomyOption[] {
  return options
    .filter((o) => o.category === category && (includeInactive || o.active))
    .sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label));
}

export interface SalutationChoice {
  value: string;
  label: string;
  archived?: boolean;
}

/**
 * Resolves salutation options from centralized Master Data ('salutation' category),
 * falling back cleanly to default SALUTATION_OPTIONS if none are configured yet,
 * and preserving any archived or legacy salutation stored on an existing profile.
 */
export function resolveSalutationChoices(
  taxonomies: FacultyTaxonomyOption[],
  currentValue?: string
): SalutationChoice[] {
  const allSalutations = getTaxonomyOptionsByCategory(taxonomies, 'salutation', true);
  const activeSalutations = allSalutations.filter((item) => item.active);

  const choices: SalutationChoice[] =
    activeSalutations.length > 0
      ? activeSalutations.map((item) => ({ value: item.label, label: item.label }))
      : SALUTATION_OPTIONS.map((label) => ({ value: label, label }));

  const trimmed = (currentValue ?? '').trim();
  if (
    trimmed &&
    !choices.some((c) => c.value.toLowerCase() === trimmed.toLowerCase())
  ) {
    const matchedArchived = allSalutations.find(
      (item) => item.label.toLowerCase() === trimmed.toLowerCase() || item.id === trimmed
    );
    choices.push({
      value: trimmed,
      label: matchedArchived ? `${matchedArchived.label} (Archived)` : `${trimmed} (Legacy)`,
      archived: true,
    });
  }

  return choices;
}
