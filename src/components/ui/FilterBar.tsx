import React from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { DashboardFilters } from '../../types/engageos';
import { DateRangePicker } from './DateRangePicker';

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterBarProps {
  filters: DashboardFilters;
  onChange: (next: DashboardFilters) => void;
  onReset: () => void;
  referenceDate?: string;
  entities: FilterOption[];
  programs: FilterOption[];
  cohorts: FilterOption[];
  terms: FilterOption[];
  countries: FilterOption[];
  teamMembers: FilterOption[];
}

export const FilterBar: React.FC<FilterBarProps> = ({
  filters,
  onChange,
  onReset,
  referenceDate,
  entities,
  programs,
  cohorts,
  terms,
  countries,
  teamMembers,
}) => {
  const update = <K extends keyof DashboardFilters>(key: K, val: DashboardFilters[K]) => {
    onChange({ ...filters, [key]: val });
  };

  const hasActiveFilter =
    filters.entityName !== 'All' ||
    filters.programId !== 'All' ||
    filters.cohortId !== 'All' ||
    filters.termId !== 'All' ||
    filters.country !== 'All' ||
    filters.teamMemberId !== 'All' ||
    filters.engagementType !== 'All' ||
    filters.searchQuery.trim() !== '' ||
    (filters.datePreset !== undefined && filters.datePreset !== 'custom') ||
    filters.dateFrom !== '2026-11-01' ||
    filters.dateTo !== '2027-02-28';

  const selectClass =
    'w-full lg:w-auto h-9 px-2.5 text-xs text-slate-700 bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600';

  return (
    <section aria-label="Dashboard filters" className="bg-white border border-slate-200 rounded-md p-3.5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center gap-2.5">
        <div className="relative sm:col-span-2 lg:flex-1 lg:min-w-[200px] lg:max-w-xs">
          <Search
            className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="dashboard-search" className="sr-only">
            Filter by keyword
          </label>
          <input
            id="dashboard-search"
            type="search"
            value={filters.searchQuery}
            onChange={(e) => update('searchQuery', e.target.value)}
            placeholder="Filter faculty, title, ID..."
            className="w-full h-9 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="sm:col-span-2 lg:w-auto">
          <DateRangePicker
            dateFrom={filters.dateFrom}
            dateTo={filters.dateTo}
            datePreset={filters.datePreset ?? 'custom'}
            referenceDate={referenceDate}
            onChange={(from, to, preset) =>
              onChange({ ...filters, dateFrom: from, dateTo: to, datePreset: preset })
            }
          />
        </div>

        <div>
          <label htmlFor="filter-entity" className="sr-only">
            Entity
          </label>
          <select
            id="filter-entity"
            aria-label="Entity"
            value={filters.entityName}
            onChange={(e) => update('entityName', e.target.value)}
            className={selectClass}
          >
            <option value="All">All Entities</option>
            {entities.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-program" className="sr-only">
            Program
          </label>
          <select
            id="filter-program"
            aria-label="Program"
            value={filters.programId}
            onChange={(e) => update('programId', e.target.value)}
            className={selectClass}
          >
            <option value="All">All Programs</option>
            {programs.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-cohort" className="sr-only">
            Cohort
          </label>
          <select
            id="filter-cohort"
            aria-label="Cohort"
            value={filters.cohortId}
            onChange={(e) => update('cohortId', e.target.value)}
            className={selectClass}
          >
            <option value="All">All Cohorts</option>
            {cohorts.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-term" className="sr-only">
            Term
          </label>
          <select
            id="filter-term"
            aria-label="Term"
            value={filters.termId}
            onChange={(e) => update('termId', e.target.value)}
            className={selectClass}
          >
            <option value="All">All Terms</option>
            {terms.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-country" className="sr-only">
            Country
          </label>
          <select
            id="filter-country"
            aria-label="Country"
            value={filters.country}
            onChange={(e) => update('country', e.target.value)}
            className={selectClass}
          >
            <option value="All">All Countries</option>
            {countries.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-team-member" className="sr-only">
            Team Member
          </label>
          <select
            id="filter-team-member"
            aria-label="Team Member"
            value={filters.teamMemberId}
            onChange={(e) => update('teamMemberId', e.target.value)}
            className={selectClass}
          >
            <option value="All">All Team Members</option>
            {teamMembers.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-engagement-type" className="sr-only">
            Engagement Type
          </label>
          <select
            id="filter-engagement-type"
            aria-label="Engagement Type"
            value={filters.engagementType}
            onChange={(e) =>
              update('engagementType', e.target.value as DashboardFilters['engagementType'])
            }
            className={selectClass}
          >
            <option value="All">All Types</option>
            <option value="Commercial">Commercial</option>
            <option value="Pro bono">Pro bono</option>
          </select>
        </div>

        {hasActiveFilter && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset filters</span>
          </button>
        )}
      </div>
    </section>
  );
};
