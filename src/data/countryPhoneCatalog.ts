import { FacultyTaxonomyCategory } from '../types/engageos';

export interface CountryCatalogItem {
  name: string;
  iso2: string;
  dialCode: string;
}

/**
 * Curated global country & international phone dialing catalog.
 * Dial codes are stored strictly as strings to preserve '+' prefixes and leading zeros.
 */
export const COUNTRY_CATALOG: CountryCatalogItem[] = [
  { name: 'United States', iso2: 'US', dialCode: '+1' },
  { name: 'United Kingdom', iso2: 'GB', dialCode: '+44' },
  { name: 'United Arab Emirates', iso2: 'AE', dialCode: '+971' },
  { name: 'India', iso2: 'IN', dialCode: '+91' },
  { name: 'Singapore', iso2: 'SG', dialCode: '+65' },
  { name: 'Germany', iso2: 'DE', dialCode: '+49' },
  { name: 'France', iso2: 'FR', dialCode: '+33' },
  { name: 'Canada', iso2: 'CA', dialCode: '+1' },
  { name: 'Australia', iso2: 'AU', dialCode: '+61' },
  { name: 'Switzerland', iso2: 'CH', dialCode: '+41' },
  { name: 'Netherlands', iso2: 'NL', dialCode: '+31' },
  { name: 'Spain', iso2: 'ES', dialCode: '+34' },
  { name: 'Italy', iso2: 'IT', dialCode: '+39' },
  { name: 'Japan', iso2: 'JP', dialCode: '+81' },
  { name: 'South Korea', iso2: 'KR', dialCode: '+82' },
  { name: 'Hong Kong', iso2: 'HK', dialCode: '+852' },
  { name: 'China', iso2: 'CN', dialCode: '+86' },
  { name: 'Saudi Arabia', iso2: 'SA', dialCode: '+966' },
  { name: 'Qatar', iso2: 'QA', dialCode: '+974' },
  { name: 'Bahrain', iso2: 'BH', dialCode: '+973' },
  { name: 'Oman', iso2: 'OM', dialCode: '+968' },
  { name: 'Kuwait', iso2: 'KW', dialCode: '+965' },
  { name: 'Israel', iso2: 'IL', dialCode: '+972' },
  { name: 'Ireland', iso2: 'IE', dialCode: '+353' },
  { name: 'Sweden', iso2: 'SE', dialCode: '+46' },
  { name: 'Norway', iso2: 'NO', dialCode: '+47' },
  { name: 'Denmark', iso2: 'DK', dialCode: '+45' },
  { name: 'Finland', iso2: 'FI', dialCode: '+358' },
  { name: 'Belgium', iso2: 'BE', dialCode: '+32' },
  { name: 'Austria', iso2: 'AT', dialCode: '+43' },
  { name: 'Portugal', iso2: 'PT', dialCode: '+351' },
  { name: 'Poland', iso2: 'PL', dialCode: '+48' },
  { name: 'Brazil', iso2: 'BR', dialCode: '+55' },
  { name: 'Mexico', iso2: 'MX', dialCode: '+52' },
  { name: 'Argentina', iso2: 'AR', dialCode: '+54' },
  { name: 'Chile', iso2: 'CL', dialCode: '+56' },
  { name: 'Colombia', iso2: 'CO', dialCode: '+57' },
  { name: 'South Africa', iso2: 'ZA', dialCode: '+27' },
  { name: 'Nigeria', iso2: 'NG', dialCode: '+234' },
  { name: 'Kenya', iso2: 'KE', dialCode: '+254' },
  { name: 'Egypt', iso2: 'EG', dialCode: '+20' },
  { name: 'Ghana', iso2: 'GH', dialCode: '+233' },
  { name: 'Morocco', iso2: 'MA', dialCode: '+212' },
  { name: 'Malaysia', iso2: 'MY', dialCode: '+60' },
  { name: 'Indonesia', iso2: 'ID', dialCode: '+62' },
  { name: 'Thailand', iso2: 'TH', dialCode: '+66' },
  { name: 'Vietnam', iso2: 'VN', dialCode: '+84' },
  { name: 'Philippines', iso2: 'PH', dialCode: '+63' },
  { name: 'New Zealand', iso2: 'NZ', dialCode: '+64' },
  { name: 'Turkey', iso2: 'TR', dialCode: '+90' },
  { name: 'Greece', iso2: 'GR', dialCode: '+30' },
  { name: 'Czech Republic', iso2: 'CZ', dialCode: '+420' },
  { name: 'Luxembourg', iso2: 'LU', dialCode: '+352' },
  { name: 'Taiwan', iso2: 'TW', dialCode: '+886' },
];

