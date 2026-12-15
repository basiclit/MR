import React from 'react';
import { Lock, Plus, Search } from 'lucide-react';
import { MasterSortOption, MasterStatusFilter } from '../../services/masterDataService';
import { StatusIndicator } from '../ui/StatusIndicator';

export interface MasterDataToolbarProps {
  search: string;
  onSearchChange: (val: string) => void;
  searchPlaceholder?: string;
  statusFilter: MasterStatusFilter;
  onStatusFilterChange: (val: MasterStatusFilter) => void;
  sortBy: MasterSortOption;
  onSortByChange: (val: MasterSortOption) => void;
  activeCount: number;
  archivedCount: number;
  canManage: boolean;
  addLabel?: string;
  onAdd?: () => void;
}

export const MasterDataToolbar: React.FC<MasterDataToolbarProps> = ({
  search,
  onSearchChange,
  searchPlaceholder = 'Search name, code, or alias...',
  statusFilter,
  onStatusFilterChange,
  sortBy,
  onSortByChange,
  activeCount,
  archivedCount,
  canManage,
  addLabel,
  onAdd,
}) => {
  return (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white border border-slate-200 rounded-md px-3.5 py-2.5">
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 min-w-0">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search
            className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="w-full h-8 pl-8 pr-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div
          className="inline-flex items-center p-0.5 bg-slate-100 rounded-md shrink-0 w-fit"
          role="group"
          aria-label="Status filter"
        >
          {(
            [
              ['Active', `Active (${activeCount})`],
              ['Archived', `Archived (${archivedCount})`],
              ['All', `All (${activeCount + archivedCount})`],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => onStatusFilterChange(val)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap tabular-nums ${
                statusFilter === val
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 flex-wrap">
        <select
          value={sortBy}
          onChange={(e) => onSortByChange(e.target.value as MasterSortOption)}
          aria-label="Sort order"
          className="h-8 px-2.5 text-xs text-slate-700 bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
        >
          <option value="sortOrder">Sort: Display Order</option>
          <option value="name_asc">Sort: Name (A–Z)</option>
          <option value="updated_desc">Sort: Recently Updated</option>
        </select>

        {canManage && addLabel && onAdd && (
          <button
            type="button"
            onClick={onAdd}
            className="h-8 px-3 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{addLabel}</span>
          </button>
        )}
      </div>
    </div>
  );
};

export const MasterRecordStatusCell: React.FC<{
  active: boolean;
  isSystem?: boolean;
}> = ({ active, isSystem }) => {
  return (
    <div className="inline-flex items-center gap-2 whitespace-nowrap">
      <StatusIndicator status={active ? 'Active' : 'Archived'} tone={active ? 'success' : 'neutral'} />
      {isSystem && (
        <span
          title="System-protected item required for business logic; cannot be archived or deleted."
          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500"
        >
          <Lock className="h-3 w-3 text-slate-400" aria-hidden="true" />
          <span>System</span>
        </span>
      )}
    </div>
  );
};

export const AliasesSummary: React.FC<{ aliases?: string[] }> = ({ aliases }) => {
  if (!aliases || aliases.length === 0) {
    return <span className="text-slate-400">—</span>;
  }
  const visible = aliases.slice(0, 2);
  const remaining = aliases.length - visible.length;
  return (
    <span className="text-[11px] text-slate-600">
      {visible.join(', ')}
      {remaining > 0 ? ` +${remaining} more` : ''}
    </span>
  );
};
