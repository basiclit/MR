import React, { useMemo, useState } from 'react';
import { Info, Lock } from 'lucide-react';
import {
  MasterWorkflowStatusRecord,
  WorkflowColorToken,
  WorkflowStatusGroup,
} from '../../types/engageos';
import {
  WORKFLOW_COLOR_TOKENS,
  WORKFLOW_GROUP_META,
} from '../../data/masterDataCatalog';
import {
  checkMasterDataDuplicate,
  filterAndSortMasterRecords,
  isProtectedWorkflowStatus,
  MasterSortOption,
  MasterStatusFilter,
  parseAliasesInput,
  validateWorkflowStatusInput,
} from '../../services/masterDataService';
import { DataTable, DataTableColumn } from '../ui/DataTable';
import { ConfirmationDialog, Dialog } from '../ui/Dialog';
import { FormField, inputControlClass } from '../ui/FormField';
import {
  AliasesSummary,
  MasterDataToolbar,
  MasterRecordStatusCell,
} from './MasterDataShared';

const WORKFLOW_GROUPS: WorkflowStatusGroup[] = [
  'leadStage',
  'engagementStatus',
  'sessionStatus',
  'contractStatus',
  'invoiceStatus',
  'paymentStatus',
  'feedbackStatus',
  'taskStatus',
];

