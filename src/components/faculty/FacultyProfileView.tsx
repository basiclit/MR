import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  Briefcase,
  Building2,
  Edit3,
  ExternalLink,
  FileText,
  Globe,
  History,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  RotateCcw,
  Star,
  Wallet,
} from 'lucide-react';
import {
  AuditLogEntry,
  Engagement,
  FacultyRecord,
  FacultyTaxonomyOption,
  WorkspaceMode,
} from '../../types/engageos';
import {
  formatLocationDisplay,
  formatPhoneDisplay,
  resolveTaxonomyLabel,
} from '../../services/facultyService';
import { fetchFacultyAuditLogs } from '../../services/firebaseFacultyService';
import { formatUserFriendlyError } from '../../lib/firebase';
import { ConfirmationDialog } from '../ui/Dialog';
import { StatusIndicator } from '../ui/StatusIndicator';
import { ErrorState, LoadingState } from '../ui/States';

export interface FacultyProfileViewProps {
  faculty: FacultyRecord;
  taxonomies: FacultyTaxonomyOption[];
  mode: WorkspaceMode;
  organizationId: string;
  engagements: Engagement[];
  userNameMap: Map<string, string>;
  demoSessionLogs: AuditLogEntry[];
  canEdit: boolean;
  canArchiveRestore: boolean;
  onBack: () => void;
  onEdit: (faculty: FacultyRecord) => void;
  onArchive: (faculty: FacultyRecord) => Promise<void>;
  onRestore: (faculty: FacultyRecord) => Promise<void>;
  onSelectEngagement: (engagementId: string) => void;
}

type ProfileTabId =
  | 'overview'
  | 'engagements'
  | 'finance'
  | 'contracts'
  | 'feedback'
  | 'communications'
  | 'activity';

