import React from 'react';
import { Calendar } from 'lucide-react';
import { DateRangePreset } from '../../types/engageos';
import { computeDateRangeFromPreset, DATE_PRESET_LABELS } from '../../services/rbacService';

export interface DateRangePickerProps {
  dateFrom: string;
  dateTo: string;
  datePreset?: DateRangePreset;
  referenceDate?: string;
  onChange: (from: string, to: string, preset: DateRangePreset) => void;
}

const PRESET_ORDER: DateRangePreset[] = [
  'this_month',
  'last_month',
  'this_quarter',
  'this_year',
  'all_time',
  'custom',
];

export const DateRangePicker: React.FC<DateRangePickerProps> = ({
  dateFrom,
  dateTo,
  datePreset = 'custom',
  referenceDate = '2026-12-14',
  onChange,
}) => {
  const handlePresetChange = (nextPreset: DateRangePreset) => {
    if (nextPreset === 'custom') {
      onChange(dateFrom, dateTo, 'custom');
      return;
    }
    const range = computeDateRangeFromPreset(nextPreset, referenceDate, dateFrom, dateTo);
    onChange(range.dateFrom, range.dateTo, nextPreset);
  };

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full lg:w-auto">
      <div>
        <label htmlFor="filter-date-preset" className="sr-only">
          Date range preset
        </label>
        <select
          id="filter-date-preset"
          aria-label="Date range preset"
          value={datePreset}
          onChange={(e) => handlePresetChange(e.target.value as DateRangePreset)}
          className="w-full sm:w-auto h-9 px-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
        >
          {PRESET_ORDER.map((preset) => (
            <option key={preset} value={preset}>
              {DATE_PRESET_LABELS[preset]}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center justify-between lg:justify-start gap-1.5 bg-white border border-slate-200 rounded-md px-2.5 h-9 w-full lg:w-auto">
        <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
        <label htmlFor="filter-date-from" className="sr-only">
          From date
        </label>
        <input
          id="filter-date-from"
          type="date"
          value={dateFrom}
          onChange={(e) => onChange(e.target.value, dateTo, 'custom')}
          className="text-xs font-mono text-slate-700 bg-transparent focus:outline-none min-w-0 flex-1 lg:w-[112px]"
        />
        <span className="text-xs text-slate-400" aria-hidden="true">
          –
        </span>
        <label htmlFor="filter-date-to" className="sr-only">
          To date
        </label>
        <input
          id="filter-date-to"
          type="date"
          value={dateTo}
          onChange={(e) => onChange(dateFrom, e.target.value, 'custom')}
          className="text-xs font-mono text-slate-700 bg-transparent focus:outline-none min-w-0 flex-1 lg:w-[112px]"
        />
      </div>
    </div>
  );
};
