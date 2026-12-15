import React, { useMemo, useState } from 'react';
import { ExternalLink, Plus, Sparkles } from 'lucide-react';
import {
  FacultyTaxonomyCategory,
  FacultyTaxonomyOption,
  UserProfileRecord,
  WorkspaceMode,
} from '../../types/engageos';
import { TAXONOMY_CATEGORY_META } from '../../data/countryPhoneCatalog';
import {
  createFacultyTaxonomyOption,
  seedStarterFacultyTaxonomies,
  updateFacultyTaxonomyOption,
} from '../../services/firebaseFacultyService';
import {
  checkMasterDataDuplicate,
  normalizeAliasList,
  normalizeMasterKey,
  parseAliasesInput,
} from '../../services/masterDataService';
import { formatUserFriendlyError } from '../../lib/firebase';
import { useToast } from '../ui/ToastProvider';
import { ConfirmationDialog, Dialog } from '../ui/Dialog';
import { FormField, inputControlClass } from '../ui/FormField';

export interface MasterDataOptionsModalProps {
  open: boolean;
  onClose: () => void;
  mode: WorkspaceMode;
  actor: UserProfileRecord | null;
  taxonomies: FacultyTaxonomyOption[];
  onTaxonomiesChanged: (next: FacultyTaxonomyOption[]) => void;
  onOpenMasterDataConsole?: () => void;
}

const CATEGORIES: FacultyTaxonomyCategory[] = [
  'salutation',
  'industry',
  'tier',
  'facultyType',
  'focusArea',
  'speciality',
  'leadSource',
];