const TABS: Array<{ id: ProfileTabId; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'engagements', label: 'Engagement History' },
  { id: 'finance', label: 'Finance' },
  { id: 'contracts', label: 'Contracts & Documents' },
  { id: 'feedback', label: 'Feedback' },
  { id: 'communications', label: 'Communications' },
  { id: 'activity', label: 'Activity History' },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'F';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const FacultyProfileView: React.FC<FacultyProfileViewProps> = ({
  faculty,
  taxonomies,
  mode,
  organizationId,
  engagements,
  userNameMap,
  demoSessionLogs,
  canEdit,
  canArchiveRestore,
  onBack,
  onEdit,
  onArchive,
  onRestore,
  onSelectEngagement,
}) => {
  const [activeTab, setActiveTab] = useState<ProfileTabId>('overview');
  const [imgError, setImgError] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);

  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);

  useEffect(() => {
    setImgError(false);
  }, [faculty.id, faculty.photoUrl]);

  const loadAuditHistory = async () => {
    if (mode !== 'live' || !organizationId) return;
    setAuditLoading(true);
    setAuditError(null);
    try {
      const logs = await fetchFacultyAuditLogs(organizationId, faculty.id);
      setAuditLogs(logs);
    } catch (err) {
      setAuditError(formatUserFriendlyError(err));
    } finally {
      setAuditLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'activity' && mode === 'live') {
      void loadAuditHistory();
    }
  }, [activeTab, faculty.id, faculty.updatedAt, mode, organizationId]);

  const taxonomyMap = useMemo(
    () => new Map(taxonomies.map((t) => [t.id, t])),
    [taxonomies]
  );

  const displayName = faculty.salutation
    ? `${faculty.salutation} ${faculty.fullName}`
    : faculty.fullName;
  const locationText = formatLocationDisplay(faculty);
  const tierLabel = resolveTaxonomyLabel(faculty.tierId, taxonomyMap);
  const masterTypeLabel = resolveTaxonomyLabel(faculty.facultyTypeId, taxonomyMap);
  const industryLabel = resolveTaxonomyLabel(faculty.industryId, taxonomyMap);
  const leadSourceLabel = resolveTaxonomyLabel(faculty.leadSourceId, taxonomyMap);

  const linkedEngagements = useMemo(
    () => (mode === 'demo' ? engagements.filter((e) => e.facultyId === faculty.id) : []),
    [mode, engagements, faculty.id]
  );

  const displayedAuditLogs = useMemo(() => {
    if (mode === 'live') return auditLogs;
    return demoSessionLogs.filter((l) => l.entityId === faculty.id);
  }, [mode, auditLogs, demoSessionLogs, faculty.id]);

  const lastUpdatedByName =
    userNameMap.get(faculty.updatedBy) ??
    (mode === 'demo' ? 'Workspace Operator' : faculty.updatedBy || 'System');
  const createdByName =
    userNameMap.get(faculty.createdBy) ??
    (mode === 'demo' ? 'Workspace Operator' : faculty.createdBy || 'System');

  const handleConfirmArchiveOrRestore = async () => {
    setStatusBusy(true);
    try {
      if (faculty.status === 'Active') {
        await onArchive(faculty);
      } else {
        await onRestore(faculty);
      }
    } finally {
      setStatusBusy(false);
    }
  };

  const linkedinHref = faculty.linkedinUrl
    ? /^https?:\/\//i.test(faculty.linkedinUrl)
      ? faculty.linkedinUrl
      : `https://${faculty.linkedinUrl}`
    : null;

  return (
    <div className="space-y-5">
      <div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Faculty Directory
        </button>
      </div>

      {/* Profile Header Card */}
      <section className="bg-white border border-slate-200 rounded-md p-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
          <div className="flex items-start gap-4 min-w-0">
            {faculty.photoUrl && !imgError ? (
              <img
                src={faculty.photoUrl}
                alt={displayName}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="h-16 w-16 rounded-md object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div
                aria-hidden="true"
                className="h-16 w-16 rounded-md bg-slate-900 text-white font-semibold text-lg flex items-center justify-center shrink-0"
              >
                {getInitials(faculty.fullName)}
              </div>
            )}

            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl font-semibold tracking-tight text-slate-900">
                  {displayName}
                </h1>
                <span className="font-mono text-xs px-2 py-0.5 bg-slate-100 text-slate-700 border border-slate-200 rounded">
                  {faculty.referenceCode}
                </span>
                <StatusIndicator status={faculty.status} />
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                {(faculty.currentDesignation || faculty.currentCompany) && (
                  <span className="inline-flex items-center gap-1.5">
                    <Briefcase className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    {[faculty.currentDesignation, faculty.currentCompany]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                )}
                {locationText && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    {locationText}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {masterTypeLabel && (
                  <span className="px-2 py-0.5 text-[11px] font-medium bg-blue-50 text-blue-800 border border-blue-200 rounded">
                    {masterTypeLabel}
                  </span>
                )}
                {tierLabel && (
                  <span className="px-2 py-0.5 text-[11px] font-medium bg-slate-100 text-slate-800 border border-slate-200 rounded">
                    {tierLabel}
                  </span>
                )}
                {industryLabel && (
                  <span className="px-2 py-0.5 text-[11px] font-medium bg-slate-50 text-slate-700 border border-slate-200 rounded">
                    {industryLabel}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {linkedinHref && (
              <a
                href={linkedinHref}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md"
              >
                LinkedIn
                <ExternalLink className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              </a>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={() => onEdit(faculty)}
                className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                Edit Profile
              </button>
            )}
            {canArchiveRestore && (
              <button
                type="button"
                disabled={statusBusy}
                onClick={() => setConfirmOpen(true)}
                className={`h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-md border disabled:opacity-50 ${
                  faculty.status === 'Active'
                    ? 'text-red-700 bg-white border-red-200 hover:bg-red-50'
                    : 'text-emerald-700 bg-white border-emerald-200 hover:bg-emerald-50'
                }`}
              >
                {faculty.status === 'Active' ? (
                  <>
                    <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                    Archive
                  </>
                ) : (
                  <>
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Restore
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Profile Tabs */}
      <div
        role="tablist"
        aria-label="Faculty profile sections"
        className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto"
      >
        {TABS.map((tab) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
                selected
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
              {tab.id === 'engagements' && (
                <span className="ml-1.5 font-mono text-[11px] text-slate-500">
                  ({mode === 'demo' ? linkedEngagements.length : faculty.engagementCount})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Basic & Biography */}
          <div className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">Basic Information</h2>
            <dl className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <dt className="text-[11px] text-slate-500">Title / Salutation</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {faculty.salutation || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500">Faculty Name</dt>
                <dd className="mt-0.5 font-medium text-slate-900">{faculty.fullName}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-[11px] text-slate-500">Short Biography</dt>
                <dd className="mt-1 text-slate-700 leading-relaxed whitespace-pre-line">
                  {faculty.biography || 'No biography recorded yet.'}
                </dd>
              </div>
            </dl>
          </div>

          {/* Professional & Website */}
          <div className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Building2 className="h-4 w-4 text-slate-400" aria-hidden="true" />
              Professional &amp; Website Display
            </h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <dt className="text-[11px] text-slate-500">Current Designation</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {faculty.currentDesignation || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500">Current Company</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {faculty.currentCompany || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500">Designation for Website</dt>
                <dd className="mt-0.5 text-slate-800">{faculty.websiteDesignation || '—'}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500">Company for Website</dt>
                <dd className="mt-0.5 text-slate-800">{faculty.websiteCompany || '—'}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500">Industry Type</dt>
                <dd className="mt-0.5 text-slate-800">{industryLabel || '—'}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500">LinkedIn URL</dt>
                <dd className="mt-0.5 truncate">
                  {linkedinHref ? (
                    <a
                      href={linkedinHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-700 hover:underline inline-flex items-center gap-1"
                    >
                      View Profile
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="text-slate-500">—</span>
                  )}
                </dd>
              </div>
            </dl>
          </div>

          {/* Contact & Location */}
          <div className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Mail className="h-4 w-4 text-slate-400" aria-hidden="true" />
              Contact &amp; Location
            </h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <dt className="text-[11px] text-slate-500">Primary Email</dt>
                <dd className="mt-0.5 font-mono text-slate-800 break-all">
                  {faculty.email || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500">Secondary Email</dt>
                <dd className="mt-0.5 font-mono text-slate-800 break-all">
                  {faculty.secondaryEmail || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500 flex items-center gap-1">
                  <Phone className="h-3 w-3 text-slate-400" aria-hidden="true" />
                  Contact No.
                </dt>
                <dd className="mt-0.5 font-mono text-slate-800">
                  {formatPhoneDisplay(faculty.phoneCountryCode, faculty.phoneNumber) || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500">Alternate Contact No.</dt>
                <dd className="mt-0.5 font-mono text-slate-800">
                  {formatPhoneDisplay(
                    faculty.alternatePhoneCountryCode,
                    faculty.alternatePhoneNumber
                  ) || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500 flex items-center gap-1">
                  <Globe className="h-3 w-3 text-slate-400" aria-hidden="true" />
                  Country
                </dt>
                <dd className="mt-0.5 text-slate-800">{faculty.country || '—'}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500">State / Province</dt>
                <dd className="mt-0.5 text-slate-800">{faculty.state || '—'}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500">City</dt>
                <dd className="mt-0.5 text-slate-800">{faculty.city || '—'}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500">Individual Location (State)</dt>
                <dd className="mt-0.5 text-slate-800">{faculty.individualLocation || '—'}</dd>
              </div>
            </dl>
          </div>

          {/* Classification & Governance */}
          <div className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Classification &amp; Operational Notes
            </h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <dt className="text-[11px] text-slate-500">Tiering</dt>
                <dd className="mt-0.5 font-medium text-slate-900">{tierLabel || '—'}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500">Master Type</dt>
                <dd className="mt-0.5 font-medium text-slate-900">{masterTypeLabel || '—'}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500">Original Lead Source</dt>
                <dd className="mt-0.5 text-slate-800">{leadSourceLabel || '—'}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500">Reference ID</dt>
                <dd className="mt-0.5 font-mono text-slate-800">{faculty.referenceCode}</dd>
              </div>

              <div className="col-span-full">
                <dt className="text-[11px] text-slate-500">Focus Areas</dt>
                <dd className="mt-1 flex flex-wrap gap-1.5">
                  {faculty.focusAreaIds.length === 0 ? (
                    <span className="text-slate-500">—</span>
                  ) : (
                    faculty.focusAreaIds.map((id) => (
                      <span
                        key={id}
                        className="px-2 py-0.5 text-[11px] bg-slate-100 text-slate-800 border border-slate-200 rounded"
                      >
                        {resolveTaxonomyLabel(id, taxonomyMap)}
                      </span>
                    ))
                  )}
                </dd>
              </div>

              <div className="col-span-full">
                <dt className="text-[11px] text-slate-500">Specialities</dt>
                <dd className="mt-1 flex flex-wrap gap-1.5">
                  {faculty.specialityIds.length === 0 ? (
                    <span className="text-slate-500">—</span>
                  ) : (
                    faculty.specialityIds.map((id) => (
                      <span
                        key={id}
                        className="px-2 py-0.5 text-[11px] bg-blue-50 text-blue-800 border border-blue-200 rounded"
                      >
                        {resolveTaxonomyLabel(id, taxonomyMap)}
                      </span>
                    ))
                  )}
                </dd>
              </div>

              <div className="col-span-full">
                <dt className="text-[11px] text-slate-500">General Faculty Notes</dt>
                <dd className="mt-1 text-slate-700 leading-relaxed whitespace-pre-line">
                  {faculty.notes || 'No general notes recorded.'}
                </dd>
              </div>

              {faculty.duplicateOverrideReason && (
                <div className="col-span-full p-2.5 bg-amber-50 border border-amber-200 rounded text-[11px] text-amber-900">
                  <span className="font-semibold">Duplicate Override Note:</span>{' '}
                  {faculty.duplicateOverrideReason}
                </div>
              )}
            </dl>

            <div className="pt-3 border-t border-slate-100 flex flex-col gap-1 text-[11px] text-slate-500">
              <div>
                Created {formatDateTime(faculty.createdAt)} by{' '}
                <span className="text-slate-700 font-medium">{createdByName}</span>
              </div>
              <div>
                Last updated {formatDateTime(faculty.updatedAt)} by{' '}
                <span className="text-slate-700 font-medium">{lastUpdatedByName}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'engagements' && (
        <div className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Engagement History</h2>
              <p className="text-xs text-slate-500">
                All academic and executive engagements linked to this permanent faculty profile.
              </p>
            </div>
            <button
              type="button"
              disabled
              title="Engagement creation for live faculty profiles arrives in Phase 3."
              className="h-8 px-3 text-xs font-medium text-slate-400 bg-slate-100 border border-slate-200 rounded-md cursor-not-allowed"
            >
              New Engagement (Phase 3)
            </button>
          </div>

          {linkedEngagements.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-slate-200 rounded-md px-4">
              <Briefcase className="h-7 w-7 text-slate-300 mx-auto mb-2" aria-hidden="true" />
              <div className="text-xs font-semibold text-slate-800">No linked engagements yet</div>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                {mode === 'live'
                  ? 'This profile is ready for reuse across future engagements once Engagement Management is connected in Phase 3.'
                  : 'No demonstration engagements are currently linked to this profile.'}
              </p>
            </div>
          ) : (
            <div className="border border-slate-200 rounded-md divide-y divide-slate-100">
              {linkedEngagements.map((eng) => (
                <button
                  key={eng.id}
                  type="button"
                  onClick={() => onSelectEngagement(eng.id)}
                  className="w-full text-left px-4 py-3 hover:bg-slate-50 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-900 truncate">{eng.title}</div>
                    <div className="text-[11px] text-slate-500">
                      {eng.referenceCode} · {eng.entityName} · {eng.engagementType}
                    </div>
                  </div>
                  <StatusIndicator status={eng.engagementStatus} />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'finance' && (
        <div className="bg-white border border-slate-200 rounded-md p-10 text-center">
          <Wallet className="h-7 w-7 text-slate-300 mx-auto mb-2" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">Finance &amp; Honorarium Summary</h2>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Honorarium commitments, invoices, reimbursements, and multi-currency payout records
            will appear here once engagements and Finance Management are connected.
          </p>
        </div>
      )}

      {activeTab === 'contracts' && (
        <div className="bg-white border border-slate-200 rounded-md p-10 text-center">
          <FileText className="h-7 w-7 text-slate-300 mx-auto mb-2" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">Contracts &amp; Letters of Engagement</h2>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Signed LOEs, pro bono confirmations, and contract templates associated with this
            faculty member will be displayed here in a future phase.
          </p>
        </div>
      )}

      {activeTab === 'feedback' && (
        <div className="bg-white border border-slate-200 rounded-md p-10 text-center">
          <Star className="h-7 w-7 text-slate-300 mx-auto mb-2" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">Cohort &amp; Session Feedback</h2>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Session ratings and qualitative evaluations across cohorts will appear here once
            Feedback Collection is enabled.
          </p>
        </div>
      )}

      {activeTab === 'communications' && (
        <div className="bg-white border border-slate-200 rounded-md p-10 text-center">
          <MessageSquare className="h-7 w-7 text-slate-300 mx-auto mb-2" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">Communication Log</h2>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Outreach emails and calendar invitations sent to this faculty member will be tracked
            here in a future phase.
          </p>
        </div>
      )}

      {activeTab === 'activity' && (
        <div className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <History className="h-4 w-4 text-slate-400" aria-hidden="true" />
                Profile Activity History
              </h2>
              <p className="text-xs text-slate-500">
                Audited creation, updates, duplicate overrides, and archival events for{' '}
                {faculty.referenceCode}.
              </p>
            </div>
          </div>

          {auditLoading ? (
            <LoadingState rows={3} />
          ) : auditError ? (
            <ErrorState message={auditError} onRetry={() => void loadAuditHistory()} />
          ) : displayedAuditLogs.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-md">
              {mode === 'demo'
                ? `Profile initialized ${formatDateTime(faculty.createdAt)} · Last updated ${formatDateTime(faculty.updatedAt)}.`
                : 'No audit events recorded for this profile yet.'}
            </div>
          ) : (
            <div className="border border-slate-200 rounded-md divide-y divide-slate-100">
              {displayedAuditLogs.map((log) => (
                <div
                  key={log.id}
                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="px-1.5 py-0.5 text-[10px] font-mono font-semibold bg-slate-100 text-slate-700 border border-slate-200 rounded">
                        {log.action}
                      </span>
                      <span className="text-slate-900 font-medium">{log.summary}</span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Actor: {userNameMap.get(log.actorUserId) ?? log.actorUserId}
                    </div>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500 shrink-0">
                    {formatDateTime(log.timestamp)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <ConfirmationDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => void handleConfirmArchiveOrRestore()}
        title={
          faculty.status === 'Active'
            ? `Archive ${faculty.fullName}?`
            : `Restore ${faculty.fullName}?`
        }
        message={
          faculty.status === 'Active'
            ? 'Archiving removes this faculty member from the default active directory while preserving all historical data, reference IDs, and future engagement links. An Administrator can restore the profile anytime.'
            : 'Restoring returns this faculty member to Active status in the shared organizational directory.'
        }
        confirmLabel={faculty.status === 'Active' ? 'Archive Profile' : 'Restore Profile'}
        destructive={faculty.status === 'Active'}
      />
    </div>
  );
};
