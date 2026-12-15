import React, { useMemo, useState } from 'react';
import { Info } from 'lucide-react';
import {
  FinanceConfigCategory,
  MasterEntityRecord,
  MasterFinanceConfigRecord,
  PaymentRuleType,
  PaymentTriggerEvent,
} from '../../types/engageos';
import {
  CURRENCY_CATALOG,
  FINANCE_CATEGORY_META,
  PAYMENT_RULE_TYPES,
  PAYMENT_TRIGGER_EVENTS,
} from '../../data/masterDataCatalog';
import {
  checkMasterDataDuplicate,
  filterAndSortMasterRecords,
  MasterSortOption,
  MasterStatusFilter,
  parseAliasesInput,
  validateFinanceConfigInput,
} from '../../services/masterDataService';
import { DataTable, DataTableColumn } from '../ui/DataTable';
import { ConfirmationDialog, Dialog } from '../ui/Dialog';
import { FormField, inputControlClass } from '../ui/FormField';
import { MasterDataToolbar, MasterRecordStatusCell } from './MasterDataShared';

const FINANCE_CATEGORIES: FinanceConfigCategory[] = [
  'currency',
  'paymentTerm',
  'expenseCategory',
  'paymentMethod',
  'financialDocCategory',
  'entityFinanceDefault',
];

