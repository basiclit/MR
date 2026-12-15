/**
 * EngageOS Conceptual Data Model & TypeScript Definitions
 * Designed for replaceable persistence (Phase 1 demo dataset -> Phase 2+ relational/document DB).
 */

export type EntityId = string;

export type UserRole = 'Administrator' | 'Team Manager' | 'Team Member';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'AED' | 'SGD' | 'INR';

export type EngagementType = 'Commercial' | 'Pro bono';

export type FacultyCategory = 'Academic Faculty' | 'CXO' | 'Industry Mentor' | 'Visiting Practitioner';

export type DeliveryMode = 'In-Person' | 'Live Virtual' | 'Hybrid';

export type LeadStage =
  | 'Requirement Received'
  | 'Faculty Identification'
  | 'Outreach'
  | 'Discussion'
  | 'Negotiation / Pro Bono Confirmation'
  | 'Internal Approval'
  | 'Converted';

export type EngagementStatus =
  | 'Open'
  | 'Work In Progress'
  | 'Confirmed Upcoming'
  | 'In Execution'
  | 'Completed'
  | 'On Hold'
  | 'Cancelled';

export type ContractStatus =
  | 'Not Started'
  | 'Drafting'
  | 'Awaiting Signature'
  | 'Signed'
  | 'Not Required';

export type FinanceStatus =
  | 'Not Applicable'
  | 'Pending Invoice'
  | 'Invoice Submitted'
  | 'Payment Pending'
  | 'Partially Paid'
  | 'Cleared';

export type FeedbackStatus =
  | 'Not Due'
  | 'Awaiting Dispatch'
  | 'Sent'
  | 'Collected'
  | 'Reviewed';

export type WorkflowStage =
  | 'Requirement received'
  | 'Faculty identification'
  | 'Outreach'
  | 'Discussion'
  | 'Commercial negotiation or pro bono confirmation'
  | 'Internal approval'
  | 'Contract/LOE'
  | 'Session confirmation'
  | 'Session execution'
  | 'Feedback'
  | 'Financial clearance'
  | 'Closure';

export const WORKFLOW_STAGES: WorkflowStage[] = [
  'Requirement received',
  'Faculty identification',
  'Outreach',
  'Discussion',
  'Commercial negotiation or pro bono confirmation',
  'Internal approval',
  'Contract/LOE',
  'Session confirmation',
  'Session execution',
  'Feedback',
  'Financial clearance',
  'Closure',
];

export interface AuditMetadata {
  createdAt: string;
  updatedAt: string;
  createdBy: EntityId;
  updatedBy: EntityId;
}

export interface User extends AuditMetadata {
  id: EntityId;
  name: string;
  email: string;
  role: UserRole;
  teamId: EntityId;
  title: string;
  region: string;
  active: boolean;
}

export interface Team extends AuditMetadata {
  id: EntityId;
  name: string;
  region: string;
  managerId: EntityId;
  memberIds: EntityId[];
}

export interface FacultyProfile extends AuditMetadata {
  id: EntityId;
  fullName: string;
  title: string;
  organization: string;
  category: FacultyCategory;
  email: string;
  country: string;
  city: string;
  expertiseAreas: string[];
  preferredCurrency: CurrencyCode;
  standardHonorariumRate: number;
  proBonoEligible: boolean;
  bioSummary: string;
  active: boolean;
}

export interface Program extends AuditMetadata {
  id: EntityId;
  code: string;
  name: string;
  entityName: string;
  active: boolean;
}

export interface Cohort extends AuditMetadata {
  id: EntityId;
  code: string;
  name: string;
  programId: EntityId;
  entityName: string;
  country: string;
  startDate: string;
  endDate: string;
}

export interface Term extends AuditMetadata {
  id: EntityId;
  code: string;
  name: string;
  cohortId: EntityId;
  startDate: string;
  endDate: string;
}

/**
 * Snapshot of faculty attributes at the time of engagement creation so
 * historical records remain accurate if the faculty profile changes later.
 */
