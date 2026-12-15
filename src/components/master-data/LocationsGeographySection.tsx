import React, { useMemo, useState } from 'react';
import { MasterLocationRecord, MasterLocationType } from '../../types/engageos';
import { COUNTRY_CATALOG } from '../../data/countryPhoneCatalog';
import { LOCATION_TYPES, TIMEZONE_CATALOG } from '../../data/masterDataCatalog';
import {
  checkMasterDataDuplicate,
  filterAndSortMasterRecords,
  MasterSortOption,
  MasterStatusFilter,
  parseAliasesInput,
  validateLocationInput,
} from '../../services/masterDataService';
import { DataTable, DataTableColumn } from '../ui/DataTable';
import { ConfirmationDialog, Dialog } from '../ui/Dialog';
import { FormField, inputControlClass } from '../ui/FormField';
import { MasterDataToolbar, MasterRecordStatusCell } from './MasterDataShared';

export interface LocationsGeographySectionProps {
  locations: MasterLocationRecord[];
  usageCounts: Map<string, number>;
  canManage: boolean;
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
}

export const LocationsGeographySection: React.FC<LocationsGeographySectionProps> = ({
  locations,
  usageCounts,
  canManage,
  onSaveLocation,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<MasterStatusFilter>('Active');
  const [sortBy, setSortBy] = useState<MasterSortOption>('sortOrder');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MasterLocationRecord | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [country, setCountry] = useState('United Arab Emirates');
  const [countryCode, setCountryCode] = useState('AE');
  const [stateVal, setStateVal] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [timeZone, setTimeZone] = useState('Asia/Dubai');
  const [locationType, setLocationType] = useState<MasterLocationType>('Campus');
  const [description, setDescription] = useState('');
  const [aliasesInput, setAliasesInput] = useState('');
  const [sortOrder, setSortOrder] = useState('10');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [archiveTarget, setArchiveTarget] = useState<MasterLocationRecord | null>(null);

  const activeCount = locations.filter((l) => l.active).length;
  const archivedCount = locations.length - activeCount;

  const filteredItems = useMemo(
    () =>
      filterAndSortMasterRecords(locations, {
        search,
        statusFilter,
        sortBy,
        getLabel: (l) => l.name,
        getSearchText: (l) =>
          [
            l.name,
            l.code ?? '',
            l.country,
            l.countryCode,
            l.city ?? '',
            l.state ?? '',
            l.timeZone,
            ...(l.aliases ?? []),
          ].join(' '),
      }),
    [locations, search, statusFilter, sortBy]
  );

  const openCreate = () => {
    setEditing(null);
    setName('');
    setCode('');
    setCountry('United Arab Emirates');
    setCountryCode('AE');
    setStateVal('');
    setCity('');
    setAddress('');
    setTimeZone('Asia/Dubai');
    setLocationType('Campus');
    setDescription('');
    setAliasesInput('');
    setSortOrder(String((locations.length + 1) * 10));
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (loc: MasterLocationRecord) => {
    setEditing(loc);
    setName(loc.name);
    setCode(loc.code ?? '');
    setCountry(loc.country);
    setCountryCode(loc.countryCode);
    setStateVal(loc.state ?? '');
    setCity(loc.city ?? '');
    setAddress(loc.address ?? '');
    setTimeZone(loc.timeZone);
    setLocationType(loc.locationType ?? 'Campus');
    setDescription(loc.description ?? '');
    setAliasesInput((loc.aliases ?? []).join(', '));
    setSortOrder(String(loc.sortOrder));
    setFormError(null);
    setModalOpen(true);
  };

  const handleCountryChange = (selectedName: string) => {
    setCountry(selectedName);
    const match = COUNTRY_CATALOG.find((c) => c.name === selectedName);
    if (match) {
      setCountryCode(match.iso2);
      const suggestedTz = TIMEZONE_CATALOG.find((tz) => tz.countryIso2 === match.iso2);
      if (suggestedTz) setTimeZone(suggestedTz.zone);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const val = validateLocationInput({
      name,
      country,
      countryCode,
      timeZone,
      locationType,
    });
    if (!val.valid) {
      setFormError(Object.values(val.errors)[0] ?? 'Check highlighted fields.');
      return;
    }

    const dup = checkMasterDataDuplicate(
      name,
      locations,
      (x) => x.name,
      editing?.id,
      code
    );
    if (dup.isDuplicate) {
      setFormError(dup.reason ?? `"${name.trim()}" already exists.`);
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      await onSaveLocation(
        {
          name: name.trim(),
          code: code.trim() || undefined,
          country: country.trim(),
          countryCode: countryCode.trim().toUpperCase(),
          state: stateVal.trim() || undefined,
          city: city.trim() || undefined,
          address: address.trim() || undefined,
          timeZone: timeZone.trim(),
          locationType,
          description: description.trim() || undefined,
          sortOrder: Number(sortOrder) || 100,
          aliases: parseAliasesInput(aliasesInput),
          active: editing ? editing.active : true,
        },
        editing ?? undefined
      );
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save location.');
    } finally {
      setSaving(false);
    }
  };

  const columns: DataTableColumn<MasterLocationRecord>[] = [
    {
      key: 'code',
      header: 'Code',
      render: (l) => <span className="font-mono text-slate-700">{l.code || '—'}</span>,
    },
    {
      key: 'name',
      header: 'Location / Venue',
      sortable: true,
      sortValue: (l) => l.name,
      render: (l) => (
        <div>
          <div className="font-medium text-slate-900">{l.name}</div>
          <div className="text-[11px] text-slate-500">
            {l.locationType || 'Location'}
            {l.address ? ` · ${l.address}` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'geo',
      header: 'City / Country',
      render: (l) => (
        <span className="text-slate-700">
          {[l.city, l.state, `${l.country} (${l.countryCode})`].filter(Boolean).join(', ')}
        </span>
      ),
    },
    {
      key: 'tz',
      header: 'IANA Time Zone',
      render: (l) => <span className="font-mono text-slate-700">{l.timeZone}</span>,
    },
    {
      key: 'usage',
      header: 'Linked',
      align: 'right',
      render: (l) => <span className="tabular-nums text-slate-600">{usageCounts.get(l.id) ?? 0}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (l) => <MasterRecordStatusCell active={l.active} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (l) =>
        canManage ? (
          <div className="inline-flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => openEdit(l)}
              className="text-[11px] font-medium text-slate-700 hover:text-slate-900 px-2 py-1 rounded hover:bg-slate-100"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => setArchiveTarget(l)}
              className="text-[11px] font-medium text-slate-600 hover:text-slate-900 px-2 py-1 rounded hover:bg-slate-100"
            >
              {l.active ? 'Archive' : 'Restore'}
            </button>
          </div>
        ) : (
          <span className="text-[11px] text-slate-400">View only</span>
        ),
    },
  ];

  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-600">
        Institutional teaching campuses, executive hubs, partner venues, and IANA time zones used for cohorts, terms, and sessions. Independent of personal faculty home addresses.
      </p>

      <MasterDataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search campus, city, country, or timezone..."
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        sortBy={sortBy}
        onSortByChange={setSortBy}
        activeCount={activeCount}
        archivedCount={archivedCount}
        canManage={canManage}
        addLabel="Add Location"
        onAdd={openCreate}
      />

      <DataTable
        columns={columns}
        data={filteredItems}
        rowKey={(l) => l.id}
        emptyTitle="No institutional locations configured"
        emptyDescription="Add campuses, executive hubs, or virtual studios with country and IANA time zone metadata."
        emptyActionLabel={canManage ? 'Add First Location' : undefined}
        onEmptyAction={canManage ? openCreate : undefined}
      />

      <Dialog
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editing ? `Edit Location — ${editing.name}` : 'New Institutional Location'}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          {formError && (
            <div className="px-3 py-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-6">
              <FormField id="loc-name" label="Location / Venue Name" required>
                <input
                  id="loc-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Dubai DIFC Executive Hub"
                  className={inputControlClass}
                />
              </FormField>
            </div>
            <div className="sm:col-span-3">
              <FormField id="loc-code" label="Code">
                <input
                  id="loc-code"
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="DXB-01"
                  className={`${inputControlClass} font-mono`}
                />
              </FormField>
            </div>
            <div className="sm:col-span-3">
              <FormField id="loc-type" label="Venue Type">
                <select
                  id="loc-type"
                  value={locationType}
                  onChange={(e) => setLocationType(e.target.value as MasterLocationType)}
                  className={inputControlClass}
                >
                  {LOCATION_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-5">
              <FormField id="loc-country" label="Country" required>
                <select
                  id="loc-country"
                  value={country}
                  onChange={(e) => handleCountryChange(e.target.value)}
                  className={inputControlClass}
                >
                  {COUNTRY_CATALOG.map((c) => (
                    <option key={c.iso2} value={c.name}>
                      {c.name} ({c.iso2})
                    </option>
                  ))}
                </select>
              </FormField>
            </div>
            <div className="sm:col-span-2">
              <FormField id="loc-iso" label="ISO2">
                <input
                  id="loc-iso"
                  type="text"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value.toUpperCase())}
                  maxLength={4}
                  className={`${inputControlClass} font-mono`}
                />
              </FormField>
            </div>
            <div className="sm:col-span-5">
              <FormField id="loc-tz" label="IANA Time Zone" required>
                <input
                  id="loc-tz"
                  list="iana-tz-list"
                  type="text"
                  value={timeZone}
                  onChange={(e) => setTimeZone(e.target.value)}
                  placeholder="e.g., Asia/Dubai"
                  className={`${inputControlClass} font-mono`}
                />
                <datalist id="iana-tz-list">
                  {TIMEZONE_CATALOG.map((tz) => (
                    <option key={tz.zone} value={tz.zone}>
                      {tz.label}
                    </option>
                  ))}
                </datalist>
              </FormField>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField id="loc-city" label="City">
              <input
                id="loc-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g., Dubai"
                className={inputControlClass}
              />
            </FormField>
            <FormField id="loc-state" label="State / Emirate / Region">
              <input
                id="loc-state"
                type="text"
                value={stateVal}
                onChange={(e) => setStateVal(e.target.value)}
                placeholder="Optional"
                className={inputControlClass}
              />
            </FormField>
          </div>

          <FormField id="loc-address" label="Street Address / Room Details (Optional)">
            <input
              id="loc-address"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Building, street, or virtual bridge details..."
              className={inputControlClass}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-9">
              <FormField id="loc-aliases" label="Aliases (Optional)">
                <input
                  id="loc-aliases"
                  type="text"
                  value={aliasesInput}
                  onChange={(e) => setAliasesInput(e.target.value)}
                  placeholder="Comma-separated campus aliases..."
                  className={inputControlClass}
                />
              </FormField>
            </div>
            <div className="sm:col-span-3">
              <FormField id="loc-sort" label="Sort Order">
                <input
                  id="loc-sort"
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
              {saving ? 'Saving...' : 'Save Location'}
            </button>
          </div>
        </form>
      </Dialog>

      {archiveTarget && (
        <ConfirmationDialog
          open={true}
          onClose={() => setArchiveTarget(null)}
          onConfirm={() =>
            void onSaveLocation(
              {
                name: archiveTarget.name,
                code: archiveTarget.code,
                country: archiveTarget.country,
                countryCode: archiveTarget.countryCode,
                state: archiveTarget.state,
                city: archiveTarget.city,
                address: archiveTarget.address,
                timeZone: archiveTarget.timeZone,
                locationType: archiveTarget.locationType,
                description: archiveTarget.description,
                sortOrder: archiveTarget.sortOrder,
                aliases: archiveTarget.aliases,
                active: !archiveTarget.active,
              },
              archiveTarget
            )
          }
          title={
            archiveTarget.active
              ? `Archive "${archiveTarget.name}"?`
              : `Restore "${archiveTarget.name}"?`
          }
          message={
            archiveTarget.active
              ? `Archiving hides "${archiveTarget.name}" from new cohort, term, or session selectors while preserving existing links.`
              : `Restoring "${archiveTarget.name}" makes this location available again.`
          }
          confirmLabel={archiveTarget.active ? 'Archive' : 'Restore'}
          destructive={archiveTarget.active}
        />
      )}
    </div>
  );
};
