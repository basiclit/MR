import React, { useMemo, useState } from 'react';
import { AlertTriangle, ChevronRight, GitBranch } from 'lucide-react';
import {
  MasterCohortRecord,
  MasterDataDataset,
  MasterEntityRecord,
  MasterLocationRecord,
  MasterProgramRecord,
  MasterTermRecord,
} from '../../types/engageos';
import { COUNTRY_CATALOG } from '../../data/countryPhoneCatalog';
import { CURRENCY_CATALOG } from '../../data/masterDataCatalog';
import {
  checkAcademicArchivalDependencies,
  checkMasterDataDuplicate,
  filterAndSortMasterRecords,
  getCohortsForProgram,
  getProgramsForEntity,
  getTermsForCohort,
  MasterSortOption,
  MasterStatusFilter,
  parseAliasesInput,
  validateCohortInput,
  validateEntityInput,
  validateProgramInput,
  validateTermInput,
} from '../../services/masterDataService';
import { DataTable, DataTableColumn } from '../ui/DataTable';
import { ConfirmationDialog, Dialog } from '../ui/Dialog';
import { FormField, inputControlClass } from '../ui/FormField';
import {
  AliasesSummary,
  MasterDataToolbar,
  MasterRecordStatusCell,
} from './MasterDataShared';

type AcademicTab = 'entities' | 'programs' | 'cohorts' | 'terms';

export interface AcademicStructureSectionProps {
  dataset: MasterDataDataset;
  usageCounts: Map<string, number>;
  canManage: boolean;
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
}

