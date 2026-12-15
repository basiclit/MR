import React, { useMemo, useState } from 'react';
import { History, Lock, RefreshCw, Sparkles } from 'lucide-react';
import {
  AccountStatus,
  AuditLogEntry,
  EngagementMasterCategory,
  FacultyRecord,
  FacultyTaxonomyCategory,
  FacultyTaxonomyOption,
  FinanceConfigCategory,
  MasterCohortRecord,
  MasterDataDataset,
  MasterDataSectionId,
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
  User,
  UserRole,
  WorkflowColorToken,
  WorkflowStatusGroup,
  WorkspaceMode,
} from '../types/engageos';
import { MASTER_DATA_SECTIONS } from '../data/masterDataCatalog';
import { StarterPackGroup } from '../services/firebaseMasterDataService';
import { getMasterDataUsageCounts } from '../services/masterDataService';
import { canManageMasterData } from '../services/rbacService';
import { DemoDataNotice } from '../components/ui/States';
import { useToast } from '../components/ui/ToastProvider';
import { AcademicStructureSection } from '../components/master-data/AcademicStructureSection';
import { FacultyClassificationsSection } from '../components/master-data/FacultyClassificationsSection';
import { EngagementConfigSection } from '../components/master-data/EngagementConfigSection';
import { LocationsGeographySection } from '../components/master-data/LocationsGeographySection';
import { FinanceConfigSection } from '../components/master-data/FinanceConfigSection';
import { WorkflowConfigSection } from '../components/master-data/WorkflowConfigSection';
import {
  MasterDataAuditDrawer,
  StarterConfigModal,
} from '../components/master-data/StarterConfigAndAuditModals';

export interface MasterDataPageProps {
  mode: WorkspaceMode;
  organizationName?: string;
  currentUserRole: UserRole;
  accountStatus: AccountStatus;
  dataset: MasterDataDataset;
  taxonomies: FacultyTaxonomyOption[];
  facultyRecords: FacultyRecord[];
  users: User[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  auditLogs: AuditLogEntry[];
  auditLoading: boolean;
  onLoadAuditLogs: () => void;
  onSaveEntity: (
    input: {
      name: string;
      code?: string;
      description?: string;
      country?: string;
      defaultCurrency?: string;
      sortOrder?: number;
      aliases?: string[];
      active: boolean;
    },
    existing?: MasterEntityRecord
  ) => Promise<void>;
  onSaveProgram: (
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
    },
    existing?: MasterProgramRecord
  ) => Promise<void>;
  onSaveCohort: (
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
    },
    existing?: MasterCohortRecord
  ) => Promise<void>;
  onSaveTerm: (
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
    },
    existing?: MasterTermRecord
  ) => Promise<void>;
  onCreateFacultyTaxonomy: (input: {
    category: FacultyTaxonomyCategory;
    label: string;
    code?: string;
    description?: string;
    aliases?: string[];
    parentOptionIds?: string[];
    sortOrder?: number;
  }) => Promise<void>;
  onUpdateFacultyTaxonomy: (
    existing: FacultyTaxonomyOption,
    input: {
      label: string;
      code?: string;
      description?: string;
      aliases?: string[];
      parentOptionIds?: string[];
      active: boolean;
      sortOrder?: number;
    }
  ) => Promise<void>;
  onSaveEngagementOption: (
    input: {
      category: EngagementMasterCategory;
      label: string;
      code?: string;
      description?: string;
      country?: string;
      sortOrder?: number;
      aliases?: string[];
      active: boolean;
    },
    existing?: MasterEngagementOption
  ) => Promise<void>;
  onSaveLocation: (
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
    },
    existing?: MasterLocationRecord
  ) => Promise<void>;
  onSaveFinanceConfig: (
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
    },
    existing?: MasterFinanceConfigRecord
  ) => Promise<void>;
  onSaveWorkflowStatus: (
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
    },
    existing?: MasterWorkflowStatusRecord
  ) => Promise<void>;
  onApplyStarterPack: (groups: StarterPackGroup[]) => Promise<void>;
}

