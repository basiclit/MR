import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export interface SelectOptionItem {
  value: string;
  label: string;
  sublabel?: string;
}

export interface SearchableSelectProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOptionItem[];
  placeholder?: string;
  emptyLabel?: string;
  disabled?: boolean;
  allowClear?: boolean;
  ariaLabel?: string;
}

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  id,
  value,
  onChange,
  options,
  placeholder = 'Select option...',
  emptyLabel = 'No matching options',
  disabled = false,
  allowClear = true,
  ariaLabel,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const selectedOption = useMemo(
    () => options.find((o) => o.value === value),
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.sublabel && o.sublabel.toLowerCase().includes(q)) ||
        o.value.toLowerCase().includes(q)
    );
  }, [options, query]);

  const displayLabel = selectedOption ? selectedOption.label : value || '';

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center">
        <button
          id={id}
          type="button"
          disabled={disabled}
          aria-label={ariaLabel}
          aria-expanded={open}
          aria-haspopup="listbox"
          onClick={() => {
            if (!disabled) {
              setOpen((prev) => !prev);
              setQuery('');
            }
          }}
          className={`w-full h-9 px-3 text-xs text-left bg-white border border-slate-200 rounded-md flex items-center justify-between gap-2 focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-50 disabled:text-slate-400 ${
            allowClear && value ? 'pr-14' : ''
          }`}
        >
          <span className={`truncate ${displayLabel ? 'text-slate-900' : 'text-slate-400'}`}>
            {displayLabel || placeholder}
          </span>
          <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
        </button>

        {allowClear && value && !disabled && (
          <button
            type="button"
            aria-label={`Clear ${ariaLabel || 'selection'}`}
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
            }}
            className="absolute right-8 p-1 text-slate-400 hover:text-slate-700 rounded"
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute left-0 right-0 mt-1 bg-white border border-slate-200 rounded-md shadow-lg z-50">
          <div className="p-2 border-b border-slate-100 flex items-center gap-2">
            <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search..."
              aria-label={`Search ${ariaLabel || 'options'}`}
              className="w-full text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
          </div>
          <ul role="listbox" className="max-h-52 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-xs text-slate-500">{emptyLabel}</li>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <li key={`${opt.value}-${opt.label}`}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 text-xs flex items-center justify-between gap-2 hover:bg-slate-50 ${
                        isSelected ? 'bg-blue-50/70 text-blue-900 font-medium' : 'text-slate-700'
                      }`}
                    >
                      <span className="truncate">
                        {opt.label}
                        {opt.sublabel && (
                          <span className="ml-1.5 text-[11px] text-slate-400">{opt.sublabel}</span>
                        )}
                      </span>
                      {isSelected && <Check className="h-3.5 w-3.5 text-blue-700 shrink-0" />}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
};

export interface SearchableMultiSelectProps {
  id: string;
  values: string[];
  onChange: (values: string[]) => void;
  options: SelectOptionItem[];
  placeholder?: string;
  emptyLabel?: string;
  ariaLabel?: string;
}

export const SearchableMultiSelect: React.FC<SearchableMultiSelectProps> = ({
  id,
  values,
  onChange,
  options,
  placeholder = 'Select one or more...',
  emptyLabel = 'No matching options',
  ariaLabel,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const labelMap = useMemo(
    () => new Map(options.map((o) => [o.value, o.label])),
    [options]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, query]);

  const toggleValue = (val: string) => {
    if (values.includes(val)) {
      onChange(values.filter((v) => v !== val));
    } else {
      onChange([...values, val]);
    }
  };

  return (
    <div ref={containerRef} className="relative space-y-1.5">
      <button
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => {
          setOpen((prev) => !prev);
          setQuery('');
        }}
        className="w-full min-h-9 px-3 py-1.5 text-xs text-left bg-white border border-slate-200 rounded-md flex items-center justify-between gap-2 focus:outline-none focus:ring-2 focus:ring-blue-600"
      >
        <span className={values.length > 0 ? 'text-slate-900' : 'text-slate-400'}>
          {values.length > 0 ? `${values.length} selected` : placeholder}
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
      </button>

      {values.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {values.map((val) => (
            <span
              key={val}
              className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium bg-slate-100 text-slate-800 border border-slate-200 rounded"
            >
              <span>{labelMap.get(val) ?? val}</span>
              <button
                type="button"
                aria-label={`Remove ${labelMap.get(val) ?? val}`}
                onClick={() => toggleValue(val)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}

      {open && (
        <div className="absolute left-0 right-0 mt-1 bg-white border border-slate-200 rounded-md shadow-lg z-50">
          <div className="p-2 border-b border-slate-100 flex items-center gap-2">
            <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter options..."
              className="w-full text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
          </div>
          <ul role="listbox" aria-multiselectable="true" className="max-h-52 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-xs text-slate-500">{emptyLabel}</li>
            ) : (
              filtered.map((opt) => {
                const checked = values.includes(opt.value);
                return (
                  <li key={opt.value}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={checked}
                      onClick={() => toggleValue(opt.value)}
                      className={`w-full text-left px-3 py-1.5 text-xs flex items-center justify-between gap-2 hover:bg-slate-50 ${
                        checked ? 'bg-blue-50/70 text-blue-900 font-medium' : 'text-slate-700'
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {checked && <Check className="h-3.5 w-3.5 text-blue-700 shrink-0" />}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
};