export const AcademicStructureSection: React.FC<AcademicStructureSectionProps> = ({
  dataset,
  usageCounts,
  canManage,
  onSaveEntity,
  onSaveProgram,
  onSaveCohort,
  onSaveTerm,
}) => {
  const [tab, setTab] = useState<AcademicTab>('entities');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<MasterStatusFilter>('Active');
  const [sortBy, setSortBy] = useState<MasterSortOption>('sortOrder');

  // Interactive Dependent Selector Preview state
  const [previewEntityId, setPreviewEntityId] = useState('');
  const [previewProgramId, setPreviewProgramId] = useState('');
  const [previewCohortId, setPreviewCohortId] = useState('');
  const [previewTermId, setPreviewTermId] = useState('');

  // Form Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEntity, setEditingEntity] = useState<MasterEntityRecord | null>(null);
  const [editingProgram, setEditingProgram] = useState<MasterProgramRecord | null>(null);
  const [editingCohort, setEditingCohort] = useState<MasterCohortRecord | null>(null);
  const [editingTerm, setEditingTerm] = useState<MasterTermRecord | null>(null);

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [country, setCountry] = useState('');
  const [defaultCurrency, setDefaultCurrency] = useState('USD');
  const [selectedEntityIds, setSelectedEntityIds] = useState<string[]>([]);
  const [primaryEntityId, setPrimaryEntityId] = useState('');
  const [programId, setProgramId] = useState('');
  const [cohortEntityId, setCohortEntityId] = useState('');
  const [selectedCohortIds, setSelectedCohortIds] = useState<string[]>([]);
  const [primaryCohortId, setPrimaryCohortId] = useState('');
  const [locationId, setLocationId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortOrder, setSortOrder] = useState('10');
  const [aliasesInput, setAliasesInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Archival / dependency state
  const [archiveTarget, setArchiveTarget] = useState<{
    kind: 'entity' | 'program' | 'cohort' | 'term';
    id: string;
    label: string;
    nextActive: boolean;
    blockingMessage?: string;
  } | null>(null);

  const entityMap = useMemo(
    () => new Map(dataset.entities.map((e) => [e.id, e])),
    [dataset.entities]
  );
  const programMap = useMemo(
    () => new Map(dataset.programs.map((p) => [p.id, p])),
    [dataset.programs]
  );
  const cohortMap = useMemo(
    () => new Map(dataset.cohorts.map((c) => [c.id, c])),
    [dataset.cohorts]
  );
  const locationMap = useMemo(
    () => new Map(dataset.locations.map((l) => [l.id, l])),
    [dataset.locations]
  );

  // Cascading Dependent Selector Preview lists
  const previewPrograms = useMemo(
    () => getProgramsForEntity(dataset.programs, previewEntityId),
    [dataset.programs, previewEntityId]
  );
  const previewCohorts = useMemo(
    () => getCohortsForProgram(dataset.cohorts, previewProgramId, previewEntityId || undefined),
    [dataset.cohorts, previewProgramId, previewEntityId]
  );
  const previewTerms = useMemo(
    () => getTermsForCohort(dataset.terms, previewCohortId),
    [dataset.terms, previewCohortId]
  );

  const currentItems =
    tab === 'entities'
      ? dataset.entities
      : tab === 'programs'
        ? dataset.programs
        : tab === 'cohorts'
          ? dataset.cohorts
          : dataset.terms;
  const activeCount = currentItems.filter((i) => i.active).length;
  const archivedCount = currentItems.length - activeCount;

  const filteredEntities = useMemo(
    () =>
      filterAndSortMasterRecords(dataset.entities, {
        search,
        statusFilter,
        sortBy,
        getLabel: (e) => e.name,
        getSearchText: (e) =>
          [e.name, e.code ?? '', e.country ?? '', ...(e.aliases ?? [])].join(' '),
      }),
    [dataset.entities, search, statusFilter, sortBy]
  );

  const filteredPrograms = useMemo(
    () =>
      filterAndSortMasterRecords(dataset.programs, {
        search,
        statusFilter,
        sortBy,
        getLabel: (p) => p.name,
        getSearchText: (p) =>
          [
            p.name,
            p.code ?? '',
            ...p.entityIds.map((id) => entityMap.get(id)?.name ?? id),
            ...(p.aliases ?? []),
          ].join(' '),
      }),
    [dataset.programs, search, statusFilter, sortBy, entityMap]
  );

  const filteredCohorts = useMemo(
    () =>
      filterAndSortMasterRecords(dataset.cohorts, {
        search,
        statusFilter,
        sortBy,
        getLabel: (c) => c.name,
        getSearchText: (c) =>
          [
            c.name,
            c.code ?? '',
            c.programId ? programMap.get(c.programId)?.name ?? '' : '',
            c.locationLabel ?? '',
            ...(c.aliases ?? []),
          ].join(' '),
      }),
    [dataset.cohorts, search, statusFilter, sortBy, programMap]
  );

  const filteredTerms = useMemo(
    () =>
      filterAndSortMasterRecords(dataset.terms, {
        search,
        statusFilter,
        sortBy,
        getLabel: (t) => t.name,
        getSearchText: (t) =>
          [
            t.name,
            t.code ?? '',
            ...t.cohortIds.map((id) => cohortMap.get(id)?.name ?? id),
            t.locationLabel ?? '',
            ...(t.aliases ?? []),
          ].join(' '),
      }),
    [dataset.terms, search, statusFilter, sortBy, cohortMap]
  );

  const openCreateModal = () => {
    setEditingEntity(null);
    setEditingProgram(null);
    setEditingCohort(null);
    setEditingTerm(null);
    setName('');
    setCode('');
    setDescription('');
    setCountry('');
    setDefaultCurrency('USD');
    const firstActiveEntity = dataset.entities.find((e) => e.active)?.id ?? '';
    setSelectedEntityIds(firstActiveEntity ? [firstActiveEntity] : []);
    setPrimaryEntityId(firstActiveEntity);
    const firstActiveProgram = dataset.programs.find((p) => p.active)?.id ?? '';
    setProgramId(firstActiveProgram);
    setCohortEntityId(
      (firstActiveProgram && programMap.get(firstActiveProgram)?.primaryEntityId) ||
        firstActiveEntity
    );
    const firstActiveCohort = dataset.cohorts.find((c) => c.active)?.id ?? '';
    setSelectedCohortIds(firstActiveCohort ? [firstActiveCohort] : []);
    setPrimaryCohortId(firstActiveCohort);
    setLocationId('');
    setStartDate('');
    setEndDate('');
    setSortOrder(String((currentItems.length + 1) * 10));
    setAliasesInput('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditEntity = (rec: MasterEntityRecord) => {
    setTab('entities');
    setEditingEntity(rec);
    setEditingProgram(null);
    setEditingCohort(null);
    setEditingTerm(null);
    setName(rec.name);
    setCode(rec.code ?? '');
    setDescription(rec.description ?? '');
    setCountry(rec.country ?? '');
    setDefaultCurrency(rec.defaultCurrency ?? 'USD');
    setSortOrder(String(rec.sortOrder ?? 10));
    setAliasesInput((rec.aliases ?? []).join(', '));
    setFormError(null);
    setModalOpen(true);
  };

  const openEditProgram = (rec: MasterProgramRecord) => {
    setTab('programs');
    setEditingEntity(null);
    setEditingProgram(rec);
    setEditingCohort(null);
    setEditingTerm(null);
    setName(rec.name);
    setCode(rec.code ?? '');
    setDescription(rec.description ?? '');
    setSelectedEntityIds([...rec.entityIds]);
    setPrimaryEntityId(rec.primaryEntityId ?? rec.entityIds[0] ?? '');
    setStartDate(rec.startDate ?? '');
    setEndDate(rec.endDate ?? '');
    setSortOrder(String(rec.sortOrder ?? 10));
    setAliasesInput((rec.aliases ?? []).join(', '));
    setFormError(null);
    setModalOpen(true);
  };

  const openEditCohort = (rec: MasterCohortRecord) => {
    setTab('cohorts');
    setEditingEntity(null);
    setEditingProgram(null);
    setEditingCohort(rec);
    setEditingTerm(null);
    setName(rec.name);
    setCode(rec.code ?? '');
    setDescription(rec.description ?? '');
    setProgramId(rec.programId ?? '');
    setCohortEntityId(rec.entityId ?? '');
    setLocationId(rec.locationId ?? '');
    setStartDate(rec.startDate ?? '');
    setEndDate(rec.endDate ?? '');
    setSortOrder(String(rec.sortOrder ?? 10));
    setAliasesInput((rec.aliases ?? []).join(', '));
    setFormError(null);
    setModalOpen(true);
  };

  const openEditTerm = (rec: MasterTermRecord) => {
    setTab('terms');
    setEditingEntity(null);
    setEditingProgram(null);
    setEditingCohort(null);
    setEditingTerm(rec);
    setName(rec.name);
    setCode(rec.code ?? '');
    setDescription(rec.description ?? '');
    setSelectedCohortIds([...rec.cohortIds]);
    setPrimaryCohortId(rec.primaryCohortId ?? rec.cohortIds[0] ?? '');
    setLocationId(rec.locationId ?? '');
    setStartDate(rec.startDate ?? '');
    setEndDate(rec.endDate ?? '');
    setSortOrder(String(rec.sortOrder ?? 10));
    setAliasesInput((rec.aliases ?? []).join(', '));
    setFormError(null);
    setModalOpen(true);
  };

  const handleRequestToggleActive = (
    kind: 'entity' | 'program' | 'cohort' | 'term',
    id: string,
    label: string,
    currentlyActive: boolean
  ) => {
    if (currentlyActive && kind !== 'term') {
      const check = checkAcademicArchivalDependencies(kind, id, dataset);
      if (check.hasActiveDependents) {
        setArchiveTarget({
          kind,
          id,
          label,
          nextActive: false,
          blockingMessage: check.summaryMessage,
        });
        return;
      }
    }
    setArchiveTarget({
      kind,
      id,
      label,
      nextActive: !currentlyActive,
    });
  };

  const handleConfirmArchive = async () => {
    if (!archiveTarget || archiveTarget.blockingMessage) return;
    const { kind, id, nextActive } = archiveTarget;
    if (kind === 'entity') {
      const existing = dataset.entities.find((e) => e.id === id);
      if (existing) await onSaveEntity({ ...existing, active: nextActive }, existing);
    } else if (kind === 'program') {
      const existing = dataset.programs.find((p) => p.id === id);
      if (existing) await onSaveProgram({ ...existing, active: nextActive }, existing);
    } else if (kind === 'cohort') {
      const existing = dataset.cohorts.find((c) => c.id === id);
      if (existing) await onSaveCohort({ ...existing, active: nextActive }, existing);
    } else {
      const existing = dataset.terms.find((t) => t.id === id);
      if (existing) await onSaveTerm({ ...existing, active: nextActive }, existing);
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const parsedAliases = parseAliasesInput(aliasesInput);
    const parsedSort = Number(sortOrder) || 100;

    if (tab === 'entities') {
      const val = validateEntityInput({ name, code, defaultCurrency, description });
      if (!val.valid) {
        setFormError(Object.values(val.errors)[0] ?? 'Check highlighted fields.');
        return;
      }
      const dup = checkMasterDataDuplicate(
        name,
        dataset.entities,
        (x) => x.name,
        editingEntity?.id,
        code
      );
      if (dup.isDuplicate) {
        setFormError(dup.reason ?? 'Duplicate entity detected.');
        return;
      }
      setSaving(true);
      setFormError(null);
      try {
        await onSaveEntity(
          {
            name: name.trim(),
            code: code.trim() || undefined,
            description: description.trim() || undefined,
            country: country.trim() || undefined,
            defaultCurrency: defaultCurrency.trim() || undefined,
            sortOrder: parsedSort,
            aliases: parsedAliases,
            active: editingEntity ? editingEntity.active : true,
          },
          editingEntity ?? undefined
        );
        setModalOpen(false);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Failed to save Entity.');
      } finally {
        setSaving(false);
      }
      return;
    }

    if (tab === 'programs') {
      const val = validateProgramInput({
        name,
        code,
        entityIds: selectedEntityIds,
        startDate,
        endDate,
        description,
      });
      if (!val.valid) {
        setFormError(Object.values(val.errors)[0] ?? 'Check highlighted fields.');
        return;
      }
      const dup = checkMasterDataDuplicate(
        name,
        dataset.programs,
        (x) => x.name,
        editingProgram?.id,
        code
      );
      if (dup.isDuplicate) {
        setFormError(dup.reason ?? 'Duplicate program detected.');
        return;
      }
      setSaving(true);
      setFormError(null);
      try {
        await onSaveProgram(
          {
            name: name.trim(),
            code: code.trim() || undefined,
            entityIds: selectedEntityIds,
            primaryEntityId: primaryEntityId || selectedEntityIds[0],
            description: description.trim() || undefined,
            startDate: startDate || undefined,
            endDate: endDate || undefined,
            sortOrder: parsedSort,
            aliases: parsedAliases,
            active: editingProgram ? editingProgram.active : true,
          },
          editingProgram ?? undefined
        );
        setModalOpen(false);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Failed to save Program.');
      } finally {
        setSaving(false);
      }
      return;
    }

    if (tab === 'cohorts') {
      const val = validateCohortInput({
        name,
        code,
        programId,
        startDate,
        endDate,
        description,
      });
      if (!val.valid) {
        setFormError(Object.values(val.errors)[0] ?? 'Check highlighted fields.');
        return;
      }
      const dup = checkMasterDataDuplicate(
        name,
        dataset.cohorts,
        (x) => x.name,
        editingCohort?.id,
        code
      );
      if (dup.isDuplicate) {
        setFormError(dup.reason ?? 'Duplicate cohort detected.');
        return;
      }
      const locObj: MasterLocationRecord | undefined = locationId
        ? locationMap.get(locationId)
        : undefined;
      setSaving(true);
      setFormError(null);
      try {
        await onSaveCohort(
          {
            name: name.trim(),
            code: code.trim() || undefined,
            programId: programId || undefined,
            entityId:
              cohortEntityId || programMap.get(programId)?.primaryEntityId || undefined,
            locationId: locObj?.id,
            locationLabel: locObj?.name,
            startDate: startDate || undefined,
            endDate: endDate || undefined,
            description: description.trim() || undefined,
            sortOrder: parsedSort,
            aliases: parsedAliases,
            active: editingCohort ? editingCohort.active : true,
          },
          editingCohort ?? undefined
        );
        setModalOpen(false);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Failed to save Cohort.');
      } finally {
        setSaving(false);
      }
      return;
    }

    const val = validateTermInput({
      name,
      code,
      cohortIds: selectedCohortIds,
      startDate,
      endDate,
      description,
    });
    if (!val.valid) {
      setFormError(Object.values(val.errors)[0] ?? 'Check highlighted fields.');
      return;
    }
    const dup = checkMasterDataDuplicate(
      name,
      dataset.terms,
      (x) => x.name,
      editingTerm?.id,
      code
    );
    if (dup.isDuplicate) {
      setFormError(dup.reason ?? 'Duplicate term detected.');
      return;
    }
    const locObj: MasterLocationRecord | undefined = locationId
      ? locationMap.get(locationId)
      : undefined;
    setSaving(true);
    setFormError(null);
    try {
      await onSaveTerm(
        {
          name: name.trim(),
          code: code.trim() || undefined,
          cohortIds: selectedCohortIds,
          primaryCohortId: primaryCohortId || selectedCohortIds[0],
          locationId: locObj?.id,
          locationLabel: locObj?.name,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          description: description.trim() || undefined,
          sortOrder: parsedSort,
          aliases: parsedAliases,
          active: editingTerm ? editingTerm.active : true,
        },
        editingTerm ?? undefined
      );
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save Term.');
    } finally {
      setSaving(false);
    }
  };

  const renderActionsCell = (
    kind: 'entity' | 'program' | 'cohort' | 'term',
    id: string,
    label: string,
    active: boolean,
    onEdit: () => void
  ) =>
    canManage ? (
      <div className="inline-flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onEdit}
          className="text-[11px] font-medium text-slate-700 hover:text-slate-900 px-2 py-1 rounded hover:bg-slate-100"
        >
          Edit
        </button>
        <button
          type="button"
          onClick={() => handleRequestToggleActive(kind, id, label, active)}
          className="text-[11px] font-medium text-slate-600 hover:text-slate-900 px-2 py-1 rounded hover:bg-slate-100"
        >
          {active ? 'Archive' : 'Restore'}
        </button>
      </div>
    ) : (
      <span className="text-[11px] text-slate-400">View only</span>
    );

  const entityColumns: DataTableColumn<MasterEntityRecord>[] = [
    {
      key: 'code',
      header: 'Code',
      render: (e) => <span className="font-mono text-slate-700">{e.code || '—'}</span>,
    },
    {
      key: 'name',
      header: 'Entity Name',
      sortable: true,
      sortValue: (e) => e.name,
      render: (e) => (
        <div>
          <div className="font-medium text-slate-900">{e.name}</div>
          {e.description && <div className="text-[11px] text-slate-500">{e.description}</div>}
        </div>
      ),
    },
    {
      key: 'country',
      header: 'Jurisdiction',
      render: (e) => <span className="text-slate-600">{e.country || '—'}</span>,
    },
    {
      key: 'currency',
      header: 'Default Currency',
      render: (e) => <span className="font-mono text-slate-700">{e.defaultCurrency || '—'}</span>,
    },
    {
      key: 'usage',
      header: 'Linked Items',
      align: 'right',
      render: (e) => <span className="tabular-nums text-slate-600">{usageCounts.get(e.id) ?? 0}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (e) => <MasterRecordStatusCell active={e.active} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (e) => renderActionsCell('entity', e.id, e.name, e.active, () => openEditEntity(e)),
    },
  ];

  const programColumns: DataTableColumn<MasterProgramRecord>[] = [
    {
      key: 'code',
      header: 'Code',
      render: (p) => <span className="font-mono text-slate-700">{p.code || '—'}</span>,
    },
    {
      key: 'name',
      header: 'Program Name',
      sortable: true,
      sortValue: (p) => p.name,
      render: (p) => (
        <div>
          <div className="font-medium text-slate-900">{p.name}</div>
          {p.description && <div className="text-[11px] text-slate-500">{p.description}</div>}
        </div>
      ),
    },
    {
      key: 'entities',
      header: 'Linked Entities',
      render: (p) => (
        <span className="text-slate-700">
          {p.entityIds.length > 0
            ? p.entityIds.map((eid) => entityMap.get(eid)?.name ?? eid).join(', ')
            : '—'}
        </span>
      ),
    },
    {
      key: 'usage',
      header: 'Cohorts',
      align: 'right',
      render: (p) => <span className="tabular-nums text-slate-600">{usageCounts.get(p.id) ?? 0}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (p) => <MasterRecordStatusCell active={p.active} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (p) => renderActionsCell('program', p.id, p.name, p.active, () => openEditProgram(p)),
    },
  ];

  const cohortColumns: DataTableColumn<MasterCohortRecord>[] = [
    {
      key: 'code',
      header: 'Code',
      render: (c) => <span className="font-mono text-slate-700">{c.code || '—'}</span>,
    },
    {
      key: 'name',
      header: 'Cohort Name',
      sortable: true,
      sortValue: (c) => c.name,
      render: (c) => <span className="font-medium text-slate-900">{c.name}</span>,
    },
    {
      key: 'program',
      header: 'Parent Program',
      render: (c) => (
        <span className="text-slate-700">
          {c.programId ? programMap.get(c.programId)?.name ?? c.programId : '—'}
        </span>
      ),
    },
    {
      key: 'location',
      header: 'Location / Dates',
      render: (c) => (
        <div className="text-[11px] text-slate-600">
          <div>{c.locationLabel || (c.locationId ? locationMap.get(c.locationId)?.name : '—') || '—'}</div>
          {(c.startDate || c.endDate) && (
            <div className="font-mono text-slate-500 tabular-nums">
              {c.startDate || '?'} → {c.endDate || '?'}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'usage',
      header: 'Terms',
      align: 'right',
      render: (c) => <span className="tabular-nums text-slate-600">{usageCounts.get(c.id) ?? 0}</span>,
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
      render: (c) => renderActionsCell('cohort', c.id, c.name, c.active, () => openEditCohort(c)),
    },
  ];

  const termColumns: DataTableColumn<MasterTermRecord>[] = [
    {
      key: 'code',
      header: 'Code',
      render: (t) => <span className="font-mono text-slate-700">{t.code || '—'}</span>,
    },
    {
      key: 'name',
      header: 'Term Name',
      sortable: true,
      sortValue: (t) => t.name,
      render: (t) => <span className="font-medium text-slate-900">{t.name}</span>,
    },
    {
      key: 'cohorts',
      header: 'Assigned Cohorts',
      render: (t) => (
        <span className="text-slate-700">
          {t.cohortIds.length > 0
            ? t.cohortIds.map((cid) => cohortMap.get(cid)?.name ?? cid).join(', ')
            : '—'}
        </span>
      ),
    },
    {
      key: 'window',
      header: 'Window & Aliases',
      render: (t) => (
        <div className="text-[11px]">
          <div className="font-mono text-slate-600 tabular-nums">
            {t.startDate || '—'} → {t.endDate || '—'}
          </div>
          <AliasesSummary aliases={t.aliases} />
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (t) => <MasterRecordStatusCell active={t.active} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (t) => renderActionsCell('term', t.id, t.name, t.active, () => openEditTerm(t)),
    },
  ];

  const addButtonLabel =
    tab === 'entities'
      ? 'Add Entity'
      : tab === 'programs'
        ? 'Add Program'
        : tab === 'cohorts'
          ? 'Add Cohort'
          : 'Add Term';

  const activeEntities = dataset.entities.filter((e) => e.active);
  const activePrograms = dataset.programs.filter((p) => p.active);
  const activeCohorts = dataset.cohorts.filter((c) => c.active);
  const activeLocations = dataset.locations.filter((l) => l.active);

  return (
    <div className="space-y-4">
      {/* Sub-navigation across the 4 Academic tiers */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md w-fit overflow-x-auto">
          {(
            [
              ['entities', `Entities (${dataset.entities.filter((e) => e.active).length})`],
              ['programs', `Programs (${dataset.programs.filter((p) => p.active).length})`],
              ['cohorts', `Cohorts (${dataset.cohorts.filter((c) => c.active).length})`],
              ['terms', `Terms (${dataset.terms.filter((t) => t.active).length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setSearch('');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap transition-colors tabular-nums ${
                tab === id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Dependent Selector Preview */}
      <div className="bg-slate-50 border border-slate-200 rounded-md p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
            <GitBranch className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>Cascading Relationship Preview (Entity → Program → Cohort → Term)</span>
          </div>
          {(previewEntityId || previewProgramId || previewCohortId || previewTermId) && (
            <button
              type="button"
              onClick={() => {
                setPreviewEntityId('');
                setPreviewProgramId('');
                setPreviewCohortId('');
                setPreviewTermId('');
              }}
              className="text-[11px] font-medium text-blue-700 hover:underline"
            >
              Reset preview
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 items-center">
          <div>
            <label htmlFor="preview-entity" className="block text-[11px] font-medium text-slate-600 mb-1">
              1. Entity
            </label>
            <select
              id="preview-entity"
              value={previewEntityId}
              onChange={(e) => {
                setPreviewEntityId(e.target.value);
                setPreviewProgramId('');
                setPreviewCohortId('');
                setPreviewTermId('');
              }}
              className={inputControlClass}
            >
              <option value="">All Active Entities ({activeEntities.length})</option>
              {activeEntities.map((ent) => (
                <option key={ent.id} value={ent.id}>
                  {ent.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="preview-program" className="block text-[11px] font-medium text-slate-600 mb-1">
              2. Program ({previewPrograms.length})
            </label>
            <select
              id="preview-program"
              value={previewProgramId}
              onChange={(e) => {
                setPreviewProgramId(e.target.value);
                setPreviewCohortId('');
                setPreviewTermId('');
              }}
              className={inputControlClass}
            >
              <option value="">Select Program...</option>
              {previewPrograms.map((prg) => (
                <option key={prg.id} value={prg.id}>
                  {prg.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="preview-cohort" className="block text-[11px] font-medium text-slate-600 mb-1">
              3. Cohort ({previewCohorts.length})
            </label>
            <select
              id="preview-cohort"
              value={previewCohortId}
              onChange={(e) => {
                setPreviewCohortId(e.target.value);
                setPreviewTermId('');
              }}
              className={inputControlClass}
            >
              <option value="">Select Cohort...</option>
              {previewCohorts.map((coh) => (
                <option key={coh.id} value={coh.id}>
                  {coh.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="preview-term" className="block text-[11px] font-medium text-slate-600 mb-1">
              4. Term ({previewTerms.length})
            </label>
            <select
              id="preview-term"
              value={previewTermId}
              onChange={(e) => setPreviewTermId(e.target.value)}
              className={inputControlClass}
            >
              <option value="">Select Term...</option>
              {previewTerms.map((trm) => (
                <option key={trm.id} value={trm.id}>
                  {trm.name}
                </option>
              ))}
            </select>
          </div>
        </div>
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
        addLabel={addButtonLabel}
        onAdd={openCreateModal}
      />

      {tab === 'entities' && (
        <DataTable
          columns={entityColumns}
          data={filteredEntities}
          rowKey={(e) => e.id}
          emptyTitle="No institutional Entities configured"
          emptyDescription="Add the legal or operating academic entities under your institution."
          emptyActionLabel={canManage ? 'Add First Entity' : undefined}
          onEmptyAction={canManage ? openCreateModal : undefined}
        />
      )}
      {tab === 'programs' && (
        <DataTable
          columns={programColumns}
          data={filteredPrograms}
          rowKey={(p) => p.id}
          emptyTitle="No Programs configured"
          emptyDescription="Create degree or executive programs and link them to one or more Entities."
          emptyActionLabel={canManage ? 'Add First Program' : undefined}
          onEmptyAction={canManage ? openCreateModal : undefined}
        />
      )}
      {tab === 'cohorts' && (
        <DataTable
          columns={cohortColumns}
          data={filteredCohorts}
          rowKey={(c) => c.id}
          emptyTitle="No Cohorts configured"
          emptyDescription="Create graduating intakes or cohorts linked to a Program."
          emptyActionLabel={canManage ? 'Add First Cohort' : undefined}
          onEmptyAction={canManage ? openCreateModal : undefined}
        />
      )}
      {tab === 'terms' && (
        <DataTable
          columns={termColumns}
          data={filteredTerms}
          rowKey={(t) => t.id}
          emptyTitle="No Terms configured"
          emptyDescription="Define academic terms or delivery blocks linked to one or more Cohorts."
          emptyActionLabel={canManage ? 'Add First Term' : undefined}
          onEmptyAction={canManage ? openCreateModal : undefined}
        />
      )}

      {/* Create / Edit Academic Structure Dialog */}
      <Dialog
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={
          tab === 'entities'
            ? editingEntity
              ? `Edit Entity — ${editingEntity.name}`
              : 'New Institutional Entity'
            : tab === 'programs'
              ? editingProgram
                ? `Edit Program — ${editingProgram.name}`
                : 'New Academic Program'
              : tab === 'cohorts'
                ? editingCohort
                  ? `Edit Cohort — ${editingCohort.name}`
                  : 'New Cohort'
                : editingTerm
                  ? `Edit Term — ${editingTerm.name}`
                  : 'New Academic Term'
        }
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={(e) => void handleSubmitForm(e)} className="space-y-4">
          {formError && (
            <div className="px-3 py-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-8">
              <FormField id="acad-name" label="Name" required>
                <input
                  id="acad-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter official display name..."
                  className={inputControlClass}
                />
              </FormField>
            </div>
            <div className="sm:col-span-4">
              <FormField id="acad-code" label="Short Code">
                <input
                  id="acad-code"
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="e.g., GMBA"
                  className={`${inputControlClass} font-mono`}
                />
              </FormField>
            </div>
          </div>

          {tab === 'entities' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField id="ent-country" label="Country / Jurisdiction">
                <select
                  id="ent-country"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className={inputControlClass}
                >
                  <option value="">Select country (optional)...</option>
                  {COUNTRY_CATALOG.map((c) => (
                    <option key={c.iso2} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField id="ent-currency" label="Default Currency (ISO 4217)">
                <select
                  id="ent-currency"
                  value={defaultCurrency}
                  onChange={(e) => setDefaultCurrency(e.target.value)}
                  className={inputControlClass}
                >
                  <option value="">None</option>
                  {CURRENCY_CATALOG.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {c.label}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>
          )}

          {tab === 'programs' && (
            <div className="space-y-3">
              <FormField
                id="prg-entities"
                label="Linked Entities (Multi-select)"
                required
                hint="A Program can belong to one or multiple institutional Entities."
              >
                <div className="border border-slate-200 rounded-md p-2.5 max-h-36 overflow-y-auto space-y-1.5 bg-slate-50/40">
                  {activeEntities.length === 0 ? (
                    <p className="text-xs text-slate-500">Create at least one active Entity first.</p>
                  ) : (
                    activeEntities.map((ent) => {
                      const checked = selectedEntityIds.includes(ent.id);
                      return (
                        <label
                          key={ent.id}
                          className="flex items-center gap-2 text-xs text-slate-800 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              setSelectedEntityIds((prev) => {
                                const next = checked
                                  ? prev.filter((x) => x !== ent.id)
                                  : [...prev, ent.id];
                                if (!next.includes(primaryEntityId)) {
                                  setPrimaryEntityId(next[0] ?? '');
                                }
                                return next;
                              });
                            }}
                            className="rounded border-slate-300"
                          />
                          <span>{ent.name}</span>
                        </label>
                      );
                    })
                  )}
                </div>
              </FormField>

              {selectedEntityIds.length > 1 && (
                <FormField id="prg-primary-ent" label="Primary Entity">
                  <select
                    id="prg-primary-ent"
                    value={primaryEntityId}
                    onChange={(e) => setPrimaryEntityId(e.target.value)}
                    className={inputControlClass}
                  >
                    {selectedEntityIds.map((eid) => (
                      <option key={eid} value={eid}>
                        {entityMap.get(eid)?.name ?? eid}
                      </option>
                    ))}
                  </select>
                </FormField>
              )}
            </div>
          )}

          {tab === 'cohorts' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField id="coh-program" label="Parent Program" required>
                <select
                  id="coh-program"
                  value={programId}
                  onChange={(e) => {
                    const nextProg = e.target.value;
                    setProgramId(nextProg);
                    const p = programMap.get(nextProg);
                    if (p?.primaryEntityId) setCohortEntityId(p.primaryEntityId);
                  }}
                  className={inputControlClass}
                >
                  <option value="">Select Program...</option>
                  {activePrograms.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField id="coh-location" label="Primary Location (Optional)">
                <select
                  id="coh-location"
                  value={locationId}
                  onChange={(e) => setLocationId(e.target.value)}
                  className={inputControlClass}
                >
                  <option value="">Select Location...</option>
                  {activeLocations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name} ({loc.countryCode})
                    </option>
                  ))}
                </select>
              </FormField>
            </div>
          )}

          {tab === 'terms' && (
            <div className="space-y-3">
              <FormField
                id="trm-cohorts"
                label="Assigned Cohorts"
                required
                hint="Link to a primary cohort or share a term across multiple cohorts."
              >
                <div className="border border-slate-200 rounded-md p-2.5 max-h-36 overflow-y-auto space-y-1.5 bg-slate-50/40">
                  {activeCohorts.length === 0 ? (
                    <p className="text-xs text-slate-500">Create at least one active Cohort first.</p>
                  ) : (
                    activeCohorts.map((coh) => {
                      const checked = selectedCohortIds.includes(coh.id);
                      return (
                        <label
                          key={coh.id}
                          className="flex items-center gap-2 text-xs text-slate-800 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              setSelectedCohortIds((prev) => {
                                const next = checked
                                  ? prev.filter((x) => x !== coh.id)
                                  : [...prev, coh.id];
                                if (!next.includes(primaryCohortId)) {
                                  setPrimaryCohortId(next[0] ?? '');
                                }
                                return next;
                              });
                            }}
                            className="rounded border-slate-300"
                          />
                          <span>{coh.name}</span>
                        </label>
                      );
                    })
                  )}
                </div>
              </FormField>

              <FormField id="trm-location" label="Delivery Location (Optional)">
                <select
                  id="trm-location"
                  value={locationId}
                  onChange={(e) => setLocationId(e.target.value)}
                  className={inputControlClass}
                >
                  <option value="">Inherit from Cohort</option>
                  {activeLocations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>
          )}

          {tab !== 'entities' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField id="acad-start" label="Start Date (Optional)">
                <input
                  id="acad-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className={inputControlClass}
                />
              </FormField>
              <FormField id="acad-end" label="End Date (Optional)">
                <input
                  id="acad-end"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className={inputControlClass}
                />
              </FormField>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-9">
              <FormField
                id="acad-aliases"
                label="Aliases / Excel Import Variations (Optional)"
                hint="Comma-separated labels accepted during future spreadsheet matching."
              >
                <input
                  id="acad-aliases"
                  type="text"
                  value={aliasesInput}
                  onChange={(e) => setAliasesInput(e.target.value)}
                  placeholder="e.g., Global MBA, GMBA Cohort A"
                  className={inputControlClass}
                />
              </FormField>
            </div>
            <div className="sm:col-span-3">
              <FormField id="acad-sort" label="Sort Order">
                <input
                  id="acad-sort"
                  type="number"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  className={inputControlClass}
                />
              </FormField>
            </div>
          </div>

          <FormField id="acad-desc" label="Description (Optional)">
            <input
              id="acad-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Internal notes or scope..."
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
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md inline-flex items-center gap-1 disabled:opacity-50"
            >
              <span>{saving ? 'Saving...' : 'Save Record'}</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </form>
      </Dialog>

      {/* Safe Parent Archival Blocking Dialog */}
      {archiveTarget?.blockingMessage && (
        <Dialog
          open={true}
          onClose={() => setArchiveTarget(null)}
          title={`Cannot Archive "${archiveTarget.label}"`}
          maxWidthClass="max-w-md"
        >
          <div className="space-y-4">
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-md flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-xs text-amber-900 leading-relaxed">
                {archiveTarget.blockingMessage}
              </p>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setArchiveTarget(null)}
                className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md"
              >
                Got it
              </button>
            </div>
          </div>
        </Dialog>
      )}

      {/* Confirm Archive / Restore */}
      {archiveTarget && !archiveTarget.blockingMessage && (
        <ConfirmationDialog
          open={true}
          onClose={() => setArchiveTarget(null)}
          onConfirm={() => void handleConfirmArchive()}
          title={
            archiveTarget.nextActive
              ? `Restore "${archiveTarget.label}"?`
              : `Archive "${archiveTarget.label}"?`
          }
          message={
            archiveTarget.nextActive
              ? `Restoring "${archiveTarget.label}" makes it available again for future selections while preserving its record ID.`
              : `Archiving "${archiveTarget.label}" removes it from future selection forms without affecting historical records or linked IDs.`
          }
          confirmLabel={archiveTarget.nextActive ? 'Restore' : 'Archive'}
          destructive={!archiveTarget.nextActive}
        />
      )}
    </div>
  );
};