export interface FacultyEngagementSnapshot {
  facultyId: EntityId;
  fullNameAtTime: string;
  titleAtTime: string;
  organizationAtTime: string;
  countryAtTime: string;
}

export interface Engagement extends AuditMetadata {
  id: EntityId;
  referenceCode: string;
  title: string;
  facultyId: EntityId;
  facultySnapshot: FacultyEngagementSnapshot;
  entityName: string;
  programId: EntityId;
  cohortId: EntityId;
  termId: EntityId;
  country: string;
  engagementType: EngagementType;
  ownerUserId: EntityId;
  teamId: EntityId;
  workflowStage: WorkflowStage;
  leadStage: LeadStage;
  engagementStatus: EngagementStatus;
  contractStatus: ContractStatus;
  financeStatus: FinanceStatus;
  feedbackStatus: FeedbackStatus;
  currency: CurrencyCode;
  agreedHonorarium: number; // Always 0 for Pro bono
  reimbursableCap: number;
  notes: string;
  sourceWorkbookColumns?: Record<string, string | number | null>;
}

export interface Session extends AuditMetadata {
  id: EntityId;
  engagementId: EntityId;
  sessionNumber: number;
  topic: string;
  scheduledDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  durationMinutes: number;
  deliveryMode: DeliveryMode;
  locationOrLink: string;
  status: 'Scheduled' | 'Confirmation Pending' | 'Confirmed' | 'Completed' | 'Cancelled';
  ownerUserId: EntityId;
}

export interface FinanceRecord extends AuditMetadata {
  id: EntityId;
  engagementId: EntityId;
  cohortId: EntityId;
  currency: CurrencyCode;
  honorariumAmount: number;
  reimbursementAmount: number;
  totalPayable: number;
  paidAmount: number;
  outstandingAmount: number;
  invoiceNumber?: string;
  invoiceDueDate?: string;
  status: FinanceStatus;
  sourceWorkbookColumns?: Record<string, string | number | null>;
}

export interface Payment extends AuditMetadata {
  id: EntityId;
  financeRecordId: EntityId;
  engagementId: EntityId;
  currency: CurrencyCode;
  amount: number;
  paymentDate: string;
  referenceNumber: string;
  method: 'Wire Transfer' | 'ACH' | 'SEPA' | 'International Swift';
  status: 'Scheduled' | 'Processed' | 'Settled';
}

export interface Reimbursement extends AuditMetadata {
  id: EntityId;
  engagementId: EntityId;
  financeRecordId: EntityId;
  category: 'Travel' | 'Accommodation' | 'Materials' | 'Meals';
  currency: CurrencyCode;
  amount: number;
  submittedDate: string;
  approvalStatus: 'Pending Review' | 'Approved' | 'Paid';
}

export interface Contract extends AuditMetadata {
  id: EntityId;
  engagementId: EntityId;
  documentType: 'Letter of Engagement (LOE)' | 'Master Service Agreement' | 'Pro Bono Confirmation' | 'Addendum';
  documentNumber: string;
  status: ContractStatus;
  sentDate?: string;
  signedDate?: string;
  version: number;
}

export interface Communication extends AuditMetadata {
  id: EntityId;
  engagementId: EntityId;
  facultyId: EntityId;
  channel: 'Email' | 'Calendar Invite';
  subject: string;
  sentAt: string;
  status: 'Draft' | 'Sent' | 'Replied';
}

export interface Feedback extends AuditMetadata {
  id: EntityId;
  engagementId: EntityId;
  sessionId?: EntityId;
  cohortId: EntityId;
  status: FeedbackStatus;
  responseCount: number;
  averageRating?: number;
  dispatchedAt?: string;
}

export type TaskPriority = 'High' | 'Medium' | 'Low';

export type ActionTaskCategory =
  | 'Contract Awaiting Signature'
  | 'Session Confirmation'
  | 'Invoice Awaiting Submission'
  | 'Payment Follow-up'
  | 'Feedback Dispatch'
  | 'Overdue Operational Task';

