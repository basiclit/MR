import React, { useMemo, useState } from 'react';
import { History, Sparkles } from 'lucide-react';
import {
  AuditLogEntry,
  FacultyTaxonomyOption,
  MasterDataDataset,
  User,
} from '../../types/engageos';
import { STARTER_TAXONOMY_SUGGESTIONS } from '../../data/countryPhoneCatalog';
import {
  STARTER_ENGAGEMENT_OPTIONS,
  STARTER_FINANCE_CONFIGS,
  STARTER_WORKFLOW_STATUSES,
} from '../../data/masterDataCatalog';
import { normalizeMasterKey } from '../../services/masterDataService';
import { StarterPackGroup } from '../../services/firebaseMasterDataService';
import { Dialog, SidePanel } from '../ui/Dialog';
import { EmptyState } from '../ui/States';

export interface StarterConfigModalProps {
  open: boolean;
  onClose: () => void;
  existingTaxonomies: FacultyTaxonomyOption[];
  existingDataset: MasterDataDataset;
  onApplyStarterPack: (groups: StarterPackGroup[]) => Promise<void>;
}

export const StarterConfigModal: React.FC<StarterConfigModalProps> = ({
  open,
  onClose,
  existingTaxonomies,
  existingDataset,
  onApplyStarterPack,
}) => {
  const [selectedGroups, setSelectedGroups] = useState<StarterPackGroup[]>([
    'faculty',
    'engagement',
    'finance',
    'workflow',
  ]);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const missingCounts = useMemo(() => {
    const taxKeys = new Set(
      existingTaxonomies.map((t) => `${t.category}::${normalizeMasterKey(t.label)}`)
    );
    const missingTax = STARTER_TAXONOMY_SUGGESTIONS.filter(
      (s) => !taxKeys.has(`${s.category}::${normalizeMasterKey(s.label)}`)
    ).length;

    const engKeys = new Set(
      existingDataset.engagementOptions.map(
        (o) => `${o.category}::${normalizeMasterKey(o.label)}`
      )
    );
    const missingEng = STARTER_ENGAGEMENT_OPTIONS.filter(
      (s) => !engKeys.has(`${s.category}::${normalizeMasterKey(s.label)}`)
    ).length;

    const finKeys = new Set(
      existingDataset.financeConfigs.map(
        (f) => `${f.category}::${normalizeMasterKey(f.category === 'currency' && f.code ? f.code : f.label)}`
      )
    );
    const missingFin = STARTER_FINANCE_CONFIGS.filter((s) => {
      const k = s.category === 'currency' && s.code ? s.code : s.label;
      return !finKeys.has(`${s.category}::${normalizeMasterKey(k)}`);
    }).length;

    const wfKeys = new Set(
      existingDataset.workflowStatuses.map((w) => `${w.group}::${normalizeMasterKey(w.label)}`)
    );
    const missingWf = STARTER_WORKFLOW_STATUSES.filter(
      (s) => !wfKeys.has(`${s.group}::${normalizeMasterKey(s.label)}`)
    ).length;

    return {
      faculty: missingTax,
      engagement: missingEng,
      finance: missingFin,
      workflow: missingWf,
    };
  }, [existingTaxonomies, existingDataset]);

  const toggleGroup = (g: StarterPackGroup) => {
    setSelectedGroups((prev) =>
      prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]
    );
  };

  const totalSelectedToAdd = selectedGroups.reduce(
    (sum, g) => sum + missingCounts[g],
    0
  );

  const handleConfirm = async () => {
    if (selectedGroups.length === 0 || totalSelectedToAdd === 0) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await onApplyStarterPack(selectedGroups);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load starter configuration.');
    } finally {
      setBusy(false);
    }
  };

  const cards: Array<{
    group: StarterPackGroup;
    title: string;
    description: string;
  }> = [
    {
      group: 'faculty',
      title: 'Faculty Classifications',
      description: 'Salutations (Dr., Prof., Mr., Ms.), Industries, Tiers 1–3, Master Types, Focus Areas, Specialities, and Lead Sources.',
    },
    {
      group: 'engagement',
      title: 'Engagement Configuration',
      description: 'Protected Commercial & Pro Bono types, Engagement Categories, Session Formats, Delivery Modes, and Task Categories.',
    },
    {
      group: 'finance',
      title: 'Finance Reference Defaults',
      description: 'ISO Currencies (USD, EUR, GBP, AED, SGD, INR), Payment Terms (Net 30/15, Upon Receipt), Expense Categories, and Payment Methods.',
    },
    {
      group: 'workflow',
      title: 'Workflow Status Vocabularies',
      description: 'Baseline system and operational statuses across Lead, Engagement, Session, Contract, Invoice, Payment, Feedback, and Tasks.',
    },
  ];

  return (
    <Dialog
      open={open}
      onClose={() => !busy && onClose()}
      title="Load Optional Starter Configuration"
      description="Additive setup helper for Live organizations. Existing custom options are never overwritten or deleted."
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4">
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-700 leading-relaxed">
          Review the configuration packs below. Only missing items are added—your existing Academic Structure, custom labels, and archived statuses remain untouched.
        </div>

        <div className="space-y-2.5">
          {cards.map((item) => {
            const count = missingCounts[item.group];
            const checked = selectedGroups.includes(item.group);
            return (
              <label
                key={item.group}
                className={`flex items-start gap-3 p-3 border rounded-md cursor-pointer transition-colors ${
                  checked ? 'border-slate-900 bg-slate-50/70' : 'border-slate-200 bg-white'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleGroup(item.group)}
                  className="mt-0.5 rounded border-slate-300"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">{item.title}</span>
                    <span className="text-[11px] font-medium text-slate-600 tabular-nums">
                      {count > 0 ? `+${count} items to add` : 'Already configured'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">{item.description}</p>
                </div>
              </label>
            );
          })}
        </div>

        {errorMsg && (
          <div className="px-3 py-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md">
            {errorMsg}
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy || totalSelectedToAdd === 0}
            onClick={() => void handleConfirm()}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {busy ? 'Applying...' : `Add ${totalSelectedToAdd} Starter Items`}
          </button>
        </div>
      </div>
    </Dialog>
  );
};

export interface MasterDataAuditDrawerProps {
  open: boolean;
  onClose: () => void;
  logs: AuditLogEntry[];
  users: User[];
  loading: boolean;
}

export const MasterDataAuditDrawer: React.FC<MasterDataAuditDrawerProps> = ({
  open,
  onClose,
  logs,
  users,
  loading,
}) => {
  const userNameMap = useMemo(
    () => new Map(users.map((u) => [u.id, u.name])),
    [users]
  );

  return (
    <SidePanel
      open={open}
      onClose={onClose}
      title="Master Data Audit History"
      subtitle="Immutable governance trail of Master Data additions, renames, hierarchy updates, and archival events."
      widthClass="max-w-xl"
    >
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 bg-slate-100 rounded animate-pulse" />
          ))}
        </div>
      ) : logs.length === 0 ? (
        <EmptyState
          title="No Master Data changes recorded yet"
          description="Create, update, archive, or restore any Master Data configuration item to see immutable audit entries here."
        />
      ) : (
        <div className="space-y-2.5">
          {logs.map((entry) => (
            <div
              key={entry.id}
              className="p-3.5 bg-white border border-slate-200 rounded-md space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                  <History className="h-3 w-3 text-slate-400" aria-hidden="true" />
                  <span>{entry.action}</span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-600">{entry.entityType}</span>
                </span>
                <span className="font-mono text-slate-500 tabular-nums">
                  {entry.timestamp.slice(0, 16).replace('T', ' ')}
                </span>
              </div>
              <p className="text-xs text-slate-800">{entry.summary}</p>
              {(entry.previousSummary || entry.updatedSummary) && (
                <div className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 font-mono">
                  {entry.previousSummary && (
                    <div>
                      <span className="text-slate-400">Before: </span>
                      {entry.previousSummary}
                    </div>
                  )}
                  {entry.updatedSummary && (
                    <div>
                      <span className="text-slate-400">After: </span>
                      {entry.updatedSummary}
                    </div>
                  )}
                </div>
              )}
              <div className="text-[11px] text-slate-500">
                Actor: {userNameMap.get(entry.actorUserId) ?? entry.actorUserId}
              </div>
            </div>
          ))}
        </div>
      )}
    </SidePanel>
  );
};