export const PHONE_COUNTRY_CODES = Array.from(
  new Map(
    COUNTRY_CATALOG.map((item) => [
      `${item.dialCode}-${item.iso2}`,
      {
        value: item.dialCode,
        label: `${item.dialCode} (${item.name})`,
        iso2: item.iso2,
        country: item.name,
      },
    ])
  ).values()
);

export const SALUTATION_OPTIONS = [
  'Dr.',
  'Prof.',
  'Mr.',
  'Ms.',
  'Mrs.',
  'Mx.',
  'Sir',
  'Dame',
];

export const TAXONOMY_CATEGORY_META: Record<
  FacultyTaxonomyCategory,
  {
    label: string;
    singular: string;
    excelColumn: string;
    description: string;
  }
> = {
  salutation: {
    label: 'Salutations / Titles',
    singular: 'Salutation',
    excelColumn: 'Salutation',
    description: 'Honorific prefix or academic title used when addressing faculty.',
  },
  industry: {
    label: 'Industries',
    singular: 'Industry',
    excelColumn: 'Industry Type',
    description: 'Primary sector or industry vertical for the faculty member.',
  },
  tier: {
    label: 'Tiers',
    singular: 'Tier',
    excelColumn: 'Tiering',
    description: 'Institutional classification tier (e.g., Tier 1, Tier 2, Tier 3).',
  },
  facultyType: {
    label: 'Master Types',
    singular: 'Master Type',
    excelColumn: 'Master Type',
    description: 'Primary directory role classification (e.g., CXO, Mentor, Faculty).',
  },
  focusArea: {
    label: 'Focus Areas',
    singular: 'Focus Area',
    excelColumn: 'Focus Area',
    description: 'Broad thematic disciplines (multi-select).',
  },
  speciality: {
    label: 'Specialities',
    singular: 'Speciality',
    excelColumn: 'Speciality',
    description: 'Specific domain topics and session expertise (multi-select).',
  },
  leadSource: {
    label: 'Original Lead Sources',
    singular: 'Lead Source',
    excelColumn: 'Original Lead Source',
    description: 'How the faculty member was originally introduced to the institution.',
  },
};

export interface StarterTaxonomySeedItem {
  id: string;
  category: FacultyTaxonomyCategory;
  label: string;
  code?: string;
  sortOrder: number;
  parentOptionIds?: string[];
  aliases?: string[];
}

/**
 * Illustrative starter options used in Demo Mode and offered ONLY as an explicit
 * optional administrator setup helper in Live Mode (never auto-seeded silently).
 */
