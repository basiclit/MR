import React, { useMemo, useState } from 'react';
import {
  FacultyTaxonomyCategory,
  FacultyTaxonomyOption,
} from '../../types/engageos';
import { TAXONOMY_CATEGORY_META } from '../../data/countryPhoneCatalog';
import {
  checkMasterDataDuplicate,
  filterAndSortMasterRecords,
  MasterSortOption,
  MasterStatusFilter,
  parseAliasesInput,
} from '../../services/masterDataService';
import { DataTable, DataTableColumn } from '../ui/DataTable';
import { ConfirmationDialog, Dialog } from '../ui/Dialog';
import { FormField, inputControlClass } from '../ui/FormField';
import {
  AliasesSummary,
  MasterDataToolbar,
  MasterRecordStatusCell,
} from './MasterDataShared';

const FACULTY_CATEGORIES: FacultyTaxonomyCategory[] = [
  'salutation',
  'industry',
  'tier',
  'facultyType',
  'focusArea',
  'speciality',
  'leadSource',
];

export interface FacultyClassificationsSectionProps {
  taxonomies: FacultyTaxonomyOption[];
  usageCounts: Map<string, number>;
  canManage: boolean;
  onCreateOption: (input: {
    category: FacultyTaxonomyCategory;
    label: string;
    code?: string;
    description?: string;
    aliases?: string[];
    parentOptionIds?: string[];
    sortOrder?: number;
  }) => Promise<void>;
  onUpdateOption: (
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
}

export const FacultyClassificationsSection: React.FC<FacultyClassificationsSectionProps> = ({
  taxonomies,
  usageCounts,
  canManage,
  onCreateOption,
  onUpdateOption,
}) => {
  const [category, setCategory] = useState<FacultyTaxonomyCategory>('salutation');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<MasterStatusFilter>('Active');
  const [sortBy, setSortBy] = useState<MasterSortOption>('sortOrder');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FacultyTaxonomyOption | null>(null);
  const [label, setLabel] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [aliasesInput, setAliasesInput] = useState('');
  const [parentFocusIds, setParentFocusIds] = useState<string[]>([]);
  const [sortOrder, setSortOrder] = useState('10');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [archiveTarget, setArchiveTarget] = useState<FacultyTaxonomyOption | null>(null);

  const categoryItems = useMemo(
    () => taxonomies.filter((t) => t.category === category),
    [taxonomies, category]
  );

  const focusAreaMap = useMemo(
    () =>
      new Map(
        taxonomies
          .filter((t) => t.category === 'focusArea')
          .map((t) => [t.id, t])
      ),
    [taxonomies]
  );

  const activeFocusAreas = useMemo(
    () =>
      taxonomies
        .filter((t) => t.category === 'focusArea' && t.active)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label)),
    [taxonomies]
  );

  const activeCount = categoryItems.filter((i) => i.active).length;
  const archivedCount = categoryItems.length - activeCount;

  const filteredItems = useMemo(
    () =>
      filterAndSortMasterRecords(categoryItems, {
        search,
        statusFilter,
        sortBy,
        getLabel: (o) => o.label,
        getSearchText: (o) =>
          [
            o.label,
            o.code ?? '',
            o.description ?? '',
            ...(o.aliases ?? []),
          ].join(' '),
      }),
    [categoryItems, search, statusFilter, sortBy]
  );

  const meta = TAXONOMY_CATEGORY_META[category];

  const openCreate = () => {
    setEditing(null);
    setLabel('');
    setCode('');
    setDescription('');
    setAliasesInput('');
    setParentFocusIds([]);
    setSortOrder(String((categoryItems.length + 1) * 10));
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (item: FacultyTaxonomyOption) => {
    setEditing(item);
    setLabel(item.label);
    setCode(item.code ?? '');
    setDescription(item.description ?? '');
    setAliasesInput((item.aliases ?? []).join(', '));
    setParentFocusIds([...(item.parentOptionIds ?? [])]);
    setSortOrder(String(item.sortOrder));
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const cleanLabel = label.trim();
    if (!cleanLabel) {
      setFormError(`${meta.singular} label is required.`);
      return;
    }

    const dup = checkMasterDataDuplicate(
      cleanLabel,
      categoryItems,
      (x) => x.label,
      editing?.id,
      code
    );
    if (dup.isDuplicate) {
      setFormError(dup.reason ?? `"${cleanLabel}" already exists.`);
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const aliases = parseAliasesInput(aliasesInput);
      const sort = Number(sortOrder) || 100;
      if (editing) {
        await onUpdateOption(editing, {
          label: cleanLabel,
          code: code.trim() || undefined,
          description: description.trim() || undefined,
          aliases,
          parentOptionIds: category === 'speciality' ? parentFocusIds : undefined,
          active: editing.active,
          sortOrder: sort,
        });
      } else {
        await onCreateOption({
          category,
          label: cleanLabel,
          code: code.trim() || undefined,
          description: description.trim() || undefined,
          aliases,
          parentOptionIds: category === 'speciality' ? parentFocusIds : undefined,
          sortOrder: sort,
        });
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save option.');
    } finally {
      setSaving(false);
    }
  };

  const columns: DataTableColumn<FacultyTaxonomyOption>[] = [
    {
      key: 'code',
      header: 'Code',
      render: (o) => <span className="font-mono text-slate-600">{o.code || '—'}</span>,
    },
    {
      key: 'label',
      header: meta.singular,
      sortable: true,
      sortValue: (o) => o.label,
      render: (o) => (
        <div>
          <div className="font-medium text-slate-900">{o.label}</div>
          {o.description && <div className="text-[11px] text-slate-500">{o.description}</div>}
          {category === 'speciality' && o.parentOptionIds && o.parentOptionIds.length > 0 && (
            <div className="text-[11px] text-slate-500 mt-0.5">
              Focus Areas:{' '}
              {o.parentOptionIds
                .map((pid) => focusAreaMap.get(pid)?.label ?? pid)
                .join(', ')}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'aliases',
      header: 'Import Aliases',
      render: (o) => <AliasesSummary aliases={o.aliases} />,
    },
    {
      key: 'sortOrder',
      header: 'Order',
      align: 'right',
      sortable: true,
      sortValue: (o) => o.sortOrder,
      render: (o) => <span className="font-mono text-slate-600 tabular-nums">{o.sortOrder}</span>,
    },
    {
      key: 'usage',
      header: 'Faculty Refs',
      align: 'right',
      render: (o) => (
        <span className="tabular-nums text-slate-600">{usageCounts.get(o.id) ?? 0}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (o) => <MasterRecordStatusCell active={o.active} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (o) =>
        canManage ? (
          <div className="inline-flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => openEdit(o)}
              className="text-[11px] font-medium text-slate-700 hover:text-slate-900 px-2 py-1 rounded hover:bg-slate-100"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => setArchiveTarget(o)}
              className="text-[11px] font-medium text-slate-600 hover:text-slate-900 px-2 py-1 rounded hover:bg-slate-100"
            >
              {o.active ? 'Archive' : 'Restore'}
            </button>
          </div>
        ) : (
          <span className="text-[11px] text-slate-400">View only</span>
        ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
        {FACULTY_CATEGORIES.map((cat) => {
          const count = taxonomies.filter((t) => t.category === cat && t.active).length;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategory(cat);
                setSearch('');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap transition-colors tabular-nums ${
                category === cat
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {TAXONOMY_CATEGORY_META[cat].label} ({count})
            </button>
          );
        })}
      </div>

      <div className="text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
        <span>
          {meta.description} (Maps to Excel column:{' '}
          <span className="font-mono text-slate-800">{meta.excelColumn}</span>)
        </span>
        <span className="text-[11px] text-slate-500">
          Synchronized live with Faculty Directory forms &amp; filters.
        </span>
      </div>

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
        rowKey={(o) => o.id}
        emptyTitle={`No ${meta.label.toLowerCase()} configured`}
        emptyDescription={`Add ${meta.singular.toLowerCase()} options here so they appear immediately in Faculty Directory forms.`}
        emptyActionLabel={canManage ? `Add ${meta.singular}` : undefined}
        onEmptyAction={canManage ? openCreate : undefined}
      />

      <Dialog
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editing ? `Edit ${meta.singular} — ${editing.label}` : `New ${meta.singular}`}
        description="Renaming updates labels everywhere while keeping the underlying ID stable for existing faculty profiles."
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          {formError && (
            <div className="px-3 py-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-8">
              <FormField id="ftax-label" label={`${meta.singular} Label`} required>
                <input
                  id="ftax-label"
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder={`Enter ${meta.singular.toLowerCase()}...`}
                  className={inputControlClass}
                />
              </FormField>
            </div>
            <div className="sm:col-span-4">
              <FormField id="ftax-code" label="Short Code">
                <input
                  id="ftax-code"
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Optional"
                  className={`${inputControlClass} font-mono`}
                />
              </FormField>
            </div>
          </div>

          {category === 'speciality' && (
            <FormField
              id="ftax-parents"
              label="Optional Focus Area Links"
              hint="Non-restrictive guidance linking this speciality to broader Focus Areas."
            >
              <div className="border border-slate-200 rounded-md p-2.5 max-h-32 overflow-y-auto space-y-1.5 bg-slate-50/40">
                {activeFocusAreas.length === 0 ? (
                  <p className="text-xs text-slate-500">No Focus Areas configured yet.</p>
                ) : (
                  activeFocusAreas.map((fa) => {
                    const checked = parentFocusIds.includes(fa.id);
                    return (
                      <label
                        key={fa.id}
                        className="flex items-center gap-2 text-xs text-slate-800 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setParentFocusIds((prev) =>
                              checked ? prev.filter((x) => x !== fa.id) : [...prev, fa.id]
                            )
                          }
                          className="rounded border-slate-300"
                        />
                        <span>{fa.label}</span>
                      </label>
                    );
                  })
                )}
              </div>
            </FormField>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-9">
              <FormField
                id="ftax-aliases"
                label="Import Aliases (Optional)"
                hint="Comma-separated spreadsheet variations mapped to this option."
              >
                <input
                  id="ftax-aliases"
                  type="text"
                  value={aliasesInput}
                  onChange={(e) => setAliasesInput(e.target.value)}
                  placeholder="e.g., Tech, IT, Software"
                  className={inputControlClass}
                />
              </FormField>
            </div>
            <div className="sm:col-span-3">
              <FormField id="ftax-sort" label="Sort Order">
                <input
                  id="ftax-sort"
                  type="number"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  className={inputControlClass}
                />
              </FormField>
            </div>
          </div>

          <FormField id="ftax-desc" label="Description (Optional)">
            <input
              id="ftax-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Internal guidance..."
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
              {saving ? 'Saving...' : 'Save Option'}
            </button>
          </div>
        </form>
      </Dialog>

      {archiveTarget && (
        <ConfirmationDialog
          open={true}
          onClose={() => setArchiveTarget(null)}
          onConfirm={() =>
            void onUpdateOption(archiveTarget, {
              label: archiveTarget.label,
              code: archiveTarget.code,
              description: archiveTarget.description,
              aliases: archiveTarget.aliases,
              parentOptionIds: archiveTarget.parentOptionIds,
              active: !archiveTarget.active,
              sortOrder: archiveTarget.sortOrder,
            })
          }
          title={
            archiveTarget.active
              ? `Archive "${archiveTarget.label}"?`
              : `Restore "${archiveTarget.label}"?`
          }
          message={
            archiveTarget.active
              ? `Archiving hides "${archiveTarget.label}" from new faculty selections while preserving it on ${usageCounts.get(archiveTarget.id) ?? 0} existing profile(s) and filters.`
              : `Restoring "${archiveTarget.label}" makes it available again across all Faculty Directory forms.`
          }
          confirmLabel={archiveTarget.active ? 'Archive' : 'Restore'}
          destructive={archiveTarget.active}
        />
      )}
    </div>
  );
};