export const MasterDataOptionsModal: React.FC<MasterDataOptionsModalProps> = ({
  open,
  onClose,
  mode,
  actor,
  taxonomies,
  onTaxonomiesChanged,
  onOpenMasterDataConsole,
}) => {
  const { pushToast } = useToast();
  const [activeCategory, setActiveCategory] = useState<FacultyTaxonomyCategory>('salutation');
  const [newLabel, setNewLabel] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newAliases, setNewAliases] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newParentFocusIds, setNewParentFocusIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editCode, setEditCode] = useState('');
  const [editAliases, setEditAliases] = useState('');
  const [editDescription, setEditDescription] = useState('');

  const [archiveTarget, setArchiveTarget] = useState<FacultyTaxonomyOption | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const items = useMemo(
    () =>
      taxonomies
        .filter((t) => t.category === activeCategory)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label)),
    [taxonomies, activeCategory]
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

  const meta = TAXONOMY_CATEGORY_META[activeCategory];

  const handleAddOption = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = newLabel.trim();
    if (!label) {
      setErrorMsg(`Enter a ${meta.singular.toLowerCase()} name.`);
      return;
    }

    const dup = checkMasterDataDuplicate(label, items, (item) => item.label, undefined, newCode);
    if (dup.isDuplicate) {
      setErrorMsg(dup.reason ?? `"${label}" already exists under ${meta.label}.`);
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    try {
      const nextSort = (items[items.length - 1]?.sortOrder ?? 0) + 10;
      const aliases = parseAliasesInput(newAliases);
      const cleanCode = newCode.trim() || undefined;
      const parentOptionIds =
        activeCategory === 'speciality' && newParentFocusIds.length > 0
          ? [...newParentFocusIds]
          : undefined;

      if (mode === 'demo') {
        const now = new Date().toISOString();
        const created: FacultyTaxonomyOption = {
          id: `tax-demo-${Date.now().toString(36)}`,
          organizationId: 'demo-org',
          category: activeCategory,
          label,
          code: cleanCode,
          description: newDescription.trim() || undefined,
          aliases: aliases.length > 0 ? aliases : undefined,
          parentOptionIds,
          normalizedLabel: normalizeMasterKey(label),
          sortOrder: nextSort,
          active: true,
          createdAt: now,
          updatedAt: now,
          createdBy: 'usr-admin-01',
          updatedBy: 'usr-admin-01',
        };
        onTaxonomiesChanged([...taxonomies, created]);
      } else if (actor) {
        const created = await createFacultyTaxonomyOption({
          actor,
          category: activeCategory,
          label,
          code: cleanCode,
          description: newDescription.trim() || undefined,
          aliases,
          parentOptionIds,
          sortOrder: nextSort,
        });
        onTaxonomiesChanged([...taxonomies, created]);
      }
      setNewLabel('');
      setNewCode('');
      setNewAliases('');
      setNewDescription('');
      setNewParentFocusIds([]);
      pushToast('Option added', `${label} is now available under ${meta.label}.`, 'success');
    } catch (err) {
      setErrorMsg(formatUserFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (item: FacultyTaxonomyOption) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const nextActive = !item.active;
      const now = new Date().toISOString();
      if (mode === 'demo') {
        const updated: FacultyTaxonomyOption = {
          ...item,
          active: nextActive,
          archivedAt: !nextActive ? now : undefined,
          archivedBy: !nextActive ? 'usr-admin-01' : undefined,
          updatedAt: now,
        };
        onTaxonomiesChanged(taxonomies.map((t) => (t.id === item.id ? updated : t)));
      } else if (actor) {
        const updated = await updateFacultyTaxonomyOption({
          actor,
          existing: item,
          label: item.label,
          code: item.code,
          description: item.description,
          aliases: item.aliases,
          parentOptionIds: item.parentOptionIds,
          active: nextActive,
          sortOrder: item.sortOrder,
        });
        onTaxonomiesChanged(taxonomies.map((t) => (t.id === item.id ? updated : t)));
      }
      pushToast(
        nextActive ? 'Option restored' : 'Option archived',
        `${item.label} updated.`,
        'info'
      );
    } catch (err) {
      setErrorMsg(formatUserFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async (item: FacultyTaxonomyOption) => {
    const clean = editLabel.trim();
    if (!clean) {
      setErrorMsg(`${meta.singular} label cannot be empty.`);
      return;
    }

    const dup = checkMasterDataDuplicate(clean, items, (x) => x.label, item.id, editCode);
    if (dup.isDuplicate) {
      setErrorMsg(dup.reason ?? `"${clean}" already exists.`);
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    try {
      const aliases = normalizeAliasList(parseAliasesInput(editAliases));
      const cleanCode = editCode.trim() || undefined;
      const cleanDesc = editDescription.trim() || undefined;
      if (mode === 'demo') {
        const updated: FacultyTaxonomyOption = {
          ...item,
          label: clean,
          code: cleanCode,
          description: cleanDesc,
          aliases: aliases.length > 0 ? aliases : undefined,
          normalizedLabel: normalizeMasterKey(clean),
          updatedAt: new Date().toISOString(),
        };
        onTaxonomiesChanged(taxonomies.map((t) => (t.id === item.id ? updated : t)));
      } else if (actor) {
        const updated = await updateFacultyTaxonomyOption({
          actor,
          existing: item,
          label: clean,
          code: cleanCode,
          description: cleanDesc,
          aliases,
          parentOptionIds: item.parentOptionIds,
          active: item.active,
          sortOrder: item.sortOrder,
        });
        onTaxonomiesChanged(taxonomies.map((t) => (t.id === item.id ? updated : t)));
      }
      setEditingId(null);
      setEditLabel('');
      setEditCode('');
      setEditAliases('');
      setEditDescription('');
      pushToast('Option updated', `Saved changes to "${clean}".`, 'success');
    } catch (err) {
      setErrorMsg(formatUserFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSeedStarter = async () => {
    if (mode !== 'live' || !actor) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const created = await seedStarterFacultyTaxonomies({
        actor,
        existingTaxonomies: taxonomies,
      });
      if (created.length === 0) {
        pushToast('Already populated', 'All illustrative starter options are already configured.', 'info');
      } else {
        onTaxonomiesChanged([...taxonomies, ...created]);
        pushToast(
          'Starter options loaded',
          `Added ${created.length} configurable classification options.`,
          'success'
        );
      }
    } catch (err) {
      setErrorMsg(formatUserFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        title="Configurable Faculty Classification Options"
        description="Synchronized directly with Master Data → Faculty Classifications across Salutations, Industries, Tiers, Master Types, Focus Areas, Specialities, and Lead Sources."
        maxWidthClass="max-w-3xl"
      >
        <div className="space-y-4">
          {mode === 'live' && taxonomies.length === 0 && (
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-slate-900">
                  No classification options configured yet
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Add your institution&apos;s exact options below, or load starter suggestions (Salutations, Tier 1/2/3, CXO/Mentor/Faculty, Focus Areas, etc.) and customize anytime.
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSeedStarter()}
                className="px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Load Starter Options
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setActiveCategory(cat);
                  setErrorMsg(null);
                  setEditingId(null);
                  setNewParentFocusIds([]);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap transition-colors ${
                  activeCategory === cat
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {TAXONOMY_CATEGORY_META[cat].label}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
            <span>
              {meta.description} (Excel column:{' '}
              <span className="font-mono text-slate-800">{meta.excelColumn}</span>)
            </span>
            <div className="flex items-center gap-3 shrink-0">
              {mode === 'live' && taxonomies.length > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSeedStarter()}
                  className="text-[11px] font-medium text-blue-700 hover:underline whitespace-nowrap"
                >
                  + Add missing starter defaults
                </button>
              )}
              {onOpenMasterDataConsole && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenMasterDataConsole();
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-700 hover:text-slate-900 hover:underline whitespace-nowrap"
                >
                  <span>Full Master Data Console</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <form onSubmit={(e) => void handleAddOption(e)} className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
              <div className="sm:col-span-4">
                <FormField id="tax-new-label" label={`New ${meta.singular}`} required>
                  <input
                    id="tax-new-label"
                    type="text"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    placeholder={`e.g., ${
                      activeCategory === 'salutation'
                        ? 'Prof.'
                        : activeCategory === 'tier'
                          ? 'Tier 1'
                          : activeCategory === 'facultyType'
                            ? 'CXO'
                            : 'Option name'
                    }`}
                    className={inputControlClass}
                  />
                </FormField>
              </div>
              <div className="sm:col-span-2">
                <FormField id="tax-new-code" label="Code">
                  <input
                    id="tax-new-code"
                    type="text"
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                    placeholder="Optional"
                    className={`${inputControlClass} font-mono`}
                  />
                </FormField>
              </div>
              <div className="sm:col-span-4">
                <FormField id="tax-new-aliases" label="Import Aliases">
                  <input
                    id="tax-new-aliases"
                    type="text"
                    value={newAliases}
                    onChange={(e) => setNewAliases(e.target.value)}
                    placeholder="Comma-separated..."
                    className={inputControlClass}
                  />
                </FormField>
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full h-9 px-3 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md inline-flex items-center justify-center gap-1 disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add
                </button>
              </div>
            </div>

            {activeCategory === 'speciality' && activeFocusAreas.length > 0 && (
              <div className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-md">
                <div className="text-[11px] font-medium text-slate-700 mb-1.5">
                  Optional Focus Area links (guidance only)
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  {activeFocusAreas.map((fa) => {
                    const checked = newParentFocusIds.includes(fa.id);
                    return (
                      <label
                        key={fa.id}
                        className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setNewParentFocusIds((prev) =>
                              checked ? prev.filter((x) => x !== fa.id) : [...prev, fa.id]
                            )
                          }
                          className="rounded border-slate-300"
                        />
                        <span>{fa.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </form>

          {errorMsg && (
            <div className="px-3 py-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md">
              {errorMsg}
            </div>
          )}

          <div className="border border-slate-200 rounded-md divide-y divide-slate-100 max-h-64 overflow-y-auto">
            {items.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-slate-500">
                No {meta.label.toLowerCase()} configured yet. Add one above.
              </div>
            ) : (
              items.map((item) => (
                <div
                  key={item.id}
                  className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    {editingId === item.id ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={editLabel}
                          onChange={(e) => setEditLabel(e.target.value)}
                          aria-label={`Edit ${item.label}`}
                          className="h-8 px-2 text-xs border border-slate-300 rounded w-44 focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                        <input
                          type="text"
                          value={editCode}
                          onChange={(e) => setEditCode(e.target.value)}
                          placeholder="Code"
                          aria-label={`Edit code for ${item.label}`}
                          className="h-8 px-2 text-xs font-mono border border-slate-300 rounded w-20 focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                        <input
                          type="text"
                          value={editAliases}
                          onChange={(e) => setEditAliases(e.target.value)}
                          placeholder="Aliases..."
                          aria-label={`Edit aliases for ${item.label}`}
                          className="h-8 px-2 text-xs border border-slate-300 rounded w-36 focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleSaveEdit(item)}
                          className="px-2.5 py-1 text-[11px] font-medium text-white bg-slate-900 rounded hover:bg-slate-800"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(null);
                            setEditLabel('');
                            setEditCode('');
                            setEditAliases('');
                            setEditDescription('');
                          }}
                          className="px-2 py-1 text-[11px] text-slate-600 hover:text-slate-900"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {item.code && (
                            <span className="font-mono text-[11px] text-slate-500">{item.code}</span>
                          )}
                          <span
                            className={`font-medium ${
                              item.active ? 'text-slate-900' : 'text-slate-400 line-through'
                            }`}
                          >
                            {item.label}
                          </span>
                          {item.aliases && item.aliases.length > 0 && (
                            <span className="text-[11px] text-slate-400">
                              ({item.aliases.join(', ')})
                            </span>
                          )}
                        </div>
                        {activeCategory === 'speciality' &&
                          item.parentOptionIds &&
                          item.parentOptionIds.length > 0 && (
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              Focus Areas:{' '}
                              {item.parentOptionIds
                                .map((pid) => focusAreaMap.get(pid)?.label ?? pid)
                                .join(', ')}
                            </div>
                          )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`px-2 py-0.5 text-[11px] font-medium rounded border ${
                        item.active
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {item.active ? 'Active' : 'Archived'}
                    </span>
                    {editingId !== item.id && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(item.id);
                          setEditLabel(item.label);
                          setEditCode(item.code ?? '');
                          setEditAliases((item.aliases ?? []).join(', '));
                          setEditDescription(item.description ?? '');
                        }}
                        className="text-[11px] font-medium text-slate-600 hover:text-slate-900 px-2 py-1 rounded hover:bg-slate-100"
                      >
                        Edit
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setArchiveTarget(item)}
                      className="text-[11px] font-medium text-slate-600 hover:text-slate-900 px-2 py-1 rounded hover:bg-slate-100 disabled:opacity-50"
                    >
                      {item.active ? 'Archive' : 'Restore'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </Dialog>

      {archiveTarget && (
        <ConfirmationDialog
          open={true}
          onClose={() => setArchiveTarget(null)}
          onConfirm={() => void handleToggleActive(archiveTarget)}
          title={
            archiveTarget.active
              ? `Archive "${archiveTarget.label}"?`
              : `Restore "${archiveTarget.label}"?`
          }
          message={
            archiveTarget.active
              ? `Archiving hides "${archiveTarget.label}" from new selections while preserving all existing faculty profiles referencing it.`
              : `Restoring "${archiveTarget.label}" makes it selectable again in Faculty Directory forms.`
          }
          confirmLabel={archiveTarget.active ? 'Archive' : 'Restore'}
          destructive={archiveTarget.active}
        />
      )}
    </>
  );
};