export interface WorkflowConfigSectionProps {
  statuses: MasterWorkflowStatusRecord[];
  canManage: boolean;
  onSaveStatus: (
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
}

export const WorkflowConfigSection: React.FC<WorkflowConfigSectionProps> = ({
  statuses,
  canManage,
  onSaveStatus,
}) => {
  const [group, setGroup] = useState<WorkflowStatusGroup>('leadStage');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<MasterStatusFilter>('Active');
  const [sortBy, setSortBy] = useState<MasterSortOption>('sortOrder');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MasterWorkflowStatusRecord | null>(null);
  const [systemCode, setSystemCode] = useState('');
  const [label, setLabel] = useState('');
  const [colorToken, setColorToken] = useState<WorkflowColorToken>('info');
  const [isTerminal, setIsTerminal] = useState(false);
  const [description, setDescription] = useState('');
  const [aliasesInput, setAliasesInput] = useState('');
  const [sortOrder, setSortOrder] = useState('10');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [archiveTarget, setArchiveTarget] = useState<MasterWorkflowStatusRecord | null>(null);

  const groupItems = useMemo(
    () => statuses.filter((s) => s.group === group),
    [statuses, group]
  );
  const activeCount = groupItems.filter((i) => i.active).length;
  const archivedCount = groupItems.length - activeCount;

  const filteredItems = useMemo(
    () =>
      filterAndSortMasterRecords(groupItems, {
        search,
        statusFilter,
        sortBy,
        getLabel: (s) => s.label,
        getSearchText: (s) =>
          [s.label, s.systemCode, s.description ?? '', ...(s.aliases ?? [])].join(' '),
      }),
    [groupItems, search, statusFilter, sortBy]
  );

  const meta = WORKFLOW_GROUP_META[group];

  const openCreate = () => {
    setEditing(null);
    setSystemCode('');
    setLabel('');
    setColorToken('info');
    setIsTerminal(false);
    setDescription('');
    setAliasesInput('');
    setSortOrder(String((groupItems.length + 1) * 10));
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (item: MasterWorkflowStatusRecord) => {
    setEditing(item);
    setSystemCode(item.systemCode);
    setLabel(item.label);
    setColorToken(item.colorToken);
    setIsTerminal(item.isTerminal);
    setDescription(item.description ?? '');
    setAliasesInput((item.aliases ?? []).join(', '));
    setSortOrder(String(item.sortOrder));
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const effectiveCode = editing
      ? editing.systemCode
      : systemCode.trim().toUpperCase().replace(/[^A-Z0-9_]+/g, '_');

    const val = validateWorkflowStatusInput({
      group,
      systemCode: effectiveCode,
      label,
      colorToken,
    });
    if (!val.valid) {
      setFormError(Object.values(val.errors)[0] ?? 'Check highlighted fields.');
      return;
    }

    const dup = checkMasterDataDuplicate(
      label,
      groupItems,
      (x) => x.label,
      editing?.id
    );
    if (dup.isDuplicate) {
      setFormError(dup.reason ?? `"${label.trim()}" already exists in ${meta.label}.`);
      return;
    }

    if (
      !editing &&
      groupItems.some((s) => s.systemCode.toUpperCase() === effectiveCode.toUpperCase())
    ) {
      setFormError(`System code "${effectiveCode}" is already used in ${meta.label}.`);
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      await onSaveStatus(
        {
          group,
          systemCode: effectiveCode,
          label: label.trim(),
          description: description.trim() || undefined,
          sortOrder: Number(sortOrder) || 100,
          colorToken,
          isSystem: editing ? editing.isSystem : false,
          isTerminal,
          aliases: parseAliasesInput(aliasesInput),
          active: editing ? editing.active : true,
        },
        editing ?? undefined
      );
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save workflow status.');
    } finally {
      setSaving(false);
    }
  };

  const colorMap = new Map(WORKFLOW_COLOR_TOKENS.map((t) => [t.value, t]));

  const columns: DataTableColumn<MasterWorkflowStatusRecord>[] = [
    {
      key: 'systemCode',
      header: 'System Code',
      render: (s) => <span className="font-mono text-[11px] text-slate-700">{s.systemCode}</span>,
    },
    {
      key: 'label',
      header: 'Display Label',
      sortable: true,
      sortValue: (s) => s.label,
      render: (s) => {
        const token = colorMap.get(s.colorToken) ?? WORKFLOW_COLOR_TOKENS[0];
        return (
          <div>
            <div className="inline-flex items-center gap-2 font-medium text-slate-900">
              <span className={`h-2 w-2 rounded-full ${token.dotClass}`} aria-hidden="true" />
              <span>{s.label}</span>
              {s.isTerminal && (
                <span className="text-[10px] font-medium text-slate-500 uppercase tracking-wide">
                  · Terminal
                </span>
              )}
            </div>
            {s.description && <div className="text-[11px] text-slate-500">{s.description}</div>}
          </div>
        );
      },
    },
    {
      key: 'aliases',
      header: 'Aliases',
      render: (s) => <AliasesSummary aliases={s.aliases} />,
    },
    {
      key: 'sortOrder',
      header: 'Order',
      align: 'right',
      sortable: true,
      sortValue: (s) => s.sortOrder,
      render: (s) => <span className="font-mono text-slate-600 tabular-nums">{s.sortOrder}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (s) => (
        <MasterRecordStatusCell
          active={s.active}
          isSystem={isProtectedWorkflowStatus(s)}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (s) => {
        if (!canManage) return <span className="text-[11px] text-slate-400">View only</span>;
        const protectedItem = isProtectedWorkflowStatus(s);
        return (
          <div className="inline-flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => openEdit(s)}
              className="text-[11px] font-medium text-slate-700 hover:text-slate-900 px-2 py-1 rounded hover:bg-slate-100"
            >
              Edit
            </button>
            {protectedItem ? (
              <span
                title="Core system workflow status; label/order/color may be customized but it cannot be archived."
                className="inline-flex items-center gap-1 text-[11px] text-slate-400 px-2 py-1"
              >
                <Lock className="h-3 w-3" aria-hidden="true" />
                Protected
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setArchiveTarget(s)}
                className="text-[11px] font-medium text-slate-600 hover:text-slate-900 px-2 py-1 rounded hover:bg-slate-100"
              >
                {s.active ? 'Archive' : 'Restore'}
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-700">
        <Info className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          <strong>Workflow Vocabulary Configuration:</strong> Each operational dimension keeps an independent status list and immutable <span className="font-mono">systemCode</span> for future lifecycle automation. Required system statuses cannot be archived.
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
        {WORKFLOW_GROUPS.map((g) => {
          const count = statuses.filter((s) => s.group === g && s.active).length;
          return (
            <button
              key={g}
              type="button"
              onClick={() => {
                setGroup(g);
                setSearch('');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap transition-colors tabular-nums ${
                group === g
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {WORKFLOW_GROUP_META[g].label} ({count})
            </button>
          );
        })}
      </div>

      <p className="text-xs text-slate-600">{meta.description}</p>

      <MasterDataToolbar
        search={search}
        onSearchChange={setSearch}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        sortBy={sortBy}
        onSortByChange={setSortBy}
        activeCount={activeCount}
        archivedCount={archivedCount}
        canManage={canManage}
        addLabel={`Add ${meta.singular}`}
        onAdd={openCreate}
      />

      <DataTable
        columns={columns}
        data={filteredItems}
        rowKey={(s) => s.id}
        emptyTitle={`No ${meta.label.toLowerCase()} configured`}
        emptyDescription={`Add ${meta.singular.toLowerCase()} statuses or load starter workflow defaults.`}
        emptyActionLabel={canManage ? `Add ${meta.singular}` : undefined}
        onEmptyAction={canManage ? openCreate : undefined}
      />

      <Dialog
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editing ? `Edit ${meta.singular} — ${editing.label}` : `New ${meta.singular}`}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          {formError && (
            <div className="px-3 py-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-7">
              <FormField id="wf-label" label="Display Label" required>
                <input
                  id="wf-label"
                  type="text"
                  value={label}
                  onChange={(e) => {
                    const next = e.target.value;
                    setLabel(next);
                    if (!editing && !systemCode) {
                      // Leave manual/auto clear without forcing
                    }
                  }}
                  placeholder="e.g., Under Legal Review"
                  className={inputControlClass}
                />
              </FormField>
            </div>
            <div className="sm:col-span-5">
              <FormField
                id="wf-syscode"
                label="System Code"
                required
                hint={editing ? 'Immutable system identifier.' : 'UPPER_SNAKE_CASE'}
              >
                <input
                  id="wf-syscode"
                  type="text"
                  value={systemCode}
                  disabled={Boolean(editing)}
                  onChange={(e) => setSystemCode(e.target.value.toUpperCase())}
                  placeholder="LEGAL_REVIEW"
                  className={`${inputControlClass} font-mono disabled:bg-slate-100 disabled:text-slate-500`}
                />
              </FormField>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
            <div className="sm:col-span-6">
              <FormField id="wf-color" label="Semantic Color Indicator">
                <select
                  id="wf-color"
                  value={colorToken}
                  onChange={(e) => setColorToken(e.target.value as WorkflowColorToken)}
                  className={inputControlClass}
                >
                  {WORKFLOW_COLOR_TOKENS.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>
            <div className="sm:col-span-3">
              <FormField id="wf-sort" label="Sort Order">
                <input
                  id="wf-sort"
                  type="number"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  className={inputControlClass}
                />
              </FormField>
            </div>
            <div className="sm:col-span-3 pt-4">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isTerminal}
                  onChange={(e) => setIsTerminal(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>Terminal State</span>
              </label>
            </div>
          </div>

          <FormField id="wf-aliases" label="Import Aliases (Optional)">
            <input
              id="wf-aliases"
              type="text"
              value={aliasesInput}
              onChange={(e) => setAliasesInput(e.target.value)}
              placeholder="Comma-separated spreadsheet status variations..."
              className={inputControlClass}
            />
          </FormField>

          <FormField id="wf-desc" label="Description (Optional)">
            <input
              id="wf-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="When this status applies..."
              className={inputControlClass}
            />
          </FormField>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200">
            <button
              type="button"
              disabled={saving}
              onClick={() => setModalOpen(false)}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Status'}
            </button>
          </div>
        </form>
      </Dialog>

      {archiveTarget && (
        <ConfirmationDialog
          open={true}
          onClose={() => setArchiveTarget(null)}
          onConfirm={() =>
            void onSaveStatus(
              {
                group: archiveTarget.group,
                systemCode: archiveTarget.systemCode,
                label: archiveTarget.label,
                description: archiveTarget.description,
                sortOrder: archiveTarget.sortOrder,
                colorToken: archiveTarget.colorToken,
                isSystem: archiveTarget.isSystem,
                isTerminal: archiveTarget.isTerminal,
                aliases: archiveTarget.aliases,
                active: !archiveTarget.active,
              },
              archiveTarget
            )
          }
          title={
            archiveTarget.active
              ? `Archive "${archiveTarget.label}"?`
              : `Restore "${archiveTarget.label}"?`
          }
          message={
            archiveTarget.active
              ? `Archiving hides "${archiveTarget.label}" from future selections while preserving historical records.`
              : `Restoring "${archiveTarget.label}" makes it selectable again.`
          }
          confirmLabel={archiveTarget.active ? 'Archive' : 'Restore'}
          destructive={archiveTarget.active}
        />
      )}
    </div>
  );
};