export const STARTER_TAXONOMY_SUGGESTIONS: StarterTaxonomySeedItem[] = [
  { id: 'tax-sal-dr', category: 'salutation', label: 'Dr.', sortOrder: 10, aliases: ['Doctor', 'Dr'] },
  { id: 'tax-sal-prof', category: 'salutation', label: 'Prof.', sortOrder: 20, aliases: ['Professor', 'Prof'] },
  { id: 'tax-sal-mr', category: 'salutation', label: 'Mr.', sortOrder: 30, aliases: ['Mr'] },
  { id: 'tax-sal-ms', category: 'salutation', label: 'Ms.', sortOrder: 40, aliases: ['Ms'] },
  { id: 'tax-sal-mrs', category: 'salutation', label: 'Mrs.', sortOrder: 50, aliases: ['Mrs'] },
  { id: 'tax-sal-mx', category: 'salutation', label: 'Mx.', sortOrder: 60 },
  { id: 'tax-sal-sir', category: 'salutation', label: 'Sir', sortOrder: 70 },
  { id: 'tax-sal-dame', category: 'salutation', label: 'Dame', sortOrder: 80 },

  { id: 'tax-ind-tech', category: 'industry', label: 'Technology', code: 'TECH', sortOrder: 10, aliases: ['Tech', 'Software'] },
  { id: 'tax-ind-fin', category: 'industry', label: 'Finance', code: 'FIN', sortOrder: 20, aliases: ['Financial Services', 'Banking'] },
  { id: 'tax-ind-cons', category: 'industry', label: 'Consulting', code: 'CONS', sortOrder: 30, aliases: ['Management Consulting'] },
  { id: 'tax-ind-edu', category: 'industry', label: 'Education', code: 'EDU', sortOrder: 40, aliases: ['Higher Ed', 'Academia'] },
  { id: 'tax-ind-health', category: 'industry', label: 'Healthcare & Life Sciences', code: 'HLTH', sortOrder: 50 },
  { id: 'tax-ind-log', category: 'industry', label: 'Logistics & Mobility', code: 'LOG', sortOrder: 60 },
  { id: 'tax-ind-vc', category: 'industry', label: 'Venture Capital & PE', code: 'VCPE', sortOrder: 70 },
  { id: 'tax-ind-ind', category: 'industry', label: 'Manufacturing & Energy', code: 'MFG', sortOrder: 80 },

  { id: 'tax-tier-1', category: 'tier', label: 'Tier 1', code: 'T1', sortOrder: 10 },
  { id: 'tax-tier-2', category: 'tier', label: 'Tier 2', code: 'T2', sortOrder: 20 },
  { id: 'tax-tier-3', category: 'tier', label: 'Tier 3', code: 'T3', sortOrder: 30 },

  { id: 'tax-type-cxo', category: 'facultyType', label: 'CXO', code: 'CXO', sortOrder: 10, aliases: ['C-Suite', 'Executive'] },
  { id: 'tax-type-mentor', category: 'facultyType', label: 'Mentor', code: 'MEN', sortOrder: 20 },
  { id: 'tax-type-faculty', category: 'facultyType', label: 'Faculty', code: 'FAC', sortOrder: 30, aliases: ['Professor', 'Lecturer'] },
  { id: 'tax-type-expert', category: 'facultyType', label: 'Industry Expert', code: 'EXP', sortOrder: 40, aliases: ['Practitioner'] },

  { id: 'tax-focus-comms', category: 'focusArea', label: 'Comms & Leadership', code: 'COMMS', sortOrder: 10 },
  { id: 'tax-focus-strategy', category: 'focusArea', label: 'Strategy', code: 'STRAT', sortOrder: 20 },
  { id: 'tax-focus-ent', category: 'focusArea', label: 'Entrepreneurship', code: 'ENT', sortOrder: 30 },
  { id: 'tax-focus-fin', category: 'focusArea', label: 'Finance & Capital Markets', code: 'FINCAP', sortOrder: 40 },
  { id: 'tax-focus-tech', category: 'focusArea', label: 'AI & Product Innovation', code: 'AIPROD', sortOrder: 50 },
  { id: 'tax-focus-ops', category: 'focusArea', label: 'Supply Chain & Operations', code: 'OPS', sortOrder: 60 },
  { id: 'tax-focus-esg', category: 'focusArea', label: 'Sustainability & Governance', code: 'ESG', sortOrder: 70 },

  { id: 'tax-spec-ma', category: 'speciality', label: 'Cross-Border M&A', sortOrder: 10, parentOptionIds: ['tax-focus-fin', 'tax-focus-strategy'] },
  { id: 'tax-spec-val', category: 'speciality', label: 'Corporate Valuation', sortOrder: 20, parentOptionIds: ['tax-focus-fin'] },
  { id: 'tax-spec-aigov', category: 'speciality', label: 'Enterprise AI Governance', sortOrder: 30, parentOptionIds: ['tax-focus-tech'] },
  { id: 'tax-spec-saas', category: 'speciality', label: 'B2B SaaS Pricing', sortOrder: 40, parentOptionIds: ['tax-focus-tech', 'tax-focus-ent'] },
  { id: 'tax-spec-fund', category: 'speciality', label: 'Venture Fundraising', sortOrder: 50, parentOptionIds: ['tax-focus-ent', 'tax-focus-fin'] },
  { id: 'tax-spec-neg', category: 'speciality', label: 'Executive Negotiation', sortOrder: 60, parentOptionIds: ['tax-focus-comms', 'tax-focus-strategy'] },
  { id: 'tax-spec-esg', category: 'speciality', label: 'CSRD & ESG Reporting', sortOrder: 70, parentOptionIds: ['tax-focus-esg'] },
  { id: 'tax-spec-pay', category: 'speciality', label: 'Payment Rails & Fintech', sortOrder: 80, parentOptionIds: ['tax-focus-tech', 'tax-focus-fin'] },

  { id: 'tax-src-inbound', category: 'leadSource', label: 'Inbound', sortOrder: 10 },
  { id: 'tax-src-outbound', category: 'leadSource', label: 'Outbound', sortOrder: 20 },
  { id: 'tax-src-referral', category: 'leadSource', label: 'Referral', sortOrder: 30 },
  { id: 'tax-src-academic', category: 'leadSource', label: 'Academic Network', sortOrder: 40 },
];
