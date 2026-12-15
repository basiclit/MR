import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, ShieldAlert, CheckSquare } from 'lucide-react';
import { ImportHistory, WorksheetColumnMapping } from '../types/engageos';
import { DataTable, DataTableColumn } from '../components/ui/DataTable';
import { StatusIndicator } from '../components/ui/StatusIndicator';
import { DemoDataNotice } from '../components/ui/States';

export interface ImportExportPageProps {
  importHistory: ImportHistory[];
  columnMappings: WorksheetColumnMapping[];
}

export const ImportExportPage: React.FC<ImportExportPageProps> = ({
  importHistory,
  columnMappings,
}) => {
  const [selectedWorksheet, setSelectedWorksheet] = useState<'Engagement Tracker' | 'Finance Tracker'>(
    'Engagement Tracker'
  );

  const filteredMappings = useMemo(
    () => columnMappings.filter((m) => m.worksheet === selectedWorksheet),
    [columnMappings, selectedWorksheet]
  );

  const mappingColumns: DataTableColumn<WorksheetColumnMapping>[] = [
    {
      key: 'source',
      header: 'Excel Source Column',
      render: (m) => <span className="font-medium text-slate-900">{m.sourceColumn}</span>,
    },
    {
      key: 'target',
      header: 'EngageOS Data Model Target',
      render: (m) => <span className="font-mono text-[11px] text-blue-700">{m.targetModelField}</span>,
    },
    {
      key: 'req',
      header: 'Required',
      render: (m) => (
        <span className="text-xs text-slate-700">{m.required ? 'Required' : 'Optional'}</span>
      ),
    },
    {
      key: 'notes',
      header: 'Preservation & Validation Rule',
      render: (m) => <span className="text-slate-600">{m.notes}</span>,
    },
  ];

  const historyColumns: DataTableColumn<ImportHistory>[] = [
    {
      key: 'file',
      header: 'Workbook File',
      render: (h) => (
        <div>
          <div className="font-medium text-slate-900">{h.fileName}</div>
          <div className="text-[11px] text-slate-500">
            {h.format} · Worksheets: {h.worksheetsDetected.join(', ')}
          </div>
        </div>
      ),
    },
    {
      key: 'rows',
      header: 'Rows',
      align: 'right',
      render: (h) => <span className="font-mono">{h.totalRowsProcessed}</span>,
    },
    {
      key: 'created',
      header: 'Created / Updated',
      align: 'right',
      render: (h) => (
        <span className="font-mono text-slate-700">
          +{h.createdCount} / ~{h.updatedCount}
        </span>
      ),
    },
    {
      key: 'dupes',
      header: 'Duplicates Skipped',
      align: 'right',
      render: (h) => <span className="font-mono text-slate-600">{h.skippedDuplicateCount}</span>,
    },
    {
      key: 'errors',
      header: 'Errors',
      align: 'right',
      render: (h) => (
        <span className={`font-mono ${h.errorCount > 0 ? 'text-red-700 font-semibold' : 'text-slate-500'}`}>
          {h.errorCount}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (h) => <StatusIndicator status={h.status} />,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">Import & Export</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Workbook migration architecture preserving compatibility with Engagement Tracker and Finance Tracker spreadsheets.
        </p>
      </div>

      <DemoDataNotice context="Phase 1 Architecture & Schema Layout — Actual XLSX/CSV file parsing, validation previews, and workbook exports will be enabled in the dedicated Import/Export phase." />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-md p-5 space-y-4">
          <div className="flex items-start gap-3">
            <div className="h-9 w-9 rounded-md bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Multi-Worksheet Workbook Import Pipeline (Planned)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Supports XLSX workbooks containing <span className="font-mono text-slate-700">Engagement Tracker</span> and{' '}
                <span className="font-mono text-slate-700">Finance Tracker</span> tabs as well as CSV files.
              </p>
            </div>
          </div>

          <div className="border border-dashed border-slate-300 rounded-md p-6 text-center bg-slate-50/50">
            <div className="text-xs font-medium text-slate-700">
              Workbook upload & interactive column mapper scheduled for dedicated Import phase
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Will support automatic + manual column mapping, row-level validation, dry-run previews, and safe idempotent re-imports.
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="border border-slate-200 rounded-md p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <CheckSquare className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                <span>Safe Re-Import Guarantees</span>
              </div>
              <p className="mt-1 text-[11px] text-slate-600 leading-relaxed">
                Matches records by Engagement ID and composite session keys to prevent unintended duplicate records.
              </p>
            </div>
            <div className="border border-slate-200 rounded-md p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <ShieldAlert className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                <span>Non-Destructive Column Retention</span>
              </div>
              <p className="mt-1 text-[11px] text-slate-600 leading-relaxed">
                Retains all original named Excel columns in sourceWorkbookColumns so historical nuances are never discarded.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-md p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Planned Export Presets</h2>
          <p className="text-xs text-slate-500">
            Role-governed exports available in Phase 2+:
          </p>
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
            {[
              {
                name: 'Original Tracker-Format Workbook (.xlsx)',
                desc: 'Reconstructs Engagement Tracker and Finance Tracker tabs with original column headers.',
              },
              {
                name: 'Filtered Operational Dataset (.csv / .xlsx)',
                desc: 'Exports current dashboard or module filter selection.',
              },
              {
                name: 'Team & Individual Performance Report',
                desc: 'Permission-controlled summary scoped by Team Manager or Administrator role.',
              },
            ].map((preset) => (
              <div key={preset.name} className="p-3">
                <div className="text-xs font-medium text-slate-900">{preset.name}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{preset.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Legacy Workbook Column Mapping Schema
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Preview of how spreadsheet worksheets map into EngageOS relational entities
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md self-start sm:self-auto">
            {(['Engagement Tracker', 'Finance Tracker'] as const).map((ws) => (
              <button
                key={ws}
                type="button"
                onClick={() => setSelectedWorksheet(ws)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  selectedWorksheet === ws
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {ws}
              </button>
            ))}
          </div>
        </div>
        <DataTable
          columns={mappingColumns}
          data={filteredMappings}
          rowKey={(m) => `${m.worksheet}-${m.sourceColumn}`}
        />
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Sample Import Audit Log</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Demonstration audit records showing row counts, duplicates skipped, and warning states
          </p>
        </div>
        <DataTable columns={historyColumns} data={importHistory} rowKey={(h) => h.id} />
      </section>
    </div>
  );
};
