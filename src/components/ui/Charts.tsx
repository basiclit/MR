import React, { useState } from 'react';
import { PipelineBreakdownItem, SessionActivityPoint } from '../../types/engageos';
import { EmptyState } from './States';

export interface SessionActivityChartProps {
  data: SessionActivityPoint[];
}

export const SessionActivityChart: React.FC<SessionActivityChartProps> = ({ data }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <EmptyState
        title="No session activity in range"
        description="Expand the date range or reset filters to view completed and upcoming sessions."
      />
    );
  }

  const maxCount = Math.max(
    1,
    ...data.map((d) => Math.max(d.completed, d.upcoming))
  );

  return (
    <div className="bg-white border border-slate-200 rounded-md p-5">
      <div className="flex items-center justify-between gap-4 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Engagement activity</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Completed vs. upcoming scheduled sessions by month
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-600 shrink-0">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-slate-900 inline-block" aria-hidden="true" />
            <span>Completed</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 inline-block" aria-hidden="true" />
            <span>Upcoming</span>
          </span>
        </div>
      </div>

      <div className="h-52 flex items-end gap-4 pt-6 pb-2 border-b border-slate-200 relative">
        <div
          className="absolute inset-x-0 top-6 bottom-2 flex flex-col justify-between pointer-events-none"
          aria-hidden="true"
        >
          <div className="border-t border-dashed border-slate-100 w-full" />
          <div className="border-t border-dashed border-slate-100 w-full" />
          <div className="border-t border-dashed border-slate-100 w-full" />
        </div>

        {data.map((point, idx) => {
          const completedPct = Math.round((point.completed / maxCount) * 100);
          const upcomingPct = Math.round((point.upcoming / maxCount) * 100);
          const isHovered = hoveredIdx === idx;

          return (
            <div
              key={point.sortKey}
              className="flex-1 flex flex-col items-center h-full justify-end group relative z-10"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              {isHovered && (
                <div className="absolute -top-2 z-20 bg-slate-900 text-white text-[11px] px-2.5 py-1.5 rounded-md shadow-md whitespace-nowrap tabular-nums pointer-events-none">
                  {point.periodLabel}: {point.completed} completed, {point.upcoming} upcoming
                </div>
              )}
              <div className="w-full max-w-[68px] flex items-end justify-center gap-2 h-full">
                <div className="flex flex-col items-center justify-end h-full">
                  {point.completed > 0 && (
                    <span className="text-[10px] font-mono text-slate-600 tabular-nums mb-1">
                      {point.completed}
                    </span>
                  )}
                  <div
                    className="w-6 bg-slate-900 rounded-t-xs transition-all duration-150"
                    style={{ height: `${Math.max(point.completed > 0 ? 10 : 0, completedPct * 0.85)}%` }}
                    title={`${point.periodLabel} completed: ${point.completed}`}
                  />
                </div>
                <div className="flex flex-col items-center justify-end h-full">
                  {point.upcoming > 0 && (
                    <span className="text-[10px] font-mono text-blue-700 tabular-nums mb-1">
                      {point.upcoming}
                    </span>
                  )}
                  <div
                    className="w-6 bg-blue-600 rounded-t-xs transition-all duration-150"
                    style={{ height: `${Math.max(point.upcoming > 0 ? 10 : 0, upcomingPct * 0.85)}%` }}
                    title={`${point.periodLabel} upcoming: ${point.upcoming}`}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-4 pt-2.5">
        {data.map((point) => (
          <div key={point.sortKey} className="flex-1 text-center">
            <div className="text-xs font-medium text-slate-700">{point.periodLabel}</div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
              {point.completed} / {point.upcoming}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export interface PipelineChartProps {
  items: PipelineBreakdownItem[];
  onSelectStatus?: (status: PipelineBreakdownItem['status']) => void;
}

const PIPELINE_BAR_COLOR: Record<string, string> = {
  Open: 'bg-slate-400',
  'Work In Progress': 'bg-amber-500',
  'Confirmed Upcoming': 'bg-blue-600',
  'In Execution': 'bg-blue-800',
  Completed: 'bg-emerald-600',
  'On Hold': 'bg-slate-300',
  Cancelled: 'bg-red-500',
};

export const EngagementPipelineChart: React.FC<PipelineChartProps> = ({
  items,
  onSelectStatus,
}) => {
  const total = items.reduce((acc, i) => acc + i.count, 0);

  return (
    <div className="bg-white border border-slate-200 rounded-md p-5 flex flex-col justify-between">
      <div>
        <div className="flex items-baseline justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Engagement pipeline</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Active breakdown by lifecycle status
            </p>
          </div>
          <span className="text-xs font-mono text-slate-600 tabular-nums">{total} total</span>
        </div>

        {total === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">
            No engagements match the current filters.
          </p>
        ) : (
          <div className="space-y-3">
            {items.map((item) => {
              const barColor = PIPELINE_BAR_COLOR[item.status] ?? 'bg-slate-500';
              return (
                <button
                  key={item.status}
                  type="button"
                  onClick={onSelectStatus ? () => onSelectStatus(item.status) : undefined}
                  className={`w-full text-left group ${
                    onSelectStatus ? 'cursor-pointer' : 'cursor-default'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700 group-hover:text-slate-950">
                      {item.status}
                    </span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {item.count} ({item.percentage}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-xs overflow-hidden">
                    <div
                      className={`h-full ${barColor} transition-all duration-150`}
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