export interface Task extends AuditMetadata {
  id: EntityId;
  engagementId: EntityId;
  title: string;
  category: ActionTaskCategory;
  priority: TaskPriority;
  dueDate: string;
  assignedUserId: EntityId;
  completed: boolean;
  overdue: boolean;
}

export interface ImportHistory extends AuditMetadata {
  id: EntityId;
  fileName: string;
  format: 'XLSX' | 'CSV';
  worksheetsDetected: string[];
  totalRowsProcessed: number;
  createdCount: number;
  updatedCount: number;
  skippedDuplicateCount: number;
  errorCount: number;
  status: 'Completed' | 'Completed with Warnings' | 'Failed';
}

export interface AuditLog {
  id: EntityId;
  entityType: string;
  entityId: EntityId;
  action: 'CREATE' | 'UPDATE' | 'STATUS_CHANGE' | 'IMPORT' | 'EXPORT';
  actorUserId: EntityId;
  timestamp: string;
  summary: string;
}

export type AccountStatus = 'Active' | 'Disabled';
export type WorkspaceMode = 'live' | 'demo';
export type DateRangePreset =
  | 'this_month'
  | 'last_month'
  | 'this_quarter'
  | 'this_year'
  | 'all_time'
  | 'custom';

export interface OrganizationRecord {
  id: EntityId;
  name: string;
  slug: string;
  status: 'Active' | 'Suspended';
  createdAt: string;
  updatedAt: string;
  createdBy: EntityId;
  updatedBy: EntityId;
}

export interface UserProfileRecord {
  uid: EntityId;
  fullName: string;
  email: string;
  photoUrl?: string;
  organizationId: EntityId;
  teamIds: EntityId[];
  primaryTeamId?: EntityId;
  role: UserRole;
  accountStatus: AccountStatus;
  inviteId?: EntityId;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
}

export interface MemberDirectoryEntry {
  uid: EntityId;
  fullName: string;
  organizationId: EntityId;
  teamIds: EntityId[];
  primaryTeamId?: EntityId;
  role: UserRole;
  accountStatus: AccountStatus;
  updatedAt: string;
}

export interface AuthorizedInviteRecord {
  id: EntityId;
  email: string;
  fullName: string;
  organizationId: EntityId;
  teamIds: EntityId[];
  primaryTeamId?: EntityId;
  role: UserRole;
  status: 'Pending' | 'Claimed' | 'Revoked';
  claimedByUid?: EntityId;
  createdAt: string;
  updatedAt: string;
  createdBy: EntityId;
  updatedBy: EntityId;
}

