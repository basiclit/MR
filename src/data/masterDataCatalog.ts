import {
  EngagementMasterCategory,
  FinanceConfigCategory,
  MasterDataSectionId,
  MasterLocationType,
  PaymentRuleType,
  PaymentTriggerEvent,
  WorkflowColorToken,
  WorkflowStatusGroup,
} from '../types/engageos';

export const MASTER_DATA_SECTIONS: Array<{
  id: MasterDataSectionId;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'academic',
    label: 'Academic Structure',
    shortLabel: 'Academic',
    description: 'Institutional Entities, Programs, Cohorts, and Terms with cascading relationships.',
  },
  {
    id: 'faculty',
    label: 'Faculty Classifications',
    shortLabel: 'Faculty',
    description: 'Centralized salutations, industries, tiers, master types, focus areas, specialities, and lead sources.',
  },
  {
    id: 'engagement',
    label: 'Engagement Config',
    shortLabel: 'Engagement',
    description: 'Engagement types (Commercial / Pro Bono), session formats, delivery modes, partner orgs, and tasks.',
  },
  {
    id: 'locations',
    label: 'Locations & Geography',
    shortLabel: 'Locations',
    description: 'Institutional campuses, executive hubs, partner venues, countries, and IANA time zones.',
  },
  {
    id: 'finance',
    label: 'Finance Config',
    shortLabel: 'Finance',
    description: 'Reference currencies, payment terms, expense categories, payment methods, and entity defaults.',
  },
  {
    id: 'workflow',
    label: 'Workflow Config',
    shortLabel: 'Workflow',
    description: 'Status vocabularies across lead, engagement, session, contract, billing, feedback, and task workflows.',
  },
];

export const ENGAGEMENT_CATEGORY_META: Record<
  EngagementMasterCategory,
  {
    label: string;
    singular: string;
    description: string;
    supportsCountry?: boolean;
  }
> = {
  engagementType: {
    label: 'Engagement Types',
    singular: 'Engagement Type',
    description: 'Core commercial vs. pro bono financial classification. System types cannot be deleted or archived.',
  },
  engagementCategory: {
    label: 'Engagement Categories',
    singular: 'Engagement Category',
    description: 'Programmatic or operational classification (e.g., Masterclass, Workshop, Advisory).',
  },
  sessionFormat: {
    label: 'Session Formats',
    singular: 'Session Format',
    description: 'Pedagogical structure of individual delivery sessions (e.g., Keynote, Fireside Chat, Lab).',
  },
  deliveryMode: {
    label: 'Delivery Modes',
    singular: 'Delivery Mode',
    description: 'Logistics modality for sessions (In-Person, Live Online, Hybrid).',
  },
  engagementLeadSource: {
    label: 'Engagement Lead Sources',
    singular: 'Engagement Lead Source',
    description: 'Origination channel for a specific engagement request or mandate.',
  },
  partnerOrganization: {
    label: 'Client / Partner Orgs',
    singular: 'Partner Organization',
    description: 'External corporate sponsors, co-host institutions, or client partners.',
    supportsCountry: true,
  },
  taskCategory: {
    label: 'Task Categories',
    singular: 'Task Category',
    description: 'Standardized operational task groupings for engagement coordination.',
  },
};

export const LOCATION_TYPES: MasterLocationType[] = [
  'Campus',
  'Executive Hub',
  'Partner Venue',
  'Virtual Hub',
];

export const FINANCE_CATEGORY_META: Record<
  FinanceConfigCategory,
  {
    label: string;
    singular: string;
    description: string;
  }
