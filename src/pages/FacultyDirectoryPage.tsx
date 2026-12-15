import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Edit3,
  Eye,
  Plus,
  RotateCcw,
  Settings2,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  AuditLogEntry,
  Engagement,
  FacultyDuplicateMatch,
  FacultyFilterState,
  FacultyFormInput,
  FacultyRecord,
  FacultySortOption,
  FacultyTaxonomyOption,
  User,
  UserProfileRecord,
  WorkspaceMode,
} from '../types/engageos';
import {
  DEFAULT_FACULTY_FILTERS,
  filterAndSortFaculty,
  formatLocationDisplay,
  formatPhoneDisplay,
  getTaxonomyOptionsByCategory,
  resolveTaxonomyLabel,
} from '../services/facultyService';
import {
  canArchiveOrRestoreFaculty,
  canCreateFaculty,
  canEditFacultyProfile,
  canManageFacultyTaxonomies,
} from '../services/rbacService';
import { DataTable, DataTableColumn } from '../components/ui/DataTable';
import { ConfirmationDialog } from '../components/ui/Dialog';
import { StatusIndicator } from '../components/ui/StatusIndicator';
import { DemoDataNotice } from '../components/ui/States';
import { FacultyFormPanel } from '../components/faculty/FacultyFormPanel';
import { FacultyProfileView } from '../components/faculty/FacultyProfileView';
import { MasterDataOptionsModal } from '../components/faculty/MasterDataOptionsModal';
import { useToast } from '../components/ui/ToastProvider';

export interface FacultyDirectoryPageProps {
  mode: WorkspaceMode;
  currentUserProfile: UserProfileRecord | null;
  currentDemoUser: User;
  records: FacultyRecord[];
  taxonomies: FacultyTaxonomyOption[];
  engagements: Engagement[];
  userNameMap: Map<string, string>;
  demoSessionLogs: AuditLogEntry[];
  loading: boolean;
  error: string | null;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => Promise<void>;
  onEnsureAllLoaded?: () => Promise<void>;
  onRetry: () => void;
  selectedFacultyId: string | null;
  onSelectFaculty: (facultyId: string | null) => void;
  onSelectEngagement: (engagementId: string) => void;
  onCreateFaculty: (
    input: FacultyFormInput,
    duplicateOverrideReason?: string
  ) => Promise<FacultyRecord>;
  onUpdateFaculty: (
    existing: FacultyRecord,
    input: FacultyFormInput,
    duplicateOverrideReason?: string
  ) => Promise<FacultyRecord>;
  onArchiveFaculty: (faculty: FacultyRecord) => Promise<FacultyRecord>;
  onRestoreFaculty: (faculty: FacultyRecord) => Promise<FacultyRecord>;
  onCheckDuplicates: (
    input: FacultyFormInput,
    excludeFacultyId?: string
  ) => Promise<FacultyDuplicateMatch[]>;
  onTaxonomiesChanged: (next: FacultyTaxonomyOption[]) => void;
  onOpenMasterDataConsole?: () => void;
}

type ColumnKey =
  | 'name'
  | 'referenceCode'
  | 'currentDesignation'
  | 'currentCompany'
  | 'location'
  | 'industry'
  | 'tier'
  | 'masterType'
  | 'focusAreas'
  | 'email'
  | 'phone'
  | 'linkedin'
  | 'websiteDesignation'
  | 'websiteCompany'
  | 'leadSource'
  | 'engagements'
  | 'status'
  | 'updatedAt'
  | 'actions';

const COLUMN_CONFIG: Array<{ key: ColumnKey; label: string; defaultVisible: boolean; locked?: boolean }> = [
  { key: 'name', label: 'Faculty Name', defaultVisible: true, locked: true },
  { key: 'referenceCode', label: 'Reference ID', defaultVisible: false },
  { key: 'currentDesignation', label: 'Current Designation', defaultVisible: true },
  { key: 'currentCompany', label: 'Current Company', defaultVisible: true },
  { key: 'location', label: 'Country / Location', defaultVisible: true },
  { key: 'industry', label: 'Industry', defaultVisible: false },
  { key: 'tier', label: 'Tier', defaultVisible: true },
  { key: 'masterType', label: 'Master Type', defaultVisible: true },
  { key: 'focusAreas', label: 'Focus Areas', defaultVisible: false },
  { key: 'email', label: 'Email', defaultVisible: false },
  { key: 'phone', label: 'Contact No.', defaultVisible: false },
  { key: 'linkedin', label: 'LinkedIn', defaultVisible: false },
  { key: 'websiteDesignation', label: 'Website Designation', defaultVisible: false },
  { key: 'websiteCompany', label: 'Website Company', defaultVisible: false },
  { key: 'leadSource', label: 'Original Lead Source', defaultVisible: false },
  { key: 'engagements', label: 'Engagements', defaultVisible: true },
  { key: 'status', label: 'Profile Status', defaultVisible: true },
  { key: 'updatedAt', label: 'Last Updated', defaultVisible: false },
  { key: 'actions', label: 'Actions', defaultVisible: true, locked: true },
];