export interface LiveTeamRecord {
  id: EntityId;
  name: string;
  region: string;
  organizationId: EntityId;
  managerId?: EntityId;
  memberIds: EntityId[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: EntityId;
  updatedBy: EntityId;
}

export type AuditAction =
  | 'CREATE'
  | 'UPDATE'
  | 'ARCHIVE'
  | 'RESTORE'
  | 'DUPLICATE_OVERRIDE'
  | 'ASSIGNMENT_CHANGE'
  | 'STATUS_CHANGE'
  | 'FINANCE_CHANGE'
  | 'ROLE_CHANGE'
  | 'RELATIONSHIP_CHANGE'
  | 'STARTER_CONFIG'
  | 'IMPORT'
  | 'EXPORT'
  | 'AUTH_EVENT';

export interface AuditLogEntry {
  id: EntityId;
  organizationId: EntityId;
  entityType: string;
  entityId: EntityId;
  action: AuditAction;
  actorUserId: EntityId;
  timestamp: string;
  summary: string;
  previousSummary?: string;
  updatedSummary?: string;
}

export type FacultyProfileStatus = 'Active' | 'Archived';

export type FacultyTaxonomyCategory =
  | 'salutation'
  | 'industry'
  | 'tier'
  | 'facultyType'
  | 'focusArea'
  | 'speciality'
  | 'leadSource';

export interface FacultyTaxonomyOption {
  id: EntityId;
  organizationId: EntityId;
  category: FacultyTaxonomyCategory;
  label: string;
  code?: string;
  description?: string;
  sortOrder: number;
  aliases?: string[];
  parentOptionIds?: EntityId[];
  normalizedLabel?: string;
  active: boolean;
  archivedAt?: string;
  archivedBy?: EntityId;
  createdAt: string;
  updatedAt: string;
  createdBy: EntityId;
  updatedBy: EntityId;
}

// ---------------------------------------------------------------------------
// Phase 2C: Centralized Master Data Management Models
// ---------------------------------------------------------------------------

export type MasterDataSectionId =
  | 'academic'
  | 'faculty'
  | 'engagement'
  | 'locations'
  | 'finance'
  | 'workflow';

export interface MasterEntityRecord extends AuditMetadata {
  id: EntityId;
  organizationId: EntityId;
  name: string;
  code?: string;
  description?: string;
  country?: string;
  defaultCurrency?: string;
  sortOrder: number;
  aliases?: string[];
  normalizedName?: string;
  active: boolean;
  archivedAt?: string;
  archivedBy?: EntityId;
}

export interface MasterProgramRecord extends AuditMetadata {
  id: EntityId;
  organizationId: EntityId;
  name: string;
  code?: string;
  entityIds: EntityId[];
  primaryEntityId?: EntityId;
  description?: string;
  startDate?: string;
  endDate?: string;
  sortOrder: number;
  aliases?: string[];
  normalizedName?: string;
  active: boolean;
  archivedAt?: string;
  archivedBy?: EntityId;
}

export interface MasterCohortRecord extends AuditMetadata {
  id: EntityId;
  organizationId: EntityId;
  name: string;
  code?: string;
  programId?: EntityId;
  entityId?: EntityId;
  locationId?: EntityId;
  locationLabel?: string;
  startDate?: string;
  endDate?: string;
  description?: string;
  sortOrder: number;
  aliases?: string[];
  normalizedName?: string;
  active: boolean;
  archivedAt?: string;
  archivedBy?: EntityId;
}

export interface MasterTermRecord extends AuditMetadata {
  id: EntityId;
  organizationId: EntityId;
  name: string;
  code?: string;
  cohortIds: EntityId[];
  primaryCohortId?: EntityId;
  locationId?: EntityId;
  locationLabel?: string;
  startDate?: string;
  endDate?: string;
  description?: string;
  sortOrder: number;
  aliases?: string[];
  normalizedName?: string;
  active: boolean;
  archivedAt?: string;
  archivedBy?: EntityId;
}

export type EngagementMasterCategory =
  | 'engagementType'
  | 'engagementCategory'
  | 'sessionFormat'
  | 'deliveryMode'
  | 'engagementLeadSource'
  | 'partnerOrganization'
  | 'taskCategory';

export interface MasterEngagementOption extends AuditMetadata {
  id: EntityId;
  organizationId: EntityId;
  category: EngagementMasterCategory;
  label: string;
  code?: string;
  description?: string;
  country?: string;
  systemCode?: string;
  isSystem: boolean;
  sortOrder: number;
  aliases?: string[];
  normalizedLabel?: string;
  active: boolean;
  archivedAt?: string;
  archivedBy?: EntityId;
}

export type MasterLocationType = 'Campus' | 'Executive Hub' | 'Partner Venue' | 'Virtual Hub';

export interface MasterLocationRecord extends AuditMetadata {
  id: EntityId;
  organizationId: EntityId;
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
  sortOrder: number;
  aliases?: string[];
  normalizedName?: string;
  active: boolean;
  archivedAt?: string;
  archivedBy?: EntityId;
}

export type FinanceConfigCategory =
  | 'currency'
  | 'paymentTerm'
  | 'expenseCategory'
  | 'paymentMethod'
  | 'financialDocCategory'
  | 'entityFinanceDefault';

export type PaymentRuleType = 'UPON_RECEIPT' | 'NET_DAYS' | 'MILESTONE_BASED' | 'CUSTOM';

export type PaymentTriggerEvent =
  | 'AFTER_INVOICE_RECEIPT'
  | 'AFTER_SESSION_COMPLETION'
  | 'ON_LOE_SIGNATURE'
  | 'UPON_RECEIPT';

export interface MasterFinanceConfigRecord extends AuditMetadata {
  id: EntityId;
  organizationId: EntityId;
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
  entityId?: EntityId;
  defaultCurrencyCode?: string;
  defaultPaymentTermId?: EntityId;
  sortOrder: number;
  aliases?: string[];
  normalizedKey?: string;
  active: boolean;
  archivedAt?: string;
  archivedBy?: EntityId;
}

export type WorkflowStatusGroup =
  | 'leadStage'
  | 'engagementStatus'
  | 'sessionStatus'
  | 'contractStatus'
  | 'invoiceStatus'
  | 'paymentStatus'
  | 'feedbackStatus'
  | 'taskStatus';

export type WorkflowColorToken = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export interface MasterWorkflowStatusRecord extends AuditMetadata {
  id: EntityId;
  organizationId: EntityId;
  group: WorkflowStatusGroup;
  systemCode: string;
  label: string;
  description?: string;
  sortOrder: number;
  colorToken: WorkflowColorToken;
  isSystem: boolean;
  isTerminal: boolean;
  aliases?: string[];
  normalizedLabel?: string;
  active: boolean;
  archivedAt?: string;
  archivedBy?: EntityId;
}

export interface MasterDataDataset {
  entities: MasterEntityRecord[];
  programs: MasterProgramRecord[];
  cohorts: MasterCohortRecord[];
  terms: MasterTermRecord[];
  engagementOptions: MasterEngagementOption[];
  locations: MasterLocationRecord[];
  financeConfigs: MasterFinanceConfigRecord[];
  workflowStatuses: MasterWorkflowStatusRecord[];
}

/**
 * Phase 2B Master Faculty Profile Schema
 * Supports all Excel workbook columns independently plus institutional & future-import metadata.
 * Never stores engagement-specific or financial transaction fields.
 */
export interface FacultyRecord extends AuditMetadata {
  id: EntityId;
  organizationId: EntityId;
  referenceCode: string; // Human-readable FAC-XXXXXXXX (UUID/entropy-derived)
  // Section A: Basic Information
  salutation?: string; // Excel: Title
  fullName: string; // Excel: Faculty Name (only mandatory user-entered field)
  photoUrl?: string;
  biography?: string;
  // Section B: Professional Information
  currentDesignation?: string; // Excel: Current Designation
  currentCompany?: string; // Excel: Current Company
  websiteDesignation?: string; // Excel: Designation for Website (independent)
  websiteCompany?: string; // Excel: Company for Website (independent)
  linkedinUrl?: string; // Excel: LinkedIn Url
  industryId?: EntityId; // Excel: Industry Type (configurable taxonomy ID or raw legacy value)
  // Section C: Contact & Location
  email?: string; // Excel: Email
  secondaryEmail?: string;
  phoneCountryCode?: string; // Excel: Country Code (stored as string to preserve '+' and leading zeros)
  phoneNumber?: string; // Excel: Contact No. (stored as string to preserve formatting/leading zeros)
  alternatePhoneCountryCode?: string;
  alternatePhoneNumber?: string;
  individualLocation?: string; // Excel: Individual Location (State)
  city?: string;
  state?: string; // Excel: State
  country?: string; // Excel: Country
  // Section D: Classification
  tierId?: EntityId; // Excel: Tiering
  facultyTypeId?: EntityId; // Excel: Master Type
  focusAreaIds: EntityId[]; // Excel: Focus Area (multi-select)
  specialityIds: EntityId[]; // Excel: Speciality (multi-select)
  leadSourceId?: EntityId; // Original faculty acquisition source
  // Section E: Operational Metadata
  notes?: string; // General faculty notes (never engagement-specific remarks)
  status: FacultyProfileStatus;
  engagementCount: number; // Cached count (0 until Phase 3 engagements link here)
  archivedAt?: string;
  archivedBy?: EntityId;
  // Duplicate & Excel Import Compatibility Metadata
  duplicateOverrideReason?: string;
  importBatchId?: string;
  sourceRecordRef?: string;
  sourceWorksheet?: string;
  // Normalized Query & Duplicate Indexing Fields
  normalizedFullName?: string;
  normalizedEmail?: string;
  normalizedSecondaryEmail?: string;
  normalizedLinkedinUrl?: string;
  normalizedPhone?: string;
  normalizedAlternatePhone?: string;
  searchTokens: string[];
  schemaVersion?: number;
}

export interface FacultyFormInput {
  salutation: string;
  fullName: string;
  photoUrl: string;
  biography: string;
  currentDesignation: string;
  currentCompany: string;
  websiteDesignation: string;
  websiteCompany: string;
  linkedinUrl: string;
  industryId: string;
  email: string;
  secondaryEmail: string;
  phoneCountryCode: string;
  phoneNumber: string;
  alternatePhoneCountryCode: string;
  alternatePhoneNumber: string;
  individualLocation: string;
  city: string;
  state: string;
  country: string;
  tierId: string;
  facultyTypeId: string;
  focusAreaIds: string[];
  specialityIds: string[];
  leadSourceId: string;
  notes: string;
  status: FacultyProfileStatus;
}

export type FacultySortOption = 'name_asc' | 'recently_added' | 'recently_updated';

export interface FacultyFilterState {
  search: string;
  country: string;
  industryId: string;
  tierId: string;
  facultyTypeId: string;
  focusAreaId: string;
  specialityId: string;
  leadSourceId: string;
  status: FacultyProfileStatus | 'All';
  sortBy: FacultySortOption;
}

export type DuplicateMatchReason =
  | 'Exact Email Match'
  | 'Exact LinkedIn URL Match'
  | 'Exact Phone Number Match'
  | 'Similar Name & Company Match'
  | 'Similar Name & Location Match';

export interface FacultyDuplicateMatch {
  faculty: FacultyRecord;
  confidence: 'high' | 'medium';
  reasons: DuplicateMatchReason[];
}

export interface DashboardFilters {
  dateFrom: string;
  dateTo: string;
  datePreset?: DateRangePreset;
  entityName: string;
  programId: string;
  cohortId: string;
  termId: string;
  country: string;
  teamMemberId: string;
  engagementType: 'All' | EngagementType;
  searchQuery: string;
}

export interface CurrencyAmount {
  currency: CurrencyCode;
  amount: number;
}

export interface DashboardMetrics {
  sessionsCompletedThisMonth: number;
  openEngagements: number;
  workInProgressEngagements: number;
  confirmedUpcomingEngagements: number;
  pendingPaymentsCount: number;
  outstandingByCurrency: CurrencyAmount[];
  commercialEngagementsCount: number;
  proBonoEngagementsCount: number;
}

export interface CohortFinancialRow {
  cohortId: EntityId;
  cohortName: string;
  programName: string;
  currency: CurrencyCode;
  outstandingAmount: number;
  completedPaymentsAmount: number;
  pendingInvoicesCount: number;
  pendingLoesCount: number;
  engagementCount: number;
}

export interface TeamWorkloadRow {
  userId: EntityId;
  name: string;
  role: UserRole;
  teamName: string;
  assignedEngagements: number;
  completedSessions: number;
  openTasks: number;
  overdueTasks: number;
}

export interface SessionActivityPoint {
  periodLabel: string;
  sortKey: string;
  completed: number;
  upcoming: number;
}

export interface PipelineBreakdownItem {
  status: EngagementStatus;
  count: number;
  percentage: number;
}

export type AppRouteId =
  | 'overview'
  | 'engagements'
  | 'faculty-directory'
  | 'calendar'
  | 'finance'
  | 'contracts-documents'
  | 'communications'
  | 'feedback'
  | 'team-management'
  | 'reports-analytics'
  | 'import-export'
  | 'master-data'
  | 'settings';

export interface WorksheetColumnMapping {
  worksheet: 'Engagement Tracker' | 'Finance Tracker';
  sourceColumn: string;
  targetModelField: string;
  required: boolean;
  notes: string;
}