> = {
  currency: {
    label: 'Supported Currencies',
    singular: 'Currency',
    description: 'ISO 4217 currencies and decimal precision rules available for commercial engagements.',
  },
  paymentTerm: {
    label: 'Payment Terms',
    singular: 'Payment Term',
    description: 'Structured settlement timelines separating system calculation rules from display labels.',
  },
  expenseCategory: {
    label: 'Expense Categories',
    singular: 'Expense Category',
    description: 'Approved reimbursement categories such as Airfare, Lodging, Visa, or Local Transit.',
  },
  paymentMethod: {
    label: 'Payment Methods',
    singular: 'Payment Method',
    description: 'Settlement rails supported by institutional finance operations.',
  },
  financialDocCategory: {
    label: 'Document Categories',
    singular: 'Document Category',
    description: 'Required compliance and tax document categories attached to invoices or payouts.',
  },
  entityFinanceDefault: {
    label: 'Entity Finance Defaults',
    singular: 'Entity Finance Default',
    description: 'Default currency and payment term reference assigned per legal institutional entity.',
  },
};

export const PAYMENT_RULE_TYPES: Array<{ value: PaymentRuleType; label: string; description: string }> = [
  { value: 'UPON_RECEIPT', label: 'Upon Receipt', description: 'Due immediately upon verified invoice receipt.' },
  { value: 'NET_DAYS', label: 'Net Days', description: 'Due a fixed number of calendar days after trigger.' },
  { value: 'MILESTONE_BASED', label: 'Milestone Based', description: 'Tied to delivery milestone or LOE completion.' },
  { value: 'CUSTOM', label: 'Custom Rule', description: 'Manual finance review schedule.' },
];

export const PAYMENT_TRIGGER_EVENTS: Array<{ value: PaymentTriggerEvent; label: string }> = [
  { value: 'AFTER_INVOICE_RECEIPT', label: 'After Invoice Receipt' },
  { value: 'AFTER_SESSION_COMPLETION', label: 'After Session Completion' },
  { value: 'ON_LOE_SIGNATURE', label: 'On LOE Signature' },
  { value: 'UPON_RECEIPT', label: 'Upon Receipt' },
];

export const WORKFLOW_GROUP_META: Record<
  WorkflowStatusGroup,
  {
    label: string;
    singular: string;
    description: string;
  }
> = {
  leadStage: {
    label: 'Faculty / Lead Stage',
    singular: 'Lead Stage',
    description: 'Outreach and qualification stage before engagement confirmation.',
  },
  engagementStatus: {
    label: 'Engagement Status',
    singular: 'Engagement Status',
    description: 'Primary lifecycle state of a faculty engagement record.',
  },
  sessionStatus: {
    label: 'Session Status',
    singular: 'Session Status',
    description: 'Scheduling and delivery state for individual academic sessions.',
  },
  contractStatus: {
    label: 'Contract / LOE Status',
    singular: 'Contract Status',
    description: 'Letter of Engagement drafting, legal review, and signature progress.',
  },
  invoiceStatus: {
    label: 'Invoice Status',
    singular: 'Invoice Status',
    description: 'Supplier invoice collection and finance verification status.',
  },
  paymentStatus: {
    label: 'Payment Status',
    singular: 'Payment Status',
    description: 'Treasury disbursement and payout settlement progress.',
  },
  feedbackStatus: {
    label: 'Feedback Status',
    singular: 'Feedback Status',
    description: 'Student and academic team post-session evaluation status.',
  },
  taskStatus: {
    label: 'Task Status',
    singular: 'Task Status',
    description: 'Operational checklist progress for coordinators and managers.',
  },
};