export interface FinanceConfigSectionProps {
  configs: MasterFinanceConfigRecord[];
  entities: MasterEntityRecord[];
  canManage: boolean;
  onSaveConfig: (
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
}

export const FinanceConfigSection: React.FC<FinanceConfigSectionProps> = ({
  configs,
  entities,
  canManage,
  onSaveConfig,
}) => {
  const [category, setCategory] = useState<FinanceConfigCategory>('currency');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<MasterStatusFilter>('Active');
  const [sortBy, setSortBy] = useState<MasterSortOption>('sortOrder');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MasterFinanceConfigRecord | null>(null);
  const [label, setLabel] = useState('');
  const [code, setCode] = useState('');
  const [symbol, setSymbol] = useState('');
  const [decimalPlaces, setDecimalPlaces] = useState('2');
  const [operatingRegion, setOperatingRegion] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [systemRuleType, setSystemRuleType] = useState<PaymentRuleType>('NET_DAYS');
  const [daysOffset, setDaysOffset] = useState('30');
  const [triggerEvent, setTriggerEvent] = useState<PaymentTriggerEvent>('AFTER_INVOICE_RECEIPT');
  const [entityId, setEntityId] = useState('');
  const [defaultCurrencyCode, setDefaultCurrencyCode] = useState('USD');
  const [defaultPaymentTermId, setDefaultPaymentTermId] = useState('');
  const [description, setDescription] = useState('');
  const [aliasesInput, setAliasesInput] = useState('');
  const [sortOrder, setSortOrder] = useState('10');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [archiveTarget, setArchiveTarget] = useState<MasterFinanceConfigRecord | null>(null);

  const entityMap = useMemo(() => new Map(entities.map((e) => [e.id, e])), [entities]);
  const paymentTerms = useMemo(
    () => configs.filter((c) => c.category === 'paymentTerm' && c.active),
    [configs]
  );
  const activeCurrencies = useMemo(
    () => configs.filter((c) => c.category === 'currency' && c.active),
    [configs]
  );

  const categoryItems = useMemo(
    () => configs.filter((c) => c.category === category),
    [configs, category]
  );
  const activeCount = categoryItems.filter((i) => i.active).length;
  const archivedCount = categoryItems.length - activeCount;

  const filteredItems = useMemo(
    () =>
      filterAndSortMasterRecords(categoryItems, {
        search,
        statusFilter,
        sortBy,
        getLabel: (c) => c.label,
        getSearchText: (c) =>
          [
            c.label,
            c.code ?? '',
            c.symbol ?? '',
            c.operatingRegion ?? '',
            c.entityId ? entityMap.get(c.entityId)?.name ?? '' : '',
            ...(c.aliases ?? []),
          ].join(' '),
      }),
    [categoryItems, search, statusFilter, sortBy, entityMap]
  );

  const meta = FINANCE_CATEGORY_META[category];

  const openCreate = () => {
    setEditing(null);
    setLabel('');
    setCode('');
    setSymbol('');
    setDecimalPlaces('2');
    setOperatingRegion('');
    setIsDefault(false);
    setSystemRuleType('NET_DAYS');
    setDaysOffset('30');
    setTriggerEvent('AFTER_INVOICE_RECEIPT');
    const firstEnt = entities.find((e) => e.active);
    setEntityId(firstEnt?.id ?? '');
    setDefaultCurrencyCode(firstEnt?.defaultCurrency ?? activeCurrencies[0]?.code ?? 'USD');
    setDefaultPaymentTermId(paymentTerms[0]?.id ?? '');
    setDescription('');
    setAliasesInput('');
    setSortOrder(String((categoryItems.length + 1) * 10));
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (item: MasterFinanceConfigRecord) => {
    setEditing(item);
    setLabel(item.label);
    setCode(item.code ?? '');
    setSymbol(item.symbol ?? '');
    setDecimalPlaces(String(item.decimalPlaces ?? 2));
    setOperatingRegion(item.operatingRegion ?? '');
    setIsDefault(Boolean(item.isDefault));
    setSystemRuleType(item.systemRuleType ?? 'NET_DAYS');
    setDaysOffset(String(item.daysOffset ?? 30));
    setTriggerEvent(item.triggerEvent ?? 'AFTER_INVOICE_RECEIPT');
    setEntityId(item.entityId ?? '');
    setDefaultCurrencyCode(item.defaultCurrencyCode ?? 'USD');
    setDefaultPaymentTermId(item.defaultPaymentTermId ?? '');
    setDescription(item.description ?? '');
    setAliasesInput((item.aliases ?? []).join(', '));
    setSortOrder(String(item.sortOrder));
    setFormError(null);
    setModalOpen(true);
  };

  const handleApplyCurrencyPreset = (iso: string) => {
    const preset = CURRENCY_CATALOG.find((c) => c.code === iso);
    if (!preset) return;
    setCode(preset.code);
    setLabel(preset.label);
    setSymbol(preset.symbol);
    setDecimalPlaces(String(preset.decimalPlaces));
    setOperatingRegion(preset.operatingRegion);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const autoLabel =
      category === 'entityFinanceDefault' && !label.trim() && entityId
        ? `${entityMap.get(entityId)?.name ?? entityId} — ${defaultCurrencyCode}`
        : label.trim();

    const decNum = category === 'currency' ? Number(decimalPlaces) : undefined;
    const daysNum = category === 'paymentTerm' ? Number(daysOffset) : undefined;

    const val = validateFinanceConfigInput({
      category,
      label: autoLabel,
      code: code.trim() || undefined,
      decimalPlaces: decNum,
      daysOffset: daysNum,
      entityId: category === 'entityFinanceDefault' ? entityId : undefined,
      defaultCurrencyCode: category === 'entityFinanceDefault' ? defaultCurrencyCode : undefined,
    });
    if (!val.valid) {
      setFormError(Object.values(val.errors)[0] ?? 'Check highlighted fields.');
      return;
    }

    const dup = checkMasterDataDuplicate(
      category === 'currency' && code.trim() ? code.trim() : autoLabel,
      categoryItems,
      (x) => (category === 'currency' && x.code ? x.code : x.label),
      editing?.id,
      category === 'currency' ? undefined : code
    );
    if (dup.isDuplicate) {
      setFormError(dup.reason ?? 'Duplicate entry detected.');
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      await onSaveConfig(
        {
          category,
          label: autoLabel,
          code: code.trim() ? (category === 'currency' ? code.trim().toUpperCase() : code.trim()) : undefined,
          description: description.trim() || undefined,
          symbol: category === 'currency' ? symbol.trim() || undefined : undefined,
          decimalPlaces: decNum,
          operatingRegion: category === 'currency' ? operatingRegion.trim() || undefined : undefined,
          isDefault: category === 'currency' ? isDefault : undefined,
          systemRuleType: category === 'paymentTerm' ? systemRuleType : undefined,
          daysOffset: daysNum,
          triggerEvent: category === 'paymentTerm' ? triggerEvent : undefined,
          entityId: category === 'entityFinanceDefault' ? entityId : undefined,
          defaultCurrencyCode:
            category === 'entityFinanceDefault' ? defaultCurrencyCode.toUpperCase() : undefined,
          defaultPaymentTermId:
            category === 'entityFinanceDefault' ? defaultPaymentTermId || undefined : undefined,
          sortOrder: Number(sortOrder) || 100,
          aliases: parseAliasesInput(aliasesInput),
          active: editing ? editing.active : true,
        },
        editing ?? undefined
      );
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save finance configuration.');
    } finally {
      setSaving(false);
    }
  };

  const columns: DataTableColumn<MasterFinanceConfigRecord>[] = [
    {
      key: 'code',
      header: category === 'currency' ? 'ISO Code' : 'Code',
      render: (c) => (
        <span className="font-mono font-semibold text-slate-800">
          {c.code || c.defaultCurrencyCode || '—'}
        </span>
      ),
    },
    {
      key: 'label',
      header: meta.singular,
      sortable: true,
      sortValue: (c) => c.label,
      render: (c) => (
        <div>
          <div className="font-medium text-slate-900">
            {c.label}
            {c.isDefault && (
              <span className="ml-2 text-[10px] font-semibold uppercase tracking-wide text-blue-700">
                Org Default
              </span>
            )}
          </div>
          {c.description && <div className="text-[11px] text-slate-500">{c.description}</div>}
        </div>
      ),
    },
    {
      key: 'details',
      header:
        category === 'currency'
          ? 'Symbol / Precision / Region'
          : category === 'paymentTerm'
            ? 'System Calculation Rule'
            : category === 'entityFinanceDefault'
              ? 'Default Currency & Term'
              : 'Details',
      render: (c) => {
        if (category === 'currency') {
          return (
            <span className="text-slate-700 tabular-nums">
              {c.symbol || c.code} · {c.decimalPlaces ?? 2} decimals
              {c.operatingRegion ? ` · ${c.operatingRegion}` : ''}
            </span>
          );
        }
        if (category === 'paymentTerm') {
          return (
            <span className="font-mono text-[11px] text-slate-700">
              {c.systemRuleType || 'NET_DAYS'} ({c.daysOffset ?? 0}d · {c.triggerEvent || 'AFTER_INVOICE_RECEIPT'})
            </span>
          );
        }
        if (category === 'entityFinanceDefault') {
          const entName = c.entityId ? entityMap.get(c.entityId)?.name ?? c.entityId : '—';
          const termName = c.defaultPaymentTermId
            ? configs.find((t) => t.id === c.defaultPaymentTermId)?.label
            : undefined;
          return (
            <span className="text-slate-700">
              {entName} · {c.defaultCurrencyCode}
              {termName ? ` · ${termName}` : ''}
            </span>
          );
        }
        return <span className="text-slate-500">{c.description || '—'}</span>;
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (c) => <MasterRecordStatusCell active={c.active} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (c) =>
        canManage ? (
          <div className="inline-flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => openEdit(c)}
              className="text-[11px] font-medium text-slate-700 hover:text-slate-900 px-2 py-1 rounded hover:bg-slate-100"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => setArchiveTarget(c)}
              className="text-[11px] font-medium text-slate-600 hover:text-slate-900 px-2 py-1 rounded hover:bg-slate-100"
            >
              {c.active ? 'Archive' : 'Restore'}
            </button>
          </div>
        ) : (
          <span className="text-[11px] text-slate-400">View only</span>
        ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-700">
        <Info className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          <strong>Reference Configuration Only:</strong> Currencies, payment terms, expense categories, and entity defaults configured here power upcoming Engagement and Finance Tracker modules. No automated FX conversion or invoice payouts execute in this phase.
        </span>
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto">
        {FINANCE_CATEGORIES.map((cat) => {
          const count = configs.filter((c) => c.category === cat && c.active).length;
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
              {FINANCE_CATEGORY_META[cat].label} ({count})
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
        rowKey={(c) => c.id}
        emptyTitle={`No ${meta.label.toLowerCase()} configured`}
        emptyDescription={`Configure institutional ${meta.label.toLowerCase()} to standardize future finance workflows.`}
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

          {category === 'currency' && !editing && (
            <FormField id="fin-cur-preset" label="Quick Select ISO 4217 Currency">
              <select
                id="fin-cur-preset"
                value=""
                onChange={(e) => handleApplyCurrencyPreset(e.target.value)}
                className={inputControlClass}
              >
                <option value="">Choose standard currency to prefill...</option>
                {CURRENCY_CATALOG.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.label} ({c.symbol})
                  </option>
                ))}
              </select>
            </FormField>
          )}

          {category === 'entityFinanceDefault' ? (
            <div className="space-y-3">
              <FormField id="fin-ent-id" label="Institutional Entity" required>
                <select
                  id="fin-ent-id"
                  value={entityId}
                  onChange={(e) => {
                    const eid = e.target.value;
                    setEntityId(eid);
                    const ent = entityMap.get(eid);
                    if (ent?.defaultCurrency) setDefaultCurrencyCode(ent.defaultCurrency);
                  }}
                  className={inputControlClass}
                >
                  <option value="">Select Entity...</option>
                  {entities
                    .filter((e) => e.active)
                    .map((ent) => (
                      <option key={ent.id} value={ent.id}>
                        {ent.name}
                      </option>
                    ))}
                </select>
              </FormField>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField id="fin-def-cur" label="Default Currency (ISO)" required>
                  <select
                    id="fin-def-cur"
                    value={defaultCurrencyCode}
                    onChange={(e) => setDefaultCurrencyCode(e.target.value)}
                    className={inputControlClass}
                  >
                    {(activeCurrencies.length > 0 ? activeCurrencies : CURRENCY_CATALOG).map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} — {c.label}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField id="fin-def-term" label="Default Payment Term">
                  <select
                    id="fin-def-term"
                    value={defaultPaymentTermId}
                    onChange={(e) => setDefaultPaymentTermId(e.target.value)}
                    className={inputControlClass}
                  >
                    <option value="">None specified</option>
                    {paymentTerms.map((pt) => (
                      <option key={pt.id} value={pt.id}>
                        {pt.label}
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>
              <FormField id="fin-def-label" label="Summary Label (Optional)">
                <input
                  id="fin-def-label"
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Auto-generated from Entity + Currency if left blank"
                  className={inputControlClass}
                />
              </FormField>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-8">
                <FormField id="fin-label" label="Display Label" required>
                  <input
                    id="fin-label"
                    type="text"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder={category === 'currency' ? 'US Dollar' : 'Enter label...'}
                    className={inputControlClass}
                  />
                </FormField>
              </div>
              <div className="sm:col-span-4">
                <FormField
                  id="fin-code"
                  label={category === 'currency' ? 'ISO 4217 Code' : 'Code'}
                  required={category === 'currency'}
                >
                  <input
                    id="fin-code"
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder={category === 'currency' ? 'USD' : 'Optional'}
                    className={`${inputControlClass} font-mono`}
                  />
                </FormField>
              </div>
            </div>
          )}

          {category === 'currency' && (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-3">
                <FormField id="fin-symbol" label="Symbol">
                  <input
                    id="fin-symbol"
                    type="text"
                    value={symbol}
                    onChange={(e) => setSymbol(e.target.value)}
                    placeholder="$"
                    className={inputControlClass}
                  />
                </FormField>
              </div>
              <div className="sm:col-span-3">
                <FormField id="fin-dec" label="Decimals">
                  <input
                    id="fin-dec"
                    type="number"
                    min={0}
                    max={4}
                    value={decimalPlaces}
                    onChange={(e) => setDecimalPlaces(e.target.value)}
                    className={inputControlClass}
                  />
                </FormField>
              </div>
              <div className="sm:col-span-6">
                <FormField id="fin-region" label="Operating Region">
                  <input
                    id="fin-region"
                    type="text"
                    value={operatingRegion}
                    onChange={(e) => setOperatingRegion(e.target.value)}
                    placeholder="e.g., Europe / Global"
                    className={inputControlClass}
                  />
                </FormField>
              </div>
              <div className="sm:col-span-12">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isDefault}
                    onChange={(e) => setIsDefault(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Mark as organization default currency</span>
                </label>
              </div>
            </div>
          )}

          {category === 'paymentTerm' && (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-5">
                <FormField id="fin-rule-type" label="System Rule Type">
                  <select
                    id="fin-rule-type"
                    value={systemRuleType}
                    onChange={(e) => setSystemRuleType(e.target.value as PaymentRuleType)}
                    className={inputControlClass}
                  >
                    {PAYMENT_RULE_TYPES.map((rt) => (
                      <option key={rt.value} value={rt.value}>
                        {rt.label}
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>
              <div className="sm:col-span-3">
                <FormField id="fin-days" label="Days Offset">
                  <input
                    id="fin-days"
                    type="number"
                    min={0}
                    max={365}
                    value={daysOffset}
                    onChange={(e) => setDaysOffset(e.target.value)}
                    className={inputControlClass}
                  />
                </FormField>
              </div>
              <div className="sm:col-span-4">
                <FormField id="fin-trigger" label="Trigger Event">
                  <select
                    id="fin-trigger"
                    value={triggerEvent}
                    onChange={(e) => setTriggerEvent(e.target.value as PaymentTriggerEvent)}
                    className={inputControlClass}
                  >
                    {PAYMENT_TRIGGER_EVENTS.map((te) => (
                      <option key={te.value} value={te.value}>
                        {te.label}
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-9">
              <FormField id="fin-aliases" label="Import Aliases (Optional)">
                <input
                  id="fin-aliases"
                  type="text"
                  value={aliasesInput}
                  onChange={(e) => setAliasesInput(e.target.value)}
                  placeholder="Comma-separated spreadsheet variations..."
                  className={inputControlClass}
                />
              </FormField>
            </div>
            <div className="sm:col-span-3">
              <FormField id="fin-sort" label="Sort Order">
                <input
                  id="fin-sort"
                  type="number"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  className={inputControlClass}
                />
              </FormField>
            </div>
          </div>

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
              {saving ? 'Saving...' : 'Save Configuration'}
            </button>
          </div>
        </form>
      </Dialog>

      {archiveTarget && (
        <ConfirmationDialog
          open={true}
          onClose={() => setArchiveTarget(null)}
          onConfirm={() =>
            void onSaveConfig(
              {
                category: archiveTarget.category,
                label: archiveTarget.label,
                code: archiveTarget.code,
                description: archiveTarget.description,
                symbol: archiveTarget.symbol,
                decimalPlaces: archiveTarget.decimalPlaces,
                operatingRegion: archiveTarget.operatingRegion,
                isDefault: archiveTarget.isDefault,
                systemRuleType: archiveTarget.systemRuleType,
                daysOffset: archiveTarget.daysOffset,
                triggerEvent: archiveTarget.triggerEvent,
                entityId: archiveTarget.entityId,
                defaultCurrencyCode: archiveTarget.defaultCurrencyCode,
                defaultPaymentTermId: archiveTarget.defaultPaymentTermId,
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
              ? `Archiving hides "${archiveTarget.label}" from future finance selections while preserving historical records.`
              : `Restoring "${archiveTarget.label}" makes it available again.`
          }
          confirmLabel={archiveTarget.active ? 'Archive' : 'Restore'}
          destructive={archiveTarget.active}
        />
      )}
    </div>
  );
};