export const MasterDataPage: React.FC<MasterDataPageProps> = ({
  mode,
  organizationName,
  currentUserRole,
  accountStatus,
  dataset,
  taxonomies,
  facultyRecords,
  users,
  loading,
  error,
  onRetry,
  auditLogs,
  auditLoading,
  onLoadAuditLogs,
  onSaveEntity,
  onSaveProgram,
  onSaveCohort,
  onSaveTerm,
  onCreateFacultyTaxonomy,
  onUpdateFacultyTaxonomy,
  onSaveEngagementOption,
  onSaveLocation,
  onSaveFinanceConfig,
  onSaveWorkflowStatus,
  onApplyStarterPack,
}) => {
  const { pushToast } = useToast();
  const [section, setSection] = useState<MasterDataSectionId>('academic');
  const [starterModalOpen, setStarterModalOpen] = useState(false);
  const [auditDrawerOpen, setAuditDrawerOpen] = useState(false);

  const canManage = canManageMasterData(currentUserRole, accountStatus);

  const usageCounts = useMemo(
    () => getMasterDataUsageCounts(dataset, facultyRecords),
    [dataset, facultyRecords]
  );

  const sectionCounts = useMemo<Record<MasterDataSectionId, number>>(
    () => ({
      academic:
        dataset.entities.filter((e) => e.active).length +
        dataset.programs.filter((p) => p.active).length +
        dataset.cohorts.filter((c) => c.active).length +
        dataset.terms.filter((t) => t.active).length,
      faculty: taxonomies.filter((t) => t.active).length,
      engagement: dataset.engagementOptions.filter((o) => o.active).length,
      locations: dataset.locations.filter((l) => l.active).length,
      finance: dataset.financeConfigs.filter((f) => f.active).length,
      workflow: dataset.workflowStatuses.filter((w) => w.active).length,
    }),
    [dataset, taxonomies]
  );

  const isDatasetMostlyEmpty =
    mode === 'live' &&
    sectionCounts.faculty === 0 &&
    sectionCounts.engagement === 0 &&
    sectionCounts.finance === 0 &&
    sectionCounts.workflow === 0;

  const activeSectionMeta =
    MASTER_DATA_SECTIONS.find((s) => s.id === section) ?? MASTER_DATA_SECTIONS[0];

  const handleOpenAudit = () => {
    setAuditDrawerOpen(true);
    onLoadAuditLogs();
  };

  const withSavedFeedback = async (fn: () => Promise<void>, successTitle: string) => {
    await fn();
    pushToast(successTitle, 'Master Data changes synchronized.', 'success');
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Master Data Governance
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {mode === 'live' && organizationName
              ? `Centralized institutional configuration for ${organizationName} across academic hierarchy, classifications, engagement options, locations, finance defaults, and workflow statuses.`
              : 'Centralized institutional configuration across academic hierarchy, faculty classifications, engagement options, locations, finance defaults, and workflow statuses.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {(canManage || mode === 'demo') && (
            <button
              type="button"
              onClick={handleOpenAudit}
              className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md"
            >
              <History className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              <span>Audit History</span>
            </button>
          )}

          {mode === 'live' && canManage && (
            <button
              type="button"
              onClick={() => setStarterModalOpen(true)}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Load Starter Configuration</span>
            </button>
          )}
        </div>
      </div>

      {mode === 'demo' && (
        <DemoDataNotice context="Demonstration Workspace — Changes made to Master Data persist only in this browser session and never touch your live Cloud Firestore configuration." />
      )}

      {!canManage && (
        <div className="flex items-center gap-2.5 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-700">
          <Lock className="h-3.5 w-3.5 text-slate-500 shrink-0" aria-hidden="true" />
          <span>
            <strong>Read-only reference view:</strong> Only active Administrators can create, rename, archive, or restore Master Data configuration records.
          </span>
        </div>
      )}

      {mode === 'live' && canManage && isDatasetMostlyEmpty && !loading && (
        <div className="p-3.5 bg-blue-50/70 border border-blue-200 rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-blue-950 leading-relaxed">
            <strong>Live organization setup:</strong> Configure your institutional Entities, Programs, Faculty Classifications, Engagement Types, and Workflow Statuses below, or use the optional Starter Configuration helper to pre-populate recommended baselines.
          </div>
          <button
            type="button"
            onClick={() => setStarterModalOpen(true)}
            className="px-3 py-1.5 text-xs font-medium text-blue-900 bg-white border border-blue-200 hover:bg-blue-50 rounded-md whitespace-nowrap shrink-0"
          >
            Review Starter Pack
          </button>
        </div>
      )}

      {/* 6-Section Primary Navigation Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {MASTER_DATA_SECTIONS.map((item) => {
          const active = section === item.id;
          const count = sectionCounts[item.id];
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`text-left p-3 rounded-md border ${
                active
                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                  : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300 hover:bg-slate-50/70'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold truncate">{item.shortLabel}</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    active ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {count}
                </span>
              </div>
              <div
                className={`text-[11px] mt-1 truncate ${
                  active ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                {item.label}
              </div>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-md flex items-center justify-between gap-3 text-xs text-red-800">
          <span>{error}</span>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-red-200 rounded text-red-700 hover:bg-red-50 shrink-0"
          >
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {/* Active Section Card Container */}
      <div className="bg-white border border-slate-200 rounded-md p-4 sm:p-5 space-y-4">
        <div className="pb-3 border-b border-slate-100">
          <h2 className="text-sm font-semibold text-slate-900">{activeSectionMeta.label}</h2>
          <p className="text-xs text-slate-500 mt-0.5">{activeSectionMeta.description}</p>
        </div>

        {loading ? (
          <div className="space-y-3 py-4">
            <div className="h-9 bg-slate-100 rounded animate-pulse w-full" />
            <div className="h-44 bg-slate-100 rounded animate-pulse w-full" />
          </div>
        ) : (
          <>
            {section === 'academic' && (
              <AcademicStructureSection
                dataset={dataset}
                usageCounts={usageCounts}
                canManage={canManage}
                onSaveEntity={(input, existing) =>
                  withSavedFeedback(
                    () => onSaveEntity(input, existing),
                    existing ? 'Entity updated' : 'Entity created'
                  )
                }
                onSaveProgram={(input, existing) =>
                  withSavedFeedback(
                    () => onSaveProgram(input, existing),
                    existing ? 'Program updated' : 'Program created'
                  )
                }
                onSaveCohort={(input, existing) =>
                  withSavedFeedback(
                    () => onSaveCohort(input, existing),
                    existing ? 'Cohort updated' : 'Cohort created'
                  )
                }
                onSaveTerm={(input, existing) =>
                  withSavedFeedback(
                    () => onSaveTerm(input, existing),
                    existing ? 'Term updated' : 'Term created'
                  )
                }
              />
            )}

            {section === 'faculty' && (
              <FacultyClassificationsSection
                taxonomies={taxonomies}
                usageCounts={usageCounts}
                canManage={canManage}
                onCreateOption={(input) =>
                  withSavedFeedback(() => onCreateFacultyTaxonomy(input), 'Classification added')
                }
                onUpdateOption={(existing, input) =>
                  withSavedFeedback(
                    () => onUpdateFacultyTaxonomy(existing, input),
                    'Classification updated'
                  )
                }
              />
            )}

            {section === 'engagement' && (
              <EngagementConfigSection
                options={dataset.engagementOptions}
                canManage={canManage}
                onJumpToLocations={() => setSection('locations')}
                onSaveOption={(input, existing) =>
                  withSavedFeedback(
                    () => onSaveEngagementOption(input, existing),
                    existing ? 'Engagement option updated' : 'Engagement option added'
                  )
                }
              />
            )}

            {section === 'locations' && (
              <LocationsGeographySection
                locations={dataset.locations}
                usageCounts={usageCounts}
                canManage={canManage}
                onSaveLocation={(input, existing) =>
                  withSavedFeedback(
                    () => onSaveLocation(input, existing),
                    existing ? 'Location updated' : 'Location added'
                  )
                }
              />
            )}

            {section === 'finance' && (
              <FinanceConfigSection
                configs={dataset.financeConfigs}
                entities={dataset.entities}
                canManage={canManage}
                onSaveConfig={(input, existing) =>
                  withSavedFeedback(
                    () => onSaveFinanceConfig(input, existing),
                    existing ? 'Finance setting updated' : 'Finance setting added'
                  )
                }
              />
            )}

            {section === 'workflow' && (
              <WorkflowConfigSection
                statuses={dataset.workflowStatuses}
                canManage={canManage}
                onSaveStatus={(input, existing) =>
                  withSavedFeedback(
                    () => onSaveWorkflowStatus(input, existing),
                    existing ? 'Workflow status updated' : 'Workflow status added'
                  )
                }
              />
            )}
          </>
        )}
      </div>

      <StarterConfigModal
        open={starterModalOpen}
        onClose={() => setStarterModalOpen(false)}
        existingTaxonomies={taxonomies}
        existingDataset={dataset}
        onApplyStarterPack={async (groups) => {
          await onApplyStarterPack(groups);
          pushToast(
            'Starter configuration applied',
            'Added selected baseline options without overwriting existing records.',
            'success'
          );
        }}
      />

      <MasterDataAuditDrawer
        open={auditDrawerOpen}
        onClose={() => setAuditDrawerOpen(false)}
        logs={auditLogs}
        users={users}
        loading={auditLoading}
      />
    </div>
  );
};