export const WORKFLOW_COLOR_TOKENS: Array<{
  value: WorkflowColorToken;
  label: string;
  dotClass: string;
  badgeClass: string;
}> = [
  {
    value: 'neutral',
    label: 'Neutral',
    dotClass: 'bg-slate-400',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  {
    value: 'info',
    label: 'Info',
    dotClass: 'bg-sky-500',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  {
    value: 'success',
    label: 'Success',
    dotClass: 'bg-emerald-500',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    value: 'warning',
    label: 'Warning',
    dotClass: 'bg-amber-500',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  {
    value: 'danger',
    label: 'Danger',
    dotClass: 'bg-rose-500',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
];

export interface CurrencyCatalogEntry {
  code: string;
  label: string;
  symbol: string;
  decimalPlaces: number;
  operatingRegion: string;
}

export const CURRENCY_CATALOG: CurrencyCatalogEntry[] = [
  { code: 'USD', label: 'US Dollar', symbol: '$', decimalPlaces: 2, operatingRegion: 'United States / Global' },
  { code: 'EUR', label: 'Euro', symbol: '€', decimalPlaces: 2, operatingRegion: 'Eurozone' },
  { code: 'GBP', label: 'British Pound', symbol: '£', decimalPlaces: 2, operatingRegion: 'United Kingdom' },
  { code: 'AED', label: 'UAE Dirham', symbol: 'AED', decimalPlaces: 2, operatingRegion: 'United Arab Emirates' },
  { code: 'SGD', label: 'Singapore Dollar', symbol: 'S$', decimalPlaces: 2, operatingRegion: 'Singapore' },
  { code: 'INR', label: 'Indian Rupee', symbol: '₹', decimalPlaces: 2, operatingRegion: 'India' },
  { code: 'CHF', label: 'Swiss Franc', symbol: 'CHF', decimalPlaces: 2, operatingRegion: 'Switzerland' },
  { code: 'CAD', label: 'Canadian Dollar', symbol: 'C$', decimalPlaces: 2, operatingRegion: 'Canada' },
  { code: 'AUD', label: 'Australian Dollar', symbol: 'A$', decimalPlaces: 2, operatingRegion: 'Australia' },
  { code: 'JPY', label: 'Japanese Yen', symbol: '¥', decimalPlaces: 0, operatingRegion: 'Japan' },
  { code: 'HKD', label: 'Hong Kong Dollar', symbol: 'HK$', decimalPlaces: 2, operatingRegion: 'Hong Kong' },
  { code: 'SAR', label: 'Saudi Riyal', symbol: 'SAR', decimalPlaces: 2, operatingRegion: 'Saudi Arabia' },
  { code: 'QAR', label: 'Qatari Riyal', symbol: 'QAR', decimalPlaces: 2, operatingRegion: 'Qatar' },
  { code: 'KWD', label: 'Kuwaiti Dinar', symbol: 'KWD', decimalPlaces: 3, operatingRegion: 'Kuwait' },
  { code: 'BHD', label: 'Bahraini Dinar', symbol: 'BHD', decimalPlaces: 3, operatingRegion: 'Bahrain' },
  { code: 'OMR', label: 'Omani Rial', symbol: 'OMR', decimalPlaces: 3, operatingRegion: 'Oman' },
];

export interface TimeZoneCatalogEntry {
  zone: string;
  label: string;
  countryIso2?: string;
}

export const TIMEZONE_CATALOG: TimeZoneCatalogEntry[] = [
  { zone: 'Asia/Dubai', label: 'Asia/Dubai (GST +04:00)', countryIso2: 'AE' },
  { zone: 'Asia/Singapore', label: 'Asia/Singapore (SGT +08:00)', countryIso2: 'SG' },
  { zone: 'Asia/Kolkata', label: 'Asia/Kolkata (IST +05:30)', countryIso2: 'IN' },
  { zone: 'Europe/London', label: 'Europe/London (GMT/BST)', countryIso2: 'GB' },
  { zone: 'Europe/Berlin', label: 'Europe/Berlin (CET/CEST)', countryIso2: 'DE' },
  { zone: 'Europe/Paris', label: 'Europe/Paris (CET/CEST)', countryIso2: 'FR' },
  { zone: 'Europe/Madrid', label: 'Europe/Madrid (CET/CEST)', countryIso2: 'ES' },
  { zone: 'Europe/Milan', label: 'Europe/Milan (CET/CEST)', countryIso2: 'IT' },
  { zone: 'Europe/Zurich', label: 'Europe/Zurich (CET/CEST)', countryIso2: 'CH' },
  { zone: 'Europe/Amsterdam', label: 'Europe/Amsterdam (CET/CEST)', countryIso2: 'NL' },
  { zone: 'America/New_York', label: 'America/New_York (EST/EDT)', countryIso2: 'US' },
  { zone: 'America/Chicago', label: 'America/Chicago (CST/CDT)', countryIso2: 'US' },
  { zone: 'America/Los_Angeles', label: 'America/Los_Angeles (PST/PDT)', countryIso2: 'US' },
  { zone: 'America/Toronto', label: 'America/Toronto (EST/EDT)', countryIso2: 'CA' },
  { zone: 'America/Sao_Paulo', label: 'America/Sao_Paulo (BRT)', countryIso2: 'BR' },
  { zone: 'Asia/Tokyo', label: 'Asia/Tokyo (JST +09:00)', countryIso2: 'JP' },
  { zone: 'Asia/Seoul', label: 'Asia/Seoul (KST +09:00)', countryIso2: 'KR' },
  { zone: 'Asia/Hong_Kong', label: 'Asia/Hong_Kong (HKT +08:00)', countryIso2: 'HK' },
  { zone: 'Asia/Riyadh', label: 'Asia/Riyadh (AST +03:00)', countryIso2: 'SA' },
  { zone: 'Asia/Qatar', label: 'Asia/Qatar (AST +03:00)', countryIso2: 'QA' },
  { zone: 'Australia/Sydney', label: 'Australia/Sydney (AEST/AEDT)', countryIso2: 'AU' },
  { zone: 'Africa/Johannesburg', label: 'Africa/Johannesburg (SAST +02:00)', countryIso2: 'ZA' },
  { zone: 'Africa/Nairobi', label: 'Africa/Nairobi (EAT +03:00)', countryIso2: 'KE' },
  { zone: 'UTC', label: 'UTC (Coordinated Universal Time)' },
];

export const STARTER_ENGAGEMENT_OPTIONS: Array<{
  id: string;
  category: EngagementMasterCategory;
  label: string;
  code?: string;
  systemCode?: string;
  isSystem: boolean;
  sortOrder: number;
  description?: string;
  aliases?: string[];
  country?: string;
}> = [
  {
    id: 'engopt-type-commercial',
    category: 'engagementType',
    label: 'Commercial',
    code: 'COM',
    systemCode: 'COMMERCIAL',
    isSystem: true,
    sortOrder: 10,
    description: 'Paid faculty or practitioner engagement with agreed honorarium.',
    aliases: ['Paid', 'Honorarium'],
  },
  {
    id: 'engopt-type-probono',
    category: 'engagementType',
    label: 'Pro Bono',
    code: 'PB',
    systemCode: 'PRO_BONO',
    isSystem: true,
    sortOrder: 20,
    description: 'Unpaid guest lecture, mentorship, or institutional partnership session.',
    aliases: ['Pro bono', 'Unpaid', 'Complimentary'],
  },
  { id: 'engopt-cat-masterclass', category: 'engagementCategory', label: 'Masterclass', code: 'MC', isSystem: false, sortOrder: 10 },
  { id: 'engopt-cat-course', category: 'engagementCategory', label: 'Full Course Module', code: 'MOD', isSystem: false, sortOrder: 20 },
  { id: 'engopt-cat-workshop', category: 'engagementCategory', label: 'Executive Workshop', code: 'WKS', isSystem: false, sortOrder: 30 },
  { id: 'engopt-cat-mentoring', category: 'engagementCategory', label: 'Venture Mentoring', code: 'MEN', isSystem: false, sortOrder: 40 },
  { id: 'engopt-cat-jury', category: 'engagementCategory', label: 'Capstone Jury / Panel', code: 'JURY', isSystem: false, sortOrder: 50 },

  { id: 'engopt-fmt-keynote', category: 'sessionFormat', label: 'Keynote Lecture', code: 'KEY', isSystem: false, sortOrder: 10 },
  { id: 'engopt-fmt-fireside', category: 'sessionFormat', label: 'Fireside Chat', code: 'FS', isSystem: false, sortOrder: 20 },
  { id: 'engopt-fmt-case', category: 'sessionFormat', label: 'Case Study Debrief', code: 'CASE', isSystem: false, sortOrder: 30 },
  { id: 'engopt-fmt-lab', category: 'sessionFormat', label: 'Hands-on Lab', code: 'LAB', isSystem: false, sortOrder: 40 },
  { id: 'engopt-fmt-office', category: 'sessionFormat', label: '1:1 Office Hours', code: 'OH', isSystem: false, sortOrder: 50 },

  { id: 'engopt-mode-inperson', category: 'deliveryMode', label: 'In-Person', code: 'IP', isSystem: false, sortOrder: 10, aliases: ['Offline', 'On Campus'] },
  { id: 'engopt-mode-online', category: 'deliveryMode', label: 'Live Online', code: 'ONL', isSystem: false, sortOrder: 20, aliases: ['Virtual', 'Zoom', 'Remote'] },
  { id: 'engopt-mode-hybrid', category: 'deliveryMode', label: 'Hybrid', code: 'HYB', isSystem: false, sortOrder: 30 },

  { id: 'engopt-src-academic', category: 'engagementLeadSource', label: 'Academic Dean Nomination', isSystem: false, sortOrder: 10 },
  { id: 'engopt-src-faculty-rebook', category: 'engagementLeadSource', label: 'Returning Faculty Re-booking', isSystem: false, sortOrder: 20 },
  { id: 'engopt-src-partner', category: 'engagementLeadSource', label: 'Corporate Partner Referral', isSystem: false, sortOrder: 30 },

  { id: 'engopt-partner-finhub', category: 'partnerOrganization', label: 'DIFC Innovation Hub', code: 'DIFC', isSystem: false, sortOrder: 10, country: 'United Arab Emirates' },
  { id: 'engopt-partner-sgtech', category: 'partnerOrganization', label: 'SGTech Enterprise Alliance', code: 'SGT', isSystem: false, sortOrder: 20, country: 'Singapore' },

  { id: 'engopt-task-loe', category: 'taskCategory', label: 'LOE & Contracting', isSystem: false, sortOrder: 10 },
  { id: 'engopt-task-travel', category: 'taskCategory', label: 'Travel & Hospitality', isSystem: false, sortOrder: 20 },
  { id: 'engopt-task-brief', category: 'taskCategory', label: 'Academic Briefing & Deck', isSystem: false, sortOrder: 30 },
  { id: 'engopt-task-payout', category: 'taskCategory', label: 'Invoice & Payout Follow-up', isSystem: false, sortOrder: 40 },
];

export const STARTER_FINANCE_CONFIGS: Array<{
  id: string;
  category: FinanceConfigCategory;
  label: string;
  code?: string;
  symbol?: string;
  decimalPlaces?: number;
  operatingRegion?: string;
  isDefault?: boolean;
  systemRuleType?: PaymentRuleType;
  daysOffset?: number;
  triggerEvent?: PaymentTriggerEvent;
  description?: string;
  sortOrder: number;
}> = [
  { id: 'fin-cur-usd', category: 'currency', label: 'US Dollar', code: 'USD', symbol: '$', decimalPlaces: 2, operatingRegion: 'Global / North America', isDefault: true, sortOrder: 10 },
  { id: 'fin-cur-aed', category: 'currency', label: 'UAE Dirham', code: 'AED', symbol: 'AED', decimalPlaces: 2, operatingRegion: 'Middle East Hub', isDefault: false, sortOrder: 20 },
  { id: 'fin-cur-sgd', category: 'currency', label: 'Singapore Dollar', code: 'SGD', symbol: 'S$', decimalPlaces: 2, operatingRegion: 'Asia-Pacific Hub', isDefault: false, sortOrder: 30 },
  { id: 'fin-cur-gbp', category: 'currency', label: 'British Pound', code: 'GBP', symbol: '£', decimalPlaces: 2, operatingRegion: 'United Kingdom', isDefault: false, sortOrder: 40 },
  { id: 'fin-cur-eur', category: 'currency', label: 'Euro', code: 'EUR', symbol: '€', decimalPlaces: 2, operatingRegion: 'Europe', isDefault: false, sortOrder: 50 },
  { id: 'fin-cur-inr', category: 'currency', label: 'Indian Rupee', code: 'INR', symbol: '₹', decimalPlaces: 2, operatingRegion: 'India', isDefault: false, sortOrder: 60 },

  { id: 'fin-term-net30', category: 'paymentTerm', label: 'Net 30 Days after Invoice', code: 'NET30', systemRuleType: 'NET_DAYS', daysOffset: 30, triggerEvent: 'AFTER_INVOICE_RECEIPT', sortOrder: 10 },
  { id: 'fin-term-net15', category: 'paymentTerm', label: 'Net 15 Days after Session', code: 'NET15', systemRuleType: 'NET_DAYS', daysOffset: 15, triggerEvent: 'AFTER_SESSION_COMPLETION', sortOrder: 20 },
  { id: 'fin-term-receipt', category: 'paymentTerm', label: 'Due Upon Receipt', code: 'RECEIPT', systemRuleType: 'UPON_RECEIPT', daysOffset: 0, triggerEvent: 'UPON_RECEIPT', sortOrder: 30 },
  { id: 'fin-term-loe50', category: 'paymentTerm', label: '50% on LOE / 50% on Completion', code: 'SPLIT50', systemRuleType: 'MILESTONE_BASED', daysOffset: 14, triggerEvent: 'ON_LOE_SIGNATURE', sortOrder: 40 },

  { id: 'fin-exp-airfare', category: 'expenseCategory', label: 'Airfare & Rail Travel', code: 'TRV', sortOrder: 10 },
  { id: 'fin-exp-hotel', category: 'expenseCategory', label: 'Hotel & Accommodation', code: 'LODG', sortOrder: 20 },
  { id: 'fin-exp-visa', category: 'expenseCategory', label: 'Visa & Entry Permits', code: 'VISA', sortOrder: 30 },
  { id: 'fin-exp-ground', category: 'expenseCategory', label: 'Ground Transport & Meals', code: 'LOC', sortOrder: 40 },

  { id: 'fin-pm-swift', category: 'paymentMethod', label: 'International Wire (SWIFT)', code: 'SWIFT', sortOrder: 10 },
  { id: 'fin-pm-ach', category: 'paymentMethod', label: 'ACH / Local Bank Transfer', code: 'ACH', sortOrder: 20 },
  { id: 'fin-pm-neft', category: 'paymentMethod', label: 'Domestic NEFT / RTGS', code: 'NEFT', sortOrder: 30 },

  { id: 'fin-doc-invoice', category: 'financialDocCategory', label: 'Tax / Supplier Invoice', code: 'INV', sortOrder: 10 },
  { id: 'fin-doc-w8', category: 'financialDocCategory', label: 'W-8BEN / W-9 Tax Form', code: 'TAX', sortOrder: 20 },
  { id: 'fin-doc-bank', category: 'financialDocCategory', label: 'Bank Confirmation Letter', code: 'BNK', sortOrder: 30 },
];

export const STARTER_WORKFLOW_STATUSES: Array<{
  id: string;
  group: WorkflowStatusGroup;
  systemCode: string;
  label: string;
  sortOrder: number;
  colorToken: WorkflowColorToken;
  isSystem: boolean;
  isTerminal: boolean;
  description?: string;
}> = [
  // Lead Stage
  { id: 'wf-lead-identified', group: 'leadStage', systemCode: 'IDENTIFIED', label: 'Identified', sortOrder: 10, colorToken: 'neutral', isSystem: true, isTerminal: false },
  { id: 'wf-lead-outreach', group: 'leadStage', systemCode: 'OUTREACH_SENT', label: 'Outreach Sent', sortOrder: 20, colorToken: 'info', isSystem: false, isTerminal: false },
  { id: 'wf-lead-qualified', group: 'leadStage', systemCode: 'QUALIFIED', label: 'Qualified', sortOrder: 30, colorToken: 'success', isSystem: true, isTerminal: false },
  { id: 'wf-lead-declined', group: 'leadStage', systemCode: 'DECLINED', label: 'Declined / Inactive', sortOrder: 40, colorToken: 'danger', isSystem: false, isTerminal: true },

  // Engagement Status (aligned to existing EngageOS status machine)
  { id: 'wf-eng-open', group: 'engagementStatus', systemCode: 'OPEN', label: 'Open', sortOrder: 10, colorToken: 'neutral', isSystem: true, isTerminal: false },
  { id: 'wf-eng-wip', group: 'engagementStatus', systemCode: 'WORK_IN_PROGRESS', label: 'Work In Progress', sortOrder: 20, colorToken: 'info', isSystem: true, isTerminal: false },
  { id: 'wf-eng-confirmed', group: 'engagementStatus', systemCode: 'CONFIRMED_UPCOMING', label: 'Confirmed Upcoming', sortOrder: 30, colorToken: 'info', isSystem: true, isTerminal: false },
  { id: 'wf-eng-exec', group: 'engagementStatus', systemCode: 'IN_EXECUTION', label: 'In Execution', sortOrder: 40, colorToken: 'warning', isSystem: true, isTerminal: false },
  { id: 'wf-eng-completed', group: 'engagementStatus', systemCode: 'COMPLETED', label: 'Completed', sortOrder: 50, colorToken: 'success', isSystem: true, isTerminal: true },
  { id: 'wf-eng-hold', group: 'engagementStatus', systemCode: 'ON_HOLD', label: 'On Hold', sortOrder: 60, colorToken: 'warning', isSystem: true, isTerminal: false },
  { id: 'wf-eng-cancelled', group: 'engagementStatus', systemCode: 'CANCELLED', label: 'Cancelled', sortOrder: 70, colorToken: 'danger', isSystem: true, isTerminal: true },

  // Session Status
  { id: 'wf-ses-scheduled', group: 'sessionStatus', systemCode: 'SCHEDULED', label: 'Scheduled', sortOrder: 10, colorToken: 'neutral', isSystem: true, isTerminal: false },
  { id: 'wf-ses-pending', group: 'sessionStatus', systemCode: 'CONFIRMATION_PENDING', label: 'Confirmation Pending', sortOrder: 20, colorToken: 'warning', isSystem: true, isTerminal: false },
  { id: 'wf-ses-confirmed', group: 'sessionStatus', systemCode: 'CONFIRMED', label: 'Confirmed', sortOrder: 30, colorToken: 'info', isSystem: true, isTerminal: false },
  { id: 'wf-ses-completed', group: 'sessionStatus', systemCode: 'COMPLETED', label: 'Completed', sortOrder: 40, colorToken: 'success', isSystem: true, isTerminal: true },
  { id: 'wf-ses-cancelled', group: 'sessionStatus', systemCode: 'CANCELLED', label: 'Cancelled', sortOrder: 50, colorToken: 'danger', isSystem: true, isTerminal: true },

  // Contract / LOE Status
  { id: 'wf-ctr-draft', group: 'contractStatus', systemCode: 'DRAFT', label: 'Drafting', sortOrder: 10, colorToken: 'neutral', isSystem: true, isTerminal: false },
  { id: 'wf-ctr-sent', group: 'contractStatus', systemCode: 'SENT', label: 'Sent for Signature', sortOrder: 20, colorToken: 'info', isSystem: true, isTerminal: false },
  { id: 'wf-ctr-signed', group: 'contractStatus', systemCode: 'SIGNED', label: 'Fully Executed', sortOrder: 30, colorToken: 'success', isSystem: true, isTerminal: true },
  { id: 'wf-ctr-void', group: 'contractStatus', systemCode: 'VOIDED', label: 'Voided', sortOrder: 40, colorToken: 'danger', isSystem: false, isTerminal: true },

  // Invoice Status
  { id: 'wf-inv-awaiting', group: 'invoiceStatus', systemCode: 'AWAITING_INVOICE', label: 'Awaiting Invoice', sortOrder: 10, colorToken: 'neutral', isSystem: true, isTerminal: false },
  { id: 'wf-inv-received', group: 'invoiceStatus', systemCode: 'RECEIVED', label: 'Invoice Received', sortOrder: 20, colorToken: 'info', isSystem: false, isTerminal: false },
  { id: 'wf-inv-approved', group: 'invoiceStatus', systemCode: 'APPROVED', label: 'Finance Approved', sortOrder: 30, colorToken: 'success', isSystem: true, isTerminal: true },
  { id: 'wf-inv-disputed', group: 'invoiceStatus', systemCode: 'DISPUTED', label: 'Clarification Needed', sortOrder: 40, colorToken: 'danger', isSystem: false, isTerminal: false },

  // Payment Status
  { id: 'wf-pay-pending', group: 'paymentStatus', systemCode: 'PENDING', label: 'Pending Release', sortOrder: 10, colorToken: 'neutral', isSystem: true, isTerminal: false },
  { id: 'wf-pay-scheduled', group: 'paymentStatus', systemCode: 'SCHEDULED', label: 'Scheduled Batch', sortOrder: 20, colorToken: 'info', isSystem: false, isTerminal: false },
  { id: 'wf-pay-paid', group: 'paymentStatus', systemCode: 'PAID', label: 'Settled / Paid', sortOrder: 30, colorToken: 'success', isSystem: true, isTerminal: true },
  { id: 'wf-pay-onhold', group: 'paymentStatus', systemCode: 'ON_HOLD', label: 'Compliance Hold', sortOrder: 40, colorToken: 'warning', isSystem: false, isTerminal: false },

  // Feedback Status
  { id: 'wf-fb-pending', group: 'feedbackStatus', systemCode: 'NOT_REQUESTED', label: 'Not Requested', sortOrder: 10, colorToken: 'neutral', isSystem: true, isTerminal: false },
  { id: 'wf-fb-sent', group: 'feedbackStatus', systemCode: 'SURVEY_SENT', label: 'Survey Dispatched', sortOrder: 20, colorToken: 'info', isSystem: false, isTerminal: false },
  { id: 'wf-fb-recorded', group: 'feedbackStatus', systemCode: 'RECORDED', label: 'Evaluation Recorded', sortOrder: 30, colorToken: 'success', isSystem: true, isTerminal: true },

  // Task Status
  { id: 'wf-tsk-todo', group: 'taskStatus', systemCode: 'OPEN', label: 'Open', sortOrder: 10, colorToken: 'neutral', isSystem: true, isTerminal: false },
  { id: 'wf-tsk-inprog', group: 'taskStatus', systemCode: 'IN_PROGRESS', label: 'In Progress', sortOrder: 20, colorToken: 'info', isSystem: false, isTerminal: false },
  { id: 'wf-tsk-blocked', group: 'taskStatus', systemCode: 'BLOCKED', label: 'Blocked', sortOrder: 30, colorToken: 'warning', isSystem: false, isTerminal: false },
  { id: 'wf-tsk-done', group: 'taskStatus', systemCode: 'COMPLETED', label: 'Done', sortOrder: 40, colorToken: 'success', isSystem: true, isTerminal: true },
];
