import React, { useMemo, useState } from 'react';
import { Lock, MapPin } from 'lucide-react';
import {
  EngagementMasterCategory,
  MasterEngagementOption,
} from '../../types/engageos';
import { COUNTRY_CATALOG } from '../../data/countryPhoneCatalog';
import { ENGAGEMENT_CATEGORY_META } from '../../data/masterDataCatalog';
import {
  checkMasterDataDuplicate,
  filterAndSortMasterRecords,
  isProtectedEngagementOption,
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

const ENGAGEMENT_CATEGORIES: EngagementMasterCategory[] = [
  'engagementType',
  'engagementCategory',
  'sessionFormat',
  'deliveryMode',
  'engagementLeadSource',
  'partnerOrganization',
  'taskCategory',
];

export interface EngagementConfigSectionProps {
  options: MasterEngagementOption[];
  canManage: boolean;
  onJumpToLocations: () => void;
  onSaveOption: (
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
}

export const EngagementConfigSection: React.FC<EngagementConfigSectionProps> = ({
  options,
  canManage,
  onJumpToLocations,
  onSaveOption,
}) => {
  const [category, setCategory] = useState<EngagementMasterCategory>('engagementType');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<MasterStatusFilter>('Active');
  const [sortBy, setSortBy] = useState<MasterSortOption>('sortOrder');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MasterEngagementOption | null>(null);
  const [label, setLabel] = useState('');
  const [code, setCode] = useState('');
  const [country, setCountry] = useState('');
  const [description, setDescription] = useState('');
  const [aliasesInput, setAliasesInput] = useState('');
  const [sortOrder, setSortOrder] = useState('10');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [archiveTarget, setArchiveTarget] = useState<MasterEngagementOption | null>(null);

  const categoryItems = useMemo(
    () => options.filter((o) => o.category === category),
    [options, category]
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
            o.systemCode ?? '',
            o.country ?? '',
            o.description ?? '',
            ...(o.aliases ?? []),
          ].join(' '),
      }),
    [categoryItems, search, statusFilter, sortBy]
  );

  const meta = ENGAGEMENT_CATEGORY_META[category];

  const openCreate = () => {
    setEditing(null);
    setLabel('');
    setCode('');
    setCountry('');
    setDescription('');
    setAliasesInput('');
    setSortOrder(String((categoryItems.length + 1) * 10));
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (item: MasterEngagementOption) => {
    setEditing(item);
    setLabel(item.label);
    setCode(item.code ?? '');
    setCountry(item.country ?? '');
    setDescription(item.description ?? '');
    setAliasesInput((item.aliases ?? []).join(', '));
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
      await onSaveOption(
        {
          category,
          label: cleanLabel,
          code: code.trim() || undefined,
          description: description.trim() || undefined,
          country: meta.supportsCountry ? country.trim() || undefined : undefined,
          sortOrder: Number(sortOrder) || 100,
          aliases: parseAliasesInput(aliasesInput),
          active: editing ? editing.active : true,
        },
        editing ?? undefined
      );
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save option.');
    } finally {
      setSaving(false);
    }
  };

  const columns: DataTableColumn<MasterEngagementOption>[] = [
    {
      key: 'code',
      header: 'Code',
      render: (o) => (
        <div className="font-mono text-slate-700">
          <div>{o.code || '—'}</div>
          {o.systemCode && (
            <div className="text-[10px] text-slate-400">{o.systemCode}</div>
          )}
        </div>
      ),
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
          {o.country && <div className="text-[11px] text-slate-500">Country: {o.country}</div>}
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
      key: 'status',
      header: 'Status',
      render: (o) => (
        <MasterRecordStatusCell
          active={o.active}
          isSystem={isProtectedEngagementOption(o)}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (o) => {
        if (!canManage) return <span className="text-[11px] text-slate-400">View only</span>;
        const isProtected = isProtectedEngagementOption(o);
        return (
          <div className="inline-flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => openEdit(o)}
              className="text-[11px] font-medium text-slate-700 hover:text-slate-900 px-2 py-1 rounded hover:bg-slate-100"
            >
              Edit
            </button>
            {isProtected ? (
              <span
                title="Commercial and Pro Bono are protected system engagement types required for financial rules."
                className="inline-flex items-center gap-1 text-[11px] text-slate-400 px-2 py-1"
              >
                <Lock className="h-3 w-3" aria-hidden="true" />
                Protected
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setArchiveTarget(o)}
                className="text-[11px] font-medium text-slate-600 hover:text-slate-900 px-2 py-1 rounded hover:bg-slate-100"
              >
                {o.active ? 'Archive' : 'Restore'}
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
        {ENGAGEMENT_CATEGORIES.map((cat) => {
          const count = options.filter((o) => o.category === cat && o.active).length;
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
              {ENGAGEMENT_CATEGORY_META[cat].label} ({count})
            </button>
          );
        })}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
        <span>{meta.description}</span>
        <button
          type="button"
          onClick={onJumpToLocations}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
        >
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          Manage Event / Session Locations in Locations &amp; Geography →
        </button>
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
        emptyDescription={`Add ${meta.singular.toLowerCase()} values to standardize future engagement and session workflows.`}
        emptyActionLabel={canManage ? `Add ${meta.singular}` : undefined}
        onEmptyAction={canManage ? openCreate : undefined}
      />

      <Dialog
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editing ? `Edit ${meta.singular} — ${editing.label}` : `New ${meta.singular}`}
        description={
          editing && isProtectedEngagementOption(editing)
            ? `Protected system type (${editing.systemCode}). You may customize the display label, description, or aliases; the system key stays immutable.`
            : undefined
        }
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          {formError && (
            <div className="px-3 py-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md">
              {formError}
            </div>
          )}

          {editing?.systemCode && (
            <div className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-md text-[11px] text-slate-600 flex items-center gap-2">
              <Lock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span>
                Immutable System Code: <span className="font-mono font-semibold text-slate-800">{editing.systemCode}</span>
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-8">
              <FormField id="engopt-label" label="Display Label" required>
                <input
                  id="engopt-label"
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Enter option label..."
                  className={inputControlClass}
                />
              </FormField>
            </div>
            <div className="sm:col-span-4">
              <FormField id="engopt-code" label="Short Code">
                <input
                  id="engopt-code"
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Optional"
                  className={`${inputControlClass} font-mono`}
                />
              </FormField>
            </div>
          </div>

          {meta.supportsCountry && (
            <FormField id="engopt-country" label="Partner Country (Optional)">
              <select
                id="engopt-country"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className={inputControlClass}
              >
                <option value="">Select country...</option>
                {COUNTRY_CATALOG.map((c) => (
                  <option key={c.iso2} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </FormField>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-9">
              <FormField id="engopt-aliases" label="Import Aliases (Optional)">
                <input
                  id="engopt-aliases"
                  type="text"
                  value={aliasesInput}
                  onChange={(e) => setAliasesInput(e.target.value)}
                  placeholder="e.g., Paid, Fee-based"
                  className={inputControlClass}
                />
              </FormField>
            </div>
            <div className="sm:col-span-3">
              <FormField id="engopt-sort" label="Sort Order">
                <input
                  id="engopt-sort"
                  type="number"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  className={inputControlClass}
                />
              </FormField>
            </div>
          </div>

          <FormField id="engopt-desc" label="Description (Optional)">
            <input
              id="engopt-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Internal usage notes..."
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
            void onSaveOption(
              {
                category: archiveTarget.category,
                label: archiveTarget.label,
                code: archiveTarget.code,
                description: archiveTarget.description,
                country: archiveTarget.country,
                sortOrder: archiveTarget.sortOrder,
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
              ? `Archiving hides "${archiveTarget.label}" from future selections without changing historical records.`
              : `Restoring "${archiveTarget.label}" makes it available again for engagement forms.`
          }
          confirmLabel={archiveTarget.active ? 'Archive' : 'Restore'}
          destructive={archiveTarget.active}
        />
      )}
    </div>
  );
};