const PAGE_SIZE = 25;

export const FacultyDirectoryPage: React.FC<FacultyDirectoryPageProps> = ({
  mode,
  currentUserProfile,
  currentDemoUser,
  records,
  taxonomies,
  engagements,
  userNameMap,
  demoSessionLogs,
  loading,
  error,
  hasMore,
  loadingMore,
  onLoadMore,
  onEnsureAllLoaded,
  onRetry,
  selectedFacultyId,
  onSelectFaculty,
  onSelectEngagement,
  onCreateFaculty,
  onUpdateFaculty,
  onArchiveFaculty,
  onRestoreFaculty,
  onCheckDuplicates,
  onTaxonomiesChanged,
  onOpenMasterDataConsole,
}) => {
  const { pushToast } = useToast();

  const [filters, setFilters] = useState<FacultyFilterState>(DEFAULT_FACULTY_FILTERS);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [columnMenuOpen, setColumnMenuOpen] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<ColumnKey>>(
    () => new Set(COLUMN_CONFIG.filter((c) => c.defaultVisible).map((c) => c.key))
  );
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingFaculty, setEditingFaculty] = useState<FacultyRecord | null>(null);
  const [optionsModalOpen, setOptionsModalOpen] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState<FacultyRecord | null>(null);

  const effectiveRole =
    mode === 'demo' ? currentDemoUser.role : currentUserProfile?.role ?? 'Team Member';
  const effectiveStatus =
    mode === 'demo'
      ? currentDemoUser.active
        ? 'Active'
        : 'Disabled'
      : currentUserProfile?.accountStatus ?? 'Disabled';

  const actorCheckProfile = useMemo(
    () =>
      mode === 'demo'
        ? {
            uid: currentDemoUser.id,
            organizationId: 'demo-org',
            role: currentDemoUser.role,
            accountStatus: (currentDemoUser.active ? 'Active' : 'Disabled') as 'Active' | 'Disabled',
          }
        : currentUserProfile ?? {
            uid: '',
            organizationId: '',
            role: 'Team Member' as const,
            accountStatus: 'Disabled' as const,
          },
    [mode, currentDemoUser, currentUserProfile]
  );

  const allowCreate = canCreateFaculty(effectiveRole, effectiveStatus);
  const allowArchiveRestore = canArchiveOrRestoreFaculty(effectiveRole, effectiveStatus);
  const allowManageTaxonomies = canManageFacultyTaxonomies(effectiveRole, effectiveStatus);

  const taxonomyMap = useMemo(
    () => new Map(taxonomies.map((t) => [t.id, t])),
    [taxonomies]
  );

  const engagementCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of engagements) {
      map.set(e.facultyId, (map.get(e.facultyId) ?? 0) + 1);
    }
    return map;
  }, [engagements]);

  const summaryStats = useMemo(() => {
    const total = records.length;
    const active = records.filter((r) => r.status === 'Active').length;
    const archived = records.filter((r) => r.status === 'Archived').length;
    const typeCounts = new Map<string, number>();
    for (const r of records) {
      if (r.status !== 'Active') continue;
      const label = resolveTaxonomyLabel(r.facultyTypeId, taxonomyMap) || 'Unclassified';
      typeCounts.set(label, (typeCounts.get(label) ?? 0) + 1);
    }
    const topTypes = Array.from(typeCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
    return { total, active, archived, topTypes };
  }, [records, taxonomyMap]);

  const countryFilterOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of records) {
      if (r.country?.trim()) set.add(r.country.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [records]);

  const filteredRecords = useMemo(
    () => filterAndSortFaculty(records, filters, taxonomyMap, { allowEmailSearch: true }),
    [records, filters, taxonomyMap]
  );

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRecords = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRecords.slice(start, start + PAGE_SIZE);
  }, [filteredRecords, safePage]);

  const hasActiveFilters = useMemo(
    () =>
      Boolean(
        filters.search ||
          filters.country ||
          filters.industryId ||
          filters.tierId ||
          filters.facultyTypeId ||
          filters.focusAreaId ||
          filters.specialityId ||
          filters.leadSourceId ||
          filters.status !== DEFAULT_FACULTY_FILTERS.status
      ),
    [filters]
  );

  useEffect(() => {
    if (mode !== 'live' || !hasMore || !hasActiveFilters || loading || loadingMore || !onEnsureAllLoaded) {
      return;
    }
    const timer = window.setTimeout(() => {
      void onEnsureAllLoaded();
    }, 350);
    return () => window.clearTimeout(timer);
  }, [mode, hasMore, hasActiveFilters, loading, loadingMore, onEnsureAllLoaded]);

  const updateFilter = <K extends keyof FacultyFilterState>(
    key: K,
    val: FacultyFilterState[K]
  ) => {
    setFilters((prev) => ({ ...prev, [key]: val }));
    setPage(1);
  };

  const resetFilters = () => {
    setFilters(DEFAULT_FACULTY_FILTERS);
    setPage(1);
  };

  const toggleColumn = (key: ColumnKey) => {
    const cfg = COLUMN_CONFIG.find((c) => c.key === key);
    if (cfg?.locked) return;
    setVisibleColumns((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const selectedFaculty = useMemo(
    () => records.find((r) => r.id === selectedFacultyId) ?? null,
    [records, selectedFacultyId]
  );

  const handleOpenCreate = () => {
    setEditingFaculty(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (record: FacultyRecord) => {
    setEditingFaculty(record);
    setFormOpen(true);
  };

  const handleSaveForm = async (
    input: FacultyFormInput,
    duplicateOverrideReason?: string
  ) => {
    if (editingFaculty) {
      const updated = await onUpdateFaculty(editingFaculty, input, duplicateOverrideReason);
      pushToast(
        'Profile updated',
        `${updated.fullName} (${updated.referenceCode}) saved.`,
        'success'
      );
    } else {
      const created = await onCreateFaculty(input, duplicateOverrideReason);
      pushToast(
        'Faculty profile created',
        `${created.fullName} (${created.referenceCode}) added to the directory.`,
        'success'
      );
    }
  };

  const handleArchiveAction = async (record: FacultyRecord) => {
    const updated = await onArchiveFaculty(record);
    pushToast(
      'Profile archived',
      `${updated.fullName} moved to Archived profiles.`,
      'info'
    );
  };

  const handleRestoreAction = async (record: FacultyRecord) => {
    const updated = await onRestoreFaculty(record);
    pushToast(
      'Profile restored',
      `${updated.fullName} is now Active in the directory.`,
      'success'
    );
  };

  // Dedicated Faculty Profile Page View
  if (selectedFaculty) {
    return (
      <>
        <FacultyProfileView
          faculty={selectedFaculty}
          taxonomies={taxonomies}
          mode={mode}
          organizationId={actorCheckProfile.organizationId}
          engagements={engagements}
          userNameMap={userNameMap}
          demoSessionLogs={demoSessionLogs}
          canEdit={canEditFacultyProfile(actorCheckProfile, selectedFaculty)}
          canArchiveRestore={allowArchiveRestore}
          onBack={() => onSelectFaculty(null)}
          onEdit={handleOpenEdit}
          onArchive={handleArchiveAction}
          onRestore={handleRestoreAction}
          onSelectEngagement={onSelectEngagement}
        />

        <FacultyFormPanel
          open={formOpen}
          onClose={() => setFormOpen(false)}
          editingFaculty={editingFaculty}
          taxonomies={taxonomies}
          canManageOptions={allowManageTaxonomies}
          onOpenManageOptions={() => setOptionsModalOpen(true)}
          onCheckDuplicates={onCheckDuplicates}
          onSave={handleSaveForm}
          onOpenExistingProfile={(id) => onSelectFaculty(id)}
        />

        <MasterDataOptionsModal
          open={optionsModalOpen}
          onClose={() => setOptionsModalOpen(false)}
          mode={mode}
          actor={currentUserProfile}
          taxonomies={taxonomies}
          onTaxonomiesChanged={onTaxonomiesChanged}
          onOpenMasterDataConsole={onOpenMasterDataConsole}
        />
      </>
    );
  }

  const allColumns: Array<DataTableColumn<FacultyRecord> & { key: ColumnKey }> = [
    {
      key: 'name',
      header: 'Faculty Name',
      sortable: true,
      sortValue: (r) => r.fullName,
      render: (r) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectFaculty(r.id);
          }}
          className="text-left group focus-visible:outline-none"
        >
          <div className="font-medium text-slate-900 group-hover:text-blue-700 group-hover:underline">
            {r.salutation ? `${r.salutation} ` : ''}
            {r.fullName}
          </div>
          <div className="text-[11px] font-mono text-slate-500">{r.referenceCode}</div>
        </button>
      ),
    },
    {
      key: 'referenceCode',
      header: 'Reference ID',
      sortable: true,
      sortValue: (r) => r.referenceCode,
      render: (r) => <span className="font-mono text-slate-700">{r.referenceCode}</span>,
    },
    {
      key: 'currentDesignation',
      header: 'Current Designation',
      sortable: true,
      sortValue: (r) => r.currentDesignation ?? '',
      render: (r) => (
        <span
          className="text-slate-700 block max-w-[132px] truncate"
          title={r.currentDesignation || undefined}
        >
          {r.currentDesignation || '—'}
        </span>
      ),
    },
    {
      key: 'currentCompany',
      header: 'Current Company',
      sortable: true,
      sortValue: (r) => r.currentCompany ?? '',
      render: (r) => (
        <span
          className="text-slate-800 block max-w-[132px] truncate"
          title={r.currentCompany || undefined}
        >
          {r.currentCompany || '—'}
        </span>
      ),
    },
    {
      key: 'location',
      header: 'Country / Location',
      sortable: true,
      sortValue: (r) => r.country ?? '',
      render: (r) => {
        const display = formatLocationDisplay(r);
        return (
          <span
            className="text-slate-700 block max-w-[132px] truncate"
            title={display || undefined}
          >
            {display || '—'}
          </span>
        );
      },
    },
    {
      key: 'industry',
      header: 'Industry',
      sortable: true,
      sortValue: (r) => resolveTaxonomyLabel(r.industryId, taxonomyMap),
      render: (r) => (
        <span className="text-slate-700">
          {resolveTaxonomyLabel(r.industryId, taxonomyMap) || '—'}
        </span>
      ),
    },
    {
      key: 'tier',
      header: 'Tier',
      sortable: true,
      sortValue: (r) => resolveTaxonomyLabel(r.tierId, taxonomyMap),
      render: (r) => (
        <span className="text-slate-700">
          {resolveTaxonomyLabel(r.tierId, taxonomyMap) || '—'}
        </span>
      ),
    },
    {
      key: 'masterType',
      header: 'Master Type',
      sortable: true,
      sortValue: (r) => resolveTaxonomyLabel(r.facultyTypeId, taxonomyMap),
      render: (r) => (
        <span className="text-slate-800 font-medium">
          {resolveTaxonomyLabel(r.facultyTypeId, taxonomyMap) || '—'}
        </span>
      ),
    },
    {
      key: 'focusAreas',
      header: 'Focus Areas',
      render: (r) => {
        if (r.focusAreaIds.length === 0) return <span className="text-slate-400">—</span>;
        const labels = r.focusAreaIds.map((id) => resolveTaxonomyLabel(id, taxonomyMap));
        return (
          <span className="text-slate-600 line-clamp-1 max-w-[200px]" title={labels.join(', ')}>
            {labels.join(' · ')}
          </span>
        );
      },
    },
    {
      key: 'email',
      header: 'Email',
      render: (r) => <span className="font-mono text-slate-700">{r.email || '—'}</span>,
    },
    {
      key: 'phone',
      header: 'Contact No.',
      render: (r) => (
        <span className="font-mono text-slate-700">
          {formatPhoneDisplay(r.phoneCountryCode, r.phoneNumber) || '—'}
        </span>
      ),
    },
    {
      key: 'linkedin',
      header: 'LinkedIn',
      render: (r) =>
        r.linkedinUrl ? (
          <a
            href={
              /^https?:\/\//i.test(r.linkedinUrl) ? r.linkedinUrl : `https://${r.linkedinUrl}`
            }
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-blue-700 hover:underline"
          >
            Profile
          </a>
        ) : (
          <span className="text-slate-400">—</span>
        ),
    },
    {
      key: 'websiteDesignation',
      header: 'Website Designation',
      render: (r) => <span className="text-slate-700">{r.websiteDesignation || '—'}</span>,
    },
    {
      key: 'websiteCompany',
      header: 'Website Company',
      render: (r) => <span className="text-slate-700">{r.websiteCompany || '—'}</span>,
    },
    {
      key: 'leadSource',
      header: 'Lead Source',
      render: (r) => (
        <span className="text-slate-700">
          {resolveTaxonomyLabel(r.leadSourceId, taxonomyMap) || '—'}
        </span>
      ),
    },
    {
      key: 'engagements',
      header: 'Engagements',
      align: 'right',
      sortable: true,
      sortValue: (r) =>
        mode === 'demo' ? engagementCounts.get(r.id) ?? 0 : r.engagementCount,
      render: (r) => (
        <span className="font-mono font-medium text-slate-900">
          {mode === 'demo' ? engagementCounts.get(r.id) ?? 0 : r.engagementCount}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (r) => r.status,
      render: (r) => <StatusIndicator status={r.status} />,
    },
    {
      key: 'updatedAt',
      header: 'Last Updated',
      sortable: true,
      sortValue: (r) => r.updatedAt,
      render: (r) => (
        <span className="font-mono text-[11px] text-slate-600">
          {r.updatedAt.slice(0, 10)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => {
        const editable = canEditFacultyProfile(actorCheckProfile, r);
        return (
          <div
            className="inline-flex items-center justify-end gap-1"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label={`View profile for ${r.fullName}`}
              onClick={() => onSelectFaculty(r.id)}
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded"
              title="Open Profile"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            {editable && (
              <button
                type="button"
                aria-label={`Edit ${r.fullName}`}
                onClick={() => handleOpenEdit(r)}
                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded"
                title="Edit Profile"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            {allowArchiveRestore && (
              <button
                type="button"
                aria-label={`${r.status === 'Active' ? 'Archive' : 'Restore'} ${r.fullName}`}
                onClick={() => setConfirmTarget(r)}
                className={`p-1.5 rounded ${
                  r.status === 'Active'
                    ? 'text-slate-500 hover:text-red-700 hover:bg-red-50'
                    : 'text-slate-500 hover:text-emerald-700 hover:bg-emerald-50'
                }`}
                title={r.status === 'Active' ? 'Archive Profile' : 'Restore Profile'}
              >
                {r.status === 'Active' ? (
                  <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            )}
          </div>
        );
      },
    },
  ];

  const displayedColumns = allColumns.filter((col) => visibleColumns.has(col.key));

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Faculty &amp; CXO Directory
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Master institutional repository of faculty, mentors, CXOs, and industry experts reusable across unlimited engagements.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {allowManageTaxonomies && (
            <button
              type="button"
              onClick={() => setOptionsModalOpen(true)}
              className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md"
            >
              <Settings2 className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              Manage Options
            </button>
          )}
          {allowCreate && (
            <button
              type="button"
              onClick={handleOpenCreate}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Faculty
            </button>
          )}
        </div>
      </div>

      {mode === 'demo' && <DemoDataNotice />}

      {mode === 'live' && taxonomies.length === 0 && allowManageTaxonomies && !loading && (
        <div className="p-3.5 bg-blue-50/70 border border-blue-200 rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-blue-950">
            Configure your institution&apos;s Industry, Tier, Master Type, Focus Area, Speciality, and Lead Source dropdown options before onboarding profiles, or load starter defaults to get started.
          </p>
          <button
            type="button"
            onClick={() => setOptionsModalOpen(true)}
            className="px-3 py-1.5 text-xs font-medium text-blue-900 bg-white border border-blue-200 hover:bg-blue-50 rounded-md whitespace-nowrap shrink-0"
          >
            Configure Classification Options
          </button>
        </div>
      )}

      {/* Summary Counts */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        <div className="bg-white border border-slate-200 rounded-md p-3.5">
          <div className="text-[11px] font-medium text-slate-500">
            {hasMore ? 'Loaded Profiles' : 'Total Faculty'}
          </div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900">
            {summaryStats.total}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-md p-3.5">
          <div className="text-[11px] font-medium text-slate-500">Active Profiles</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-emerald-700">
            {summaryStats.active}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-md p-3.5">
          <div className="text-[11px] font-medium text-slate-500">Archived</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-600">
            {summaryStats.archived}
          </div>
        </div>
        {summaryStats.topTypes.slice(0, 3).map(([label, count]) => (
          <div key={label} className="bg-white border border-slate-200 rounded-md p-3.5">
            <div className="text-[11px] font-medium text-slate-500 truncate" title={label}>
              {label}
            </div>
            <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900">
              {count}
            </div>
          </div>
        ))}
      </div>

      {/* Search, Filter & Column Toolbar */}
      <div className="bg-white border border-slate-200 rounded-md p-3.5 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
            <input
              type="search"
              aria-label="Search faculty directory"
              value={filters.search}
              onChange={(e) => updateFilter('search', e.target.value)}
              placeholder="Search name, FAC ID, company, email, focus..."
              className="h-9 px-3 text-xs bg-slate-50 border border-slate-200 rounded-md w-full sm:max-w-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            />

            <select
              aria-label="Filter by Profile Status"
              value={filters.status}
              onChange={(e) =>
                updateFilter('status', e.target.value as FacultyFilterState['status'])
              }
              className="h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-md text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="Active">Status: Active</option>
              <option value="Archived">Status: Archived</option>
              <option value="All">Status: All</option>
            </select>

            <select
              aria-label="Sort faculty records"
              value={filters.sortBy}
              onChange={(e) => updateFilter('sortBy', e.target.value as FacultySortOption)}
              className="h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-md text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="recently_updated">Sort: Recently Updated</option>
              <option value="recently_added">Sort: Recently Added</option>
              <option value="name_asc">Sort: Faculty Name (A–Z)</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowAdvancedFilters((prev) => !prev)}
              aria-expanded={showAdvancedFilters}
              className={`h-9 px-3 inline-flex items-center gap-1.5 text-xs font-medium border rounded-md ${
                showAdvancedFilters
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Filters
            </button>

            <div className="relative">
              <button
                type="button"
                aria-expanded={columnMenuOpen}
                onClick={() => setColumnMenuOpen((prev) => !prev)}
                className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md"
              >
                <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
                Columns ({visibleColumns.size})
              </button>

              {columnMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-60 bg-white border border-slate-200 rounded-md shadow-lg p-2.5 z-40">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                    <span className="text-[11px] font-semibold text-slate-700">
                      Visible Table Columns
                    </span>
                    <button
                      type="button"
                      onClick={() => setColumnMenuOpen(false)}
                      aria-label="Close columns menu"
                      className="text-slate-400 hover:text-slate-700"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-1">
                    {COLUMN_CONFIG.map((col) => (
                      <label
                        key={col.key}
                        className={`flex items-center gap-2 px-1.5 py-1 text-xs rounded hover:bg-slate-50 ${
                          col.locked ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
                        }`}
                      >
                        <input
                          type="checkbox"
                          disabled={col.locked}
                          checked={visibleColumns.has(col.key)}
                          onChange={() => toggleColumn(col.key)}
                          className="rounded border-slate-300"
                        />
                        <span className="text-slate-700">{col.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="h-9 px-3 text-xs font-medium text-blue-700 hover:text-blue-900 hover:bg-blue-50 rounded-md"
              >
                Clear Filters
              </button>
            )}
          </div>
        </div>

        {showAdvancedFilters && (
          <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <select
              aria-label="Filter by Country"
              value={filters.country}
              onChange={(e) => updateFilter('country', e.target.value)}
              className="h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-md text-slate-700"
            >
              <option value="">All Countries</option>
              {countryFilterOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by Industry"
              value={filters.industryId}
              onChange={(e) => updateFilter('industryId', e.target.value)}
              className="h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-md text-slate-700"
            >
              <option value="">All Industries</option>
              {getTaxonomyOptionsByCategory(taxonomies, 'industry', true).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by Tier"
              value={filters.tierId}
              onChange={(e) => updateFilter('tierId', e.target.value)}
              className="h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-md text-slate-700"
            >
              <option value="">All Tiers</option>
              {getTaxonomyOptionsByCategory(taxonomies, 'tier', true).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by Master Type"
              value={filters.facultyTypeId}
              onChange={(e) => updateFilter('facultyTypeId', e.target.value)}
              className="h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-md text-slate-700"
            >
              <option value="">All Master Types</option>
              {getTaxonomyOptionsByCategory(taxonomies, 'facultyType', true).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by Focus Area"
              value={filters.focusAreaId}
              onChange={(e) => updateFilter('focusAreaId', e.target.value)}
              className="h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-md text-slate-700"
            >
              <option value="">All Focus Areas</option>
              {getTaxonomyOptionsByCategory(taxonomies, 'focusArea', true).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by Speciality"
              value={filters.specialityId}
              onChange={(e) => updateFilter('specialityId', e.target.value)}
              className="h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-md text-slate-700"
            >
              <option value="">All Specialities</option>
              {getTaxonomyOptionsByCategory(taxonomies, 'speciality', true).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by Original Lead Source"
              value={filters.leadSourceId}
              onChange={(e) => updateFilter('leadSourceId', e.target.value)}
              className="h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-md text-slate-700"
            >
              <option value="">All Lead Sources</option>
              {getTaxonomyOptionsByCategory(taxonomies, 'leadSource', true).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Directory Table */}
      <DataTable
        columns={displayedColumns}
        data={paginatedRecords}
        rowKey={(r) => r.id}
        loading={loading}
        error={error}
        onRetry={onRetry}
        onRowClick={(r) => onSelectFaculty(r.id)}
        emptyTitle={
          records.length === 0
            ? 'No faculty profiles added yet'
            : 'No matching faculty profiles'
        }
        emptyDescription={
          records.length === 0
            ? 'Create your first master faculty or CXO profile to reuse across future engagements.'
            : 'Try adjusting your search keywords, status filter, or classification filters.'
        }
        emptyActionLabel={
          records.length === 0
            ? allowCreate
              ? 'Add First Faculty Profile'
              : undefined
            : 'Clear Filters'
        }
        onEmptyAction={records.length === 0 ? (allowCreate ? handleOpenCreate : undefined) : resetFilters}
      />

      {/* Pagination & Incremental Database Load Bar */}
      {(filteredRecords.length > 0 || hasMore) && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
          <div>
            Showing{' '}
            <span className="font-mono font-medium text-slate-900">
              {filteredRecords.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filteredRecords.length)}
            </span>{' '}
            of{' '}
            <span className="font-mono font-medium text-slate-900">
              {filteredRecords.length}
            </span>{' '}
            matching profiles
            {hasMore && (
              <span className="ml-1.5 text-slate-500">
                (more records exist in Cloud Firestore)
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {hasMore && mode === 'live' && (
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void onLoadMore()}
                className="h-8 px-3 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-md disabled:opacity-50"
              >
                {loadingMore ? 'Loading more...' : 'Load More Profiles'}
              </button>
            )}

            {totalPages > 1 && (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  aria-label="Previous page"
                  className="h-8 w-8 inline-flex items-center justify-center bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <span className="px-2 font-mono text-[11px] text-slate-700">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  aria-label="Next page"
                  className="h-8 w-8 inline-flex items-center justify-center bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <FacultyFormPanel
        open={formOpen}
        onClose={() => setFormOpen(false)}
        editingFaculty={editingFaculty}
        taxonomies={taxonomies}
        canManageOptions={allowManageTaxonomies}
        onOpenManageOptions={() => setOptionsModalOpen(true)}
        onCheckDuplicates={onCheckDuplicates}
        onSave={handleSaveForm}
        onOpenExistingProfile={(id) => onSelectFaculty(id)}
      />

      <MasterDataOptionsModal
        open={optionsModalOpen}
        onClose={() => setOptionsModalOpen(false)}
        mode={mode}
        actor={currentUserProfile}
        taxonomies={taxonomies}
        onTaxonomiesChanged={onTaxonomiesChanged}
        onOpenMasterDataConsole={onOpenMasterDataConsole}
      />

      <ConfirmationDialog
        open={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={() => {
          if (!confirmTarget) return;
          if (confirmTarget.status === 'Active') {
            void handleArchiveAction(confirmTarget);
          } else {
            void handleRestoreAction(confirmTarget);
          }
        }}
        title={
          confirmTarget?.status === 'Active'
            ? `Archive ${confirmTarget.fullName}?`
            : `Restore ${confirmTarget?.fullName ?? 'profile'}?`
        }
        message={
          confirmTarget?.status === 'Active'
            ? 'Archived faculty profiles are hidden from the default Active view while preserving all profile fields and future engagement links. An Administrator can restore the profile anytime.'
            : 'Restoring returns this faculty member to Active status in the directory.'
        }
        confirmLabel={confirmTarget?.status === 'Active' ? 'Archive Profile' : 'Restore Profile'}
        destructive={confirmTarget?.status === 'Active'}
      />
    </div>
  );
};
